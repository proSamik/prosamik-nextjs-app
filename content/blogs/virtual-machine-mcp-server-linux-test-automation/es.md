---
title: Cómo configurar un servidor MCP de máquina virtual para automatizar pruebas en Linux
seoTitle: Pruebas en Linux con un servidor MCP de máquina virtual
description: Elige un hipervisor o un Ubuntu dedicado, dale escritorio y diseña pruebas de GUI en Linux con un agente: evidencias, imágenes golden y control de flakiness.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: servidor mcp de máquina virtual
keywords: [servidor mcp para vm, agente para automatizar pruebas en linux, xvfb mcp, escritorio ubuntu sin pantalla, imagen golden para pruebas con vm, máquina ubuntu dedicada mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP, útil para convertir las grabaciones de tus pruebas en clips cortos que adjuntar a las notas de un fallo en CI.
rankizzBlurb: Rankizz investiga palabras clave y sigue posiciones y citas en buscadores con IA desde una web app, una API REST y MCP, así que puedes ver si tus guías de automatización de pruebas se encuentran.
---

En esta guía te cuento cómo preparar una máquina Linux, virtual o física, que un agente de IA pueda probar a través de un servidor MCP de control de escritorio, y cómo diseñar pruebas que den la misma respuesta dos veces. No depende del hipervisor. Para los pasos específicos de UTM, lee [la guía de UTM](/blogs/utm-mcp-server-linux-test-automation). Para instalar el servidor en sí, lee [la guía del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).

Es una guía investigada y contrastada con la documentación oficial el 2026-11-17. Todavía no he probado esta configuración en Linux. Sí probé su equivalente en Windows (un invitado Windows 11 ARM64 en UTM con Shared Network, una dirección `192.168.x.x`, y `windows-mcp` en el puerto 8000), y la arquitectura de abajo es la misma.

![Diagrama: sea cual sea el destino, una VM, un equipo Ubuntu dedicado o una instancia en la nube, primero comprueba si $DISPLAY está definido. Si lo está, usa la sesión X11 que ya existe. Si no, instala XFCE con xrdp, o prueba Xvfb con un gestor de ventanas y dbus-run-session. computer-use-linux corre en esa sesión en 127.0.0.1:5200 con un token, y el agente del Mac llega a él por un túnel SSH.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## Respuesta rápida

1. Elige un destino: una VM en tu Mac o una máquina Ubuntu dedicada.
2. Asegúrate de que tenga una sesión de escritorio X11. En una máquina sin pantalla, añade XFCE con xrdp o un display virtual.
3. Instala un servidor MCP de control de escritorio (`computer-use-linux`) enlazado a loopback y con token.
4. Accede a él desde el Mac con un túnel SSH.
5. Haz una instantánea o imagen del estado limpio, ejecuta la prueba con el agente, recoge capturas y restaura.

## Cómo encajan las piezas

El agente se queda en el Mac. El servidor MCP corre en la máquina Linux, dentro de la sesión gráfica que controla. El agente habla con él por HTTP, normalmente a través de un túnel.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

A este esquema le da igual qué sea el destino. Por eso la misma configuración sirve para VMs, un equipo de sobra y una instancia en la nube.

## Elige el destino

El destino decide cómo reseteas, no tu agente. Comprobé en sus docs lo que ofrece cada opción en instantáneas y red, cuando pude. Los detalles de Parallels, VMware Fusion y VirtualBox de abajo son conocimiento general, no los he probado yo.

| Destino | Reset | Red hacia el Mac | Notas |
|---|---|---|---|
| UTM (gratis) | `utmctl snapshot`, clonar | Shared Network, `192.168.x.x` | Documentado en [la guía de UTM](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels, VMware Fusion | Instantáneas integradas | NAT o solo anfitrión | De pago; revisa el soporte de Ubuntu ARM64 en tu versión |
| VirtualBox | Instantáneas | NAT, solo anfitrión | El soporte para Mac ARM64 es relativamente reciente; compruébalo |
| Máquina Ubuntu dedicada | Imagen de disco o reinstalar | Misma LAN, SSH normal | Hardware real, kernel real, sin instantáneas |
| Instancia Ubuntu en la nube | Imagen o instantánea | IP pública, así que solo con túnel SSH | Nunca abras el puerto MCP |

Además del Mac, tengo una máquina Ubuntu dedicada con kernel de Linux. Va bien para una prueba en hardware real, pero resetearla cuesta más, así que para pruebas destructivas es mejor una VM.

## Paso 1: dale un escritorio a la máquina

Un servidor de control de escritorio necesita una sesión gráfica en marcha. Compruébalo:

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

Si las dos salen vacías, estás en un servidor sin pantalla. Tienes dos opciones.

**Opción A: XFCE más xrdp.** Te da un escritorio real que además puedes ver por RDP. XFCE es un escritorio X11 ligero, y la guía de Microsoft para escritorio remoto en Ubuntu usa este mismo patrón.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

Conéctate una vez desde el Mac con los pasos de [RDP de un Mac a Linux](/blogs/rdp-from-mac-to-linux) y arranca el servidor MCP desde una terminal dentro de esa sesión. Una sesión creada por xrdp es su propio display X, así que el servidor tiene que correr en esa sesión, no por SSH.

**Opción B: un display virtual.** Para CI sin nadie mirando, `Xvfb` o `Xvnc` crean un display sin monitor. Por ejemplo, `Xvfb :99 -screen 0 1280x800x24 &` y luego `export DISPLAY=:99`. Un Xvfb a pelo no tiene gestor de ventanas, ni sesión D-Bus, ni AT-SPI. El árbol de accesibilidad en el que se apoya `computer-use-linux` los necesita, así que arranca también un gestor de ventanas y un bus de sesión (`dbus-run-session`). No he probado esta combinación y no pude verificar que el proyecto la soporte, así que trátala como un experimento.

## Paso 2: instala el servidor y enlázalo con seguridad

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Según el README del proyecto, el endpoint es `/mcp`, las peticiones necesitan `Authorization: Bearer <token>` y un enlace que no sea loopback exige `--allowed-host`. Ejecuta antes `computer-use-linux doctor | jq .readiness` y arregla lo que bloquee.

Si usas un servidor que solo habla stdio, como el Hybrid Computer Use de Microsoft, necesitas un paso de arranque o un puente. `supergateway` documenta `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`. No lo probé con un servidor de escritorio.

## Paso 3: accede desde el Mac

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

Luego regístralo con un nombre que diga lo que es, como `linux-vm`. Lo básico de SSH está en [SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac). El mismo patrón para Windows está en [SSH a una VM Windows desde un Mac](/blogs/ssh-into-windows-vm-from-mac).

## Paso 4: crea una imagen golden

Una imagen golden es una máquina limpia con el sistema operativo, la sesión de escritorio, el servidor MCP y tu app instalados, y nada más. Cada ejecución de pruebas parte de ella.

- Instala la app y sus dependencias, y inicia sesión una vez en la sesión X11.
- Desactiva el bloqueo de pantalla, el salvapantallas y las notificaciones. Una pantalla bloqueada es la razón más habitual por la que un agente pierde el escritorio.
- Fija la resolución, el tema y el idioma. Si cambia el layout, fallan los clics por coordenadas.
- Haz una instantánea o, en una máquina dedicada, guarda una imagen de disco.
- Vuelve a crear la imagen cuando se actualicen la app o el sistema, y apunta la fecha.

## Paso 5: diseña pruebas que un agente pueda ejecutar

Los agentes lo hacen mal con objetivos vagos y bien con pasos cortos y comprobables. Escribe las pruebas así.

- Un comportamiento por prueba. "Crear un proyecto y guardarlo" es una prueba; "probar la app" no.
- Indica la evidencia esperada de cada paso: el título de una ventana, un archivo en disco, el texto de un diálogo.
- Prefiere las acciones sobre el árbol de accesibilidad (`perform_action`, `set_value`) a los clics por píxel cuando la app las expone. El servidor ofrece ambas.
- Llama siempre a `get_app_state` al empezar el turno y usa su `snapshot_id` en las acciones sobre elementos. Los ID caducados se rechazan.
- Añade una línea de pasa o falla por paso y pide al agente que pare en el primer fallo.

## Paso 6: recoge evidencias y controla la flakiness

Pide una captura después de cada paso. El servidor devuelve las capturas en línea por HTTP, porque `screenshot_file_path` se rechaza en modo HTTP, así que tiene que guardarlas el cliente del agente.

Contra la flakiness: restaura la imagen golden antes de cada ejecución, espera a una ventana o a un archivo en vez de usar sleeps, y ejecuta cada prueba tres veces antes de fiarte del resultado. Si una prueba solo pasa a veces, arregla la prueba: añade una espera, un selector más específico o una resolución fija. No le digas al agente que reintente hasta que pase.

Para conservar una ejecución fallida, [Subclip](subclip:inline-failing-run-clip) es un editor de vídeo con IA que puede conectar servidores MCP, así que una grabación de pantalla se puede recortar en un clip para la issue.

## Pruébalo con un agente

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `Cannot open display` | `DISPLAY` sin definir o sesión equivocada | Arranca el servidor desde una terminal dentro de la sesión de escritorio |
| El login de xrdp muestra una pantalla negra | Falla el script de inicio de sesión | Mira [RDP de un Mac a Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` informa de que no hay AT-SPI | Xvfb a pelo o sin bus de sesión | Ejecuta un gestor de ventanas y `dbus-run-session`, o usa XFCE |
| `404 Session not found` | Sesión inactiva más de una hora | Inicializa de nuevo la sesión MCP |
| `403` del servidor | Falta `--allowed-host`, o hay una cabecera `Origin` | Añade el nombre de host o quédate en loopback con túnel |
| El agente pierde el escritorio a mitad de ejecución | Bloqueo de pantalla o salvapantallas | Desactiva ambos en la imagen golden |
| Resultado distinto en cada ejecución | No hay reset entre ejecuciones | Restaura primero la imagen golden |

## Seguridad

El servidor puede hacer clic, escribir, leer la pantalla y, si lo activas, ejecutar comandos de shell. Da por hecho que todo lo que hay en la máquina queda expuesto al agente.

- Ejecuta las pruebas con un usuario desechable en una VM o en una máquina que puedas borrar. Haz antes una instantánea o imagen.
- No dejes en el destino claves SSH, sesiones del navegador, credenciales de la nube ni tokens.
- Deja sin definir `COMPUTER_USE_LINUX_ENABLE_SHELL`.
- Enlaza a `127.0.0.1`, exige el token bearer y entra por un túnel SSH. Nunca expongas el puerto 5200 ni ningún puerto MCP a internet, y menos aún en la dirección pública de una instancia en la nube.
- El README de Hybrid Computer Use de Microsoft dice que las tareas no confiables se ejecuten en un escritorio dedicado o en una VM desechable.

## Preguntas frecuentes

### ¿Necesito una VM para un servidor MCP en Linux?
No. Una máquina Ubuntu dedicada sirve si tiene sesión gráfica. La VM te aporta sobre todo instantáneas para resetear.

### ¿Puedo usar un servidor Ubuntu sin pantalla?
Solo después de añadirle un escritorio. Instala XFCE y xrdp, o un display virtual con gestor de ventanas y bus de sesión, para que haya algo que controlar.

### ¿Qué hipervisor es mejor para esto?
Cualquiera que te dé instantáneas y una red privada hacia el Mac. UTM es gratis y está documentado aquí, pero la configuración de MCP es la misma en Parallels, VMware Fusion o VirtualBox.

### ¿Cómo hago repetibles las pruebas con agentes?
Parte siempre de una imagen golden, fija la resolución y el tema, espera a condiciones en vez de a temporizadores y ejecuta cada prueba varias veces.

### ¿Se puede usar en CI?
En principio sí, con un display virtual y un runner que controles. No lo he probado, y el camino con Xvfb no está verificado.

## Próximos pasos

Haz una sola ejecución manual con la guía de UTM y luego automatiza. Mira [la guía de UTM](/blogs/utm-mcp-server-linux-test-automation), [la guía del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) y los equivalentes para Windows y macOS: [servidor MCP de máquina virtual para Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) y [para macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Si publicas tus propios textos sobre automatización de pruebas, [Rankizz](rankizz:inline-guide-tracking) puede seguir sus posiciones y sus citas en buscadores con IA.
