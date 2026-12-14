---
title: Cómo desplegar Payload CMS con Next.js en Coolify (Docker, Postgres)
seoTitle: Cómo desplegar Payload CMS con Next.js en Coolify
description: Despliega Payload CMS dentro de una app Next.js en Coolify: Dockerfile standalone, PAYLOAD_SECRET y DATABASE_URL, Postgres, uploads y healthcheck.
category: Self-hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: desplegar payload cms en coolify
keywords: [desplegar payload cms en coolify, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms self-hosting]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para un tutorial corto del panel de Payload dirigido a los editores que lo van a usar.
rankizzBlurb: Rankizz mide cómo posicionan en buscadores y cómo se citan en la búsqueda con IA las páginas que publica tu CMS, para que los editores vean qué contenido funciona.
---

Payload es un CMS que corre dentro de tu app Next.js, así que desplegarlo es desplegar una app Next.js con una base de datos y un sitio donde guardar los uploads. En Coolify eso se queda en una aplicación, un recurso de Postgres y unas pocas variables de runtime. Esta guía sigue la documentación de despliegue de Payload y te enseña dónde encaja el build pack de Dockerfile de Coolify.

No desplegué Payload para escribir este post. Los datos sobre Payload salen de su página oficial de despliegue. Los detalles de Coolify y Docker salen de mis propios despliegues de Next.js en Coolify, contados de forma genérica.

![Diagrama: el repositorio Git pasa por el Dockerfile build pack de Coolify (output: standalone) y corre como el contenedor Next.js + Payload en el proyecto de Coolify, con node server.js en el puerto 3000. app.example.com/admin llega por HTTPS a través del proxy de Coolify. Las variables de runtime PAYLOAD_SECRET y DATABASE_URL van a la app, DATABASE_URL apunta al Postgres interno y los uploads van a un plugin de storage para sobrevivir a los deploys.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Respuesta rápida

Pon `output: 'standalone'` en `next.config`, haz el build con un Dockerfile multi-stage que corra como usuario no root y arranque `node server.js` con `HOSTNAME=0.0.0.0`, y pásale al contenedor `PAYLOAD_SECRET` y `DATABASE_URL` como variables de runtime. Añade un recurso de Postgres en Coolify, activa un healthcheck y configura un plugin de almacenamiento en la nube si el sistema de archivos no es persistente.

## Entorno

| Elemento | Valor |
| --- | --- |
| Payload | Corre dentro de una app Next.js (App Router) |
| Base de datos | PostgreSQL (Payload también soporta bases de datos compatibles con MongoDB) |
| Host | Coolify, build pack de Dockerfile |
| Variables obligatorias | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` según la documentación) |
| Puerto | 3000 dentro del contenedor |
| Verificado con | La documentación de despliegue a producción de Payload |

## Paso 1: configura Next.js en modo standalone

La documentación de Payload dice que pongas `output: 'standalone'` en tu configuración de Next.js y uses un Dockerfile multi-stage. El output standalone genera un servidor pequeño en `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Las plantillas de Payload envuelven la configuración con `withPayload`. Quédate con el wrapper que use tu plantilla y añade dentro la opción de output. No pude verificar la firma exacta del wrapper para tu versión de Payload, así que sigue tu plantilla.

## Paso 2: escribe el Dockerfile

La documentación de Payload describe la estructura: instalar dependencias, hacer el build y, al final, un runner ligero que copia `public`, `.next/standalone` y `.next/static`, corre como usuario `nextjs` sin privilegios, expone el 3000 y arranca con `HOSTNAME="0.0.0.0" node server.js`. Aquí tienes ese patrón con nombres genéricos.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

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
CMD ["node", "server.js"]
```

De mi propio Dockerfile salen dos lecciones que aplican aquí. `HOSTNAME=0.0.0.0` hace que el servidor standalone escuche en todas las interfaces dentro del contenedor, que es lo que necesitan el proxy y el healthcheck de Coolify. Y `curl` está instalado porque el healthcheck de la interfaz de Coolify se ejecuta dentro del contenedor y, cuando lo activas, sustituye al `HEALTHCHECK` del Dockerfile.

Si tu build toca la base de datos, la documentación de Payload cuenta cómo hacer el build sin conexión a ella. Lee esa sección para tu versión. Si puedes compilar sin base de datos, hazlo: así ninguna URL de base de datos queda en una etapa de build.

## Paso 3: crea Postgres en Coolify

Crea un recurso de base de datos PostgreSQL en el mismo proyecto y entorno de Coolify que la app, para que compartan red. Copia su URL de conexión interna a las variables de runtime de la app como `DATABASE_URL`. Las plantillas de Payload le pasan `DATABASE_URL` al adaptador de base de datos. Para ver cómo organizar proyectos y entornos, mira [proyectos y entornos en Coolify](/blogs/coolify-projects-environments-nextjs).

No apuntes `DATABASE_URL` al puerto público de la base de datos si la dirección interna funciona. El tráfico interno no sale a internet.

## Paso 4: crea la aplicación en Coolify

Crea una aplicación nueva desde tu repositorio Git, elige el build pack de Dockerfile, pon el puerto 3000 y asigna tu dominio. Luego añade las variables.

| Variable | Ámbito | Notas |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Un valor largo y complejo, según la documentación de Payload |
| `DATABASE_URL` | Runtime | URL interna de Postgres |
| `PAYLOAD_CONFIG_PATH` | Runtime | Aparece en la documentación de Payload; puede que tu plantilla ya la defina |
| `NEXT_PUBLIC_*` | Build time | Solo los valores que necesita el bundle del navegador |

Deja los secretos solo en runtime, salvo que el build de verdad los necesite. En Coolify, marcar una variable como disponible en build time la convierte en un build argument. Las reglas completas de ámbito las tienes en [cómo mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Paso 5: añade un healthcheck

Añade una ruta como `GET /api/health` que devuelva `200 {"status":"ok"}` y activa el healthcheck de Coolify con la ruta `/api/health` y el puerto 3000. Toda la configuración está en [healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Paso 6: gestiona los uploads

La documentación de Payload avisa de que los sistemas de archivos efímeros pueden borrar los uploads cuando el servidor se reinicia. El sistema de archivos de un contenedor Docker se reemplaza en cada deploy, así que los archivos escritos en disco local se perderán si no montas un volumen persistente. La documentación lista plugins de almacenamiento oficiales para Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing y Vercel Blob Storage.

Elige uno. Si usas almacenamiento compatible con S3, deja la access key solo en variables de runtime, nunca en código de cliente ni dentro de la imagen. Para una configuración con R2 y CDN, mira [Next.js con Cloudflare R2 y un CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). No verifiqué una configuración concreta del plugin de R2 para Payload, así que consulta la documentación del propio plugin.

## Paso 7: despliega y crea el primer usuario

Despliega, mira el log del build y abre `https://app.example.com/admin`. En una base de datos nueva, Payload te pide crear el primer usuario administrador. Hazlo enseguida, antes de que el sitio se conozca.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Uploads en disco local | Se pierden al redesplegar | Monta un volumen o usa un plugin de almacenamiento |
| El build necesita la base de datos | La URL de la base de datos debe existir en build time | Mejor un build que no la necesite; si no, pásala como build arg y asume el riesgo |
| Cambia `PAYLOAD_SECRET` | Los tokens de autenticación existentes dejan de validar | Mantenlo estable; rótalo a propósito |
| Migraciones | Los cambios de esquema hay que aplicarlos antes de que corra el código nuevo | Ejecuta tu comando de migración en el build o en un paso de release |
| Registro público activado | Cualquiera puede crear una cuenta | La documentación dice que pruebes el control de acceso y que lo abras con cuidado |
| El healthcheck falla pero el sitio funciona | La imagen no tiene curl ni wget | Instala curl en la etapa runner |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El deploy queda Unhealthy | Ruta del healthcheck incorrecta o falta curl | Revisa la ruta y añade curl |
| El contenedor arranca pero el proxy devuelve 502 | El servidor escucha solo en localhost dentro del contenedor | Pon `HOSTNAME=0.0.0.0` |
| El admin muestra un error de conexión a la base de datos | `DATABASE_URL` mal o la base de datos no está en la misma red | Usa la URL interna del mismo entorno |
| Las imágenes desaparecen tras el deploy | El sistema de archivos local es efímero | Añade un volumen o un plugin de almacenamiento |
| Los assets estáticos dan 404 | `public` o `.next/static` no se copiaron al runner | Copia ambos junto a `server.js` |
| El build falla por falta de base de datos | El build consulta Payload | Usa el método de build sin base de datos de la documentación |

## Seguridad

- Pon un `PAYLOAD_SECRET` largo y complejo, como exige la documentación de Payload para producción.
- La documentación recomienda usar SSL y activar las cookies seguras en las colecciones con autenticación.
- Prueba cada regla de control de acceso. Por defecto las operaciones exigen un usuario con sesión iniciada; abre eso con cuidado.
- Corre como usuario no root y nunca copies archivos `.env` a la imagen.
- Deja la base de datos en la red interna y haz copias de seguridad; mira [backups de Postgres en Coolify](/blogs/postgres-backups-coolify).

## Si usas un agente de IA para esto

Un agente puede escribir el Dockerfile y la configuración, pero con límites.

- Dile que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat ni dejes que el agente los imprima.
- Que te muestre los comandos destructivos (borrar volúmenes, eliminar bases de datos, cambios de DNS, deploys forzados) y espere tu aprobación.
- Dale los permisos mínimos y despliega primero en un proyecto de staging.

## Preguntas frecuentes

### ¿Puede Payload correr en Coolify?
Sí. Como corre dentro de una app Next.js, y Coolify puede desplegar una app Next.js con un Dockerfile o con Railpack. Yo usé la vía del Dockerfile que ves arriba.

### ¿Qué base de datos usa Payload?
Postgres o bases de datos compatibles con MongoDB, según su documentación. Las plantillas le pasan `DATABASE_URL` al adaptador.

### ¿Qué variables son obligatorias?
La documentación dice que definas `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` y `DATABASE_URL` (si hace falta) en tu plataforma.

### ¿Dónde deben ir los uploads?
No en el sistema de archivos del contenedor. Usa un volumen persistente o un plugin de almacenamiento (S3, Google Cloud Storage, Azure, Uploadthing o Vercel Blob).

### ¿Necesito output standalone?
La guía de Docker de Payload lo usa para tener una imagen runner ligera. Sin él necesitas todo `node_modules` dentro de la imagen.

## Próximos pasos

- [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Backups de Postgres en Coolify](/blogs/postgres-backups-coolify)
