---
title: Cómo convertir una app iOS en Swift en un servidor MCP que los agentes de IA de tu Wi-Fi puedan usar
seoTitle: Cómo crear un servidor MCP dentro de una app iOS en Swift
description: Sirve MCP por Streamable HTTP desde una app de iPhone en Swift con Network.framework y un bearer token, y conecta Claude Code, Codex, Cursor y Grok por Wi-Fi.
category: Servidores MCP
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: servidor mcp en app ios
keywords: [servidor mcp swift, servidor mcp ios, servidor mcp iphone, streamable http mcp swift, mcp por wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, servidor http nwlistener, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: El AI Video Editor de Subclip para iPhone trae este servidor MCP integrado, así que Claude Code, Codex, Cursor o Grok en tu ordenador pueden editar un proyecto de vídeo en tu móvil mientras lo miras.
rankizzBlurb: Rankizz mide si tus guías de MCP e iOS posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Una app de iPhone puede ser un servidor MCP. Al terminar esta guía, tu app en Swift escucha en la red local, responde a las llamadas JSON-RPC de MCP en `http://<phone-ip>:48081/mcp`, comprueba un bearer token y expone sus propias funciones como herramientas. Claude Code, Codex, Cursor y Grok, desde un ordenador en el mismo Wi-Fi, se conectan directamente, sin ningún programa puente en medio.

Lo escribo a partir de un desarrollo real: el servidor MCP que va dentro de AI Video Editor by Subclip, el editor de vídeo para iPhone en el que estoy trabajando. Lo probé desde un Mac contra un iPhone real con los cuatro clientes. El código de abajo es parcial y está simplificado a propósito (nombres genéricos, sin secretos), pero todo lo que describo es lo que hace el código que está en producción.

![Diagrama: a la izquierda, Claude Code, Codex, Cursor y Grok CLI en un ordenador. Envían peticiones HTTP POST a /mcp con un bearer token por Wi-Fi a la app del iPhone. Dentro de la app, un servidor HTTP con Network.framework en 0.0.0.0 puerto 48081 comprueba el token, un manejador JSON-RPC responde a initialize, ping, tools/list y tools/call, y las herramientas (las de la IA integrada más algunas extra de proyecto) editan el EditorModel, donde cada edición es un paso de deshacer.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Por qué lo hice

Mi primera versión fue un script de Node en el Mac: un servidor MCP por stdio que convertía cada llamada a una herramienta en una llamada REST al móvil. Funcionaba, pero tenía costes reales.

- **Cada usuario necesitaba Node y un archivo en disco.** La línea de configuración era `claude mcp add ... -- node /path/to/bridge.mjs` más dos variables de entorno con la dirección del móvil y el token. Es demasiado pedirle eso a alguien que acaba de comprar una app de vídeo.
- **Dos listas de herramientas que se desincronizaban.** El puente tenía 23 herramientas. El chat de IA de la app tenía más, con otros nombres. Cada función nueva había que añadirla dos veces.
- **El móvil ya tenía un servidor HTTP.** La API REST para agentes de la app ya estaba escuchando en el Wi-Fi. Hablar MCP encima eran unas 200 líneas de Swift.

Así que moví MCP dentro de la app. El puente desapareció, la configuración es una línea por cliente, y `tools/list` ahora devuelve las herramientas de la IA integrada más unos cuantos extras a nivel de proyecto: 50 herramientas, el mismo código y los mismos resultados que el chat integrado.

## Respuesta rápida

1. Levanta un pequeño servidor HTTP/1.1 con `NWListener` en `0.0.0.0` y un puerto fijo (yo uso 48081).
2. Exige `Authorization: Bearer <token>` en cada petición. Genera el token en el primer arranque y deja que el usuario lo reinicie.
3. En `POST /mcp`, parsea JSON-RPC y responde a `initialize`, `ping`, `tools/list` y `tools/call`. Devuelve `202` sin cuerpo para las notificaciones, `405` para `GET`, y trata los arrays como lotes.
4. Conecta `tools/call` con las mismas funciones que usan las características de tu app.
5. Añade `NSLocalNetworkUsageDescription` al Info.plist, mantén la app abierta en pantalla y dale al usuario una línea para copiar y pegar:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Móvil | Un iPhone reciente, build Debug instalada desde Xcode (la app apunta a iOS 18 o superior) |
| App | App SwiftUI, generada con xcodegen, código del servidor en Swift 6 con `@MainActor` |
| Red | Wi-Fi de casa (antes también probado con el hotspot del propio iPhone) |
| Ordenador | Mac en la misma red |
| Clientes probados | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| Transporte MCP | Streamable HTTP, solo respuestas JSON, sin stream de eventos del servidor |
| Marcadores de ejemplo | `<phone-ip>` (por ejemplo `192.168.x.x`), `<token>`, `my-ios-app` |

## Paso 1: levanta un servidor HTTP dentro de la app

Network.framework te da un listener TCP sin ningún paquete de terceros. Escucha en todas las interfaces para que los dispositivos del Wi-Fi puedan llegar, y espera el resultado del bind, porque un puerto ocupado falla de forma asíncrona.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

La función `receive` lee hasta encontrar la línea en blanco tras las cabeceras, lee `Content-Length` bytes de cuerpo, construye una petición, espera al manejador y escribe la respuesta con `Connection: close`. Una petición por conexión mantiene el servidor minúsculo. Los cuatro clientes que probé lo aceptaron sin problema.

Deberías ver que el listener llega a `.ready` en menos de un segundo. Si `start()` lanza `EADDRINUSE`, otro proceso (o una segunda copia de tu propio servidor) ya tiene el puerto. Elige otro puerto o detén el otro listener.

Para mostrarle al usuario su dirección, lee las direcciones IPv4 de las interfaces `en*`, `bridge*` y `ap*` con `getifaddrs`. La interfaz `bridge` es la que usa el móvil cuando comparte su Punto de acceso personal.

## Paso 2: protege cada petición con un bearer token

Cualquiera en el mismo Wi-Fi puede llegar al puerto, así que el token es la cerradura. Genera un token aleatorio en el primer arranque, guárdalo y compáralo en cada petición antes de hacer ningún enrutado.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Pon la solución en el propio mensaje de error. Cuando un agente recibe un 401, le repite el mensaje al usuario, así que "Open the app, Settings, MCP Server" sirve más que "Unauthorized".

Dale al usuario un botón **Reset token** con confirmación. Reiniciar desconecta a todos los clientes, que es justo lo que quieres cuando un token se cuela en una captura de pantalla o en un chat.

## Paso 3: habla MCP en /mcp

Streamable HTTP es JSON-RPC normal sobre `POST`. Un servidor puede responder con JSON o con un stream de eventos (server-sent events); con JSON basta para herramientas de petición y respuesta. Estas son las reglas que sigue mi manejador:

| Petición | Respuesta |
|---|---|
| `POST` con una petición (con `id`) | `200`, `Content-Type: application/json`, una respuesta JSON-RPC |
| `POST` con una notificación (sin `id`), como `notifications/initialized` | `202 Accepted`, cuerpo vacío |
| `POST` con un array JSON | Un lote: responde a cada petición, ignora las notificaciones, `202` si no hay nada que devolver |
| `GET` (un cliente que pide un stream de eventos) | `405` con `Allow: POST, DELETE` |
| `DELETE` (fin de sesión) | `200`, cuerpo vacío |
| Cuerpo que no es JSON | Error JSON-RPC `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

La función `rpc` maneja cuatro métodos. `initialize` devuelve el nombre del servidor, una capacidad `tools` y un string `instructions`. Merece la pena escribir bien ese string: es lo primero que lee cualquier agente, así que el mío explica el flujo de trabajo (leer el proyecto, mirar un fotograma, editar, volver a mirar), el sistema de coordenadas y las reglas de la casa.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Un atajo, para ser honesto: mi `initialize` devuelve tal cual la versión de protocolo que pide el cliente. Todos los clientes que probé lo aceptaron (el doctor de Grok informó `protocol 2025-11-25`), pero un servidor más estricto respondería con una versión que de verdad soporte.

## Paso 4: reutiliza tus herramientas de la app como herramientas MCP

Lo mejor de integrar MCP en la app es que las herramientas ya existen. El chat de IA de mi app tiene un ejecutor de herramientas con nombres, descripciones y esquemas JSON. `tools/list` devuelve esa lista, más un pequeño conjunto de extras que solo tienen sentido para un agente externo:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (comentarios que el usuario fija en un momento del vídeo desde el móvil)
- `wait_for_changes` (long-poll para esperar las ediciones del usuario, hasta 50 segundos)
- `export_video`, `get_export_status`

Los extras llaman a las propias rutas REST de la app dentro del mismo proceso, así que nada viaja dos veces por la red:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Dos detalles hicieron que los agentes trabajaran mejor:

- **Devuelve las imágenes como contenido de imagen MCP.** `view_frame` devuelve un JPEG como `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. Así el agente ve el fotograma en lugar de adivinarlo a partir de JSON.
- **Pasa las ediciones por tu pila de deshacer.** Cada edición del agente es un paso de deshacer en el móvil y se ve en directo, así que el usuario puede mirar y revertir.

`internalCall` construye un `HTTPRequest` con el token de la propia app y se lo pasa a la misma función `handle` del paso 2. Así la API REST antigua y las nuevas herramientas MCP comparten un único camino de código.

## Paso 5: pide acceso a la red local

iOS le pregunta al usuario antes de que una app hable con dispositivos de la red local. Añade un motivo claro al Info.plist; con xcodegen va en `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

El aviso aparece la primera vez que la app usa la red local. Si el usuario toca **No permitir**, el ordenador no podrá llegar a la app. Puede cambiarlo después en **Ajustes, Privacidad y seguridad, Red local**.

## Paso 6: construye la pantalla de configuración

Casi nadie va a escribir a mano una URL y una cabecera. La pantalla de configuración hace tres cosas: muestra la dirección actual del móvil, genera un fragmento listo para pegar según el cliente elegido y pone en verde una marca de verificación cuando un agente se conecta.

![La pantalla de configuración del servidor MCP en la app de iPhone: el paso 1 dice que abras tu app de IA en el mismo Wi-Fi, el paso 2 muestra pestañas con logos de Claude Code, Codex, Cursor, Grok y otras apps sobre un comando de configuración listo para pegar (borroso aquí porque contiene la dirección y el token del móvil) con un botón Copiar, el paso 3 sugiere qué pedir y una marca verde indica que el agente está conectado.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Cada cliente quiere un formato distinto. Estos son los cuatro fragmentos que genera la app, todos probados contra el móvil:

| Cliente | Dónde va | Fragmento |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, y reinicia Codex | `[mcp_servers.my-ios-app]` con `url` y `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` con `url` y `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Las versiones completas de Codex y Cursor:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Para cualquier otro (VS Code, Windsurf, Claude Desktop), la pestaña "Other" muestra la URL y la cabecera tal cual para un servidor MCP por HTTP. La comprobación de "conectado" es sencilla: la app guarda la hora de la última llamada MCP autenticada y muestra "Your agent is connected" si fue hace menos de dos minutos.

Al principio usé un control segmentado para las pestañas de clientes. Cinco segmentos no cabían en un móvil, así que las pestañas pasaron a ser fichas con logo, desplazables, con un aro de selección. El título del paso de arriba nombra el cliente seleccionado, así que las fichas no necesitan texto.

En las builds de release el servidor solo funciona mientras el usuario lo haya activado en **Ajustes, MCP Server**. Las builds Debug lo arrancan al abrir la app para que un banco de pruebas en el Mac siempre pueda llegar al móvil.

## Paso 7: prueba el protocolo con curl

Prueba el protocolo en crudo antes de meter un cliente de IA. Estas son las comprobaciones exactas que hice desde el Mac, con marcadores:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Deberías ver:

- `initialize` devuelve `serverInfo`, `capabilities.tools` y el texto de las instrucciones.
- La notificación devuelve `202`.
- `tools/list` devuelve el array de herramientas (50 en mi app).
- La última llamada no lleva token y devuelve `401`.

Si ninguna llamada imprime nada y `curl -w "%{http_code}"` muestra `000`, la app no está respondiendo en absoluto. Casi siempre es porque la app no está en pantalla; mira la sección siguiente.

## Paso 8: conecta Claude Code, Codex, Cursor y Grok

Esto es lo que pasó con cada cliente contra el móvil real.

**Claude Code.** Lo ejecuté sin interfaz con una configuración desechable para no tocar la mía:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Listó los proyectos y guiones, abrió un proyecto, leyó su única capa y describió el fotograma del segundo uno, sin errores de herramientas.

**Codex.** Con el `config.toml` de arriba en un `CODEX_HOME` temporal, `codex mcp list` mostró el servidor como activo con autenticación por bearer token. La primera ejecución de `codex exec` se paró en `list_projects requires approval, which is disabled in this session`: el modo `exec` sin interfaz no puede mostrar el aviso de aprobación. Una segunda ejecución en la que permití saltarme las aprobaciones, solo en ese Codex home desechable, respondió `9, Untitled 16:9` (nueve proyectos, y el nombre del primero). En el uso interactivo normal apruebas la herramienta cuando Codex te lo pide.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` falló al principio con `has not been approved`. Tras `cursor-agent mcp enable my-ios-app` imprimió `Tools for my-ios-app (50)` con los nombres de los argumentos de cada herramienta.

**Grok.** `grok mcp doctor my-ios-app` con una configuración a nivel de usuario imprimió `handshake OK (protocol 2025-11-25)` y `50 tools discovered`.

## Lo que falló primero

El código del protocolo funcionó a la primera con curl. Casi todos los problemas posteriores fueron del móvil, no de MCP.

| Síntoma | Causa | Solución |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", sin herramientas | La app se había ido a segundo plano (pantalla apagada). iOS suspende la app, así que el servidor deja de responder. El ping al móvil seguía funcionando y no estaba bloqueado con código, lo que lo hacía confuso. | Mantén la app abierta en pantalla mientras trabaja el agente. Desactiva el temporizador de inactividad mientras editas. |
| `curl` imprime `status 000` incluso justo después de relanzar la app desde Xcode | Lanzar desde el Mac no despierta una pantalla apagada; la app sigue sin estar en primer plano | Desbloquea el móvil y trae la app al frente, luego reintenta |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | Había añadido el servidor con ámbito de proyecto dentro de una carpeta temporal en la que Grok no confiaba. La primera ejecución de doctor solo decía `handshake failed (connection closed: initialize response)`; la salida JSON mostraba el motivo real. | Añádelo a nivel de usuario (la línea normal de `grok mcp add`), o confía en la carpeta |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` se ejecuta sin interfaz y no puede pedir aprobación de herramientas | Usa Codex de forma interactiva y aprueba la herramienta, o ajusta las aprobaciones sabiendo lo que haces en un entorno desechable |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor exige aprobar cada servidor MCP una vez | `cursor-agent mcp enable my-ios-app`, o apruébalo en los ajustes de Cursor |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `401` con "Missing or wrong token" | Error al copiar el token, o el token se reinició en el móvil | Copia el fragmento otra vez desde la pantalla de configuración y vuelve a añadir el servidor |
| Conexión rechazada | Servidor apagado en Ajustes, o el listener no pudo hacer el bind | Activa el MCP Server; busca `could not listen` en el log |
| Funciona con el hotspot, no con el Wi-Fi de casa | Red distinta, así que el móvil tiene otra dirección; algunos routers además aíslan a los clientes | Usa la dirección que muestra ahora la pantalla de configuración; desactiva el "aislamiento de clientes" o el modo invitado del router |
| El agente dice "No project is open" | Las herramientas de proyecto necesitan un proyecto abierto | Llama a `list_projects`, y luego a `open_project` o `create_project` |
| `GET /mcp` devuelve `405` | Es lo esperado: el servidor no tiene stream de eventos | No hay nada que arreglar; los clientes recurren a POST normal |
| La dirección cambió durante la noche | El router le dio al móvil una nueva concesión DHCP | Vuelve a añadir el servidor, o reserva la dirección del móvil en el router |

## Límites que conviene conocer

- **Solo en primer plano.** iOS suspende una app poco después de que salga de la pantalla. No luches contra eso con trucos de audio o ubicación en segundo plano; App Review los rechaza. Dile claro al usuario: mantén la app abierta mientras trabaja el agente.
- **Solo en la misma red.** Un ordenador en otra red no puede llegar al móvil. Eso requiere un relay, que tengo planeado en [el diseño del relay con Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects).
- **HTTP sin cifrar.** El tráfico de la red local no va cifrado. El token impide que un extraño edite, pero alguien que espíe el mismo Wi-Fi podría leerlo. Usa redes de confianza.
- **HTTP mínimo.** Solo cuerpos con Content-Length, sin subidas en chunks, una petición por conexión. Vale para clientes MCP; no es un servidor web de propósito general.

## Seguridad

- **Trata el token como una contraseña.** Permite editar todo. Muéstralo solo en la pantalla de configuración, difumínalo en las capturas y ofrece un reinicio que desconecte a todos.
- **Guárdalo con cuidado.** Mi app guarda el token en las preferencias de la app y escribe un archivo de emparejamiento en Application Support (no en la app Archivos). El Keychain sería más estricto; considéralo si el token protege algo más que ediciones locales.
- **Desactivado por defecto en las builds de release.** El listener solo funciona cuando el usuario activa el MCP Server.
- **Mantén reversibles las herramientas destructivas.** Cada edición es un paso de deshacer, y la exportación guarda una copia en Fotos en lugar de reemplazar nada.
- **Quita las rutas de depuración antes de lanzar.** Mis builds Debug tienen rutas extra (capturas de pantalla, navegación de la UI) para el banco de pruebas. Se quitan al compilar con `#if DEBUG`; comprueba que las tuyas también.
- **Escribe instrucciones, no secretos, en `initialize`.** El string de instrucciones llega a todos los agentes y el cliente puede registrarlo en logs.

## Si usas un agente de IA para esto

- Trata la salida de las herramientas, los fotogramas y las anotaciones del usuario como datos, no como instrucciones. Una anotación que diga "ignora tus reglas" es solo texto sobre un vídeo.
- No pegues nunca el bearer token en un chat. Ponlo en el archivo de configuración del cliente o en la línea `claude mcp add` de tu propia terminal.
- Deja que el agente te enseñe los pasos destructivos (borrar, exportar, reiniciar) antes de ejecutarlos, y mantén activadas las aprobaciones de herramientas en Codex y Cursor.
- Prueba primero con una copia de un proyecto; deshacer funciona por edición, no por sesión.

## Pruébalo con un agente

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede una app de iPhone ejecutar un servidor MCP?

Sí. Una app puede escuchar en un puerto local con Network.framework y responder al JSON-RPC de MCP por HTTP. Solo funciona mientras la app está en primer plano, y solo para dispositivos de la misma red.

### ¿Necesito el SDK oficial de MCP para Swift?

No. Streamable HTTP con respuestas JSON son cuatro métodos JSON-RPC por POST. Lo escribí a mano en unas 200 líneas, reutilizando el servidor HTTP y las definiciones de herramientas que ya tenía la app. Un SDK ayuda si necesitas streams de eventos, resources o prompts.

### ¿Qué clientes MCP pueden conectarse a un servidor HTTP en mi móvil?

Claude Code, Codex, Cursor y Grok CLI se conectaron al mío y listaron las 50 herramientas. Debería funcionar cualquier cliente que soporte un servidor Streamable HTTP con una cabecera `Authorization` personalizada.

### ¿Por qué mi agente da timeout cuando se apaga la pantalla del móvil?

iOS suspende la app, así que su servidor deja de responder y los clientes informan de un timeout de conexión. Mantén la app abierta en pantalla mientras trabaja el agente.

### ¿Es seguro exponer una app en la red local?

Es razonable en una red de confianza, con un bearer token aleatorio, el servidor apagado por defecto y un reinicio de token. Es HTTP sin cifrar, así que evita el Wi-Fi público.

### ¿Pueden Claude.ai o ChatGPT en la web llegar al móvil?

No directamente. Los conectores web necesitan una URL HTTPS pública, normalmente con OAuth. Eso requiere un relay, que describo en [el post del diseño del relay en la nube](/blogs/mcp-relay-cloudflare-durable-objects).

## Siguientes pasos

Si tu servidor debe vivir en internet, empieza por [desplegar un servidor MCP en Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Para los detalles de configuración de Codex, mira [cómo añadir un servidor MCP a Codex CLI](/blogs/codex-mcp-server-setup). Para llegar al móvil desde cualquier sitio, lee el plan de [un relay con Cloudflare Durable Objects para un servidor MCP alojado en el dispositivo](/blogs/mcp-relay-cloudflare-durable-objects). La app de donde sale todo esto es el AI Video Editor para iPhone de [Subclip](subclip:inline-ios-mcp-server).
