---
title: Cómo usar RDP desde un Mac para controlar Linux
seoTitle: RDP desde Mac a Linux: controla un escritorio Ubuntu
description: Configura xrdp con XFCE en Ubuntu, conéctate desde macOS con Windows App, arregla la pantalla negra y descubre cuándo conviene GNOME Remote Desktop o VNC.
category: Acceso remoto
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: escritorio remoto mac a linux
keywords: [rdp de mac a linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp pantalla negra, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP, así que puedes convertir la grabación de una sesión remota de Linux en una demo corta o en un clip para reportar un bug.
rankizzBlurb: Rankizz sigue tus posiciones en buscadores y las citas en búsquedas con IA mediante una app web, una API REST y MCP, y así ves si una guía de acceso remoto llega a encontrarse.
---

En esta guía te cuento cómo ver y usar un escritorio Ubuntu desde tu Mac por RDP: instalas `xrdp` y XFCE en Ubuntu, te conectas con Windows App de Microsoft y arreglas la pantalla negra de siempre. Además, es la forma más fácil de darle un escritorio a una máquina Ubuntu sin pantalla para que un agente lo controle a través de un servidor MCP.

Los comandos salen de la documentación de Ubuntu y xrdp y de guías de la comunidad, revisadas el 2026-11-17. No he probado esta configuración exacta en Linux yo mismo. Lo que no pude verificar lo he marcado.

![Diagrama: Windows App en el Mac añade el PC por su <vm-ip> y se conecta por RDP en TCP 3389 al servicio xrdp de Ubuntu. xrdp lee ~/.xsession con xfce4-session y abre una sesión X11 nueva con XFCE en cada login, donde puede correr un servidor MCP de control del escritorio. Notas: entre redes, usa un túnel con ssh -N -L 3390:127.0.0.1:3389, y si ves una pantalla negra, usa XFCE en lugar de GNOME y cierra la sesión local.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## Respuesta rápida

1. En Ubuntu: `sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. Abre el puerto 3389 solo si `ufw` está activo: `sudo ufw allow 3389/tcp`
5. En el Mac, abre Windows App, elige Add PC, escribe la IP de Ubuntu e inicia sesión con el usuario y la contraseña de Ubuntu.
6. Comprueba que ese usuario no tenga también la sesión abierta en la pantalla física o en la consola.

## Qué necesitas

Necesitas una máquina Ubuntu con un usuario que tenga contraseña, su dirección IP (`ip -br addr`) y un Mac en la misma red. Un invitado de UTM en Shared Network suele estar en `192.168.x.x`. Si tienes acceso por SSH ([SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac)), todo es más fácil, porque puedes pegar los comandos desde la terminal de tu Mac.

RDP va bien cuando quieres una ventana que se sienta nativa, con portapapeles y resolución dinámica. Si lo que necesitas es ver la sesión local que ya está abierta, lee la sección de VNC más abajo.

## Paso 1: instala xrdp y un escritorio ligero

xrdp es un servidor RDP de código abierto para Linux. Arranca una sesión X11 nueva en cada inicio de sesión, y por eso un escritorio ligero como XFCE es la opción fiable. XFCE con xrdp es también el patrón que sigue la guía de escritorio remoto para Ubuntu de Microsoft.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

Si el instalador te pregunta, elige `lightdm` o `gdm3`. Da igual para xrdp, que no usa el gestor de inicio de sesión en las sesiones remotas.

## Paso 2: dile a xrdp que arranque XFCE

```bash
echo "xfce4-session" > ~/.xsession
```

Ejecútalo con el usuario que se va a conectar en remoto, no como root. El `startwm.sh` por defecto de xrdp busca primero `~/.xsession`. Si prefieres GNOME, usa una sesión basada en Xorg. GNOME sobre xrdp es la fuente más común de pantallas negras y diálogos extra, así que yo solo lo probaría cuando XFCE ya funcione.

## Paso 3: arregla el permiso del certificado y arranca el servicio

xrdp lee una clave TLS que está en `/etc/ssl/private`. Añadir el usuario `xrdp` al grupo `ssl-cert` es la solución estándar, como en casi todas las guías de xrdp para Ubuntu.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

Deberías ver `active (running)`. El servidor escucha en el puerto TCP 3389.

## Paso 4: abre el firewall si está activo

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

Si `ufw` dice `inactive`, sáltate el segundo comando. Si puedes, limita la regla a la dirección de tu Mac con `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`. En la Shared Network de UTM el Mac es el lado anfitrión de la red virtual, pero no he comprobado su dirección. Busca la real (por ejemplo con `ipconfig getifaddr` en el Mac) antes de usarla.

## Paso 5: conéctate con Windows App desde el Mac

Windows App de Microsoft es la app de macOS que reemplazó a Microsoft Remote Desktop. En la página de resumen de Microsoft, Windows App para macOS aparece como capaz de conectarse a un PC remoto, y dice que puedes usarla con PCs remotos sin iniciar sesión. Microsoft la documenta para dispositivos Windows. Conectarse a xrdp en Linux es un uso estándar de RDP que Microsoft no documenta, así que considéralo confirmado por la comunidad y no soportado oficialmente.

1. Instala Windows App desde la Mac App Store.
2. Haz clic en `+` y luego en Add PC.
3. Escribe la IP de Ubuntu en PC name (la `<vm-ip>` que encontraste con `ip -br addr`).
4. Guarda y haz doble clic en la entrada.
5. Acepta la advertencia del certificado la primera vez que te conectes.
6. En la pantalla de inicio de sesión de xrdp, elige `Xorg` y escribe el usuario y la contraseña de Ubuntu.

Deberías ver el escritorio XFCE. El primer inicio de sesión puede tardar unos segundos.

## Paso 6: arregla el portapapeles y la resolución

El portapapeles y la resolución dinámica los gestionan los canales de RDP. En Windows App, revisa los ajustes del dispositivo: la redirección del portapapeles y alguna opción de resolución, como la dinámica. El resumen de Microsoft incluye las resoluciones de pantalla personalizadas y la resolución dinámica entre las funciones de Windows App. Si el portapapeles deja de funcionar, cierra sesión y vuelve a entrar, porque el ayudante del portapapeles corre por sesión.

## Usa GNOME Remote Desktop en su lugar (Ubuntu 24.04 y posteriores)

Las versiones nuevas de Ubuntu incluyen `gnome-remote-desktop`, que puede compartir tu escritorio actual o dar un inicio de sesión remoto. La ruta de ajustes de GNOME 46 es Settings, System, Remote Desktop. La opción Remote Login corre como servicio del sistema y funciona solo por RDP.

El inicio de sesión remoto sin pantalla todavía está verde. Un bug de Launchpad sobre gnome-remote-desktop reporta un fallo de RDP sin pantalla con `mstsc` de Windows que acaba en pantalla negra (LP #2141992), y otro reporta una pantalla en blanco en 24.04 (LP #2089611). Una actualización del paquete, `gnome-remote-desktop 46.3-0ubuntu1.2` en enero de 2026, según se reportó, trae de vuelta las sesiones persistentes sin pantalla. No probé nada de esto. Para un servidor, xrdp con XFCE es hoy el camino más predecible.

## Cuándo preferir VNC

Elige VNC cuando necesites ver exactamente lo que hay en la pantalla física, o cuando el equipo use Wayland y no puedas cambiarlo. Con xrdp, RDP da a cada usuario una sesión separada por defecto, mientras que VNC suele reflejar el único escritorio que hay. Los comparé en [VNC vs RDP](/blogs/vnc-vs-rdp).

## Pruébalo con un agente

Cuando ya puedas entrar, esa misma sesión puede alojar un servidor MCP de control de escritorio. Arráncalo desde una terminal dentro de la sesión de xrdp, porque ahí es donde vive la pantalla ([configuración del servidor MCP de Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)). Después pídele al agente:

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

Si quieres grabar la ejecución para un reporte de bug, [Subclip](subclip:inline-remote-session-clip) es un editor de vídeo con IA que puede conectarse a servidores MCP y convertir una grabación de pantalla en un clip corto.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| Pantalla negra tras iniciar sesión y luego desconexión | La sesión no arranca o el escritorio es GNOME | Usa XFCE con `~/.xsession`; revisa `~/.xsession-errors` y `/var/log/xrdp-sesman.log` |
| Pantalla negra solo si también tienes la sesión abierta en local | El mismo usuario ya tiene sesión en la consola | Cierra la sesión local o usa otro usuario |
| La conexión falla o agota el tiempo | xrdp no está corriendo, la IP es incorrecta o `ufw` bloquea el 3389 | `systemctl status xrdp`; `sudo ufw allow 3389/tcp` |
| Aparece la pantalla de inicio de sesión pero las credenciales entran en bucle | Contraseña incorrecta, o `~/.xsession` pertenece a otro usuario | Repite el paso de `.xsession` con el usuario correcto |
| `Oh no! Something has gone wrong` (GNOME) | La sesión de GNOME no puede arrancar en el entorno de xrdp | Usa XFCE; este texto exacto se reporta mucho, yo no lo reproduje |
| Avisos repetidos de "Authentication required to create a color managed device" | Regla de polkit de colord | Se reporta con frecuencia con xrdp en Ubuntu; una regla de polkit lo arregla, cosa que no verifiqué |
| Error de permisos del certificado o la clave en el log de xrdp | `xrdp` no puede leer la clave TLS | `sudo adduser xrdp ssl-cert` y reinicia xrdp |
| El portapapeles no se sincroniza | Se detuvo el ayudante de la sesión | Cierra sesión y vuelve a entrar; revisa el ajuste del portapapeles en Windows App |

## Seguridad

RDP expone un inicio de sesión interactivo completo, y un servidor MCP de control de escritorio dentro de él puede hacer clic, escribir y leer archivos. Mantén ambos en privado.

- Usa un usuario de Ubuntu desechable en una VM con un snapshot que puedas restaurar.
- Nunca redirijas el puerto 3389 en tu router ni lo abras a internet. RDP es un blanco habitual de ataques.
- Si lo necesitas entre redes, haz un túnel: `ssh -N -L 3390:127.0.0.1:3389 user@IP`, y conecta Windows App a `127.0.0.1:3390`.
- Usa una contraseña fuerte y no dejes en la VM claves SSH, sesiones del navegador ni tokens.
- Enlaza a `127.0.0.1` cualquier servidor MCP que corra en la sesión.

## Preguntas frecuentes

### ¿Cómo hago escritorio remoto de un Mac a Linux?
Instala `xrdp` en Ubuntu, prepara una sesión XFCE y conéctate con Windows App en el Mac usando la IP de Ubuntu. Inicia sesión con el usuario y la contraseña de Ubuntu.

### ¿Windows App funciona con xrdp?
Windows App se conecta a PCs remotos por RDP, y xrdp habla RDP. Microsoft lo documenta para destinos Windows, así que el uso con Linux está confirmado por la comunidad, no documentado oficialmente.

### ¿Por qué me sale pantalla negra con xrdp?
Las causas habituales son un escritorio que no arranca en xrdp (a menudo GNOME) o que el mismo usuario ya tenga sesión abierta en local. Usa XFCE con `~/.xsession` y cierra la sesión de la consola.

### ¿Uso XFCE o GNOME con xrdp?
Empieza con XFCE. Es más ligero y más predecible con xrdp. GNOME funciona en algunas configuraciones, pero está detrás de muchos de los casos de pantalla negra reportados.

### ¿Qué puerto usa xrdp?
TCP 3389. Ábrelo en `ufw` solo para direcciones de confianza, o haz un túnel por SSH.

## Siguientes pasos

Combina esta guía con [SSH a una VM Linux desde un Mac](/blogs/ssh-into-linux-vm-from-mac) para un acceso seguro, y con [la guía del servidor MCP de Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) para que un agente maneje el escritorio. Para un objetivo de pruebas sin pantalla, mira [la guía de máquinas virtuales](/blogs/virtual-machine-mcp-server-linux-test-automation), y para elegir protocolo, [VNC vs RDP](/blogs/vnc-vs-rdp).

Si publicas guías de acceso remoto, [Rankizz](rankizz:inline-guide-tracking) puede seguir sus posiciones y sus citas en búsquedas con IA.
