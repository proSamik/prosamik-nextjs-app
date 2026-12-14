---
title: Alternativas a Vercel Observability para Next.js: cómo elegir logs, trazas y errores
seoTitle: Alternativas a Vercel Observability: cómo elegir
description: Compara Vercel Observability, Vercel Drains, log drains de Coolify, OpenTelemetry y PostHog para logs, trazas y errores en Next.js, con tabla de decisión.
category: Observabilidad
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: alternativas a vercel observability
keywords: [alternativas a vercel observability, observabilidad nextjs, opentelemetry nextjs, log drain coolify, logs en posthog, monitorización nextjs self-hosted]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip graba y edita demos de pantalla, útil cuando quieres enseñar a un compañero a leer logs o trazas en la herramienta que elegiste.
rankizzBlurb: Rankizz sigue cómo posicionan tus comparativas y guías publicadas y si los buscadores con IA las citan.
---

En una app de Next.js tienes cuatro trabajos que cubrir: leer logs, seguir una petición lenta con trazas, cazar errores y ver cómo se comportan los usuarios. Vercel Observability cubre los tres primeros si estás en Vercel. Si te vas, o quieres los datos en una herramienta que controles tú, tienes que elegir un reemplazo para cada trabajo. Aquí comparo las opciones reales y te digo cuál elegir según dónde corre tu app.

La comparativa se limita a lo que dicen las docs oficiales. No he hecho benchmarks de estas herramientas y no cito precios de terceros, porque no los he verificado. Revisa cada página de precios, que esto es de noviembre de 2026.

![Diagrama: la elección empieza por dónde corre tu app de Next.js. En Vercel, elige Vercel Observability si los dashboards responden tus preguntas, o Vercel Drains si necesitas retención o alertas en otra herramienta. En Coolify, elige solo Runtime Logs para una app pequeña, o un log drain de Coolify para búsqueda, retención y alertas. En ambos hosts, OpenTelemetry cubre las trazas y PostHog la analítica, los errores y los logs.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## Respuesta rápida

Si te quedas en Vercel, empieza con Observability integrado y añade Vercel Drains solo cuando necesites los datos en otra herramienta. Si haces self-hosting en Coolify, usa Runtime Logs para el día a día, añade un log drain de Coolify para conservar el historial, usa OpenTelemetry con `instrumentation.ts` para las trazas y PostHog para analítica de producto y, si quieres, logs del servidor. Elige un sitio por trabajo en vez de mandarlo todo a todas partes.

## Entorno

| Elemento | Valor |
| --- | --- |
| Framework | Next.js 16.x, App Router |
| Hosts comparados | Vercel, Coolify (self-hosted) |
| Señales | Logs, trazas, errores, analítica de producto |
| Mi setup | Un sitio pequeño de Next.js en Coolify con PostHog para analítica, migrado desde Vercel |

Mi experiencia se limita a ese setup: tras mover dos apps de Next.js de Vercel a Coolify, sustituí los logs de Vercel por los de Coolify y por mi propia analítica. Todo lo demás viene de la documentación.

## Tabla de decisión

| Necesidad | Vercel (te quedas) | Coolify (self-hosting) | Herramienta que sirve en ambos |
| --- | --- | --- | --- |
| Leer logs recientes | Observability y logs de runtime | **Runtime Logs** en la aplicación | `docker logs` en el servidor |
| Guardar logs semanas | Log Drains a un endpoint o integración | Log drain a Axiom, New Relic, CloudWatch o Fluent Bit | Cualquier almacén compatible con OTLP |
| Trazas | Trazas de Vercel y Trace Drains | No viene incluido | OpenTelemetry con un collector |
| Alertas de errores | Alertas de Observability | No viene incluido | Seguimiento de errores en una herramienta como PostHog, o `onRequestError` hacia tu propio endpoint |
| Analítica de producto | Vercel Web Analytics | No viene incluido | PostHog |
| Logs del servidor junto a la analítica | Drain a PostHog mediante un endpoint que escribes tú | Enviar desde la app | Logs de PostHog (nativos o con OpenTelemetry) |

## Opción 1: Vercel Observability (y Observability Plus)

Según las docs de Vercel, Observability está disponible en todos los planes sin coste adicional, con limitaciones, y Observability Plus está disponible en Pro y Enterprise con funciones extra, límites más altos y más retención. Muestra Vercel Functions, APIs externas, peticiones del CDN, Middleware, Image Optimization, ISR y más, a nivel de equipo y de proyecto. Entre los ejemplos de CLI de las docs está `vercel logs requests --environment production --query 'httpStatus:500' --json`.

Elígela si estás en Vercel y el panel te responde lo que necesitas. No sirve para una app alojada en otro sitio.

## Opción 2: Vercel Drains

Los drains reenvían logs, trazas, Speed Insights, Web Analytics y audit logs a un endpoint HTTP propio o a una integración del Marketplace. Son para Pro y Enterprise y se facturan por volumen. En [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs) tienes la configuración. Elígelos si te quedas en Vercel pero quieres retención, alertas o análisis en una herramienta que controles.

## Opción 3: logs y log drains de Coolify

Coolify te da **Runtime Logs** y **Deployment Logs** por aplicación, y un log drain a nivel de servidor hacia Axiom, New Relic, Amazon CloudWatch Logs o una config propia de Fluent Bit. Solo puede haber un log drain gestionado por Coolify activo por servidor, y los logs de deploy o build no se reenvían. La retención y las alertas viven en el proveedor externo. Los detalles están en [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify).

Elígelo si haces self-hosting en Coolify y lo que más necesitas es saber qué imprimió la app.

## Opción 4: OpenTelemetry en Next.js

Next.js documenta OpenTelemetry como la forma recomendada de instrumentar una app, y ya instrumenta el propio Next.js. Añades un `instrumentation.ts` con `registerOTel` de `@vercel/otel`, o configuras `NodeSDK` a mano para el runtime de Node.js. Las docs dicen que `@vercel/otel` funciona tanto en Vercel como en self-hosting, y que en self-hosting tienes que ejecutar tu propio OpenTelemetry Collector. Pon `NEXT_OTEL_VERBOSE=1` para ver más spans.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

Elígelo si necesitas trazas de peticiones y no te importa ejecutar (o pagar) un collector y un backend. Da más trabajo de configuración que las demás.

## Opción 5: PostHog

PostHog cubre analítica de producto y seguimiento de errores, y su producto Logs se describe como un almacén de logs nativo de OpenTelemetry. Para Node.js, sus docs describen un logger nativo en `posthog-node` 5.65.0 o posterior, o bien OpenTelemetry. Mira [Logs del servidor con PostHog en Next.js](/blogs/posthog-server-logs-nextjs). Elígelo si ya usas PostHog para analítica y quieres logs del servidor, errores y comportamiento de usuarios en un solo sitio.

Yo uso PostHog para la analítica de mi web. No he probado su producto de logs en mis apps, así que esa parte viene de sus docs.

## Elige X si / elige Y si

| Elige | Si |
| --- | --- |
| Vercel Observability | Estás en Vercel y los paneles responden tus dudas |
| Vercel Drains | Estás en Vercel y necesitas retención o alertas en otra herramienta |
| Solo Runtime Logs de Coolify | Haces self-hosting y a una app pequeña le basta con ver los logs recientes |
| Log drain de Coolify | Haces self-hosting y necesitas búsqueda, retención y alertas |
| OpenTelemetry | Necesitas trazas entre rutas, fetches y llamadas a la base de datos |
| PostHog | Quieres analítica, errores y logs en un mismo proyecto |

Un mínimo razonable para una app pequeña con self-hosting: Runtime Logs, un log drain, PostHog para analítica y errores, y nada de trazas hasta que una petición lenta de verdad te obligue.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Rutas en el runtime edge | La configuración de OpenTelemetry solo para Node no se ejecuta ahí | Usa `@vercel/otel`, que soporta edge |
| Dos herramientas reciben los mismos logs | Coste duplicado y alertas duplicadas | Elige un destino por señal |
| Salir de Vercel | Drains y Observability dejan de funcionar | Sustituye cada trabajo antes de cambiar |
| Datos personales en los logs | Se copian a todos los destinos | Redáctalos en el origen |
| Errores del lado del cliente | Los logs del servidor no los cubren | Usa seguimiento de errores en el cliente |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| No aparece ningún span | `register` se ejecutó, pero no hay un exporter o collector accesible | Revisa la URL del exporter y el collector |
| Los spans creados en `register` son trazas aparte | Las docs avisan de que los spans de `register` no se unen a las trazas de las peticiones | Crea los spans dentro del código que gestiona la petición |
| El log drain no muestra nada | El drain del servidor está desactivado o no reiniciaste la app | Activa el drain del servidor y reinicia la app |
| Eventos duplicados en la analítica | Cliente y servidor capturan el mismo evento | Captura cada evento en un solo sitio |

## Seguridad

Los datos de observabilidad son una copia de tus datos de producción.

- No registres secretos, tokens, cookies ni cuerpos de peticiones.
- Usa tokens solo de ingesta para los destinos de logs y trazas.
- Guarda las credenciales del exporter en las variables de runtime del host.
- Verifica las firmas en cualquier endpoint que reciba datos de un drain.
- Decide la retención de cada destino y borra lo que no necesites.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- Nunca pegues secretos en el chat ni dejes que el agente los imprima.
- Haz que te enseñe los comandos destructivos (borrar drains, volúmenes, cambios de DNS, deploys forzados) y que espere tu aprobación.
- Dale los permisos mínimos: tokens con alcance limitado, roles de solo lectura cuando se pueda y un proyecto de staging primero.

## Preguntas frecuentes

### ¿Vercel Observability es gratis?
Las docs dicen que Observability está disponible en todos los planes sin coste adicional y con limitaciones, y que Observability Plus está disponible en Pro y Enterprise. Con datos de noviembre de 2026, revisa la página de precios de Observability Plus.

### ¿Qué reemplaza a Vercel Observability en Coolify?
Los Runtime Logs y los log drains de Coolify cubren los logs. Para las trazas necesitas OpenTelemetry y un backend, y para errores y analítica, otra herramienta aparte.

### ¿Next.js soporta OpenTelemetry fuera de Vercel?
Sí. Las docs de Next.js dicen que `@vercel/otel` funciona tanto en Vercel como en self-hosting, con tu propio OpenTelemetry Collector.

### ¿Puede PostHog reemplazar los logs de Vercel?
Puede guardar logs enviados con su logger nativo de Node o con OpenTelemetry. No reemplaza las vistas de build y deploy de Vercel.

### ¿Necesito todas estas herramientas?
No. A la mayoría de las apps pequeñas les basta con logs recientes, un destino con retención y analítica.

## Próximos pasos

- [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs)
- [Logs de Next.js en Coolify](/blogs/nextjs-logs-in-coolify)
- [Logs del servidor con PostHog en Next.js](/blogs/posthog-server-logs-nextjs)
- [Una ruta de eventos propia en Next.js](/blogs/nextjs-trace-events-route)

Si publicas comparativas como esta, [Rankizz](rankizz:inline-guide-tracking) es un espacio de trabajo de SEO y búsqueda con IA que sigue cómo posiciona una guía publicada y si los buscadores con IA la citan.
