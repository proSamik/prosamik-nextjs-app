---
title: Cómo autoalojar OpenSEO con Docker (alternativa open source a Semrush)
seoTitle: Cómo autoalojar OpenSEO con Docker y DataForSEO
description: Autoaloja OpenSEO con Docker Compose: qué es, la clave de DataForSEO, variables de entorno, primer admin, proxy inverso, copias y actualizaciones.
category: Self-hosting
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: autoalojar openseo
keywords: [autoalojar openseo, openseo docker, alternativa open source a semrush, clave api dataforseo, servidor mcp openseo]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar un tutorial corto de tu instalación de OpenSEO para los compañeros que se apuntarán más adelante.
rankizzBlurb: Rankizz es un espacio de trabajo de SEO y búsqueda con IA, con API REST y servidor MCP; una opción alojada si prefieres no montar tu propio stack de SEO.
---

OpenSEO es una plataforma de SEO open source con licencia MIT que puedes ejecutar tú mismo. Su repositorio habla de investigación de palabras clave, seguimiento de posiciones, backlinks, auditorías de sitio y seguimiento de visibilidad en IA, con un servidor MCP para que los agentes consulten los datos. El software es gratis. Los datos no: vienen de DataForSEO, que se paga aparte.

Esta guía cubre la vía de Docker Compose de la documentación oficial de autoalojamiento del proyecto. No he hecho esta instalación yo mismo, así que todo lo que sigue sale de la documentación oficial del repositorio, y marco las partes que no pude verificar.

![Diagrama: un navegador o cliente MCP inicia sesión a través de un reverse proxy con HTTPS y WebSockets, que reenvía a Nginx en 127.0.0.1:3001 dentro de Docker Compose. Nginx pasa las peticiones a web y crawl-gateway, que esperan a que init termine las migraciones, junto a runtime y el volumen config con los secretos. web pide los datos SEO a la API de DataForSEO con tu clave. La primera cuenta será la de admin.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## Respuesta rápida

Clona el repositorio, apunta `COMPOSE_FILE` a `deploy/standalone/compose.yaml`, copia el archivo de entorno de ejemplo, define `STORAGE_SECRET_KEY` y `DATAFORSEO_API_KEY`, y ejecuta `docker compose pull` y `docker compose up -d`. Espera a ver `OpenSEO initialized and ready.` en los logs de `init` y abre el puerto 3001. La primera cuenta que crees será la del administrador.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Imagen | `ghcr.io/every-app/open-seo-standalone` (ya compilada) |
| Docker | Docker Engine o Docker Desktop con Compose |
| Memoria | Al menos 4 GiB disponibles para Docker, según la documentación |
| Proveedor de datos | Una clave de API de DataForSEO, o un token de treg |
| URL local | `http://localhost:3001` |
| Verificado en | El `README.md` oficial y `docs/SELF_HOSTING_DOCKER.md` |

## Qué es OpenSEO y qué no incluye autoalojarlo

OpenSEO es una alternativa autoalojable a herramientas como Semrush y Ahrefs. El README menciona tres formas de ejecutarlo: EveryApp (lo corre en tu propia cuenta de Cloudflare), Docker y un despliegue directo en Cloudflare. Este post cubre solo Docker.

Autoalojar te da la aplicación y tus propias cuentas. No te da un conjunto de datos de búsquedas. La documentación dice que traes tu clave de DataForSEO y le pagas directamente a DataForSEO, y aclara que DataForSEO no tiene relación con OpenSEO. Si dejas de pagar, los datos se acaban.

## Paso 1: consigue una clave de datos

OpenSEO necesita `DATAFORSEO_API_KEY`. La documentación indica que inicies sesión en DataForSEO y copies la credencial llamada "Base64" desde la página de API Access. Es tu login de DataForSEO y la contraseña de API codificados juntos, así que trátala como una contraseña.

La documentación menciona que las cuentas nuevas reciben un pequeño crédito gratis y que la recarga mínima es de $50. Eso era cierto en la página que leí. Los precios cambian, así que, a noviembre de 2026, revisa la página de precios de DataForSEO antes de hacer planes.

Hay una alternativa: un `TREG_API_TOKEN` de un revendedor externo, que te ahorra el registro en DataForSEO. La documentación dice que no está soportado para el autoalojamiento en Cloudflare, que `DATAFORSEO_API_KEY` tiene prioridad si defines ambos, y que las peticiones fallan cuando se acaba el saldo.

## Paso 2: clona y configura

Ejecuta los comandos de clonado y copia de la Respuesta rápida. Después edita `deploy/standalone/.env`.

| Variable | Estado | Notas |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | Obligatoria | Un valor aleatorio único. La documentación sugiere `openssl rand -hex 32`. |
| `DATAFORSEO_API_KEY` | Obligatoria (o `TREG_API_TOKEN`) | La credencial Base64 del paso 1. |
| `BETTER_AUTH_URL` | Obligatoria | Deja `http://localhost:3001` para uso local. Más adelante, usa tu URL pública con HTTPS. |
| `OPENROUTER_API_KEY` | Opcional | También `OPENROUTER_BASE_URL` y `OPENROUTER_MODEL`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcional | La documentación las lista como opcionales. |
| `AUTH_MODE` | Opcional | `local_noauth` desactiva el inicio de sesión. Mira la sección de Seguridad. |

Genera la clave de almacenamiento sin imprimirla en el log de una terminal compartida:

```bash
openssl rand -hex 32
```

Pega el resultado solo en el archivo `.env`. No lo subas al repositorio.

## Paso 3: arráncalo

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

El servicio `init` ejecuta las migraciones de la base de datos y la configuración del primer arranque. Deberías ver `OpenSEO initialized and ready.` Luego abre `http://localhost:3001`. Si `init` termina con un error, léelo antes de hacer nada más, porque el servicio `web` depende de que termine bien.

## Paso 4: crea primero la cuenta de admin

La documentación dice que el primer visitante crea al administrador y que el registro se cierra en cuanto existe esa cuenta. Añade: créala antes de poner la instalación en internet. Hazlo en localhost, o detrás de una red privada, antes de exponer el puerto.

Tus compañeros se unen mediante enlaces de invitación desde los ajustes del equipo (Team settings). La documentación aclara que no hay envío de correos, así que el enlace se lo mandas tú.

## Paso 5: ponlo en un dominio

El archivo Compose solo publica Nginx, y únicamente en la dirección loopback del host, en el puerto 3001. Para tener HTTPS público, pon un proxy inverso delante de `127.0.0.1:3001`. La documentación pide reenviar los upgrades de WebSocket, que una función necesita.

Define `BETTER_AUTH_URL` con la URL pública final, por ejemplo `https://app.example.com`, y aplícala sin reconstruir:

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

El README dice que la imagen de Docker funciona con plataformas basadas en Compose como Coolify, Portainer y Dokploy. No verifiqué el recorrido de clics dentro de Coolify para este proyecto. Si usas Coolify, elige su opción de Docker Compose, apúntala al repositorio y al archivo `deploy/standalone/compose.yaml`, define las variables como variables de entorno en Coolify y asigna el dominio al servicio web. Consulta la documentación de Coolify para ver los nombres exactos. Si no conoces Coolify, empieza por [cómo alojar una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Paso 6: conecta un agente por MCP

El README dice que clientes MCP como Claude, ChatGPT, Codex y Cursor inician sesión con las mismas cuentas que creaste. No probé ninguna conexión MCP, y la página de documentación que leí no indicaba la ruta del endpoint, así que búscala en el repositorio antes de configurar un cliente. Para ver cómo añadir un servidor MCP remoto a un cliente, mira [la configuración de un servidor MCP en Codex](/blogs/codex-mcp-server-setup).

## Casos límite

| Caso | Qué dice la documentación | Qué hacer |
| --- | --- | --- |
| Sitios privados o de intranet | Los rastreos solo llegan a direcciones públicas en los puertos 80 y 443 | Los sitios privados no están soportados |
| Volver a una imagen anterior | Una imagen antigua no deshace las migraciones | Restaura la copia de seguridad correspondiente |
| `docker compose down -v` | Borra los datos y secretos de la instalación | No lo ejecutes salvo que quieras borrarlo todo |
| Ejecutar detrás de Tailscale o una red privada | `AUTH_MODE=local_noauth` funciona sin inicio de sesión | Solo si la red ya limita el acceso |
| Actualizar desde la imagen antigua de un solo contenedor | Un servicio `migrate` puntual copia los datos de `open_seo_data` | Sigue la sección de migración de la documentación de Docker; no conserva sesiones, claves de API ni conexiones MCP |
| Inicio de sesión con Google | La documentación dice que no se ofrece en esta configuración de Docker | Usa correo y contraseña |

## Copias de seguridad y actualizaciones

El volumen `config` guarda los secretos generados en el primer arranque, y la imagen no lleva ningún secreto incluido. Haz copia de él. La documentación también describe el volumen de almacenamiento como el que guarda el estado de la app. La actualización documentada es: copia de seguridad, pull, parar tres servicios, levantar todo, revisar `init`.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

Haz primero la copia. Las migraciones corren en `init`, y la documentación es explícita: volver atrás no las deshace.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El puerto 3001 no responde | `init` no ha terminado o falló | `docker compose logs -f init` y espera la línea de listo |
| Las peticiones de datos fallan pasado un tiempo | Se agotó el saldo de DataForSEO o de treg | Recarga. Con treg, busca `treg.refused` en el log del servidor |
| El inicio de sesión da vueltas o redirige mal tras añadir un dominio | `BETTER_AUTH_URL` sigue apuntando a localhost | Define la URL pública y recrea `init web crawl-gateway` |
| Otra persona se registró primero | La instalación quedó expuesta antes de crear el admin | Borra con cuidado y repite la configuración, creando el admin en una red privada |
| Te quedaste fuera | Contraseña olvidada | Ejecuta el comando de restablecimiento de admin de la documentación dentro del contenedor `runtime` |
| Falla el rastreo de un sitio interno | El rastreador solo alcanza los puertos públicos 80 y 443 | No está soportado para sitios privados |

El comando de restablecimiento de contraseña de la documentación es `docker compose exec -T runtime node /opt/standalone/admin.mjs ...`, con el subcomando de reset-password y el correo del usuario, que aquí aparece como `<your-email>`. Un restablecimiento cierra la sesión de ese usuario en todas partes.

## Seguridad

- El primer visitante se convierte en admin. Crea la cuenta antes de exponer el puerto.
- Guarda `DATAFORSEO_API_KEY` y `STORAGE_SECRET_KEY` solo en el archivo `.env` o en el gestor de secretos de tu hosting. No los subas nunca al repositorio.
- Considera `AUTH_MODE=local_noauth` peligroso en cualquier host público. La documentación dice que se use solo donde la red ya limite el acceso.
- Tu clave de DataForSEO gasta dinero. Una clave filtrada es un problema de facturación, así que rótala si se filtra.
- Haz copia del volumen `config` y guarda la copia en un lugar privado.
- No publiques el puerto de Docker directamente. Usa un proxy inverso con HTTPS.

## Si usas un agente de IA para esto

Un agente puede leer la documentación del repositorio y ejecutar los comandos, con límites.

- Dile que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- No pegues nunca la clave de DataForSEO ni el secreto de almacenamiento en el chat, y no dejes que el agente imprima el archivo `.env`.
- Haz que te muestre los comandos destructivos (`down -v`, borrado de volúmenes, cambios de DNS, despliegues forzados) y que espere tu aprobación.
- Dale los permisos mínimos, y prueba primero la instalación en una VM desechable.

## Preguntas frecuentes

### ¿Es gratis autoalojar OpenSEO?
El software tiene licencia MIT y es gratis de ejecutar. Los datos de SEO vienen de DataForSEO (o de un token de treg), que pagas directamente.

### ¿Necesito Cloudflare para autoalojar OpenSEO?
No. Docker es una vía documentada y funciona en un VPS normal. Cloudflare y EveryApp son rutas alternativas del README.

### ¿Puedo ejecutar OpenSEO en Coolify?
El README dice que la imagen de Docker funciona con plataformas basadas en Compose como Coolify. No verifiqué los pasos específicos del proyecto en Coolify, así que sigue la documentación de Docker Compose de Coolify y el archivo compose del repositorio.

### ¿Cómo añado compañeros de equipo?
Crea enlaces de invitación desde los ajustes del equipo (Team settings). La documentación dice que no hay envío de correos, así que manda cada enlace tú mismo.

### ¿Cuánta memoria necesita?
La documentación indica al menos 4 GiB de memoria disponibles para Docker.

## Próximos pasos

- Primero, el servidor: [Aloja una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Otro endpoint protegido para agentes: [Despliega un servidor MCP en Next.js con Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Más autoalojamiento: [Autoaloja Plunk con Amazon SES](/blogs/self-host-plunk-amazon-ses).

Si quieres seguir cómo se posiciona una guía como esta o cuántas veces la citan las búsquedas con IA, [Rankizz](rankizz:inline-guide-tracking) es un espacio de trabajo alojado para eso.
