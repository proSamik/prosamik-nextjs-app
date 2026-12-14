---
title: Cómo configurar un servidor MCP de macOS para que una IA use tu Mac
seoTitle: Cómo configurar un servidor MCP de macOS con IA
description: Instala un servidor MCP de macOS, da permisos de Accesibilidad y Grabación de pantalla, conéctalo a Claude Code o Cursor y mira si cabe en una app Electron.
category: Servidores MCP
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: servidor mcp macos
keywords: [servidor mcp para mac, computer use macos mcp, mcp server para mac, api de accesibilidad macos mcp, peekaboo mcp, servidor mcp en electron]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip es un editor de vídeo con IA que se conecta a servidores MCP y tiene app para macOS, así que puedes convertir la grabación de pantalla de un agente en una demo o un clip de bug limpios.
rankizzBlurb: Rankizz rastrea palabras clave y te dice si una guía como esta posiciona y la citan los buscadores con IA, desde una app web, una API REST y MCP.
---

Al terminar esta guía tendrás un servidor MCP de macOS funcionando en tu Mac, con los permisos de privacidad correctos y conectado a Claude Code o Cursor, para que un agente pueda ver la pantalla, hacer clic, escribir e inspeccionar la interfaz de las apps. También sabrás dónde dejan de funcionar estos servidores y si puedes meter uno dentro de una app Electron.

Una aclaración sobre las fuentes. Todavía no he probado esta configuración exacta. Los comandos de abajo salen del README de cada proyecto, revisados el 2026-11-17. Donde la documentación oficial no decía nada, lo aviso.

![Diagrama: Claude Code o Cursor habla MCP por stdio con el servidor macos-mcp, iniciado con uvx macos-mcp serve. Dentro de un recuadro TCC, con permisos dados a la app que lo lanza, como Terminal o Cursor, el servidor usa Accessibility para hacer clic, escribir y leer el árbol de UI, y Screen Recording para las capturas, y así controla apps del Mac como TextEdit y Finder. Una flecha "blocked" apunta a los campos de contraseña y los diálogos de autenticación que no puede manejar. Prueba con un usuario desechable o una VM.](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## Respuesta rápida

Un servidor MCP de macOS es un proceso local que le da a un agente de IA herramientas de escritorio (captura de pantalla, clic, escribir, leer el árbol de accesibilidad) a través del Model Context Protocol. El camino más corto:

1. Instala `uv` y Python 3.11 o superior.
2. Registra el servidor: `claude mcp add macos-mcp -- uvx macos-mcp serve`.
3. Abre Ajustes del Sistema > Privacidad y seguridad y activa **Accesibilidad** y **Grabación de pantalla** para la app que lanza el servidor (tu terminal, Cursor o VS Code).
4. Reinicia esa app y pídele al agente que haga una captura de pantalla y liste las ventanas abiertas.
5. Para cualquier cosa más allá de una primera prueba, usa un usuario de macOS desechable o una VM.

El paso 2 sale del comando stdio del repositorio (`uvx macos-mcp serve`). El README da una entrada JSON para Claude Desktop, no una para Claude Code.

## Qué hace un servidor MCP de macOS

Le expone al agente un conjunto pequeño de herramientas de escritorio. La mayoría hacen tres cosas: mirar (capturas y árbol de accesibilidad), actuar (ratón, teclado, control de apps y ventanas) y automatizar con scripts (shell o AppleScript).

Debajo hay dos APIs. La **API de Accesibilidad** deja que un proceso lea elementos de la interfaz y envíe entrada, y macOS la protege con el permiso de Accesibilidad. La **captura de pantalla** se protege con Grabación de pantalla. Las dos las aplica TCC, el sistema de Transparencia, Consentimiento y Control de Apple, y por eso macOS te pide aprobación la primera vez que se ejecuta una herramienta.

Los servidores basados en accesibilidad son más fiables que los que solo usan capturas. Un agente puede pulsar el botón llamado "Guardar" en vez de adivinar coordenadas de píxeles.

## Elige un servidor MCP de macOS

No hay un estándar único. Estas son las opciones reales que pude confirmar en sus repositorios, cada una con un alcance distinto.

| Servidor | Enfoque | Instalación (según el repositorio) | Notas |
|---|---|---|---|
| Microsoft Hybrid Computer Use (`microsoft/Hybrid-Computer-Use`) | Multiplataforma; AXUIElement y ScreenCaptureKit en macOS | Servidor `computer-use`, se inicia con `computer-use mcp` | MIT. Expone dos herramientas, `AX` y `GUI`. La guía de configuración es `docs/MCP.md`; no pude confirmar los pasos de permisos de macOS ahí |
| CursorTouch `MacOS-MCP` | API de Accesibilidad | `uvx macos-mcp serve` | Python 3.11+ y uv. Incluye Snapshot, Click, Type, Scroll, Shortcut, App y Shell. Soporta stdio, SSE y HTTP streamable |
| `macos-computer-use-mcp` (PyPI) | Capturas, entrada, árbol de accesibilidad, OCR y herramientas por app | `pip install macos-computer-use-mcp` | Python 3.12+. 146 herramientas en la v0.2.0. Si faltan permisos el servidor arranca igual; las herramientas devuelven errores |
| Peekaboo (`steipete/Peekaboo`) | Captura de pantalla más Accesibilidad; también CLI y app de Mac | `brew install openclaw/tap/peekaboo` o el paquete npm `@steipete/peekaboo` (Node 22+) | MIT. El MCP expone las mismas herramientas que la CLI. La configuración está en `docs/MCP.md` |
| Servidores de AppleScript / osascript | Scripting mediante Automatización de apps | varía | Buenos para apps con scripting como Notas o Finder. Flojos con apps sin diccionario de scripting |

La aportación de Apple es la base, no un servidor: la API de Accesibilidad, ScreenCaptureKit, AppleScript y el sistema de permisos. No encontré ningún servidor MCP oficial de Apple que recomendar.

Para probar apps, empieza con uno basado en accesibilidad (`macos-mcp` o Hybrid Computer Use). Usa uno centrado en capturas solo cuando la app exponga pocos datos de accesibilidad.

## Instala el servidor

Instala uv primero si no lo tienes y ejecuta el servidor una vez para comprobar que arranca.

```bash
brew install uv
uvx macos-mcp serve
```

Deberías ver el proceso arrancar y quedarse esperando en stdin. Desde la v0.3.10, el README dice que al iniciar el servidor macOS pide el consentimiento de Accesibilidad. Pulsa Ctrl+C para pararlo.

Para ejecutarlo como servicio en segundo plano que arranque al iniciar sesión, el repositorio documenta:

```bash
macos-mcp install
macos-mcp uninstall
```

Para servirlo por HTTP en localhost en vez de stdio:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Deja `--host localhost`. No lo enlaces a tu red local.

## Da permisos de Accesibilidad y Grabación de pantalla

Abre Ajustes del Sistema > Privacidad y seguridad y activa dos entradas para la app que lanza el servidor.

- **Accesibilidad**: ratón, teclado e inspección de la interfaz.
- **Grabación de pantalla**: capturas.

macOS asigna el permiso a la app que inició el proceso, no al script de Python. Si Claude Code corre dentro de Terminal, dáselo a Terminal. Si corre dentro de Cursor, dáselo a Cursor. El README también menciona Python y uv para Accesibilidad. Cierra y vuelve a abrir la app después de darlos; macOS suele necesitar reiniciar el proceso para aplicar el permiso nuevo.

Si no tienes claro qué pasó, el comando para resetear es `tccutil reset ScreenCapture` (y `tccutil reset Accessibility`). Solo borra los avisos para que macOS vuelva a preguntar. No concede ningún permiso.

## Conéctalo a Claude Code o Cursor

Claude Code lo resuelve con un comando de una línea. Usa `--scope user` para tenerlo en todos los proyectos.

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor y Claude Desktop usan JSON. El README da esta entrada para Claude Desktop (`~/Library/Application Support/Claude/claude_desktop_config.json`); Cursor lee la misma estructura `mcpServers` desde su archivo de ajustes de MCP.

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

Reinicia el cliente después de editar. Deberías ver `macos-mcp` como conectado.

Si además controlas una VM de Windows, ponle a cada entrada el nombre de su destino, como `macos-local` y `windows-vm`, para que el agente elija la correcta. La parte de Windows está en [cómo ejecutar Windows-MCP en una VM de UTM](/blogs/windows-mcp-server-for-mac-utm-vm) y la de Linux en [control de escritorio Linux con MCP](/blogs/linux-mcp-server-ubuntu-desktop-control).

## Pruébalo con un agente

Empieza con peticiones de solo lectura y luego una acción inofensiva. Pega esto:

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

Deberías recibir la descripción de la captura, una lista de ventanas y TextEdit con tu texto. Si la captura sale vacía o la herramienta da error, ve a Solución de problemas.

Si quieres revisar o compartir la ejecución, [Subclip](subclip:inline-test-recording) es un editor de vídeo con IA que se conecta a servidores MCP y tiene app para macOS, ideal para recortar una grabación de pantalla en un clip corto.

## Qué puede y qué no puede hacer un agente

Un agente maneja casi toda la interfaz normal de las apps: menús, botones, campos de texto, gestión de ventanas, portapapeles y apps con scripting. Se atasca en sitios concretos.

- **Campos de entrada seguros.** Los campos de contraseña activan la entrada segura de eventos y macOS bloquea ahí las pulsaciones sintéticas. El README de `macos-mcp` es claro: "Some specialized input fields may not properly receive keystrokes."
- **Diálogos de autenticación del sistema.** El mismo README dice que "Cannot interact with system authentication dialogs." Se ejecutan en un contexto protegido. Tiene que hacer clic una persona.
- **Apps poco accesibles.** Las apps con interfaz dibujada a medida exponen poco a la API de Accesibilidad, así que el agente vuelve a capturas y coordenadas.
- **Otros permisos.** `macos-computer-use-mcp` también pide Automatización (control por AppleScript de Calendario, Notas, Mail y similares) y Acceso total al disco para las herramientas de archivos. Da solo lo que necesites.

## Meter un servidor MCP de macOS dentro de una app Electron

Sí, puedes distribuir un servidor MCP dentro de una app Electron para que se instale en el escritorio del usuario, pero haz uno acotado a tu propia app en vez de uno que lo controle todo. Así funciona.

1. El proceso principal de Electron lanza un servidor MCP incluido como proceso hijo. El servidor habla stdio, o HTTP solo en `127.0.0.1`.
2. El cliente MCP del usuario (Claude, Cursor, VS Code) se conecta. Con stdio, el cliente lanza el binario; con HTTP, el usuario añade la URL local.
3. Las herramientas que expones son específicas de tu app, como `myapp.get_ui_tree`, `myapp.click_element` y `myapp.get_logs`, no "haz clic en cualquier parte de la pantalla".

Los permisos son lo delicado. TCC liga el permiso a la firma de código, el identificador de bundle y la ruta de la app. Si la app no está firmada o cambia su identidad, macOS la trata como una app nueva y vuelve a preguntar. Las fuentes que encontré dicen que los procesos hijos suelen heredar el proceso responsable, pero la cadena puede romperse, y el ID de bundle por defecto del helper de Electron es genérico. Son reportes de foros y de issue trackers, así que pruébalo tú mismo.

Para que funcione en la práctica:

- Firma con una identidad Developer ID estable y **notariza** la app. Mantén el ID de bundle igual entre actualizaciones.
- Añade una pantalla de primer uso que explique por qué necesitas Accesibilidad y Grabación de pantalla antes de que macOS muestre su aviso.
- Si tus herramientas solo inspeccionan la interfaz de tu propia app, quizá no necesites ninguno de los dos permisos. Prefiere hooks dentro de la app (tu propio renderer, el protocolo de DevTools o un puente IPC) al control a nivel de sistema.
- Nunca incluyas a escondidas un servidor genérico de computer use. Eso le entrega a cada agente conectado todo el Mac del usuario.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| La captura sale en blanco o la herramienta da error | Grabación de pantalla no concedida a la app que lanza el servidor | Actívala en Privacidad y seguridad, cierra y vuelve a abrir la app |
| Los clics y el teclado no hacen nada | Accesibilidad no concedida | Activa Accesibilidad para la terminal o el editor, y para Python/uv según el README, y reinícialo |
| `permission_denied` (Hybrid Computer Use) | Falta un permiso del sistema | El repositorio dice: "Restore the operating-system permission and restart the provider." |
| La comprobación de permisos falla aunque el proceso padre ya tiene acceso | Comprobación espuria en `macos-mcp` | Define `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (la baja a una advertencia) |
| Escribe pero no aparece nada en un campo | Campo de entrada seguro o especializado | Escríbelo tú, o usa un campo no seguro para la prueba |
| No se puede hacer clic en un aviso de autenticación | "Cannot interact with system authentication dialogs" | Apruébalo a mano |
| El servidor no arranca | Python o uv demasiado antiguos | `macos-mcp` necesita Python 3.11+, `macos-computer-use-mcp` necesita 3.12+ |
| Los avisos de permisos vuelven tras actualizar | El permiso estaba ligado a una ruta o firma de binario que cambió | Usa una app firmada y estable, o vuelve a conceder el permiso |

## Seguridad

Un servidor MCP de macOS es control total del escritorio. Todo lo que el agente ve, lo puede pulsar, así que trátalo como darle tu teclado a otra persona.

- Usa otro usuario de macOS, o mejor una VM, para las ejecuciones del agente. Mira [UTM para automatizar pruebas en macOS](/blogs/utm-mcp-server-macos-test-automation).
- Cierra gestores de contraseñas, pestañas del banco y apps de chat antes de empezar.
- Da los permisos mínimos. Salta Acceso total al disco y Automatización salvo que una herramienta los necesite.
- Desactiva las herramientas de shell o AppleScript arbitrario si solo necesitas acciones de interfaz.
- Enlaza los transportes HTTP a `localhost` y nunca expongas el puerto.
- Para el servidor cuando termines y desinstala el servicio de launchd si instalaste uno.
- Revisa lo que el agente planea hacer antes de aprobar pasos destructivos.

## Preguntas frecuentes

### ¿Qué es un servidor MCP de macOS?
Es un programa local que expone acciones del escritorio del Mac (capturas, clics, escribir, árbol de accesibilidad, AppleScript) a un agente de IA mediante el Model Context Protocol. El agente llama a esas herramientas en vez de ti.

### ¿Qué permisos necesita un servidor MCP de macOS?
Accesibilidad para la entrada y la inspección de la interfaz, y Grabación de pantalla para las capturas. Algunos servidores también usan Automatización para AppleScript y Acceso total al disco para las herramientas de archivos. Dáselos a la app que lanza el servidor.

### ¿Puede un agente escribir en campos de contraseña?
Por lo general no. Los campos de entrada seguros bloquean las pulsaciones sintéticas, y estos servidores no pueden manejar los diálogos de autenticación del sistema. Los tiene que completar una persona.

### ¿Puedo meter un servidor MCP de macOS dentro de una app Electron?
Sí. Lánzalo como proceso hijo por stdio o HTTP en localhost, firma y notariza la app, y expón solo herramientas de tu propia app. Los avisos de permisos se asocian a la identidad firmada de tu app, así que mantenla estable.

### ¿Es seguro ejecutar un servidor MCP de macOS en mi Mac principal?
Es arriesgado. El agente puede actuar como tú en cualquier app abierta. Usa un usuario desechable o una VM para probar.

## Siguientes pasos

Ejecuta el mismo agente contra un invitado desechable, que es el patrón más seguro: [UTM para automatizar pruebas en macOS](/blogs/utm-mcp-server-macos-test-automation) y la versión pensada para CI en [servidores MCP de máquinas virtuales para macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Si publicas una guía como esta, [Rankizz](rankizz:inline-guide-tracking) puede rastrear si posiciona para términos como "macos mcp" y si la citan los buscadores con IA.
