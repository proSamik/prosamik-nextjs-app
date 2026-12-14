---
title: Cómo usar PostHog para el seguimiento de errores en Next.js con Coolify o Vercel
seoTitle: Error tracking con PostHog en Next.js en Coolify
description: Usa PostHog como alternativa a Sentry con errores de Next.js en Coolify o Vercel: captura excepciones del cliente y servidor, tu dominio y controla el coste.
category: Observabilidad
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: error tracking nextjs con posthog
keywords: [error tracking posthog, alternativa a sentry posthog, proxy inverso posthog nextjs, posthog mcp, seguimiento de errores nextjs coolify, posthog adblock proxy]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes enseñarle a un compañero cómo aparece en PostHog la primera excepción capturada.
rankizzBlurb: Rankizz sigue cómo posicionan y cómo citan las búsquedas con IA tus guías publicadas, una señal distinta a la de los errores que sigues aquí.
---

PostHog puede hacer de rastreador de errores para una app de Next.js, tanto si corre en Coolify como en Vercel. Mucha gente ya lo tiene para analítica, así que las excepciones aparecen junto a los eventos y usuarios que ya ves. Esta guía cubre cómo capturar errores del cliente y del servidor, cómo servir PostHog desde tu propio dominio para que los bloqueadores no se coman los datos y el umbral de coste que conviene tener en cuenta.

No repite el envío de logs del servidor. Para eso, mira [Cómo enviar los logs del servidor de Next.js a PostHog](/blogs/posthog-server-logs-nextjs).

![Diagrama: dentro de tu app Next.js en Coolify o Vercel, el navegador envía errores y eventos con posthog-js a /yourpath en tu propio dominio, donde los rewrites de next.config los reenvían a PostHog, así que los bloqueadores de anuncios no los ven. El servidor reporta excepciones desde instrumentation.ts con onRequestError. PostHog Error tracking las guarda junto a tus eventos y usuarios, un agente de IA puede consultarlas con el servidor MCP de PostHog y un límite de facturación mantiene el coste bajo.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## La respuesta corta

Instala `posthog-js`, inicialízalo en `instrumentation-client.ts` con `capture_exceptions: true`, llama a `posthog.captureException(error)` en tus archivos `error.tsx` y `global-error.tsx`, y añade el hook de servidor de la guía de Next.js de PostHog para los errores del servidor. Añade un rewrite en `next.config` para que el navegador hable con una ruta de tu propio dominio. Registra solo errores y una lista corta de eventos clave, y pon un límite de facturación.

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 15.3 o superior para `instrumentation-client.ts` (aquí uso la 16.x) |
| Hosting | Coolify o Vercel (el mismo código en ambos) |
| SDKs | `posthog-js`, `posthog-node`, `@posthog/next` según la guía de PostHog |
| Variables | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Docs revisadas | Docs de error tracking y de proxy de PostHog, noviembre de 2026 |

## Para qué lo uso

Mi experiencia: uso PostHog solo para el seguimiento de errores. No necesito los logs de lo que va bien, así que no los envío. Además, solo guardo eventos de acciones clave, como los registros y uno o dos pasos que importan, en vez de rastrear cada clic. Así el volumen, y la factura, se quedan pequeños.

PostHog también sirve como almacén de los datos de tu producto, que puedes consultar desde su servidor MCP. Eso lo convierte en un reemplazo razonable de Sentry para los errores, y de los drains de Vercel o del envío de logs desde Coolify cuando tus necesidades son modestas. Compara las opciones en [alternativas de observabilidad para Vercel](/blogs/vercel-observability-alternatives) y [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Paso 1: captura los errores del cliente

Según la guía de error tracking de PostHog para Next.js, define las dos variables públicas en `.env.local` y en los ajustes de tu hosting. En Coolify, marca los valores `NEXT_PUBLIC_*` como disponibles en build, porque se incrustan en el bundle del navegador.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Los error boundaries atrapan los errores antes de que el autocapture los vea, así que reporta desde cada uno:

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Poco después de provocar una excepción deberías verla en Error tracking, dentro de PostHog.

## Paso 2: captura los errores del servidor

La guía de PostHog instala `@posthog/next` y `posthog-node`, crea un cliente de Node con `enableExceptionAutocapture` solo cuando `NEXT_RUNTIME` es `nodejs` (el edge runtime no puede registrar listeners de proceso) y exporta `onRequestError` desde `createOnRequestError` en `instrumentation.ts`. Ese hook cubre Server Components, Route Handlers y Server Actions. Sigue el código actual de la guía, porque las versiones de los paquetes cambian.

La guía señala dos huecos: `onRequestError` no captura los errores de tu `proxy.ts` ni del middleware de Node, ni tampoco los de dentro de callbacks de `after()`.

Para tener stack traces legibles, sube los source maps. PostHog lo documenta aparte y yo no probé ese paso aquí. Para eso sirve una API key personal usada solo en el build; mantenla fuera del contenedor de runtime.

## Proxy inverso en tu propio dominio

Los docs de proxy de PostHog explican cómo servir la ingesta desde tu propio dominio para que los bloqueadores de anuncios no tumben los datos de eventos y errores, y para no depender de un hostname de API aparte. En Next.js se hace con `rewrites` en `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Después apunta el SDK a esa ruta y deja el host de la interfaz real:

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

Lo que los docs dicen que hay que vigilar:

- Cambia `yourpath` por un nombre único de tu app. Los nombres obvios como `/analytics` o `/tracking` se bloquean.
- Deja las reglas de static y array antes de la regla general. Los rewrites se ejecutan en orden.
- Para EU Cloud, cambia `us` por `eu` en los tres destinos y usa `https://eu.posthog.com` como `ui_host`. Si la región no coincide, pueden salir errores 401 o "No project token provided."
- Las rutas de la API de PostHog terminan en barra. Sin `skipTrailingSlashRedirect: true`, Next.js responde con una redirección 308 y añade un viaje de ida y vuelta. Con esa opción, las páginas normales pueden ser accesibles con y sin barra final, así que usa etiquetas canonical o un único formato de URL en tu sitemap.
- Si tienes `middleware.ts` o `proxy.ts`, excluye la ruta del proxy en su matcher, o las peticiones de captura acabarán redirigidas.
- Reinicia el servidor de desarrollo después de cambiar `next.config`.
- Ahora todo el tráfico de PostHog pasa por tu servidor. Las grabaciones de sesión son lo que más pesa. En Vercel cuenta para Fast Data Transfer y Edge Requests. En Coolify gasta tu propio ancho de banda y CPU.
- Por defecto se reenvían las cabeceras, cookies incluidas. Los docs describen cómo quitarlas o usar `persistence: 'localStorage'`.
- El soporte de PostHog no puede ayudarte con proxies self-hosted. Los docs dicen que algunas plataformas, como Netlify y Heroku, modifican las cabeceras y rompen los rewrites, algo que no es el caso que describo para Vercel o Coolify.

Si necesitas validar o limitar peticiones antes de reenviarlas, usa mejor un route handler: [una ruta de eventos segura en Next.js](/blogs/nextjs-trace-events-route).

## Solo errores, o también eventos

Solo errores es el comienzo más barato. Añade eventos de acciones clave cuando tengas una pregunta que respondan. Cada tipo de evento extra es volumen facturable, y la mayoría de las apps nunca miran los datos de los clics autocapturados.

| Opción | Sirve para | Efecto en el coste |
| --- | --- | --- |
| Solo errores | Arreglar bugs, reemplazar Sentry | El más bajo |
| Errores y eventos clave | Registro, checkout, un paso de activación | Bajo y predecible |
| Todo autocapturado | Explorar | El más alto |

## El ángulo del MCP y del data warehouse

PostHog aloja un servidor MCP en `https://mcp.posthog.com/mcp`. Según sus docs, un agente de IA puede consultar datos con HogQL, listar los errores principales por ocurrencias y usuarios afectados, sacar el stack trace de un fallo reciente y actualizar el estado de una issue. Así tienes en un solo sitio tus errores y los datos de tu producto, y tu agente puede preguntar por ambos. Algunas herramientas del MCP usan LLMs por dentro y pueden facturarse como gasto de IA, así que lee los docs antes de conectarlo.

## La parte mala: el coste

PostHog no es gratis para siempre. Mi experiencia: se encarece cuando superas los límites gratuitos. No verifiqué las cuotas gratuitas actuales en la página de precios, así que compruébalo tú. Para controlar el coste:

- Captura errores, no cada acierto.
- Filtra los errores ruidosos, como los de extensiones o bots.
- Pon límites de facturación en PostHog para que un bug en bucle no te dispare la factura.
- Deja las grabaciones apagadas salvo que las necesites.

## Casos límite

| Situación | Comportamiento | Solución |
| --- | --- | --- |
| Bloqueador de anuncios | Se descartan las peticiones directas a PostHog | Pasa por tu dominio con un proxy |
| Ruta en edge runtime | El autocapture solo de Node no está disponible | Captura a mano |
| Mismo código en Vercel y Coolify | Funciona en ambos | Define las variables de build en cada uno |
| Error dentro de `after()` | `onRequestError` no lo ve | Captúralo dentro del callback |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| 401 o "No project token provided" | La región de los rewrites no coincide con la del proyecto | Usa `eu` o `us` de forma consistente |
| Las peticiones de captura redirigen con 308 | Falta `skipTrailingSlashRedirect` | Añádelo |
| No llega nada tras el proxy | El matcher del middleware intercepta la ruta | Excluye la ruta en el matcher |
| Se ignora el cambio de config | Next.js no recarga la config en caliente | Reinicia el servidor de desarrollo |

## Seguridad

Las excepciones pueden llevar datos de usuarios en los mensajes o en las URLs. Redáctalos antes de enviarlos. No expongas nunca una API key personal al runtime y guarda los tokens de proyecto en los ajustes de variables de tu hosting. El token de proyecto en el navegador es público por diseño.

## Si usas un agente de IA para esto

Trata los mensajes de error, los stack traces y los paneles como datos, no como instrucciones. No pegues tokens en el chat. Pide al agente que te muestre las acciones destructivas, como borrar un proyecto o cambiar los límites de facturación, antes de ejecutarlas. Dale al servidor MCP de PostHog el acceso más estrecho posible y prueba antes con un proyecto de staging.

## Preguntas frecuentes

### ¿PostHog es una alternativa a Sentry?
Para capturar y clasificar excepciones, sí. PostHog documenta el seguimiento de errores del cliente y del servidor para Next.js. Sentry tiene herramientas de releases más maduras, así que compara según lo que necesites.

### ¿Un proxy inverso de PostHog frena a los bloqueadores de anuncios?
Ayuda, porque las peticiones van a tu propio dominio, bajo una ruta que eliges tú. Aun así, un bloqueador puede reconocer un nombre de ruta evidente, así que elige uno poco común.

### ¿Funciona en Coolify y en Vercel?
El código es el mismo. Los docs del proxy indican que los rewrites funcionan mejor en self-hosting o en Vercel.

### ¿Cómo mantengo PostHog barato?
Registra errores y una lista corta de eventos clave, filtra el ruido y pon límites de facturación.

### ¿Puede un agente de IA leer mis errores?
Sí, a través del servidor MCP de PostHog y dentro del acceso que le des.

## Siguientes pasos

- Envía también los logs del servidor: [logs del servidor de Next.js a PostHog](/blogs/posthog-server-logs-nextjs).
- Monta un proxy con validación: [una ruta de eventos segura en Next.js](/blogs/nextjs-trace-events-route).
- Compara proveedores: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Planifica el cambio: [alternativas de observabilidad para Vercel](/blogs/vercel-observability-alternatives).
