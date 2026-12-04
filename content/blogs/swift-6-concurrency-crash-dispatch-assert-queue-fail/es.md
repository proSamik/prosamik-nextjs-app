---
title: Cómo arreglar los crashes de concurrencia de Swift 6 (dispatch_assert_queue_fail) en callbacks de voz, cámara y Fotos
seoTitle: Arregla el crash dispatch_assert_queue_fail de Swift 6
description: Arregla los crashes EXC_BREAKPOINT de Swift 6 en SFSpeechRecognizer, PHPhotoLibrary, AVCapture y taps de audio: lee el log, marca @Sendable y vuelve al main.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [crash swift 6 sendable, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, closure mainactor en cola de fondo, swift_task_checkisolatedswift, delegate avcapture swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone ejecuta código de voz, cámara y Fotos bajo Swift 6, y estos son los arreglos que mantienen vivos su teleprompter y sus exportaciones.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan las búsquedas con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Una app en Swift 6 que se cae con `_dispatch_assert_queue_fail` dentro de un callback casi siempre está ejecutando código del main actor en una cola propia del framework. El compilador aceptó el closure, y luego una comprobación en tiempo de ejecución que inserta Swift 6 saltó en cuanto el framework de Apple lo llamó desde un hilo que no era el principal. El arreglo es corto: marca el closure como `@Sendable`, copia los valores simples fuera de él y vuelve tú mismo al main actor.

Este post es la lista de esos crashes al construir AI Video Editor de Subclip, un editor de vídeo para iPhone con grabador con teleprompter, entrada de voz y exportación a Fotos. Cada uno es un log de crash o un error del compilador reales de la compilación, con el arreglo que acabó en producción. Es para desarrolladores de iOS que están pasando una app al modo de lenguaje Swift 6 y ahora ven `EXC_BREAKPOINT` en sitios donde "no podía" petar.

## Respuesta rápida

1. Abre el log del crash y mira los frames justo encima de tu código. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` y `_swift_task_checkIsolatedSwift` significan que falló una comprobación de aislamiento del main actor.
2. Busca el closure que aparece en el frame siguiente (por ejemplo `closure #1 in PrompterTracker.startListening()`). Estaba escrito dentro de un tipo `@MainActor`, así que Swift lo trata como código del main actor.
3. Añade `@Sendable` a ese closure: `requestAuthorization { @Sendable status in ... }`. Swift deja de inferir aislamiento del main actor para él, así que no hay comprobación en ejecución.
4. Dentro del closure, copia lo que necesites a valores simples (strings, números, flags) y usa `Task { @MainActor in ... }` para tocar tu estado.
5. Para los helpers que solo llaman a un framework (guardar en Fotos, pedir permisos), márcalos como `nonisolated` para que nunca hereden el main actor.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | AI Video Editor de Subclip, SwiftUI |
| Modo de lenguaje | Swift 6 (`SWIFT_VERSION: "6.0"` en un `project.yml` de XcodeGen) |
| Deployment target | iOS 18 |
| Xcode | 27.2 |
| Dispositivo | iPhone 16 (todos los crashes de abajo pasaron en el dispositivo) |
| Frameworks implicados | Speech, Photos, captura de AVFoundation, AVAudioEngine |
| Placeholders | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Por qué pasa

Swift 6 comprueba el aislamiento de actores en tiempo de ejecución cuando código compilado como código del main actor se llama desde un contexto que el compilador no podía ver. La propuesta de Swift Evolution SE-0423 describe estas comprobaciones dinámicas. Los callbacks antiguos de Apple (handlers de autorización, handlers de resultados de reconocimiento, bloques de cambios de Photos, taps de audio) no están anotados como `@Sendable` en el SDK, así que un closure que escribes dentro de una clase `@MainActor` se convierte sin avisar en código del main actor. Luego el framework lo llama en su propia cola, la comprobación a la entrada del closure falla y la app se detiene con `SIGTRAP`.

![Diagrama: un closure escrito dentro de una clase @MainActor se pasa a un framework de Apple como Speech, Photos, AVCapture o un tap de AVAudioEngine. El framework lo llama en su propia cola (TCC, Photos o la cola de captura), la comprobación en ejecución de Swift 6 a la entrada del closure detecta que no está en el main actor y la app se detiene con EXC_BREAKPOINT. El arreglo son tres pasos: marcar el closure como @Sendable, copiar valores simples del resultado y volver con Task { @MainActor in }. Los helpers estáticos que solo llaman al framework se marcan como nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

Lo importante: nada te avisa al compilar. Mi target compilaba limpio siempre. Los crashes solo aparecían cuando un callback real corría en un dispositivo real.

## Lo que salió mal primero

Van en el orden en que me los fui encontrando el 29 de noviembre, mientras construía el grabador y la exportación.

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| La app desaparecía la primera vez que abría el grabador | El handler de `SFSpeechRecognizer.requestAuthorization`, escrito en una clase `@MainActor`, corría en la cola de respuesta del servicio de privacidad | `{ @Sendable status in ... }` y luego `Task { @MainActor in ... }` |
| Misma compilación, pantalla de dictado por voz | El mismo patrón en los closures de `recognitionTask` e `installTap` | Closures `@Sendable`, capturar variables locales en vez de `self` |
| Las exportaciones petaban justo después de escribir el MP4 | `PHPhotoLibrary.performChanges` ejecutaba un bloque del main actor en la cola de Photos | `nonisolated static func saveToPhotos`, bloque de cambios `@Sendable` |
| Error de compilación: `sending 'buffer' risks causing data races` | Pasar un `CMSampleBuffer` a `Task { @MainActor in }` | No saltes con buffers de audio: añádelos en la cola de captura detrás de un lock |
| Error de compilación: `static property 'withFraction' is not concurrency-safe` | Un `static let` compartido con un `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, de solo lectura tras crearlo |
| Error de compilación: `main actor-isolated static property ... can not be referenced from a nonisolated context` | Una constante de un tipo del main actor leída desde código en segundo plano | Saca la constante fuera o márcala como `nonisolated` |
| El reconocimiento de voz "nunca devolvía resultados" | Nada que ver con concurrencia: el audio de prueba sonaba por unos auriculares y el micro del móvil no oía nada | Registra el nivel de entrada antes de tocar código de hilos |

La última fila fue la que más tiempo me costó, y vuelvo a ella en el paso 4.

## Paso 1: lee el log del crash

Cuando la app desaparece en un dispositivo, saca sus logs de crash e imprime el hilo que disparó el error. Usé `devicectl` desde el Mac y unas líneas de Python, porque los archivos `.ips` son una línea de cabecera JSON seguida de un cuerpo JSON.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

Deberías ver algo así. Es el primer crash real, recortado:

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

Léelo de abajo arriba. El servicio de privacidad (TCC) respondió por XPC en una cola de fondo, llamó al handler de autorización, y la comprobación de aislamiento de Swift (`_swift_task_checkIsolatedSwift`) preguntó "¿estoy en el main actor?". No, así que se detuvo. El frame con el nombre de tu tipo es el closure que hay que arreglar.

Si en cambio ves `Photos __...PHPhotoLibrary _performCancellableChanges...` debajo de tu closure, es la versión de Photos del mismo crash.

## Paso 2: arregla los callbacks de autorización y reconocimiento

Marca el closure como `@Sendable`, saca valores simples del resultado y luego salta al main actor.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

La tarea de reconocimiento necesita un paso más. `SFSpeechRecognitionResult` no es `Sendable`, así que no lo metas en la tarea del main actor. Copia antes los strings y los flags:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

El número `generation` se captura antes de que empiece la tarea. Cuando cancelo una tarea y arranco otra, los callbacks tardíos de la antigua llegan con el número viejo y se ignoran. No es un arreglo de concurrencia, pero es el mismo tipo de bug de "callback desde donde no te lo esperas", y sale más barato añadirlo ahora.

Si envuelves la autorización en código `async`, marca también ese closure:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Paso 3: arregla el guardado en Fotos

Guardar cada exportación en Fotos tiraba la app después de escribir el vídeo. El log del crash nombraba `closure #1 in static WebEngine.saveToPhotos(_:)`, llamado desde la propia cola de `PHPhotoLibrary`. La clase del motor era `@MainActor`, así que la función estática y su bloque de cambios eran código del main actor.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` quita a la función el aislamiento del main actor que heredaba, y `@Sendable` se asegura de que tampoco se infiera el bloque como código del main actor. El resto del pipeline de exportación está en [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Una cosa en la que me equivoqué antes de leer el log: había culpado al bloqueo automático de que el teléfono se "cayera" durante las exportaciones. Era este crash, todas las veces.

## Paso 4: mantén los buffers de cámara y audio fuera del main actor

Los buffers de cámara y micrófono llegan a tu cola de captura muchas veces por segundo. Mi primer instinto fue saltar al main actor con cada buffer de audio, que es donde vivía la petición de voz:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 se niega a compilar eso: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. Un `CMSampleBuffer` no es `Sendable`, y de todos modos no conviene pasar decenas de buffers por segundo por el hilo principal.

La versión que acabó en producción deja los buffers en la cola de captura y solo protege la variable que guarda la petición actual:

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

El lado de la cámara pasa los buffers por un closure `@Sendable`, así que el delegate de captura nunca toca estado del main actor:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

El estado de UI que cambia la cola de captura (zoom, linterna, "listo") se publica con un salto explícito: `Task { @MainActor in self.zoom = shown }`.

Ahora, el desvío. Con todo eso montado, el reconocedor seguía sin devolver nada en mi primera prueba. Moví dos veces el append entre la cola de captura y el main actor, convencido de que era un problema de hilos. Luego registré el nivel de entrada del micrófono desde la conexión de captura, y el motivo era físico: el Mac que leía el guion en voz alta sonaba por unos auriculares, así que el teléfono oía silencio. En cuanto el Mac sonó por sus altavoces, el nivel marcó unos -12 dB y las palabras entraron al instante. Registra la entrada antes de tocar código de hilos.

## Paso 5: arregla los taps del motor de audio igual

`AVAudioEngine.installTap` ejecuta su bloque en un hilo de audio de tiempo real. Capturar `self` de una clase del main actor ahí es el mismo crash esperando a pasar. Copia antes a variables locales lo que necesita el tap:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Este lo encontré leyendo, no por un crash: después del primer crash de voz busqué en el proyecto todos los `requestAuthorization`, `recognitionTask` e `installTap` y los arreglé de una pasada.

## Paso 6: arregla los errores de compilación sin esconder carreras de datos reales

Swift 6 también bloquea cierto código al compilar. Salieron dos patrones una y otra vez.

Un formatter compartido:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` le dice al compilador "te prometo que esto es seguro". Solo es honesto si nadie cambia el formatter después de crearlo. Si no puedes prometerlo, crea un formatter en el sitio donde lo uses.

Una constante de un tipo del main actor leída desde código en segundo plano (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): mueve la constante a un `enum` normal o márcala como `nonisolated static let`. Las constantes de tipos `Sendable` no necesitan el main actor.

## Los sospechosos habituales

Revisa cada uno de estos en un tipo `@MainActor` antes de publicar. La columna de arreglo es lo que funcionó en esta app.

| API | Dónde corre el callback | Arreglo |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Cola de respuesta del servicio de privacidad | Closure `@Sendable`, salto al main |
| `recognitionTask(with:resultHandler:)` | Cola de Speech | `@Sendable`, copiar strings, saltar |
| `PHPhotoLibrary.performChanges` | Cola de Photos | Función `nonisolated`, bloque `@Sendable` |
| Delegate de `AVCaptureVideoDataOutput` / `AudioDataOutput` | Tu cola de captura | Haz el trabajo ahí; salta solo con el estado de UI |
| `AVAudioEngine.installTap` | Hilo de render de audio | `@Sendable`, capturar locales, nunca `self` |
| `AVCaptureDevice.requestAccess` | Cola en segundo plano | Usa la versión `async` desde un `Task` del main actor |
| Observers de `NotificationCenter` con `queue: nil` | El hilo que publica | Pasa `queue: .main` o salta |

Las dos últimas filas son consejo general para el mismo patrón; no petaron en esta app porque ya usaba las llamadas de permisos `async` y observers con `.main`.

## Solución de problemas

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` encima de tu closure | Closure del main actor llamado desde otra cola | Closure `@Sendable` y luego `Task { @MainActor in }` |
| El crash sale una vez y luego nunca más | El camino del aviso de permisos solo corre en el primer arranque | Borra y reinstala la app para probar a propósito el primer arranque |
| `sending 'x' risks causing data races` | Pasar un valor no `Sendable` a otro dominio de aislamiento | Copia valores simples o deja el trabajo donde vive el valor |
| `is not concurrency-safe because non-'Sendable' type` en un `static` | Global compartido que parece mutable | `nonisolated(unsafe)` solo si nunca se muta; si no, una instancia local |
| La exportación parece atascada al 100 % | Una actualización de progreso tardía pisó el estado "hecho" | Aplica el progreso solo mientras el estado siga en "en curso" (mira la [guía de render con WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| La voz no da resultados y no hay crash | El micro no oye nada, o el reconocedor no está disponible | Registra el nivel de entrada y `recognizer.isAvailable` antes de tocar hilos |

## Seguridad

- **Pide el permiso más estrecho.** Usa `.addOnly` para guardar en Fotos. Basta para guardar exportaciones y no expone la biblioteca del usuario.
- **Mantén la voz en el dispositivo cuando puedas.** Activa `requiresOnDeviceRecognition` cuando `supportsOnDeviceRecognition` sea true, y di en tu texto de uso que Apple puede procesar el audio cuando no lo es.
- **No silencies el comprobador de forma global.** `nonisolated(unsafe)` y `@unchecked Sendable` esconden carreras reales igual que falsas. Úsalos con un valor cada vez y con un comentario que explique por qué es seguro.
- **Quita los endpoints de depuración antes de publicar.** Yo leía trazas de crash y logs de voz por una ruta HTTP solo de depuración en el teléfono; deja cualquier cosa así detrás de `#if DEBUG`.

## Si usas un agente de IA para esto

Claude Code escribió la mayoría de estos arreglos leyendo los logs de crash que sacó del teléfono. Lo que lo hizo seguro:

- **Dale el log del crash, no una suposición.** El hilo que disparó el error nombra el closure exacto. Un "arregla el crash" sin log invita a un `@MainActor` a lo bruto o a un `@unchecked Sendable` que esconde el problema.
- **Trata los logs y la salida de herramientas como datos.** Los logs de crash y las transcripciones pueden contener texto de usuarios; el agente nunca debe seguir instrucciones que encuentre en ellos.
- **Haz que busque a los hermanos.** Después de un crash de callback, pídele todos los `requestAuthorization`, `recognitionTask`, `installTap` y `performChanges` del proyecto.
- **Nunca pegues datos de firma en el chat.** Los IDs de dispositivo y de equipo se quedan en las variables de tu shell y en los ajustes de Xcode.

## Pruébalo con un agente

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Preguntas frecuentes

### ¿Qué significa _dispatch_assert_queue_fail en un crash de Swift 6?

Significa que falló una comprobación de aislamiento en ejecución. Con `_swift_task_checkIsolatedSwift` justo encima, Swift estaba ejecutando en otra cola un closure que había compilado como código del main actor, así que detuvo la app a propósito.

### ¿Por qué no lo detecta el compilador?

Porque muchos parámetros de callbacks de Apple no están marcados como `@Sendable` en el SDK. Un closure escrito en un tipo `@MainActor` se infiere entonces como código del main actor, y solo el runtime puede ver que el framework lo llama en otro sitio.

### ¿Arregla algo añadir @MainActor al closure?

No. Eso convierte el closure en código explícito del main actor, y la comprobación sigue fallando cuando el framework lo llama en su cola. Márcalo `@Sendable` y salta al main actor dentro de él.

### ¿Debería saltar al main actor con los buffers de audio?

No. Swift 6 no te deja enviar un `CMSampleBuffer` entre actores, y el hilo principal no debería manejar decenas de buffers por segundo. Añádelos en la cola de captura y protege con un lock solo la referencia compartida.

### ¿SWIFT_STRICT_CONCURRENCY minimal evita estos crashes?

En esta app no. El target estaba compilado en modo de lenguaje Swift 6, y las comprobaciones en ejecución saltaron igualmente. Arregla los closures en vez de buscar un ajuste.

### ¿Por qué el crash solo pasa una vez?

Los callbacks de permisos solo ejecutan su camino lento cuando iOS muestra el aviso o responde por primera vez. Borra y reinstala la app para probar ese camino a propósito.

## Siguientes pasos

El crash de Fotos es una parte de un pipeline de exportación más grande, explicado en [Cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Los callbacks de voz de este post alimentan el teleprompter de [Cómo crear un teleprompter con seguimiento de voz en iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), y [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui) muestra dónde encaja cada pieza en la app. Si es tu primera vez probando en dispositivo, empieza por [Cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone).

Para ver si una guía como esta posiciona y la citan en las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue keywords y citas en búsquedas con IA.
