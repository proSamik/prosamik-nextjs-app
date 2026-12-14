---
title: Cómo migrar una app de Next.js de Vercel a Coolify (Railpack y Dockerfile)
seoTitle: Cómo migrar una app de Next.js de Vercel a Coolify
description: Migra una app de Next.js de Vercel a Coolify con Railpack o un Dockerfile. Variables de entorno, crons, migraciones, healthchecks, standalone y rollback.
category: Despliegue
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: migrar de vercel a coolify
keywords: [de vercel a coolify, migrar nextjs de vercel, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip graba tu pantalla y su editor con IA recorta la toma, ideal para un recorrido corto del deploy o un antes y después de tu migración.
rankizzBlurb: Rankizz vigila si tu sitio migrado sigue indexado y se cita en la búsqueda con IA, y da esos datos por una API REST y un servidor MCP.
---

Tengo dos apps de Next.js en Coolify. Una es una web personal pequeña que antes desplegaba en Vercel y ahora se compila con Railpack, sin configuración. La otra es una app más grande que se construye desde un Dockerfile. En esta guía te enseño los dos caminos, para que elijas el que encaje con tu app y te ahorres las trampas en las que caí yo.

Necesitas una instancia de Coolify con un servidor conectado, un repositorio Git y una app de Next.js que compile en local. El trabajo específico del host es poco. Casi todo el esfuerzo se va en reemplazar lo que Vercel hacía por ti sin avisar: crons, hooks de build, previews y el alcance de las variables de entorno.

![Diagrama: cinco cosas que Vercel hacía por ti, cada una con una flecha a su reemplazo en Coolify. Los crons de vercel.json pasan a ser un Scheduled Task por cron, el script vercel-build pasa a migraciones en el build del Dockerfile o en un paso previo al deploy, el alcance de las variables de entorno pasa a NEXT_PUBLIC_* en tiempo de build y secretos solo en runtime, la salud y los rollbacks automáticos pasan a un healthcheck GET /api/health y a redesplegar el commit anterior, y el preview deploy por PR pasa a una segunda app para una rama de staging. A la derecha, elige build pack: Railpack para una app Next.js simple, sin configuración y con next start, o un Dockerfile para migraciones en el build, usuario no root, salida standalone y librerías nativas.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## La respuesta corta

Crea una aplicación nueva en Coolify desde tu repo de Git y elige un build pack. Para una app de Next.js normal, elige Railpack y despliega sin más archivos. Si tienes librerías nativas, migraciones en el build, un usuario sin privilegios o salida standalone, usa un Dockerfile. En ambos casos, define las variables `NEXT_PUBLIC_*` como de build, deja los secretos solo en runtime, añade un healthcheck y recrea cada cron de Vercel como una Scheduled Task de Coolify.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Entorno

| Elemento | Valor usado en esta guía |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 o superior, dentro del rango de `engines` en `package.json` |
| Host | Coolify (self-hosted) con su proxy Traefik |
| Build packs | Railpack, Dockerfile (Nixpacks como comparación) |
| Base de datos | PostgreSQL como recurso aparte en Coolify |
| Marcadores de posición | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

La documentación de Coolify marca Railpack como Beta en el momento de escribir esto, y lista Nixpacks, Static, Dockerfile y Docker Compose como los otros build packs. Mira el estado actual en la [documentación de Coolify](https://coolify.io/docs) antes de decidirte por uno.

## Lo que desaparece al dejar Vercel

Vercel hace varias cosas de forma implícita. En Coolify, cada una necesita un reemplazo explícito.

| En Vercel | En Coolify |
| --- | --- |
| `crons` en `vercel.json` | Una Scheduled Task de Coolify por cada cron. Mira [la guía de crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| Script `vercel-build` | No se ejecuta. Haz las migraciones tú, en el build del Dockerfile o en un paso previo al deploy. |
| Deploys de preview por PR | No son automáticos. Crea una segunda aplicación en Coolify para una rama de staging. |
| Observabilidad y log drains | Logs del contenedor en Coolify, más tu propia analítica y seguimiento de errores. |
| Alcance de las variables de entorno | Lo decides tú: build para `NEXT_PUBLIC_*`, runtime para los secretos. |
| Caché de optimización de imágenes | Vive en el disco de tu servidor. Prevé ese volumen. |
| Salud y rollbacks automáticos | Añade un healthcheck. Para volver atrás, redespliega un commit o una imagen anterior. |

Puedes dejar `vercel.json` en el repo, pero su entrada `crons` no se ejecutará nunca en Coolify. En mi web pequeña dejé `vercel.json` con `"git": {"deploymentEnabled": false}` para que Vercel deje de compilar. La ruta del cron de antes ahora tiene una Scheduled Task de Coolify que llama a la misma ruta.

## Camino 1: Railpack (sin configuración)

Railpack es el camino más corto. Mi web pequeña no tiene Dockerfile en el repo. El `package.json` tiene `build: next build`, `start: next start` y un campo `engines` con `node >=22 <26`.

1. En Coolify, crea una aplicación desde tu repositorio Git.
2. Pon Railpack como build pack.
3. Añade las variables de entorno (siguiente sección).
4. Define el dominio, por ejemplo `https://app.example.com`, y despliega.

Resultado esperado: el log del deploy muestra un paso de instalación, luego `next build`, y después arranca el contenedor y el proxy enruta tu dominio hacia él.
Cosas que revisar en este camino:

- Comprueba que la versión de Node que elige Railpack coincide con `engines`. Si no, aparecen errores de sintaxis o de dependencias durante el build.
- Railpack lee su configuración de variables de entorno como `RAILPACK_BUILD_CMD` y `RAILPACK_INSTALL_CMD`. Verifiqué esos nombres en la [documentación de Railpack](https://railpack.com/config/environment-variables), que también lista `RAILPACK_BUILD_APT_PACKAGES` y `RAILPACK_DEPLOY_APT_PACKAGES` para paquetes del sistema.
- Si quieres un healthcheck que Coolify ejecute con curl, la imagen final necesita curl. La guía de healthcheck lo explica: [healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

En esta app no uso `output: 'standalone'`. `next start` funciona bien y mantiene la configuración simple. Eso sí, pongo `outputFileTracingRoot: process.cwd()` para fijar el tracing al directorio del proyecto.

## Camino 2: Dockerfile (más control)

Mi app más grande usa un Dockerfile y `output: 'standalone'`. Aquí tienes la versión limpia. Los nombres son marcadores de posición.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Cambia `<LTS_VERSION>` por la versión mayor de Node que soporte tu app. Cada decisión del archivo tiene su motivo.

**Build multi-stage.** Dependencias, build y runtime son etapas separadas. La etapa runner solo contiene la salida standalone, así que la imagen final no lleva herramientas de build, ni código fuente, ni dependencias de desarrollo.

**Cache mounts de BuildKit.** El paso `npm ci` cachea `/root/.npm`. El paso de build cachea el directorio de caché de webpack entre builds en el servidor. `sharing=locked` hace que dos builds simultáneos se esperen en vez de corromper la caché. Solo se cachea código compilado.

**Build args frente a env de runtime.** Coolify pasa como build args las variables marcadas como "Available at Buildtime". Existen en la etapa builder y no se guardan en la imagen final. Los valores que necesita el bundle del navegador (`NEXT_PUBLIC_*`) tienen que estar ahí, porque Next.js los inyecta en tiempo de build. Los secretos solo de servidor deben ir solo en runtime: Coolify los inyecta en el contenedor en ejecución, y yo no los declaro como `ARG` a propósito. La excepción es un valor que el build necesita de verdad. En mi caso, la URL de la base de datos para las migraciones. Una clave que solo sube source maps a un proveedor de analítica es solo de build y nunca llega al contenedor de runtime.

**Migraciones en el build.** Coolify no ejecuta el `vercel-build` de Vercel. Moví las migraciones al paso de build. Si la migración falla, falla el deploy y el contenedor anterior sigue sirviendo. Es más seguro que arrancar código nuevo contra un esquema viejo. La guarda `test -n "$MY_DB_URL"` falla rápido cuando falta la variable.

**Quita los `.env*` del standalone.** Las últimas líneas de `rm` eliminan cualquier archivo `.env` de `.next/standalone`, para que los secretos nunca queden grabados en una capa de la imagen. También quito `standalone/public` porque la etapa siguiente copia `public` de forma explícita.

**Usuario sin privilegios.** La app corre con uid 1001. Si una dependencia se ve comprometida, no obtiene root dentro del contenedor.

**HOSTNAME y PORT.** El `server.js` standalone lee los dos. La documentación de Next.js indica `PORT` y `HOSTNAME` como la forma de elegirlos, por ejemplo `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Sin `HOSTNAME=0.0.0.0`, puede que el servidor no sea accesible desde el proxy ni desde el healthcheck.

**curl.** El healthcheck del panel de Coolify se ejecuta dentro del contenedor con curl o wget. La imagen slim no trae ninguno de los dos, así que instalo curl.

**HEALTHCHECK.** El chequeo a nivel de imagen usa el `fetch` integrado de Node, así que funciona sin curl. La documentación de Coolify dice que un healthcheck del panel activado reemplaza el `HEALTHCHECK` de la imagen. Los detalles están en la [guía de healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Alcance de las variables de entorno

La regla es simple. Si el navegador la necesita, tiene que existir en build. Si solo la usa el servidor, déjala solo en runtime.

| Tipo de variable | Ejemplo | Alcance en Coolify |
| --- | --- | --- |
| Pública, inyectada en el bundle del cliente | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (y runtime) |
| Secreto de servidor | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Solo runtime |
| La necesita el propio build | `MY_DB_URL` (para migraciones) | Buildtime, y runtime si la app la usa |
| Clave de subida solo de build | clave para subir source maps | Solo buildtime, nunca runtime |

No marques un secreto como de build salvo que el build lo necesite de verdad. En Railpack vale la misma regla: define `NEXT_PUBLIC_*` como variables de build y los secretos como variables de runtime.

## Trampas de la salida standalone

`output: 'standalone'` genera `.next/standalone` con un `server.js` mínimo. La documentación de Next.js dice que por defecto no copia `public` ni `.next/static`, así que tienes que copiarlos tú junto a `server.js`. El Dockerfile de arriba lo hace con tres líneas `COPY`.

Tres trampas más, todas de la [documentación de Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output):

- `outputFileTracingRoot` amplía la raíz del tracing cuando hay archivos fuera de la carpeta del proyecto, como en un monorepo.
- Los archivos que lees en runtime con `process.cwd()` pueden no entrar en el tracing. Añádelos con `outputFileTracingIncludes` o faltarán en la imagen.
- Los binarios nativos (por ejemplo, de una librería de ML o de imágenes) pueden necesitar `outputFileTracingIncludes` y librerías del sistema en la etapa runner. Al salir de Nixpacks tuve que instalar a mano el runtime de OpenMP y libGL para una dependencia nativa de ML.

## Railpack vs Dockerfile vs Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Configuración | Sin archivos | Lo escribes y lo mantienes tú | `nixpacks.toml` opcional |
| Control | Variables de entorno y archivo de config | Total | Moderado |
| Migraciones en el build | Incómodo | Fácil | Posible |
| Sin root, quitar `.env` | Limitado | Sí | Limitado |
| Librerías nativas | Con variables de paquetes apt | Las instalas tú | Con paquetes de Nix |
| Ideal para | Apps sencillas, webs personales | Apps complejas o sensibles | Configuraciones ya existentes |

Saqué la app más grande de Nixpacks por una razón concreta. Nixpacks solo acepta una versión mayor de Node, así que tenía un `nixpacks.toml` que fijaba Node con un archivo de nixpkgs fijado. Un Dockerfile fija la imagen base exacta y lo deja todo en un único archivo revisable. El coste fue que las librerías nativas que Nixpacks me daba ahora había que instalarlas a mano.

## Rollback

Hacer rollback en Coolify significa redesplegar un commit o una imagen anterior. Deja clara esa historia antes de hacer el cambio.

- Mantén Vercel desplegable durante la primera semana, con el TTL del DNS bajado, para poder volver.
- En Coolify, redespliega el commit anterior si una versión sale mala.
- Con un healthcheck, el rolling update de Coolify espera a que el contenedor nuevo esté sano antes de quitar el viejo, y conserva el viejo si el nuevo falla. Esto viene de la documentación de Coolify.
- Si sirves los assets del build desde un CDN, conserva los prefijos de releases anteriores. Mi app más grande sube los assets bajo una ruta por release y nunca borra los releases viejos, así que redesplegar una imagen antigua sigue encontrando sus assets. Ese montaje está en [la guía del CDN con Cloudflare R2](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Nunca apuntes la URL de un CDN de producción a assets que no se hayan subido desde ese mismo build.

## Checklist de la migración

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Si la primera llamada devuelve algo distinto de 200, arréglalo antes de tocar el DNS.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El navegador muestra `undefined` en un valor público | `NEXT_PUBLIC_*` se definió solo en runtime | Márcala como Available at Buildtime y vuelve a desplegar |
| El build falla, `MY_DB_URL` vacía | El paso de migración la necesita en el build | Márcala como Available at Buildtime y mantenla fuera del bundle del cliente |
| El deploy falla el healthcheck, pero el sitio funciona | La imagen no tiene curl ni wget | Instala curl (Dockerfile) o los paquetes apt de deploy de Railpack |
| 502 o "No available server" | El servidor escucha solo en localhost dentro del contenedor | Pon `HOSTNAME=0.0.0.0` |
| Estilos e imágenes dan 404 con standalone | No se copiaron `public` ni `.next/static` | Añade las líneas `COPY` junto a `server.js` |
| En runtime falta un archivo que se lee | El archivo no entró en el tracing del standalone | Añade `outputFileTracingIncludes` |
| El cron no se ejecuta nunca | Los crons de `vercel.json` no corren en Coolify | Crea una Scheduled Task |
| Un módulo nativo no carga | Falta una librería del sistema en la imagen slim | Instálala en la etapa runner |

## Seguridad

Aprovecha la migración para apretar tuercas.

- Pon cada secreto en la UI de entorno de Coolify. Nunca lo subas al repo, lo grabes en una capa de la imagen ni lo pegues en un chat.
- Mantén los secretos solo en runtime. Las variables de build están disponibles para todos los pasos del build, así que úsalas solo cuando el build las necesite.
- Quita los `.env*` de la salida standalone, como hace el Dockerfile.
- Ejecuta con un usuario sin privilegios.
- Dale al usuario de base de datos de la app solo los permisos que necesita. Si puedes, usa otro usuario con más permisos para las migraciones.
- Protege las rutas de cron con un bearer token guardado en una variable de runtime. Mira la [guía de crons](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Rota cualquier secreto que haya estado alguna vez en un panel de Vercel que vas a dejar.

## Si usas un agente de IA para esto

Los agentes pueden ayudar con Dockerfiles y configuración, pero fija antes las reglas del juego.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- No pegues nunca secretos en el chat ni dejes que el agente los imprima. Usa marcadores de posición.
- Haz que te muestre los comandos destructivos (borrar volúmenes, cambios de DNS, deploys forzados) y que espere tu aprobación.
- Dale los permisos mínimos: un token de API acotado y, primero, un proyecto de staging.

## Preguntas frecuentes

### ¿Es mejor Railpack o un Dockerfile para Next.js en Coolify?
Usa Railpack cuando tu app sea un build normal de Next.js y quieras cero configuración. Usa un Dockerfile cuando necesites migraciones en el build, un usuario sin privilegios, salida standalone, cache mounts o librerías nativas.

### ¿Funcionan los crons de Vercel en Coolify?
No. La entrada `crons` de `vercel.json` solo la lee Vercel. Recrea cada uno como una Scheduled Task de Coolify que llame a la misma ruta.

### ¿Necesito `output: 'standalone'`?
No. `next start` funciona, y mi web pequeña lo usa. Standalone da una imagen más pequeña y un simple `node server.js`, pero tienes que copiar `public` y `.next/static` tú mismo.

### ¿Dónde pongo las variables NEXT_PUBLIC?
Defínelas como variables de build. Next.js las inyecta en el bundle del cliente durante `next build`, así que un valor solo de runtime no llegará al navegador.

### ¿Cómo hago rollback?
Redespliega el commit o la imagen anterior en Coolify. Si usas un CDN para los assets del build, conserva los prefijos de releases viejos para que la imagen antigua siga encontrándolos.

## Próximos pasos

- Recrea cada cron: [Cron jobs para una app de Next.js en Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Añade el healthcheck: [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Sirve los assets desde un CDN: [Next.js con Cloudflare R2 y wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Aloja un endpoint MCP en la misma app: [Despliega un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Si quieres enseñarle la migración a tu equipo, [Subclip](subclip:inline-deploy-walkthrough) puede grabar un recorrido corto de pantalla y su editor con IA lo recorta. Cuando el sitio esté en producción, [Rankizz](rankizz:inline-post-migration-tracking) puede vigilar si las páginas movidas siguen indexadas y se citan en la búsqueda con IA.
