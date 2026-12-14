---
title: Como fazer self-hosting do Plunk com Amazon SES
seoTitle: Como fazer self-hosting do Plunk com Amazon SES (Docker)
description: Faça self-hosting do Plunk com Docker Compose e Amazon SES: domínios, variáveis de ambiente, IAM, webhooks SNS, saída do sandbox e checagem de DNS.
category: Self-hosting
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: self host plunk
keywords: [self-hosting plunk, plunk amazon ses, plunk docker compose, plataforma de email open source, sair do sandbox do ses]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você captura uma vez os passos de DNS e do console do SES e entrega um tutorial limpo para um colega.
rankizzBlurb: O Rankizz acompanha como suas páginas ranqueiam e se são citadas pela busca com IA, útil para um guia de self-hosting como este.
---

O Plunk é uma plataforma de email open source para email transacional, contatos, segmentos, campanhas e automações. Fazer self-hosting significa que você roda o app e o banco de dados, e o Amazon SES faz o envio de verdade. Este guia percorre a configuração documentada: Docker Compose, variáveis de ambiente, o lado do SES, DNS e sandbox.

Eu uso as ferramentas do Plunk e tenho um servidor com Coolify, mas não vou dizer que tenho um Plunk em produção rodando em self-hosting. Tudo abaixo vem da documentação oficial de self-hosting do Plunk e da documentação do AWS SES, consultadas em novembro de 2026. O Plunk está em desenvolvimento ativo, então confira de novo nomes de arquivos e valores padrão na documentação atual.

![Diagrama: os subdomínios app, api, docs e www apontam para um reverse proxy que termina o TLS e repassa a porta 80 para o serviço plunk no Docker Compose, ao lado de Postgres 16, Redis 7, Minio e ntfy, todos internos. O Plunk envia e-mail pelo Amazon SES com as chaves IAM, o SES manda os eventos pelos configuration sets para um tópico SNS e o SNS chama /webhooks/sns. Seu DNS guarda os registros DKIM que o Plunk mostra, para o SES verificar o domínio.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## Resposta rápida

Baixe o `docker-compose.yml` da branch `next` do repositório do Plunk, defina as variáveis de ambiente da documentação, rode `docker compose up -d` e dê um subdomínio para cada serviço (dashboard, API, docs, landing). Crie um usuário IAM para o SES, um tópico SNS com uma assinatura HTTPS para `/webhooks/sns` e dois configuration sets. Adicione seu domínio de envio no dashboard do Plunk e publique os registros DNS que ele mostra. Peça acesso de produção no SES para sair do sandbox.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## Ambiente

| Item | Valor |
| --- | --- |
| Host | Uma VPS com Docker e Docker Compose (o Coolify funciona, veja abaixo) |
| Plunk | Self-hosted, Docker Compose da branch `next` |
| Envio | Amazon SES, uma região |
| Domínios | `app.example.com`, `api.example.com`, mais subdomínios para docs e landing |
| Segredos | Definidos como variáveis no host, nunca no Git |

## O que você roda

A documentação do Docker do Plunk descreve estes serviços: `plunk` (API, app web, landing, wiki e SMTP, mais o nginx), `postgres` (PostgreSQL 16), `redis` (fila com Redis 7), `minio` (armazenamento compatível com S3) e `ntfy` (notificações).

Portas segundo a documentação: 80 para o nginx (HTTP), 465 para SMTP com TLS implícito, 587 para SMTP com STARTTLS, 8080 para a API (com proxy do nginx e normalmente não exposta), 9000 e 9001 para a API do Minio e o console web. Postgres, Redis e Minio ficam internos na rede do Docker por padrão. Atrás de um reverse proxy, exponha a porta 80, e a 465 e a 587 só se você usar SMTP.

Requisitos segundo a documentação: Docker e Docker Compose, uma conta no AWS SES e um domínio que você controle, com um subdomínio por serviço.

## Passo 1: planeje os domínios

Cada serviço ganha o próprio subdomínio. A documentação lista estes:

| Subdomínio | Serviço |
| --- | --- |
| `app.example.com` | Dashboard |
| `api.example.com` | API |
| `docs.example.com` | Documentação |
| `www.example.com` | Landing page |
| `smtp.example.com` | Relay SMTP (opcional) |

Aponte os registros DNS desses subdomínios para o seu servidor e termine o TLS no seu reverse proxy. Se você não precisa da landing page nem da wiki, elas ainda precisam de um valor, porque as variáveis de domínio são obrigatórias.

## Passo 2: defina as variáveis de ambiente

A documentação do Plunk lista as variáveis obrigatórias. As que você mesmo define:

| Variável | Para que serve |
| --- | --- |
| `JWT_SECRET` | Assina os tokens JWT. A documentação sugere `openssl rand -base64 32`. |
| `DB_PASSWORD` | Senha do PostgreSQL na configuração com Compose. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | Os subdomínios acima. |
| `USE_HTTPS` | Coloque `true` atrás de um proxy que termina o TLS. O padrão é `false`. |
| `AWS_SES_REGION` | Região onde o SES está configurado. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | Chaves do usuário IAM com permissão de envio no SES. |

`DATABASE_URL`, `DIRECT_DATABASE_URL` e `REDIS_URL` também aparecem como obrigatórias, mas `DATABASE_URL` e `DIRECT_DATABASE_URL` são configuradas automaticamente no Docker. A documentação diz que `DATABASE_URL` costuma passar pelo PgBouncer em runtime, e que `DIRECT_DATABASE_URL` serve para as migrations do Prisma e "must bypass any connection pooler". Veja [PgBouncer com Postgres self-hosted](/blogs/pgbouncer-self-hosted-postgres-nextjs) para entender por que as migrations precisam de uma conexão direta.

As opcionais: `NODE_ENV=production`, `PORT` (porta da API, padrão 8080), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING` e `MAIL_FROM_SUBDOMAIN` (padrão `plunk`).

Gere o segredo e guarde os valores no cofre de segredos do seu host ou num arquivo `.env` que não vai para o Git:

```bash
openssl rand -base64 32
```

Defina `NODE_ENV=production` e `USE_HTTPS=true` assim que o TLS estiver na frente.

## Passo 3: suba a stack

Baixe o arquivo Compose da branch `next` do repositório `useplunk/plunk`, deixe suas variáveis ao lado dele e suba:

```bash
docker compose up -d
docker compose ps
```

Todos os serviços devem aparecer como running. A API serve `/health`, que devolve `200` quando o processo está de pé, então use isso como probe:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

Esperado: `200`. A documentação também diz que dá para rodar um serviço só, definindo `SERVICE` como `api`, `worker`, `web` ou `all` (o padrão).

### Rodando no Coolify

A documentação do Plunk menciona o Traefik para Dokploy e Coolify na seção de TLS do SMTP: monte o `acme.json` do Traefik como somente leitura em `/certs/acme.json` e defina `SMTP_DOMAIN`, e o Plunk extrai o certificado correspondente. Sem certificados montados, o SMTP roda sem TLS. A documentação não traz um passo a passo de deploy no Coolify, então não consigo confirmar os cliques exatos. Se você fizer deploy do Compose no Coolify, mapeie os domínios para o serviço `plunk` na porta 80 e mantenha Postgres, Redis e Minio internos.

## Passo 4: configure o SES

Pela documentação de configuração de email do Plunk, o lado da AWS tem estas partes.

**Usuário IAM.** Crie um usuário (a documentação o chama de `plunk-ses`) com uma policy personalizada que permita as ações do SES listadas na documentação, incluindo `ses:SendRawEmail` e `ses:VerifyDomainDkim`. Copie a policy exata da página da documentação em vez de escrever uma de cabeça. Gere as chaves de acesso e coloque nas duas variáveis `AWS_SES_*`.

**Tópico SNS.** Crie um tópico Standard (a documentação o chama de `plunk-ses-events`) e adicione uma assinatura HTTPS para `https://api.example.com/webhooks/sns`. O Plunk confirma a assinatura automaticamente; se não confirmar, a documentação manda olhar os logs atrás da URL de confirmação. Sua API precisa estar acessível publicamente para isso.

**Configuration sets.** Crie dois. Um envia ao tópico SNS os eventos de Sends, Deliveries, Opens, Clicks, Bounces e Complaints. O outro envia os mesmos eventos sem Opens e Clicks, para que os projetos possam desligar o tracking. A documentação os chama de `plunk-tracking` e `plunk-no-tracking`, enquanto a página de variáveis de ambiente lista como padrão `plunk-configuration-set` e `plunk-no-tracking-configuration-set`. Os nomes não batem, então crie os sets com os nomes que você vai colocar em `SES_CONFIGURATION_SET` e `SES_CONFIGURATION_SET_NO_TRACKING`, e defina as duas variáveis explicitamente.

Depois reinicie a stack para carregar as variáveis.

## Passo 5: adicione seu domínio e o DNS

No dashboard do Plunk, adicione o domínio de onde você envia. A documentação diz que o Plunk cuida da configuração do DKIM e mostra os registros DNS para adicionar. Publique esses registros no seu provedor de DNS e espere o dashboard mostrar o domínio como verificado.

Opcionalmente, defina um domínio MAIL FROM personalizado para melhorar o alinhamento DMARC. A documentação sugere um subdomínio como `mail.example.com`, mais os registros MX e TXT que o SES mostra. O email de entrada também é opcional: ele exige um receipt rule set do SES que publique no SNS e um registro MX, e o Plunk não cria isso para você.

Confira os registros pelo terminal:

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

Use os nomes de registro exatos do dashboard. O DNS pode demorar para propagar.

## Passo 6: saia do sandbox do SES

Contas novas do SES começam no sandbox, por região. No sandbox você só consegue enviar para endereços e domínios verificados (ou o simulador de caixa de correio), no máximo 200 mensagens por 24 horas e 1 mensagem por segundo. Enquanto estiver lá, suas campanhas não chegam a destinatários normais. Peça acesso de produção pelo console do SES: abra **Account dashboard**, escolha **View Get set up page** e depois **Request production access**. Escolha **Marketing** ou **Transactional**, informe sua **Website URL**, adicione contatos e confirme que você só envia para quem pediu para receber email e que trata bounces e reclamações. A AWS diz que responde em até 96 horas e pode pedir mais informações.

Verificar o domínio antes é descrito como uma boa prática que ajuda na aprovação. Mesmo assim, você precisa verificar toda identidade usada como From ou Return-Path.

## Passo 7: envie um teste

Envie um email transacional pelo dashboard ou pela API para um endereço que você controla. Confira se ele chega, se passa no DKIM e se os eventos de entrega aparecem no Plunk pelo webhook do SNS. Se os eventos não aparecerem, a assinatura do SNS é o primeiro lugar para olhar.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Conta do SES no sandbox | Só destinatários verificados, 200/dia, 1/seg | Peça acesso de produção. |
| O sandbox é por região | Produção numa região não vale para outra | Use a região de `AWS_SES_REGION`. |
| Atrás de um proxy | As URLs podem usar o protocolo errado | Defina `USE_HTTPS=true`. |
| Nomes dos configuration sets diferentes da documentação | Eventos ou tracking falham | Defina as duas variáveis `SES_CONFIGURATION_SET*` explicitamente. |
| SMTP sem certificados | Roda sem TLS | Monte um certificado para `SMTP_DOMAIN`. |
| Arquivos de certificado nos diretórios do certbot | O contêiner roda como UID 1001 e não lê diretórios só de root | Copie com um deploy hook. |
| Migrations atrás de um pooler | As migrations falham | Use `DIRECT_DATABASE_URL`. |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Email rejeitado, destinatário não verificado | Sandbox do SES | Verifique o destinatário ou saia do sandbox. |
| A assinatura do SNS fica pendente | API não pública, ou `/webhooks/sns` bloqueado | Deixe a API acessível e procure a URL de confirmação nos logs. |
| Sem dados de abertura ou clique | Configuration set errado, ou tracking desativado | Confira `SES_CONFIGURATION_SET` e o event destination do set. |
| O domínio nunca verifica | Registros DNS faltando ou não propagados | Publique de novo os registros exatos e espere. |
| Links do dashboard usam `http://` | `USE_HTTPS` está `false` atrás de um proxy com TLS | Defina `USE_HTTPS=true` e reinicie. |
| O health check falha | O contêiner da API não subiu | Veja `docker compose logs` do serviço `plunk`. |

## Segurança

- Gere um `JWT_SECRET` e uma senha de banco novos. Nunca faça commit deles.
- Limite o usuário IAM às ações do SES listadas na documentação. Não use chave root nem de admin.
- Mantenha Postgres, Redis e Minio internos. Não publique as portas deles.
- Exponha o console do Minio (9001) só se precisar, e com autenticação na frente.
- Faça backup do banco: [Backups do Postgres no Coolify](/blogs/postgres-backups-coolify) mostra o padrão.
- Enviar email cria risco de abuso. Respeite os descadastros, monitore bounces e reclamações e proteja o login do dashboard.

## Se você usar um agente de IA para isso

Um agente pode ler a documentação e rascunhar o ambiente do Compose, com estas regras.

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole chaves da AWS nem o segredo JWT no chat, e não deixe o agente imprimi-los. Use `<YOUR_ACCESS_KEY_ID>` em tudo que você compartilhar.
- Faça ele mostrar comandos destrutivos, como remover volumes, mudar DNS e forçar deploys, e esperar sua aprovação.
- Dê o mínimo de permissões: primeiro um usuário IAM restrito e um domínio de staging. Nunca deixe ele enviar uma campanha para uma lista real sozinho.

## Perguntas frequentes

### O Plunk precisa do Amazon SES?
A documentação de self-hosting lista uma conta do AWS SES como requisito, e as variáveis do SES como configurações obrigatórias.

### Quais serviços o arquivo Compose do Plunk roda?
`plunk` (API, web, landing, wiki, SMTP e nginx), PostgreSQL 16, Redis 7, Minio e ntfy, segundo a documentação do Docker.

### Por que só consigo enviar para alguns endereços?
Provavelmente sua conta do SES está no sandbox, que só permite destinatários verificados, 200 mensagens por dia e 1 por segundo. Peça acesso de produção.

### Qual porta do Plunk precisa ser pública?
A porta 80 atrás do seu proxy, mais a 465 e a 587 se você usar o relay SMTP. Mantenha Postgres, Redis e Minio privados.

### O Plunk precisa de uma URL direta para o banco de dados?
Sim, para as migrations. `DIRECT_DATABASE_URL` precisa pular qualquer connection pooler.

## Próximos passos

- Mude a plataforma do seu app: [Migrar um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Agende jobs que disparam emails: [Cron jobs do Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Proteja o banco de dados: [Backups do Postgres no Coolify](/blogs/postgres-backups-coolify).

Se você publica um guia de self-hosting, o [Rankizz](rankizz:inline-guide-tracking) pode acompanhar como ele ranqueia e se a busca com IA o cita.
