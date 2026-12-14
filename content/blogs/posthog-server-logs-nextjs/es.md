---
title: Cómo enviar los logs del servidor de Next.js a PostHog (posthog-node y OpenTelemetry)
seoTitle: Cómo enviar logs de Next.js a PostHog (guía)
description: Envía los logs del servidor de Next.js a PostHog con el logger nativo de posthog-node u OpenTelemetry, arráncalos desde instrumentation.ts y cuida tus secretos.
category: Observabilidad
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: logs de posthog en nextjs
keywords: [logs de posthog en nextjs, logger de posthog-node, posthog opentelemetry logs, instrumentation.ts nextjs, enviar logs del servidor a posthog, logs otlp nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar dónde aparece tu primer log del servidor en PostHog y enseñárselo a un compañero.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan las búsquedas con IA tus guías publicadas, una señal distinta a los logs del servidor que recoges aquí.
---

PostHog puede guardar los logs de tu servidor Next.js junto a tus analíticas y tus errores. Su documentación describe Logs como un almacén de logs nativo de OpenTelemetry y ofrece dos caminos para Node.js: un logger nativo en `posthog-node` u OpenTelemetry. Esta guía te enseña los dos, cómo arrancarlos desde `instrumentation.ts` y qué dejar fuera de los logs.

Uso PostHog para la analítica de mi propia web. No he usado PostHog Logs en mis apps, así que todo lo que cuento aquí sale de la documentación de PostHog. Contrasta los detalles con la documentación actual antes de fiarte.

![Diagrama: una ruta de Next.js en el runtime de Node.js tiene dos caminos hasta PostHog Logs. La opción A, el logger nativo, llama a posthog.logger.info() con posthog-node 5.65 o superior y es la que menos configuración pide. La opción B usa tu propio SDK de OpenTelemetry, que instrumentation.ts arranca cuando NEXT_RUNTIME es nodejs, y logger.emit() pasa por el exportador OTLP de logs hasta /i/v1/logs. Las dos usan el host us o eu y el token del proyecto. Nunca registres tokens, cookies, headers ni datos personales.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Respuesta rápida

Instala `posthog-node` 5.65.0 o posterior, crea el cliente con `logs: { serviceName: 'my-app' }` y llama a `posthog.logger.info('message', { attributes })`. Si prefieres OpenTelemetry, instala el exportador OTLP de logs y envía a `https://us.i.posthog.com/i/v1/logs` (o al host de la UE) con `Authorization: Bearer <project token>`. Arranca cualquiera de los dos desde `instrumentation.ts`, dentro de una comprobación de runtime Node.js. Usa el project token, no una personal API key.

```bash
npm install posthog-node
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Runtime | Node.js (no edge) |
| `posthog-node` | 5.65.0 o posterior para el logger nativo |
| Project token | `MY_POSTHOG_TOKEN` (placeholder, variable de runtime) |
| Host | `https://us.i.posthog.com` o `https://eu.i.posthog.com` |

## Nativo u OpenTelemetry

Para PostHog, "nativo" significa que el SDK registra la señal sin paquetes de OpenTelemetry. En Node.js, la documentación da los logs como nativos desde `posthog-node` 5.65.0, las trazas desde 5.52.0 (experimental) y las métricas desde 5.43.0. Los registros de log nativos incluyen los IDs de traza y de span del span activo.

| Camino | Elígelo si |
| --- | --- |
| `posthog.logger` nativo | Ya usas `posthog-node` y quieres la configuración mínima |
| OpenTelemetry | Ya tienes un SDK de OTel, o quieres logs y trazas en un solo pipeline |

## Opción A: logger nativo

Actívalo con la opción `logs`, tal como indica la documentación.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Emite logs con los métodos documentados:

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

La documentación también muestra `posthog.captureLog({ body, level, attributes })` como llamada alternativa.

Dos cautelas. La guía de Next.js de PostHog inicializa un cliente de servidor con `flushAt: 1` y `flushInterval: 0` para los eventos, porque las funciones de servidor de Next.js pueden vivir muy poco, y llama a `await posthog.shutdown()` para vaciar los eventos en cola. La página de logs de Node.js que leí no explicaba cómo funciona el flush o el shutdown con los logs, así que no puedo decirte si necesitan los mismos ajustes. Prueba con una ruta de vida corta y comprueba que el log llega. Además, un singleton a nivel de módulo se comparte por proceso de servidor, algo que encaja mejor con un contenedor de Coolify de larga duración que con una función efímera.

## Opción B: OpenTelemetry

Instala los paquetes que lista la documentación:

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Configura el SDK en un archivo solo para Node:

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

El ejemplo de PostHog le pasa a `BatchLogRecordProcessor` un objeto de opciones con una clave `exporter`. Las firmas del constructor han cambiado entre versiones de OpenTelemetry, así que si TypeScript se queja, sigue los tipos de tu versión instalada y la página de PostHog.

Emite logs con la API de logs de OpenTelemetry:

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog dice que puedes autenticarte con `Authorization: Bearer <project token>` o añadiendo `?token=<project token>` a la URL. Mejor la cabecera, porque las URL acaban en los logs de los proxies. Para EU Cloud, cambia el host a `eu.i.posthog.com`; la página de la documentación da a entender que la ruta sigue igual.

## Paso: arráncalo desde instrumentation.ts

Next.js llama a `register` una vez cuando arranca una instancia del servidor, y se ejecuta en todos los runtimes. La documentación dice que importes el código específico de cada runtime de forma condicional usando `NEXT_RUNTIME`. El SDK de OpenTelemetry es solo para Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

El archivo va en la raíz del proyecto, o dentro de `src` si usas esa carpeta, nunca dentro de `app` ni de `pages`. Con el logger nativo no hay nada que arrancar: el cliente se crea de forma perezosa la primera vez que se usa.

## Paso: verifica

1. Haz el deploy con `MY_POSTHOG_TOKEN` definido como variable de runtime en tu host (en Coolify, una variable de entorno de runtime en la aplicación).
2. Llama a una ruta que escriba logs.
3. Abre el producto Logs en tu proyecto de PostHog y busca el nombre de tu servicio.

Si no llega nada, revisa el tipo de token, la región del host y los logs de tu contenedor por si el exportador da errores. Conserva los logs de tu host como plan B; mira [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify).

## Qué registrar y qué no

Registra eventos que expliquen un comportamiento: qué pasó, en qué ruta, cuánto tardó, por qué razón. No registres cuerpos de peticiones, cookies, cabeceras de autorización, tokens, cadenas de conexión ni datos personales. Todo lo que registras se copia a un almacén de terceros, y una línea de log es difícil de borrar una vez ingerida.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Ruta en edge runtime | El SDK solo para Node no se carga | Registra desde rutas Node, o usa `@vercel/otel` |
| Proceso de vida corta | Puede que los logs en lote no se envíen | Pruébalo; el flush de logs no está documentado en la página que leí |
| Dos proyectos de PostHog | Un token equivocado manda los logs al sitio equivocado | Usa un token por entorno |
| Proyecto en la UE | El host de EE. UU. rechaza o enruta mal | Usa `eu.i.posthog.com` |
| Logs del cliente | El logger del servidor no cubre el navegador | Usa el SDK del navegador |
| Logs duplicados | Logger nativo y OTel activos a la vez | Elige un solo camino |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| No hay logs en PostHog | Región del host o token incorrectos | Haz coincidir el host con la región del proyecto y usa el project token |
| 401 o 403 desde el exportador | Se usó una personal API key en vez del project token | Usa el project token, no una clave personal |
| `posthog.logger` es undefined | `posthog-node` antiguo o falta la opción `logs` | Actualiza a 5.65.0 o posterior y define `logs` |
| `Module not found` con paquetes de OpenTelemetry en edge | Import solo para Node en el edge runtime | Protégelo con `NEXT_RUNTIME === 'nodejs'` |
| El build falla al importar `instrumentation.node` | Falta el archivo o la extensión es incorrecta | Créalo junto a `instrumentation.ts` |
| Error de TypeScript en `BatchLogRecordProcessor` | La firma del constructor cambia según la versión | Sigue los tipos de tu paquete instalado |

## Seguridad

- Usa el project token para ingestar. Nunca pongas una personal API key en la app.
- Guarda el token en una variable de runtime de tu host, no en el repo ni en la imagen.
- No registres secretos, cabeceras ni datos personales, y censura en el punto de la llamada.
- Prefiere la cabecera `Authorization` al parámetro `?token=` en la URL.
- Revisa quién puede leer los logs en tu proyecto de PostHog, porque los logs pueden revelar detalles internos.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat ni dejes que el agente los imprima. Usa placeholders como `<YOUR_TOKEN>`.
- Haz que te enseñe los comandos destructivos (borrar recursos, cambios de DNS, deploys forzados) y que espere tu aprobación.
- Dale los permisos mínimos: un token con alcance limitado y, primero, un proyecto de PostHog de staging.

## Preguntas frecuentes

### ¿PostHog puede guardar logs del servidor?
Sí. PostHog describe Logs como un almacén de logs nativo de OpenTelemetry, y Node.js puede enviar con un logger nativo o con OpenTelemetry.

### ¿Qué versión de posthog-node trae el logger?
La 5.65.0 o posterior, según la documentación de Node.js de PostHog.

### ¿Cuál es el endpoint OTLP de logs?
`https://us.i.posthog.com/i/v1/logs` para US Cloud. Para la UE, usa el host `eu`.

### ¿Uso un project token o una personal API key?
El project token. PostHog dice que no uses una personal API key (`phx_`).

### ¿Sigo necesitando los logs del contenedor?
Consérvalos como plan B. Mira [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify).

## Próximos pasos

- [Alternativas a Vercel Observability](/blogs/vercel-observability-alternatives)
- [Una ruta de eventos segura en Next.js](/blogs/nextjs-trace-events-route)
- [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs)
