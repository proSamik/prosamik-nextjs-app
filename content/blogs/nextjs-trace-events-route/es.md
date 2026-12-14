---
title: Cómo crear una ruta de eventos segura en Next.js (proxy propio de trazas y analítica)
seoTitle: Cómo crear una ruta de eventos segura en Next.js
description: Crea un route handler en Next.js que reciba eventos del cliente, los valide, limite su ritmo y los reenvíe a tu backend. Incluye la opción rewrite de PostHog.
category: Observabilidad
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: ruta de eventos nextjs
keywords: [ruta de eventos nextjs, proxy de analítica nextjs, analítica first-party nextjs, rate limit route handler nextjs, reverse proxy posthog nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes enseñarle a un compañero cómo viajan los eventos del navegador a la ruta y al backend.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías publicadas y cuándo las citan las búsquedas con IA, justo lo que complementa los eventos de página que recoges.
---

Una ruta de eventos es un route handler de Next.js en tu propio dominio que recibe eventos de trazas o de analítica desde el navegador o desde tu servidor, los comprueba y los reenvía a un backend. Mantiene tus claves de ingesta fuera del cliente, te da un único sitio donde validar y limitar peticiones, y hace que el tráfico sea first-party. En esta guía construyo una versión pequeña y segura, y te enseño la alternativa documentada para PostHog, que es un rewrite en vez de código.

Necesitas una app de Next.js (App Router) y un destino que acepte eventos por HTTP.

![Diagrama: el navegador manda un evento con sendBeacon a POST /api/events. Dentro de app/api/events/route.ts pasa cinco checks en orden: el Origin coincide con MY_PUBLIC_APP_URL (si no, 403), bajo el rate limit (429), body de menos de 2,000 bytes (413), JSON válido (400), nombre de evento y path permitidos (422). Luego el evento limpio se reenvía desde el servidor con Bearer MY_INGEST_TOKEN a tu backend. Para un simple proxy de PostHog, usa rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Respuesta rápida

Crea `app/api/events/route.ts` que acepte solo POST, limite el tamaño del body, valide el JSON contra una lista de nombres de evento y campos permitidos, aplique un rate limit por cliente y reenvíe el evento limpio a tu backend con un secreto del lado del servidor. Devuelve `204` sin body. Nunca reenvíes cabeceras en bruto, cookies ni texto libre. Si el destino es PostHog y solo necesitas un proxy, usa `rewrites` en `next.config` y `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, route handler con App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Destino | `MY_INGEST_URL` (placeholder, variable de runtime) |
| Secreto del destino | `MY_INGEST_TOKEN` (placeholder, variable de runtime) |
| Host público | `app.example.com` |

## Paso 1: define qué puede contener un evento

Un endpoint abierto acepta lo que cualquiera le mande. Decide primero la forma del evento y rechaza todo lo demás. Permite solo ciertos nombres de evento, limita la longitud de los strings y no aceptes propiedades arbitrarias.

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

Fíjate en que el timestamp lo pone el servidor. No te fíes del reloj del cliente para nada importante, y no copies query strings ni identificadores de usuario a menos que hayas decidido que los necesitas.

## Paso 2: añade un rate limit

Un contador de ventana fija por clave de cliente basta para frenar abusos casuales. Esta versión guarda los contadores en memoria.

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

Los contadores en memoria son por proceso. Si ejecutas más de una instancia, cada una lleva su propia cuenta, y un reinicio la borra. Para un límite compartido, guarda los contadores en una base de datos o una caché que usen todas las instancias. Además, limpia las claves viejas de vez en cuando, o el mapa no para de crecer.

Cómo obtienes la clave importa. No te fíes de valores arbitrarios de `X-Forwarded-For` que vengan de los clientes. Usa una cabecera reenviada solo si tu propio proxy la pone y elimina lo que mande el cliente. Si no puedes identificar a un cliente de forma fiable, aplica un límite global.

## Paso 3: escribe la ruta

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

Qué hace: comprueba el `Origin` contra tu URL pública configurada (no contra el host de la propia petición), aplica el rate limit, acota el body, valida, reenvía con un secreto que solo existe en el servidor y corta a los tres segundos. `MY_PUBLIC_APP_URL` debe ser el origen exacto, como `https://app.example.com`. La línea de `x-real-ip` es un placeholder: usa la cabecera que ponga y sobrescriba tu propio reverse proxy, y mira la advertencia de arriba.

## Paso 4: envía un evento desde el navegador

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

`sendBeacon` está pensado para enviar datos pequeños justo cuando la página se descarga. El plan B usa `fetch` con `keepalive`.

## Paso 5: reporta errores del servidor con `onRequestError`

Para los errores del servidor, Next.js tiene un hook documentado. Exporta `onRequestError` desde `instrumentation.ts` para mandar los errores a tu proveedor de observabilidad. Según la documentación, el trabajo asíncrono dentro del hook hay que esperarlo con await, y el error puede no ser la instancia original, así que usa `digest` para identificarlo.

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

Fíjate en lo que se queda fuera: las cabeceras de la petición y el query string. La documentación pasa las cabeceras a este hook, y pueden llevar cookies y tokens, así que no las reenvíes. `onRequestError` se introdujo en Next.js 15.0.0, según el historial de versiones.

## Alternativa: proxy de PostHog con rewrites

Si el destino es PostHog y solo necesitas hacer de proxy del SDK del navegador, PostHog documenta rewrites en `next.config`:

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

Según la documentación: cambia `us` por `eu` si usas EU Cloud, deja los rewrites de static y array antes del comodín final, y elige un nombre de ruta único para tu app, porque los bloqueadores cazan nombres obvios como `/analytics` o `/posthog`. Si tienes un `middleware.ts` o un `proxy.ts`, comprueba que su matcher no intercepte la ruta del proxy. Apunta el `api_host` del SDK del navegador a tu ruta.

Usa un rewrite cuando solo necesites un proxy. Usa un route handler cuando necesites validación, rate limits, redacción de datos o reenvío a varios destinos.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Un adblocker bloquea la ruta | Los eventos no llegan | Usa un nombre de ruta propio de tu app |
| Varias instancias | Los límites en memoria difieren por instancia | Usa un almacén compartido para los contadores |
| El destino está caído | Falla el reenvío | Corta por timeout y descarta, o encola |
| Body grande o malformado | Gasto de memoria y CPU | Limita los bytes, devuelve 413 o 400 |
| POST entre sitios | Otro sitio puede mandar eventos | Comprueba `Origin` y mantén la lista de permitidos estricta |
| `sendBeacon` bloqueado | No se envía el beacon | Recurre a `fetch` con `keepalive` |
| Edge runtime | El código solo de Node falla | Deja esta ruta en `nodejs` |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `403` desde la ruta | `Origin` no coincide con `MY_PUBLIC_APP_URL` | Pon el origen exacto, sin barra final |
| `422` con eventos que parecen válidos | El nombre no está en la lista de permitidos | Añade el nombre a `ALLOWED` |
| `429` para usuarios normales | Clave compartida, por ejemplo todos detrás de un proxy | Corrige cómo obtienes la clave del cliente |
| `503` | Falta `MY_INGEST_URL` o el token | Define las variables de runtime y vuelve a desplegar |
| Redirecciones `308` en las rutas de PostHog | Redirección por barra final | Pon `skipTrailingSlashRedirect: true` |
| La ruta del proxy devuelve la página 404 de la app | El matcher del middleware la intercepta | Excluye la ruta en el matcher |
| No se registra nada de los errores | `onRequestError` sin await o el archivo está en el sitio equivocado | Pon `instrumentation.ts` en la raíz del proyecto o en `src` |

## Seguridad

Una ruta de ingesta pública es una puerta abierta si no la cierras.

- Guarda el token del destino solo en el servidor. Nunca lo mandes al navegador.
- Permite solo ciertos nombres de evento y campos. Rechaza cualquier otra forma.
- No aceptes ni reenvíes datos personales. Nada de emails, nombres, direcciones IP ni texto libre, salvo que tengas un motivo.
- Limita el tamaño del body, pon timeout a las llamadas upstream y aplica rate limit.
- Comprueba `Origin` contra tu URL pública configurada, y no te fíes de `Host` ni de cabeceras reenviadas arbitrarias.
- No reenvíes cabeceras de la petición desde `onRequestError`.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- Nunca pegues secretos en el chat ni dejes que el agente los imprima.
- Haz que te muestre los comandos destructivos (borrar recursos, cambios de DNS, despliegues forzados) y que espere tu aprobación.
- Dale los permisos mínimos: tokens de ingesta con alcance limitado y, primero, un proyecto de staging.

## Preguntas frecuentes

### ¿Qué es una ruta de eventos first-party?
Una ruta en tu propio dominio que recibe eventos y los reenvía a tu backend de analítica o de logs, de modo que el navegador solo habla con tu origen.

### ¿Uso un rewrite o un route handler?
Un rewrite basta para hacer de proxy de PostHog. Un route handler te deja validar, redactar datos y aplicar rate limit.

### ¿Sirve un rate limit en memoria en producción?
Funciona por proceso. Con varias instancias o reinicios, usa un almacén compartido.

### ¿Cómo capturo errores del servidor en Next.js?
Exporta `onRequestError` desde `instrumentation.ts`, disponible desde Next.js 15.0.0. Espera con await cualquier trabajo asíncrono dentro.

### ¿Pueden los adblockers bloquearlo igualmente?
Es posible si el nombre de la ruta parece de tracking. La documentación de PostHog recomienda un nombre propio de tu app.

## Siguientes pasos

- [Logs de servidor de PostHog para Next.js](/blogs/posthog-server-logs-nextjs)
- [Alternativas a Vercel Observability](/blogs/vercel-observability-alternatives)
- [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify)
- Otra ruta protegida: [Despliega un servidor MCP en Next.js sobre Coolify](/blogs/deploy-mcp-server-nextjs-coolify)

Si quieres ver cómo rinde una guía después de publicarla, [Rankizz](rankizz:inline-guide-tracking) sigue las posiciones y las citas en búsquedas con IA.
