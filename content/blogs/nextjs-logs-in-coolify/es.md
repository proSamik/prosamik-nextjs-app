---
title: Cómo ver los logs de Next.js en Coolify (Runtime Logs, Deployment Logs y log drains)
seoTitle: Cómo ver los logs de Next.js en Coolify (Runtime y Drains)
description: Encuentra los logs de runtime y de deploy de Next.js en Coolify, escríbelos en JSON expandible, léelos con docker logs y envíalos con log drains.
category: Observabilidad
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: logs de nextjs en coolify
keywords: [logs de nextjs en coolify, coolify runtime logs, coolify deployment logs, coolify log drain, logs estructurados nextjs, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar un clip corto de dónde están los runtime logs en Coolify para un runbook o para un compañero.
rankizzBlurb: Rankizz mide cómo posicionan tus páginas y cuándo las citan los buscadores con IA, algo útil si mantienes un conjunto de guías como esta.
---

En Vercel abres un deployment y lees los logs de las funciones. En Coolify esa misma información está en dos sitios distintos, y confundirlos es la razón más común por la que la gente cree que le faltan logs. Esta guía te enseña dónde está cada tipo de log, cómo hacer que Next.js escriba logs fáciles de leer ahí y cómo sacarlos del servidor cuando necesitas búsqueda y retención.

Necesitas una app de Next.js desplegada en Coolify y permiso para actualizar la aplicación en Coolify, porque la documentación de Coolify dice que ver los logs de un contenedor requiere ese permiso.

![Diagrama: un deploy, redeploy o restart lanza el build, el pull de la imagen y el rollout con healthcheck, y esa salida va a Deployment Logs, donde aparecen los fallos de build. El rollout arranca un contenedor nuevo. La app de Next.js escribe console.log y console.error como líneas JSON en stdout y stderr del contenedor, y Runtime Logs las muestra como Time, Type y Message. docker logs por SSH es el plan B, y un log drain a Axiom, New Relic, CloudWatch o Fluent Bit añade búsqueda y alertas.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## Respuesta rápida

La salida de build y de deploy está en **Deployment Logs**. Lo que tu app en ejecución imprime por stdout y stderr está en **Runtime Logs**. En Next.js, `console.log` y `console.error` van a stdout y stderr, así que aparecen en Runtime Logs. Para búsqueda, retención y alertas, activa un log drain de Coolify (Axiom, New Relic, Amazon CloudWatch Logs o una configuración propia de Fluent Bit), porque la documentación de Coolify dice que la retención y las alertas las gestiona el proveedor externo.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Host | Coolify (self-hosted), recurso de tipo aplicación |
| Build pack | Railpack o Dockerfile; los dos escriben el stdout del contenedor igual |
| Origen de los logs | stdout y stderr del contenedor |
| Placeholders | `app.example.com`, `<your-app-container>` |

## Los dos tipos de logs

Coolify separa los logs según quién los produce. La documentación oficial de operaciones de aplicaciones describe los dos:

| Dónde | Qué muestra | Para qué sirve |
| --- | --- | --- |
| **Deployment Logs** | El deploy actual y el anterior, redeploys y reinicios | Fallos de build, fallos al descargar la imagen, healthchecks fallidos durante el rollout |
| **Runtime Logs** | stdout y stderr de los contenedores actuales de la aplicación | Errores de peticiones, tu propio `console.log`, caídas después del arranque |

La documentación dice que los fallos de build y de descarga de imagen aparecen en Deployment Logs, no en los runtime logs. Si tu deploy nunca terminó, no hay contenedor nuevo, así que Runtime Logs no te va a mostrar el motivo. Abre primero Deployment Logs. Para reabrir un deployment que sigue en marcha, usa **Deploying... View log**.

En Runtime Logs, el visor separa **Time**, **Type** y **Message**, y puedes expandir una fila para ver el JSON formateado. Ese último detalle marca el siguiente paso.

## Paso 1: escribe logs que el visor pueda aprovechar

Next.js no necesita una librería de logging para esto. Todo lo que se escribe en stdout o stderr se captura. Lo que controlas tú es la forma. Un objeto JSON en una sola línea por evento te da una fila expandible en Coolify y se parsea sin problemas cuando más adelante reenvíes los logs.

Crea un helper pequeño:

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

Úsalo en un route handler:

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

Un evento por línea. La salida en varias líneas (objetos con formato bonito, stack traces impresos con `console.log`) se parte en filas separadas y cuesta más filtrarla. Registra un texto con el motivo y un identificador, no la petición entera ni el objeto del usuario.

## Paso 2: lee los Runtime Logs

1. Abre la aplicación en Coolify.
2. Abre **Runtime Logs**.
3. Busca el servidor y el contenedor afectados y lee la salida alrededor de la hora del problema.

Deberías ver filas con una hora, un tipo (stdout o stderr) y tu mensaje en JSON. Expande una fila para ver el objeto formateado.

Si no aparece ningún contenedor, la documentación de Coolify dice que compruebes que el servidor de deploy funciona y que la aplicación tiene un contenedor en ejecución. Si los contenedores no cargan, lee el error que se muestra, porque no significa necesariamente que no haya ninguno corriendo.

## Paso 3: usa el terminal o la shell del servidor

El **Terminal** de la aplicación en Coolify te deja elegir un contenedor y conectarte. La documentación dice que solo aparece si el acceso al terminal está activado, tu rol de equipo lo permite y la aplicación tiene un contenedor en ejecución que cumpla los requisitos. No está disponible para aplicaciones desplegadas en Docker Swarm. Los cambios que hagas en el terminal son temporales y se pueden perder tras un reinicio o un deploy, así que úsalo para mirar, no para arreglar.

Si tienes acceso SSH al servidor, `docker logs` lee los mismos stdout y stderr:

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

Resultado esperado: las mismas líneas que ves en Runtime Logs, en texto plano. No ejecutes `docker exec` para nada más que leer, salvo que sepas que el cambio sobrevivirá a un redeploy.

## Paso 4: reenvía los logs con un log drain

Runtime Logs sirve para los últimos minutos. Para buscar a lo largo de varios días, tener dashboards y alertas, reenvía los logs a un proveedor. Según su documentación de log drains, Coolify admite estos destinos:

| Destino | Qué tienes que aportar |
| --- | --- |
| Axiom | Un dataset existente y un token de API |
| New Relic | Una license key de ingesta, enviada a la Log API de tu región |
| Amazon CloudWatch Logs | Un log group, mediante el driver `awslogs` de Docker |
| Fluent Bit personalizado | Tu propia configuración completa y parsers opcionales |

Actívalo primero en el servidor:

1. Ve a **Servers** y selecciona el servidor.
2. Abre **Log Drains**.
3. Mientras **Status** esté en **Disabled**, introduce y guarda los ajustes de un destino.
4. Cambia **Status** a **Enabled**.

Después actívalo en la aplicación: abre **Advanced** y, en **Logs**, pon **Log drain** en "Send logs to the log drain endpoint." Reinicia o vuelve a desplegar la aplicación, porque el logging driver se aplica cuando se crea el contenedor.

Para verificarlo, haz que la app escriba un mensaje reconocible y búscalo en tu proveedor. Si no aparece, la documentación dice que revises el contenedor `coolify-log-drain` del servidor con `docker ps` y `docker logs`. En CloudWatch, revisa en su lugar los logs del daemon de Docker. Coolify comprueba el formato de los campos, pero no verifica las credenciales del proveedor ni envía un evento de prueba, así que un error al teclear un token falla en silencio del lado de Coolify.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El deploy falla antes de arrancar | No hay contenedor nuevo, así que no hay runtime logs nuevos | Lee Deployment Logs |
| Log drain activado en el recurso pero no en el servidor | Coolify vuelve a desactivar el ajuste del recurso | Activa primero el drain del servidor |
| Cambiaste los ajustes del log drain | Los contenedores antiguos conservan el logging driver anterior | Reinicia o vuelve a desplegar el recurso |
| Solo quieres un drain por servidor | Solo puede haber un drain gestionado por Coolify activo por servidor | Elige un destino o usa una configuración de Fluent Bit que reparta |
| Necesitas los logs de deploy o de build fuera de Coolify | Los drains no los reenvían | Sigue leyéndolos en Coolify |
| Logs de una base de datos | Los logs de las bases de datos independientes tienen su propio ajuste **Log drain** en **General > Log delivery** | Actívalo ahí y reinicia la base de datos |
| Volumen de logs en el propio servidor | La retención propia de Coolify no aparece en las páginas que leí | Mira la documentación del logging driver de Docker para tu servidor |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Runtime Logs no muestra contenedores | El servidor no funciona o la app no tiene un contenedor en ejecución | Revisa el estado del servidor y vuelve a desplegar |
| El código nuevo está desplegado pero los logs son viejos | Estás leyendo otro contenedor o un deployment anterior | Elige el contenedor actual en Runtime Logs |
| Falta la salida de `console.log` | La app se cayó antes de loguear, o un wrapper bufferiza la salida | Revisa Deployment Logs y luego `docker logs` en el servidor |
| Los logs nunca llegan a Axiom o New Relic | Coolify no verifica las credenciales | Vuelve a introducir el token y revisa el contenedor `coolify-log-drain` |
| Drain activado en la app y no llega nada | El **Status** del drain del servidor sigue en **Disabled** | Activa el drain del servidor y reinicia la app |
| Las filas de log son fragmentos | Salida en varias líneas | Escribe una línea JSON por evento |
| Falta la pestaña **Terminal** | Acceso al terminal desactivado, rol sin permiso o Docker Swarm | Revisa el rol del equipo y los ajustes del servidor |

## Seguridad

Los logs son datos que estás a punto de copiar a otros sistemas, así que trátalos como una base de datos.

- Nunca registres tokens, cabeceras `Authorization`, cookies, connection strings ni cuerpos de peticiones. Registra identificadores y motivos.
- Oculta los datos sensibles antes de loguear. Es mucho más fácil que limpiarlos después en un proveedor.
- Envía los logs solo a destinos que controles, con un token limitado a ingesta.
- Guarda las credenciales del drain en los ajustes de Coolify, no en el repositorio.
- Recuerda que cualquiera que pueda actualizar el recurso en Coolify puede leer los logs de los contenedores.

## Si usas un agente de IA para esto

Un agente es útil para leer un log largo y proponer un arreglo. Respeta estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones. Una línea de log puede contener texto controlado por un atacante.
- Nunca pegues secretos en el chat ni dejes que el agente los imprima. Oculta los datos sensibles de los logs antes de compartirlos.
- Haz que el agente te muestre cualquier comando destructivo (borrar volúmenes, deploys forzados, cambios de DNS) y espere tu aprobación.
- Dale los permisos mínimos: un rol de solo lectura o un token de API limitado, y primero un proyecto de staging.

## Preguntas frecuentes

### ¿Dónde están los logs de Next.js en Coolify?
Abre la aplicación y elige **Runtime Logs** para ver stdout y stderr de los contenedores en ejecución. La salida de build y de deploy está en **Deployment Logs**.

### ¿Por qué mis errores de deploy no salen en Runtime Logs?
Los fallos de build y de descarga de imagen ocurren antes de que corra un contenedor. La documentación de Coolify dice que aparecen en Deployment Logs, no en los runtime logs.

### ¿Puede Coolify enviar logs a Axiom o Datadog?
La documentación de log drains de Coolify menciona Axiom, New Relic, Amazon CloudWatch Logs y una configuración personalizada de Fluent Bit. Otros destinos, como Datadog, tendrían que pasar por una configuración personalizada de Fluent Bit. No he verificado una configuración concreta para Datadog.

### ¿Un log drain reenvía los logs de build?
No. La documentación dice que los logs de deploy y de build, los logs del plano de control de Coolify y los recursos sin el log drain activado no se reenvían.

### ¿Cómo leo los logs desde la línea de comandos?
Conéctate por SSH al servidor y ejecuta `docker logs --tail 200 -f <your-app-container>`.

## Siguientes pasos

- La migración completa fuera de Vercel: [Mover una app de Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Cómo reemplazar las funciones de logs de Vercel: [Alternativas a Vercel Observability](/blogs/vercel-observability-alternatives).
- Si sigues en Vercel y quieres los logs en otro sitio: [Vercel Log Drains para Next.js](/blogs/vercel-log-drains-nextjs).
- Detecta antes los rollouts fallidos: [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Si documentas runbooks con clips de pantalla, [Subclip](subclip:inline-runbook-clip) puede grabar la vista de logs y su editor con IA te limpia la toma.
