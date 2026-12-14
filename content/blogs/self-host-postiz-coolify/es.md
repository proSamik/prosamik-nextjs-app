---
title: Cómo autoalojar Postiz en Coolify (programador de redes sociales)
seoTitle: Cómo autoalojar Postiz en Coolify (programador social)
description: Autoaloja Postiz con Docker Compose o Coolify: variables de entorno, puertos, Temporal, cerrar el registro, almacenamiento, actualizaciones y checklist.
category: Autoalojamiento
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: autoalojar postiz
keywords: [autoalojar postiz, postiz coolify, postiz docker compose, programador de redes sociales self-hosted, variables de entorno de postiz]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip edita grabaciones de pantalla, y eso viene bien si quieres publicar una demo corta de las publicaciones que programas con Postiz.
rankizzBlurb: Rankizz mide cómo posicionan y cómo se citan tus páginas en la búsqueda con IA, justo lo que complementa las publicaciones sociales que programas para promocionarlas.
---

Postiz es una herramienta de código abierto para programar publicaciones en redes sociales. Puedes montarla en tu propio servidor, así la cola de publicaciones y las cuentas conectadas viven en una infraestructura que controlas tú. Esta guía cubre la instalación documentada con Docker Compose y cómo encaja en Coolify.

No he desplegado Postiz para este artículo. Todo lo que cuento sobre Postiz sale de su documentación oficial, y te aviso donde la documentación se queda corta.

![Diagrama: un navegador llega a Postiz en Coolify, desplegado como servicio one-click o con Docker Compose desde postiz-docker-compose. Postiz tiene un frontend en el puerto 4007 y un backend, conectados por BACKEND_INTERNAL_URL, y usa PostgreSQL, Redis y Temporal, con su UI en el puerto 8080. Las subidas van a un volumen local persistente o a Cloudflare R2, y después de crear tu cuenta pones DISABLE_REGISTRATION=true.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## Respuesta corta

La documentación de Postiz lo instala con el repositorio `postiz-docker-compose`: lo clonas, configuras las variables, ejecutas `docker compose up` y abres el frontend en el puerto 4007 y la interfaz de Temporal en el 8080. Seis variables se validan al arrancar: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL` y `BACKEND_INTERNAL_URL`. Cuando crees tu cuenta, pon `DISABLE_REGISTRATION=true`.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Método de instalación | repositorio `postiz-docker-compose` |
| Tamaño probado según la documentación | VM con Ubuntu 24.04, 2 GB de RAM, 2 vCPU |
| Puerto del frontend | `4007` |
| Puerto de la interfaz de Temporal | `8080` |
| Servicios de apoyo | PostgreSQL, Redis, Temporal (definidos en el archivo compose del repositorio) |
| Verificado en | referencia de instalación y configuración de docs.postiz.com |

La documentación no enumera los servicios del archivo compose. Te manda a leer el archivo del repositorio, y a descargarlo de ahí en lugar de copiar una versión antigua, porque los servicios y las variables cambian entre versiones.

## Paso 1: consigue el proyecto compose

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

Deberías ver `docker-compose.yaml` y un directorio `dynamicconfig` que monta el servicio de Temporal. Mantén ese directorio junto al archivo compose.

Si actualizas de la v2.11.2 a la v2.12.0 o posterior, la documentación avisa de que Temporal cambia y de que antes debes leer la guía de migración.

## Paso 2: configura las variables

La documentación admite tres sitios para la configuración: el archivo `docker-compose.yml`, un archivo `postiz.env` montado en `/config` solo para el contenedor de Postiz, o un archivo `.env` junto al compose, que la documentación no recomienda. Puedes mezclarlos. En un servidor, lo más limpio es un `postiz.env` fuera de git.

| Variable | ¿Obligatoria? | Significado según la documentación |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión de PostgreSQL que usa Prisma |
| `REDIS_URL` | Sí | Conexión a Redis para colas, límites de peticiones y cachés de corta duración |
| `JWT_SECRET` | Sí | Cadena aleatoria larga para firmar los JWT de sesión; si la rotas, se invalidan todas las sesiones |
| `FRONTEND_URL` | Sí | Dirección que usan los navegadores para el frontend; también es la base de la redirección OAuth y se usa en los enlaces de los correos |
| `NEXT_PUBLIC_BACKEND_URL` | Sí | Dirección que usan los navegadores para llegar al backend |
| `BACKEND_INTERNAL_URL` | Sí | Dirección que usa el servidor del frontend para llegar al backend; en un solo host suele ser `http://localhost:3000` |
| `MAIN_URL` | No | Si falta, usa `FRONTEND_URL` |
| `DISABLE_REGISTRATION` | No | Con `true`, permite un registro y después lo desactiva (esto también desactiva el inicio de sesión con OIDC/OAuth) |
| `STORAGE_PROVIDER` | No | `local` (por defecto) o `cloudflare` |

Genera el secreto JWT en local y pégalo solo en el archivo de entorno:

```bash
openssl rand -base64 48
```

## Paso 3: arranca y revisa los logs

```bash
docker compose up
```

Espera a que arranque y lee los logs en busca de errores antes de ponerlo en segundo plano. La documentación indica abrir el frontend (puerto 4007) y la interfaz de Temporal (puerto 8080). Después de cambiar cualquier variable, ejecuta `docker compose down` y luego `docker compose up` para que se recreen los contenedores.

Si todo va bien, `http://localhost:4007` muestra la página de registro. Crea tu cuenta enseguida.

## Paso 4: cierra el registro

La página del servicio Postiz en Coolify advierte de que un despliegue nuevo permite que cualquiera se registre. Crea primero tu cuenta, luego pon `DISABLE_REGISTRATION=true` y recrea los contenedores. Ojo: la referencia de Postiz dice que esto también desactiva el inicio de sesión con OIDC y OAuth, así que decide antes si vas a depender de ellos.

## Paso 5: despliega en Coolify

Coolify lista Postiz como servicio de un clic, pero la página de Coolify que leí no daba pasos de despliegue y remitía a la documentación de Postiz para la configuración. Por eso no puedo darte rutas de clics específicas de Coolify como algo verificado. Tienes dos opciones.

- Usa el servicio de un clic de Coolify para Postiz si tu versión lo incluye, y comprueba cada variable con la tabla de arriba.
- Usa la opción Docker Compose de Coolify con el repositorio `postiz-docker-compose`, define las variables en la interfaz de entorno de Coolify y asigna un dominio al servicio del frontend en el puerto 4007.

Consulta la documentación de Coolify para ver los nombres exactos de los campos en tu versión. Para lo básico de servidor y proyectos, mira [cómo alojar una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify) y [proyectos y entornos en Coolify](/blogs/coolify-projects-environments-nextjs).

Pon `FRONTEND_URL` y `NEXT_PUBLIC_BACKEND_URL` con tus URL públicas definitivas en HTTPS, por ejemplo `https://app.example.com`. Si las dejas en localhost, el navegador no llega al backend y las redirecciones de OAuth fallan.

## Paso 6: subidas y almacenamiento

`STORAGE_PROVIDER` vale `local` por defecto, con `UPLOAD_DIRECTORY` como ruta. Las subidas locales necesitan un volumen persistente; si no, los archivos desaparecen cuando se recrea el contenedor. El otro valor documentado es `cloudflare`, que usa la configuración de Cloudflare R2 (cuenta, claves, nombre del bucket, URL del bucket, región). Para la parte de R2, mira [Next.js con Cloudflare R2 y un CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Cambiaste una variable y no pasó nada | Los contenedores conservan los valores antiguos | `docker compose down` y luego `up` |
| Rotaste `JWT_SECRET` | Se invalidan todas las sesiones | Todo el mundo vuelve a iniciar sesión |
| Registro cerrado y sin login con OAuth | La documentación dice que `DISABLE_REGISTRATION` también desactiva el inicio de sesión con OIDC/OAuth | Planifica antes tu método de acceso |
| Actualizar cruzando la v2.12.0 | Temporal cambia | Lee la guía de migración antes de hacer pull |
| Almacenamiento local sin volumen | Se pierden las subidas al recrear | Monta un volumen persistente o usa R2 |
| Servidor de 2 GB con otras apps | El tamaño probado es 2 GB y 2 vCPU solo para Postiz | Dale su propio servidor o más memoria |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El contenedor se cierra al arrancar | Falta una variable obligatoria; las seis principales se validan al arrancar | Define las seis y recrea |
| El frontend carga pero fallan las llamadas a la API | `NEXT_PUBLIC_BACKEND_URL` apunta a una dirección que el navegador no alcanza | Ponla con la URL pública del backend |
| La redirección de OAuth no coincide al conectar una red | `FRONTEND_URL` no coincide con la URL registrada en el proveedor | Usa la misma URL pública en HTTPS en los dos sitios |
| La interfaz de Temporal no responde | El puerto 8080 no está publicado o lo bloquea el firewall | Revisa los puertos del compose; mantenla privada |
| Todo el mundo se queda sin sesión | Cambió `JWT_SECRET` | Es lo esperado; mantén el valor estable |
| Cualquiera puede registrarse | `DISABLE_REGISTRATION` sin definir | Ponla en `true` y recrea |

## Seguridad

- Crea tu cuenta nada más el primer arranque y después desactiva el registro.
- Guarda `JWT_SECRET` y las URL de la base de datos y de Redis solo en `postiz.env` o en la interfaz de secretos de Coolify. No las subas a git ni las pegues en un chat.
- No expongas la interfaz de Temporal (puerto 8080) a internet. Es una superficie de administración.
- Las cuentas sociales conectadas guardan tokens de OAuth. Haz copias de seguridad de la base de datos y guárdalas en privado; mira [copias de seguridad de Postgres en Coolify](/blogs/postgres-backups-coolify).
- Mantén Redis y Postgres fuera de las interfaces públicas.

## Si usas un agente de IA para esto

Un agente puede leer el archivo compose y aplicar cambios. Ponle límites.

- Dile que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues secretos en el chat ni dejes que el agente imprima `postiz.env`.
- Haz que te muestre los comandos destructivos (borrar volúmenes, `down -v`, cambios de DNS, despliegues forzados) y que espere tu aprobación.
- Dale los mínimos permisos y prueba antes el stack en un servidor de staging.

## Preguntas frecuentes

### ¿Qué necesito para autoalojar Postiz?
Docker con Compose y un servidor. La documentación dice que se probó en una VM con Ubuntu 24.04, 2 GB de RAM y 2 vCPU.

### ¿Qué puertos usa Postiz?
El frontend usa el 4007 y la interfaz de Temporal el 8080, salvo que los cambies en las variables.

### ¿Cómo evito que se registren desconocidos?
Crea primero tu propia cuenta y luego pon `DISABLE_REGISTRATION=true`. Permite un único registro y después cierra el alta.

### ¿Postiz funciona en Coolify?
Coolify lo lista como servicio. No pude verificar los pasos de despliegue en la página de Coolify, así que usa la tabla de variables de Postiz y la documentación de Docker Compose de Coolify.

### ¿Dónde se guardan las imágenes subidas?
`STORAGE_PROVIDER` vale `local` por defecto. Ponlo en `cloudflare` para usar R2.

## Siguientes pasos

- Prepara un servidor: [Aloja una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organiza los recursos: [Proyectos y entornos en Coolify](/blogs/coolify-projects-environments-nextjs).
- Protege los datos: [Copias de seguridad de Postgres en Coolify](/blogs/postgres-backups-coolify).
