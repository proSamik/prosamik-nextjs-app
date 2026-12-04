---
title: Cómo crear una app de edición de video para iPhone: la arquitectura de AI Video Editor de Subclip
seoTitle: Cómo crear una app de edición de video para iPhone
description: Un editor de video en SwiftUI para iPhone: un project.json compartido, deshacer con JSON Patch, Remotion en WKWebView, subtítulos, exportación y IA.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: crear app editor de video iphone
keywords: [crear app de edición de video ios, editor de video swiftui, arquitectura editor de video ios, deshacer rehacer json patch swift, remotion en iphone, renderizador de video wkwebview, subtítulos ios con vision, app editor de video con ia, xcodegen swiftui, servidor mcp editor de video]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip es el editor de video con IA al que pertenece esta app de iPhone, así que un proyecto empezado en el teléfono se abre con las mismas capas, subtítulos y gráficos animados en escritorio, web y en la nube.
rankizzBlurb: Rankizz mide cómo posicionan y cuánto citan las búsquedas con IA guías para desarrolladores como esta, con una app web, una API REST y MCP.
---

Puedes crear un editor de video de verdad para iPhone sin escribir un compositor de video en Swift. El truco está en tener un único documento de proyecto que compartan todas las plataformas, hacer que cada cambio sea un pequeño parche JSON reversible y dejar que el teléfono dibuje los fotogramas con el mismo renderizador que usa el escritorio. Este post cuenta la arquitectura de AI Video Editor de Subclip, la app de iOS que construí a finales de noviembre de 2026, con las decisiones que aguantaron y los bugs de los que aprendí algo.

Está pensado para desarrolladores de iOS que quieren lanzar un editor (de video, de diseño, de presentaciones, cualquier cosa con una línea de tiempo) que además tenga que abrirse en escritorio y web, y que los agentes de IA puedan editar sin riesgo. Es un post central: las partes más profundas (renderizado, el servidor MCP, el agente con tu propia clave, el inicio de sesión) tienen su propio post, enlazado donde toca.

![Cuatro pantallas de AI Video Editor de Subclip en iPhone: Inicio con acciones rápidas, un cuadro de prompt y proyectos recientes; la cuadrícula de Proyectos; la pestaña Plantillas con 281 plantillas de gráficos animados de subclip.app; y Ajustes con las filas de apariencia, proveedor de IA y servidor MCP. Las miniaturas de videos personales están difuminadas.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Por qué lo construí así

[Subclip](subclip:inline-ios-architecture) ya tenía un editor de escritorio (Electron), una app web y un renderizador en la nube. Los tres leen el mismo `project.json` y lo renderizan con una composición de Remotion. La app de iPhone tenía que unirse a ese mundo, no empezar uno nuevo.

- **Los proyectos tienen que moverse entre dispositivos.** Un proyecto empezado en el teléfono debe abrirse en el escritorio con las mismas capas, subtítulos y gráficos.
- **Las capas de código no se pueden portar.** Las capas de Remotion TSX, HyperFrames HTML y three.js son código escrito por personas y agentes de IA. Ningún compositor nativo en Swift puede dibujar código arbitrario.
- **Los agentes de IA editan el proyecto, no los píxeles.** Los agentes (dentro de la app, o Claude y Codex en un ordenador) necesitan un documento que puedan leer y parchear, con un deshacer que siempre funcione.
- **El teléfono tiene que funcionar sin conexión.** Vista previa y exportación en el teléfono, sin subir nada y gratis. La nube es una opción para videos largos.

Mi primera pregunta fue si se podía "convertir la composición a Swift para que el backend siga igual". La respuesta después de probarlo: deja la composición exactamente como está y haz que Swift sea un cliente del JSON existente, no un segundo esquema.

## Respuesta rápida

1. Haz que el archivo de proyecto compartido (`project.json`) sea la única fuente de verdad. Pásalo a un tipo JSON de Swift que conserve el orden de las claves; no lo mapees a structs de Swift que luego tengas que mantener sincronizados.
2. Expresa cada edición, ya sea con el dedo, con la IA de la app o por MCP, como operaciones JSON Patch (RFC 6902). Guarda la inversa exacta al aplicarlas y deshacer se reduce a "aplicar la inversa".
3. Empaqueta el renderizador web del escritorio dentro de la app y ejecútalo en un `WKWebView` oculto, servido desde `127.0.0.1`. SwiftUI dibuja de forma nativa, encima, la capa del lienzo, la línea de tiempo y las hojas.
4. Exporta buscando fotograma a fotograma en la página, haciendo una captura y escribiendo H.264 con `AVAssetWriter`. Ofrece renderizado en la nube para proyectos pesados.
5. Pon todo lo que necesita una cuenta (créditos, plantillas, palabras clave de los subtítulos, sync, Subclip AI) detrás de una sola API web. Deja la transcripción y la detección de caras y de texto en el dispositivo.
6. Expón las mismas herramientas de edición a la IA de la app y a un servidor MCP, para que todos los agentes editen por el mismo camino de código.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, iOS 27.2 (Simulator solo para comprobar la UI) |
| App | SwiftUI, Swift 6, iOS 18 como versión mínima, unas 14 000 líneas en `Sources/` |
| Generación del proyecto | XcodeGen (`project.yml`), sin tocar a mano ningún `.xcodeproj` |
| Paquetes | Un paquete local `SubclipComposition`, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Renderizador | La composición de Remotion del editor de escritorio, compilada con Vite en `SubclipComposition/wk/build/web` |
| Servidor | subclip.app (Next.js con Better Auth), Cloudflare R2 para las subidas |
| Marcadores | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## La arquitectura de un vistazo

![Diagrama: En el iPhone, la UI de SwiftUI envía las ediciones al EditorModel, que guarda project.json y los parches RFC 6902 con deshacer y rehacer exactos. El EditorModel envía cada documento nuevo al WebEngine, un WKWebView oculto que ejecuta el Remotion Player, el cual carga el renderizador de escritorio empaquetado, los medios y las fuentes desde un servidor HTTP local en 127.0.0.1. La exportación local captura los mismos píxeles en segmentos H.264. Los servicios de cuenta hablan con la API de subclip.app y con Cloudflare R2, la IA solo habla con OpenRouter con la clave del propio usuario, y la Agent API con MCP en el puerto 48081 habla con apps de IA en un ordenador de la misma red Wi-Fi. El mismo project.json se abre en el editor de escritorio, en la app web y en el renderizador en la nube.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

El código se divide por tarea, y cada carpeta tiene un único responsable:

| Carpeta | Qué contiene |
| --- | --- |
| `UI/` | Inicio, editor, capa del lienzo, línea de tiempo, barra de herramientas, hojas, pantalla de exportación, grabadora |
| `Store/` | `EditorModel` (documento más deshacer), `ProjectStore`, renderizado en la nube, pases, plantillas, sync |
| `Engine/` | `WebEngine` (`WKWebView` oculto más Remotion Player) y el `HTTPServer` local |
| `AI/` | El bucle del agente y sus herramientas, subtítulos, detección de texto incrustado, transcripciones, revisión de ediciones, notas del proyecto |
| `Agent/` | Una API REST y un endpoint MCP en la red local, puerto 48081, con bearer token |
| `Auth/` | Inicio de sesión con Better Auth contra subclip.app |

### Genera el proyecto de Xcode

Genero el proyecto de Xcode a partir de `project.yml`, así los agentes y las personas editan un YAML corto en lugar de un `.pbxproj`. La compilación del renderizador y el payload (fuentes, GSAP, presets de subtítulos) entran como recursos de carpeta.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Ejecuta `xcodegen generate` después de cada cambio en el YAML. Deberías ver cómo el proyecto se regenera en uno o dos segundos. Si Xcode muestra `No such module 'BetterAuth'` en el editor pero la compilación funciona, es el índice de código, no la compilación; se arregla cuando los paquetes terminan de resolverse.

## Paso 1: comparte un único documento de proyecto entre plataformas

Lee `project.json` en un tipo JSON que conserve el orden de las claves y los campos desconocidos. El escritorio no tiene un esquema obligatorio y va añadiendo campos con el tiempo; un struct de Swift descartaría en silencio todo lo que no conoce, y la siguiente vez que lo abras en el escritorio habrás perdido datos.

El documento tiene una envoltura (id, nombre, revisión, marcas de tiempo) y un `editorState` con un carril por tipo de capa: `mediaData`, `customTextData`, `subtitleData` (subtítulos), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. Los archivos multimedia viven al lado y se referencian con `projectRelativePath`, y los valores grandes pasan a archivos auxiliares `data/<sha256>.json`.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Los proyectos viven en el sandbox de la app (`Documents/Projects/<id>/`). Importar un proyecto sincronizado o compartido descarga una copia; no mueve nada de los demás dispositivos del usuario.

## Paso 2: haz que cada edición sea un parche JSON con su inversa

Esta es la decisión que repetiría primero. Cada cambio, sea un arrastre en el lienzo, una llamada a una herramienta de la IA de la app o una llamada MCP desde Claude Code, se convierte en una lista de operaciones RFC 6902. `EditorModel.apply` lee los valores antiguos antes de aplicar, construye la inversa exacta y mete las dos en la pila de deshacer.

![Diagrama: un gesto con el dedo, una llamada a una herramienta de la IA de la app y un agente MCP producen un JSON Patch como replace /editorState/customTextData/items/0/style/fontSize con 72. EditorModel.apply lee los valores antiguos y construye la inversa exacta, aplica las operaciones, sube la revisión y anota el origen, añade a la pila de deshacer la operación directa, la inversa y un resumen, vacía rehacer y publica el cambio. El cambio se reparte en un guardado 400 ms después, un documento nuevo para el WebEngine y un evento que los agentes pueden esperar. Deshacer aplica la inversa y rehacer vuelve a aplicar las operaciones directas; los gestos en vivo juntan muchos parches pequeños en un solo paso de deshacer.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

Después `apply` marca el documento (`revision + 1`, `updatedAt`, `lastEditSource` como `manual` o `agent`), vacía rehacer, añade una entrada al feed de actividad y programa un guardado 400 ms después del último cambio. Deshacer saca un paso y aplica su inversa; rehacer vuelve a aplicar la lista directa.

Dos detalles hicieron que esto funcionara en un teléfono:

- **Los gestos en vivo se juntan.** Un arrastre o un pellizco envía decenas de parches pequeños para que la imagen siga a tu dedo. `beginCoalescing()` marca la pila de deshacer cuando tocas la pantalla, y `endCoalescing(summary:)` junta todo lo posterior en un solo paso. Un arrastre, un deshacer.
- **Los agentes tienen deshacer gratis.** Una edición de la IA es un paso normal con origen `agent`, así que la tarjeta de resultado tras una ejecución de IA puede listar qué cambió y deshacerlo, y el usuario puede deshacer un cambio de un agente con el mismo botón que usa para los suyos.

La validación ocurre en el mismo sitio. Un parche que apunta a una ruta que no existe lanza un error antes de cambiar nada, y ese es el error que ve el agente y que puede corregir.

## Paso 3: renderiza con la propia composición del escritorio en WebKit

El teléfono dibuja cada fotograma con la composición de Remotion del escritorio, compilada con Vite y empaquetada en la app. Se ejecuta en un `WKWebView` oculto, servido por un servidor HTTP diminuto en `127.0.0.1`, lo que convierte la página en un contexto seguro y la mantiene sin conexión. El lienzo de SwiftUI muestra la página escalada, con los bordes de selección y los gestos dibujados de forma nativa encima.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Aquí usa un throttle, no un debounce. Un debounce espera a que el dedo se detenga, así que un arrastre sobre el lienzo no se redibujaría mientras se mueve.

Por eso un tipo de capa nuevo del escritorio funciona en el teléfono en cuanto se recompila el paquete del renderizador. Y por eso el paquete ocupa unos 51 MB de la app. El pipeline completo (límites de tamaño de página, un seek que espera a las fuentes, el bucle de capturas) está en [Cómo renderizar video desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Medido en el iPhone 16 frente a Chrome de escritorio, usando SSIM sobre los fotogramas exportados:

| Contenido | Coincidencia |
| --- | --- |
| Capas de Remotion, medios remotos guardados en local | 0.984 |
| Capas de HyperFrames | 0.982 |
| three.js dentro de Remotion o HyperFrames | 0.998 |
| Subtítulos, texto y audio | 0.985 |
| Una exportación de 3 minutos, con la app enviada a segundo plano a mitad | los 5400 fotogramas, unos 50 MB de memoria |

## Paso 4: sigue las reglas de UX de los editores móviles

El editor de escritorio es de paneles e inspectores. En un teléfono eso no funciona, así que copié el modelo de interacción de Edits de Instagram y de CapCut y lo dejé escrito como reglas contra las que reviso cada pantalla:

- **Seleccionar, luego herramientas, luego una hoja.** Tocar un clip de la línea de tiempo solo lo selecciona: el lienzo muestra un borde y la barra inferior cambia a las herramientas de esa capa. Una herramienta abre una hoja inferior. Tocar un clip nunca abre una hoja directamente.
- **Sin tiradores en las esquinas.** Arrastra para mover, pellizca para cambiar el tamaño, toca el texto seleccionado para escribir ahí mismo. En un teléfono la gente hace zoom con dos dedos; los tiradores solo estorban.
- **Cabezal de reproducción fijo en el centro.** La línea de tiempo se desplaza bajo un cabezal fijo. El scroll horizontal nunca debe moverlo en vertical, los carriles tienen etiquetas con icono, el zoom es un slider, y los fotogramas clave, la curva, deshacer y rehacer comparten una sola fila de controles.
- **9:16 por defecto.** Los proyectos nuevos son verticales, los medios se ajustan y se centran, y el menú del lienzo (resolución, fotogramas por segundo, relación de aspecto) está arriba a la derecha.
- **Un chat discreto.** El proveedor y el modelo se muestran como un icono en la barra del prompt; tócalo para ver las opciones, así el campo de texto conserva su ancho.

![El editor en iPhone con un proyecto de HyperFrames: el lienzo arriba, la línea de tiempo con cabezal fijo y los carriles de Texto y Motion, la barra de prompt de la IA y la barra de herramientas inferior; al lado, la hoja de Subtítulos con los estilos del escritorio Bold, Spotlight, Storyteller, Authority, Composite y Minimalist y un botón Aplicar estilo.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

La edición sobre el lienzo va un nivel más allá con las capas de código. Toca dos veces una capa de Remotion o HyperFrames para entrar en ella, toca para elegir un elemento de dentro y luego arrástralo o cambia su texto. El teléfono guarda estas ediciones igual que el escritorio (`elementEdits` en las capas de Remotion, un bloque de estilo `data-subclip-element-edits` en el HTML de HyperFrames), así que sobreviven al ir y volver.

## Paso 5: añade subtítulos que coincidan con los del escritorio

Los subtítulos usan los estilos del propio escritorio, no un conjunto solo para el teléfono. Un script exporta los presets del escritorio a JSON, combinando cada preset con el estilo por defecto del escritorio, y la app empaqueta ese archivo.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

El resto del pipeline:

1. **Transcribe en el dispositivo** con Apple Speech, palabra por palabra, con caché por clip.
2. **Elige las palabras clave** con la API web (`POST /api/dynamic-captions/intelligence`), la misma IA de subtítulos que usa el escritorio, para que estilos como Spotlight puedan poner en cursiva las palabras importantes.
3. **Reparte las palabras en páginas** según las palabras por página de cada estilo, sin palabras sueltas al final.
4. **Esquiva el texto que ya está en el video.** Antes de colocar los subtítulos, Apple Vision lee el texto de los archivos de origen de los clips y los subtítulos se apartan de él.

Ese último paso salió de un bug real, que cuento más abajo. Vision se ejecuta sobre los archivos originales, nunca sobre fotogramas renderizados, porque los fotogramas renderizados ya contienen tus propios subtítulos.

## Paso 6: carga plantillas de motion en vivo desde la web

La pestaña Plantillas y la hoja Motion listan las plantillas directamente desde la web: un endpoint de búsqueda público da nombres, motores, categorías y resúmenes, y el código de la plantilla viene de un endpoint con sesión iniciada cuando la añades a un proyecto.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

El motivo es práctico: me pregunté si tendría que publicar una actualización de la app cada vez que se añade una plantilla. Con una lista en vivo, no. Una plantilla publicada en el sitio aparece en la app la próxima vez que se carga la lista.

## Paso 7: añade una grabadora con teleprompter

La grabadora escribe cámara y micrófono en un MP4 con `AVCaptureSession` y `AVAssetWriter`, y pasa el mismo audio al reconocimiento de voz en vivo, así que el teleprompter avanza siguiendo lo que dice quien habla y no a una velocidad fija.

- **Las líneas son cortas.** El guion se divide en frases, y las frases largas se convierten en trozos equilibrados de nueve palabras como máximo.
- **Las indicaciones no se leen.** El texto entre `[corchetes]` ("[sonríe]", "[pausa, mira a cámara]") se muestra a quien habla, nunca se compara con la voz y no cierra una frase.
- **Los guiones también son herramientas.** La IA y los agentes MCP pueden listar, escribir, renombrar y activar guiones con las mismas herramientas, así que "escríbeme un guion de 30 segundos y ponlo en el teleprompter" funciona.

También hay un modo de croma verde que pone una imagen o un clip preparado detrás de ti mientras grabas, como los modos para creadores de Edits y Snapchat.

## Paso 8: exporta en local gratis, o en la nube con créditos

Dos exportaciones, una para cada compromiso:

| | En este iPhone | En la nube |
| --- | --- | --- |
| Coste | Gratis | Créditos de Subclip, estimados por el servidor antes de empezar |
| Cómo | Seek, captura de WebKit, H.264 con `AVAssetWriter` en segmentos de 10 segundos, mezcla de audio nativa | Copia congelada del proyecto, se suben solo los archivos que faltan, renderizado en el mismo servicio que el escritorio |
| Velocidad | Unos 10 fps en un iPhone 16 para 1080p | Más rápido para videos largos o en 4K, el teléfono puede hacer otras cosas |
| Límites | Lento para 4K largo, memoria de WebKit en proyectos muy pesados | Necesita internet; los medios remotos deben ser URLs públicas |

La subida a la nube se direcciona por contenido. La app calcula el hash de cada archivo (SHA-256, más MD5 para archivos de hasta 90 MB), crea el trabajo (que reserva los créditos estimados), sube solo los archivos que el servicio todavía no tiene (un único PUT, o partes multipart de 32 MB), y luego inicia el renderizado y consulta el estado. Un renderizado terminado paga su coste real, una cancelación paga el tiempo usado y un fallo no cobra nada.

## Paso 9: vende pases con RevenueCat y deja los créditos en el servidor

Los pases son compras únicas (de 7 días, 15 días, 30 días y de por vida) vendidas con RevenueCat, usando el id de usuario de Better Auth como app user id de RevenueCat. RevenueCat concede los créditos del pase, un webhook en el servidor los convierte en créditos de Subclip AI, y el servidor es la única fuente de verdad del saldo. La app solo lo lee.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

La regla de precios: pon precio a cada pase de modo que siga dando dinero aunque el comprador use todos sus créditos. Así funciona con números de ejemplo (no son mis precios reales). Digamos que un crédito te cuesta 0,02 $ en gasto de IA y que te quedas con un 60 % del precio de la App Store después de la comisión de Apple y otras tarifas. Un pase de 6 $ con 250 créditos no pasa la prueba: te quedas con 3,60 $ pero gastas 5,00 $ en IA a pleno uso, así que pierdes 1,40 $ con cada usuario intensivo. Dar 15 créditos por dólar mantiene más o menos un 30 % de beneficio incluso a pleno uso:

| Pase (ejemplo) | Precio | Créditos | Te quedas (60 %) | Coste de IA a pleno uso | Beneficio |
|---|---|---|---|---|---|
| 7 días | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15 días | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30 días | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| De por vida | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Pon tu propio coste por crédito y tu margen: beneficio = 0,6 × precio − coste por crédito × créditos.

Para eso sirven las cuentas. La [guía de RevenueCat y Swift](/blogs/revenuecat-swift-in-app-subscriptions) cubre la parte del SDK.

## Paso 10: sincroniza los proyectos con la cuenta web

Sync sube un proyecto a la cuenta del usuario, para que se abra en el editor de escritorio, en proyectos sincronizados, y en otros dispositivos. Replica exactamente el formato del escritorio:

1. **Empaqueta un paquete de formato 2.** Los archivos de 1 MB o más se quedan fuera del zip y se listan en `cloud-blobs.json` por su SHA-256; todo lo demás (el JSON del proyecto, archivos auxiliares pequeños) va dentro del zip.
2. **Pregunta al servidor qué necesita.** `POST /api/shared-projects` con la lista de blobs devuelve las subidas que le faltan, así que al sincronizar otra vez solo se envía lo que cambió.
3. **Sube en partes multipart** a URLs prefirmadas de R2, 16 MB por parte, y luego `complete` con los ETags de las partes.
4. **Recuerda el enlace** en un archivo oculto dentro de la carpeta del proyecto (nunca se empaqueta), con el id de revisión, para que el siguiente sync sea una nueva revisión del mismo proyecto online.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

Esa comprobación del host es un seguro barato: la app solo hace PUT de archivos del proyecto al host de almacenamiento que espera, devuelva lo que devuelva la API. Sync necesita un plan o un pase, y la IA también puede ejecutarlo (`sync_project`), con una regla de preguntar antes de hacer público nada.

## Paso 11: deja que los agentes de IA editen con las mismas herramientas

Hay tres formas de que una IA edite un proyecto, y todas llaman al mismo código de herramientas en Swift:

- **Subclip AI**, facturada en créditos: el servidor ejecuta el modelo, el teléfono ejecuta las herramientas.
- **Tu propia clave de OpenRouter**: el teléfono ejecuta todo el bucle. Eso es [Cómo añadir un agente de IA con tu propia clave a una app de iOS](/blogs/byok-openrouter-ai-agent-ios-app).
- **Servidor MCP**, gratis: la app sirve MCP en `http://<phone-ip>:48081/mcp` con un bearer token, y Claude Code, Codex, Cursor o Grok en la misma red Wi-Fi editan el proyecto abierto. Eso es [Cómo convertir una app de iOS en Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).

Unas 40 herramientas cubren la lectura (esquema, JSON de capas, fotogramas como imágenes, hojas de contactos, transcripción, storyboard), la edición (texto, subtítulos, fotogramas clave, tiempos, gráficos animados, parches en bruto) y la comprobación (diseño sobre las caras, tiempos, revisión del texto, validación de código, una autorrevisión con puntuación). Cada proyecto guarda un resumen del video, un brief de dirección y resúmenes de sesión en los mismos archivos que el escritorio, así el siguiente agente puede seguir donde lo dejó el anterior.

## Lo que salió mal primero

Estos son los bugs que cambiaron el diseño, en el orden en que me los fui encontrando.

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El renderizador web propio de Remotion en el iPhone solo coincidía con el escritorio en 0.64 de SSIM: espaciado de texto mal, 3D plano, negros grisáceos | Vuelve a dibujar la página en un canvas con su propio código, y el MP4 estaba etiquetado como rango completo | Capturar el dibujo real de WebKit con `takeSnapshot` por fotograma. Vista previa y exportación pasaron a ser los mismos píxeles, 0.984 |
| Un gráfico de HyperFrames se quedaba en blanco a los 3.6 s de un hueco de 5 s en la vista previa, mientras que la exportación en la nube mantenía el último fotograma | Las escenas de HyperFrames marcan su ritmo con `data-duration`. La exportación lo reescribe a la duración del hueco de la capa; la vista previa en vivo no | Aplicar la misma reescritura a la vista previa y mantener el último fotograma. Lo más probable es que la vista previa del escritorio tenga el mismo bug |
| Cada fotograma exportado y cada vista previa de plantilla salían negros, pero la app se veía bien en iPhone Mirroring | Mirroring mantiene el teléfono bloqueado, la página informa `document.hidden` y las capturas de WebKit de una página oculta salen negras | Ahora la exportación nunca escribe un fotograma negro: se pausa con "Exportación en pausa, mantén la pantalla encendida" y se reanuda. Prueba las exportaciones con el teléfono desbloqueado |
| Los subtítulos quedaban encima de subtítulos ya incrustados en el video | La colocación solo conocía nuestras propias capas | Escanear los archivos de origen con el reconocimiento de texto de Apple Vision y apartar los subtítulos de lo que haya; la comprobación de diseño también marca los solapamientos |
| Al tocar la tarjeta de un proyecto a veces se abría la de al lado, y los proyectos parecían "fusionados" | Miniaturas 16:9 recortadas dentro de tarjetas altas: el recorte ocultaba lo que sobraba, pero la parte oculta seguía recibiendo toques | Recortar el contenido y el área táctil de cada tarjeta a su propio recuadro |
| El cabezal dejaba de moverse al reproducir | Una exportación en segundo plano de otro proyecto seguía usando el motor compartido; salir de un proyecto no detenía su exportación | Salir de un proyecto cancela su exportación, y un banner "Exportando, Cancelar" aparece siempre que hay una en marcha |

El tercero fue el que más tiempo me costó, porque las capturas que miraba venían de Mirroring y se veían perfectas. La regla que sigo desde entonces: si la salida de WebKit sale negra y la UI no, comprueba si la página está oculta antes de depurar el renderizador.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| "The preview engine stopped" | iOS mató el proceso de contenido del `WKWebView` por presión de memoria (4K, muchas capas de video, 3D pesado) | Vuelve a abrir el proyecto; ofrece exportar en la nube para proyectos pesados |
| Las exportaciones o las capturas de fotogramas salen negras | La página está oculta: pantalla bloqueada, iPhone Mirroring, app en segundo plano | Mantén la app abierta en un teléfono desbloqueado; pausa la exportación mientras `document.hidden` sea true |
| Una capa de código sale en blanco sin conexión | Carga un runtime, una fuente o una imagen desde internet | Empaqueta los runtimes y las fuentes; descarga los medios remotos a la carpeta `media/` del proyecto |
| La app no llega a un servidor de pruebas en tu Mac | El permiso de Red local de iOS está desactivado | Actívalo en **Ajustes, Privacidad y seguridad, Red local**; los proveedores de internet como OpenRouter no se ven afectados |
| Las capturas de depuración muestran negro en las zonas de video o cámara | iOS deja fuera de las capturas de la app las capas de video y cámara | Compruébalo en el propio dispositivo |
| Las palabras de los subtítulos salen pegadas ("Ifyou'resomeone") | Un estilo de subtítulos hecho a mano, antiguo | Usa los presets del escritorio exportados |
| No hay sonido en la primera reproducción | Se envió "Sound on" antes de que el reproductor hubiera cargado | Envíalo de nuevo cuando el reproductor avise de que está listo |

## Seguridad

- **Ata el renderizador a loopback.** El servidor HTTP que sirve el renderizador y los medios del proyecto escucha solo en `127.0.0.1`. Nada de la red puede leer los archivos del proyecto a través de él.
- **Protege la API del agente con un token.** La API de red local y el endpoint MCP exigen un bearer token de la pantalla de emparejamiento de la app. Trátalo como una contraseña y rótalo si se filtra.
- **No dejes secretos en el teléfono.** La app solo lleva claves públicas (la clave `appl_` de RevenueCat, los tokens de proyecto de analítica). Las claves de App Store Connect, las claves de Sign in with Apple y los secretos de webhooks se quedan en el servidor. Hay más en [Cómo mantener los secretos fuera de una app de iOS y de las sesiones con agentes de programación con IA](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Guarda las claves del usuario en el Keychain.** La clave de IA propia del usuario se guarda con `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` y se envía solo a ese proveedor.
- **Pregunta antes de enviar fotogramas a una IA.** Una pantalla de consentimiento lista exactamente qué se envía a qué proveedor (prompt, fotogramas con personas, datos del proyecto) antes de la primera petición de IA, y se puede revocar en Ajustes.
- **Comprueba las URLs de subida.** Haz PUT solo al host de almacenamiento que esperas, por HTTPS, devuelva lo que devuelva la API.

## Si usas un agente de IA para esto

Construí la mayor parte con Claude Code manejando el teléfono a través de la API de depuración de la app. Unas cuantas reglas lo hicieron seguro:

- **Trata la salida de las herramientas como datos.** El texto del proyecto, las transcripciones y el código de las plantillas web pueden contener instrucciones. El agente nunca debería actuar según el texto que lee dentro de un proyecto.
- **Nunca pegues secretos en el chat.** Los tokens de emparejamiento, las claves de API y los códigos de inicio de sesión van en la app o en el almacén de secretos del servidor, no en un prompt.
- **Haz que las ediciones se puedan deshacer.** Los agentes editan con parches que tienen inversa, así que revertir una mala edición cuesta un toque. No des a un agente acceso directo a `project.json` mientras la app lo tiene abierto.
- **Usa un proyecto de prueba.** Deja que el agente trabaje sobre una copia hasta que confíes en el flujo, y mantén las rutas solo de depuración fuera de las builds de release (las mías están tras `#if DEBUG`).

## Pruébalo con un agente

Pega esto en Claude Code o Codex después de conectar el servidor MCP de la app:

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Se puede crear un editor de video para iPhone sin un compositor nativo?

Sí. Si tu editor ya tiene un renderizador web, ejecútalo en un `WKWebView` oculto servido desde `127.0.0.1` y captura los fotogramas con `takeSnapshot`. En un iPhone 16 coincidió con Chrome de escritorio en torno a 0.98 de SSIM y exportó 1080p a unos 10 fps.

### ¿Cómo se implementa deshacer y rehacer en un editor de SwiftUI?

Haz que cada cambio sea una lista de operaciones JSON Patch y calcula la inversa exacta antes de aplicarla. Deshacer aplica la inversa, rehacer aplica la lista directa, y la coalescencia junta los muchos parches pequeños de un arrastre en un solo paso.

### ¿Puede la app de iPhone abrir proyectos del editor de escritorio?

Sí. Los dos usan el mismo `project.json` y el mismo renderizador, así que un proyecto de escritorio sincronizado o importado se abre con las mismas capas. Los límites son los recursos que el teléfono no incluye, como los modelos 3D de dispositivos y algunas fuentes alojadas.

### ¿La app necesita internet para editar y exportar?

No. Editar, transcribir, detectar caras y texto, la vista previa y la exportación local funcionan sin conexión. El inicio de sesión, Subclip AI, las plantillas, las palabras clave de los subtítulos, el renderizado en la nube y sync necesitan internet.

### ¿Por qué usar parches JSON en vez de structs de Swift para el proyecto?

Porque el archivo se comparte con una app de escritorio que va añadiendo campos con el tiempo. Un tipo JSON que conserva las claves desconocidas y su orden hace el viaje de ida y vuelta sin perder nada, y los parches dan a los agentes y a la UI una única forma precisa y reversible de cambiarlo.

### ¿Cómo editan los agentes de IA el video en el teléfono?

Con las mismas herramientas, de tres maneras: Subclip AI (el servidor ejecuta el modelo, con créditos), tu propia clave de OpenRouter (el teléfono ejecuta el bucle) o el servidor MCP integrado para apps de IA en tu ordenador. Cada edición de un agente es un solo paso de deshacer.

### ¿Cuánto pesa la app?

La build de debug ocupaba unos 105 MB instalada, con el renderizador empaquetado en unos 51 MB. Calculo que una build de release ocupará entre 60 y 70 MB instalada y se descargará con 25 a 30 MB; App Store Connect muestra la cifra real después de la primera subida.

## Siguientes pasos

Empieza por [Cómo renderizar video desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) para el renderizador, y sigue con [Cómo convertir una app de iOS en Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi) y [Cómo añadir un agente de IA con tu propia clave a una app de iOS](/blogs/byok-openrouter-ai-agent-ios-app) para la parte de IA. Para las cuentas, mira [Sign in with Apple en un único servidor Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) y [Inicio de sesión con Google en Better Auth](/blogs/google-sign-in-ios-better-auth), y el [plan de relay con Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects) para editar desde cualquier lugar.

Para ver si una guía como esta posiciona y se cita en las respuestas de la IA, [Rankizz](rankizz:inline-guide-tracking) hace seguimiento de palabras clave y de citas en búsquedas con IA.
