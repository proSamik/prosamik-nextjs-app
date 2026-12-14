---
title: Como fazer deploy do Payload CMS com Next.js no Coolify (Docker, Postgres)
seoTitle: Como fazer deploy do Payload CMS com Next.js no Coolify
description: Faça deploy do Payload CMS dentro de um app Next.js no Coolify: Dockerfile standalone, PAYLOAD_SECRET e DATABASE_URL, Postgres, uploads e healthcheck.
category: Self-hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: deploy payload cms coolify
keywords: [deploy payload cms coolify, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms self-hosting]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: O Subclip grava e edita demos de tela, útil para um tour rápido pelo painel do Payload para os editores que vão usá-lo.
rankizzBlurb: O Rankizz acompanha como as páginas que o seu CMS publica ranqueiam e são citadas nas buscas com IA, para os editores verem quais conteúdos funcionam.
---

O Payload é um CMS que roda dentro do seu app Next.js. Então fazer o deploy dele é fazer o deploy de um app Next.js com um banco de dados e um lugar para guardar os uploads. No Coolify isso significa uma aplicação, um recurso de Postgres e algumas variáveis de runtime. Este guia segue a documentação de deploy do Payload e mostra onde o build pack de Dockerfile do Coolify entra.

Eu não fiz deploy do Payload para escrever este post. Os fatos sobre o Payload vêm da página oficial de deploy. Os detalhes de Coolify e Docker vêm dos meus próprios deploys de Next.js no Coolify, descritos de forma genérica.

![Diagrama: o repositório Git passa pelo Dockerfile build pack do Coolify (output: standalone) e roda como o container Next.js + Payload no projeto do Coolify, com node server.js na porta 3000. app.example.com/admin chega por HTTPS pelo proxy do Coolify. As variáveis de runtime PAYLOAD_SECRET e DATABASE_URL vão para o app, DATABASE_URL aponta para o Postgres interno e os uploads vão para um plugin de storage, para sobreviver aos deploys.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Resposta rápida

Defina `output: 'standalone'` no `next.config`, faça o build com um Dockerfile multi-stage que rode com um usuário não root e inicie `node server.js` com `HOSTNAME=0.0.0.0`, e passe `PAYLOAD_SECRET` e `DATABASE_URL` para o container como variáveis de runtime. Adicione um recurso de Postgres no Coolify, ative um healthcheck e configure um plugin de armazenamento em nuvem se o sistema de arquivos não for persistente.

## Ambiente

| Item | Valor |
| --- | --- |
| Payload | Roda dentro de um app Next.js (App Router) |
| Banco de dados | PostgreSQL (o Payload também suporta bancos compatíveis com MongoDB) |
| Host | Coolify, build pack de Dockerfile |
| Variáveis obrigatórias | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` segundo a documentação) |
| Porta | 3000 dentro do container |
| Verificado a partir de | A documentação de deploy em produção do Payload |

## Passo 1: configure o Next.js como standalone

A documentação do Payload manda definir `output: 'standalone'` na configuração do Next.js e usar um Dockerfile multi-stage. O output standalone gera um servidor pequeno em `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Os templates do Payload envolvem a configuração com `withPayload`. Mantenha o wrapper que o seu template usa e adicione a opção de output dentro dele. Não consegui verificar a assinatura exata do wrapper para a sua versão do Payload, então siga o seu template.

## Passo 2: escreva o Dockerfile

A documentação do Payload descreve a estrutura: instalar dependências, fazer o build e, por fim, um runner enxuto que copia `public`, `.next/standalone` e `.next/static`, roda como o usuário não root `nextjs`, expõe a 3000 e inicia com `HOSTNAME="0.0.0.0" node server.js`. Aqui está esse padrão com nomes genéricos.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

Duas lições do meu próprio Dockerfile valem aqui. O `HOSTNAME=0.0.0.0` faz o servidor standalone escutar em todas as interfaces dentro do container, o que o proxy e o healthcheck do Coolify exigem. E o `curl` está instalado porque o healthcheck da interface do Coolify roda dentro do container e, quando ativado, substitui o `HEALTHCHECK` do Dockerfile.

Se o seu build acessa o banco de dados, a documentação do Payload descreve um jeito de fazer o build sem conexão com o banco. Leia essa seção para a sua versão. Se der para fazer o build sem banco, faça, assim nenhuma URL de banco fica numa etapa de build.

## Passo 3: crie o Postgres no Coolify

Crie um recurso de banco PostgreSQL no mesmo projeto e ambiente do Coolify que o app, para os dois compartilharem a rede. Copie a URL de conexão interna dele para as variáveis de runtime do app como `DATABASE_URL`. Os templates do Payload passam `DATABASE_URL` para o adaptador do banco. Para a organização de projetos e ambientes, veja [projetos e ambientes no Coolify](/blogs/coolify-projects-environments-nextjs).

Não aponte `DATABASE_URL` para a porta pública do banco se o endereço interno funcionar. O tráfego interno não passa pela internet.

## Passo 4: crie a aplicação no Coolify

Crie uma aplicação nova a partir do seu repositório Git, escolha o build pack de Dockerfile, defina a porta 3000 e associe o seu domínio. Depois adicione as variáveis.

| Variável | Escopo | Observações |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Um valor longo e complexo, conforme a documentação do Payload |
| `DATABASE_URL` | Runtime | URL interna do Postgres |
| `PAYLOAD_CONFIG_PATH` | Runtime | Aparece na documentação do Payload; seu template pode já definir |
| `NEXT_PUBLIC_*` | Build time | Só os valores que o bundle do navegador precisa |

Deixe os segredos só em runtime, a menos que o build realmente precise deles. No Coolify, marcar uma variável como disponível em build time a transforma em build argument. Para todas as regras de escopo, veja [como mover um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Passo 5: adicione um healthcheck

Adicione uma rota como `GET /api/health` que retorne `200 {"status":"ok"}` e ative o healthcheck do Coolify com o caminho `/api/health` e a porta 3000. Todas as configurações estão em [healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Passo 6: cuide dos uploads

A documentação do Payload avisa que sistemas de arquivos efêmeros podem apagar os uploads quando o servidor reinicia. O sistema de arquivos de um container Docker é substituído a cada deploy, então mídia gravada no disco local se perde, a menos que você monte um volume persistente. A documentação lista plugins de armazenamento oficiais para Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing e Vercel Blob Storage.

Escolha um. Se usar armazenamento compatível com S3, deixe a access key só nas variáveis de runtime, nunca no código do cliente nem na imagem. Para uma configuração com R2 e CDN, veja [Next.js com Cloudflare R2 e CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler); não verifiquei uma configuração específica de plugin de R2 para o Payload, então confira a documentação do próprio plugin.

## Passo 7: faça o deploy e crie o primeiro usuário

Faça o deploy, acompanhe o log do build e abra `https://app.example.com/admin`. Num banco novo, o Payload pede para você criar o primeiro usuário admin. Faça isso logo, antes de o site ficar conhecido.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Uploads no disco local | Perdidos no redeploy | Monte um volume ou use um plugin de armazenamento |
| O build precisa do banco | A URL do banco precisa existir em build time | Prefira um build que não precise; senão passe como build arg e assuma o risco |
| `PAYLOAD_SECRET` muda | Os tokens de autenticação existentes deixam de validar | Mantenha estável; troque só de propósito |
| Migrações | Mudanças de schema precisam ser aplicadas antes de o código novo rodar | Rode o comando de migração no build ou numa etapa de release |
| Cadastro público ativado | Qualquer pessoa pode se cadastrar | A documentação manda testar o controle de acesso e afrouxar com cuidado |
| O healthcheck falha, mas o site funciona | A imagem não tem curl nem wget | Instale o curl na etapa runner |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| O deploy fica Unhealthy | Caminho do healthcheck errado ou sem curl | Confira a rota e adicione o curl |
| O container sobe, mas o proxy retorna 502 | O servidor escuta só em localhost dentro do container | Defina `HOSTNAME=0.0.0.0` |
| O admin mostra erro de conexão com o banco | `DATABASE_URL` errada ou banco fora da mesma rede | Use a URL interna do mesmo ambiente |
| As imagens somem depois do deploy | O sistema de arquivos local é efêmero | Adicione um volume ou um plugin de armazenamento |
| Assets estáticos dão 404 | `public` ou `.next/static` não foram copiados para o runner | Copie os dois ao lado do `server.js` |
| O build falha por falta de banco de dados | O build consulta o Payload | Use o método de build sem banco da documentação |

## Segurança

- Defina um `PAYLOAD_SECRET` longo e complexo, como a documentação do Payload exige em produção.
- A documentação recomenda usar SSL e ativar cookies seguros nas coleções com autenticação.
- Teste cada regra de controle de acesso. Por padrão, as operações exigem um usuário logado; afrouxe isso com cuidado.
- Rode como usuário não root e nunca copie arquivos `.env` para a imagem.
- Mantenha o banco na rede interna e faça backup dele; veja [backups de Postgres no Coolify](/blogs/postgres-backups-coolify).

## Se você usa um agente de IA para isso

Um agente pode escrever o Dockerfile e a configuração, com limites.

- Diga a ele para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los.
- Faça ele mostrar os comandos destrutivos (apagar volumes, derrubar banco, mudar DNS, forçar deploy) e esperar a sua aprovação.
- Dê a ele o mínimo de permissões e faça o deploy primeiro num projeto de staging.

## Perguntas frequentes

### O Payload roda no Coolify?
Roda, porque ele funciona dentro de um app Next.js, e o Coolify consegue fazer deploy de um app Next.js com Dockerfile ou Railpack. Eu usei o caminho do Dockerfile acima.

### Qual banco de dados o Payload usa?
Postgres ou bancos compatíveis com MongoDB, segundo a documentação. Os templates passam `DATABASE_URL` para o adaptador.

### Quais variáveis são obrigatórias?
A documentação manda definir `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` e `DATABASE_URL` (se necessário) na sua plataforma.

### Onde devem ficar os uploads?
Não no sistema de arquivos do container. Use um volume persistente ou um plugin de armazenamento (S3, Google Cloud Storage, Azure, Uploadthing ou Vercel Blob).

### Preciso do output standalone?
O guia de Docker do Payload usa para ter uma imagem runner enxuta. Sem ele, você precisa do `node_modules` inteiro na imagem.

## Próximos passos

- [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Mover um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Backups de Postgres no Coolify](/blogs/postgres-backups-coolify)
