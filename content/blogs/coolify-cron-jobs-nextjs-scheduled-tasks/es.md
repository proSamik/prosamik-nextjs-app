---
title: Cómo ejecutar cron jobs de una app Next.js en Coolify (Scheduled Tasks)
seoTitle: Cron jobs en Next.js con Coolify (Scheduled Tasks)
description: Sustituye los crons de Vercel por Scheduled Tasks de Coolify en Next.js: comando de 255 caracteres, ruta con bearer token, pruebas, logs y un cron local.
category: Despliegue
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: cron job en coolify
keywords: [cron job en coolify, coolify scheduled tasks, cron nextjs coolify, alternativa a vercel cron, tareas programadas docker node fetch]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar un clip limpio de una Scheduled Task en ejecución para un runbook o para un compañero.
rankizzBlurb: Rankizz mide cómo posicionan tus páginas y cuándo las citan las búsquedas con IA, con una API REST y un servidor MCP para informes programados.
---

Un cron de Vercel no se ejecuta en Coolify. El reemplazo es una Scheduled Task: un comando que corre dentro del contenedor de tu app con una programación cron. Aquí te enseño la configuración exacta que uso en un sitio Next.js que antes tenía un cron en `vercel.json`: un comando corto con `node -e fetch` que llama a una ruta protegida dentro del mismo contenedor.

Necesitas una app Next.js desplegada en Coolify, la ruta que quieres programar y un secreto para protegerla.

![Diagrama: un Scheduled Task de Coolify con frecuencia 0 */4 * * * y timeout de 300 segundos se ejecuta dentro del contenedor de la app Next.js, sin docker exec. Ahí, un comando node -e "fetch(...)" de menos de 255 caracteres llama a /api/cron/<job> en 127.0.0.1:PORT con un bearer token, y la ruta lo comprueba con timingSafeEqual. Exit 0 es éxito y exit 1 una ejecución fallida. Quien llame desde internet sin el token recibe 401. Notas: los crons de vercel.json nunca corren en Coolify, y elige el contenedor de la app, no el de PostgreSQL.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## La respuesta corta

En Coolify, abre la aplicación, ve a Scheduled Tasks y crea una tarea. Pon como frecuencia una expresión cron, elige el contenedor de la aplicación (no el de la base de datos) y usa un comando que quepa en el límite de 255 caracteres de Coolify. El comando llama a tu ruta en `127.0.0.1` con un bearer token y termina con código distinto de cero si falla.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, route handler del App Router |
| Node.js | 22 o superior en el contenedor |
| Host | Coolify (self-hosted) |
| Build pack | Railpack o Dockerfile, cualquiera sirve |
| Nombre del secreto | `MY_CRON_TOKEN` (placeholder, defínelo como variable de runtime) |
| Ruta | `/api/cron/<job>` (placeholder) |

## Crons de Vercel frente a Scheduled Tasks de Coolify

En Vercel, una entrada `crons` en `vercel.json` hace que la plataforma llame a una ruta de tu despliegue. La mía era así: ruta `/api/cron/<job>`, programación `0 */4 * * *`. Ese archivo solo lo lee Vercel, así que después de migrar no hace nada y no avisa.

Coolify funciona distinto. Una Scheduled Task ejecuta un comando dentro de un contenedor. La documentación de Coolify dice que no incluyas `docker exec`, porque Coolify entra al contenedor seleccionado antes de ejecutar el comando. Es decir, tu tarea no es una llamada HTTP desde fuera. Es un comando que corre dentro de la app y que luego llama a la propia app.

Por eso la ruta necesita su propia protección. La tarea la llama por loopback, pero esa misma ruta es accesible desde internet a través de tu dominio si no la proteges.

## Paso 1: protege la ruta

Crea un route handler que rechace cualquier petición sin el bearer correcto. Compara en tiempo constante para que la comprobación no filtre información por tiempos.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

Hay tres detalles que importan. `timingSafeEqual` lanza una excepción si los buffers tienen distinta longitud, así que la comprobación de longitud va primero. Si `MY_CRON_TOKEN` no está definido, la ruta devuelve 401 a todo el mundo, de modo que una variable que falta falla cerrado. Y `dynamic = 'force-dynamic'` evita que Next.js cachee la respuesta.

Define `MY_CRON_TOKEN` en Coolify como variable de entorno de runtime. Usa un valor aleatorio y largo. Nunca lo subas al repo.

## Paso 2: crea la Scheduled Task

En la aplicación, abre Scheduled Tasks y añade una:

| Campo | Valor | Por qué |
| --- | --- | --- |
| Name | Sync external data | Aparece en el historial de ejecuciones |
| Frequency | `0 */4 * * *` | Cada cuatro horas, en punto |
| Timeout (seconds) | `300` | Tu ruta debe terminar dentro de este tiempo |
| Container name | El contenedor de la aplicación | No el de PostgreSQL |
| Command | La línea `node -e` de arriba | Menos de 255 caracteres |

El error más común es elegir el contenedor equivocado. Si seleccionas el de la base de datos, ahí no hay ninguna app en el puerto 3000 y el comando falla.

La documentación de Coolify dice que la programación sigue la zona horaria del servidor que ejecuta el recurso, así que revisa la zona horaria de tu servidor antes de contar con una hora concreta. Esa misma documentación indica que el timeout va en segundos, con 300 por defecto.

## El comando, pieza por pieza

Coolify limita el comando de una tarea programada a 255 caracteres, así que el comando es compacto. Estas son todas sus piezas.

| Pieza | Qué hace |
| --- | --- |
| `node -e "..."` | Ejecuta un script de una línea. Node ya viene en la imagen. |
| `fetch(...)` | El fetch integrado de Node. No hace falta ningún paquete. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | Llama a la app por loopback dentro del mismo contenedor, en su propio puerto. |
| `'/api/cron/<job>'` | La ruta protegida. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | Envía el secreto desde el entorno de runtime, así que nunca aparece en el texto del comando. |
| `console.log(await r.text())` | Imprime el cuerpo de la respuesta, que acaba en el log de la tarea. |
| `process.exit(r.ok?0:1)` | Sale con 0 si la respuesta es 2xx y con 1 en cualquier otro caso. Coolify marca como fallida una ejecución con salida distinta de cero. |

Uso `node -e` con `fetch` en vez de `curl` por una razón. La imagen de runtime ligera puede no traer curl y no quiero añadir un paquete solo para el cron. Node seguro está, porque la app corre sobre él.

Como el secreto se lee de `process.env` dentro del contenedor, no aparece en la definición de la tarea en Coolify. Es mejor que pegar el token en el comando.

## Paso 3: pruébalo a mano

La documentación de Coolify recomienda usar Execute Now en la tarea para verificar el comando y el contenedor. Hazlo primero. Deberías ver el cuerpo de la respuesta en el log y un estado de éxito.

También puedes ejecutar el mismo comando desde la shell del servidor. Aquí `docker exec` sí vale, porque estás en el host y no en el campo de la tarea de Coolify.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

Salida esperada si todo va bien:

```text
{"status":"ok"}
exit code: 0
```

Ahora comprueba que la protección funciona. Llama a la ruta desde fuera sin cabecera:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

Esperado: `401`. Si ves `200`, tu ruta no está comprobando el token.

## Leer logs y fallos

Cada ejecución queda registrada en el historial de la tarea. Una ejecución es correcta cuando el comando termina con 0. Como el comando sale con 1 ante cualquier respuesta que no sea 2xx, una ruta que rechaza la petición o que se cae aparece como fallo.

La documentación de Coolify también dice que una ejecución se omite si la tarea está desactivada, la aplicación no está corriendo o el servidor no funciona, y que falla si el comando supera su timeout. Las ejecuciones omitidas no cuentan como fallo, así que no te fíes solo del historial si algo es crítico. Añade tu propia señal dentro de la ruta, como una línea de log o una fila en una tabla.

## Frecuencia y timeout

Usa una expresión cron estándar de cinco campos. Algunos ejemplos:

| Expresión | Significado |
| --- | --- |
| `0 */4 * * *` | Cada cuatro horas, en punto |
| `*/15 * * * *` | Cada 15 minutos |
| `0 3 * * *` | Todos los días a las 03:00, hora del servidor |

Pon el timeout por encima de la ejecución más larga realista. Si tu trabajo puede tardar más que el timeout, divídelo en lotes que terminen rápido, o haz que la ruta lance un trabajo en segundo plano y responda de inmediato.

## Un segundo ejemplo: limpieza diaria de caché en local (solo para desarrollo local)

Este no tiene nada que ver con Coolify. Es una entrada de cron en mi propio Mac que limpia las cachés de desarrollo de Next.js una vez al día. Lo incluyo porque el patrón del script seguro se puede reutilizar. No lo ejecutes en un servidor.

La línea del crontab ejecuta un script todos los días a las 04:00 y guarda el log en un archivo:

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

El script borra solo `.next/cache` y `.next/dev/cache`. Nunca elimina `.next` en sí ni ningún archivo de código.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

Por qué esta forma es segura:

- `set -eu` se detiene ante errores y ante variables sin definir.
- La raíz sale de la ruta del script, no del directorio actual de quien lo llama.
- La comprobación de `package.json` se niega a ejecutarse en el sitio equivocado.
- `rm -rf` apunta a dos rutas fijas y a nada construido a partir de datos del usuario.
- Una ejecución fallida es inofensiva. La del día siguiente lo cubre.

La advertencia de macOS: cron no se ejecuta mientras el Mac está dormido y tampoco se pone al día después. Si el Mac duerme a las 04:00, la limpieza de ese día simplemente se salta. Para una limpieza de caché da igual.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Comando de más de 255 caracteres | Coolify impone un límite de 255 caracteres al comando | Acórtalo o mueve la lógica a la ruta |
| Contenedor equivocado | Conexión rechazada, la ejecución falla | Selecciona el contenedor de la app |
| `MY_CRON_TOKEN` sin definir | La ruta devuelve 401 siempre | Defínelo como variable de runtime y vuelve a desplegar |
| La app está caída durante una ejecución | La ejecución se omite | Pon alertas sobre la app, no sobre la tarea |
| El trabajo supera el timeout | La ejecución falla | Sube el timeout o divide el trabajo en lotes |
| Dos ejecuciones se solapan | Las dos llaman a la ruta | Haz la ruta idempotente o usa un bloqueo en la base de datos |
| El contenedor se reinicia en un deploy | Puede perderse una ejecución | Haz que el trabajo sea seguro si corre tarde o dos veces |
| La zona horaria del servidor difiere de la tuya | Se ejecuta a una hora inesperada | Revisa la zona horaria del servidor |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La tarea falla con `ECONNREFUSED` | Contenedor equivocado, o la app no está en este puerto | Elige el contenedor de la app y revisa `PORT` |
| El log de la tarea muestra `Unauthorized` | El token del entorno no coincide con la comprobación de la ruta | Asegúrate de que la misma variable de runtime alimenta ambos |
| Código de salida 1, cuerpo vacío | La ruta lanzó una excepción antes de responder | Lee los logs del contenedor de la app para ver el stack trace |
| La tarea parece no ejecutarse nunca | Tarea desactivada o app detenida | Actívala, arranca la app y usa Execute Now |
| `docker exec` funciona, la tarea falla | El campo de la tarea contiene `docker exec` o comillas raras | Pon solo el comando `node -e` en el campo |
| La ruta devuelve 200 a llamadas anónimas | Falta la protección o está mal | Revisa el handler y vuelve a probar con `curl` |
| Comando rechazado por demasiado largo | Más de 255 caracteres | Usa la forma compacta de arriba |

## Seguridad

La ruta es pública en internet, así que el token es lo único que la protege.

- Guarda el token en una variable de runtime en Coolify. No lo pongas en el repo, en la imagen ni en el texto del comando.
- Usa un valor aleatorio y largo, y rótalo si alguna vez se filtra.
- Compara en tiempo constante y falla cerrado cuando falta la variable.
- No registres el token ni la cabecera Authorization en los logs.
- Devuelve un 401 a secas, sin detalles. No expongas datos internos en los cuerpos de error.
- Dale al trabajo los permisos mínimos. Si solo lee y escribe una tabla, dale a su usuario de base de datos acceso solo a esa.

## Si usas un agente de IA para esto

Un agente puede redactar la ruta y el comando, pero respeta estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- Nunca pegues el token en el chat ni dejes que el agente lo imprima. Usa `<YOUR_TOKEN>` en todo lo que compartas.
- Haz que te muestre los comandos destructivos, incluido el script con `rm -rf` y cualquier cosa en el servidor, y que espere tu aprobación.
- Dale los permisos mínimos y prueba primero en un proyecto de staging.

## Preguntas frecuentes

### ¿Funcionan los cron jobs de Vercel en Coolify?
No. La entrada `crons` de `vercel.json` solo la lee Vercel. En Coolify creas una Scheduled Task que ejecuta un comando dentro de tu contenedor.

### ¿Cuál es el límite del comando de una scheduled task en Coolify?
255 caracteres. Por eso el comando usa una llamada compacta a `node -e` con `fetch`.

### ¿Por qué usar node en vez de curl?
Node siempre está en una imagen de Next.js, mientras que curl puede no estar. Con `fetch` te ahorras instalar un paquete solo para el cron.

### ¿Qué contenedor debo elegir?
El contenedor principal de la aplicación Next.js. No elijas el de la base de datos.

### ¿Cómo sé que una tarea ha fallado?
La ejecución falla cuando el comando termina con código distinto de cero. El comando sale con 1 si la ruta devuelve cualquier cosa que no sea 2xx, así que un 401 o un 500 aparece como ejecución fallida en el historial de la tarea.

## Siguientes pasos

- La migración completa: [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Añade un healthcheck para que los deploys sean seguros: [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Otra ruta protegida en la misma app: [Desplegar un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Si documentas runbooks con clips de pantalla, [Subclip](subclip:inline-runbook-clip) puede grabar la tarea en ejecución y su editor con IA te limpia la toma.
