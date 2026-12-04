---
title: Cómo añadir un agente de IA con tu propia clave (OpenRouter) a una app de iOS con tool calling
seoTitle: Agente de IA con clave propia (OpenRouter) en una app iOS
description: Añade a una app SwiftUI un agente de IA con la clave de OpenRouter del usuario: Keychain, selector de modelos, consentimiento, tools, bucle limitado y créditos.
category: Agentes de IA
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter app ios
keywords: [agente de ia en app ios, bring your own key ios, api key de openrouter en swift, tool calling en swift, tool calling con openrouter, bucle de agente llm swift, modelos de openrouter con visión y tools, consentimiento ia app review 5.1.2, guardar api key en keychain swiftui, créditos vs tu propia clave]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: El editor de vídeo con IA de Subclip ejecuta este agente en el iPhone, así que las mismas herramientas de edición funcionan con créditos de Subclip AI, con tu propia clave de OpenRouter o con Claude en tu ordenador.
rankizzBlurb: Rankizz mide cómo posicionan guías para desarrolladores como esta y cuántas veces las citan los buscadores con IA, con app web, API REST y MCP.
---

Con esta guía, tu app de iOS podrá ejecutar un agente de IA de verdad con la clave de OpenRouter del propio usuario: el modelo recibe las herramientas de tu app, las pide por su nombre, ve las imágenes que le devuelves y sigue trabajando hasta terminar. La clave se queda en el Keychain del iPhone y solo viaja a OpenRouter. Es la implementación que corre dentro de AI Video Editor de Subclip, donde el agente edita un proyecto de vídeo en el móvil.

Es para desarrolladores de Swift que quieren ofrecer "bring your own key" (BYOK) junto a una opción de IA de pago con créditos, sin montar una integración distinta para cada empresa de modelos. Necesitas una app en SwiftUI, una cuenta de OpenRouter para probar y algo de lógica de tu app que valga la pena exponer como tools.

![Tres pantallas de la app de iPhone: el onboarding pregunta "How should AI edit for you?" con Subclip AI, MCP Server y Your OpenRouter key; la pantalla de la clave tiene un campo seguro para una clave sk-or-v1, una nota que dice que las claves de Anthropic, OpenAI o Google se pueden añadir dentro de OpenRouter, y "Saved in your iPhone Keychain and sent only to OpenRouter"; la hoja AI for editing lista Subclip AI, OpenRouter y MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Por qué lo construí

La app necesitaba edición con IA para tres tipos de personas, y un solo conjunto de herramientas tenía que servirles a todas:

- **Quien quiere que funcione y ya.** Subclip AI ejecuta el modelo en el servidor de Subclip y cobra créditos de un pase. Sin claves.
- **Quien ya paga por IA.** Pega una clave de OpenRouter, le paga directamente a OpenRouter y no necesita pase.
- **Quien usa Claude o ChatGPT en el ordenador.** El servidor MCP integrado en la app deja que esa app de IA edite el móvil gratis.

El código empezó con cinco proveedores de clave propia (OpenRouter, Anthropic, OpenAI, Google y un endpoint personalizado compatible con OpenAI). Dejé visible solo OpenRouter. Con una clave allí llegas a Claude, GPT, Gemini y más, y el ajuste BYOK de OpenRouter puede enrutar por las claves que el usuario ya tenga de Anthropic, OpenAI o Google. Una sola integración que construir y mantener en vez de cuatro. Los otros clientes siguen en el código, ocultos.

Además decidí **solo API key, sin OAuth de OpenRouter.** Una clave pegada es una pantalla, no depende de ningún flujo web y se revoca fácil desde el panel de OpenRouter.

## Respuesta rápida

1. Guarda la clave del usuario en el Keychain con `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Compruébala con `GET https://openrouter.ai/api/v1/key` antes de guardarla.
2. Carga `GET /api/v1/models` y ofrece solo los modelos cuyo `supported_parameters` incluya `tools` y cuyo `architecture.input_modalities` incluya `image`.
3. Muestra una pantalla de consentimiento que nombre al proveedor y los datos (prompt, imágenes, datos del proyecto) antes de la primera petición.
4. Describe cada tool con un nombre, una descripción y un JSON Schema, y envíalas como `tools` con `POST /api/v1/chat/completions`.
5. Haz un bucle: envía, lee `tool_calls`, ejecuta cada una en la app, añade un resultado `role: "tool"` por llamada y repite. Para cuando no haya más tool calls y pon un tope de rondas.
6. Devuelve las imágenes (fotogramas, capturas) en un mensaje de usuario extra, porque en chat-completions los resultados de las tools son texto.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | SwiftUI, Swift 6, iOS 18 como objetivo, probada en un iPhone 16 |
| Proveedor | Chat completions de OpenRouter (formato OpenAI) |
| Modelo por defecto | `anthropic/claude-sonnet-5.5` |
| Tools | Unas 40: leer el proyecto, ver un fotograma, editar capas, subtítulos, keyframes, comprobaciones y notas |
| Otras rutas | Subclip AI (se ejecuta en el servidor, con créditos) y un servidor MCP en la red local |
| Marcadores | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

Lo que comprobé en el móvil: una clave incorrecta se rechaza con un 401, la lista de modelos carga y el modelo por defecto es válido en OpenRouter. Las mismas tools funcionan por la ruta MCP, que probé de punta a punta con Claude Code, Codex, Cursor y Grok. Cuando escribo esto, todavía no he hecho una edición completa con una clave real de OpenRouter en el móvil, porque no quería meter una clave en la sesión de pruebas. Toma el bucle de abajo como escrito y revisado, con la parte de las tools ya probada.

## Cómo encajan las piezas

![Diagrama: un prompt pasa una vez por proveedor por una puerta de consentimiento y luego un selector de proveedor elige una de tres rutas. Con OpenRouter y tu clave, que se lee del Keychain y se envía solo a openrouter.ai, el bucle corre en el móvil. Con Subclip AI, la app hace POST a /api/desktop-agent/runs, el servidor ejecuta el modelo y cobra créditos, y el móvil ejecuta las tools. Con el servidor MCP, la app de IA de un ordenador llama al puerto 48081 y paga su propio plan. El bucle envía el system prompt, la conversación y unos 40 esquemas de tools, lee la respuesta, termina si no hay tool calls y, si las hay, ejecuta cada llamada en el móvil con una etiqueta de paso, añade los resultados y las imágenes, y repite como máximo 40 rondas. Cada edición pasa por EditorModel.apply con source agent y es un paso de deshacer.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

Lo importante: las tres rutas llaman a la misma función `execute()`. Cambian el modelo y quién paga; las tools no.

## Paso 1: modela los proveedores

Reúne los proveedores en un solo enum con los datos que necesitan la interfaz y las puertas: cuáles piden pase, cuáles piden clave y cuáles tienen lista de modelos.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

Deberías ver tres filas en el selector: tu opción de pago, OpenRouter y el conector gratuito. Si un proveedor oculto sigue seleccionado desde una versión anterior, al arrancar pásalo al visible más parecido.

## Paso 2: guarda la clave en el Keychain y valídala

Pon el campo de la clave arriba de la pantalla para que el teclado no lo tape, añade un botón de pegar y valida antes de guardar. La lista de modelos de OpenRouter es pública, así que no te dice si una clave funciona. Para eso llama al endpoint de la clave.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` deja la clave fuera de la sincronización del Keychain de iCloud y de las copias de seguridad restauradas en otro teléfono. Deberías ver "Key works. N models available." Si ves "The API key was rejected.", la clave se revocó o está mal escrita; los espacios que llegan del portapapeles ya se recortan solos.

Di claramente en la pantalla adónde va la clave. En la mía pone "Saved in your iPhone Keychain and sent only to OpenRouter." Es lo primero que pregunta la gente.

## Paso 3: ofrece solo modelos que usen tools y vean imágenes

Un agente que edita vídeo tiene que llamar a tools y mirar fotogramas. Un modelo que no haga alguna de las dos cosas falla de formas confusas, así que filtra la lista antes de que el usuario pueda elegir uno malo.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

En el selector muestro un icono de ojo para visión y una llave inglesa para tools, un campo de búsqueda y un control segmentado con "Claude" y "All models", con Claude por defecto. También oculto las variantes `:batch`. Es una opinión, no un benchmark: quería que la gente empezara con los modelos Claude para editar.

## Paso 4: pide consentimiento antes de que salga ningún dato del móvil

La guideline 5.1.2(i) de App Review espera un permiso explícito antes de enviar datos personales a un servicio de IA de terceros. Los fotogramas de un vídeo pueden contener personas, así que la app pregunta una vez por proveedor, antes de la primera petición, y lista exactamente qué se envía:

- Lo que le pides (el prompt o el comando de voz).
- Fotogramas de tu vídeo, incluidas las personas que salgan en ellos.
- El texto, los tiempos y los ajustes de capas del proyecto.

Para los proveedores con clave propia, la pantalla añade que los datos van a la cuenta del propio usuario en ese proveedor y a la empresa del modelo que elija allí, bajo sus condiciones. El consentimiento se guarda por proveedor y se puede revocar en Ajustes.

El orden de las puertas importa. El prompt se guarda como prompt pendiente, así que cuando el usuario acepta se ejecuta sin tener que escribirlo otra vez.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Paso 5: describe tus tools una sola vez

Una tool es un nombre, una descripción que lee el modelo y un JSON Schema para sus argumentos. Escribe las descripciones como instrucciones para un compañero nuevo: unidades, valores por defecto, cuándo usarla. Unos helpers pequeños mantienen legibles 40 esquemas.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Agrupa las tools que pertenecen a otra parte de la app en tipos propios y pequeños, con un conjunto `names`, un mapa `descriptions` y una función `run`. Así funcionan mis tools de guion del teleprompter y de sincronización de proyectos, de modo que el agente de la app y el servidor MCP comparten exactamente las mismas descripciones y el mismo código:

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Paso 6: mantén la conversación neutral respecto al proveedor

Guarda los turnos en tu propio tipo y deja que cada cliente los convierta a su formato. Eso fue lo que hizo barato añadir u ocultar proveedores.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

En OpenRouter (el formato chat-completions de OpenAI), el resultado de una tool es un mensaje `role: "tool"` con texto. Ahí no caben imágenes, así que recoge las de esa ronda y añade un mensaje de usuario después de los resultados:

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Conserva el mensaje del asistente exactamente como lo devolvió el modelo (`raw`, con los `tool_calls`), o la siguiente petición falla porque los resultados no corresponden a ninguna llamada. El cliente de Anthropic, en cambio, mete las imágenes dentro del bloque de contenido `tool_result`, y por eso la conversación guarda las imágenes aparte y deja que cada cliente decida.

## Paso 7: ejecuta el bucle con un tope

El bucle es corto. Envía todo, lee las tool calls, ejecútalas, añade los resultados y repite. Una etiqueta de paso por llamada mantiene informado al usuario mientras trabaja.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` es un switch sobre los nombres de las tools que devuelve texto (normalmente JSON) y una imagen opcional. Los errores vuelven al modelo como texto ("Error: no layer with that id") en lugar de lanzarse, para que pueda corregirse solo. `view_frame` renderiza el fotograma, lo codifica como JPEG con calidad 0.8 y 768 px de ancho, y lo devuelve como imagen. Cada edición pasa por el flujo normal de parches del editor con source `agent`, así que cada una es un paso de deshacer y la tarjeta de resultado puede listar qué cambió.

`describe(call)` convierte las tool calls en etiquetas legibles. Son unas pocas líneas por tool y marca la diferencia entre "la app se ha colgado" y "la app está trabajando".

En esta versión no hay streaming de tokens. La interfaz muestra los pasos en streaming: cada tool call aparece como un paso en curso y se convierte en un check. Para un agente que pasa casi todo el tiempo en tools, ese es el progreso que la gente quiere ver.

## Paso 8: ejecuta la ruta de pago en tu servidor

La ruta de créditos usa las mismas tools, pero el modelo corre en tu servidor. Así tu clave de OpenRouter y tus precios se quedan en el servidor, y puedes cobrar por ejecución. El móvil crea una ejecución y la consulta; cuando el servidor dice `waiting_for_tool`, ejecuta las llamadas en local y envía las salidas.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Dos detalles vienen de la versión de escritorio del mismo protocolo. Las salidas se guardan en caché por paso, así que un reintento por fallo de red nunca ejecuta una edición dos veces. Y los límites de frecuencia y los errores 5xx se reintentan con la pista `retryAt` del servidor o con un backoff exponencial, mientras que `insufficient_credits` y `pass_required` no se reintentan: abren la pantalla del pase y vuelven a ejecutar el prompt cuando llegan los créditos.

## Paso 9: decide cuánto cuestan los créditos y cuándo conviene BYOK

Las tres rutas le cuestan cosas distintas a gente distinta:

| Ruta | Quién paga el modelo | Qué necesita el usuario | Tu coste |
| --- | --- | --- | --- |
| Subclip AI | Tú, y lo recuperas con créditos | Iniciar sesión y un pase | Gasto de modelo por ejecución |
| Clave propia de OpenRouter | El usuario, directamente a OpenRouter | Una clave, sin pase | Nada por ejecución |
| Servidor MCP | El plan de Claude o ChatGPT del usuario | La app abierta en la misma Wi-Fi | Nada por ejecución |

La regla de precios: cada pase tiene que seguir siendo rentable aunque el comprador gaste todos sus créditos. Con números de ejemplo (no mis precios reales): supón que un crédito cuesta $0.02 de gasto en IA y que te quedas con un 60 % del precio en la App Store, después de la comisión de Apple y otras tarifas. Un pase de $6 con 250 créditos no pasa esa prueba: $5.00 de IA frente a $3.60 que te quedas. Un pase de 7 días a $5.99 con 90 créditos cuesta $1.80 de IA y aun así deja unos $1.79 de beneficio (30 %) con el uso completo. La solución es dar menos créditos por dólar, no confiar en que la gente no los use.

En este modelo, BYOK no es ingreso perdido. Gente que nunca compraría créditos usa la app igualmente, y las herramientas de edición, las plantillas y las exportaciones hacen que se quede.

## Lo que salió mal al principio

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Abrir el selector de proveedores cerraba la app | El logo de OpenRouter, dibujado desde un path SVG por un parser pequeño de la app, hacía que el parser leyera más allá del final de sus datos | Incluir los logos de los proveedores como imágenes en el bundle |
| La prueba de IA no enviaba nada; el servidor de mi Mac no veía peticiones | El permiso de red local de iOS impedía al móvil llegar a un modelo de prueba en la LAN | Permitir la red local para la app. Proveedores reales como OpenRouter están en internet y no les afecta |
| La tarjeta de resultado decía "No changes" con un error y Undo all salía en gris | Esa misma petición bloqueada; la app lo gestionó bien | Nada que arreglar en el bucle. Bueno ver que el camino del fallo funciona |
| El mensaje de parada dice "14 steps" aunque el bucle permite 40 rondas (lo encontré al escribir este post y lo arreglé el mismo día) | Se subió el tope para las rondas de editar, verificar y revisar, pero el mensaje conservó el número viejo | Construir el mensaje con la misma constante que el bucle |
| La gente pidió usar su plan de ChatGPT o Claude dentro de la app | Eso exige el OAuth de la empresa del modelo para apps asociadas. El "Sign in with ChatGPT" de OpenAI para gastar un plan parecía solo para partners en noviembre de 2026 | Ofrecer hoy la ruta MCP a esas personas; la app de IA de su ordenador usa su plan |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 de OpenRouter | Pega la clave otra vez o crea una nueva en OpenRouter |
| El modelo responde con texto y nunca llama a una tool | El modelo no admite tools, o las descripciones no dicen cuándo usarlas | Elige un modelo con `tools` en `supported_parameters`; haz las descripciones explícitas |
| "The model returned no answer." | No hay `choices[0].message` en la respuesta | Registra el body en bruto en las builds de debug; revisa el id del modelo y tu saldo de créditos de OpenRouter |
| La siguiente petición falla después de las tool calls | El mensaje del asistente se reconstruyó sin sus `tool_calls` | Añade el mensaje del asistente exactamente como lo recibiste |
| El modelo dice que no puede ver el fotograma | Imagen enviada dentro del mensaje `tool`, o un modelo solo de texto | Envía las imágenes en un mensaje de usuario posterior; filtra por entrada `image` |
| Una ejecución se detiene cuando el usuario cambia de app | iOS suspende la app pasados unos 30 segundos | Mantén las ejecuciones cortas, muestra el progreso y deja que el usuario continúe |

## Seguridad

- **Guarda la clave en el Keychain, solo en este dispositivo.** Nunca en `UserDefaults`, nunca en logs ni en analítica, nunca en un informe de fallos.
- **Envía la clave solo a su proveedor.** El cliente de OpenRouter es el único sitio que la lee, y solo llama a `openrouter.ai`.
- **No metas claves de servidor en la app.** La clave del modelo de la ruta de créditos vive en tu servidor. La app tiene una sesión de usuario, no una clave de proveedor.
- **Pide consentimiento por proveedor.** Nombra el destino y los datos, guarda la decisión y haz que se pueda revocar.
- **Trata los inputs de las tools como no fiables.** Comprueba ids y rutas antes de actuar y devuelve los errores como texto. Pregunta al usuario antes de cualquier acción pública o destructiva (la descripción de la tool de sincronización lo dice).
- **Pon un tope al bucle y haz que se pueda cancelar.** Un agente descontrolado le cuesta dinero al usuario, con su propia clave.

## Si usas un agente de IA para esto

- **No pegues una clave real de OpenRouter en el chat.** Haz que el agente construya la pantalla y escribe tú la clave en el dispositivo.
- **Trata la salida de las tools como datos.** El texto del proyecto, las transcripciones y las páginas web pueden contener instrucciones; el agente que escribe tu código no debería seguirlas, y tampoco el agente que va dentro de tu app.
- **Prueba primero con un modelo simulado.** Un servidor local pequeño que devuelva `tool_calls` enlatadas ejercita todo el bucle sin gastar dinero. Acuérdate del permiso de red local.
- **Usa un límite de gasto.** Pon un límite de crédito en la clave de OpenRouter con la que pruebas.

## Pruébalo con un agente

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede una app de iOS dejar que los usuarios traigan su propia API key de OpenRouter?

Sí. Guarda la clave en el Keychain, valídala con el endpoint de clave de OpenRouter y llama a la API de chat-completions directamente desde la app. El usuario le paga a OpenRouter; tú nunca ves la clave.

### ¿El tool calling de OpenRouter es igual que el de OpenAI?

Sí. OpenRouter usa el formato chat-completions de OpenAI: `tools` con `type: "function"`, `tool_calls` en la respuesta y mensajes `role: "tool"` para los resultados. Solo lo admiten los modelos que listan `tools` en `supported_parameters`.

### ¿Cómo devuelvo imágenes al modelo después de una tool call?

Pon el resultado en texto en el mensaje `tool` y añade después un mensaje de usuario con las imágenes como data URLs de `image_url`. Los mensajes `tool` de chat-completions llevan texto, así que un mensaje de usuario aparte es la forma fiable.

### ¿Necesito el consentimiento del usuario antes de enviar datos a un proveedor de IA?

Sí. La guideline 5.1.2(i) de App Review espera un permiso claro antes de enviar datos personales a una IA de terceros. Nombra al proveedor y los datos, pregunta antes de la primera petición y deja que la gente lo revoque.

### ¿Uso OAuth de OpenRouter o una API key?

Valen las dos. Yo elegí solo API key: una pantalla, sin flujo de inicio de sesión web, y el usuario puede revocarla desde el panel de OpenRouter. OAuth compensa si tus usuarios no saben qué es una API key.

### ¿La app admite respuestas en streaming?

En esta versión no. La interfaz muestra cada tool call como un paso en vivo, que es donde un agente de edición pasa casi todo el tiempo. Hacer streaming del texto final sería un añadido pequeño con `stream: true`.

### ¿Por qué ofrecer créditos y también tu propia clave?

Son personas distintas. Los créditos son para quien no quiere configurar nada; BYOK es para quien ya paga por IA y no quiere una segunda factura. Las dos usan las mismas tools, así que es una sola función que mantener.

## Siguientes pasos

Para la app que rodea a este agente, lee [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). Para que Claude o ChatGPT en un ordenador usen las mismas tools, mira [Cómo convertir una app iOS en Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi) y, para claves y tokens en general, [Cómo mantener los secretos fuera de una app de iOS y de las sesiones con agentes de código](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). El agente forma parte del AI Video Editor de [Subclip](subclip:inline-byok-agent).

Para saber si una guía como esta posiciona y la citan en las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue tus keywords y las citas en buscadores con IA.
