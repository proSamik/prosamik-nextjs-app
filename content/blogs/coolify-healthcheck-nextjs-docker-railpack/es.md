---
title: Cómo añadir un healthcheck a una app Next.js en Coolify (Docker y Railpack)
seoTitle: Cómo añadir un healthcheck a Next.js en Coolify
description: Añade una ruta /api/health y un healthcheck en Coolify para Next.js con Docker o Railpack. Arregla errores de curl, HOSTNAME y arranques lentos.
category: Despliegue
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: healthcheck coolify
keywords: [healthcheck coolify, healthcheck nextjs docker, coolify railpack curl, healthcheck dockerfile node, rolling update coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip graba recorridos de pantalla y su editor con IA los recorta, ideal para un clip corto con los ajustes del healthcheck de Coolify para tu equipo.
rankizzBlurb: Rankizz comprueba si las páginas que despliegas se indexan y se citan en la búsqueda con IA, y expone los datos con una API REST y un servidor MCP.
---

Un healthcheck le dice a Coolify cuándo tu contenedor nuevo está listo para recibir tráfico. En una app Next.js hacen falta dos piezas: una ruta `/api/health` pequeña y los ajustes correctos en Coolify. El fallo típico es un despliegue que no pasa el healthcheck aunque la web funcione perfectamente. Casi siempre significa que la imagen no tiene `curl` ni `wget`.

Esta guía cubre tanto un build con Dockerfile como uno con Railpack. Parte de la configuración de dos apps que tengo en Coolify: una web pequeña con Railpack y una app más grande con Dockerfile.

![Diagrama: en un rolling update arranca el contenedor nuevo, espera el start period (margen antes de que cuenten los fallos) y luego curl o wget se ejecuta dentro del contenedor con GET localhost:3000/api/health. Si responde 200, el contenedor nuevo recibe el tráfico y el viejo se elimina. Si nunca queda sano tras los reintentos, se elimina el nuevo y la versión anterior sigue sirviendo. Notas en rojo: si el check falla pero el sitio funciona, la imagen no tiene curl ni wget, y se arregla con RAILPACK_DEPLOY_APT_PACKAGES=curl; si ves connection refused, define HOSTNAME=0.0.0.0. Una nota gris dice que con el healthcheck del dashboard activo se ignora el HEALTHCHECK del Dockerfile.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## Respuesta rápida

Añade una ruta que devuelva `200 {"status":"ok"}` y activa el healthcheck en Coolify con método GET, host `localhost`, el puerto de tu app y la ruta `/api/health`. Asegúrate de que la imagen contiene `curl` o `wget`, porque Coolify ejecuta la comprobación dentro del contenedor. Si no puedes añadir ninguno, usa un `HEALTHCHECK` con Node en el Dockerfile y deja desactivada la comprobación del panel de Coolify.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## Por qué necesitas un healthcheck

Un contenedor en ejecución no es lo mismo que una app que funciona. En un solo VPS, el proceso puede seguir vivo mientras la app no: Node atascado en una tarea larga, el pool de conexiones a la base de datos agotado, el servidor matado por el OOM killer y reiniciado a medias, el disco lleno o la app escuchando en la interfaz equivocada. Docker sigue diciendo "running". Un healthcheck es una pregunta pequeña de sí o no que Docker, Coolify y cualquier cosa delante de tu app pueden hacer: "¿puedes atender una petición ahora mismo?"

**Protege los despliegues de las caídas.** Sin comprobación, un contenedor nuevo puede recibir tráfico mientras sigue arrancando, ejecutando migraciones o calentándose, y los usuarios ven errores 502. Con comprobación, el rolling update de Coolify espera a que el contenedor nuevo se declare sano y, si nunca lo hace, mantiene el antiguo en marcha. Es la razón principal por la que lo activo, y coincide con lo que describe la documentación de Coolify sobre los rolling updates.

**Hace visibles los problemas típicos de un VPS barato.** Los servidores pequeños tienen poca memoria y un solo disco. Si la comprobación falla, el contenedor queda marcado como unhealthy y el panel lo muestra. Lo que pase después depende de tu configuración. Una restart policy de Docker reinicia un contenedor que termina, no uno que simplemente está unhealthy, así que no des por hecho que se reinicia solo.

**Funciona junto a los monitores de uptime, no los sustituye.** La comprobación de Coolify corre dentro del contenedor y decide si un despliegue sale adelante. Un monitor de uptime (Uptime Kuma, Better Stack, UptimeRobot o similar) corre desde fuera y prueba todo el camino: DNS, TLS, el proxy y tu app. Solo la vista desde fuera te dice que la web no responde y te manda una alerta. Apunta el monitor a la misma ruta `/api/health`, o a una página pública, y usa los dos.

**Es el contrato en el que se apoyan un balanceador o un proxy.** Si algún día usas más de una réplica o pones un balanceador delante, necesita una señal por backend para dejar de enviar peticiones a una instancia rota. Los balanceadores de las nubes consultan una ruta que tú eliges, y `/api/health` es esa ruta. Proxies inversos como Traefik pueden tener en cuenta el estado de salud de Docker, algo que no he probado en todas las versiones, así que mira la documentación de la tuya. Un solo contenedor se beneficia igual del proxy que tiene delante.

Una regla de diseño: mantén la ruta superficial. Devuelve `200` cuando el proceso pueda atender peticiones y no consultes la base de datos dentro de ella. Si la comprobación depende de la base de datos, un parpadeo de esta puede marcar todas las instancias como unhealthy a la vez y convertir un problema pequeño en una caída total. Las comprobaciones más profundas van en un endpoint aparte que solo llame tu monitor.

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 o superior |
| Host | Coolify (self-hosted), proxy Traefik |
| Build packs | Dockerfile (salida standalone) y Railpack (`next start`) |
| Imagen base | `node:<LTS_VERSION>-bookworm-slim` |
| Marcadores | `app.example.com`, `my-app` |

## Paso 1: añade la ruta de health

Crea un route handler que responda en cuanto Next.js acepte peticiones. Que sea barato. No consultes aquí la base de datos, a no ser que quieras que una caída de la base de datos saque la app de rotación.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

Pruébalo en local:

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

Salida esperada:

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## Paso 2: configura Coolify

Abre la aplicación, ve a Healthcheck y usa el bloque de la respuesta rápida. Esto es lo que hace cada campo.

| Campo | Valor | Notas |
| --- | --- | --- |
| Method | GET | Coolify también ofrece POST |
| Scheme | http | La comprobación corre dentro del contenedor, así que sin TLS |
| Host | localhost | Dentro del contenedor |
| Port | 3000 | Debe coincidir con `PORT`. Según la documentación de Coolify, un puerto vacío usa el primer puerto expuesto |
| Path | `/api/health` | La ruta de arriba |
| Return code | 200 | Código esperado |
| Interval | 30 | Segundos entre comprobaciones |
| Timeout | 5 | Segundos antes de que una comprobación cuente como fallida |
| Retries | 3 | Fallos seguidos antes de pasar a unhealthy |
| Start period | 30 | Periodo de gracia antes de que cuenten los fallos |

La documentación de Coolify dice que cada valor de tiempo debe ser de al menos un segundo, y los reintentos al menos uno. No indica valores por defecto numéricos, así que defínelos tú.

## Cómo interactúa la comprobación del panel con un HEALTHCHECK de Dockerfile

Si activas el healthcheck en el panel de Coolify, este sustituye a la instrucción `HEALTHCHECK` de tu imagen. La documentación de Coolify dice que la comprobación del panel anula la de la imagen, y que para usar la del Dockerfile hay que desactivar la del panel y volver a desplegar.

Esto tiene un efecto práctico. El `HEALTHCHECK` de mi Dockerfile nunca se ejecuta mientras la comprobación del panel está activa. Por tanto, la imagen tiene que cumplir con la comprobación del panel, y eso significa que necesita curl o wget.

## Por qué se ejecuta dentro del contenedor

Coolify no sondea tu app desde fuera. Según su documentación, las comprobaciones HTTP del panel se ejecutan dentro del contenedor de la aplicación con `curl` o `wget`. Instalar curl en el host no ayuda. La imagen final debe tener uno de los dos.

El síntoma es muy reconocible. El despliegue falla el healthcheck, Coolify hace rollback o lo marca como unhealthy, y aun así, si abres el dominio de un contenedor anterior o ejecutas la app a mano, funciona. La app está bien. Lo que no puede ejecutarse es la comprobación.

Para confirmarlo, ejecuta esto en el servidor:

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

Si ves `neither installed`, ese es tu problema.

## Solución 1: Dockerfile, instala curl en la etapa runner

Las imágenes slim de Node no traen curl. Añádelo solo en la etapa runner, para que las etapas de build queden limpias.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

La opción `--no-install-recommends` y el `rm -rf /var/lib/apt/lists/*` mantienen la capa pequeña. Vuelve a desplegar y la comprobación del panel ya podrá ejecutarse.

## Solución 2: Railpack, añade paquetes del sistema

En Railpack, la forma soportada que he encontrado son sus variables de paquetes apt. La [documentación de variables de entorno de Railpack](https://railpack.com/config/environment-variables) lista `RAILPACK_DEPLOY_APT_PACKAGES`, que añade paquetes apt a la imagen final, y `RAILPACK_BUILD_APT_PACKAGES`, que los añade durante el build.

En Coolify, añade esto como variable de la aplicación:

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

Lo que he verificado: los nombres de las variables y su propósito descrito, según la documentación de Railpack. Lo que no he verificado: el comportamiento exacto dentro de la integración de Railpack en Coolify, por ejemplo si Coolify pasa las variables de tu aplicación a Railpack como configuración de build en todas las versiones. La documentación de Railpack también indica que las variables de configuración del build se leen desde su propia gestión del entorno. Tras volver a desplegar, ejecuta la comprobación con `docker exec` de arriba para confirmar que curl está, en vez de darlo por hecho.

Mi orden seguro: desactiva el healthcheck, añade curl, vuelve a desplegar, confirma que curl existe y entonces reactiva el healthcheck.

## Solución 3: un HEALTHCHECK con Node que no necesita curl

Si prefieres no instalar nada, usa el `fetch` integrado de Node. Ponlo en el Dockerfile y deja desactivado el healthcheck del panel de Coolify, porque ese lo sustituiría.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

Lee `PORT` del entorno, pide la ruta de health por loopback y sale con 1 si la respuesta no es 2xx o si hay un error de conexión. En mi app más grande tengo las dos cosas: curl instalado para la comprobación del panel y este `HEALTHCHECK` como respaldo a nivel de imagen.

## La trampa de HOSTNAME=0.0.0.0

El `server.js` standalone lee las variables de entorno `HOSTNAME` y `PORT`. La documentación de Next.js muestra `PORT=8080 HOSTNAME=0.0.0.0 node server.js` como la forma de definirlas.

Yo pongo `HOSTNAME=0.0.0.0` para que el servidor escuche en todas las interfaces dentro del contenedor. El proxy y el healthcheck de Coolify necesitan llegar a él. Ojo, porque las plataformas de contenedores suelen poner `HOSTNAME` con el ID del contenedor por defecto, y un servidor enlazado a ese nombre puede no responder en `localhost`. Si el healthcheck recibe connection refused mientras el log dice que el servidor arrancó, mira esto primero. Yo no he reproducido ese fallo concreto, así que tómalo como una pista, no como una certeza.

## Start period para arranques lentos y migraciones

Pon el start period más largo que tu arranque más lento. Es el periodo de gracia antes de que cuenten los fallos. Si tu app ejecuta migraciones o calienta una caché al arrancar, 30 segundos pueden no bastar, y el despliegue falla aunque la app estaría lista unos segundos después.

En mi Dockerfile, la comprobación de la imagen usa un start period de 60 segundos con 5 reintentos. En el panel de Coolify, para la web pequeña, uso 30 segundos. Súbelo cuando veas que un despliegue pasa a unhealthy y luego se recupera solo.

Un detalle más de mi configuración: ejecuto las migraciones durante el build de Docker, no al arrancar el contenedor, así que este arranca rápido. Eso permite un start period corto. El patrón está en [la guía para pasar de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Comportamiento del rolling update

Con un healthcheck que pasa, la documentación de Coolify dice que espera a que el contenedor nuevo esté sano antes de quitar el antiguo. Si el reemplazo nunca llega a estar sano, se elimina y la versión sana sigue en marcha. Sin healthcheck, Coolify no puede distinguir entre arrancado y listo, así que una versión rota puede reemplazar a una que funcionaba.

Esa es la razón principal para añadir la comprobación. Un despliegue fallido que deja la versión anterior sirviendo es un buen resultado.

La documentación de Coolify también dice que, con Traefik, los contenedores unhealthy se quitan del enrutado, y si todos están unhealthy las peticiones pueden devolver un 404 o "No available server".

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El despliegue falla el healthcheck, la web funciona | La imagen no tiene curl ni wget | Instala curl (Dockerfile) o `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| El healthcheck recibe connection refused | El servidor escucha en la interfaz equivocada | Define `HOSTNAME=0.0.0.0` |
| La comprobación pasa en local y falla en Coolify | El puerto de los ajustes no coincide con `PORT` | Pon el mismo puerto en los dos sitios |
| El despliegue pasa a unhealthy y luego se recupera | El start period es menor que el tiempo de arranque | Sube el start period |
| El `HEALTHCHECK` del Dockerfile parece ignorado | El healthcheck del panel lo anula | Desactiva el del panel para usar el del Dockerfile |
| La comprobación devuelve 404 | Ruta incorrecta o ruta sin compilar | Confirma que `/api/health` existe en el build desplegado |
| La comprobación devuelve 307 o 308 | Un middleware o una regla de redirección afecta a la ruta | Excluye `/api/health` de las redirecciones |
| La web devuelve "No available server" | Todos los contenedores están unhealthy | Arregla la comprobación y vuelve a desplegar |
| El healthcheck oscila bajo carga | Timeout demasiado ajustado | Sube el timeout y los reintentos |

## Seguridad

La ruta de health es pública, así que mantenla aburrida.

- Devuelve solo un estado. No incluyas versiones, hostnames, valores de entorno ni detalles de la base de datos.
- No pongas secretos en el comando de la comprobación ni en la URL.
- Si añades una comprobación de readiness más profunda, déjala detrás de una ruta aparte y protegida, y usa un token de runtime. Mira [la guía de cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks) para el patrón con bearer.
- Mantén los secretos de runtime como variables de runtime. El healthcheck nunca los necesita.
- Instala solo curl y ca-certificates en la etapa runner, y ejecuta la app con un usuario sin privilegios de root.

## Si usas un agente de IA para esto

Un agente puede escribir la ruta y las líneas del Dockerfile. Respeta estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- No pegues nunca secretos en el chat y no dejes que el agente los imprima.
- Haz que te muestre los comandos destructivos (borrar volúmenes, cambios de DNS, despliegues forzados) y que espere a que los apruebes.
- Dale los permisos mínimos, como un token de API con alcance limitado, y prueba primero en un proyecto de staging.

## Preguntas frecuentes

### ¿El healthcheck de Coolify se ejecuta dentro de mi contenedor?
Sí. Las comprobaciones HTTP del panel se ejecutan dentro del contenedor de la aplicación con curl o wget, así que la imagen final debe incluir uno de los dos.

### ¿El healthcheck de Coolify anula el HEALTHCHECK de mi Dockerfile?
Sí, cuando el healthcheck del panel está activado. Para usar el del Dockerfile, desactiva el del panel y vuelve a desplegar.

### ¿Cómo añado curl a un build con Railpack?
Define `RAILPACK_DEPLOY_APT_PACKAGES=curl` en la aplicación, vuelve a desplegar y confirma con `docker exec`. El nombre de la variable sale de la documentación de Railpack, pero comprueba que funcione en tu versión de Coolify.

### ¿Puedo usar un healthcheck sin curl?
Sí. Usa un `HEALTHCHECK` de Dockerfile que llame al `fetch` de Node y deja desactivada la comprobación del panel.

### ¿Qué start period debo usar?
Más largo que tu arranque más lento. Yo uso 30 segundos en el panel para una web pequeña y 60 segundos en el Dockerfile para una app más grande.

## Próximos pasos

- Mueve toda la app: [Pasar una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Sustituye los crons de Vercel: [Cron jobs para una app Next.js en Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Healthchecks en un endpoint MCP: [Desplegar un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Cuando el despliegue ya sea estable, [Rankizz](rankizz:inline-indexing-tracking) puede comprobar si tus páginas nuevas se indexan y se citan en la búsqueda con IA, con su panel, su API REST o su servidor MCP.
