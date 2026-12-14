---
title: Cómo autoalojar Plunk con Amazon SES
seoTitle: Cómo autoalojar Plunk con Amazon SES (guía Docker)
description: Autoaloja la plataforma de email Plunk con Docker Compose y Amazon SES: dominios, variables de entorno, IAM, webhooks SNS, sandbox y comprobación de DNS.
category: Self-hosting
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: self host plunk
keywords: [autoalojar plunk, plunk amazon ses, plunk docker compose, plataforma de email open source, salir del sandbox de ses]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar una sola vez los pasos de DNS y de la consola de SES y pasarle un tutorial limpio a un compañero.
rankizzBlurb: Rankizz sigue cómo posicionan tus páginas y si las citan los buscadores con IA, algo útil para una guía de self-hosting como esta.
---

Plunk es una plataforma de email open source para correo transaccional, contactos, segmentos, campañas y automatizaciones. Si la autoalojas, tú ejecutas la app y su base de datos, y Amazon SES hace el envío de verdad. Esta guía recorre la configuración documentada: Docker Compose, las variables de entorno, la parte de SES, el DNS y el sandbox.

Uso las herramientas de Plunk y tengo un servidor con Coolify, pero no voy a decir que tenga un Plunk autoalojado en producción. Todo lo que sigue sale de la documentación oficial de self-hosting de Plunk y de la documentación de AWS SES, consultadas en noviembre de 2026. Plunk está en desarrollo activo, así que vuelve a comprobar nombres de archivos y valores por defecto con la documentación actual.

![Diagrama: los subdominios app, api, docs y www apuntan a un reverse proxy que termina TLS y pasa el puerto 80 al servicio plunk dentro de Docker Compose, junto a Postgres 16, Redis 7, Minio y ntfy, todos internos. Plunk envía el correo con Amazon SES usando las claves IAM, SES manda los eventos por los configuration sets a un topic de SNS y SNS llama a /webhooks/sns. Tu DNS guarda los registros DKIM que muestra Plunk para que SES verifique el dominio.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## Respuesta rápida

Descarga `docker-compose.yml` de la rama `next` del repositorio de Plunk, define las variables de entorno de la documentación, ejecuta `docker compose up -d` y dale un subdominio a cada servicio (dashboard, API, docs, landing). Crea un usuario IAM para SES, un topic de SNS con una suscripción HTTPS a `/webhooks/sns` y dos configuration sets. Añade tu dominio de envío en el dashboard de Plunk y publica los registros DNS que te muestra. Pide acceso a producción en SES para salir del sandbox.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Host | Un VPS con Docker y Docker Compose (Coolify sirve, más abajo) |
| Plunk | Autoalojado, Docker Compose de la rama `next` |
| Envío | Amazon SES, una región |
| Dominios | `app.example.com`, `api.example.com`, más subdominios para docs y landing |
| Secretos | Como variables en el host, nunca en Git |

## Qué ejecutas

La documentación de Docker de Plunk describe estos servicios: `plunk` (API, app web, landing, wiki y SMTP, además de nginx), `postgres` (PostgreSQL 16), `redis` (cola con Redis 7), `minio` (almacenamiento compatible con S3) y `ntfy` (notificaciones).

Puertos según la documentación: 80 para nginx (HTTP), 465 para SMTP con TLS implícito, 587 para SMTP con STARTTLS, 8080 para la API (nginx le hace de proxy y normalmente no se expone), y 9000 y 9001 para la API de Minio y su consola web. Postgres, Redis y Minio se quedan dentro de la red de Docker por defecto. Detrás de un reverse proxy, expón el puerto 80, y el 465 y el 587 solo si usas SMTP.

Requisitos según la documentación: Docker y Docker Compose, una cuenta de AWS SES y un dominio que controles, con un subdominio por servicio.

## Paso 1: planifica los dominios

Cada servicio tiene su propio subdominio. La documentación lista estos:

| Subdominio | Servicio |
| --- | --- |
| `app.example.com` | Dashboard |
| `api.example.com` | API |
| `docs.example.com` | Documentación |
| `www.example.com` | Landing page |
| `smtp.example.com` | Relay SMTP (opcional) |

Apunta los registros DNS de estos subdominios a tu servidor y termina el TLS en tu reverse proxy. Si no necesitas la landing ni la wiki, igualmente tienes que darles un valor, porque las variables de dominio son obligatorias.

## Paso 2: define las variables de entorno

La documentación de Plunk lista las variables obligatorias. Estas son las que defines tú:

| Variable | Para qué sirve |
| --- | --- |
| `JWT_SECRET` | Firma los tokens JWT. La documentación sugiere `openssl rand -base64 32`. |
| `DB_PASSWORD` | Contraseña de PostgreSQL en la configuración con Compose. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | Los subdominios de arriba. |
| `USE_HTTPS` | Ponla en `true` detrás de un proxy que termina TLS. Por defecto `false`. |
| `AWS_SES_REGION` | Región donde tienes configurado SES. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | Claves del usuario IAM con permisos de envío en SES. |

`DATABASE_URL`, `DIRECT_DATABASE_URL` y `REDIS_URL` también aparecen como obligatorias, pero `DATABASE_URL` y `DIRECT_DATABASE_URL` se configuran solas en Docker. La documentación dice que `DATABASE_URL` suele usarse a través de PgBouncer en ejecución, y que `DIRECT_DATABASE_URL` es para las migraciones de Prisma y "must bypass any connection pooler". Mira [PgBouncer con Postgres autoalojado](/blogs/pgbouncer-self-hosted-postgres-nextjs) para entender por qué las migraciones necesitan una conexión directa.

Las opcionales: `NODE_ENV=production`, `PORT` (puerto de la API, 8080 por defecto), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING` y `MAIL_FROM_SUBDOMAIN` (`plunk` por defecto).

Genera el secreto y guarda los valores en el almacén de secretos de tu host o en un `.env` que no subas a Git:

```bash
openssl rand -base64 32
```

Pon `NODE_ENV=production` y `USE_HTTPS=true` en cuanto tengas TLS delante.

## Paso 3: arranca el stack

Descarga el archivo Compose de la rama `next` del repositorio `useplunk/plunk`, deja tus variables al lado y arranca:

```bash
docker compose up -d
docker compose ps
```

Todos los servicios deberían aparecer como running. La API sirve `/health`, que devuelve `200` cuando el proceso está arriba, así que úsalo como sonda:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

Resultado esperado: `200`. La documentación también dice que puedes ejecutar un solo servicio poniendo `SERVICE` en `api`, `worker`, `web` o `all` (el valor por defecto).

### Ejecutarlo en Coolify

La documentación de Plunk menciona Traefik para Dokploy y Coolify en la sección de TLS para SMTP: monta el `acme.json` de Traefik en solo lectura en `/certs/acme.json` y define `SMTP_DOMAIN`, y Plunk extrae el certificado que corresponde. Sin certificados montados, SMTP funciona sin TLS. La documentación no da un paso a paso para desplegar en Coolify, así que no puedo confirmar los clics exactos. Si despliegas el Compose en Coolify, asigna los dominios al servicio `plunk` en el puerto 80 y deja Postgres, Redis y Minio como internos.

## Paso 4: configura SES

Según la documentación de configuración de email de Plunk, la parte de AWS tiene estas piezas.

**Usuario IAM.** Crea un usuario (la documentación lo llama `plunk-ses`) con una política personalizada que permita las acciones de SES que indica la documentación, entre ellas `ses:SendRawEmail` y `ses:VerifyDomainDkim`. Copia la política exacta de la página de la documentación en vez de escribir una de memoria. Genera las claves de acceso y ponlas en las dos variables `AWS_SES_*`.

**Topic de SNS.** Crea un topic Standard (la documentación lo llama `plunk-ses-events`) y añade una suscripción HTTPS a `https://api.example.com/webhooks/sns`. Plunk confirma la suscripción automáticamente; si no, la documentación dice que mires los logs para encontrar la URL de confirmación. Tu API tiene que ser accesible públicamente para esto.

**Configuration sets.** Crea dos. Uno envía al topic de SNS los eventos de Sends, Deliveries, Opens, Clicks, Bounces y Complaints. El otro envía los mismos eventos sin Opens ni Clicks, para que los proyectos puedan desactivar el tracking. La documentación los llama `plunk-tracking` y `plunk-no-tracking`, mientras que la página de variables de entorno lista como valores por defecto `plunk-configuration-set` y `plunk-no-tracking-configuration-set`. Los nombres no coinciden, así que crea los sets con los nombres que vayas a poner en `SES_CONFIGURATION_SET` y `SES_CONFIGURATION_SET_NO_TRACKING`, y define las dos variables de forma explícita.

Después reinicia el stack para que se carguen las variables.

## Paso 5: añade tu dominio y el DNS

En el dashboard de Plunk, añade el dominio desde el que envías. La documentación dice que Plunk se encarga de la configuración de DKIM y te muestra los registros DNS que debes añadir. Publícalos en tu proveedor de DNS y espera a que el dashboard muestre el dominio como verificado.

Opcionalmente, configura un dominio MAIL FROM personalizado para mejorar el alineamiento DMARC. La documentación sugiere un subdominio como `mail.example.com`, más los registros MX y TXT que muestra SES. El correo entrante también es opcional: necesita un receipt rule set de SES que publique en SNS y un registro MX, y Plunk no los crea por ti.

Comprueba los registros desde la terminal:

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

Usa los nombres de registro exactos del dashboard. El DNS puede tardar en propagarse.

## Paso 6: sal del sandbox de SES

Las cuentas nuevas de SES empiezan en el sandbox, por región. En el sandbox solo puedes enviar a direcciones y dominios verificados (o al simulador de buzón), con un máximo de 200 mensajes cada 24 horas y 1 mensaje por segundo. Mientras sigas ahí, tus campañas no llegarán a destinatarios normales. Pide acceso a producción desde la consola de SES: abre **Account dashboard**, elige **View Get set up page** y luego **Request production access**. Elige **Marketing** o **Transactional**, escribe tu **Website URL**, añade contactos y confirma que solo envías a gente que pidió recibir email y que gestionas los rebotes y las quejas. AWS dice que responde en un plazo de 96 horas y que puede pedirte más información.

Verificar tu dominio antes se describe como una buena práctica que ayuda a que te aprueben. Aun así, tienes que verificar cada identidad que uses como From o Return-Path.

## Paso 7: envía una prueba

Envía un email transaccional desde el dashboard o la API a una dirección que controles. Comprueba que llega, que pasa DKIM y que los eventos de entrega aparecen en Plunk a través del webhook de SNS. Si los eventos no aparecen, lo primero que hay que revisar es la suscripción de SNS.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Cuenta de SES en sandbox | Solo destinatarios verificados, 200 al día, 1 por segundo | Pide acceso a producción. |
| El sandbox es por región | La producción en una región no se aplica a otra | Usa la región de `AWS_SES_REGION`. |
| Detrás de un proxy | Las URLs pueden usar el protocolo equivocado | Pon `USE_HTTPS=true`. |
| Los nombres de los configuration sets no coinciden con la documentación | Fallan los eventos o el tracking | Define las dos variables `SES_CONFIGURATION_SET*` de forma explícita. |
| SMTP sin certificados | Funciona sin TLS | Monta un certificado para `SMTP_DOMAIN`. |
| Certificados en directorios de certbot | El contenedor corre como UID 1001 y no puede leer directorios solo de root | Cópialos con un deploy hook. |
| Migraciones detrás de un pooler | Las migraciones fallan | Usa `DIRECT_DATABASE_URL`. |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Email rechazado, destinatario no verificado | Sandbox de SES | Verifica al destinatario o sal del sandbox. |
| La suscripción de SNS se queda pendiente | La API no es pública, o `/webhooks/sns` está bloqueado | Haz la API accesible y busca la URL de confirmación en los logs. |
| No hay datos de aperturas ni clics | Configuration set equivocado, o tracking desactivado | Revisa `SES_CONFIGURATION_SET` y el event destination del set. |
| El dominio nunca se verifica | Faltan registros DNS o no se han propagado | Vuelve a publicar los registros exactos y espera. |
| Los enlaces del dashboard usan `http://` | `USE_HTTPS` está en `false` detrás de un proxy con TLS | Pon `USE_HTTPS=true` y reinicia. |
| Falla el health check | El contenedor de la API no está arriba | Mira `docker compose logs` del servicio `plunk`. |

## Seguridad

- Genera un `JWT_SECRET` y una contraseña de base de datos nuevos. No los subas nunca a Git.
- Limita el usuario IAM a las acciones de SES que indica la documentación. No uses una clave root ni de administrador.
- Mantén Postgres, Redis y Minio como internos. No publiques sus puertos.
- Expón la consola de Minio (9001) solo si la necesitas, y con autenticación delante.
- Haz copias de seguridad de la base de datos: [Backups de Postgres en Coolify](/blogs/postgres-backups-coolify) explica el patrón.
- Enviar email implica riesgo de abuso. Respeta las bajas, vigila los rebotes y las quejas, y protege el login del dashboard.

## Si usas un agente de IA para esto

Un agente puede leer la documentación y redactar el entorno del Compose, siguiendo estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca las claves de AWS ni el secreto JWT en el chat, y no dejes que el agente los imprima. Usa `<YOUR_ACCESS_KEY_ID>` en todo lo que compartas.
- Haz que te muestre los comandos destructivos, como borrar volúmenes, cambiar el DNS o forzar despliegues, y que espere tu aprobación.
- Dale los mínimos permisos: primero un usuario IAM limitado y un dominio de staging. No dejes nunca que envíe una campaña a una lista real por su cuenta.

## Preguntas frecuentes

### ¿Plunk necesita Amazon SES?
Su documentación de self-hosting lista una cuenta de AWS SES como requisito, y las variables de SES como ajustes obligatorios.

### ¿Qué servicios ejecuta el archivo Compose de Plunk?
`plunk` (API, web, landing, wiki, SMTP y nginx), PostgreSQL 16, Redis 7, Minio y ntfy, según la documentación de Docker.

### ¿Por qué solo puedo enviar a algunas direcciones?
Lo más probable es que tu cuenta de SES esté en el sandbox, que solo permite destinatarios verificados, 200 mensajes al día y 1 por segundo. Pide acceso a producción.

### ¿Qué puerto necesita Plunk público?
El puerto 80 detrás de tu proxy, y el 465 y el 587 si usas el relay SMTP. Mantén Postgres, Redis y Minio privados.

### ¿Plunk necesita una URL directa a la base de datos?
Sí, para las migraciones. `DIRECT_DATABASE_URL` tiene que saltarse cualquier connection pooler.

## Siguientes pasos

- Cambia de plataforma tu app: [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Programa tareas que disparen emails: [Cron jobs de Coolify para Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Protege la base de datos: [Backups de Postgres en Coolify](/blogs/postgres-backups-coolify).

Si publicas una guía de self-hosting, [Rankizz](rankizz:inline-guide-tracking) puede seguir cómo posiciona y si los buscadores con IA la citan.
