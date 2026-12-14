---
title: Cómo montar un servidor Windows MCP en un Mac (VM de Windows 11 en UTM)
seoTitle: Servidor Windows MCP en Mac con una VM de UTM
description: Convierte una VM de Windows 11 ARM en UTM en un servidor Windows MCP que tu agente del Mac controla por HTTP. Comandos exactos, errores y soluciones.
category: Servidores MCP
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, servidor windows mcp, servidor mcp para windows, vm windows en utm, windows-mcp en mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP, así que puedes convertir la grabación de una prueba de tu agente en la VM de Windows en un clip corto del paso que falla.
rankizzBlurb: Rankizz te dice si las guías que publicas posicionan y si los buscadores con IA las citan, desde su app web, su API REST y su servidor MCP.
---

Al terminar esta guía, un agente en tu Mac (yo uso Claude Code) podrá hacer capturas de pantalla de una VM de Windows 11 que corre en UTM, hacer clic, escribir y abrir apps, y el servidor arrancará solo cada vez que Windows inicie sesión. Necesitas un Mac, UTM con Windows 11 ya instalado y unos veinte minutos. Este es el camino que seguí yo, con los dos errores de compilación que me comieron casi todo el tiempo.

Un servidor Windows MCP es un programa que corre dentro de Windows y expone acciones del escritorio como herramientas MCP. El agente nunca toca Windows directamente. Llama por red a herramientas como `Screenshot`, `Click` y `Type`, y el servidor las ejecuta. El servidor que usé es [Windows-MCP](https://github.com/CursorTouch/Windows-MCP), un proyecto de código abierto.

![Diagrama: En el Mac, la entrada windows-vm de Claude Code envía HTTP al puerto 8000 /mcp. Dentro de la VM de Windows 11 ARM en UTM, la petición pasa la regla del Firewall de Windows para TCP 8000 y llega a windows-mcp serve, que controla el escritorio de Windows. La tarea programada windows-mcp-server lo arranca al iniciar sesión. Un curl que devuelve 400 Missing session ID demuestra que el Mac lo alcanza.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## Respuesta corta

En la VM de Windows, por este orden:

1. Pon la red de UTM en modo Shared Network y arranca Windows.
2. Instala uv: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"` y abre un PowerShell nuevo.
3. Lanza el servidor: `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Permite el puerto 8000 en el firewall (PowerShell como administrador).
5. Averigua la IP de la VM con `ipconfig` y ejecuta `curl -v http://<ip>:8000/mcp` en el Mac. Si responde `400 Bad Request: Missing session ID`, funciona.
6. Añade `http://<ip>:8000/mcp` a tu agente del Mac como servidor MCP por HTTP.
7. Ejecuta `windows-mcp install` para que arranque al iniciar sesión.

Lee la sección de seguridad antes del paso 3. Ese servidor no tiene autenticación.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Host | MacBook, macOS |
| Hipervisor | UTM, red en modo Shared Network |
| Invitado | Windows 11 ARM64 |
| IP del invitado | Una dirección del rango `192.168.x.x` (busca la tuya con `ipconfig`) |
| uv | 0.13.9, instalado con el instalador oficial de PowerShell |
| windows-mcp | 0.8.9 (depende de fastmcp) |
| Agente en el Mac | Claude Code, con el servidor llamado `windows-vm` |

El proyecto dice que Windows-MCP necesita Python 3.14 o superior. Yo lo corrí con Python 3.12 a través de uv y funcionó, así que tómalo como un valor por defecto y no como un mínimo estricto en ARM64. En Windows x86 puede que te salga distinto.

## Paso 1: pon UTM en Shared Network

Shared Network es el modo que hay que usar. Según la documentación de UTM, el host enruta el tráfico y el invitado comparte red con el Mac, así que se ven entre sí sin configurar nada más. Abre los ajustes de la VM en UTM, entra en Network, elige Shared Network y arranca Windows. La mía ya estaba así, no toqué nada. Los otros modos y cuándo conviene cada uno están en [el post de automatización de pruebas con UTM](/blogs/utm-mcp-server-windows-test-automation).

## Paso 2: instala uv en Windows

En mi VM no estaba instalado `pip`, así que `pip install uv` falló con `The term 'pip' is not recognized`. No lo necesitas. Ejecuta el instalador oficial en PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Esta fue la salida:

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

Después abre una ventana nueva de PowerShell. Si no puedes, añade uv al PATH de la ventana actual:

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Paso 3: arranca el servidor (y esquiva los errores de compilación en ARM64)

El comando simple del README, `uvx windows-mcp serve`, no funcionó en mi VM. uv eligió Python 3.15, no encontró un paquete precompilado de `pyyaml` para Windows ARM64 y trató de compilarlo:

```text
Microsoft Visual C++ 14.0 or greater is required
```

Al fijar Python 3.12 se arregló `pyyaml`, pero entonces falló `cryptography` 50.0.2. Necesita Rust y el linker de MSVC, que una instalación limpia de Windows no trae (faltaba `link.exe`). Probé a instalar Visual Studio Build Tools con winget, pero solo instaló el lanzador, no la carga de trabajo de C++, así que el linker seguía sin aparecer. Ahí lo dejé. Lo que funcionó fue decirle a uv que no compile `cryptography` y use un paquete precompilado:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Deja esa ventana abierta. `--host 0.0.0.0` hace que el servidor escuche en todas las interfaces, que es lo que necesita el Mac. `--allow-insecure-remote` es la opción que mi versión exigía para escuchar en una dirección no local sin autenticación. No aparece en el README oficial, que documenta `--auth-key` en su lugar. Mira la sección de seguridad.

## Paso 4: abre el puerto 8000 en el Firewall de Windows

Si el Mac no consigue conectar, permite el puerto. En un PowerShell de administrador:

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Paso 5: compruébalo desde el Mac

Saca la IP del invitado con `ipconfig` en Windows (la línea IPv4). Con la red Shared Network de UTM, la mía estaba en el rango `192.168.x.x`. Luego, en el Mac:

```bash
curl -v http://<vm-ip>:8000/mcp
```

Salida esperada (recortada):

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Ese error es buena señal. Un GET simple no es una petición MCP válida, así que el servidor lo rechaza, y eso demuestra que el Mac llegó hasta él. Si `curl` se queda colgado, el servidor no está corriendo o el firewall lo bloquea. Mira la sección de problemas frecuentes.

## Paso 6: conecta tu agente del Mac

Añade la VM como servidor MCP por HTTP. En Claude Code, según su documentación:

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

O en `.mcp.json`:

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

Otros clientes usan otra clave para el transporte, pero lo importante es la URL. Ejecuta `/mcp` en Claude Code para ver si el servidor está conectado.

### Qué herramientas recibe el agente

El README oficial lista 21 herramientas, entre ellas `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` y `Registry`. `Snapshot` devuelve una descripción de la interfaz sobre la que el agente puede actuar. `PowerShell` y `Registry` son las peligrosas. El README dice que puedes restringir la lista con `--exclude-tools`. Yo no he probado esa opción.

## Paso 7: arráncalo al iniciar sesión

No quería tener una ventana de PowerShell abierta para siempre. Windows-MCP trae un comando `install` que crea una tarea programada por usuario llamada `windows-mcp-server`. Ejecuté esto:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

En el primer intento incluí `--allow-insecure-remote` y `install` rechazó esa opción, así que no la pongas. Funcionó sin ella y la comprobación con curl devolvió el mismo 400. Se crearon:

- la tarea programada `windows-mcp-server`
- un script de arranque en `C:\Users\<user>\.windows-mcp\start-server.cmd`
- los logs `server.log` y `server.error.log` en la misma carpeta

Para comprobarlo y gestionarlo:

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Para quitarlo, ejecuta el mismo `uvx ... windows-mcp uninstall`. Una tarea que arranca al iniciar sesión solo se ejecuta cuando alguien inicia sesión, así que en una VM de pruebas desatendida también necesitas que Windows entre solo. Eso no lo he configurado.

## Problemas frecuentes

| Qué ves | Causa | Solución |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python y pip no están instalados | Olvídate de pip. Usa el instalador de uv para PowerShell. |
| `uv` no se encuentra justo después de instalar | El instalador cambió el PATH pero la consola abierta no lo recargó | Abre un PowerShell nuevo o define `$env:Path` como arriba. |
| `Microsoft Visual C++ 14.0 or greater is required` al compilar `pyyaml` | uv eligió Python 3.15, que no tiene paquete precompilado para ARM64 | Añade `--python 3.12`. |
| Falla la compilación de `cryptography` 50.0.2, maturin, falta `link.exe` | Windows no tiene Rust ni el toolchain de MSVC | Añade `--no-build-package cryptography`. |
| `curl` desde el Mac se cuelga | El servidor no corre o el puerto 8000 está bloqueado | Revisa la ventana del servidor y añade la regla de firewall. |
| `400 Bad Request: Missing session ID` | No es un error. Un GET simple no es una llamada MCP válida | Conéctate con un cliente MCP. |
| `install` rechaza `--allow-insecure-remote` | En mi versión, esa opción solo vale para `serve` | Quítala del comando `install`. |

## Seguridad

`--allow-insecure-remote` significa que cualquiera que llegue al puerto 8000 puede controlar la VM sin contraseña. Eso incluye hacer clic, escribir, leer la pantalla y, si la herramienta está activa, ejecutar PowerShell. Trátalo como si dejaras un escritorio remoto abierto.

Lo que hago yo y lo que te recomiendo:

- Deja la VM en la red Shared Network de UTM. No redirijas el puerto 8000 por un router ni por un túnel.
- Usa un usuario de Windows desechable, sin cuentas personales, sesiones de navegador ni secretos.
- Haz un snapshot de UTM antes de cada ejecución del agente para poder volver atrás.
- El proyecto documenta `--auth-key` (un token bearer), `--ip-allowlist`, `--tools` y `--exclude-tools`. Lo sé por el README, no los he probado, así que pruébalos antes de fiarte. Ojo: el README no documenta ninguna opción de autenticación para `install`.
- Para pararlo: `Stop-ScheduledTask -TaskName "windows-mcp-server"`, o ejecuta `windows-mcp uninstall`, y cierra la regla del firewall con `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`.

## Pruébalo con un agente

Pega esto en tu agente del Mac cuando el servidor esté conectado. Usa el nombre real de la app y un snapshot al que puedas volver.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Si una ejecución falla, una grabación de pantalla del paso que falla te ahorra muchas explicaciones. [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA que se conecta a servidores MCP, así que puedes recortar ese clip sin salir de tu flujo con el agente.

## Preguntas frecuentes

### ¿Qué es un servidor Windows MCP?

Es un programa que corre en Windows y expone acciones del escritorio, como capturas de pantalla, clics, escribir y abrir apps, como herramientas MCP. Un agente en otra máquina las llama por stdio o por HTTP.

### ¿Puedo correrlo en un Mac sin VM?

No. Controla el escritorio de Windows en el que corre, así que necesita Windows. En Apple Silicon eso significa una VM como UTM, o un PC con Windows aparte.

### ¿Tengo que instalar Python?

Yo no. uv descargó Python 3.12 bajo demanda cuando le pasé `--python 3.12`. Nunca instalé Python ni pip a mano.

### ¿Por qué falló la compilación del servidor en mi VM ARM64?

Algunas dependencias, `pyyaml` y `cryptography` en mi caso, no tenían paquete precompilado para Windows ARM64 con la versión de Python que eligió uv, así que uv intentó compilarlas sin un toolchain de C++. Fija Python 3.12 y usa `--no-build-package cryptography`.

### ¿Es seguro `--allow-insecure-remote`?

Solo en una red aislada y con una VM desechable. Quita la autenticación. Si necesitas algo más, usa `--auth-key` y comprueba antes que funciona.

## Siguientes pasos

UTM te da modos de red, snapshots y control por línea de comandos que importan cuando lanzas pruebas de forma programada. Eso está en [Cómo usar un servidor UTM MCP para automatizar pruebas en Windows](/blogs/utm-mcp-server-windows-test-automation). Para reiniciar el servidor o leer sus logs sin abrir la ventana de la VM, configura [SSH a la VM de Windows](/blogs/ssh-into-windows-vm-from-mac). Y lo mismo para otros invitados: [macOS](/blogs/macos-mcp-server-computer-use) y [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
