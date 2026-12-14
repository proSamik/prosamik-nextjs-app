---
title: Como hospedar o OpenSEO com Docker (alternativa open source ao Semrush)
seoTitle: Como hospedar o OpenSEO com Docker e DataForSEO
description: Hospede o OpenSEO com Docker Compose: o que é, a chave do DataForSEO, variáveis de ambiente, primeiro admin, proxy reverso, backups e atualizações.
category: Self-hosting
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: self host openseo
keywords: [self host openseo, openseo docker, alternativa open source ao semrush, chave api dataforseo, servidor mcp openseo]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar um tutorial curto da sua instalação do OpenSEO para os colegas que vão se convidar depois.
rankizzBlurb: O Rankizz é um workspace de SEO e busca com IA, com API REST e servidor MCP, uma opção hospedada se você prefere não rodar seu próprio stack de SEO.
---

O OpenSEO é uma plataforma de SEO open source, com licença MIT, que você pode rodar por conta própria. O repositório descreve pesquisa de palavras-chave, acompanhamento de posições, backlinks, auditorias de site e monitoramento de visibilidade em IA, com um servidor MCP para os agentes consultarem os dados. O software é grátis. Os dados não: eles vêm do DataForSEO, que você paga à parte.

Este guia cobre o caminho com Docker Compose da documentação oficial de self-hosting do projeto. Eu não fiz essa instalação, então tudo abaixo vem da documentação oficial do repositório, e marco as partes que não consegui verificar.

![Diagrama: um navegador ou cliente MCP faz login por um reverse proxy com HTTPS e WebSockets, que repassa para o Nginx em 127.0.0.1:3001 dentro do Docker Compose. O Nginx passa as requisições para web e crawl-gateway, que esperam o init terminar as migrations, ao lado do runtime e do volume config com os segredos. O web busca dados de SEO na API da DataForSEO com a sua chave. A primeira conta vira admin.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## Resposta rápida

Clone o repositório, aponte `COMPOSE_FILE` para `deploy/standalone/compose.yaml`, copie o arquivo de ambiente de exemplo, defina `STORAGE_SECRET_KEY` e `DATAFORSEO_API_KEY`, e rode `docker compose pull` e `docker compose up -d`. Espere aparecer `OpenSEO initialized and ready.` nos logs do `init` e abra a porta 3001. A primeira conta que você criar vira a administradora.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## Ambiente

| Item | Valor |
| --- | --- |
| Imagem | `ghcr.io/every-app/open-seo-standalone` (pronta) |
| Docker | Docker Engine ou Docker Desktop com Compose |
| Memória | Pelo menos 4 GiB disponíveis para o Docker, segundo a documentação |
| Fonte de dados | Uma chave de API do DataForSEO, ou um token da treg |
| URL local | `http://localhost:3001` |
| Verificado em | O `README.md` oficial e `docs/SELF_HOSTING_DOCKER.md` |

## O que é o OpenSEO e o que o self-hosting não inclui

O OpenSEO é uma alternativa que você mesmo hospeda a ferramentas como Semrush e Ahrefs. O README cita três formas de rodar: EveryApp (roda na sua própria conta da Cloudflare), Docker e um deploy direto na Cloudflare. Este post cobre só o Docker.

Hospedar por conta própria te dá a aplicação e suas próprias contas. Não te dá uma base de dados de buscas. A documentação diz que você traz a sua chave do DataForSEO e paga direto ao DataForSEO, e descreve o DataForSEO como não afiliado ao OpenSEO. Se você parar de pagar, os dados param.

## Passo 1: pegue uma chave de dados

O OpenSEO precisa de `DATAFORSEO_API_KEY`. A documentação manda entrar no DataForSEO e copiar a credencial chamada "Base64" na página API Access. É o seu login do DataForSEO e a senha da API codificados juntos, então trate como uma senha.

A documentação menciona que contas novas ganham um pequeno crédito grátis e que a recarga mínima é de US$ 50. Isso valia na página que li. Os preços mudam, então, em novembro de 2026, confira a página de preços do DataForSEO antes de planejar qualquer coisa.

Existe uma alternativa: um `TREG_API_TOKEN` de um revendedor terceiro, que dispensa o cadastro no DataForSEO. A documentação diz que não há suporte para self-hosting na Cloudflare, que `DATAFORSEO_API_KEY` tem prioridade se as duas estiverem definidas, e que as requisições falham quando o saldo acaba.

## Passo 2: clone e configure

Rode os comandos de clone e cópia da Resposta rápida. Depois edite `deploy/standalone/.env`.

| Variável | Situação | Observações |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | Obrigatória | Um valor aleatório único. A documentação sugere `openssl rand -hex 32`. |
| `DATAFORSEO_API_KEY` | Obrigatória (ou `TREG_API_TOKEN`) | A credencial Base64 do passo 1. |
| `BETTER_AUTH_URL` | Obrigatória | Mantenha `http://localhost:3001` para uso local. Depois, use a sua URL pública com HTTPS. |
| `OPENROUTER_API_KEY` | Opcional | Também `OPENROUTER_BASE_URL` e `OPENROUTER_MODEL`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcional | A documentação as lista como opcionais. |
| `AUTH_MODE` | Opcional | `local_noauth` desliga o login. Veja a seção Segurança. |

Gere a chave de armazenamento sem imprimir no log de um terminal compartilhado:

```bash
openssl rand -hex 32
```

Cole o resultado só no arquivo `.env`. Não faça commit desse arquivo.

## Passo 3: suba tudo

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

O serviço `init` roda as migrações do banco e a configuração da primeira inicialização. Você deve ver `OpenSEO initialized and ready.` Depois abra `http://localhost:3001`. Se o `init` terminar com erro, leia o erro antes de fazer qualquer outra coisa, porque o serviço `web` depende de ele terminar.

## Passo 4: crie primeiro a conta de admin

A documentação diz que o primeiro visitante cria o administrador e que o cadastro fecha assim que essa conta existe. E acrescenta: crie a conta antes de colocar a instalação na internet. Faça isso no localhost, ou atrás de uma rede privada, antes de expor a porta.

Os colegas entram por links de convite nas configurações da equipe (Team settings). A documentação afirma que não há envio de e-mail, então você mesmo manda o link.

## Passo 5: coloque num domínio

O arquivo Compose publica apenas o Nginx, e só no endereço de loopback do host, na porta 3001. Para ter HTTPS público, ponha um proxy reverso na frente de `127.0.0.1:3001`. A documentação pede para encaminhar os upgrades de WebSocket, que um recurso exige.

Defina `BETTER_AUTH_URL` com a URL pública final, como `https://app.example.com`, e aplique sem reconstruir:

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

O README diz que a imagem Docker funciona em plataformas baseadas em Compose, como Coolify, Portainer e Dokploy. Eu não verifiquei o passo a passo de cliques dentro do Coolify para este projeto. Se você usa Coolify, escolha a opção Docker Compose, aponte para o repositório e para o arquivo `deploy/standalone/compose.yaml`, defina as variáveis como variáveis de ambiente no Coolify e associe o domínio ao serviço web. Confira a documentação do Coolify para ver os nomes exatos. Se você é novo no Coolify, comece por [hospedar um app Next.js num VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Passo 6: conecte um agente via MCP

O README diz que clientes MCP como Claude, ChatGPT, Codex e Cursor entram com as mesmas contas que você criou. Eu não testei uma conexão MCP, e a página da documentação que li não listava o caminho do endpoint, então procure no repositório antes de configurar um cliente. Para ver como adicionar um servidor MCP remoto a um cliente, veja [a configuração de um servidor MCP no Codex](/blogs/codex-mcp-server-setup).

## Casos especiais

| Caso | O que a documentação diz | O que fazer |
| --- | --- | --- |
| Sites privados ou de intranet | Os crawls só alcançam endereços públicos nas portas 80 e 443 | Sites privados não são suportados |
| Voltar para uma imagem anterior | Uma imagem mais antiga não desfaz as migrações | Restaure o backup correspondente |
| `docker compose down -v` | Apaga os dados e segredos da instalação | Nunca rode, a menos que queira apagar tudo |
| Rodar atrás do Tailscale ou de uma rede privada | `AUTH_MODE=local_noauth` roda sem login | Só se a rede já limitar o acesso |
| Atualizar a partir da imagem antiga de um único contêiner | Um serviço `migrate` de uso único copia os dados de `open_seo_data` | Siga a seção de migração da documentação do Docker; ela não preserva sessões, chaves de API nem conexões MCP |
| Login com Google | A documentação diz que não é oferecido nessa configuração Docker | Use e-mail e senha |

## Backups e atualizações

O volume `config` guarda os segredos gerados na primeira inicialização, e nenhum segredo vem embutido na imagem. Faça backup dele. A documentação também descreve o volume de armazenamento como o que guarda o estado do app. A atualização documentada é: backup, pull, parar três serviços, subir tudo, conferir o `init`.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

Faça o backup primeiro. As migrações rodam no `init`, e a documentação é explícita: voltar atrás não as desfaz.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| A porta 3001 não responde | O `init` não terminou ou falhou | `docker compose logs -f init` e espere a linha de pronto |
| As requisições de dados falham depois de um tempo | O saldo do DataForSEO ou da treg acabou | Recarregue. Com a treg, procure `treg.refused` no log do servidor |
| O login fica em loop ou redireciona errado depois de adicionar um domínio | `BETTER_AUTH_URL` ainda aponta para o localhost | Defina a URL pública e recrie `init web crawl-gateway` |
| Outra pessoa se cadastrou primeiro | A instalação ficou exposta antes de o admin ser criado | Apague com cuidado e refaça a configuração, criando o admin numa rede privada |
| Você ficou trancado para fora | Senha esquecida | Rode o comando de reset de admin da documentação dentro do contêiner `runtime` |
| O crawl de um site interno falha | O crawler só alcança as portas públicas 80 e 443 | Sem suporte para sites privados |

O comando de redefinição de senha na documentação é `docker compose exec -T runtime node /opt/standalone/admin.mjs ...`, com o subcomando reset-password e o e-mail do usuário, escrito aqui como `<your-email>`. Uma redefinição desconecta esse usuário de todos os lugares.

## Segurança

- O primeiro visitante vira admin. Crie a conta antes de expor a porta.
- Guarde `DATAFORSEO_API_KEY` e `STORAGE_SECRET_KEY` só no arquivo `.env` ou no gerenciador de segredos da sua hospedagem. Nunca faça commit deles.
- Trate `AUTH_MODE=local_noauth` como perigoso em qualquer host público. A documentação diz para usar só onde a rede já limita o acesso.
- Sua chave do DataForSEO gasta dinheiro. Uma chave vazada é um problema de cobrança, então troque-a se isso acontecer.
- Faça backup do volume `config` e guarde o backup num lugar privado.
- Não publique a porta do Docker diretamente. Use um proxy reverso com HTTPS.

## Se você usa um agente de IA para isso

Um agente pode ler a documentação do repositório e rodar os comandos, com limites.

- Diga a ele para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole a chave do DataForSEO nem o segredo de armazenamento no chat, e não deixe o agente imprimir o arquivo `.env`.
- Faça com que ele mostre os comandos destrutivos (`down -v`, exclusão de volumes, mudanças de DNS, deploys forçados) e espere a sua aprovação.
- Dê o mínimo de permissões e teste a instalação primeiro numa VM descartável.

## Perguntas frequentes

### O OpenSEO é grátis para hospedar?
O software tem licença MIT e é grátis para rodar. Os dados de SEO vêm do DataForSEO (ou de um token da treg), que você paga diretamente.

### Preciso da Cloudflare para hospedar o OpenSEO?
Não. O Docker é um caminho documentado e funciona num VPS comum. Cloudflare e EveryApp são caminhos alternativos do README.

### Dá para rodar o OpenSEO no Coolify?
O README diz que a imagem Docker funciona em plataformas baseadas em Compose, como o Coolify. Eu não verifiquei os passos específicos do projeto no Coolify, então siga a documentação de Docker Compose do Coolify e o arquivo compose do repositório.

### Como adiciono colegas de equipe?
Crie links de convite nas configurações da equipe (Team settings). A documentação diz que não há envio de e-mail, então mande cada link você mesmo.

### De quanta memória ele precisa?
A documentação indica pelo menos 4 GiB de memória disponíveis para o Docker.

## Próximos passos

- Primeiro, a máquina: [Hospede um app Next.js num VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Outro endpoint protegido para agentes: [Faça deploy de um servidor MCP em Next.js no Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Mais self-hosting: [Hospede o Plunk com Amazon SES](/blogs/self-host-plunk-amazon-ses).

Se você quer acompanhar como um guia como este se posiciona ou é citado nas buscas com IA, o [Rankizz](rankizz:inline-guide-tracking) é um workspace hospedado para isso.
