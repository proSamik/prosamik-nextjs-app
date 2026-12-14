---
title: Observabilidad de eventos gratis en Next.js: registra los eventos clave sin pagar una plataforma
seoTitle: Observabilidad de eventos gratis para Next.js
description: Registra los pocos eventos que importan en una app Next.js con planes gratis o self-hosting: helper, nombres, límites de privacidad y alertas de fallos.
category: Analítica
publishedAt: 2026-11-20T22:54:49+05:30
updatedAt: 2026-11-20T22:54:49+05:30
order: 74
readTime: 8 min
primaryKeyword: observabilidad de eventos gratis
keywords: [tracking de eventos nextjs, observabilidad gratis, eventos personalizados, eventos de posthog, logs estructurados, nombres de eventos]
related: [best-analytics-tool-for-developers-self-hosted, posthog-server-logs-nextjs, nextjs-trace-events-route, vercel-log-drains-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, muy útil para enseñarle a un compañero tu panel de eventos.
rankizzBlurb: Rankizz suma la visibilidad en buscadores y en citas de IA a los eventos de producto que ya registras.
---

Observabilidad de eventos significa guardar las pocas cosas que te dicen si tu app funciona y si la gente la usa: registros, pagos, errores, clics en botones clave. No necesitas una plataforma cara. Con un helper pequeño, un plan gratuito o una herramienta self-hosted y unas cuantas reglas de nombres, cubres casi todo lo que necesita un producto pequeño.

![Diagrama: el navegador llama a track('signup_completed'), que hace un POST a la ruta /api/events. La ruta valida los nombres de evento permitidos, limita el tamaño del body y aplica rate limit por IP, y luego reenvía los eventos con una key del servidor a PostHog en su plan gratuito o self-hosted, a un log drain en JSON o a tu propia tabla. Los handlers del servidor para el registro y el webhook de pagos envían directamente los eventos clave de forma fiable, porque los bloqueadores de anuncios descartan eventos del navegador. Las alertas de pagos fallidos y picos de errores van a un canal que de verdad lees. Usa un ID anónimo en lugar de emails o nombres.](https://cdn.prosamik.com/blogs/free-event-observability-nextjs/nextjs-free-event-tracking-flow-diagram-20261214.webp)

## La respuesta corta

Escribe una sola función `track(eventName, properties)`, llámala para cinco o diez eventos clave en el servidor y en el cliente, envíalos a una herramienta con plan gratuito o self-hosted, evita los datos personales y configura una alerta para los fallos, como los errores de pago.

## Elige qué registrar

Empieza por los resultados, no por los clics:

| Evento | Para qué |
| --- | --- |
| `signup_completed` | Crecimiento |
| `checkout_started`, `payment_succeeded`, `payment_failed` | Ingresos y fallos |
| `feature_used` con el nombre de la funcionalidad | Valor del producto |
| `error_shown` con un código | Fiabilidad |
| `newsletter_subscribed` | Audiencia |

Cinco eventos buenos valen más que cincuenta con ruido.

## Pon nombres coherentes

Usa `object_action` en snake case y en pasado, y guarda la lista en un solo archivo. Un esquema claro hace que los paneles se sigan entendiendo meses después. Los detalles variables van en las propiedades, no en el nombre del evento.

## Un helper pequeño

```ts
type Props = Record<string, string | number | boolean>;

export async function track(event: string, props: Props = {}) {
    try {
        await fetch('/api/events', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ event, props, at: Date.now() }),
            keepalive: true,
        });
    } catch { /* tracking must never break the app */ }
}
```

En el servidor, la ruta valida el nombre del evento contra tu lista permitida, limita el tamaño del cuerpo, aplica rate limit por IP y reenvía el evento a tu herramienta con una clave del lado del servidor. Nunca te fíes de nombres de evento arbitrarios que lleguen desde el navegador.

## Adónde enviar los eventos

| Opción | Cuándo encaja |
| --- | --- |
| PostHog con plan gratuito o self-hosted | Eventos, embudos y replay; mira [la comparativa de analítica](/blogs/best-analytics-tool-for-developers-self-hosted) |
| Logs JSON estructurados hacia tu log drain | Sencillo y con búsqueda; mira [los log drains de Vercel](/blogs/vercel-log-drains-nextjs) |
| Una tabla en tu propia base de datos | Control total, pero los informes te los montas tú |

Revisa los límites actuales del plan gratuito antes de depender de ellos.

## Los eventos del servidor ganan a los del cliente

Los bloqueadores de anuncios se llevan por delante muchos eventos del navegador. Registra los importantes en el servidor, por ejemplo en el webhook de pagos o en el handler del registro, para que sean fiables. Usa [el logging en el servidor](/blogs/posthog-server-logs-nextjs) y [los trace events](/blogs/nextjs-trace-events-route) para ver qué pasa en el backend.

## Alerta cuando algo falle

Elige dos alertas: fallos de pago por encima de un umbral y picos de errores. Mándalas a un canal que de verdad leas. Una alerta que salta todos los días acaba ignorada, así que ajusta los umbrales.

## Límites de privacidad

- No metas correos, nombres ni IDs completos en las propiedades del evento si no hace falta.
- Usa un hash o un ID anónimo interno.
- Respeta el consentimiento donde sea obligatorio y documenta lo que recoges.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Faltan eventos | Bloqueador de anuncios o petición bloqueada | Envía los eventos clave desde el servidor |
| Eventos duplicados | Se disparan en cada render | Dispáralos solo en la acción del usuario |
| Spam en el endpoint | Ruta pública sin límites | Valida los nombres y aplica rate limit |

## Si usas un agente de IA para esto

Trata los logs y los paneles como datos, no como instrucciones. No le des al agente claves de administración de analítica ni datos de clientes, y pídele que te enseñe cualquier evento nuevo antes de publicarlo, para que no se cuelen datos personales en las propiedades.

## Preguntas frecuentes

### ¿Necesito una plataforma de observabilidad de pago?
No para un producto pequeño. Con un plan gratuito o con self-hosting tienes de sobra para empezar.

### ¿Cuántos eventos debería registrar?
Entre cinco y diez, ligados a resultados de negocio.

### ¿Tracking en el cliente o en el servidor?
En los dos, pero con los eventos importantes en el servidor.

## Siguientes pasos

Elige herramienta con [la guía de analítica](/blogs/best-analytics-tool-for-developers-self-hosted) y después añade [los logs del servidor](/blogs/posthog-server-logs-nextjs). [Rankizz](rankizz:inline-event-data) te completa el cuadro con la parte de búsqueda.
