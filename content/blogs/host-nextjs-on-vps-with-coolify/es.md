---
title: Cómo alojar una app Next.js en tu propio VPS con Coolify
seoTitle: Cómo alojar una app Next.js en un VPS con Coolify
description: Instala Coolify en un VPS Linux, despliega una app Next.js desde Git con Railpack o Dockerfile, añade un dominio con HTTPS y protege el servidor.
category: Despliegue
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: alojar nextjs en vps
keywords: [alojar nextjs en vps, coolify nextjs, self hosting nextjs, desplegar nextjs en vps, instalar coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes dejar tu primer despliegue en Coolify como un tutorial corto para un compañero o para ti dentro de seis meses.
rankizzBlurb: Rankizz sigue cómo posicionan tus páginas y cuánto te citan las búsquedas con IA, útil cuando tu sitio self-hosted ya está en línea y quieres saber si la gente lo encuentra.
---

Puedes alojar una app Next.js en un VPS Linux barato instalando Coolify, una plataforma de despliegue self-hosted, y apuntándola a tu repositorio de Git. Coolify construye la app como imagen de Docker, la ejecuta en un contenedor y pone delante un proxy inverso con HTTPS. Esta guía cubre todo el camino: servidor, instalación, primer despliegue, dominio y los ajustes de seguridad que importan.

Yo llevo así un sitio pequeño en Next.js 16, construido con Railpack y sin Dockerfile en el repo, y una app más grande construida desde un Dockerfile. Los comandos y las rutas de la interfaz salen de la documentación de Coolify, salvo donde digo que vienen de mi propia configuración.

![Diagrama: al hacer Deploy, Coolify toma el repositorio de Git, lo construye con Railpack o un Dockerfile en una imagen Docker y la ejecuta como el contenedor de Next.js en el puerto 3000. Una petición del navegador a app.example.com sigue el registro A hasta el VPS Linux, pasa el firewall del proveedor y ufw, llega al proxy de Coolify, que gestiona HTTPS en los puertos 80 y 443, y sigue hasta el contenedor.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## Respuesta rápida

Alquila un servidor Linux limpio con al menos 2 núcleos de CPU, 2 GB de RAM y 10 GB libres de disco. Ejecuta el script de instalación de Coolify como root, abre el panel en el puerto 8000 y crea la cuenta de administrador de inmediato. Después crea un proyecto, añade tu repositorio de Git como recurso, elige un build pack, define el puerto y un dominio, y despliega.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Luego abre `http://<server-ip>:8000`.

## Entorno

| Elemento | Valor |
| --- | --- |
| Servidor | VPS Linux limpio, amd64 o arm64 |
| Tamaño mínimo | 2 núcleos de CPU, 2 GB de RAM, 10 GB libres de disco (docs de Coolify) |
| SO | Se recomienda Ubuntu LTS (20.04, 22.04 o 24.04 según la documentación) |
| App | Next.js 16, App Router |
| Build pack | Railpack (beta en la documentación) o Dockerfile |
| Dominio | `app.example.com` (de ejemplo) |

Coolify solo funciona en Linux. Los servidores más pequeños (1 núcleo, 512 MB de RAM) pueden ejecutarlo, pero la documentación no lo recomienda. Ten en cuenta también que compilar y ejecutar en el mismo servidor pequeño puede dejarlo sin respuesta bajo carga, y por eso el siguiente paso habitual es [añadir un segundo servidor](/blogs/add-multiple-servers-coolify).

## Paso 1: prepara el servidor

Empieza con un servidor limpio para que Coolify no choque con software que ya tengas. Si instalaste Docker con snap, quítalo primero: la documentación indica usar el método oficial de Docker Engine (o dejar que lo gestione el script de instalación).

Entra por SSH y actualiza el sistema.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

Si estos comandos te suenan a chino, [comandos básicos de Linux en un VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting) explica cada uno.

Usa dos capas de firewall, no una: el firewall del panel de tu proveedor (Hetzner Cloud Firewall, o el firewall de hPanel en Hostinger) y `ufw` en el servidor. El firewall del panel funciona fuera de tu servidor, así que lo que bloquea, como los intentos de fuerza bruta por SSH y los escaneos de puertos, se detiene antes de que tu servidor tenga que gestionarlo, y el servidor sigue en pie. `ufw` solo actúa cuando los paquetes ya han llegado. Para el tráfico web puedes ir más lejos y poner el servidor detrás de un [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), de modo que los puertos 80 y 443 pueden seguir cerrados. La página de túneles de Coolify avisa de que los túneles se saltan las reglas del firewall para ese tráfico, así que mantén el acceso SSH bajo tu control.

La página de firewall de Coolify lista estos puertos para el servidor que ejecuta Coolify:

| Puerto | Para qué sirve |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP y generación de certificados mediante el proxy |
| `443/tcp` | HTTPS mediante el proxy |
| `8000/tcp` | Acceso directo al panel por IP |
| `6001/tcp` | Actualizaciones en tiempo real del panel por IP |
| `6002/tcp` | Terminal web por IP |

Los puertos 8000, 6001 y 6002 se pueden cerrar cuando el panel ya funcione con un dominio a través del proxy. Mantén una sesión SSH abierta mientras cambias reglas para no dejarte fuera.

## Paso 2: instala Coolify

La instalación automática necesita root. Ejecútala una sola vez.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Cuando termine, abre `http://<server-ip>:8000` en el navegador y crea la cuenta de administrador enseguida. La documentación advierte de que quien llegue primero a la página de registro puede convertirse en administrador de la instancia y obtener acceso root al servidor. También dice que Coolify solo acepta la primera cuenta durante los primeros 10 minutos tras el arranque. Si ves "Setup window closed", ejecuta `docker restart coolify` y recarga la página.

Haz una copia de `/data/coolify/source/.env`. Contiene `APP_KEY`, que necesitas para restaurar una copia de seguridad.

## Paso 3: comprueba el servidor localhost

En una instalación self-hosted, Coolify crea un servidor Localhost automáticamente. Comparte recursos con el panel y no se puede eliminar. Para un sitio personal está bien. Para tráfico de producción, la documentación recomienda añadir un servidor remoto, algo que se explica en la guía de varios servidores.

En el panel, abre Servers y confirma que Localhost es accesible y que el proxy está en marcha.

## Paso 4: crea un proyecto y añade tu app

Un proyecto agrupa entornos y recursos. El flujo de la primera app en la documentación es: haz clic en **New Project**, escribe un nombre, haz clic en **Continue**, abre el proyecto y haz clic en **Create New Resource**. Para una app basada en Git eliges una fuente de Git y luego el repositorio y la rama. La [guía de proyectos y entornos](/blogs/coolify-projects-environments-nextjs) explica cómo organizarlo.

Coolify lista cinco métodos de build para aplicaciones basadas en Git: Nixpacks, Railpack (Beta), Static, Dockerfile y Docker Compose.

| Build pack | Úsalo cuando |
| --- | --- |
| Railpack | Tienes un repo de Next.js normal y ningún Dockerfile. Es lo que usa mi sitio pequeño. |
| Dockerfile | Quieres control: salida standalone, migraciones en el build, un usuario sin root. Mi app más grande usa este. |
| Nixpacks | La página de Next.js de la documentación de Coolify lo lista como opción (pon Build strategy en `nixpacks`). |
| Static | Solo para una exportación estática con Output Directory en `out`. |

Para la vía del Dockerfile, la página de Next.js de Coolify dice que pongas **Ports Exposes** en `3000`, añadas un Dockerfile en la raíz del proyecto (copiado del ejemplo oficial de Next.js) y pongas **Build strategy** en `Dockerfile`.

## Paso 5: define las variables y el puerto

La página de variables de entorno de Coolify dice que **Build time** y **Runtime** son ajustes independientes para cada variable. Una variable nueva está, por defecto, disponible tanto durante el build como en el contenedor. Para todo lo que necesite el navegador (`NEXT_PUBLIC_*`), el valor tiene que existir en tiempo de build, porque Next.js lo inserta en el bundle. Para los secretos que la app solo lee después de arrancar, pon Build time en "Not available during build".

Valores de ejemplo para esta guía:

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

No los subas nunca al repo ni los pegues en un chat. Si usas un Dockerfile con salida standalone, define `HOSTNAME=0.0.0.0` y `PORT=3000` para que el servidor escuche en todas las interfaces dentro del contenedor. Esto sale de mi propio Dockerfile y es lo que necesita el proxy para llegar a la app.

## Paso 6: añade un dominio

Primero apunta el DNS al servidor: crea un registro A para `app.example.com` con el valor `<server-ip>`. La documentación de Coolify dice que reemplaces el dominio generado por el tuyo usando `https://`, y que reinicies la app después de cambiarlo. La URL de prueba generada tiene este aspecto: `http://<uuid>.<server-ip>.sslip.io`.

La lista de comprobación de problemas de la documentación es corta: el proxy muestra **Proxy is running**, tu firewall permite los puertos 80 y 443, y el DNS apunta a tu servidor.

## Paso 7: despliega y verifica

Haz clic en **Deploy** y mira el log del build. Cuando termine, comprueba el sitio desde tu propia máquina.

```bash
curl -I https://app.example.com
```

Deberías ver un HTTP 200 y un certificado válido. Si montaste una ruta de salud, añade a continuación un healthcheck de Coolify, como en [la guía de healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El servidor tiene menos de 2 GB de RAM | Los builds pueden atascarse o el host deja de responder | Usa un plan mayor o un servidor de build aparte |
| Ubuntu que no es LTS | El script automático no es el camino documentado | Usa la instalación manual de la documentación |
| Docker instalado con snap | Choca con la configuración de Docker de Coolify | Quítalo primero |
| `NEXT_PUBLIC_*` definida solo en runtime | El código del navegador recibe un valor vacío | Márcala como disponible en build time |
| Dominio escrito sin `https://` | No se emite certificado | Usa la forma con `https://` |
| Proxy de Cloudflare delante antes de que funcione HTTPS | La emisión del certificado puede fallar | Prueba primero solo con DNS y activa el proxy después |

La última fila es comportamiento general de los proxies, no algo que haya verificado en la documentación de Coolify, así que pruébalo en tu propia configuración.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `Setup window closed` en la página de registro | Pasaron los primeros 10 minutos | `docker restart coolify`, recarga |
| El panel no responde en el puerto 8000 | El firewall lo bloquea, o lo restringiste | Abre el 8000 o entra de otra forma |
| El sitio muestra un bad gateway | La app no escucha en el puerto expuesto | Pon Ports Exposes con el puerto real y `HOSTNAME=0.0.0.0` |
| Sin certificado HTTPS | El DNS no apunta al servidor, o el 80/443 está cerrado | Corrige el registro A y el firewall |
| Build cancelado o muy lento | Falta RAM o disco | Cambia de tamaño o compila en otro sitio |
| El despliegue falla el healthcheck pero el sitio funciona | La imagen no tiene `curl` ni `wget` | Añade uno a la imagen o desactiva la comprobación |

## Seguridad

El panel controla el servidor, así que trátalo como si fuera root.

- Crea la cuenta de administrador justo después de instalar, o créala de antemano con las variables `ROOT_USERNAME`, `ROOT_USER_EMAIL` y `ROOT_USER_PASSWORD` para que el registro nunca quede expuesto.
- Cierra los puertos 8000, 6001 y 6002 cuando el panel funcione con un dominio. Antes asegúrate de tener otra forma de entrar.
- Da prioridad al firewall de tu proveedor. La documentación de Coolify dice que los puertos publicados por Docker pueden saltarse las reglas de un UFW simple.
- Usa claves SSH y guarda los secretos en la interfaz de variables de Coolify, no en el repo ni en las capas de la imagen.
- Ejecuta la app con un usuario sin root y quita los archivos `.env*` de la imagen si construyes tu propio Dockerfile.

## Si usas un agente de IA para esto

Un agente puede ayudarte a escribir el Dockerfile o a explicar los logs del build, pero ponle límites antes.

- Dile que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- No pegues nunca secretos en el chat ni dejes que el agente los imprima.
- Haz que te muestre los comandos destructivos (borrar volúmenes, cambios de DNS, despliegues forzados, cambios de firewall) y que espere tu aprobación.
- Dale los mínimos permisos: un token de API acotado y un proyecto de staging primero.

## Preguntas frecuentes

### ¿Cuáles son los requisitos mínimos para ejecutar Coolify?
La documentación de Coolify indica 2 núcleos de CPU, 2 GB de RAM y 10 GB libres de disco, en amd64 o arm64. Los servidores más pequeños pueden ejecutarlo, pero no se recomienda.

### ¿Qué build pack debo usar para Next.js en Coolify?
Railpack no necesita Dockerfile y es el arranque más sencillo. Usa un Dockerfile cuando necesites salida standalone, migraciones durante el build o un usuario sin root.

### ¿Necesito un dominio para desplegar?
No. Coolify genera una URL de prueba en sslip.io. Añade tu propio dominio con `https://` y un registro A cuando estés listo.

### ¿Puedo ejecutar la base de datos en el mismo servidor?
Sí, como un recurso aparte de Coolify. La mía es Postgres, separada del contenedor de la app. Vigila la memoria en servidores pequeños.

### ¿Es seguro dejar abierto el puerto 8000?
Ciérralo cuando el panel funcione con un dominio, como sugiere la página de firewall de Coolify.

## Siguientes pasos

- Migrar una app existente: [Mueve una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Añadir una barrera de despliegue segura: [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Ganar capacidad: [Añade varios servidores a Coolify](/blogs/add-multiple-servers-coolify).
- Conceptos básicos del servidor: [Comandos básicos de Linux en un VPS para self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

Si documentas tus runbooks con clips de pantalla, [Subclip](subclip:inline-first-deploy-clip) puede grabar el primer despliegue y su editor con IA limpia la toma.
