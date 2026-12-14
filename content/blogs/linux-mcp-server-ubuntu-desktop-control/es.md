---
title: Cómo montar un servidor MCP para Linux y controlar un escritorio Ubuntu
seoTitle: Servidor MCP para Linux: controla un escritorio Ubuntu
description: Instala un servidor MCP de control de escritorio en Ubuntu, compara las opciones reales, elige X11 frente a Wayland y conéctate desde un Mac con un túnel SSH.
category: Servidores MCP
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: servidor mcp para linux
keywords: [linux mcp, servidor mcp ubuntu, servidor mcp para escritorio linux, computer use linux, mcp computer use linux, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP, así que puedes sacar un clip claro de un agente manejando tu escritorio Linux para un reporte de bug o una demo.
rankizzBlurb: Rankizz sigue tus posiciones en buscadores y las citas en búsqueda con IA desde una web, una API REST y MCP, que es justo lo que necesitas para saber si una guía como esta se encuentra.
---

Al terminar esta guía tendrás un servidor MCP funcionando en un escritorio Ubuntu que deja a un agente de IA hacer capturas de pantalla, leer el árbol de accesibilidad, hacer clic, escribir y enfocar ventanas. También sabrás cómo llegar a él de forma segura desde un Mac. Es para quien ya maneja Windows o macOS con un agente y quiere la versión para Linux.

Una aclaración honesta. Esta es una guía de configuración investigada. Los comandos salen de los README y la documentación oficiales, revisados el 2026-11-17. Todavía no he ejecutado esta configuración exacta en Linux. Sí probé la versión de Windows (un invitado Windows 11 ARM64 en UTM, con `windows-mcp` por HTTP en el puerto 8000), y la estructura en Linux es la misma: el agente en el Mac y el servidor MCP dentro de la máquina que quieres controlar. Donde no pude verificar algo en la documentación oficial, lo digo.

![Diagrama: en el Mac, Claude Code tiene una entrada linux-vm para http://127.0.0.1:5200/mcp con un bearer token. Un túnel ssh -N -L 5200 llega a computer-use-linux mcp --listen 127.0.0.1:5200, iniciado en la sesión de escritorio de Ubuntu on Xorg. El servidor lee el árbol de accesibilidad AT-SPI y usa xdotool, wmctrl y xprop para la entrada y las ventanas, y así hace capturas, clics y escribe en apps de escritorio. Una petición sin token recibe 401, lo que demuestra que el túnel funciona. Wayland pide más configuración, así que empieza con X11.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Respuesta corta

El camino documentado más corto es `computer-use-linux` sobre una sesión X11 de Ubuntu, escuchando en localhost y accesible mediante un túnel SSH.

1. Inicia sesión en Ubuntu 24.04 con "Ubuntu on Xorg" (o usa XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Crea un archivo de token y ejecuta `computer-use-linux mcp --listen 127.0.0.1:5200` dentro de la sesión de escritorio.
5. Desde el Mac: `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Añade `http://127.0.0.1:5200/mcp` a tu cliente MCP con un bearer token.

## Qué es un servidor MCP de control de escritorio para Linux

Un servidor MCP de control de escritorio le da al agente las mismas entradas que tiene una persona: pantalla, ratón, teclado y ventanas. No es lo mismo que un servidor MCP de shell o de SSH, que ejecuta comandos pero no puede ver ni hacer clic en una app con interfaz gráfica. Para probar una aplicación gráfica de Linux necesitas el primer tipo. Para instalar paquetes y leer logs, basta con el segundo, y puedes usar los dos.

La mayoría de los servidores para Linux se apoyan en tres capas. AT-SPI da un árbol estructurado de botones y campos. Las herramientas de X11 como `xdotool` y `wmctrl` inyectan entrada y gestionan ventanas. Una vía de captura saca los píxeles.

## Las opciones reales

Comprobé cada una en su página oficial. La columna de transporte importa, porque tu agente está en otra máquina.

| Servidor | Soporte en Linux | Transporte | Notas |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, X11 genérico | stdio por defecto; HTTP con `--listen` | Rust, MIT, en npm y crates.io. X11 funciona, pero no es el objetivo principal |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 mediante AT-SPI2, X11, XTest; también macOS y Windows | solo stdio (documentado) | MIT. El binario de Linux lo compilas tú desde el código en Go. Su README avisa de que uses una VM desechable |
| gui-user (Yaskawa-Global) | X11 mediante AT-SPI2 y xdotool | no lo comprobé | Aparece en Glama; no lo he verificado |
| desktop-mcp | El paquete de PyPI con ese nombre parece ser solo para Windows | n/a | No pude confirmar una versión para Linux, así que lo dejé fuera |

Si viste `desktop-mcp` o `linux-computer-use` en otros recopilatorios, tómalos como no verificados. No encontré páginas oficiales que pudiera confirmar para un escritorio Linux.

## Empieza con X11, no con Wayland

X11 es el primer camino fácil porque `xdotool`, `wmctrl` y XTest pueden hacer clic y escribir sin pedir permiso. En Wayland, por defecto una app no puede inyectar entrada en otras ventanas. `computer-use-linux` lo resuelve con `/dev/uinput`, el portal RemoteDesktop o una extensión de GNOME Shell, lo que implica más configuración y cerrar sesión.

Hay un detalle. Ubuntu 25.10 y posteriores eliminaron la sesión Xorg de GNOME, así que no hay una opción "Ubuntu on Xorg" al iniciar sesión. Ubuntu 22.04 y 24.04 no se ven afectados. Si tienes una versión más nueva, instala Xubuntu o añade XFCE (`sudo apt install xfce4`) y elige esa sesión.

## Paso 1: consigue una sesión de escritorio X11

Necesitas una sesión gráfica iniciada, no solo una shell. En Ubuntu 24.04, cierra sesión, haz clic en tu nombre, pulsa el engranaje y elige "Ubuntu on Xorg". Compruébalo:

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Deberías ver `x11` y algo como `:0`. Si ves `wayland`, estás en la sesión equivocada.

En una máquina sin pantalla todavía no hay sesión. Mira [la guía del servidor MCP para máquinas virtuales](/blogs/virtual-machine-mcp-server-linux-test-automation) para XFCE con xrdp o una pantalla virtual.

## Paso 2: instala el servidor y las utilidades de X11

Instala las utilidades que el README oficial lista para X11 (`xdotool` para la entrada, `wmctrl` y `xprop` para las ventanas). `xprop` viene en `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Deberías ver una lista de subcomandos que incluye `mcp`, `doctor` y `setup`. Los binarios precompilados necesitan glibc 2.28 o superior, que Ubuntu 22.04 y 24.04 cumplen. No he verificado si existe un binario ARM64 precompilado para cada versión. Si npm no encuentra uno, `cargo install computer-use-linux` compila desde el código fuente.

Una respuesta anterior de un chat también sugería `scrot`, `imagemagick` y `zenity`. El README que leí no los marca como obligatorios, así que los dejé fuera de la instalación base.

## Paso 3: ejecuta la comprobación de disponibilidad

Ejecútala dentro de la sesión de escritorio, con el mismo usuario que tiene la sesión iniciada:

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Según la documentación, `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` y `can_query_windows` deben estar en `true` y `blockers` debe estar vacío. El comando `doctor` no hace ninguna captura de pantalla, así que la ruta de captura puede aparecer como `unverified` hasta que el agente haga la primera.

## Paso 4: arranca el servidor para que un Mac llegue a él

`computer-use-linux` usa stdio por defecto. Para un agente remoto, arranca su modo HTTP en loopback con un token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Según el README, el endpoint es `/mcp`, los clientes envían `Authorization: Bearer <token>` y un token ausente o incorrecto devuelve 401. Un bind que no sea loopback, como `0.0.0.0`, también necesita `--allowed-host NAME` para cada hostname de cliente. El modo HTTP se niega a arrancar si `COMPUTER_USE_LINUX_ENABLE_SHELL=1` está definido. El puerto es HTTP sin cifrar, así que déjalo en loopback y entra por un túnel.

Arráncalo desde una terminal dentro de la sesión de escritorio. El servidor necesita el D-Bus y el AT-SPI de la sesión, que un login SSH a secas no tiene.

## Paso 5: llega a él desde el Mac

Hay tres rutas. Las ordeno como las probaría yo.

1. **Túnel SSH al servidor HTTP (solo las partes documentadas).** Deja el bind en `127.0.0.1` y reenvía el puerto. Mira [cómo hacer SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **HTTP directo en una red privada.** Haz el bind a la dirección de la VM con `--allowed-host` y un token. Es lo que hice en mi configuración de Windows, donde el Mac llegaba a `http://<vm-ip>:8000/mcp`.
3. **stdio por SSH o con un puente.** Para servidores solo stdio como Hybrid Computer Use, se puede lanzar algo como `ssh user@host computer-use-linux mcp` o usar un puente como `supergateway` o `mcp-proxy`. `supergateway` documenta `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` con el endpoint en `/mcp`. `mcp-proxy` documenta `mcp-proxy --port=8080 -- <cmd>` y por defecto hace el bind a `127.0.0.1`. No pude verificar que ninguno de los dos funcione con un servidor de control de escritorio. El lanzamiento stdio por SSH tampoco está verificado, y además tiene que pasar `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` y `XDG_RUNTIME_DIR`.

Para la ruta 1, abre el túnel en el Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Después compruébalo. Una petición directa sin token debería rechazarse:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Según el README deberías ver `401`. En Windows, la misma prueba devolvió `400 Bad Request: Missing session ID`. En cualquier caso, un error HTTP rápido significa que el Mac llegó al servidor.

## Paso 6: conecta tu agente del Mac

Con Claude Code, añade el servidor por HTTP con la cabecera del token:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Otros clientes piden los mismos dos valores, una URL y una cabecera bearer. Llamé a la entrada `linux-vm`, igual que mi entrada `windows-vm`.

## Pruébalo con un agente

Pega esto en el agente. Ejecútalo solo sobre un snapshot de una máquina desechable.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

El servidor también expone `list_windows`, `click`, `type_text`, `press_key` y `perform_action`. Ojo: `get_app_state` debe ir primero en cada turno, como dicen las propias instrucciones del servidor.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `401` desde curl | Falta el bearer token | Es lo esperado. Envía `Authorization: Bearer <token>` desde el cliente |
| `403` del servidor | Host no permitido, o hay una cabecera `Origin` | Añade `--allowed-host NAME`; los clientes de navegador no están soportados |
| `404 Session not found` | La sesión inactiva caducó tras una hora | Reinicializa la sesión MCP |
| `doctor` muestra blockers | Falta AT-SPI o D-Bus, o la sesión es incorrecta | Ejecuta `computer-use-linux setup` y arranca desde la sesión de escritorio |
| El servidor no arranca en modo HTTP | `COMPUTER_USE_LINUX_ENABLE_SHELL=1` está definido | Quítalo, o usa stdio |
| `can_query_windows` en false en GNOME Wayland | Falta la extensión de Shell | Ejecuta `computer-use-linux setup-window-targeting`, cierra y abre sesión, o cambia a Xorg |
| Se rechaza el clic en un elemento | `snapshot_id` obsoleto | Llama otra vez a `get_app_state` y usa el nuevo ID |

## Seguridad

Un servidor de control de escritorio puede hacer clic, escribir, leer los archivos visibles en pantalla y, si lo activas, ejecutar comandos de shell. Trata la máquina como desechable.

- Usa un usuario de Ubuntu de usar y tirar y un snapshot o clon al que puedas volver.
- No dejes en ella claves SSH, sesiones de navegador ni tokens de API.
- Deja `run_shell` desactivado. Se ejecuta con todos los permisos del usuario del servidor.
- Haz el bind a `127.0.0.1`, usa el bearer token y entra por un túnel. Nunca expongas el puerto a internet ni al router.
- El README de Hybrid Computer Use de Microsoft dice que las tareas no confiables van en un escritorio dedicado o en una VM desechable.

Para grabar una ejecución y adjuntarla a un reporte de bug, [Subclip](subclip:inline-agent-run-clip) es un editor de vídeo con IA que se conecta a servidores MCP, útil para convertir una grabación de pantalla del agente en un clip corto.

## Preguntas frecuentes

### ¿Existe un servidor MCP para Linux?
Sí. `computer-use-linux` y Hybrid Computer Use de Microsoft controlan un escritorio Linux. También hay servidores MCP de shell y SSH, pero no pueden ver ni hacer clic en una interfaz gráfica.

### ¿Funciona un servidor MCP para Linux en Wayland?
`computer-use-linux` soporta varios escritorios Wayland, pero la entrada pasa por `/dev/uinput`, un portal o una extensión de GNOME Shell. X11 necesita menos configuración, así que empieza por ahí.

### ¿Puede un agente en Mac usar un servidor MCP que solo soporta stdio?
Sí, en principio, lanzándolo por SSH o envolviéndolo con un puente de stdio a HTTP. No verifiqué esa vía con un servidor de control de escritorio. `computer-use-linux` evita el problema con su propio modo HTTP `--listen`.

### ¿Cuál elijo, computer-use-linux o Hybrid Computer Use?
Elige `computer-use-linux` si quieres instalar un paquete y tener modo HTTP remoto. Elige Hybrid Computer Use si quieres un solo servidor MCP para Linux, macOS y Windows y no te importa compilar desde el código fuente para usar stdio en local.

### ¿Necesito una VM?
No. Sirve una máquina Ubuntu dedicada, siempre que tenga sesión gráfica. Una VM solo hace más fáciles los snapshots.

## Siguientes pasos

Si tu máquina Linux es un invitado de UTM, sigue [la guía de UTM](/blogs/utm-mcp-server-linux-test-automation). Para una configuración de pruebas que no dependa del hipervisor, lee [la guía de máquinas virtuales](/blogs/virtual-machine-mcp-server-linux-test-automation). El equivalente para Windows es [servidor MCP de Windows para Mac](/blogs/windows-mcp-server-for-mac-utm-vm), y el de macOS es [servidor MCP de macOS con computer use](/blogs/macos-mcp-server-computer-use).

Si publicas una guía como esta, [Rankizz](rankizz:inline-guide-tracking) puede seguir si posiciona y si la citan en la búsqueda con IA.
