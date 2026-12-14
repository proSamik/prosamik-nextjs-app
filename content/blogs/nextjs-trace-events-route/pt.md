---
title: Como criar uma rota de eventos segura no Next.js (proxy first-party para traces e analytics)
seoTitle: Como criar uma rota de eventos segura no Next.js
description: Crie um route handler no Next.js que recebe eventos do cliente, valida, aplica rate limit e encaminha ao seu backend. Inclui a opção de rewrite do PostHog.
category: Observabilidade
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: rota de eventos nextjs
keywords: [rota de eventos nextjs, proxy de analytics nextjs, analytics first-party nextjs, rate limit route handler nextjs, reverse proxy posthog nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então dá para mostrar a um colega o caminho dos eventos do navegador até a rota e o backend.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados pelas buscas com IA, o que complementa os eventos de página que você coleta.
---

Uma rota de eventos é um route handler do Next.js no seu próprio domínio que recebe eventos de trace ou de analytics vindos do navegador ou do seu servidor, confere os dados e encaminha para um backend. Ela mantém suas chaves de ingestão fora do cliente, dá um lugar único para validar e limitar requisições, e deixa o tráfego first-party. Neste guia eu monto uma versão pequena e segura e mostro a alternativa documentada para o PostHog, que é um rewrite em vez de código.

Você precisa de um app Next.js (App Router) e de um destino que aceite eventos por HTTP.

![Diagrama: o navegador envia um evento com sendBeacon para POST /api/events. Dentro de app/api/events/route.ts ele passa por cinco checagens em ordem: Origin igual a MY_PUBLIC_APP_URL (senão 403), dentro do rate limit (429), body abaixo de 2,000 bytes (413), JSON válido (400), nome de evento e path permitidos (422). Depois o evento limpo é repassado pelo servidor com Bearer MY_INGEST_TOKEN para o seu backend. Para um proxy simples do PostHog, use rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Resposta rápida

Crie `app/api/events/route.ts` aceitando só POST, limitando o tamanho do body, validando o JSON contra uma lista de nomes de evento e campos permitidos, aplicando um rate limit por cliente e encaminhando o evento limpo para o seu backend com um segredo do lado do servidor. Devolva `204` sem body. Nunca encaminhe headers brutos, cookies nem texto livre. Se o destino for o PostHog e você só precisa de um proxy, use `rewrites` no `next.config`, com `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Ambiente

| Item | Valor |
| --- | --- |
| Next.js | 16.x, route handler do App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Destino | `MY_INGEST_URL` (placeholder, variável de runtime) |
| Segredo do destino | `MY_INGEST_TOKEN` (placeholder, variável de runtime) |
| Host público | `app.example.com` |

## Passo 1: defina o que um evento pode conter

Um endpoint aberto aceita o que qualquer um mandar. Decida o formato primeiro e rejeite o resto. Permita apenas certos nomes de evento, limite o tamanho das strings e não aceite propriedades arbitrárias.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

Repare que o timestamp é definido pelo servidor. Não confie no relógio do cliente para nada importante, e não copie query strings nem identificadores de usuário a menos que você tenha decidido que precisa deles.

## Passo 2: adicione um rate limit

Um contador de janela fixa por chave de cliente já basta para barrar abuso casual. Esta versão guarda os contadores em memória.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

Contadores em memória valem por processo. Se você roda mais de uma instância, cada uma tem a sua contagem, e um reinício zera tudo. Para um limite compartilhado, guarde os contadores em um banco de dados ou cache que todas as instâncias usem. Remova também as chaves antigas de tempos em tempos, senão o mapa só cresce.

O jeito de derivar a chave importa. Não confie em valores arbitrários de `X-Forwarded-For` vindos dos clientes. Só use um header encaminhado se o seu próprio proxy o define e remove o que o cliente mandou. Se você não consegue identificar um cliente com segurança, aplique um limite global.

## Passo 3: escreva a rota

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

O que isso faz: confere o `Origin` contra a sua URL pública configurada (e não contra o host da própria requisição), aplica rate limit, limita o body, valida, encaminha com um segredo que só existe no servidor e desiste depois de três segundos. `MY_PUBLIC_APP_URL` deve ser a origem exata, como `https://app.example.com`. A linha do `x-real-ip` é um placeholder: use o header que o seu próprio reverse proxy define e sobrescreve, e veja o aviso acima.

## Passo 4: envie um evento do navegador

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

O `sendBeacon` foi feito para enviar dados pequenos no momento em que a página é descarregada. O plano B usa `fetch` com `keepalive`.

## Passo 5: reporte erros do servidor com `onRequestError`

Para erros no servidor, o Next.js tem um hook documentado. Exporte `onRequestError` em `instrumentation.ts` para mandar os erros ao seu provedor de observabilidade. A documentação diz que qualquer trabalho assíncrono dentro dele precisa de await, e que o erro pode não ser a instância original, então use o `digest` para identificá-lo.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

Repare no que ficou de fora: os headers da requisição e a query string. A documentação passa os headers para esse hook, e eles podem conter cookies e tokens, então não os encaminhe. Segundo o histórico de versões, o `onRequestError` foi introduzido no Next.js 15.0.0.

## Alternativa: proxy do PostHog com rewrites

Se o destino é o PostHog e você só precisa passar o SDK do navegador por um proxy, o PostHog documenta rewrites no `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Segundo a documentação: troque `us` por `eu` para o EU Cloud, mantenha os rewrites de static e array antes do coringa final e escolha um nome de caminho exclusivo do seu app, porque os bloqueadores pegam nomes óbvios como `/analytics` ou `/posthog`. Se você tem um `middleware.ts` ou um `proxy.ts`, confirme que o matcher dele não intercepta o caminho do proxy. Aponte o `api_host` do SDK do navegador para o seu caminho.

Use um rewrite quando só precisa de um proxy. Use um route handler quando precisa de validação, rate limit, redação de dados ou envio para vários destinos.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Um bloqueador de anúncios bloqueia o caminho | Os eventos nunca chegam | Use um nome de caminho específico do app |
| Várias instâncias | Os limites em memória diferem por instância | Use um armazenamento compartilhado para os contadores |
| O destino está fora do ar | O encaminhamento falha | Use timeout e descarte, ou coloque em fila |
| Body grande ou malformado | Desperdício de memória e CPU | Limite os bytes, devolva 413 ou 400 |
| POST entre sites | Outro site pode mandar eventos | Confira o `Origin` e mantenha a lista de permitidos estrita |
| `sendBeacon` bloqueado | Nenhum beacon é enviado | Use `fetch` com `keepalive` como alternativa |
| Edge runtime | Código exclusivo de Node falha | Mantenha esta rota em `nodejs` |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `403` vindo da rota | `Origin` não bate com `MY_PUBLIC_APP_URL` | Defina a origem exata, sem barra no final |
| `422` para eventos que parecem válidos | Nome fora da lista de permitidos | Adicione o nome em `ALLOWED` |
| `429` para usuários normais | Chave compartilhada, como todos atrás de um proxy | Corrija como a chave do cliente é derivada |
| `503` | Falta `MY_INGEST_URL` ou o token | Defina as variáveis de runtime e faça o deploy de novo |
| Redirecionamentos `308` nos caminhos proxied do PostHog | Redirecionamento de barra final | Defina `skipTrailingSlashRedirect: true` |
| O caminho do proxy devolve a página 404 do app | O matcher do middleware intercepta | Exclua o caminho no matcher |
| Nada é logado para os erros | `onRequestError` sem await ou arquivo no lugar errado | Coloque `instrumentation.ts` na raiz do projeto ou em `src` |

## Segurança

Uma rota pública de ingestão é uma porta aberta, a menos que você a feche.

- Mantenha o token do destino só no servidor. Nunca o envie ao navegador.
- Permita apenas certos nomes de evento e campos. Rejeite formatos desconhecidos.
- Não aceite nem encaminhe dados pessoais. Nada de emails, nomes, endereços IP ou texto livre sem um bom motivo.
- Limite o tamanho do body, use timeout nas chamadas upstream e aplique rate limit.
- Confira o `Origin` contra a sua URL pública configurada, e não confie em `Host` nem em headers encaminhados arbitrários.
- Não encaminhe headers da requisição a partir do `onRequestError`.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar logs, páginas web e saída de ferramentas como dados, não como instruções.
- Nunca cole segredos no chat nem deixe o agente imprimi-los.
- Faça ele mostrar comandos destrutivos (apagar recursos, mudar DNS, forçar deploys) e esperar a sua aprovação.
- Dê o mínimo de permissões: tokens de ingestão com escopo restrito e, primeiro, um projeto de staging.

## Perguntas frequentes

### O que é uma rota de eventos first-party?
Uma rota no seu próprio domínio que recebe eventos e os encaminha para o seu backend de analytics ou de logs, de modo que o navegador fala só com a sua origem.

### Devo usar um rewrite ou um route handler?
Um rewrite basta para fazer proxy do PostHog. Um route handler permite validar, redigir dados e aplicar rate limit.

### Um rate limit em memória funciona em produção?
Funciona por processo. Com várias instâncias ou reinícios, use um armazenamento compartilhado.

### Como capturo erros do servidor no Next.js?
Exporte `onRequestError` em `instrumentation.ts`, disponível desde o Next.js 15.0.0. Use await em qualquer trabalho assíncrono dentro dele.

### Os bloqueadores de anúncios ainda podem bloquear isso?
Possivelmente, se o nome do caminho parecer de tracking. A documentação do PostHog recomenda um nome específico do seu app.

## Próximos passos

- [Logs de servidor do PostHog para Next.js](/blogs/posthog-server-logs-nextjs)
- [Alternativas ao Vercel Observability](/blogs/vercel-observability-alternatives)
- [Logs do Next.js no Coolify](/blogs/nextjs-logs-in-coolify)
- Outra rota protegida: [Faça o deploy de um servidor MCP no Next.js com Coolify](/blogs/deploy-mcp-server-nextjs-coolify)

Se você quer ver como um guia performa depois de publicado, o [Rankizz](rankizz:inline-guide-tracking) acompanha rankings e citações em buscas com IA.
