---
title: Cómo usar un servidor MCP en UTM para automatizar tests de apps en macOS
seoTitle: UTM MCP server para automatizar tests en macOS
description: Ejecuta macOS en UTM, activa SSH, instala dentro un servidor MCP para macOS, da los permisos una vez a mano y lanza tests de apps desde el agente de tu host.
category: Automatización de pruebas con VM
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm macos vm, máquina virtual macos en mac, utm macos invitado, macos mcp en vm, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip es un editor de vídeo con IA que puede conectar servidores MCP y tiene app para macOS, útil si quieres convertir la grabación de un test del agente en un clip corto del paso que falla.
rankizzBlurb: Rankizz te ayuda a ver si una guía técnica posiciona para búsquedas como "utm macos vm" y cómo la citan los buscadores con IA, desde la web, la API REST y MCP.
---

En esta guía te cuento cómo ejecutar macOS dentro de UTM en un Mac con Apple Silicon, instalar un servidor MCP para macOS en ese invitado y dejar que un agente de tu host pruebe una app ahí dentro. El agente hace clic en un macOS desechable, no en tu escritorio real.

Todavía no he probado esta configuración exacta. Los detalles de UTM, Apple y el servidor MCP salen de la documentación oficial, revisada el 2026-11-17. Lo que sí probé fue la versión para Windows (host macOS, UTM, invitado Windows 11 ARM64), y la conexión entre host e invitado funciona con la misma idea. Esa historia está en [UTM MCP server para automatizar tests en Windows](/blogs/utm-mcp-server-windows-test-automation).

![Diagrama: seis pasos convierten un invitado macOS en UTM en una VM lista para el agente. Crea una VM con Virtualization para macOS 12+, añade un usuario desechable con Remote Login y arranca macos-mcp por SSH en localhost. Concede Accessibility y Screen Recording una vez en la interfaz gráfica del invitado, porque por SSH no se puede. Haz un snapshot o un clon como copia maestra, abre un túnel al puerto 8000 desde el host y añade macos-vm a Claude Code.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## Respuesta corta

1. Crea una VM de macOS en UTM (Virtualization, macOS 12+) y deja que descargue el IPSW más reciente.
2. Termina la instalación, crea un usuario desechable y activa **Sesión remota** (Remote Login) en Ajustes del Sistema > General > Compartir.
3. Busca la IP del invitado (red compartida, normalmente `192.168.x.x`) y entra por SSH desde el host.
4. Instala `uv` en el invitado y ejecuta `uvx macos-mcp serve`.
5. En la interfaz gráfica del propio invitado, da permisos de **Accesibilidad** y **Grabación de pantalla** a la app que lanza el servidor. Este paso no se puede saltar ni hacer por SSH.
6. Haz un snapshot de la VM, registra el servidor en el agente de tu host y lanza un prompt de prueba.

## Qué necesitas

| Elemento | Requisito |
|---|---|
| Host | Mac con Apple Silicon. Según la documentación de UTM, los invitados macOS necesitan un host Apple Silicon con macOS 12 o superior |
| Hipervisor | UTM, con el backend Apple Virtualization (los invitados macOS no se emulan) |
| Invitado | macOS, que UTM descarga como IPSW |
| Disco | Cuenta con decenas de GB. Una imagen base de macOS en Tart ocupa unos 25 GB, una buena referencia |
| Servidor MCP en el invitado | `macos-mcp` (CursorTouch). Necesita Python 3.11+ y uv |
| Cliente en el host | Claude Code o Cursor |

Mira los límites antes de comprometerte:

- **Dos VM a la vez.** La licencia de Apple permite hasta dos copias adicionales de macOS por Mac para desarrollo y pruebas. Un ingeniero de DTS de Apple cuenta en los foros de desarrolladores que el framework Virtualization impone un tope de dos VM de macOS, y que la tercera no arranca. No he comprobado yo mismo el texto actual de la licencia.
- **Limitaciones de UTM según la versión.** Según la documentación de UTM para invitados macOS: compartir el portapapeles necesita macOS 15+, la resolución dinámica de pantalla 14+, guardar estados 14+, y los snapshots y el modo desechable macOS 27+. Si tu host es más antiguo, usa clones.
- **Sin verificar:** el GPU passthrough (asume que no hay; el invitado usa gráficos paravirtualizados de Apple) y cómo se comporta el inicio de sesión de iCloud en invitados. Prueba con una cuenta local y salta el Apple ID.

## Crea la VM de macOS en UTM

Créala con la opción Virtualization, no con Emulate. En UTM, elige Create a New Virtual Machine, luego Virtualization y después macOS 12+. Si no aparece ninguna de las dos opciones, UTM te avisa de que tu sistema no admite invitados macOS.

Si no eliges un IPSW, UTM descarga automáticamente el macOS compatible más reciente, y la documentación lo recomienda. Puedes usar un IPSW de una web de terceros, pero UTM no garantiza esos archivos.

Ajusta la memoria y la CPU, arranca la VM y recorre la instalación de macOS. Deberías acabar en un escritorio. Crea un usuario desechable (por ejemplo `testuser`) y salta el Apple ID.

## Activa Sesión remota y busca la IP

Sesión remota (Remote Login) es el servidor SSH de macOS. Actívala en el invitado y entra por SSH desde el host para poder ejecutar comandos sin hacer clic.

En el invitado: Ajustes del Sistema > General > Compartir > Sesión remota, actívala y permite a tu usuario de pruebas.

Busca la dirección en la terminal del invitado:

```bash
ipconfig getifaddr en0
```

En la red compartida que usa UTM, los invitados suelen caer en `192.168.x.x`. Después, desde el host:

```bash
ssh testuser@<vm-ip>
```

Tras aceptar la clave del host, deberías ver un prompt de shell. Copia tu clave para que el agente no necesite contraseña:

```bash
ssh-copy-id testuser@<vm-ip>
```

Como referencia, los equivalentes para Windows y Linux están en [conectarse por SSH a una VM de Windows desde Mac](/blogs/ssh-into-windows-vm-from-mac) y [conectarse por SSH a una VM de Linux desde Mac](/blogs/ssh-into-linux-vm-from-mac).

## Instala un servidor MCP para macOS en el invitado

Instala uv y ejecuta primero el servidor por stdio para confirmar que arranca. Estos comandos salen del README de `macos-mcp`.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

Deberías ver que el proceso arranca y se queda esperando. Para que el host pueda llegar a él, sírvelo por streamable HTTP en el loopback del invitado:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Déjalo en `localhost` y accede a través de un túnel SSH desde el host, en vez de exponer el puerto 8000 a la red:

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

Luego, en el host, comprueba el endpoint. Con Windows-MCP, `curl -v http://<ip>:8000/mcp` devolvió `400 Bad Request: Missing session ID`, lo que demostraba que el endpoint era accesible. Espero un 4xx parecido en un endpoint MCP con streamable HTTP, pero no he visto la respuesta exacta de `macos-mcp`.

```bash
curl -v http://localhost:8000/mcp
```

## Da permisos de Accesibilidad y Grabación de pantalla una sola vez, en la GUI

Aquí está el truco de verdad. macOS no deja que un script conceda estos dos permisos, así que los das una vez desde el escritorio gráfico del invitado.

Abre la ventana de la VM en UTM (o comparte pantalla con ella), ve a Ajustes del Sistema > Privacidad y seguridad y activa:

- **Accesibilidad** para la app que lanza el servidor (Terminal si lo arrancas desde ahí, más Python y uv según el README oficial).
- **Grabación de pantalla** para esa misma app.

Reinicia la terminal después de darlos. Según el repositorio, al arrancar `macos-mcp` v0.3.10 o posterior se pide el consentimiento de Accesibilidad, así que el aviso aparece en la GUI del invitado, no en tu sesión SSH.

Por qué es un fastidio en entornos sin pantalla: los permisos de TCC viven en una base de datos protegida. Las herramientas empresariales pueden preaprobar algunos permisos con un perfil de gestión, pero las fuentes que encontré dicen que la Grabación de pantalla, en general, no se puede conceder en silencio así y requiere la aprobación del usuario. Una VM sin gestión de dispositivos no tiene ese camino. No encontré ninguna forma soportada de conceder ninguno de los dos permisos por línea de comandos, así que cuenta con una pasada manual por imagen de VM. `tccutil reset` solo borra permisos, no los añade.

Una vez concedidos, haz un snapshot o un clon de la VM para no repetirlo. En el siguiente post hablo de las [imágenes base (golden images) en distintos hipervisores](/blogs/virtual-machine-mcp-server-macos-test-automation).

## Haz un snapshot o un clon de la VM

Haz un snapshot cuando los permisos ya estén dados y el invitado esté en reposo. La documentación de UTM para invitados macOS indica que los snapshots y el modo desechable solo se admiten desde macOS 27, así que en hosts anteriores clona la VM desde el menú VM de UTM. Usa el clon para las ejecuciones y guarda el original como copia base.

## Lanza un test de una app de macOS desde el agente del host

Registra el endpoint del túnel en tu cliente del host, con un nombre que diga qué controla. El mío para Windows es `windows-vm`; aquí usa `macos-vm`.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

La opción `--transport http` es la forma estándar de Claude Code de añadir un servidor MCP por HTTP; la URL es el túnel de antes. Después, dale al agente un test acotado:

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

Deberías ver cómo la app se abre dentro de la ventana de la VM mientras tu host sigue intacto. Si quieres la ejecución en vídeo, [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA que puede conectar servidores MCP y tiene app para macOS, así que una grabación de la ventana de UTM puede acabar siendo un clip corto del paso que falla.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| No aparece la opción "Virtualization" ni "macOS 12+" en UTM | El host no es Apple Silicon o es demasiado antiguo | Según la documentación de UTM: usa un Mac con Apple Silicon y macOS 12+ |
| La tercera VM de macOS no arranca | Tope de dos VM en el framework Virtualization | Para antes otra VM de macOS |
| `ssh: connect to host ... port 22: Connection refused` | Sesión remota desactivada | Actívala en Compartir dentro del invitado |
| `Permission denied (publickey,...)` | El usuario no tiene permiso o no se copió la clave | Permite al usuario en Sesión remota y ejecuta `ssh-copy-id` |
| Captura de pantalla en blanco | Falta el permiso de Grabación de pantalla en el invitado | Concédelo en la GUI del invitado y reinicia la terminal |
| Los clics no hacen nada | Falta el permiso de Accesibilidad | Concédelo a Terminal, Python y uv |
| La comprobación de permisos falla sin motivo | El proceso padre ya tiene acceso | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (README) |
| `curl: (7) Failed to connect to localhost port 8000` | El túnel o el servidor no están en marcha | Arranca el servidor y luego el túnel `ssh -L` |
| No hay snapshots | UTM los admite solo desde macOS 27 | Clona la VM |

## Seguridad

La VM es el límite de seguridad, así que mantenla así. Un agente con Accesibilidad y Grabación de pantalla controla todo lo que hay en ese invitado.

- Haz un snapshot o un clon antes de cada ejecución y descártalo al terminar.
- Usa un usuario local desechable. No inicies sesión con tu Apple ID ni añadas cuentas reales.
- No expongas nunca el puerto del MCP. Enlázalo a `localhost` en el invitado y usa un túnel SSH.
- No montes carpetas del host ni compartas el portapapeles si el test no lo necesita.
- Limita Sesión remota al usuario de pruebas, con autenticación por clave.
- Dile al agente que pare ante diálogos de contraseña o de autenticación. De todos modos, estos servidores no pueden manejarlos.

## Preguntas frecuentes

### ¿Puedo ejecutar una VM de macOS en UTM con Apple Silicon?
Sí. Elige Virtualization y macOS 12+ en el asistente de nueva VM. UTM puede descargar por ti el IPSW más reciente. El host tiene que ser Apple Silicon.

### ¿Cuántas VM de macOS puedo ejecutar a la vez?
Dos. La licencia de Apple permite dos copias adicionales por Mac para desarrollo y pruebas, y el framework Virtualization impone un tope estricto de dos, según un ingeniero de DTS de Apple en los foros de desarrolladores.

### ¿Puedo dar permisos de Accesibilidad y Grabación de pantalla por SSH?
No he encontrado ninguna forma soportada. Concédelos una vez en la GUI del invitado, en Privacidad y seguridad, y luego haz un snapshot o un clon de la VM para conservarlos.

### ¿UTM admite snapshots en invitados macOS?
Según la documentación de UTM, los snapshots y el modo desechable en invitados macOS requieren macOS 27 o posterior. En versiones anteriores puedes clonar la VM.

### ¿Debo exponer el puerto del MCP en la red de la VM?
No. Sírvelo en `localhost` dentro del invitado y haz un túnel con `ssh -L`. Cualquiera que llegue al puerto puede controlar la VM.

## Siguientes pasos

Prueba el mismo flujo con otros invitados: [Windows](/blogs/utm-mcp-server-windows-test-automation) y [Linux](/blogs/utm-mcp-server-linux-test-automation). Para la parte del host, mira [cómo configurar un servidor MCP para macOS](/blogs/macos-mcp-server-computer-use). Cuando publiques tu propio artículo, [Rankizz](rankizz:inline-guide-tracking) te dice si posiciona para "utm macos vm" y si lo citan los buscadores con IA.
