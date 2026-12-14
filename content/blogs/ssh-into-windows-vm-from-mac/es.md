---
title: Cómo conectarte por SSH a una VM de Windows desde un Mac (OpenSSH Server en Windows 11)
seoTitle: Cómo hacer SSH a una VM de Windows desde Mac (OpenSSH)
description: Instala OpenSSH Server en una VM con Windows 11, arregla la instalación atascada y las claves de admin, y entra desde el Mac para reiniciar tu servidor MCP.
category: Acceso remoto
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: ssh a windows desde mac
keywords: [ssh a windows desde mac, openssh server windows 11, administrators_authorized_keys, ssh a una vm windows, scp windows mac, servicio sshd no encontrado]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP, útil si quieres convertir una sesión grabada de depuración remota en un tutorial corto.
rankizzBlurb: Rankizz sigue si tus guías publicadas posicionan y se citan en la búsqueda con IA, desde su web app, su API REST y su servidor MCP.
---

Con esta guía pasas de la Terminal de tu Mac a una VM de Windows 11 por SSH, con login por clave, para reiniciar el servidor MCP de Windows y leer sus logs sin abrir la ventana de la VM. Necesitas una VM de Windows 11 a la que llegue tu Mac (la mía es una VM de UTM en la red compartida por defecto, `192.168.x.x`) y un PowerShell de administrador dentro de ella. Te digo claro dónde me quedé: en mi VM la instalación de OpenSSH Server se colgó y mis notas no muestran que terminara. Por eso la sección de instalación recoge los pasos de la documentación, y después hay una sección de solución de problemas para ese atasco exacto. Los comandos salen de la documentación de OpenSSH de Microsoft.

![Diagrama: en el Mac, una clave ed25519 y una entrada winvm en ~/.ssh/config hacen que ssh winvm conecte por el puerto 22. En la VM de Windows 11, la regla de firewall OpenSSH-Server-In-TCP deja pasar la conexión al servicio sshd, que abre PowerShell como shell por defecto para reiniciar la tarea windows-mcp-server y leer server.log. La clave pública va en administrators_authorized_keys si la cuenta es de administrador y, si no, en el authorized_keys del usuario.](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## Respuesta corta

1. En PowerShell de administrador en Windows: `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. `Start-Service sshd` y luego `Set-Service -Name sshd -StartupType 'Automatic'`
3. Comprueba que existe la regla de firewall `OpenSSH-Server-In-TCP` (el instalador normalmente la crea).
4. En el Mac: `ssh <windows-user>@<vm-ip>`, acepta la clave del host y escribe la contraseña.
5. Pasa al login por clave. Para una cuenta de administrador, pon la clave pública en `C:\ProgramData\ssh\administrators_authorized_keys` y bloquea sus permisos con `icacls`.
6. Añade una entrada en `~/.ssh/config` para poder escribir `ssh winvm`.

## Entorno

| Elemento | Valor |
|---|---|
| Host | MacBook, macOS, cliente OpenSSH incluido |
| Invitado | Windows 11 ARM64 en UTM, red compartida (una dirección `192.168.x.x`) |
| OpenSSH en Windows | Característica opcional `OpenSSH.Server~~~~0.0.1.0` |
| Servidor MCP | windows-mcp, tarea programada `windows-mcp-server` |

## Paso 1: Mira qué hay instalado

Primero comprueba si OpenSSH Server ya está. En un PowerShell con privilegios elevados:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

Mi VM mostró esto: el cliente instalado y el servidor sin instalar.

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## Paso 2: Instala OpenSSH Server

Instala el servidor como una capability de Windows. La documentación de Microsoft da este comando:

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

Salida esperada según la documentación:

```text
Path          :
Online        : True
RestartNeeded : False
```

En mi VM este comando se quedó mucho tiempo en la barra de progreso. La capability se descarga a través de Windows Update, así que puede atascarse. Por la interfaz gráfica es **Configuración, luego Sistema, luego Características opcionales, luego Ver características, luego OpenSSH Server, luego Agregar** (la documentación de Microsoft usa el término de búsqueda "Optional Features" en Windows 11). Si se te atasca, ve a Solución de problemas. No sigas hasta que la comprobación del paso 1 muestre `Installed`.

## Paso 3: Arranca sshd y abre el firewall

Si arrancas el servicio antes de instalar la capability, falla. Yo ejecuté `Start-Service sshd` demasiado pronto y salió esto, que solo significa que la instalación no había terminado:

```text
Cannot find any service with service name 'sshd'
```

Cuando esté instalado, ejecuta los comandos de la documentación de Microsoft:

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

Según la documentación, al instalar el servidor se crea esa regla para el puerto 22 automáticamente. El bloque `if` solo cubre el caso en que falte.

## Paso 4: Conéctate desde el Mac con contraseña

Prueba primero con la contraseña para saber que el servicio funciona. Usa el nombre de tu cuenta de Windows y la IP de la VM (`ipconfig` en Windows te la da):

```bash
ssh <windows-user>@<vm-ip>
```

Te pedirá confiar en la clave del host y luego tu contraseña. Según la documentación, el shell por defecto es el símbolo del sistema de Windows, así que verás algo como `<user>@<pc-name> C:\Users\<user>>`. Si usas una cuenta Microsoft, el nombre de usuario puede no coincidir con tu correo, así que mira `whoami` en Windows.

## Paso 5: Pon PowerShell como shell por defecto

Si quieres que comandos como `Get-Content` funcionen directamente, pon PowerShell como shell SSH por defecto. La documentación dice que hay que fijar el valor de cadena `DefaultShell` en `HKLM:\SOFTWARE\OpenSSH`, desde un PowerShell elevado:

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

Esto solo afecta al servidor. Las sesiones nuevas lo recogen.

## Paso 6: Configura el login por clave

Las claves te ahorran escribir la contraseña y permiten que los scripts se conecten. En el Mac, crea una clave si no tienes ninguna:

```bash
ssh-keygen -t ed25519
```

Dónde va la clave pública depende del tipo de cuenta. Un usuario estándar usa `C:\Users\<user>\.ssh\authorized_keys`. Un miembro del grupo Administradores, no. La documentación de Microsoft dice que el archivo para administradores es `C:\ProgramData\ssh\administrators_authorized_keys`, y que una clave puesta en el archivo por usuario se ignora para ellos. Esta es la razón habitual por la que el login por clave vuelve a pedir contraseña sin avisar.

Copia la clave desde el Mac:

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

Luego, en un PowerShell de administrador en Windows, añádela y arregla los permisos. Son los comandos de la documentación, adaptados a un archivo local:

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

La documentación dice que ese archivo solo debe tener entradas para `SYSTEM` y `Administrators`, con `SYSTEM` en control total. En un Windows que no está en inglés, los nombres de los grupos cambian, así que la documentación sugiere la forma con SID, `*S-1-5-32-544`, para Administrators. No he probado esta configuración de claves en mi VM, porque mi instalación no terminó.

## Paso 7: Añade una entrada en la config de SSH

Una entrada de config lo acorta todo. En el Mac, edita `~/.ssh/config`:

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

Ahora funciona `ssh winvm`, y también `scp file.txt winvm:C:/Users/<windows-user>/`. Si la IP de la VM cambia entre arranques, actualiza `HostName` aquí.

## Paso 8: Usa SSH para gestionar el servidor MCP

Para esto quería SSH: reiniciar el servidor MCP de Windows y leer sus logs desde el Mac. Con PowerShell como shell por defecto, esto se ejecuta directamente. El nombre de la tarea y las rutas de los logs son los que creó el comando `windows-mcp install` en mi VM.

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

Después confirma desde el Mac: `curl -v http://<vm-ip>:8000/mcp` debería devolver `400 Bad Request: Missing session ID`. La configuración completa del servidor está en [la guía del servidor MCP de Windows](/blogs/windows-mcp-server-for-mac-utm-vm). Una advertencia de la documentación: una sesión abierta con autenticación por clave no tiene credenciales de usuario, así que no puede autenticarse hacia fuera como tú. Para estos comandos no importa. Una tarea puede comportarse distinto que una sesión interactiva, así que comprueba el resultado con `curl`.

## Solución de problemas

| Qué ves | Causa | Solución |
|---|---|---|
| `Add-WindowsCapability` se queda en una barra de progreso | La característica opcional se descarga vía Windows Update, que se atasca o va lenta | Espera varios minutos. Prueba la pantalla de Características opcionales. Comprueba la conexión con `Test-NetConnection windowsupdate.microsoft.com -Port 443`. Si sigue fallando, reinicia los servicios de actualización o usa la versión portable de abajo. |
| `Cannot find any service with service name 'sshd'` | La capability del servidor aún no está instalada | Repite la comprobación del paso 1. Arranca el servicio solo cuando muestre `Installed`. |
| `Connection refused` desde el Mac | `sshd` no está en marcha | `Start-Service sshd` en Windows. |
| `ssh` se cuelga y da timeout | Falta la regla de firewall, o la IP es incorrecta | Revisa la regla `OpenSSH-Server-In-TCP` y comprueba la IP con `ipconfig`. |
| Te pide contraseña aunque hay una clave configurada (cuenta de administrador) | La clave está en el archivo del usuario, o los permisos de `icacls` son incorrectos | Usa `C:\ProgramData\ssh\administrators_authorized_keys` y ejecuta el comando `icacls`. |
| Los comandos imprimen `'Get-Content' is not recognized` | El shell por defecto sigue siendo `cmd.exe` | Fija `DefaultShell` como en el paso 5. |

Las últimas cuatro filas salen de la documentación de Microsoft y de experiencia general, no de errores que viera en mi propia sesión.

Si la característica opcional nunca se instala, hay otra vía: Microsoft mantiene una versión portable de OpenSSH, [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases). La página de releases lista `OpenSSH-ARM64.zip` y `OpenSSH-Win64.zip`, además de instaladores MSI. No la he instalado. Mira la wiki del proyecto para saber cómo registrar el servicio antes de usarla.

## Seguridad

SSH da acceso completo al shell de la VM, que es más de lo que da el servidor MCP. Mantén el puerto 22 dentro de la red compartida de UTM y no lo redirijas desde tu router. Usa login por clave y, cuando las claves funcionen, plantéate desactivar el login por contraseña en `C:\ProgramData\ssh\sshd_config` (reinicia `sshd` después de editar). Usa un usuario de Windows desechable, no tu cuenta del día a día. Haz una snapshot antes de cambiar nada. Para apagarlo, ejecuta `Stop-Service sshd`, `Set-Service -Name sshd -StartupType 'Disabled'` y desactiva la regla de firewall con `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'`. Recuerda que el servidor MCP de la otra guía usa otro puerto, el 8000, y que si lo arrancaste con `--allow-insecure-remote` no tiene ninguna autenticación.

## Pruébalo con un agente

Si tu agente puede ejecutar comandos de shell en el Mac, puedes darle la entrada de config de SSH. Pega esto:

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## Preguntas frecuentes

### ¿Cómo activo SSH en Windows 11?

Instala la característica opcional OpenSSH Server, arranca el servicio `sshd` y ponlo en inicio automático. En PowerShell es `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` seguido de `Start-Service sshd`.

### ¿Por qué el login por clave sigue pidiendo contraseña en Windows?

Si tu cuenta es de administrador, Windows lee `C:\ProgramData\ssh\administrators_authorized_keys`, no el archivo de tu carpeta de usuario. Además, ese archivo necesita permisos limitados a `Administrators` y `SYSTEM`, que se fijan con `icacls`.

### ¿Por qué no encuentro el servicio sshd?

La capability de OpenSSH Server no está instalada. Compruébalo con `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'`. El servidor debe aparecer como `Installed`.

### ¿Puedo usar scp para copiar archivos a Windows desde un Mac?

Sí. `scp file.txt winvm:C:/Users/<user>/` copia un archivo en cuanto SSH funciona. Usa barras normales (/) en la ruta de Windows.

### ¿Debería exponer SSH de Windows a internet?

No. Déjalo en una red host-only o compartida de la VM. Nunca redirijas el puerto 22 hacia una VM de pruebas desechable.

## Próximos pasos

Con SSH funcionando, puedes reiniciar y depurar el servidor MCP desde el Mac. La configuración del servidor está en [Cómo montar un servidor MCP de Windows en un Mac](/blogs/windows-mcp-server-for-mac-utm-vm), y el flujo de pruebas, en [la guía de automatización de pruebas con UTM](/blogs/utm-mcp-server-windows-test-automation). Si tu invitado es Linux, mira [SSH a una VM de Linux](/blogs/ssh-into-linux-vm-from-mac) y [RDP de un Mac a Linux](/blogs/rdp-from-mac-to-linux).
