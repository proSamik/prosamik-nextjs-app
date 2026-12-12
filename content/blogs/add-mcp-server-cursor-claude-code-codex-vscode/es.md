---
title: Cómo añadir un botón Connect de un clic para Claude Code, Codex, Cursor y VS Code
seoTitle: Cómo añadir un servidor MCP a Cursor, Codex y VS Code en un clic
description: Dónde guardan Claude Code, Codex, Cursor, VS Code y Claude Desktop los servidores MCP, y cómo crear un botón Connect que fusiona, quita y prueba sin romper.
category: Servidores MCP
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: añadir servidor mcp a cursor
keywords: [añadir servidor mcp a cursor, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, instalar mcp en un clic, ubicación config servidor mcp mac, botón conectar servidor mcp, fusionar config mcp]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS y servidor MCP, así que un flujo Connect de un clic como este es cómo sus herramientas llegan a Claude Code y Cursor.
rankizzBlurb: Rankizz mide si tus guías de configuración de MCP posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para añadir un servidor MCP a Cursor, pon una entrada bajo `"mcpServers"` en `~/.cursor/mcp.json` (todos los proyectos) o en `.cursor/mcp.json` (un proyecto). Un servidor remoto necesita una `"url"` y, si usa token, `"headers"`. Claude Code, Codex, VS Code y Claude Desktop guardan la misma idea cada uno en un archivo y un formato distintos, y por eso vale la pena crear un botón "Connect" en tu app: un clic y la herramienta de IA del usuario ya puede usar tu servidor.

Esta guía repasa el archivo de configuración y el formato de cada herramienta (comprobados con su documentación) y luego enseña cómo un botón Connect puede escribirlos sin romper nada: fusionar en vez de sobrescribir, hacer copia de seguridad, rechazar archivos que no puede parsear, quitar limpio y probar con un handshake MCP real. El código es de [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app open source para Mac (AGPL-3.0), cuyo panel Settings, Agent hace esto con su servidor MCP integrado. Los archivos son `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`, `ConfigJSON.swift` y `Apps/MirrorHowlMac/AgentClientsView.swift`. En la [página del proyecto Mirror Howl](/projects/mirror-howl) tienes capturas, funciones y todas las descargas en un mismo sitio.

```app-card
mirror-howl
```

![La lista de dispositivos de Mirror Howl en un Mac: un iPhone emparejado compartiendo su pantalla, un iPad conectado y dos móviles Android realme narzo N53, uno sin conectar y otro compartiendo y mostrando su pantalla, cada uno con un interruptor Webcam, Start o Stop Sharing y Open, con Pair New Device y el engranaje de ajustes arriba.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagrama: Connect de un clic. Settings, Agent con Connect, Test, Remove y New Token va a cinco herramientas. Claude Code: ejecuta claude mcp add --transport http --scope user. Codex: ~/.codex/config.toml con una tabla [mcp_servers.mirror-howl] que tiene url y http_headers. Cursor: ~/.cursor/mcp.json con mcpServers, url y headers. VS Code: User/mcp.json con servers, type http, url y headers. Claude Desktop: claude_desktop_config.json con un puente npx mcp-remote por stdio. Cada escritura es segura: se conservan los demás servidores y claves, se guarda un .mirror-howl-backup, el archivo se reemplaza de forma atómica con modo 600 y nunca se escribe un JSON con comentarios. Test ejecuta initialize y tools/list con la URL y el token guardados.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## Respuesta rápida

Así se añade un servidor MCP remoto (HTTP) con bearer token a cada herramienta. Cambia `my-server`, la URL y `<token>`.

**Cursor**, `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**, el `mcp.json` de usuario (Paleta de comandos, **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**, `~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**, con su CLI (scope user = todos los proyectos):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**, `~/Library/Application Support/Claude/claude_desktop_config.json`, a través del puente `mcp-remote`:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

Luego reinicia o recarga la herramienta (más abajo tienes los detalles de cada una).

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| App | Mirror Howl 0.4.0, servidor MCP en `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346 (conectado con el botón Connect) |
| Otras herramientas | Codex, Claude Desktop, Cursor y VS Code aparecen como Not connected en este Mac; sus formatos salen del código, de sus tests unitarios y de la documentación de cada herramienta |
| Marcadores | `<token>`, `my-server`, `MY_SERVER_AUTH` |

No pulsé Connect para Cursor, VS Code, Codex ni Claude Desktop en este Mac, porque eso cambiaría los archivos de configuración del propio usuario. Lo que cuento abajo de ellos sale del código fuente y de sus tests unitarios en `AgentClientsTests.swift`, que se ejecutan contra una carpeta home temporal.

## Dónde guarda cada herramienta los servidores MCP

| Herramienta | Archivo (macOS) | Clave de primer nivel | Entrada de servidor remoto | Recarga |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json` (global), `.cursor/mcp.json` (proyecto) | `mcpServers` | `url`, `headers` opcional | Settings, MCP; actívalo ahí si está apagado |
| VS Code | `mcp.json` de usuario (MCP: Open User Configuration), `.vscode/mcp.json` (workspace) | `servers` | `type: "http"`, `url`, `headers` opcional | MCP: List Servers, arráncalo |
| Codex | `~/.codex/config.toml` (o `$CODEX_HOME/config.toml`) | tablas `[mcp_servers.<name>]` | `url`, más `http_headers` o `bearer_token_env_var` | Sesión nueva; `/mcp` lo muestra |
| Claude Code | `~/.claude.json` (scope local y user), `.mcp.json` (scope project) | gestionado por `claude mcp` | `--transport http <name> <url> --header` | Sesión nueva; `/mcp` lo muestra |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | un comando (stdio); servidores remotos a través de un puente como `mcp-remote` | Salir y volver a abrir |

Notas de la documentación de cada herramienta, para que tu botón las cumpla:

- **Cursor**: la documentación dice que crees `~/.cursor/mcp.json` en tu carpeta home para tener las herramientas en todas partes, o `.cursor/mcp.json` en un proyecto. Los servidores remotos usan `url` con un objeto `headers` opcional.
- **VS Code**: el formato que gestiona el editor usa `"servers"`, con `"type": "http"`, `"url"` y `"headers"` opcional. **MCP: Open User Configuration** abre el `mcp.json` del perfil; en un Mac con el perfil por defecto es `~/Library/Application Support/Code/User/mcp.json`, que es donde escribe Mirror Howl. La documentación de MCP de VS Code cambia rápido: la referencia actual también describe archivos de configuración más nuevos de Copilot (`~/.copilot/mcp-config.json` y `.mcp.json`, que usan `mcpServers`) y dice que el harness local que lee `.vscode/mcp.json` está obsoleto para configuraciones nuevas de Copilot. Revisa la referencia actual antes de publicar.
- **Codex**: cada servidor es una tabla `[mcp_servers.<server-name>]`. Los servidores Streamable HTTP necesitan `url`; `bearer_token_env_var` indica una variable de entorno para el bearer token de `Authorization`, y `http_headers` guarda valores de header fijos. `CODEX_HOME` mueve toda la carpeta. `codex mcp add <name> --url <url>` añade uno desde la línea de comandos.
- **Claude Code**: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`. Los scopes local (el de por defecto) y user se guardan en `~/.claude.json`; el scope project va a `.mcp.json` en el proyecto. Expliqué los scopes en [claude mcp add y sus scopes](/blogs/claude-mcp-add-claude-code-scopes).
- **Claude Desktop**: el archivo de configuración es `~/Library/Application Support/Claude/claude_desktop_config.json` (Settings, Developer, Edit Config), con entradas `mcpServers` que arrancan comandos locales. Para un servidor remoto, el paquete `mcp-remote` hace de puente entre stdio y HTTP. Su README pone el header en una variable de entorno sin espacios alrededor de los dos puntos (`"Authorization:${AUTH_HEADER}"`), porque algunos clientes no escapan los espacios dentro de `args` al arrancar `npx`.

Para ver Codex más a fondo, lee [configurar un servidor MCP en Codex](/blogs/codex-mcp-server-setup).

## Cómo es el botón Connect

El panel Settings, Agent de Mirror Howl lista las cinco herramientas, cada una con su estado y un botón: **Connect** cuando no está conectada, **Test** y **Remove** cuando lo está, **Update** cuando el token guardado es viejo.

![El panel Settings, Agent de Mirror Howl: servidor MCP Running en http://127.0.0.1:48300/mcp; Connect AI tools con Claude Code Connected y los botones Test y Remove, y Codex, Claude Desktop, Cursor y VS Code Not connected con botones Connect; una nota que dice que Connect escribe este servidor y su token en los ajustes de la propia herramienta, conserva todo lo demás y guarda una copia de seguridad junto al archivo (.mirror-howl-backup), y que New Token actualiza todas las herramientas conectadas.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

Los estados de cada fila salen de una comprobación por herramienta:

| Estado | Significado | Botón |
|---|---|---|
| Connected | Existe una entrada para este servidor y tiene el token actual | Test, Remove |
| Connected, needs the new token | Existe una entrada con un token viejo | Update, Remove |
| Not connected | La herramienta está instalada, sin entrada | Connect |
| Not installed | No se encontró app, CLI ni carpeta de configuración | Connect (desactivado para Claude Code sin su CLI) |
| Config not readable | El archivo tiene comentarios o no es JSON válido | ninguno, más el error |

"Instalada" se detecta por herramienta: la CLI `claude` para Claude Code; `codex`, `Codex.app` o `~/.codex` para Codex; `Claude.app` o su carpeta de Application Support para Claude Desktop; `Cursor.app` o `~/.cursor` para Cursor; `Visual Studio Code.app` o `~/Library/Application Support/Code` para VS Code.

## Regla 1: encuentra "nuestra" entrada por nombre o por dirección

La gente añade servidores a mano con sus propios nombres. Si tu botón solo busca `my-server`, añadirá una segunda entrada junto a la entrada `phone` del usuario que apunta a la misma URL. Mirror Howl trata una entrada como suya cuando el nombre es uno de sus nombres conocidos o cuando el texto de la entrada apunta a su dirección local, en cualquier forma de escribir loopback:

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Al pulsar Connect, la primera entrada que coincide conserva su nombre y recibe la URL y el token nuevos; los duplicados se eliminan. El test unitario `anEntryUnderAnotherNameIsUpdatedNotDuplicated` empieza con dos entradas, `phone` (localhost, token viejo) y `mirror_howl`, y termina con una sola, `phone`, con el token actual.

La misma comprobación alimenta "Connected, needs the new token": una entrada está al día solo si su texto contiene el token actual.

## Regla 2: fusiona, conserva el orden, conserva los números tal como están escritos

Un archivo de configuración es del usuario. Tu botón debería cambiar exactamente una entrada y dejar intacto cada byte que pueda. El `ConfigJSON` de Mirror Howl es un tipo JSON pequeño pensado para esto:

- Los objetos conservan el orden de sus claves (un array de pares, no un diccionario).
- Los números conservan su texto exacto, así que `1.50` sigue siendo `1.50` y `1e3` sigue siendo `1e3`.
- Es JSON estricto: un archivo con comentarios (JSONC) no se lee, y por tanto nunca se reescribe.
- La salida se formatea con dos espacios y un salto de línea final, como lo escriben estas herramientas.

El test unitario `cursorKeepsOtherServersAndSettingsInOrder` parte de este `~/.cursor/mcp.json`:

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Después de Connect, las claves de primer nivel siguen siendo `theme`, `mcpServers`, `zeta` en ese orden, los servidores son `other` y luego `mirror-howl`, `"timeout": 1.50` y `"zeta": 1e3` no cambian, y el archivo sigue parseando con el propio `JSONSerialization` de Apple. Después de Remove, `mcpServers` vuelve a tener solo `other`.

Con Codex se aplica la misma idea a TOML. Mirror Howl no parsea el archivo entero; busca las tablas `[mcp_servers.NAME]` (y sus subtablas, como `[mcp_servers.NAME.env]`) como rangos de líneas y solo toca esas. El test `codexTomlKeepsEverythingElse` usa este archivo:

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect añade este bloque al final y no toca nada de lo que hay encima (el test comprueba que el archivo nuevo empieza con el texto original):

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

Un token nuevo reemplaza el bloque en vez de añadir un segundo, y Remove devuelve el archivo original más un salto de línea final.

## Regla 3: haz copia de seguridad, escribe de forma atómica, conserva los permisos

Todas las escrituras pasan por una sola función:

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

De qué protege cada línea:

- **Configs con symlink** (repos de dotfiles): se escriben donde apunta el enlace, así que el enlace sobrevive.
- **Una copia de seguridad junto al archivo** (`mcp.json.mirror-howl-backup`) deja al usuario deshacerlo a mano.
- **El reemplazo atómico** hace que un crash nunca deje medio archivo.
- **Permisos:** un archivo existente conserva su modo; uno nuevo es `0600`, legible solo por su dueño, porque contiene un token. El test `vsCodeUsesServersWithTypeHTTP` comprueba que el modo del archivo nuevo es `0o600`.

## Regla 4: rechaza lo que no puedes leer

Los usuarios de VS Code suelen tener comentarios en `mcp.json`, y los ajustes de Cursor se pueden editar a mano. Si tu parser descarta los comentarios, acabas de borrar las notas del usuario. Mirror Howl prefiere negarse:

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

La fila muestra "Config not readable" y la sección Set up by hand tiene el JSON exacto para pegar. El test `aFileWithCommentsIsNeverWritten` comprueba que después el archivo es idéntico byte a byte y que no se creó ninguna copia de seguridad.

## Regla 5: deja que la CLI de la herramienta gestione su archivo

Claude Code guarda en `~/.claude.json` mucho más que servidores MCP, y reescribe ese archivo mientras se ejecuta. Por eso Mirror Howl nunca lo escribe directamente. Connect quita las entradas propias que haya en scope user con `claude mcp remove <name> --scope user` y luego ejecuta:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove ejecuta `claude mcp remove mirror-howl --scope user`. El estado se sigue leyendo de `~/.claude.json`. La CLI se busca en el `PATH` del shell de login (las apps abiertas desde el Finder no lo reciben), más las carpetas de instalación habituales como `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` y `/usr/local/bin`. Si no hay `claude`, la fila dice Not installed y Connect queda desactivado. En mi Mac, después de Connect:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## Regla 6: Claude Desktop necesita un puente

Claude Desktop arranca los servidores locales como comandos, así que un servidor HTTP necesita un puente stdio. Mirror Howl escribe una entrada `mcp-remote` con la ruta completa a `npx` que encontró, el header en una variable de entorno y sin espacio después de los dos puntos, como documenta `mcp-remote`:

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

Si no encuentra `npx`, la fila avisa: "Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first." (Claude Desktop arranca la conexión con Node.js y no se encontró; instala Node.js primero). Después de Connect, el usuario tiene que salir de Claude Desktop y volver a abrirlo.

## Regla 7: prueba con un handshake real, usando lo que se guardó

Un "Connected" en verde solo demuestra que se escribió un archivo. **Test** vuelve a leer la URL y el header `Authorization` de la propia configuración de la herramienta (la tabla TOML en Codex, los `args` y el `env` de `mcp-remote` en Claude Desktop, `url` y `headers` en el resto) y hace lo mismo que hará la herramienta:

1. `initialize` con la versión de protocolo `2025-06-18` y el nombre de cliente `mirror-howl-connection-test`.
2. `tools/list`, contando las herramientas.

Los mensajes que puede mostrar son concretos:

- "Works: Claude Code can use 29 Mirror Howl tools." (funciona: Claude Code puede usar 29 herramientas de Mirror Howl)
- "The saved token is old. Click Update to save the current one." (HTTP 401 o 403)
- "Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update."
- "Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again."
- "Not connected yet. Click Connect first."

Esto es lo que mostró Test en mi Mac. La línea de estado del propio servidor también detectó el cliente de prueba, "mirror-howl-connection-test connected, last tool: launch_app":

![El panel Settings, Agent de Mirror Howl después de pulsar Test para Claude Code: la línea del servidor dice mirror-howl-connection-test connected, last tool launch_app, y bajo Claude Code, Connected, el mensaje Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

Puedes hacer la misma comprobación a mano con `curl`. Sin token, el servidor responde 401 con un mensaje que le dice al usuario dónde encontrarlo:

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## Regla 8: rota los tokens en todas partes

Cuando el usuario pulsa **New Token** (o cambia el puerto), todas las herramientas que estaban conectadas con los valores viejos se vuelven a conectar con los nuevos, y su fila dice "Updated with the new token." Sin esto, rotar un token filtrado rompe en silencio todos los agentes. El test `codexTomlKeepsEverythingElse` comprueba que un token rotado reemplaza el bloque de Codex en vez de añadir un segundo.

## Regla 9: ofrece siempre "Set up by hand"

No todos los usuarios usan una de las cinco herramientas, y algunos tienen sus configuraciones en un repo. Debajo de los botones, Set up by hand tiene un selector (las cinco herramientas más "Other (stdio)") y el texto exacto para pegar. El token se oculta en pantalla como `<token>` hasta que pulsas **Show Token**, y **Copy** siempre copia el valor real. Para clientes que solo hablan stdio ofrece el proxy de Node sin dependencias del repositorio:

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

El README lo recoge todo en [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Crea el tuyo: una checklist

1. Una función por herramienta que devuelva la ruta de configuración, respetando overrides como `CODEX_HOME`.
2. Una comprobación de estado: instalada, conectada (por nombre o por dirección), al día (el token coincide), legible.
3. Connect: leer, parsear en modo estricto, actualizar la primera entrada que coincide o añadir una, eliminar duplicados, escribir con copia de seguridad, reemplazo atómico y permisos seguros.
4. Usar la CLI de la herramienta cuando es la dueña del archivo (Claude Code).
5. Remove: quitar todas tus entradas, nada más.
6. Test: volver a leer lo que se guardó, `initialize`, `tools/list`.
7. Volver a conectarlo todo cuando cambia el token o el puerto.
8. Tests unitarios contra una carpeta home temporal para cada formato, incluido un archivo con comentarios, un symlink y una entrada duplicada.
9. Un texto de configuración manual para todo lo demás.

## Solución de problemas

| Error o síntoma | Causa | Solución |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | JSONC o un error de sintaxis en la configuración | Pega la entrada de Set up by hand o quita los comentarios |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | No hay `claude` en el `PATH` de login ni en las carpetas habituales | Instala Claude Code y luego pulsa Refresh |
| `Claude Code could not add the server: ...` | La CLI devolvió un error | Ejecuta el mismo `claude mcp add` en Terminal para ver el mensaje completo |
| `The saved token is old. Click Update to save the current one.` | El token se reemplazó | Pulsa Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | No hay `npx` | Instala Node.js |
| La fila dice Connected pero la herramienta no muestra el servidor | La herramienta no se ha recargado | Sesión nueva de Claude Code o Codex; vuelve a abrir Claude Desktop; en Cursor, Settings, MCP; en VS Code, MCP: List Servers |
| `{"error":"Missing or wrong token. ..."}` desde `curl` | Falta el header `Authorization` o es incorrecto | Copia el token desde Settings, Agent |

## Seguridad

- **La configuración guarda un token.** Los archivos nuevos son `0600`. No hagas commit de `mcp.json`, `.mcp.json` ni `config.toml` con un token dentro; en archivos de proyecto, mejor variables de entorno (`bearer_token_env_var` en Codex, `${input:...}` o referencias a env donde la herramienta lo soporte).
- **Solo loopback.** El servidor de Mirror Howl escucha en `127.0.0.1`. Un botón Connect para un servidor en la red debería usar HTTPS y un token con permisos limitados.
- **Haz copia de seguridad y avisa al usuario.** La nota bajo la lista dice exactamente qué escribe Connect y dónde está la copia de seguridad.
- **Rota si hay filtraciones.** New Token actualiza todas las herramientas conectadas en un clic.

## Si usas un agente de IA para esto

Los agentes son buenos editando estos archivos, y también machacándolos. Pide la versión segura:

- "Enséñame el diff antes de escribir `~/.cursor/mcp.json`; conserva todos los demás servidores y claves."
- "Si el archivo tiene comentarios, para y dame la entrada para pegarla yo."
- "Pon el token en una variable de entorno, no en un archivo del proyecto."
- Nunca pegues el token en el chat; deja que lo escriba la app o la CLI.

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## Preguntas frecuentes

### ¿Cómo añado un servidor MCP a Cursor?

Añade una entrada bajo `"mcpServers"` en `~/.cursor/mcp.json` para todos los proyectos, o en `.cursor/mcp.json` para uno solo. Un servidor remoto necesita `"url"` y, si usa token, `"headers": {"Authorization": "Bearer <token>"}`. Luego compruébalo en los ajustes de MCP de Cursor.

### ¿Dónde está el mcp.json de VS Code en un Mac?

Ábrelo desde la Paleta de comandos, MCP: Open User Configuration. Con el perfil por defecto está en `~/Library/Application Support/Code/User/mcp.json`. Los servidores del workspace van en `.vscode/mcp.json`. VS Code usa la clave `servers` y `"type": "http"` para servidores remotos.

### ¿Cómo añado un servidor MCP HTTP a Codex?

Añade una tabla `[mcp_servers.<name>]` a `~/.codex/config.toml` con `url` y, para el token, `bearer_token_env_var` o `http_headers`. O ejecuta `codex mcp add <name> --url <url>`.

### ¿Por qué no escribir directamente ~/.claude.json?

Claude Code es el dueño de ese archivo y guarda en él mucho más que servidores MCP. Usa `claude mcp add --scope user` y `claude mcp remove`, y lee el archivo solo para mostrar el estado.

### ¿Claude Desktop admite servidores MCP remotos en su archivo de configuración?

El archivo de configuración arranca comandos locales. Para llegar desde él a un servidor HTTP, usa un puente como `mcp-remote` arrancado con `npx`, con el header pasado por una variable de entorno.

### ¿Cómo evito romper la configuración de un usuario?

Parsea en modo estricto y rechaza los archivos con comentarios, cambia solo tu propia entrada, conserva el orden de las claves y el texto de los números, haz copia de seguridad del archivo viejo, reemplaza de forma atómica y conserva los permisos. Luego prueba con un `initialize` y un `tools/list` reales.

## Próximos pasos

Mira el servidor MCP completo de Mirror Howl en [¿Qué es un servidor MCP móvil?](/blogs/what-is-mobile-mcp-server) y descarga la app desde la [última release](https://github.com/proSamik/mirror-howl/releases/latest) o la [página del proyecto](/projects/mirror-howl). Para ir más a fondo con cada herramienta, lee [claude mcp add y sus scopes](/blogs/claude-mcp-add-claude-code-scopes) y [configurar un servidor MCP en Codex](/blogs/codex-mcp-server-setup).

Si grabas una demo corta de tu botón Connect, [Subclip](subclip:inline-demo-recording) es un editor de vídeo con IA con app para macOS para convertir la grabación de pantalla en un clip. Y si documentas la configuración de tu servidor MCP, [Rankizz](rankizz:inline-guide-tracking) puede medir si la guía posiciona para términos como "añadir servidor mcp a cursor" y si la citan los buscadores con IA.
