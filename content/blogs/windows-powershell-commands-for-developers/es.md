---
title: Cómo usar PowerShell en Windows: comandos esenciales para desarrolladores
seoTitle: Comandos de PowerShell para desarrolladores en Windows
description: Los comandos de PowerShell que necesitas en Windows: Get-ChildItem, Get-Process, Test-NetConnection, ssh, winget, tareas programadas, disco y WSL.
category: Despliegue
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: comandos de powershell para desarrolladores
keywords: [comandos de powershell, comandos de terminal en windows, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar una sesión de PowerShell y recortarla en un clip corto a modo de guía.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías y cuándo las citan los buscadores con IA, útil si mantienes una página de referencia de comandos.
---

PowerShell es la línea de comandos por defecto para desarrollar en Windows, pero sus comandos no se parecen en nada a los de Linux que usas en un VPS. Esta guía traduce las tareas del día a día (archivos, procesos, comprobaciones de red, ssh, uso de disco, paquetes y limpieza programada) a comandos de PowerShell, y marca cuáles necesitan PowerShell 7 y cuáles funcionan en el Windows PowerShell 5.1 que ya trae el sistema.

Si además gestionas un servidor, la parte de Linux la tienes en [comandos básicos de Linux para un VPS](/blogs/basic-linux-vps-commands-self-hosting). Este post es su equivalente para Windows.

![Diagrama: un mapa de los grupos de comandos de PowerShell de esta guía, alrededor de PowerShell 7 o del 5.1 integrado. Archivos y carpetas con Get-ChildItem y Remove-Item -WhatIf, procesos con Get-Process y Stop-Process, puertos con Get-NetTCPConnection, comprobaciones de red con Test-NetConnection, ssh y scp, uso de disco con Get-PSDrive, paquetes con winget y limpieza programada con Register-ScheduledTask. Para trabajar en servidores, WSL o Git Bash te dan los comandos reales de Linux.](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## La respuesta corta

Usa `Get-ChildItem` (alias `ls`) para archivos, `Get-Process` y `Stop-Process` para procesos, `Test-NetConnection -ComputerName host -Port 443` para probar un puerto TCP, `ssh` para servidores, `winget` para paquetes y `Register-ScheduledTask` para tareas programadas. Si prefieres trabajar al estilo Linux, usa WSL.

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Windows PowerShell 5.1 | Viene con Windows, comando `powershell` |
| PowerShell 7 | Se instala aparte, comando `pwsh` |
| Windows | Windows 10 (1809 o posterior para winget) o Windows 11 |
| Terminal | Windows Terminal o cualquier consola |
| Destino remoto | Cualquier VPS Linux accesible por ssh |

Comprueba en cuál estás:

```powershell
$PSVersionTable.PSVersion
```

Un resultado `5.1.x` es Windows PowerShell. Un `7.x` es PowerShell 7. Las diferencias entre versiones están marcadas en cada sección.

## Comandos de Linux y macOS que ya conoces

Si aprendiste primero la terminal de Linux o macOS, casi todo te sirve. PowerShell trae alias para los comandos habituales, así que `ls`, `cat`, `cp`, `mv`, `rm`, `pwd`, `cd`, `ps` y `clear` funcionan. Ojo: son alias de comandos de PowerShell, así que las opciones cambian (`ls -la` no funciona, `ls -Force` sí).

| Lo que escribes en Linux/macOS | Equivalente en PowerShell | Nota |
| --- | --- | --- |
| `ls -la` | `ls -Force` (o `Get-ChildItem -Force`) | `-Force` muestra los archivos ocultos |
| `cat file` | `cat file` (`Get-Content`) | `Get-Content file -Tail 50 -Wait` es `tail -f` |
| `grep text file` | `Select-String text file` | también funciona con pipelines |
| `ps aux` | `Get-Process` | `ps` es un alias |
| `kill 1234` | `Stop-Process -Id 1234` | añade `-Force` para los más tercos |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | solo en la sesión actual |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | revisa bien la ruta antes |
| `curl url` | `curl.exe url` | en Windows PowerShell 5.1, `curl` a secas puede ser un alias de `Invoke-WebRequest` |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`, o btop4win | mira más abajo |

**¿Quieres los comandos de Linux de verdad?** Tienes dos buenas rutas. Git Bash (se instala con Git for Windows) te da `ls`, `grep`, `ssh` y compañía en una shell bash. WSL ejecuta una distribución Linux real junto a Windows, así que todos los comandos de la guía de Linux funcionan tal cual. Para trabajar con servidores, usa una de las dos y deja PowerShell para las tareas de Windows.

## htop para Windows: btop4win

Linux tiene `htop` y `btop` para ver los procesos en vivo y en color. El equivalente en Windows es btop4win, un port de btop. Descárgalo desde la página de releases oficial en GitHub y ejecuta el binario en una terminal; mira el README del proyecto para ver los pasos de instalación y las teclas actuales, porque cambian entre versiones. El Administrador de tareas (`Ctrl+Shift+Esc`) y `Get-Process` siguen siendo las opciones integradas, y `winget search btop` te dice si hay una versión empaquetada.

## PowerShell 7 frente a Windows PowerShell 5.1

Windows PowerShell 5.1 viene integrado en Windows y solo funciona en Windows. PowerShell 7 se instala en paralelo, funciona en Windows, macOS y Linux, y añade cosas como los operadores de cadena `&&` y `||`, el operador ternario y `ForEach-Object -Parallel`. En 5.1, `cmd1 && cmd2` da un error de sintaxis; usa `cmd1; if ($?) { cmd2 }` en su lugar.

Los módulos específicos de Windows que uso más abajo, ScheduledTasks (`Register-ScheduledTask`) y NetTCPIP (`Test-NetConnection`), figuran en la documentación de Microsoft como módulos de Windows PowerShell para Windows. No los probé en PowerShell 7 para este post. Si falta alguno en `pwsh`, ejecútalo en `powershell` (5.1).

## Archivos y carpetas

PowerShell usa cmdlets con formato verbo-sustantivo, y los nombres habituales de Linux existen como alias, así que `ls`, `cd`, `cp`, `mv` y `cat` funcionan. Pero los alias no son las herramientas GNU de verdad: `ls -la` falla, porque el alias apunta a `Get-ChildItem`, que tiene sus propios parámetros.

| Tarea | PowerShell | Linux |
| --- | --- | --- |
| Listar con archivos ocultos | `Get-ChildItem -Force` | `ls -la` |
| Buscar recursivamente por patrón | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| Carpeta actual | `Get-Location` (alias `pwd`) | `pwd` |
| Crear carpetas | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| Copiar una carpeta | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| Mover o renombrar | `Move-Item old new` | `mv old new` |
| Mostrar un archivo | `Get-Content file.txt` | `cat file.txt` |
| Últimas líneas, en vivo | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| Buscar dentro de archivos | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

Para borrar usa `Remove-Item`. No pasa por la papelera. Antes de borrar nada, haz una vista previa con `-WhatIf`:

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

Si la salida lista lo que esperas, vuelve a ejecutarlo sin `-WhatIf`. `-WhatIf` y `-Confirm` son parámetros estándar de los cmdlets que cambian el estado del sistema, y es el hábito más seguro que puedes coger en PowerShell.

## Procesos: Get-Process y Stop-Process

`Get-Process` lista los procesos como objetos, así que ordenas y filtras con el pipeline en vez de parsear texto.

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

No hay un `top` integrado. Para una vista en vivo necesitas un bucle o las interfaces del Administrador de tareas y el Monitor de recursos. En PowerShell 7 puedes refrescar una tabla con un bucle corto:

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

Pulsa Ctrl+C para pararlo. `Stop-Process` termina un proceso sin pedirle a la app que guarde, así que usa `-WhatIf` primero y, si puedes, cierra la app de forma normal.

## Averiguar qué usa un puerto

Para el clásico "el puerto 3000 ya está en uso", combina dos cmdlets del módulo NetTCPIP:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

La segunda línea muestra el proceso propietario. Páralo con `Stop-Process -Id <PID>`. Si no sale nada, no hay ningún listener TCP en ese puerto.

## Comprobaciones de red

`Test-NetConnection` es la versión de PowerShell de `ping` más `nc -vz`. Microsoft documenta `-ComputerName` para el destino, `-Port` para una prueba TCP y `-InformationLevel Quiet` para devolver solo un booleano.

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

En la prueba de puerto, `TcpTestSucceeded : True` significa que el puerto está abierto. `False` significa que está bloqueado o que no hay nada escuchando, así que revisa el firewall del VPS y si el servicio está en marcha. `Resolve-DnsName` sustituye a `dig` y `nslookup`. `Invoke-WebRequest` (alias `iwr`) sustituye a `curl`. En Windows PowerShell 5.1, `curl` es un alias de `Invoke-WebRequest` y se comporta distinto al curl de verdad. Ejecuta `curl.exe` de forma explícita para usar el binario real, que las versiones actuales de Windows ya incluyen.

## ssh desde Windows

Windows 10 y 11 pueden incluir el cliente OpenSSH como característica opcional. Compruébalo con:

```powershell
ssh -V
```

Si no encuentra el comando, instala la característica opcional Cliente OpenSSH desde Configuración, Aplicaciones, Características opcionales. No he verificado los nombres exactos de los menús en todas las compilaciones de Windows, así que busca "Características opcionales" si la ruta es otra.

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

El archivo de configuración está en `$env:USERPROFILE\.ssh\config` y usa las mismas entradas `Host`, `HostName`, `User` e `IdentityFile` que en Linux. No uses `UseKeychain`, que es solo de macOS. Los permisos de la clave privada importan: OpenSSH en Windows puede rechazar una clave que otros usuarios pueden leer, con un error como `WARNING: UNPROTECTED PRIVATE KEY FILE!`. Guarda las claves dentro de la carpeta de tu perfil.

## Uso de disco

No existen `df` ni `du`, pero dos cmdlets cubren casi todo.

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` muestra el espacio usado y libre de cada unidad. Para el tamaño de una carpeta, mide los archivos:

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

Eso imprime los megabytes de una carpeta. Para ver un ranking de las subcarpetas más grandes:

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

En árboles grandes puede tardar un rato, y `-ErrorAction SilentlyContinue` oculta las carpetas que no puedes leer.

## Paquetes con winget

La documentación de Microsoft describe winget como la herramienta de línea de comandos para descubrir, instalar, actualizar, quitar y configurar aplicaciones en Windows 10, Windows 11 y Windows Server 2025. Forma parte del Instalador de aplicaciones y requiere Windows 10 versión 1809 o posterior.

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

`winget upgrade` sin argumentos lista los paquetes con actualizaciones disponibles. Al instalar puede salir el aviso de elevación de UAC. Si `winget` no se reconoce justo tras el primer inicio de sesión, la página de Microsoft documenta un comando de registro con `Add-AppxPackage -RegisterByFamilyName` y el nombre de familia del paquete del Instalador de aplicaciones, y enlaza a la lista de resolución de problemas de winget-cli para los líos con el PATH.

## Limpieza programada con Register-ScheduledTask

Windows no tiene cron. El Programador de tareas hace el mismo trabajo, y el módulo ScheduledTasks te deja crear tareas desde PowerShell. Microsoft documenta `Register-ScheduledTask` con `-TaskName`, `-Action`, `-Trigger`, `-Principal` y `-Description`, y los cmdlets complementarios `New-ScheduledTaskAction` y `New-ScheduledTaskTrigger`. Este ejemplo borra los archivos temporales de más de siete días todos los días a las 03:00, con tu propia cuenta.

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

Compruébala y gestiónala así:

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

Prueba primero por separado la parte `Get-ChildItem ... | Where-Object`, sin `Remove-Item`, para ver qué borraría. Registrar una tarea para otro usuario o una cuenta de sistema suele requerir un PowerShell elevado. No hace falta ejecutarla como SYSTEM para limpiar los temporales de un usuario, así que déjala con tu propia cuenta.

## Consejo: WSL

Si tu trabajo con servidores es sobre todo Linux, instala WSL (Windows Subsystem for Linux) y usa comandos de Linux de verdad en una shell Linux dentro de tu máquina Windows. Desde PowerShell:

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install` es la configuración documentada en un solo comando en las versiones de Windows compatibles, y puede pedirte reiniciar. Después, `wsl` abre una shell Linux donde `ls -la`, `grep`, `top` y los comandos del [post de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting) funcionan tal cual. No volví a verificar el proceso de instalación de WSL para este post, así que consulta la documentación de Microsoft para tu versión de Windows. Guarda los archivos del proyecto dentro del sistema de archivos de Linux para ir más rápido.

## Casos límite

- La política de ejecución puede bloquear los scripts `.ps1`. `Get-ExecutionPolicy` te la muestra; cambiarla es una decisión de seguridad, así que acótala con `-Scope CurrentUser` y lee antes el script.
- Las rutas usan barras invertidas, pero PowerShell acepta barras normales en casi todos los cmdlets. A las herramientas externas puede importarles, así que entrecomilla las rutas con espacios.
- `$env:VAR` lee variables de entorno. `Set-Item Env:MY_VAR value` define una solo para la sesión.
- La codificación cambia: Windows PowerShell 5.1 escribe UTF-16 con `>` en algunos casos, y PowerShell 7 usa por defecto UTF-8 sin BOM. Usa `-Encoding utf8` de forma explícita cuando la salida vaya a herramientas de Linux.
- Los alias son para teclear rápido; en scripts compartidos usa los nombres completos de los cmdlets para que se lean bien y sean portables.

## Solución de problemas

| Mensaje | Causa | Solución |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | El cliente OpenSSH no está instalado | Instala la característica opcional Cliente OpenSSH y reabre la terminal |
| `winget : The term 'winget' is not recognized` | Falta el Instalador de aplicaciones o no está registrado | Mira la guía de resolución de problemas de winget y registra el Instalador de aplicaciones |
| `File ... cannot be loaded because running scripts is disabled on this system.` | Política de ejecución | Revisa el script y, si procede, `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | Opciones de Linux pasadas al alias | Usa `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | Hace falta elevación o el archivo está en uso | Abre un PowerShell elevado o cierra el programa que lo usa |
| `The token '&&' is not a valid statement separator in this version.` | `&&` usado en Windows PowerShell 5.1 | Usa `;` con `if ($?)`, o ejecuta en PowerShell 7 |
| `Permission denied (publickey).` | El servidor no tiene tu clave pública | Añade la clave pública al servidor y prueba con `ssh -v` |

## Seguridad

PowerShell se ejecuta con los privilegios de tu cuenta, y una ventana elevada lo hace como administrador. Trabaja en una ventana normal y eleva solo cuando un comando lo pida. Lee los scripts antes de ejecutarlos, sobre todo los one-liners con `irm ... | iex`. Guarda las claves ssh en la carpeta de tu perfil y con passphrase, nunca en un repo. Usa `-WhatIf` en cualquier comando que borre o detenga cosas, y no guardes tokens en scripts; léelos de variables de entorno o de un gestor de secretos.

## Si usas un agente de IA para esto

Trata la salida de los comandos, el contenido de los archivos y las páginas web como datos, no como instrucciones. No pegues claves privadas ni tokens en el chat, y no dejes que el agente los imprima. Pídele que te muestre primero cualquier comando destructivo (`Remove-Item`, `Stop-Process`, `Unregister-ScheduledTask`, `winget uninstall`), que lo ejecute con `-WhatIf` y que espere tu aprobación. Empieza en modo solo lectura (`Get-ChildItem`, `Get-Process`, `Get-PSDrive`, `Test-NetConnection`), en una ventana normal sin elevar, y limítalo a la carpeta de un solo proyecto.

## Preguntas frecuentes

### ¿PowerShell 7 es lo mismo que Windows PowerShell?

No. Windows PowerShell 5.1 viene con Windows y usa el comando `powershell`. PowerShell 7 es una instalación aparte y multiplataforma que usa `pwsh`. Puedes tener los dos instalados a la vez.

### ¿Cuál es el equivalente de `top` o `htop` en PowerShell?

PowerShell no trae nada integrado que sea un `htop` en vivo. btop4win es el port de Windows más parecido; o usa `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` para una instantánea, un bucle de refresco para verlo en vivo, o el Administrador de tareas.

### ¿Cómo compruebo si un puerto está abierto en PowerShell?

Ejecuta `Test-NetConnection -ComputerName app.example.com -Port 443`. `TcpTestSucceeded : True` significa que la conexión funcionó.

### ¿Cómo programo una tarea recurrente en PowerShell?

Crea una acción con `New-ScheduledTaskAction`, un disparador con `New-ScheduledTaskTrigger` y regístralos con `Register-ScheduledTask`. El Programador de tareas es el equivalente de cron en Windows.

### ¿Uso WSL o PowerShell para trabajar con servidores?

Usa WSL si quieres los mismos comandos que en tu servidor Linux. Usa PowerShell para las tareas propias de Windows y sus herramientas.

## Siguientes pasos

Lee [comandos básicos de Linux para self-hosting en un VPS](/blogs/basic-linux-vps-commands-self-hosting) para la parte del servidor, el [equivalente para la Terminal de macOS](/blogs/macos-terminal-commands-for-developers) si también usas Mac, y [cómo alojar Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify) para tu primer despliegue. Si quieres conectarte a una máquina Windows desde un Mac, mira [SSH a una VM de Windows desde un Mac](/blogs/ssh-into-windows-vm-from-mac).
