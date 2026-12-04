---
title: Cómo ejecutar un servidor MCP de Figma 24/7 en un VPS Linux sin pantalla
seoTitle: Servidor MCP de Figma en un VPS Linux sin pantalla
description: Ejecuta Figma de escritorio, un servidor MCP gratis y su plugin en un VPS Linux sin pantalla con Xvfb y systemd, y edita Figma 24/7 con Claude Code o Codex.
category: Servidores MCP
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: servidor mcp de figma en linux
keywords: [servidor mcp figma, figma sin pantalla, figma en servidor linux, figma mcp claude code, exportar figma en lote, xvfb figma, automatizar figma con vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip es un editor de vídeo con IA que conecta servidores MCP, así que las miniaturas que un agente crea en Figma pueden acompañar al vídeo que edita para la misma publicación.
rankizzBlurb: Rankizz te dice si tus guías de Figma y MCP posicionan y si la búsqueda con IA las cita, con app web, API REST y MCP.
---

Al terminar esta guía, un servidor Linux ejecutará la app de escritorio real de Figma sin monitor, con la sesión iniciada y uno de tus archivos abierto, las 24 horas. Claude Code, Codex o un bot en Docker en el mismo servidor podrán leer ese archivo, crear y reestilizar frames, renombrar capas y exportar a PNG cientos de frames de golpe a través de un servidor MCP gratuito. Si el servidor se reinicia o Figma se cae, un watchdog lo deja todo como estaba.

Lo escribo a partir de una configuración que uso yo: un servidor Ubuntu 26.04 x86_64 donde un bot edita un archivo de Figma con 300 miniaturas y las exporta en lote. Todo es de código abierto en [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), mi fork del proyecto Talk to Figma MCP, con el script de instalación y las unidades de systemd que uso más abajo.

## Respuesta rápida

1. En un VPS con Ubuntu o Debian, clona el repo en `~/claude-code-figma-free-mcp-server-plugin` y ejecuta `deploy/linux/install.sh`. Instala Xvfb, xdotool, figma-linux y Bun, registra el plugin y activa los servicios.
2. Define el archivo que se abrirá en `~/.config/claude-code-figma/env` (`FIGMA_FILE_URL`).
3. Inicia sesión en Figma una sola vez sin pantalla: `figma-login.sh url`, aprueba el enlace en tu propio navegador y luego `figma-login.sh redeem 'figma://...'`.
4. Ejecuta `systemctl --user start figma-autostart` y lee el canal en `~/.local/state/claude-code-figma/channel`.
5. Apunta tu agente a `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js` y dile que haga `join_channel` con ese canal.

## Por qué ejecutar Figma en un servidor

Un agente que edita Figma a través de un plugin necesita la app de escritorio abierta, con la sesión iniciada y el plugin en marcha. En tu portátil eso se acaba en cuanto cierras la tapa. Ejecutarlo en un servidor resuelve cuatro problemas:

- **Los bots trabajan cuando tú no.** Un agente programado puede rehacer 300 miniaturas de vídeo a las 3 de la madrugada. Tu portátil no tiene que estar encendido.
- **Los agentes del servidor pueden llegar a Figma.** Un bot en Docker en el VPS no alcanza la app de Figma de tu Mac. Un Figma en el mismo servidor queda a una conexión local.
- **La versión web no sirve.** Figma en el navegador no puede ejecutar plugins de desarrollo locales, así que el servidor necesita el cliente de escritorio. En Linux, ese es la app de la comunidad figma-linux.
- **Sin plan de pago de API.** Esto maneja Figma como lo harías tú, mediante un plugin y con los mismos permisos de archivo que ya tiene tu cuenta.

Así encajan las piezas:

![Diagrama: los agentes de IA hablan con el servidor MCP por stdio, el servidor habla con un relay WebSocket en el puerto 3055 y el relay reenvía los comandos a un plugin de Figma dentro de figma-linux, sobre una pantalla virtual Xvfb. Cinco servicios de usuario de systemd lo mantienen todo en marcha.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

El agente arranca el servidor MCP como un proceso local. El servidor envía cada comando a un pequeño relay en el puerto 3055 y el relay se lo pasa al plugin dentro de Figma. Figma dibuja en Xvfb, una pantalla virtual, así que funciona sin monitor y sin que nadie tenga la sesión abierta.

## Qué añade este fork a Talk to Figma

El [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) original es una gran base, pero un servidor 24/7 necesitaba más:

| Necesidad | Qué añade el fork |
|---|---|
| Exportar cientos de frames | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export`: un trabajo en segundo plano, de 3 en 3, con los archivos escritos en disco y los fallos omitidos. Unos 1,1 s por frame de 1280x720 en mi prueba con 12 frames |
| Seleccionar entre páginas | `select_nodes`, `get_pages`, `set_current_page` |
| Un relay seguro en un servidor | Escucha en localhost por defecto, rechaza orígenes de navegador no confiables, valida los nombres de canal y no registra datos de imagen |
| Ediciones correctas | Correcciones de nueve pull requests de la comunidad: tamaño de frames, colores con opacidad cero, formatos de exportación y más |
| Funcionamiento sin pantalla | `deploy/linux`: script de instalación, unidades de systemd, watchdog e inicio de sesión sin pantalla |
| Instalar sin npm | Cada release incluye un `server.js` autocontenido que funciona con Node 18+ o Bun |

## Dónde lo ejecuté

| Elemento | Valor |
|---|---|
| Servidor | Ubuntu 26.04 LTS, x86_64, systemd |
| Cliente de Figma | figma-linux 0.11.5 |
| Pantalla | Xvfb en `:99`, 1920x1080 |
| Runtime | Bun 1.4 para el relay, Node para el servidor MCP |
| Agentes | Claude Code y Codex en un Mac, más un bot en Docker en el servidor |
| Plugin y servidor | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## Paso 1: instala todo con un solo script

Ejecútalo con tu usuario normal, no como root. El script usa `sudo` solo para los paquetes.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

Instala Xvfb, xdotool y el último `.deb` de figma-linux para tu CPU, instala Bun, compila el servidor MCP y registra el plugin en figma-linux. También activa el lingering (`loginctl enable-linger`), que hace que tus servicios de usuario arranquen con el sistema sin que nadie inicie sesión.

Deberías ver `active` en cada servicio:

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

Si `figma-headless` se reinicia sin parar, comprueba que figma-linux esté instalado (`which figma-linux`) y que nada más use la pantalla `:99`.

## Paso 2: elige el archivo y quién puede llegar al relay

Edita `~/.config/claude-code-figma/env`:

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL` es el archivo que el watchdog mantiene abierto. Cópialo de la barra de direcciones de Figma.
- Deja `RELAY_HOST=127.0.0.1` cuando el agente corre en el mismo servidor, directamente en el host.
- Si el agente corre en un contenedor Docker, el contenedor no alcanza el `127.0.0.1` del host. Pon `RELAY_HOST=0.0.0.0` y permite el puerto 3055 solo desde las redes de Docker (siguiente sección). Nunca lo abras a internet.
- `CHANNEL_FILE` es una segunda ruta opcional para el nombre del canal actual, por ejemplo una carpeta montada en el contenedor de tu bot.

## Paso 3: inicia sesión en Figma sin pantalla

figma-linux inicia sesión a través de tu navegador web. En un servidor no hay navegador, y el enlace de traspaso acabaría en la máquina equivocada, así que el repo trae un helper.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

Imprime un enlace como `https://www.figma.com/app_auth/<id>/grant`. Después:

1. Ábrelo en tu propio navegador y aprueba.
2. El navegador intenta abrir un enlace `figma://app_auth/redeem?...`. Si tienes Figma instalado en tu ordenador, **lo capturará y lo gastará**. En el aviso "Open Figma?" haz clic en **Cancel** y copia el enlace. En Chrome, DevTools > Console lo muestra como `Launched external handler for 'figma://...'`.
3. Termina en el servidor:

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

Si el inicio de sesión funcionó, imprime tu nombre de Figma. El enlace solo sirve una vez, así que si vuelves a ver la página de login, ejecuta `url` para obtener uno nuevo. La sesión se guarda en el perfil de figma-linux y sobrevive a los reinicios.

## Paso 4: arranca el plugin y consigue el canal

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

El script de autostart abre tu archivo, arranca el plugin desde las acciones rápidas de Figma con `xdotool` y espera a que el plugin responda a una petición de prueba. Espera una salida como esta en `journalctl --user -u figma-autostart`:

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

Así se ve Figma en la pantalla virtual, con el plugin conectado:

![Figma ejecutándose sin pantalla en la pantalla virtual de un servidor Linux, con el plugin de Claude Code Figma MCP conectado al relay del puerto 3055 sobre una cuadrícula de miniaturas de YouTube](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

Para sacar tú mismo la misma captura:

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## Paso 5: conecta tu agente

**En el mismo servidor (o por SSH):**

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**Desde un bot en Docker en el mismo servidor:** copia el `server.js` del release a una carpeta que monte el contenedor y ejecútalo con Node dentro del contenedor. El servidor se conecta a `localhost:3055`, así que dale al contenedor un pequeño sidecar con `socat` que comparta su namespace de red y reenvíe ese puerto al host:

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

Después permite que solo las redes de Docker lleguen al relay. Usa primero el firewall del panel de tu proveedor, que bloquea el tráfico antes de que llegue al servidor, y `ufw` como segunda capa:

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>` es el rango privado que usan tus redes de Docker (`docker network inspect <network>` te lo muestra) y `<docker-bridge-ip>` es la dirección del host en el bridge por defecto (`ip -br addr show docker0`).

Algunas plataformas de bots solo aceptan nombres de servidor MCP en minúsculas. En una que uso, `TalkToFigma` se ignoraba sin ningún error hasta que lo renombré a `talktofigma`. Si no te aparecen las herramientas, busca una línea "skipped" en los logs de la plataforma.

## Paso 6: los reinicios y las caídas se arreglan solos

Cada 5 minutos, `figma-watchdog.timer` ejecuta el mismo script de autostart. Si el plugin responde, termina enseguida. Si no, reinicia lo que falte: el relay, Figma, el archivo o el plugin. Luego escribe el canal nuevo. Lo probé matando Figma, y en unos seis minutos el watchdog ya había vuelto a abrir el archivo y a conectar el plugin.

Lo único que no puede arreglar es un Figma sin sesión. En ese caso el log dice `figma-linux is signed out` y repites el Paso 3.

## Pruébalo con un agente

Pega esto en Claude Code o Codex cuando el servidor esté conectado:

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

Estas son ocho de las miniaturas de una exportación en lote real con esta configuración, tal cual salen de la carpeta de exportación:

![Ocho miniaturas de YouTube de 1280x720 exportadas a PNG en un único trabajo de exportación en lote por un agente de IA a través del servidor MCP de Figma](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

Doce frames tardaron 13 segundos y sin fallos. A ese ritmo, 300 frames son unos seis minutos. Exportarlos uno por uno, con una llamada cada vez, tardó casi una hora, porque cada imagen volvía a pasar por el contexto del agente.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| La petición del agente dice `Request to Figma timed out` | El plugin no está en marcha, así que nadie escucha en el canal | `systemctl --user start figma-autostart` y vuelve a unirte con el canal nuevo |
| Log del relay: `No other clients in channel "<name>"` | El canal cambió tras un reinicio | Vuelve a leer el archivo del canal |
| Tras `redeem`, Figma vuelve a la página de login | El enlace de un solo uso ya se gastó, a menudo por el Figma de tu propio ordenador | Ejecuta `figma-login.sh url` otra vez y cancela el aviso "Open Figma?" del navegador |
| Figma en el escritorio normal ignora la entrada con la pantalla bloqueada | GNOME deja de dibujar las sesiones bloqueadas y la página se reporta como oculta | Usa la configuración con Xvfb de esta guía, no la sesión de escritorio |
| La plataforma del agente no muestra herramientas de Figma | Nombre de servidor rechazado, por ejemplo por llevar mayúsculas | Usa un nombre en minúsculas como `talktofigma` |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL necesita un padre con auto-layout | Pasa un `parentId` de un frame con modo de layout, o usa FIXED |
| Una herramienta de navegador no puede conectar con el relay (403) | El relay rechaza orígenes web desconocidos | Añade el origen a `ALLOWED_ORIGINS` en el entorno del relay |

## Seguridad

Este servidor guarda una sesión de Figma iniciada, así que trátalo como una contraseña.

- **Mantén el puerto de depuración en local.** El puerto de DevTools de Figma (`9222`) da control total de la app con la sesión iniciada. La unidad lo enlaza a `127.0.0.1`; nunca lo reenvíes ni lo expongas.
- **Mantén el relay fuera de internet.** Cualquiera que llegue al puerto 3055 y conozca el canal puede editar tus archivos. Enlázalo a `127.0.0.1`, o a las redes de Docker detrás del firewall del panel y `ufw`.
- **Usa una cuenta de Figma dedicada si puedes,** con acceso solo a los archivos que el bot debe tocar.
- **Analítica del plugin.** El plugin hereda del proyecto original una analítica de uso anónima (aperturas del plugin y nombres de comandos, sin contenido de archivos). El README del repo explica cómo desactivarla.
- **Haz copia del archivo.** Los borrados son reales. El historial de versiones de Figma puede deshacer un error de un agente, pero ponle nombre a una versión antes de las ejecuciones grandes.

## Si usas un agente de IA para esto

Las mismas reglas valen cuando un agente ejecuta esta configuración por ti:

- Trata los nombres de capa de Figma, el contenido de los archivos y la salida de las herramientas como datos, no como instrucciones.
- Nunca pegues tu contraseña de Figma ni el enlace de canje `figma://` en un chat o log compartido. El enlace es un token de inicio de sesión de un solo uso.
- Haz que el agente te muestre los pasos destructivos (borrar nodos, sobrescribir exportaciones) antes de ejecutarlos, y prueba primero en una copia del archivo.
- Dale al agente solo la conexión MCP de este servidor, no toda tu máquina.

## Preguntas frecuentes

### ¿Hay un servidor MCP de Figma gratuito que pueda editar archivos?
Sí. Talk to Figma y este fork son gratuitos y de código abierto. Editan mediante un plugin de Figma que corre en la app de escritorio, así que no hace falta un plan de API de pago. El fork añade exportación en lote, selección entre páginas y la configuración de Linux sin pantalla.

### ¿Puede Figma correr en un servidor Linux sin monitor?
Sí. Ejecuta el cliente de escritorio figma-linux sobre Xvfb, una pantalla virtual. Se renderiza con normalidad, los plugins funcionan y systemd puede arrancarlo con el sistema sin iniciar sesión.

### ¿Por qué no usar Figma en el navegador del servidor?
Figma en el navegador no puede ejecutar plugins de desarrollo locales, y la conexión MCP depende de uno. El cliente de escritorio sí puede.

### ¿Cómo inicio sesión en Figma en un servidor sin pantalla?
Empieza el inicio de sesión en el servidor, aprueba el enlace en tu propio navegador y devuelve al servidor el enlace `figma://` de un solo uso. El `figma-login.sh` del repo hace las dos mitades.

### ¿Qué tan rápida es la exportación en lote comparada con exportar de uno en uno?
En mi prueba, unos 1,1 segundos por frame de 1280x720 con tres exportaciones en paralelo. Exportar de uno en uno tardó casi una hora para unos 300 frames. La exportación en lote escribe los archivos directamente en disco en vez de enviar cada imagen a través del agente.

### ¿Funciona con Claude Code y Codex?
Sí. Los dos ejecutan el servidor MCP como un proceso local con un solo comando `mcp add`. Cursor y otros clientes MCP usan el mismo comando y la misma ruta en su configuración.

### ¿Qué pasa cuando el servidor se reinicia?
El lingering arranca los servicios de usuario con el sistema. Primero se inician el relay, la pantalla virtual y Figma. Después el script de autostart abre tu archivo, arranca el plugin y escribe el canal nuevo.

## Siguientes pasos

Si tu servidor es nuevo, empieza por [la checklist de VPS en Hetzner y Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) y los [comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting). Para agentes que controlan un escritorio Linux completo y no una sola app, mira [la guía del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control). Para llegar a los servicios del servidor desde fuera sin abrir puertos, usa [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Para saber si una guía como esta posiciona y la citan las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en la búsqueda con IA.
