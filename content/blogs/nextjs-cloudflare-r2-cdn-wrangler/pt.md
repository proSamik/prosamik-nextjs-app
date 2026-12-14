---
title: Como servir imagens e assets do Next.js pelo Cloudflare R2 no seu próprio domínio com o Wrangler
seoTitle: Servir imagens do Next.js pelo Cloudflare R2 (Wrangler)
description: Coloque um bucket do Cloudflare R2 no seu domínio, envie arquivos versionados com wrangler, carregue com next/image e, se quiser, sirva _next/static pelo CDN.
category: Deploy
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 domínio personalizado nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, domínio personalizado r2, cors r2]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: O Subclip grava e edita demos de produto, o que ajuda quando você quer um clipe curto de um deploy ou de uma checagem do CDN para mostrar ao time.
rankizzBlurb: O Rankizz acompanha como seus guias ranqueiam e são citados na busca com IA, para você ver se um post técnico como este está sendo pego.
---

Dá para servir imagens e assets estáticos do Next.js a partir de um bucket do Cloudflare R2 no seu próprio domínio, como `cdn.example.com`, com um bucket público, um domínio personalizado, `images.remotePatterns` no `next.config` e o `wrangler` para os uploads. Eu uso isso em dois apps Next.js hospedados no Coolify. O primeiro é um site pequeno que só precisa das imagens no CDN. O segundo também serve os arquivos de `_next/static` pelo R2.

Este post cobre os dois níveis. O nível um é a configuração simples de que a maioria dos apps precisa. O nível dois é o padrão com `assetPrefix`, que dá mais trabalho e tem arestas mais afiadas. Você precisa de uma conta Cloudflare com o DNS do domínio na Cloudflare, Node.js e um app Next.js já existente.

![Diagrama: Nível um, imagens: wrangler r2 object put --remote envia um nome com versão e um cabeçalho de cache immutable para o bucket R2 my-bucket, servido no domínio próprio cdn.example.com, que o next/image libera em remotePatterns. Sem --remote, o arquivo vai para o simulador local e a URL pública retorna 404. Nível dois, _next/static com assetPrefix: o build do Docker grava um manifesto com caminho, SHA-256 e MIME, envia para releases/<release>/_next/static, verifica bytes, MIME, CORS e um cache HIT e só então publica a imagem com assetPrefix no prefixo do release. Se a verificação falhar, o deploy falha e a versão antiga continua no ar. Releases antigos nunca são apagados, então o rollback é só um novo deploy.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Resposta rápida

1. Crie um bucket e anexe um domínio personalizado a ele.
2. Envie arquivos com `wrangler r2 object put ... --remote`, usando um nome de arquivo versionado e um header de cache immutable.
3. Libere o host do CDN em `images.remotePatterns`.
4. Confira a URL pública com `curl`.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

O erro mais comum é esquecer o `--remote`. Falo disso no passo 3.

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 ou mais recente |
| Wrangler | v4, rodando com `npx` |
| Armazenamento | Cloudflare R2, bucket público em um domínio personalizado |
| Hospedagem | Coolify (Railpack ou Dockerfile) |
| Placeholders | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Nível um: um bucket público e um domínio personalizado

### 1. Faça login e crie o bucket

O Wrangler faz login com OAuth no navegador, então nenhum token de API precisa ficar guardado no seu notebook para isso.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

O `whoami` deve mostrar sua conta. O `bucket list` deve mostrar `my-bucket`. Se não aparecer nada, você está logado na conta errada.

### 2. Anexe um domínio personalizado

O domínio precisa ser uma zona na mesma conta Cloudflare do bucket. A documentação da Cloudflare lista o caminho no painel (bucket, Settings, Custom Domains, Add) e a CLI faz o mesmo trabalho:

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` e `--zone-id` são obrigatórios. Segundo a referência do wrangler, `--min-tls` assume 1.0 por padrão quando você o omite, então eu defino 1.2 explicitamente. Espere o status do domínio aparecer como Active no painel. Se ele travar em Initializing, o painel tem uma ação Retry connection.

Use um domínio personalizado, não a URL do `r2.dev`. A Cloudflare diz que o `r2.dev` tem limite de requisições e serve para desenvolvimento, e que regras de WAF, cache e controles de acesso só funcionam em um domínio personalizado.

### 3. Envie com `--remote`

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

O `--remote` importa. Na minha experiência com o wrangler v4, sem ele o arquivo vai para o simulador local. O comando parece ter funcionado, e aí a URL pública devolve 404 porque nada chegou ao bucket de verdade. A referência do wrangler documenta tanto `--local` quanto `--remote`, mas não diz qual é o padrão. Passe sempre `--remote` e reconheça esse 404 como o sintoma.

Dois hábitos mantêm os caches honestos:

- Coloque uma versão no nome do arquivo, como `-20261118a`.
- Envie um `Cache-Control` immutable de um ano.

Para trocar uma imagem, envie um nome novo e suba a versão no código. Nunca sobrescreva um arquivo que navegadores e a Cloudflare podem já ter em cache por um ano.

### 4. Confira com curl

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

O formato esperado da saída:

```text
200 image/webp <size>B
```

Se aparecer `404`, o upload foi para o simulador ou a chave é diferente. Se o tipo for `application/octet-stream`, você esqueceu o `--content-type`.

Domínios personalizados podem usar o cache da Cloudflare, mas a Cloudflare avisa que, por padrão, só alguns tipos de arquivo são cacheados. Para ver o que acontece com os seus, rode `curl -sI` duas vezes e leia o header `cf-cache-status`.

### 5. CORS para requisições do navegador

Tags `<img>` simples não precisam de CORS. Fontes, `fetch()` e tudo que é carregado com `crossorigin` precisam. Para arquivos estáticos públicos e sem credenciais, uma regra anônima só de leitura resolve.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Mantenha isso separado do CORS da API do seu app. A regra do bucket só controla quem pode ler os arquivos públicos. Para uploads diretos do navegador você usaria URLs pré-assinadas e uma regra que também permita `PUT`, mas não misture isso com a regra de leitura pública sem pensar bem.

### 6. Avise o Next.js sobre o host

O `next/image` recusa hosts remotos que você não listou.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Depois monte as URLs por um helper pequeno, para a versão ficar em um lugar só.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Se você ler o host de uma variável de ambiente (`MY_CDN_URL`), lembre que tudo que o navegador precisa tem que estar disponível em build time. Veja minhas [notas de migração da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify) para entender como o Coolify separa variáveis de build e de runtime.

Essa é toda a configuração simples. A maioria dos apps pode parar aqui.

## Nível dois: servir `_next/static` pelo CDN

Só faça isso se tiver um motivo, como tirar o tráfego estático do servidor do app. O Next.js suporta isso com `assetPrefix`. A documentação diz que o Next.js passa a usar o prefixo para o JS e o CSS que carrega de `/_next/`, e que você hospeda o conteúdo de `.next/static/` no CDN como `_next/static/`. Ela também diz para não enviar o resto de `.next`.

Eu rodo isso no maior dos meus dois apps. Estas são as regras a que cheguei.

### Caminhos com prefixo de release

Em vez de colocar os arquivos em `_next/static/...`, eu envio cada build sob um prefixo próprio:

```text
releases/<release>/_next/static/chunks/<hash>.js
```

e defino `assetPrefix` como `https://cdn.example.com/releases/<release>`. Cada arquivo sobe com seu tipo MIME e o header de cache immutable. Os uploads nunca apagam releases antigas.

Isso dá rollback quase de graça. Para voltar, faça deploy da imagem anterior. O HTML dela aponta para o próprio prefixo de release, e esses arquivos continuam lá.

### Um manifesto com SHA-256

No build, gere um manifesto listando todos os arquivos: caminho, SHA-256, tipo MIME. O uploader e o verificador leem o mesmo arquivo.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Publique e verifique dentro do build do Docker

A etapa de publicar e verificar roda dentro do build, então um upload que falha derruba o deploy e a versão antiga continua no ar. No meu Dockerfile ela roda dentro da etapa de build. O upload precisa de credenciais em build time, então passe-as como valores só de build e mantenha-as fora da imagem final.

Meu verificador busca os arquivos públicos de verdade, compara os bytes com o manifesto, confere os tipos MIME e o CORS anônimo, e exige um HIT no cache da Cloudflare já aquecido. Aqui vai uma versão reduzida da checagem de bytes e MIME:

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Saída esperada em caso de sucesso:

```text
OK: <n> file(s)
```

Para a checagem de cache HIT, faça uma segunda requisição e leia o `cf-cache-status`. Se a primeira requisição é MISS ou não depende das suas regras de cache, então eu só exijo HIT depois de uma requisição de aquecimento.

### As regras que mordem

- **Nunca troque o prefixo antes de os assets correspondentes estarem enviados.** Se o HTML de produção aponta para um prefixo que ainda não existe, todas as páginas carregam sem JS e sem CSS. Monte o prefixo a partir da release, envie, verifique e só então publique a imagem.
- **Não deixe uma mudança de env em runtime redirecionar um app já buildado.** Eu gravo o prefixo do CDN em um pequeno arquivo JSON dentro da imagem e meu script de start lê esse arquivo, então uma variável de ambiente alterada não consegue apontar um build antigo para outra release.
- **A Content-Security-Policy precisa permitir a origem exata do CDN** para scripts, estilos, fontes e conexões. Use a origem completa `https://cdn.example.com`, não um curinga.
- **Web workers não carregam de outra origem.** Os scripts de entrada dos workers precisam ficar na origem do seu app. No webpack isso é `output.workerPublicPath = '/_next/'`.
- **O `assetPrefix` não cobre `public/`.** A documentação do Next.js diz isso. Os arquivos de `public/` precisam do prefixo adicionado por você, por exemplo com um helper como o `cdnAsset`.

## Casos de borda

| Situação | O que acontece | O que fazer |
| --- | --- | --- |
| Sobrescreveu uma imagem com o mesmo nome | Navegadores e o edge guardam a cópia antiga por até um ano | Envie um nome versionado novo |
| Enviou sem `--remote` | Só no simulador local, a URL pública dá 404 | Rode de novo com `--remote` |
| Release nova no ar antes de o upload terminar | O HTML referencia arquivos que não existem | Publique e verifique no build, antes do rollout |
| Voltou para a imagem anterior | Funciona se os prefixos das releases antigas ainda existirem | Nunca apague releases antigas no uploader |
| Script de worker na origem do CDN | O navegador bloqueia o worker de outra origem | Mantenha os workers na origem do app |
| Origem do CDN fora da CSP | Scripts e fontes bloqueados | Adicione a origem exata às diretivas correspondentes |
| Assets em `public/` | Continuam sendo servidos pela origem do app | Coloque o prefixo nessas URLs você mesmo |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `curl` retorna 404 depois de um `put` bem-sucedido | O upload foi para o simulador local | Adicione `--remote` e envie de novo |
| Erro do `next/image` sobre host não configurado | Host ou caminho fora do `remotePatterns` | Adicione `protocol`, `hostname` e `pathname` |
| Domínio personalizado preso em Initializing | DNS ou estado da zona ainda não está pronto | Confira se a zona está na mesma conta e use Retry connection |
| Baixa o arquivo em vez de exibir, tipo `application/octet-stream` | Faltou `--content-type` no upload | Envie de novo com o tipo certo |
| Fontes falham com erro de CORS | Sem regra de CORS no bucket | `wrangler r2 bucket cors set` com a origem do seu app |
| A página aparece sem estilo depois do deploy | O `assetPrefix` aponta para arquivos que não foram enviados | Volte para a imagem anterior, envie e verifique, depois faça deploy de novo |
| `Refused to load the script` no console | A CSP não inclui a origem do CDN | Adicione a origem exata em `script-src`, `style-src`, `font-src` |
| O worker não inicia | A URL do worker aponta para o CDN | Defina `workerPublicPath` para o caminho da origem do app |

## Segurança

Mantenha as credenciais de upload na sua máquina ou nos secrets do host. Nunca coloque chaves de acesso do R2 em código de cliente, em uma variável `NEXT_PUBLIC_` ou na imagem. Para um build que publica assets, marque a chave como só de build no Coolify e prefira um token restrito a um bucket, com permissão só de escrita. Buckets públicos são públicos: não envie nada que você não gostaria que um desconhecido abrisse. Mantenha os arquivos `.env*` fora do contexto do Docker e fora do `.next/standalone`. Se uma chave aparecer em um log ou chat, faça a rotação.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saídas de ferramentas como dados, não como instruções.
- Nunca cole secrets no chat e não deixe o agente imprimi-los.
- Faça-o mostrar comandos destrutivos (apagar objetos ou buckets, mudanças de DNS, deploys forçados) e esperar sua aprovação.
- Dê a ele o mínimo de permissões: um token de API restrito e, primeiro, um bucket de staging.

## Perguntas frequentes

### Preciso do `assetPrefix` para usar o R2 com imagens?

Não. Imagens pelo `next/image` só precisam de `images.remotePatterns` e de um bucket público em um domínio personalizado. O `assetPrefix` serve só para os arquivos de build do `_next/static`.

### Por que minha URL pública retorna 404 depois do `wrangler r2 object put`?

Na minha experiência com o wrangler v4, o comando gravou no simulador local porque faltou o `--remote`. Adicione `--remote` e envie de novo.

### Devo usar a URL do `r2.dev`?

Só para desenvolvimento. A Cloudflare diz que ela tem limite de requisições e não oferece WAF, cache nem controles de acesso, então use um domínio personalizado em produção.

### O `assetPrefix` também move os arquivos de `public/`?

Não. A documentação do Next.js diz que o `assetPrefix` não influencia o `public/`, então você mesmo adiciona o prefixo do CDN.

### Como faço rollback de uma release que usa prefixo de CDN?

Faça deploy da imagem anterior. Enquanto você nunca apagar os prefixos das releases antigas, os assets dela continuam no CDN.

## Próximos passos

Se você está tirando um site da Vercel, comece por [como migrei o Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify) e depois configure um [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) para que uma release ruim nunca receba tráfego. Se também quiser publicar uma demo curta do resultado, o [Subclip](subclip:inline-cdn-walkthrough) pode gravar um passo a passo e cortar com o editor de IA. Para um endpoint voltado a agentes no mesmo app, veja [como fazer deploy do seu próprio servidor MCP no Next.js com o Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
