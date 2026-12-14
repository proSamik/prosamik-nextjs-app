---
title: Como migrar um app Next.js da Vercel para o Coolify (Railpack e Dockerfile)
seoTitle: Como migrar um app Next.js da Vercel para o Coolify
description: Migre um app Next.js da Vercel para o Coolify com Railpack ou Dockerfile. Variáveis de ambiente, crons, migrations, healthcheck, standalone e rollback.
category: Deploy
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: migrar da vercel para coolify
keywords: [vercel para coolify, migrar nextjs da vercel, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: O Subclip grava sua tela e o editor com IA corta a gravação, ótimo para um tour rápido do deploy ou um antes e depois da sua migração.
rankizzBlurb: O Rankizz acompanha se o site migrado continua indexado e citado nas buscas com IA, e expõe esses dados por uma API REST e um servidor MCP.
---

Eu rodo dois apps Next.js no Coolify. Um é um site pessoal pequeno que antes fazia deploy na Vercel e agora faz build com Railpack, sem configuração. O outro é um app maior, construído a partir de um Dockerfile. Este guia mostra os dois caminhos, para você escolher o que combina com o seu app e fugir das armadilhas em que eu caí.

Você precisa de uma instância do Coolify com um servidor conectado, um repositório Git e um app Next.js que faça build local. O trabalho específico da hospedagem é pequeno. A maior parte do esforço vai para substituir o que a Vercel fazia por você sem avisar: crons, hooks de build, previews e o escopo das variáveis de ambiente.

![Diagrama: cinco coisas que a Vercel fazia por você, cada uma com uma seta para o substituto no Coolify. Os crons do vercel.json viram um Scheduled Task por cron, o script vercel-build vira migrações no build do Dockerfile ou numa etapa antes do deploy, o escopo das variáveis de ambiente vira NEXT_PUBLIC_* no build e segredos só em runtime, health e rollbacks automáticos viram um healthcheck GET /api/health e um novo deploy do commit anterior, e o preview deploy por PR vira um segundo app para uma branch de staging. À direita, a escolha do build pack: Railpack para um app Next.js simples, sem configuração e com next start, ou um Dockerfile para migrações no build, usuário não root, saída standalone e bibliotecas nativas.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## Resposta rápida

Crie uma aplicação nova no Coolify a partir do seu repositório Git e escolha um build pack. Para um app Next.js comum, escolha Railpack e faça o deploy sem arquivos extras. Se você tem bibliotecas nativas, migrations no build, usuário não-root ou saída standalone, use um Dockerfile. Nos dois casos, defina as variáveis `NEXT_PUBLIC_*` como de build, deixe os segredos só em runtime, adicione um healthcheck e recrie cada cron da Vercel como uma Scheduled Task do Coolify.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Ambiente

| Item | Valor usado neste guia |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 ou superior, dentro da faixa de `engines` no `package.json` |
| Host | Coolify (self-hosted) com o proxy Traefik dele |
| Build packs | Railpack, Dockerfile (Nixpacks para comparar) |
| Banco de dados | PostgreSQL como recurso separado no Coolify |
| Valores de exemplo | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

A documentação do Coolify marca o Railpack como Beta na época em que escrevo, e lista Nixpacks, Static, Dockerfile e Docker Compose como os outros build packs. Confira o estado atual na [documentação do Coolify](https://coolify.io/docs) antes de se comprometer com um deles.

## O que desaparece quando você sai da Vercel

A Vercel faz várias coisas de forma implícita. No Coolify, cada uma precisa de um substituto explícito.

| Na Vercel | No Coolify |
| --- | --- |
| `crons` no `vercel.json` | Uma Scheduled Task do Coolify por cron. Veja [o guia de crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| Script `vercel-build` | Não roda. Faça as migrations você mesmo, no build do Dockerfile ou num passo antes do deploy. |
| Deploys de preview por PR | Não são automáticos. Crie uma segunda aplicação no Coolify para uma branch de staging. |
| Observabilidade e log drains | Logs do contêiner no Coolify, mais seu próprio analytics e monitoramento de erros. |
| Escopo das variáveis de ambiente | Você decide: build para `NEXT_PUBLIC_*`, runtime para os segredos. |
| Cache de otimização de imagens | Fica no disco do seu servidor. Reserve esse espaço. |
| Saúde e rollbacks automáticos | Adicione um healthcheck. Para voltar atrás, faça o redeploy de um commit ou de uma imagem anterior. |

Você pode deixar o `vercel.json` no repositório, mas a entrada `crons` dele nunca vai rodar no Coolify. No meu site pequeno, mantive o `vercel.json` com `"git": {"deploymentEnabled": false}` para a Vercel parar de fazer build. O caminho do cron antigo agora tem uma Scheduled Task do Coolify chamando a mesma rota.

## Caminho 1: Railpack (sem configuração)

O Railpack é o caminho mais curto. Meu site pequeno não tem Dockerfile no repositório. O `package.json` tem `build: next build`, `start: next start` e um campo `engines` com `node >=22 <26`.

1. No Coolify, crie uma aplicação a partir do seu repositório Git.
2. Defina o build pack como Railpack.
3. Adicione as variáveis de ambiente (próxima seção).
4. Configure o domínio, por exemplo `https://app.example.com`, e faça o deploy.

Resultado esperado: o log do deploy mostra uma etapa de instalação, depois o `next build`, e então o contêiner sobe e o proxy encaminha seu domínio para ele.
O que conferir neste caminho:

- Veja se a versão do Node que o Railpack escolhe bate com o `engines`. Quando não bate, aparecem erros de sintaxe ou de dependência no build.
- O Railpack lê a configuração de variáveis de ambiente como `RAILPACK_BUILD_CMD` e `RAILPACK_INSTALL_CMD`. Conferi esses nomes na [documentação do Railpack](https://railpack.com/config/environment-variables), que também lista `RAILPACK_BUILD_APT_PACKAGES` e `RAILPACK_DEPLOY_APT_PACKAGES` para pacotes do sistema.
- Se você quer um healthcheck que o Coolify rode com curl, a imagem final precisa ter curl. O guia de healthcheck cobre isso: [healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Neste app eu não uso `output: 'standalone'`. O `next start` funciona bem e deixa a configuração simples. Eu defino `outputFileTracingRoot: process.cwd()` para fixar o tracing na pasta do projeto.

## Caminho 2: Dockerfile (mais controle)

Meu app maior usa um Dockerfile e `output: 'standalone'`. Aqui está a versão sem dados sensíveis. Os nomes são valores de exemplo.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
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

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Troque `<LTS_VERSION>` pela versão major do Node que o seu app suporta. Cada decisão do arquivo tem um motivo.

**Build multi-stage.** Dependências, build e runtime são etapas separadas. A etapa runner guarda só a saída standalone, então a imagem final não leva ferramentas de build, código-fonte nem dependências de desenvolvimento.

**Cache mounts do BuildKit.** A etapa `npm ci` faz cache de `/root/.npm`. A etapa de build faz cache do diretório de cache do webpack entre builds no servidor. O `sharing=locked` faz dois builds simultâneos esperarem um pelo outro em vez de corromper o cache. Só código compilado entra no cache.

**Build args versus env de runtime.** O Coolify passa como build args as variáveis marcadas como "Available at Buildtime". Elas existem na etapa builder e não ficam gravadas na imagem final. Os valores que o bundle do navegador precisa (`NEXT_PUBLIC_*`) têm que estar lá, porque o Next.js os embute em tempo de build. Segredos só de servidor devem ser só de runtime: o Coolify os injeta no contêiner em execução, e eu de propósito não os declaro como `ARG`. A exceção é um valor de que o build realmente precisa. No meu caso, é a URL do banco para as migrations. Uma chave que só envia source maps para um provedor de analytics é só de build e nunca chega ao contêiner de runtime.

**Migrations no build.** O Coolify não roda o `vercel-build` da Vercel. Movi as migrations para a etapa de build. Se a migration falha, o deploy falha e o contêiner antigo continua servindo. Isso é mais seguro do que subir código novo contra um schema velho. A guarda `test -n "$MY_DB_URL"` falha rápido quando a variável está faltando.

**Tire os `.env*` do standalone.** As últimas linhas de `rm` removem qualquer arquivo `.env` de `.next/standalone`, para que segredos nunca fiquem gravados numa camada da imagem. Também removo `standalone/public`, porque a etapa seguinte copia `public` de forma explícita.

**Usuário não-root.** O app roda com uid 1001. Se uma dependência for comprometida, ela não ganha root dentro do contêiner.

**HOSTNAME e PORT.** O `server.js` standalone lê os dois. A documentação do Next.js indica `PORT` e `HOSTNAME` como a forma de escolher os valores, por exemplo `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Sem `HOSTNAME=0.0.0.0`, o servidor pode ficar inacessível para o proxy ou para o healthcheck.

**curl.** O healthcheck do painel do Coolify roda dentro do contêiner com curl ou wget. A imagem slim não tem nenhum dos dois, então eu instalo o curl.

**HEALTHCHECK.** A verificação no nível da imagem usa o `fetch` nativo do Node, então funciona sem curl. A documentação do Coolify diz que um healthcheck do painel ativado substitui o `HEALTHCHECK` da imagem. Os detalhes estão no [guia de healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Escopo das variáveis de ambiente

A regra é simples. Se o navegador precisa dela, ela tem que existir no build. Se só o servidor usa, deixe só em runtime.

| Tipo de variável | Exemplo | Escopo no Coolify |
| --- | --- | --- |
| Pública, embutida no bundle do cliente | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (e runtime) |
| Segredo de servidor | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Só runtime |
| Necessária para o próprio build | `MY_DB_URL` (para migrations) | Buildtime, e runtime se o app usar |
| Chave de upload só de build | chave de upload de source maps | Só buildtime, nunca runtime |

Não marque um segredo como de build a menos que o build realmente precise dele. No Railpack vale a mesma regra: defina `NEXT_PUBLIC_*` como variáveis de build e os segredos como variáveis de runtime.

## Armadilhas da saída standalone

O `output: 'standalone'` cria `.next/standalone` com um `server.js` mínimo. A documentação do Next.js diz que ele não copia `public` nem `.next/static` por padrão, então você mesmo os copia para junto do `server.js`. O Dockerfile acima faz isso com três linhas `COPY`.

Mais três armadilhas, todas da [documentação do Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output):

- `outputFileTracingRoot` amplia a raiz do tracing quando há arquivos fora da pasta do projeto, como num monorepo.
- Arquivos que você lê em runtime via `process.cwd()` podem não entrar no tracing. Adicione com `outputFileTracingIncludes` ou eles vão faltar na imagem.
- Binários nativos (por exemplo, de uma biblioteca de ML ou de imagens) podem precisar de `outputFileTracingIncludes` e de bibliotecas do sistema na etapa runner. Quando saí do Nixpacks, tive que instalar na mão o runtime do OpenMP e o libGL para uma dependência nativa de ML.

## Railpack vs Dockerfile vs Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Configuração | Nenhum arquivo | Você escreve e mantém | `nixpacks.toml` opcional |
| Controle | Variáveis de ambiente e arquivo de config | Total | Moderado |
| Migrations no build | Chato | Fácil | Possível |
| Não-root, remover `.env` | Limitado | Sim | Limitado |
| Bibliotecas nativas | Via variáveis de pacotes apt | Você instala | Via pacotes Nix |
| Melhor para | Apps simples, sites pessoais | Apps complexos ou sensíveis | Setups que já existem |

Tirei o app maior do Nixpacks por um motivo concreto. O Nixpacks só aceita uma versão major do Node, então eu tinha um `nixpacks.toml` que fixava o Node por meio de um arquivo do nixpkgs fixado. Um Dockerfile fixa a imagem base exata e deixa tudo num único arquivo revisável. O custo foi que as bibliotecas nativas que o Nixpacks fornecia agora precisavam ser instaladas na mão.

## Rollback

Fazer rollback no Coolify significa redeploy de um commit ou de uma imagem anterior. Deixe esse plano claro antes de virar a chave.

- Mantenha a Vercel pronta para deploy na primeira semana, com o TTL do DNS reduzido, para poder voltar.
- No Coolify, faça o redeploy do commit anterior se uma release sair ruim.
- Com um healthcheck, a atualização gradual (rolling update) do Coolify espera o contêiner novo ficar saudável antes de remover o antigo, e mantém o antigo se o novo falhar. Isso vem da documentação do Coolify.
- Se você serve os assets do build por um CDN, mantenha os prefixos das releases antigas. Meu app maior envia os assets para um caminho por release e nunca apaga as antigas, então o redeploy de uma imagem velha ainda encontra os assets dela. Esse setup está no [guia do CDN com Cloudflare R2](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Nunca aponte a URL de um CDN de produção para assets que não foram enviados a partir daquele build exato.

## Checklist da virada

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Se a primeira chamada retornar qualquer coisa diferente de 200, resolva isso antes de mexer no DNS.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| O navegador mostra `undefined` num valor público | `NEXT_PUBLIC_*` foi definida só em runtime | Marque como Available at Buildtime e faça o redeploy |
| O build falha, `MY_DB_URL` vazia | A etapa de migration precisa dela no build | Marque como Available at Buildtime e mantenha fora do bundle do cliente |
| O deploy falha no healthcheck, mas o site funciona | A imagem não tem curl nem wget | Instale o curl (Dockerfile) ou os pacotes apt de deploy do Railpack |
| 502 ou "No available server" | O servidor escuta só em localhost dentro do contêiner | Defina `HOSTNAME=0.0.0.0` |
| Estilos e imagens dão 404 no standalone | `public` e `.next/static` não foram copiados | Adicione as linhas `COPY` junto do `server.js` |
| Em runtime falta um arquivo que o app lê | O arquivo não entrou no tracing do standalone | Adicione `outputFileTracingIncludes` |
| O cron nunca dispara | Os crons do `vercel.json` não rodam no Coolify | Crie uma Scheduled Task |
| Um módulo nativo não carrega | Falta uma biblioteca do sistema na imagem slim | Instale na etapa runner |

## Segurança

Aproveite a migração para apertar os parafusos.

- Coloque cada segredo na interface de ambiente do Coolify. Nunca faça commit, nunca deixe gravado numa camada da imagem e nunca cole num chat.
- Mantenha os segredos só em runtime. As variáveis de build ficam disponíveis para todas as etapas do build, então use só quando o build precisar.
- Tire os `.env*` da saída standalone, como o Dockerfile faz.
- Rode com um usuário não-root.
- Dê ao usuário do banco do app só os privilégios de que ele precisa. Se puder, use outro usuário, com mais permissões, para as migrations.
- Proteja as rotas de cron com um bearer token guardado numa variável de runtime. Veja o [guia de crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Troque qualquer segredo que já tenha passado por um painel da Vercel que você está deixando.

## Se você usa um agente de IA nisso

Agentes ajudam com Dockerfiles e configuração, mas defina as regras antes.

- Diga ao agente para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los. Use valores de exemplo.
- Faça-o mostrar comandos destrutivos (apagar volumes, mudanças de DNS, deploys forçados) e esperar sua aprovação.
- Dê as permissões mínimas: um token de API restrito e, primeiro, um projeto de staging.

## Perguntas frequentes

### Railpack ou Dockerfile: qual é melhor para Next.js no Coolify?
Use Railpack quando seu app for um build Next.js comum e você quiser zero configuração. Use um Dockerfile quando precisar de migrations no build, usuário não-root, saída standalone, cache mounts ou bibliotecas nativas.

### Os crons da Vercel funcionam no Coolify?
Não. A entrada `crons` do `vercel.json` só é lida pela Vercel. Recrie cada um como uma Scheduled Task do Coolify que chame a mesma rota.

### Preciso de `output: 'standalone'`?
Não. O `next start` funciona, e meu site pequeno usa. O standalone gera uma imagem menor e um simples `node server.js`, mas você mesmo precisa copiar `public` e `.next/static`.

### Onde coloco as variáveis NEXT_PUBLIC?
Defina como variáveis de build. O Next.js as embute no bundle do cliente durante o `next build`, então um valor só de runtime não chega ao navegador.

### Como faço rollback?
Faça o redeploy do commit ou da imagem anterior no Coolify. Se você usa um CDN para os assets do build, mantenha os prefixos das releases antigas para que a imagem velha ainda os encontre.

## Próximos passos

- Recrie cada cron: [Cron jobs para um app Next.js no Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Adicione o healthcheck: [Healthcheck do Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Sirva os assets por um CDN: [Next.js com Cloudflare R2 e wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Hospede um endpoint MCP no mesmo app: [Deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Se quiser mostrar a migração para o seu time, o [Subclip](subclip:inline-deploy-walkthrough) grava um tour curto da tela e o editor com IA faz o corte. Com o site no ar, o [Rankizz](rankizz:inline-post-migration-tracking) acompanha se as páginas migradas continuam indexadas e citadas nas buscas com IA.
