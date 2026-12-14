---
title: Cómo usar un servidor MCP de UTM para automatizar pruebas de apps Linux
seoTitle: Servidor MCP de UTM para automatizar pruebas en Linux
description: Arranca Ubuntu ARM64 en UTM con Apple Silicon, instala un servidor MCP de control de escritorio y deja que un agente del Mac pruebe tu app Linux con GUI.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: servidor mcp utm
keywords: [utm mcp, máquina virtual ubuntu en utm, utm linux invitado, ubuntu en apple silicon, utmctl snapshot, automatizar pruebas en máquina virtual linux desde mac]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP, así que la grabación de pantalla de una prueba fallida en UTM se recorta en un clip para el reporte del bug.
rankizzBlurb: Rankizz mide si tus guías de UTM y MCP posicionan y si las citan en las búsquedas con IA, con app web, API REST y MCP.
---

Al terminar esta guía podrás arrancar un invitado Ubuntu en UTM en un Mac con Apple Silicon, ejecutar dentro un servidor MCP de control de escritorio y hacer que un agente del Mac abra tu app Linux con GUI, recorra un flujo y te diga si pasa o falla. Aquí todo es específico de UTM. Para la instalación general del servidor y la lista de opciones MCP para Linux, lee antes [la guía del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control). Si usas otro hipervisor, mira [la guía de máquinas virtuales](/blogs/virtual-machine-mcp-server-linux-test-automation).

Esta es una guía investigada, no una batallita. Los comandos salen de la documentación de UTM y del README de `computer-use-linux`, revisados el 2026-11-17. Todavía no he ejecutado esta configuración de Linux. Sí probé la de Windows: un invitado Windows 11 ARM64 en UTM con Shared Network (una dirección `192.168.x.x`), con `windows-mcp` en el puerto 8000. El flujo de Linux de abajo sigue esa misma forma.

![Diagrama: en el Mac, la entrada linux-vm de Claude Code, con un token bearer, pasa por un túnel ssh -N -L en el puerto 5200. En UTM, con el backend QEMU y Shared Network, llega a computer-use-linux, que escucha en 127.0.0.1:5200. Ese servidor controla MyApp en la sesión Ubuntu on Xorg, sobre las herramientas del invitado y Ubuntu 24.04 ARM64. utmctl restaura el snapshot clean-mcp-ready después de cada ejecución.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Respuesta rápida

1. Crea una VM Ubuntu 24.04 ARM64 en UTM con Shared Network.
2. Instala `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` y `x11-utils`.
3. Inicia sesión con "Ubuntu on Xorg".
4. Instala `@agent-sh/computer-use-linux` y arranca `computer-use-linux mcp --listen 127.0.0.1:5200` con un token.
5. Haz un snapshot de la VM con `utmctl`.
6. Abre un túnel desde el Mac con `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` y apunta tu cliente a `http://127.0.0.1:5200/mcp`.

## Qué decidir antes de crear la VM

En Apple Silicon, usa una imagen de Ubuntu ARM64 y virtualízala en vez de emular x86. La emulación funciona en UTM, pero va mucho más lenta, y una prueba de GUI ya es bastante lenta de por sí. Si tu app solo existe para x86, prueba primero la build ARM64.

UTM tiene dos backends. Esto es lo que ganas y pierdes con cada uno, según la documentación de UTM y reportes de la comunidad:

| Backend | Bueno para | Pegas |
|---|---|---|
| QEMU | Opciones de pantalla, herramientas SPICE, USB, el conjunto de funciones más amplio | Algo más de configuración |
| Apple Virtualization | Configuración simple, velocidad casi nativa | UTM lo marca como experimental; los ajustes de dispositivos propios de QEMU no se aplican |

Yo empezaría con QEMU. La página de UTM sobre invitados Linux dice que el agente SPICE activa la resolución dinámica en QEMU, y el portapapeles compartido en ambos backends. Un benchmark que encontré mostraba un rendimiento parecido de arranque y CPU en Ubuntu con los dos, pero de un único laboratorio, así que tómalo solo como una pista.

Las ISO de Ubuntu Desktop ARM64 varían según la versión. Si no encuentras una para tu versión, una ruta habitual es la ISO de Ubuntu Server ARM64 más `sudo apt install xfce4`. No he verificado qué ISO de Desktop ARM64 hay disponible para cada versión.

## Paso 1: Crea la VM de Ubuntu

Crea la VM en UTM, monta la ISO ARM64, dale al menos 4 GB de RAM y 40 GB de disco, y termina el instalador. Usa un usuario desechable, como `testuser`. En Network, deja el modo en Shared Network.

La página de red de UTM explica que Shared Network permite que el anfitrión enrute el tráfico directamente, de modo que los servicios del invitado y del anfitrión se alcanzan entre sí, y lo recomienda para VMs nuevas. No indica ningún rango de IP. En la práctica, el invitado cae en `192.168.x.x`, el mismo rango que obtuvo mi VM de Windows.

## Paso 2: Instala las herramientas del invitado

Dentro del invitado, instala el agente SPICE y el servidor SSH:

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` es lo que UTM documenta para compartir el portapapeles. `qemu-guest-agent` añade sincronización de hora y soporte para scripts, y `utmctl exec` necesita un agente del invitado. Reinicia una vez al terminar. Prueba el portapapeles copiando texto en el Mac y pegándolo en el invitado.

## Paso 3: Elige Ubuntu on Xorg al iniciar sesión

Cierra sesión, haz clic en tu usuario, pulsa el icono del engranaje y elige "Ubuntu on Xorg". Luego comprueba:

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10 y posteriores eliminaron la sesión GNOME Xorg, así que el menú del engranaje no la ofrecerá. Usa Ubuntu 24.04 LTS, o instala XFCE y elige esa sesión.

## Paso 4: Encuentra la IP de la VM

Desde el invitado, o desde el Mac con `utmctl`:

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Deberías ver una dirección tipo `192.168.x.x/24`. La documentación de UTM lista `ip-address` pero no da ejemplo de salida, así que compárala con `ip -br addr`. La dirección puede cambiar tras un reinicio, así que resérvala o vuelve a comprobarla.

## Paso 5: Instala y arranca el servidor MCP

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Arráncalo en una terminal dentro de la sesión de escritorio, con un archivo de token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Según el README, el endpoint es `/mcp` y un cliente sin el bearer token recibe un 401. Yo enlazo a loopback y uso un túnel en vez de enlazar a `0.0.0.0`, porque el puerto es HTTP plano. Si enlazas a la dirección de la VM, el README exige `--allowed-host` para cada nombre de cliente.

## Paso 6: Haz un snapshot antes de probar

La documentación de scripting de UTM recoge estos comandos de `utmctl`:

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Haz el snapshot cuando el servidor ya funcione y antes de que el agente toque nada. Restaura después de cada ejecución. Si tu versión de UTM no tiene `utmctl snapshot`, usa la función Snapshots de la ventana de UTM o clona la VM. El soporte de snapshots cambia entre backends, y eso no lo he verificado, así que prueba una restauración antes de fiarte.

## Paso 7: Conéctate desde el Mac

Abre el túnel desde el Mac. La configuración de SSH está en [conectarse por SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Deberías ver `401`. En mi configuración de Windows, la prueba equivalente fue `400 Bad Request: Missing session ID`. Después añade la entrada del cliente, con el nombre `linux-vm`:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Paso 8: Pilota una prueba de una app Linux con GUI

Instala primero tu app en el invitado. Luego pega este prompt:

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Ejecútalo tres veces, restaurando el snapshot entre una y otra. Si los resultados cambian, la prueba es inestable, no el agente.

Para guardar evidencia, [Subclip](subclip:inline-test-run-clip) puede conectar servidores MCP dentro de su editor con IA, y un editor de vídeo con IA es una buena forma de convertir una ejecución fallida en un clip corto.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | El servicio `ssh` no está instalado o no está en marcha | `sudo apt install openssh-server`, y luego `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | IP equivocada o la VM está suspendida | Vuelve a ejecutar `ip -br addr` en el invitado |
| El portapapeles no se sincroniza | `spice-vdagent` no está instalado o no está en marcha | Instálalo y reinicia |
| La resolución se queda pequeña | La resolución dinámica necesita el agente SPICE en QEMU | Instala `spice-vdagent`; prueba una tarjeta de pantalla con aceleración por GPU |
| No aparece "Ubuntu on Xorg" en el menú del engranaje | Ubuntu 25.10+ eliminó la sesión GNOME Xorg | Usa 24.04 LTS o XFCE |
| `utmctl exec` falla | No hay agente del invitado | Instala `qemu-guest-agent` |
| `401` desde curl | Falta el bearer token | Es lo esperado; el cliente debe enviarlo |
| El escritorio se ve mal | UTM no soporta Vulkan en el escritorio Linux | Usa el driver VirGL, según la documentación de UTM |

## Seguridad

El agente puede hacer clic, escribir y leer cualquier cosa del escritorio del invitado. La VM es el sandbox, así que mantenla así.

- Haz un snapshot primero y restaura después de cada ejecución.
- Usa un usuario desechable. No dejes claves SSH, sesiones del navegador ni tokens en el invitado.
- No actives `COMPUTER_USE_LINUX_ENABLE_SHELL`. Se ejecuta con todos los permisos del usuario del servidor, y el modo HTTP se niega a arrancar con esa opción.
- Mantén el servidor en loopback dentro del invitado y entra por túnel. No reenvíes nunca el puerto a tu router ni a la LAN.
- Las carpetas compartidas y el portapapeles sincronizado difuminan la frontera. Desactiva los directorios compartidos que no necesites.

## Preguntas frecuentes

### ¿UTM tiene un servidor MCP?
UTM no trae uno. Ejecutas un servidor MCP de control de escritorio como `computer-use-linux` dentro del invitado Linux y te conectas desde el Mac. `utmctl` se encarga de arrancar, parar y hacer snapshots desde el anfitrión.

### ¿Uso QEMU o Apple Virtualization para Ubuntu?
Empieza con QEMU por las herramientas SPICE y las opciones de pantalla. Apple Virtualization es más simple y rápido, pero UTM lo marca como experimental y los ajustes propios de QEMU no se aplican.

### ¿Qué IP tendrá la VM de Ubuntu?
Con Shared Network suele ser `192.168.x.x`. Confírmala con `ip -br addr` en el invitado o con `utmctl ip-address`.

### ¿Puedo ejecutar apps Linux x86 en un Mac con Apple Silicon?
UTM puede emular x86, pero es más lento. Es mejor usar un invitado ARM64 y una build ARM64 de tu app.

### ¿Cómo reinicio la VM entre pruebas?
Crea un snapshot o un clon y restáuralo con `utmctl snapshot restore`. Prueba una restauración antes de depender de ella.

## Siguientes pasos

Lee [la guía del servidor MCP para Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) para ver las opciones de servidor, y [la guía de máquinas virtuales](/blogs/virtual-machine-mcp-server-linux-test-automation) para diseñar las pruebas. El mismo flujo para Windows es [servidor MCP de UTM para automatizar pruebas en Windows](/blogs/utm-mcp-server-windows-test-automation), y para macOS, [servidor MCP de UTM para automatizar pruebas en macOS](/blogs/utm-mcp-server-macos-test-automation).

Si quieres saber si una guía como esta posiciona y la citan en las respuestas con IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en búsquedas con IA.
