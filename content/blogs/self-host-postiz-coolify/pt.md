---
title: Como fazer self-host do Postiz no Coolify (agendador de redes sociais)
seoTitle: Como fazer self-host do Postiz no Coolify (agendador)
description: Faça self-host do Postiz com Docker Compose ou Coolify: variáveis de ambiente, portas, Temporal, fechar o cadastro, armazenamento e atualizações.
category: Self-hosting
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: self host postiz
keywords: [self host postiz, postiz coolify, postiz docker compose, agendador de redes sociais self-hosted, variáveis de ambiente do postiz]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: O Subclip edita gravações de tela, o que ajuda quando você quer publicar uma demo curta dos posts que agenda com o Postiz.
rankizzBlurb: O Rankizz acompanha como suas páginas ranqueiam e são citadas nas buscas com IA, o que combina com os posts sociais que você agenda para divulgá-las.
---

O Postiz é uma ferramenta open source para agendar posts em redes sociais. Você pode rodá-lo no seu próprio servidor, assim a fila de posts e as contas conectadas ficam numa infraestrutura que você controla. Este guia cobre a instalação documentada com Docker Compose e como ela se encaixa no Coolify.

Eu não fiz o deploy do Postiz para este post. Tudo o que digo sobre o Postiz vem da documentação oficial, e aviso onde a documentação não chega.

![Diagrama: o navegador acessa o Postiz no Coolify, publicado como serviço one-click ou com Docker Compose a partir do postiz-docker-compose. O Postiz tem um frontend na porta 4007 e um backend, ligados pelo BACKEND_INTERNAL_URL, e usa PostgreSQL, Redis e Temporal, com a UI na porta 8080. Os uploads vão para um volume local persistente ou para o Cloudflare R2, e depois de criar sua conta você define DISABLE_REGISTRATION=true.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## Resposta rápida

A documentação do Postiz instala tudo pelo repositório `postiz-docker-compose`: você clona, define as variáveis, roda `docker compose up` e abre o frontend na porta 4007 e a interface do Temporal na porta 8080. Seis variáveis são validadas na inicialização: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL` e `BACKEND_INTERNAL_URL`. Depois de criar sua conta, defina `DISABLE_REGISTRATION=true`.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## Ambiente

| Item | Valor |
| --- | --- |
| Método de instalação | repositório `postiz-docker-compose` |
| Tamanho testado segundo a documentação | VM Ubuntu 24.04, 2 GB de RAM, 2 vCPUs |
| Porta do frontend | `4007` |
| Porta da interface do Temporal | `8080` |
| Serviços de apoio | PostgreSQL, Redis, Temporal (definidos no arquivo compose do repositório) |
| Verificado em | referência de instalação e configuração do docs.postiz.com |

A documentação não lista os serviços dentro do arquivo compose. Ela manda você ler o arquivo no repositório e baixá-lo de lá em vez de copiar uma versão antiga, porque serviços e variáveis mudam entre releases.

## Passo 1: pegue o projeto compose

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

Você deve ver o `docker-compose.yaml` e um diretório `dynamicconfig` que o serviço do Temporal monta. Mantenha esse diretório ao lado do arquivo compose.

Se você está atualizando da v2.11.2 para a v2.12.0 ou posterior, a documentação avisa que o Temporal muda e que você deve ler antes o guia de migração.

## Passo 2: defina as variáveis

A documentação aceita três lugares para a configuração: o arquivo `docker-compose.yml`, um arquivo `postiz.env` montado em `/config` só para o container do Postiz, ou um arquivo `.env` ao lado do compose, que a documentação não recomenda. Dá para misturar. Num servidor, o mais limpo é um `postiz.env` fora do git.

| Variável | Obrigatória | Significado segundo a documentação |
| --- | --- | --- |
| `DATABASE_URL` | Sim | String de conexão do PostgreSQL usada pelo Prisma |
| `REDIS_URL` | Sim | Conexão com o Redis para filas, limite de requisições e caches de curta duração |
| `JWT_SECRET` | Sim | String aleatória longa usada para assinar os JWTs de sessão; trocá-la invalida todas as sessões |
| `FRONTEND_URL` | Sim | Endereço que os navegadores usam para o frontend; também é a base do redirecionamento OAuth e aparece nos links dos e-mails |
| `NEXT_PUBLIC_BACKEND_URL` | Sim | Endereço que os navegadores usam para chegar ao backend |
| `BACKEND_INTERNAL_URL` | Sim | Endereço que o servidor do frontend usa para chegar ao backend; em um único host costuma ser `http://localhost:3000` |
| `MAIN_URL` | Não | Usa `FRONTEND_URL` se não for definida |
| `DISABLE_REGISTRATION` | Não | Com `true`, permite um cadastro e depois desativa novos (isso também desativa o login com OIDC/OAuth) |
| `STORAGE_PROVIDER` | Não | `local` (padrão) ou `cloudflare` |

Gere o segredo do JWT localmente e cole só no arquivo de ambiente:

```bash
openssl rand -base64 48
```

## Passo 3: inicie e confira os logs

```bash
docker compose up
```

Espere a inicialização e leia os logs atrás de erros antes de rodar em segundo plano. A documentação manda abrir o frontend (porta 4007) e a interface do Temporal (porta 8080). Depois de mudar qualquer variável, a documentação diz para rodar `docker compose down` e depois `docker compose up` para os containers serem recriados.

Quando funciona, `http://localhost:4007` mostra a página de cadastro. Crie sua conta logo.

## Passo 4: feche o cadastro

A página do serviço Postiz no Coolify avisa que um deploy novo deixa qualquer pessoa se cadastrar. Crie sua conta primeiro, depois defina `DISABLE_REGISTRATION=true` e recrie os containers. Lembre que a referência do Postiz diz que isso também desativa o login com OIDC e OAuth, então decida isso antes de depender deles.

## Passo 5: faça o deploy no Coolify

O Coolify lista o Postiz como serviço de um clique, mas a página do Coolify que li não trazia passos de deploy e apontava para a documentação do Postiz para a configuração. Então não posso dar caminhos de cliques específicos do Coolify como fato verificado. Seguem duas opções.

- Use o serviço de um clique do Coolify para o Postiz se a sua versão o listar e confira cada variável na tabela acima.
- Use a opção Docker Compose do Coolify com o repositório `postiz-docker-compose`, defina as variáveis na interface de ambiente do Coolify e associe um domínio ao serviço do frontend na porta 4007.

Veja a documentação do Coolify para os nomes exatos dos campos na sua versão. Para o básico de servidor e projetos, veja [hospedar um app Next.js em uma VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify) e [projetos e ambientes no Coolify](/blogs/coolify-projects-environments-nextjs).

Defina `FRONTEND_URL` e `NEXT_PUBLIC_BACKEND_URL` com as suas URLs públicas finais em HTTPS, por exemplo `https://app.example.com`. Se você deixar em localhost, o navegador não alcança o backend e os redirecionamentos do OAuth quebram.

## Passo 6: uploads e armazenamento

`STORAGE_PROVIDER` vem como `local` por padrão, com `UPLOAD_DIRECTORY` como caminho. Uploads locais precisam de um volume persistente, senão a mídia some quando o container é recriado. O outro valor documentado é `cloudflare`, que usa as configurações do Cloudflare R2 (conta, chaves, nome do bucket, URL do bucket, região). Para o lado do R2, veja [Next.js com Cloudflare R2 e CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Mudou uma variável e nada mudou | Os containers ainda têm os valores antigos | `docker compose down` e depois `up` |
| Trocou o `JWT_SECRET` | Todas as sessões são invalidadas | Todo mundo faz login de novo |
| Cadastro fechado e sem login com OAuth | A documentação diz que `DISABLE_REGISTRATION` também desativa o login com OIDC/OAuth | Planeje antes o seu método de login |
| Atualizar passando pela v2.12.0 | O Temporal muda | Leia o guia de migração antes de dar pull |
| Armazenamento local sem volume | Uploads perdidos ao recriar | Monte um volume persistente ou use o R2 |
| Servidor de 2 GB rodando outros apps | O tamanho testado é 2 GB e 2 vCPUs só para o Postiz | Dê a ele um servidor próprio ou mais memória |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O container sai na inicialização | Falta uma variável obrigatória; as seis principais são validadas no boot | Defina as seis e recrie |
| O frontend carrega mas as chamadas à API falham | `NEXT_PUBLIC_BACKEND_URL` aponta para um endereço que o navegador não alcança | Defina a URL pública do backend |
| Redirecionamento do OAuth não confere ao conectar uma rede | `FRONTEND_URL` não bate com a URL registrada no provedor | Use a mesma URL pública em HTTPS nos dois lugares |
| Interface do Temporal inacessível | A porta 8080 não está publicada ou está bloqueada pelo firewall | Confira as portas do compose; mantenha privada |
| Todo mundo deslogado | `JWT_SECRET` mudou | Esperado; mantenha o valor estável |
| Qualquer pessoa consegue se cadastrar | `DISABLE_REGISTRATION` não foi definida | Defina como `true` e recrie |

## Segurança

- Crie sua conta logo depois da primeira inicialização e então desative o cadastro.
- Guarde `JWT_SECRET` e as URLs do banco e do Redis só no `postiz.env` ou na interface de segredos do Coolify. Nunca faça commit nem cole no chat.
- Não exponha a interface do Temporal (porta 8080) na internet. É uma superfície de administração.
- As contas sociais conectadas guardam tokens OAuth. Faça backup do banco e guarde os backups em privado; veja [backups do Postgres no Coolify](/blogs/postgres-backups-coolify).
- Mantenha Redis e Postgres fora das interfaces públicas.

## Se você usa um agente de IA para isso

Um agente pode ler o arquivo compose e aplicar mudanças. Defina limites.

- Diga a ele para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimir o `postiz.env`.
- Faça com que ele mostre comandos destrutivos (apagar volumes, `down -v`, mudanças de DNS, deploys forçados) e espere a sua aprovação.
- Dê a ele o mínimo de permissões e teste a stack primeiro num servidor de staging.

## Perguntas frequentes

### O que eu preciso para fazer self-host do Postiz?
Docker com Compose e um servidor. A documentação diz que foi testado numa VM Ubuntu 24.04 com 2 GB de RAM e 2 vCPUs.

### Quais portas o Postiz usa?
O frontend fica na 4007 e a interface do Temporal na 8080, a menos que você mude nas variáveis.

### Como impeço desconhecidos de se cadastrar?
Crie primeiro a sua conta e depois defina `DISABLE_REGISTRATION=true`. Ele permite um único cadastro e depois fecha as inscrições.

### O Postiz roda no Coolify?
O Coolify o lista como serviço. Não consegui verificar os passos de deploy na página do Coolify, então use a tabela de variáveis do Postiz e a documentação de Docker Compose do Coolify.

### Para onde vão as imagens enviadas?
`STORAGE_PROVIDER` vem como `local` por padrão. Defina como `cloudflare` para usar o R2.

## Próximos passos

- Prepare um servidor: [Hospedar um app Next.js em uma VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organize os recursos: [Projetos e ambientes no Coolify](/blogs/coolify-projects-environments-nextjs).
- Proteja os dados: [Backups do Postgres no Coolify](/blogs/postgres-backups-coolify).
