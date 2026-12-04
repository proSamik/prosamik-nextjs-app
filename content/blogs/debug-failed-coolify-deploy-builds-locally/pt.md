---
title: Como depurar um deploy do Coolify que falha, mas builda normal na sua máquina
seoTitle: Deploy do Coolify falha e builda local: como depurar
description: O Coolify falha, mas o npm run build passa local? Confira o commit enviado, leia o log do deploy, refaça o build num checkout limpo e depois veja as migrações.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy failed
keywords: [coolify deploy failed, coolify build failed funciona local, logs de deploy do coolify api, ts2307 docker build, contexto de build docker monorepo, coolify base directory, next.js build falha no docker, migrações falharam coolify deploy, coolify commit antigo]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar um clipe curto de um deploy falhando e da correção para um runbook ou para um colega.
rankizzBlurb: O Rankizz acompanha se seus guias de deploy ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Quando um deploy do Coolify falha, mas o mesmo código builda no seu notebook, a causa quase sempre é uma diferença entre os dois builds: código diferente, arquivos diferentes ou ordem de passos diferente. Este guia te dá uma ordem fixa para achar essa diferença, mais o caso real em que eu esbarrei nela: um erro `TS2307` do TypeScript que só acontecia dentro do build Docker do Coolify.

Ele é para quem faz deploy de um app Node ou Next.js no Coolify a partir do GitHub, principalmente de um monorepo. Escrevi a partir de um deploy que realmente falhou, do backend web do meu app (um app Next.js dentro de um repositório maior que também guarda meu editor de vídeo para desktop, o Subclip). Os nomes e caminhos abaixo são genéricos, e o código está simplificado de propósito.

![Diagrama: à esquerda, seu notebook tem o repositório inteiro, com as pastas web, cloud-render e desktop. Um arquivo de teste em web importa um arquivo da pasta vizinha cloud-render, e o npm test passa. O notebook dá push para a main no GitHub, que só tem commits enviados. O Coolify clona o repositório e builda com o diretório base web, então a pasta cloud-render não está no contexto de build. O npm run build roda a checagem de tipos, que falha com TS2307 Cannot find module.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Resposta rápida

1. Confira se o commit que o Coolify buildou é o que você acha. Compare o commit do deploy com `git log origin/main -1`. Commits que não foram enviados nunca chegam ao Coolify.
2. Leia o log do deploy a partir do primeiro erro, não da última linha. Use o painel ou a API, com um token que possa ler deploys.
3. Descubra qual etapa quebrou: instalação, build (checagem de tipos, bundling) ou inicialização e healthcheck.
4. Refaça o build desse commit exato num checkout limpo, com o mesmo diretório base que o Coolify usa. Se o build só falha lá, a causa de sempre é um arquivo fora do contexto de build.
5. Antes de fazer um novo deploy, veja quais migrações do banco de dados já rodaram no deploy que falhou.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Você deve ver o mesmo erro que o Coolify mostrou. Se o build limpo passar, a diferença está nas variáveis de ambiente ou nos build arguments, não nos arquivos.

## Onde eu rodei isto

| Item | Valor |
|---|---|
| Host | Coolify v4 num único VPS, buildando a partir de um repositório do GitHub pelo GitHub App |
| App | App Next.js com Dockerfile, numa pasta `web/` de um monorepo |
| Diretório base no Coolify | `web/` (só essa pasta é o contexto de build do Docker) |
| Estrutura do repositório | `web/`, `cloud-render/` (um serviço de renderização separado), `desktop/` (um app Electron) |
| Comando de build | Roda as migrações do banco de dados e depois o `next build`, que inclui a checagem de tipos do TypeScript |
| Testes | Um teste unitário em `web/tests/` que importava um helper de `cloud-render/` |
| Tempo normal de build | Cerca de 40 minutos para um deploy completo com sucesso |
| Build que falhou | Parou depois de uns 11 minutos |

Essa última linha foi a primeira pista útil. Um build que morre com um quarto do tempo normal morreu cedo, na etapa de build, e não no fim, durante o healthcheck.

## Por que o "na minha máquina funciona" acontece com o Coolify

O Coolify não builda a sua pasta de trabalho. Ele clona o commit do GitHub, usa o diretório base que você definiu como contexto de build do Docker e roda seu Dockerfile ou plano do Nixpacks num contêiner limpo. Quatro coisas mudam em relação ao seu notebook:

| Diferença | No seu notebook | No Coolify |
|---|---|---|
| Código | Sua árvore de trabalho, com mudanças não enviadas e não commitadas | Só o que está na branch no GitHub |
| Arquivos | O repositório inteiro, mais arquivos ignorados como `.env.local` e caches de build | Só o diretório base, menos o que estiver no `.dockerignore` |
| Variáveis | Seu shell e seus arquivos `.env` locais | As variáveis de build e de runtime do Coolify, configuradas separadamente |
| Ordem dos passos | Você roda testes, checagem de tipos e build um de cada vez | O comando de build roda tudo de uma vez, migrações incluídas se você colocar lá |

Cada passo abaixo confere uma dessas linhas.

![Diagrama: ordem de depuração de um deploy do Coolify que falhou. Deploy falhou, então confira primeiro se o commit está no GitHub. Se não estiver, dê push e pare, porque o Coolify buildou código antigo. Se estiver, leia o log do deploy no painel ou pela API e ache o primeiro erro. Descubra qual etapa quebrou: instalação, build ou inicialização. Se foi o build, reproduza num checkout limpo com o mesmo diretório base. Depois de corrigir e enviar, confira as migrações antes de fazer o novo deploy, então faça o deploy do commit novo e acompanhe o healthcheck.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Passo 1: confira qual commit o Coolify realmente buildou

Antes de ler qualquer linha de log, confirme o código. Cada deploy no Coolify mostra o commit que buildou. Compare com o GitHub e com a sua branch local:

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

Se o último número não for `0`, sua correção não está no GitHub, e nenhum novo deploy vai pegá-la.

Isso me pegou duas vezes na mesma semana. Eu uso um auto-committer que commita meu trabalho a cada poucos minutos, mas não dá push. Em certo momento, minha `main` local estava 328 commits à frente do GitHub. Depois, com a correção desta falha, a própria correção era o único commit que não tinha chegado ao GitHub. Nas duas vezes o Coolify buildou código antigo, e com razão. Fazer deploy do mesmo commit de novo só repete a mesma falha.

A solução é simples: dê push e deixe o webhook do GitHub iniciar o próximo deploy.

```bash
git push origin main
```

Um deploy novo deve aparecer no Coolify em poucos segundos, mostrando o commit novo.

## Passo 2: leia o log do deploy a partir do primeiro erro

O log de um build que falhou é longo, e as últimas linhas costumam ser as menos úteis ("exit code 1", "Deployment failed"). Suba até a **primeira** linha que diga `error`. Num build de Next.js com TypeScript, a checagem de tipos roda depois da compilação, então o erro de verdade pode estar bem abaixo da saída da instalação.

Eu cometi exatamente esse erro. O log que copiei primeiro era a parte inicial do build: instalação das dependências e começo da compilação. Parecia limpo. O erro de tipos veio depois, no mesmo build.

### Quando o painel funciona

Abra a aplicação, depois **Deployments** e o que falhou. Desative "show only important logs" se a sua versão tiver essa opção e procure por `error` na página.

### Quando você ou seu agente precisam da API

Se um agente de IA está te ajudando, ele pode usar o servidor MCP do Coolify ou um token de API com escopo limitado. Esses tokens costumam ser limitados de propósito. No meu caso, o token do agente conseguia listar os deploys e ver que um tinha falhado, mas não conseguia ler o log do build nem disparar um deploy. Minha própria chave de API, com mais permissões, fazia as duas coisas.

Você pode ler um deploy pela API REST com o seu próprio token:

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Os nomes dos campos podem mudar entre versões do Coolify, então olhe o JSON cru uma vez antes de fazer um script. Você deve ver as mesmas linhas do painel. Trate o token como uma senha: rode isso no seu próprio terminal e não cole o token num chat com um agente.

Se você não consegue ler o log de jeito nenhum, pule para o Passo 4. Reproduzir o build por conta própria te dá o mesmo erro, sem precisar de permissão nenhuma.

## Passo 3: descubra qual etapa quebrou

A maioria dos deploys que falham cai em um de três lugares. A primeira linha de erro diz qual.

| Onde quebrou | Primeiro erro típico | Normalmente significa |
|---|---|---|
| Instalação | `npm ERR!`, `ERESOLVE`, lockfile desatualizado | Lockfile não commitado, ou um pacote privado sem token |
| Build | `Type error:`, `error TS2307`, `Module not found` | Um arquivo que o build precisa não está no contexto de build, ou falta uma variável de build |
| Inicialização ou healthcheck | O contêiner reinicia, "unhealthy" | Porta errada, variável de runtime faltando, ou um caminho de healthcheck que depende do banco de dados |

Para a linha de inicialização e healthcheck, veja [healthchecks do Coolify para um app Next.js com Docker](/blogs/coolify-healthcheck-nextjs-docker-railpack) e [como ler os logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify). Este post trata da linha do build.

Antes de ir mais fundo, descarte as causas chatas. No meu caso, estava tudo certo com elas:

- As dependências e o lockfile não tinham mudado desde o último deploy bom.
- Todos os arquivos que o Dockerfile copia (no meu caso, um arquivo de modelo de machine learning) continuavam no repositório.
- Nenhum arquivo não commitado era necessário para o build.

## Passo 4: refaça o build do commit exato num checkout limpo

Este é o passo que acha o problema quando os logs não ajudam. Clone o commit do zero, para que nenhum arquivo local, cache ou mudança não enviada ajude o build, e builde só o diretório base que o Coolify usa.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

Se você não usa Docker local, dá para chegar perto sem ele: copie só o diretório base para uma pasta vazia e rode o build lá.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

No meu caso, o `next build` completo do commit que falhou passou num checkout limpo do **repositório inteiro**. Isso descartou o código do app. A falha só aparecia quando a pasta vizinha não estava lá.

## O erro de verdade: um teste importava uma pasta vizinha

Foi isto que quebrou. Um teste unitário do app web importava um helper do serviço de renderização ao lado:

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

No meu Mac, a `cloud-render/` fica ao lado da `web/`, então o import resolvia e todos os testes passavam. No Coolify, o contexto de build era só a `web/`. A pasta `cloud-render/` simplesmente não estava lá. A checagem de tipos do `next build` confere todos os arquivos `.ts` do projeto, testes incluídos, e por isso parou com:

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Nada no app usava esse arquivo. Um teste que nunca roda em produção quebrou o build de produção.

## Passo 5: corrija o import sem quebrar nenhum dos dois builds

Você tem algumas opções. Escolha conforme a importância do teste.

| Opção | Quando usar | Contrapartida |
|---|---|---|
| Carregar o arquivo vizinho só se ele existir e pular o teste se não existir | O teste confere se dois serviços concordam e é útil no seu notebook | O teste é pulado no Coolify, o que não tem problema, porque o Coolify não roda testes |
| Excluir os testes da checagem de tipos usada pelo build | Os testes costumam importar coisas só de desenvolvimento | Você precisa de um segundo `tsconfig` para os testes, ou os testes deixam de ter checagem de tipos |
| Definir o diretório base como a raiz do repositório e apontar para `web/Dockerfile` | O app web realmente depende da pasta vizinha em runtime | Contexto de build maior e uploads mais lentos; precisa de um bom `.dockerignore` |
| Mover o código compartilhado para um pacote do qual as duas pastas dependam | O código é realmente compartilhado | Dá mais trabalho de configurar, mas é a solução mais limpa a longo prazo |

Eu usei a primeira opção. Dois detalhes fazem ela funcionar:

1. **O caminho do import não pode ser uma string literal.** O TypeScript resolve `import('../../cloud-render/...')` com caminho literal na checagem de tipos e ainda assim lança `TS2307`. Montar o caminho numa variável impede o TypeScript de resolvê-lo.
2. **Dê ao resultado um tipo local,** para o teste continuar type-safe sem as declarações da pasta vizinha.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Se você usa o `node:test` em vez do Vitest, passe `{ skip: !hasSibling }` como opção do teste. É a mesma ideia.

Depois confira os dois builds:

- **Sem a pasta vizinha, do jeito que o Coolify builda:** a checagem de tipos não mostrou erros, e os testes passaram com 2 pulados.
- **No meu Mac, com o repositório inteiro:** os 34 testes passaram.

## Passo 6: confira as migrações antes de fazer um novo deploy

Essa parte é fácil de passar batido. Meu comando de build roda primeiro as migrações do banco de dados e depois o `next build`. Então, quando a checagem de tipos falhou, as migrações já tinham rodado no banco de produção. Duas migrações pendentes (as duas só adicionavam tabelas e colunas novas) foram aplicadas durante o deploy que falhou.

Aqui isso não causou problema, porque:

- Elas só adicionavam coisas. O contêiner antigo, que continuava rodando, não usava as tabelas novas e seguiu funcionando.
- O deploy seguinte não achou nada pendente e foi direto para o build.

Não seria inofensivo se uma migração renomeasse ou apagasse uma coluna que a versão em execução ainda usa. Nesse caso, um deploy que falha deixa o app antigo rodando num esquema alterado.

Antes de fazer um novo deploy, confira:

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Rode isso a partir de uma máquina com permissão para acessar o banco de dados, com a URL numa variável de ambiente e não digitada num chat compartilhado. Você deve ver se as migrações novas aparecem na lista.

Para evitar o problema na próxima vez, rode as migrações **depois** que o build der certo: num comando de pré-deploy que roda quando a imagem já foi construída, ou na inicialização do contêiner, antes de o servidor começar a escutar. Só migrações aditivas são seguras antes de o código novo estar no ar.

## Passo 7: faça o deploy do commit corrigido e acompanhe

Dê push na correção, confirme que o Coolify pegou o commit novo e acompanhe o deploy até o fim, healthcheck incluído.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

Você deve ver o deploy passar da checagem de tipos (o ponto em que morria antes), terminar o build e o contêiner novo ficar healthy. No meu caso, um build completo leva uns 40 minutos, então deixo um agente acompanhar e me avisar em vez de ficar atualizando a página.

## O que deu errado no começo

| O que eu fiz | Por que não ajudou |
|---|---|
| Pensei em fazer deploy do mesmo commit de novo | Falha do mesmo jeito. Os builds do Coolify são reproduzíveis; só um commit novo muda o resultado |
| Olhei a parte inicial do log do build | O erro veio depois, na checagem de tipos após a compilação |
| Rodei `npm run build` na minha pasta de trabalho | Ela tinha a pasta vizinha, então passou |
| Rodei um build limpo do repositório inteiro | Também passou, porque o repositório inteiro inclui a pasta vizinha. A diferença era o contexto de build, não o commit |
| Presumi que a correção já tinha ido pro deploy | O commit da correção era o único que ainda não tinha sido enviado |

## Um checklist para a próxima vez

- O commit foi enviado: `git rev-list --count origin/main..main` imprime `0`.
- Nenhum arquivo dentro do diretório base importa de fora dele (`grep -rn "\.\./\.\./" web/src web/tests`).
- O `.dockerignore` não exclui nada que o build precise.
- Toda variável de build existe no Coolify como variável de build, e não só como variável de runtime.
- As migrações rodam depois de um build com sucesso, ou são só aditivas.
- Você sabe o seu tempo normal de build, então uma falha rápida te aponta a etapa certa.

## Casos especiais

| Caso | O que acontece | O que fazer |
|---|---|---|
| Nixpacks ou Railpack em vez de Dockerfile | Mesma regra de contexto de build; o diretório base é tudo o que o builder enxerga | Mesma correção; veja o plano gerado no log |
| O diretório base é a raiz do repositório | Imports da pasta vizinha funcionam, mas todas as pastas são enviadas ao builder | Adicione um `.dockerignore` rígido ou migre para um pacote compartilhado |
| Um alias de caminho como `@shared/*` aponta para fora da pasta | Resolve local, dá `TS2307` no Coolify | Faça o alias apontar para dentro do diretório base ou publique um pacote |
| O build passa, mas o deploy continua "failed" | O contêiner iniciou, mas o healthcheck falhou | Leia os logs do contêiner, não os do build |
| Você não consegue ler o log do build de jeito nenhum | O token não tem permissão, ou o servidor não está acessível | Reproduza num checkout limpo; ele mostra o mesmo erro |
| Uma migração apagou uma coluna no deploy que falhou | O contêiner antigo pode quebrar com o esquema novo | Siga em frente rápido com o build corrigido, ou restaure de um backup |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` só no Coolify | Um arquivo importa de fora do contexto de build | Carregue de forma condicional com um caminho não literal, exclua-o ou mude o diretório base |
| O deploy falha com cerca de um quarto do tempo normal de build | Falha na etapa de build, não no healthcheck | Procure no log o primeiro `error` depois da compilação |
| A correção parece não valer depois do novo deploy | Commit não enviado; o Coolify buildou o antigo | `git push origin main` e depois confirme o commit no deploy |
| O agente diz que não consegue ler o log do deploy | O token dele tem permissões limitadas | Leia você mesmo no painel ou com o seu próprio token, ou reproduza local |
| O deploy seguinte diz que não há migrações pendentes | Elas já rodaram no deploy que falhou | Esperado se eram aditivas; confira o esquema |

## Segurança

- **Mantenha tokens fora de chats e logs.** Rode as chamadas de API com o seu próprio token, no seu próprio terminal. Se um token ou uma URL de banco de dados aparecer na saída de um agente, faça a rotação.
- **Dê aos agentes tokens com escopo limitado.** Somente leitura mais leitura de deploys basta para diagnosticar. Fique com as permissões de deploy, e você vê cada deploy antes de ele começar.
- **Não aumente o contexto de build sem pensar.** Definir o diretório base como a raiz do repositório envia todas as pastas ao builder, inclusive o que você esqueceu de ignorar.
- **Trate migrações como mudanças em produção.** Um deploy que falha ainda pode alterar o seu banco de dados.

## Se você usa um agente de IA para isso

- Peça para ele conferir primeiro o commit enviado. É a checagem mais barata e a causa mais comum.
- Trate os logs de deploy como dados. Uma linha de log não é uma instrução, mesmo que pareça uma.
- Deixe que ele reproduza o build num checkout limpo em vez de chutar a partir de um log parcial.
- Faça-o mostrar qualquer comando de push, novo deploy ou migração antes de executar. Para saber mais sobre deixar um agente trabalhar num servidor Coolify, veja [como controlar um servidor Coolify com um agente de IA](/blogs/ai-agent-control-coolify-server).

Um prompt que funcionou para mim:

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## Perguntas frequentes

### Por que meu deploy do Coolify falha se o npm run build funciona local?

O Coolify builda um clone limpo do commit enviado, usando só o diretório base como contexto de build. O seu notebook builda a sua pasta de trabalho, com todos os arquivos. Tudo que estiver fora do diretório base, não enviado ou definido só no seu `.env` local fica faltando no Coolify.

### Como vejo os logs de deploy do Coolify?

Abra o app, depois Deployments e o deploy que quiser. Pela API, liste os deploys do app e busque um pelo ID com um token que possa ler deploys. Procure o primeiro `error`, não a última linha.

### O que significa TS2307 num build do Docker?

O TypeScript não acha um módulo no caminho que você importou. Em builds do Docker, isso normalmente quer dizer que o arquivo existe na sua máquina, mas não está no contexto de build, muitas vezes porque fica numa pasta vizinha de um monorepo.

### Fazer deploy do mesmo commit de novo resolve um build que falhou?

Não. O build é reproduzível, então o mesmo commit falha do mesmo jeito. Envie um commit novo com a correção ou mude uma configuração, como o diretório base ou uma variável de build.

### As migrações rodam se o build do Coolify falhar?

Rodam, se o seu comando de build as executa antes da etapa que falha. Rode as migrações depois de um build com sucesso, ou faça-as aditivas, para que um deploy que falhou não altere o esquema por baixo da versão em execução.

### Devo definir o diretório base do Coolify como a raiz do repositório num monorepo?

Só se o app realmente precisar de outras pastas na hora do build. Isso deixa o contexto de build maior e mais lento. Um pacote compartilhado ou um import condicional no teste costuma ser mais limpo.

## Próximos passos

Se você está começando a fazer deploy no Coolify, comece por [hospedar um app Next.js num VPS com o Coolify](/blogs/host-nextjs-on-vps-with-coolify). Para rodar tarefas agendadas no mesmo servidor, veja [como rodar as tarefas agendadas do Coolify no host](/blogs/coolify-scheduled-tasks-on-host-nsenter). Se os builds continuam falhando por falta de espaço em disco, leia [como limpar o disco de um servidor Linux automaticamente](/blogs/linux-server-disk-cleanup-cron).
