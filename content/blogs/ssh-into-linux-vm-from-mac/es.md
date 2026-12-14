---
title: Cómo conectarte por SSH a una VM de Linux desde un Mac
seoTitle: Cómo hacer SSH a una VM Linux desde Mac (paso a paso)
description: Instala OpenSSH en Ubuntu, saca la IP de la VM, entra desde macOS con claves ed25519, endurece sshd y abre un túnel a un servidor MCP en localhost.
category: Acceso remoto
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh a linux desde mac
keywords: [ssh a una vm linux desde mac, servidor openssh ubuntu, ssh-copy-id mac, túnel ssh mcp, ssh ubuntu utm, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP, ideal para convertir una grabación de pantalla de terminal y escritorio de una sesión remota en Linux en un tutorial corto.
rankizzBlurb: Rankizz sigue tus posiciones en buscadores y las citas en búsqueda con IA desde una web app, una API REST y MCP, así que puedes ver si un tutorial como este se encuentra.
---

Esta guía te lleva desde una máquina Ubuntu recién instalada hasta tener `ssh linux-vm` funcionando desde tu Mac con una clave, sin contraseña y con un túnel SSH a un servidor MCP que solo escucha en localhost. Sirve para un invitado de UTM, para cualquier otra VM o para una máquina Ubuntu dedicada.

Los comandos salen de la documentación de OpenSSH en Ubuntu y de las herramientas estándar de OpenSSH, comprobados el 2026-11-17. No lo he probado yo mismo en una VM Linux. Lo que sí hice fue entrar por SSH a mi invitado Windows 11 en UTM, y eso está en [SSH a una VM de Windows desde un Mac](/blogs/ssh-into-windows-vm-from-mac).

![Diagrama: en el Mac, un cliente MCP o curl llama a http://127.0.0.1:5200/mcp. ssh -N -L reenvía el puerto 5200 del Mac por SSH, en el puerto 22, hasta ssh.service en la VM de Ubuntu, que solo acepta claves cuando PasswordAuthentication no está en un archivo drop-in. El túnel termina en el loopback de la VM, 127.0.0.1:5200, donde escucha computer-use-linux con un token bearer. Desde la red solo se llega al puerto 22.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Respuesta rápida

1. En Ubuntu: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. Busca la IP: `ip -br addr`
3. En el Mac: `ssh-keygen -t ed25519` y luego `ssh-copy-id user@IP`
4. Entra con `ssh user@IP`
5. Desactiva el login con contraseña con un archivo en `/etc/ssh/sshd_config.d/`
6. Abre un túnel a un servidor MCP: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Paso 1: instala el servidor SSH en Ubuntu

Ubuntu Desktop no siempre trae servidor SSH. Instálalo y haz que arranque con el sistema. En Ubuntu el servicio se llama `ssh`, no `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Deberías ver `active (running)`. Si más adelante el login dice `Connection refused`, casi siempre el culpable es este paso.

## Paso 2: encuentra la IP de la VM

```bash
ip -br addr
```

Busca la línea con estado `UP` y una dirección tipo `192.168.x.x/24`. En UTM con Shared Network, el invitado suele estar en `192.168.x.x`; mi invitado Windows también tenía una dirección privada `192.168.x.x`. También puedes ejecutar `utmctl ip-address "Ubuntu"` en el Mac, que aparece en la documentación de UTM, aunque no pude comprobar el formato de su salida. La página de red de UTM dice que Shared Network deja que el host y el invitado se vean directamente. Con una red Host Only la VM no tiene internet, y con Bridged queda dentro de tu LAN.

## Paso 3: entra por SSH desde el Mac

macOS ya trae `ssh`. Usa el nombre de usuario que creaste en Ubuntu.

```bash
ssh <user>@<vm-ip>
```

En la primera conexión verás una pregunta sobre la huella: `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Escribe `yes`. Después mete la contraseña. Deberías acabar en el prompt de la shell de Ubuntu.

## Paso 4: pasa a autenticación con clave

Las claves son más seguras que las contraseñas y dejan que las herramientas se conecten sin preguntar nada. La documentación de Ubuntu recomienda ed25519.

En el Mac:

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

El último comando debería dejarte entrar sin pedir la contraseña de la cuenta. Puede pedirte la passphrase de la clave si le pusiste una. Si sigue pidiendo contraseña, comprueba que `~/.ssh/authorized_keys` en la VM no sea escribible por otros: `chmod go-w ~/.ssh/authorized_keys`.

## Paso 5: añade un alias corto en `~/.ssh/config`

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Ahora `ssh linux-vm` funciona. Como la dirección de un invitado de UTM puede cambiar tras un reinicio, actualiza `HostName` si la conexión da timeout.

## Paso 6: copia archivos con scp y rsync

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` solo envía los archivos que han cambiado, así que va mejor para datos de prueba que repites. Los dos usan la misma clave SSH.

## Paso 7: abre el firewall solo si hace falta

Ubuntu normalmente tiene `ufw` inactivo. Compruébalo:

```bash
sudo ufw status
```

Si está `active`, permite SSH antes de tocar nada más o puedes quedarte fuera:

```bash
sudo ufw allow OpenSSH
```

Con un túnel SSH no abres ningún puerto de MCP.

## Paso 8: desactiva la contraseña cuando la clave ya funcione

Hazlo solo después de confirmar un login con clave en una segunda terminal. La documentación de Ubuntu usa un archivo drop-in, que tiene prioridad sobre `sshd_config` porque Ubuntu incluye `sshd_config.d/*.conf` al principio y OpenSSH se queda con el primer valor que lee.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

`sshd -t` no imprime nada si la configuración es válida. Mantén abierta tu sesión actual hasta que un login nuevo funcione. Extras opcionales: `PermitRootLogin no` y una línea `AllowUsers <user>`.

## Paso 9: túnel a un servidor MCP en localhost

Un servidor MCP de control de escritorio debería escuchar en `127.0.0.1` dentro de la VM. Un reenvío de puerto local deja que el Mac llegue a él sin abrir nada en la red. Por ejemplo, con `computer-use-linux` corriendo con `--listen 127.0.0.1:5200` ([configuración aquí](/blogs/linux-mcp-server-ubuntu-desktop-control)), ejecuta esto en el Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` significa sin comando remoto, y `-L` reenvía el puerto 5200 del Mac al puerto 5200 del loopback de la VM. Déjalo corriendo. En otra terminal del Mac:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Según el upstream, una petición sin el bearer token devuelve `401`, lo que demuestra que el túnel llegó al servidor. Después apunta tu cliente MCP a `http://127.0.0.1:5200/mcp` con la cabecera bearer. Para ahorrarte el comando puedes añadir `LocalForward 5200 127.0.0.1:5200` a la entrada del host `linux-vm` y luego usar `ssh -N linux-vm`.

En principio también se puede lanzar `ssh user@host computer-use-linux mcp` como arranque stdio. No pude comprobar que funcione con un servidor de control de escritorio, porque el servidor necesita las variables `DISPLAY` y D-Bus de la sesión de escritorio.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Falta `openssh-server` o está parado | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | IP equivocada, VM apagada o `ufw` bloqueando | Revisa `ip -br addr`; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` no está instalado | `sudo apt install openssh-server` (en Ubuntu la unidad se llama `ssh`) |
| `Permission denied (publickey)` | La clave no está instalada o los permisos están mal | `ssh-copy-id`; `chmod 700 ~/.ssh`; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | Se recreó la VM o se reutilizó la IP | `ssh-keygen -R <vm-ip>` y vuelve a conectar |
| `bind [127.0.0.1]:5200: Address already in use` | El puerto local está ocupado | Elige otro puerto local, por ejemplo `-L 5201:127.0.0.1:5200` |
| El túnel funciona pero `curl` se cuelga | El servidor MCP no está corriendo | Arráncalo dentro de la sesión de escritorio |
| Te quedaste fuera tras endurecer | Contraseña desactivada y sin clave válida | Usa la consola de la VM en UTM para arreglar el archivo drop-in |

## Seguridad

SSH da acceso completo a la shell, así que ciérralo bien. Un MCP de control de escritorio detrás de él además puede hacer clic, escribir y leer archivos.

- Usa un usuario desechable y una instantánea o un clon al que puedas volver.
- No guardes en la VM claves SSH reales, credenciales de la nube ni sesiones del navegador.
- Desactiva el login con contraseña cuando las claves ya funcionen. Ponle una passphrase a la clave.
- No reenvíes nunca el puerto 22 ni el del MCP por el router ni hacia internet.
- Haz que los servidores MCP escuchen en `127.0.0.1` y llega a ellos solo con `-L`.
- No uses `-L 0.0.0.0:...` ni `-g`, que exponen el puerto reenviado a tu red.

## Preguntas frecuentes

### ¿Cómo me conecto por SSH a una VM de Linux desde un Mac?
Instala `openssh-server` en la VM, saca su IP con `ip -br addr` y ejecuta `ssh user@IP` en la Terminal de macOS. Usa `ssh-copy-id` para pasar al login con clave.

### ¿Cómo se llama el servicio SSH en Ubuntu?
Se llama `ssh` (`ssh.service`), así que usa `sudo systemctl enable --now ssh`, como hace la propia documentación de Ubuntu.

### ¿Por qué mi VM de UTM tiene una dirección 192.168.x.x?
El modo Shared Network de UTM pone al invitado en una red que el host enruta directamente, y ese rango es el habitual. La documentación de UTM describe el modo, pero no dice qué rango usa.

### ¿Puedo llegar desde mi Mac a un servidor MCP en localhost?
Sí, con `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Después el cliente del Mac usa `http://127.0.0.1:5200/mcp`.

### ¿Dejo activo el login con contraseña?
Desactívalo cuando la clave ya funcione. Prueba una sesión nueva antes de reiniciar `ssh`.

## Siguientes pasos

Monta el servidor con [la guía del servidor MCP de Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) o sigue [la guía de UTM](/blogs/utm-mcp-server-linux-test-automation). Si quieres ver el escritorio tú mismo, usa [RDP desde un Mac a Linux](/blogs/rdp-from-mac-to-linux).

Si escribes guías como esta, [Rankizz](rankizz:inline-guide-tracking) puede seguir cómo posicionan y cuándo las cita la búsqueda con IA.
