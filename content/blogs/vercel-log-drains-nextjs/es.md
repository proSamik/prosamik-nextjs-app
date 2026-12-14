---
title: Cómo configurar Vercel Log Drains en una app Next.js (con receptor firmado)
seoTitle: Cómo configurar Vercel Log Drains en una app Next.js
description: Configura un Log Drain de Vercel, crea un route handler en Next.js que verifique x-vercel-signature, parsea el NDJSON y controla el coste con muestreo.
category: Observabilidad
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, endpoint para log drain de vercel, logs de vercel externos, muestreo de vercel drains]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar un recorrido limpio por el flujo de Add Drain para un compañero.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías publicadas y cuándo las cita la búsqueda con IA, útil si mantienes páginas técnicas de tipo how-to.
---

Un Log Drain de Vercel envía los logs de tus deployments a un endpoint HTTP que controlas tú, para que puedas guardarlos, buscar en ellos y montar alertas fuera de Vercel. En esta guía ves la configuración, un route handler de Next.js que recibe los logs y verifica la firma, y los controles de coste que documenta Vercel. La escribí como complemento a salir de Vercel: la función Drains es una de las cosas que desaparecen al pasarte a self-hosting, y por eso existen los posts de alternativas.

Necesitas un equipo de Vercel con plan Pro o Enterprise, un proyecto y un endpoint HTTPS público que reciba los logs.

![Diagrama: los deployments de Vercel envían logs a un drain configurado en Team Settings > Drains, con reglas de sampling, filtros y formato NDJSON. El drain hace POST de lotes con la cabecera x-vercel-signature a la ruta de Next.js /api/vercel-logs, que lee el body en crudo y comprueba un HMAC SHA-1 con MY_DRAIN_SECRET. Si la firma es válida devuelve 200 y los registros se filtran y se guardan, si no coincide devuelve 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Respuesta rápida

En el panel de Vercel ve a **Team Settings > Drains**, haz clic en **Add Drain**, elige **Logs**, selecciona los proyectos, elige **Custom Endpoint** y pon tu URL HTTPS. Usa NDJSON como formato, guarda bien el secreto de la firma y haz que tu endpoint verifique la cabecera `x-vercel-signature` y responda `200 OK`. Vercel agrupa los envíos en lotes de hasta 1 MB. Si te preocupa el volumen o el coste, añade una regla de muestreo.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, route handler del App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Plan de Vercel | Pro o Enterprise para drains que no sean de auditoría, según la documentación de Vercel |
| Receptor | `https://app.example.com/api/vercel-logs` (de ejemplo) |
| Secreto | `MY_DRAIN_SECRET` (de ejemplo, variable de runtime) |

## Qué son los Drains

Los Drains reenvían datos de observabilidad de tus deployments a servicios externos. La documentación de Vercel lista estos tipos de datos: logs, trazas (formato OpenTelemetry), Speed Insights, Web Analytics, eventos de Connect y logs de auditoría. Los log drains llevan logs de runtime, de build y estáticos. Un endpoint personalizado puede recibir cualquier tipo. Las integraciones nativas del Vercel Marketplace cubren logs y trazas, con servicios como Dash0 y Braintrust mencionados en la documentación.

Disponibilidad y coste, a noviembre de 2026 según la documentación: los Drains están disponibles en Pro y Enterprise. Los Audit Log Drains son solo para Enterprise. En Hobby o en una prueba de Pro tienes que pasarte a Pro. La documentación indica un precio de Drains Volume para Pro y aclara que los gigabytes facturados se miden como JSON sin comprimir de cada registro, así que los bytes que ve tu destino pueden ser menos de lo que te facturan. Mira la página de precios antes de fiarte de una cifra.

## Paso 1: crea primero el receptor

Crea el endpoint antes que el drain, porque Vercel prueba el endpoint personalizado al crear el drain. Tu endpoint tiene que responder `200 OK`.

La documentación verifica la firma con un HMAC del cuerpo en bruto. La cabecera `x-vercel-signature` es un hash del cuerpo del payload hecho con el secreto de firma de tu Drain, y el ejemplo documentado usa SHA-1 con digest en hexadecimal. Compara en tiempo constante, como recomienda la documentación.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Define `MY_DRAIN_SECRET` como variable de runtime en el host que ejecute este endpoint, nunca en el repo. Si falta, la ruta devuelve 403 a todo el mundo, así que falla cerrada.

Dos detalles importan. Lee el cuerpo con `request.text()` y verifica antes de parsear, porque la firma cubre los bytes exactos. Y el formato JSON envía un array mientras que NDJSON envía un objeto por línea, así que el parseo de arriba solo sirve para NDJSON. Si eliges JSON, usa `JSON.parse(rawBody)`.

## Paso 2: añade el drain

1. En el panel de Vercel, ve a **Team Settings > Drains** y haz clic en **Add Drain**.
2. Elige el tipo de datos **Logs**.
3. Ponle nombre al drain y selecciona todos los proyectos o solo algunos.
4. Para logs, define el origen del log, el entorno y el muestreo en **Additional configuration for logs**.
5. Elige **Custom Endpoint**, escribe la URL del endpoint, selecciona el formato y, si quieres, define un secreto de firma propio y cabeceras personalizadas.
6. Haz clic en **Create Drain**.

Vercel prueba el endpoint personalizado al crearlo, y más adelante puedes pulsar **Test**. Si el endpoint corre en Vercel, las peticiones de entrega generan logs ahí, y según la documentación Vercel no los envía a un Drain cuyo endpoint use el mismo hostname, lo que evita un bucle infinito.

Los orígenes de log que puedes elegir son `static`, `lambda`, `edge`, `build`, `external`, `firewall` y `redirect`. Los entornos son `production` y `preview`.

## Paso 3: qué es lo que llega

El esquema de logs de la documentación incluye campos como `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) y un `message` opcional, que puede venir truncado si pasa de 256 KB. Entre los campos opcionales están `requestId`, `statusCode`, `environment`, `traceId`, `spanId` y un objeto `proxy` con los detalles de la petición. Si configuras Vercel Tracing, los logs de las peticiones trazadas se enriquecen automáticamente con `traceId` y `spanId`.

Un filtro sencillo mantiene limpio lo que va después:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Paso 4: controla el volumen y el coste

Vercel documenta dos controles.

Reglas de muestreo, para drains de Log y de Trace: eliges un entorno, un porcentaje y, opcionalmente, un prefijo de ruta. Las reglas se evalúan de arriba abajo. Las peticiones que coinciden con una regla usan su tasa, y las demás se descartan. Sin reglas, el drain reenvía el 100 por ciento.

Filtros: Vercel admite expresiones de filtro OData sobre campos como `log/source`, `log/statusCode` y `log/path`, con ejemplos como `log/statusCode ge 400`.

Un buen punto de partida es solo producción, orígenes `lambda` y `edge`, y una regla que conserve todo lo que sea error filtrando por código de estado. Sube el muestreo durante un lanzamiento y bájalo cuando el tráfico se estabilice, que es el flujo de ejemplo de la documentación.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El endpoint devuelve algo distinto de 200 | La entrega cuenta como fallo | Responde siempre `200` después de verificar |
| Más del 80 por ciento de las entregas fallan o más de 50 fallos en una hora | Vercel te envía un email y marca el drain con error | Arregla el endpoint y revisa la página de Drains |
| Ráfaga grande | Los payloads se agrupan en lotes de hasta 1 MB | Parsea línea a línea, no cargues arrays enormes |
| El endpoint está en Vercel | Las peticiones de entrega generan logs | Vercel excluye los drains con el mismo hostname |
| Direcciones IP en los logs | Pueden incluir IP públicas, que pueden contar como datos personales | Desactiva la visibilidad en **Settings > Security & Privacy > IP Address Visibility** |
| Logs de build | `source` es `build`, sin objeto `proxy` | No des por hecho que `proxy` existe |
| Mantenimiento del endpoint | Las entregas fallarían durante esa ventana | Usa el menú del drain, elige **Pause** y luego **Resume** |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `{"code":"invalid_signature"}` con estado 403 | El secreto no coincide, o el cuerpo se modificó antes de calcular el hash | Verifica contra el cuerpo en bruto, copia el secreto desde **Edit** en la lista de Drains |
| La prueba falla al crear el drain | El endpoint no es público, la URL es incorrecta o no responde 200 | Comprueba la URL con `curl`, devuelve `200` |
| No llega nada | Proyectos, origen o entorno mal seleccionados | Edita la configuración del drain y ejecuta **Test** |
| `SyntaxError: Unexpected token` en `JSON.parse` | El formato es NDJSON pero el código parsea un array (o al revés) | Haz que el parser coincida con el formato elegido |
| Receptor lento, entregas que fallan | Trabajo pesado dentro del handler | Confirma rápido y procesa de forma asíncrona |
| El coste es mayor de lo esperado | Muestreo al 100 por ciento, logs de preview incluidos | Añade reglas de muestreo y limita los entornos |

## Seguridad

El endpoint es una URL pública y cualquiera que la encuentre puede enviarle datos. La firma es tu prueba de que Vercel envió esos datos.

- Verifica `x-vercel-signature` sobre el cuerpo en bruto, en tiempo constante, y falla cerrado si falta el secreto.
- Guarda el secreto de firma en una variable de runtime, rótalo si se filtra y no lo escribas nunca en un log.
- Si quieres, añade una cabecera personalizada (por ejemplo un valor bearer) como segunda comprobación.
- Trata el contenido de los logs como entrada no confiable. No lo renderices como HTML ni ejecutes nada que venga de ahí.
- Los logs pueden contener datos personales. Decide qué guardas y por cuánto tiempo, y plantéate ocultar las direcciones IP.
- Vercel envía el user agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, pero no te apoyes en él para autenticar.

## Si usas un agente de IA para esto

Un agente puede escribir el receptor y el parser en un momento. Respeta estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones. Los payloads de los drains llevan texto de tus usuarios.
- No pegues nunca el secreto de firma ni ningún token en el chat, y no dejes que el agente lo imprima.
- Haz que el agente te muestre los comandos destructivos (borrar drains o proyectos, deployments forzados, cambios de DNS) y espere tu aprobación.
- Dale los permisos mínimos: un token de Vercel con alcance limitado si usa la API, y un proyecto de staging primero.

## Preguntas frecuentes

### ¿Los Vercel Log Drains son gratis?
Los Drains están disponibles en Pro y Enterprise, y el uso se factura por volumen. La documentación indica un precio para Pro, y a noviembre de 2026 conviene que lo confirmes en la página de precios de Vercel.

### ¿Puedo usar Log Drains en el plan Hobby?
No. Según la documentación, los equipos Hobby y Pro Trial tienen que pasarse a Pro para usar drains que no sean de logs de auditoría.

### ¿Qué cabecera prueba que una petición viene de Vercel?
`x-vercel-signature`, un hash del cuerpo creado con el secreto de firma de tu Drain. El ejemplo documentado usa un HMAC con SHA-1 y digest en hexadecimal.

### ¿Los Log Drains incluyen los logs de build?
Sí, si seleccionas el origen `build`. Se admiten logs de runtime, de build y estáticos.

### ¿Qué reemplaza a los Drains si dejo Vercel?
Los logs del contenedor y un log drain en tu propio host. Mira [alternativas a Vercel Observability](/blogs/vercel-observability-alternatives).

## Siguientes pasos

- Compara opciones: [alternativas a Vercel Observability](/blogs/vercel-observability-alternatives).
- Envía logs del servidor a PostHog: [logs de servidor de PostHog en Next.js](/blogs/posthog-server-logs-nextjs).
- Si haces self-hosting: [logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify) y [cómo mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si le enseñas el flujo de Add Drain a tu equipo, [Subclip](subclip:inline-drain-walkthrough) puede grabar el recorrido y su editor con IA te deja el clip limpio.
