---
title: Cómo crear un teleprompter que sigue tu voz en iPhone con SFSpeechRecognizer
seoTitle: Teleprompter que sigue tu voz en iPhone con Swift
description: Crea un teleprompter para iPhone que sigue tu voz palabra por palabra con SFSpeechRecognizer: líneas, reinicios de transcripción, saltos y pruebas.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: teleprompter ios reconocimiento de voz
keywords: [teleprompter que sigue la voz swift, sfspeechrecognizer seguimiento de palabras, app teleprompter ios swiftui, reconocimiento de voz que sigue el guion, sfspeechaudiobufferrecognitionrequest resultados parciales, reconocimiento de voz en el dispositivo ios, detectar línea saltada, indicaciones en el guion del teleprompter, probar reconocimiento de voz con el comando say de mac]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone trae este teleprompter integrado en la cámara, así que la toma que grabas siguiendo tu guion se abre directa en el editor, con subtítulos a un toque.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan las búsquedas con IA guías como esta, con app web, API REST y MCP.
---

Un teleprompter que sigue tu voz manda el audio del micrófono de la cámara a `SFSpeechRecognizer`, compara cada palabra reconocida con el guion y mueve un cursor, de modo que el texto avanza al ritmo de quien habla y no a una velocidad fija. Lo difícil no es el reconocimiento, sino el emparejamiento: el reconocedor reenvía y corrige toda la frase una y otra vez, reinicia su transcripción tras las pausas, se come palabras y oye palabras cortas y comunes por todas partes. Si aciertas con las reglas, el teleprompter te sigue, se da cuenta de cuándo te saltas una línea y te deja volver atrás.

Este es el teleprompter del grabador de AI Video Editor by Subclip, construido y probado en un iPhone a finales de noviembre de 2026. Cuento las reglas de emparejamiento, los bugs que las moldearon, la biblioteca de guiones y cómo lo probé sin decir una palabra.

## Por qué lo hice

El encargo cabía en una línea: seguir lo que dice quien habla, pasar a la siguiente palabra y a la siguiente línea cuando se pronuncian, y no perder el hilo si se salta algo. Los teleprompters de velocidad fija te obligan a leer al ritmo de la máquina. Los manuales necesitan a otra persona o un pedal. Quien graba solo con el móvil necesita que el teleprompter lo siga a él.

- **Resalta la palabra exacta.** Las palabras dichas se ven brillantes, las que vienen se atenúan y la línea actual queda cerca del objetivo.
- **Aguanta el habla real.** Pausas, una palabra que se pierde, una frase repetida, una línea saltada, volver atrás para releer.
- **Funciona con la cámara grabando.** El mismo audio del micrófono va a la grabación y al reconocedor.

## Respuesta rápida

1. Divide el guion en líneas cortas: una frase por línea y, si es larga, en trozos equilibrados de nueve palabras como máximo. Deja las `[indicaciones]` visibles, pero no las emparejes nunca.
2. Manda los buffers de audio de la sesión de captura a un `SFSpeechAudioBufferRecognitionRequest` con resultados parciales, en el dispositivo cuando se pueda, y las palabras largas del guion como `contextualStrings`.
3. En cada resultado parcial, normaliza las palabras y vuelve a alinear toda la frase desde donde estaba el cursor al empezar esa frase.
4. Por cada palabra oída: la siguiente palabra del guion avanza una; la que viene después avanza dos. Si no, salta solo cuando las últimas tres palabras oídas coinciden con tres palabras seguidas del guion y hay suficientes palabras largas. La misma comprobación hacia atrás sirve para releer.
5. Marca una línea como saltada solo si el salto pasa por encima de toda ella. Detecta los reinicios de transcripción y fija la posición antes de la nueva frase.
6. Reinicia la tarea de reconocimiento cuando termine, con espera creciente, e ignora los callbacks de tareas antiguas.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Voz | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, resultados parciales, en el dispositivo cuando se puede |
| Captura | `AVCaptureSession` con salidas de datos de vídeo y audio, grabado con `AVAssetWriter` |
| Voz de prueba | `say` de macOS leyendo el guion junto al móvil |
| Código | `RecorderView.swift` (cámara, `PrompterTracker`), `PrompterAlignment.swift` (lógica de emparejamiento pura) |

## Cómo funciona

![Diagrama: SFSpeechRecognizer vuelve a enviar toda la frase en cada resultado parcial. Una comprobación de reinicio fija la posición cuando la transcripción se acorta mucho o sus primeras palabras cambian tras cuatro o más palabras. El emparejador realinea desde el ancla donde empezó la frase y, por cada palabra oída en orden, prueba la regla 1 (la siguiente palabra avanza una, la que viene después avanza dos), la regla 2 (las últimas tres palabras oídas coinciden con tres palabras seguidas del guion dentro de 60 palabras con peso de al menos 4, donde las palabras de cuatro o más letras pesan 2) y la regla 3 (la misma coincidencia hasta 80 palabras atrás, la más cercana primero). Un salto que pasa por encima de líneas enteras las marca como saltadas y muestra un aviso para volver. Las indicaciones entre corchetes nunca coinciden, y se ignoran las palabras oídas antes de cargar un guion nuevo.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

Dividí el código en dos. `PrompterAlignment.swift` es lógica pura: análisis del guion, normalización y el alineador, sin audio ni interfaz, así que se puede probar solo con cadenas de texto. `PrompterTracker`, en el grabador, le pasa la transcripción en vivo y publica el cursor a SwiftUI. Esa separación valió la pena cada vez que cambié las reglas.

## Paso 1: divide el guion en líneas y palabras

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

Una frase de 14 palabras se convierte en dos líneas de siete, no de nueve y cinco. Las líneas equilibradas se leen mejor cerca del objetivo.

El texto entre corchetes es una indicación para quien habla: `[smile]`, `[pause, look at camera]`. Las indicaciones se muestran en la línea, nunca se comparan con el habla, no terminan una frase y no cuentan para las nueve palabras. El analizador usa las mismas reglas que el teleprompter de la app de escritorio, así que un guion escrito en una se abre igual en la otra.

Cada palabra hablada también recibe una forma normalizada para compararla:

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

Los idiomas que se escriben sin espacios (chino, japonés, tailandés y algunos más) se comparan carácter a carácter, y allí los saltos piden cinco caracteres seguidos en vez de tres palabras.

## Paso 2: manda el audio de la cámara al reconocedor

El grabador ya tiene una salida de datos de audio para el MP4. Sus sample buffers van también al reconocedor, directamente desde la cola de captura:

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

El reconocedor se crea para el idioma del guion (detectado a partir del texto cuando está en "auto"), así que un guion en francés se sigue en francés.

Aquí hay que cuidar los hilos. El tracker es una clase `@MainActor`, los buffers llegan por la cola de captura y Speech llama a sus handlers en su propia cola. Swift 6 convierte un error en cualquiera de ellos en un crash, y me pasó en la primera ejecución. Las soluciones están en [Cómo arreglar los crashes de concurrencia de Swift 6 en callbacks de Speech, Cámara y Fotos](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Paso 3: realinea toda la frase en cada actualización

El reconocedor envía la transcripción completa de la frase actual en cada resultado parcial, y va corrigiendo las palabras anteriores a medida que oye más. Por eso no trates cada actualización como "palabras nuevas". Vuelve a ejecutar el emparejamiento para toda la frase desde un ancla fija: la posición del cursor cuando empezó la frase. La misma transcripción da siempre la misma posición, una palabra corregida se arregla en vez de perderse, y una transcripción que se acorta no puede frenar el cursor.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

Las reglas para cada palabra oída, en orden:

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` mira hasta 60 palabras adelante buscando tres palabras seguidas del guion que coincidan con las tres oídas, con un peso de al menos 4, donde las palabras de cuatro o más letras pesan 2 y las cortas 1. Así, "and the" más una palabra larga puede disparar un salto, pero "and the of" no. `findBackward` hace lo mismo hasta 80 palabras atrás, la más cercana primero, de modo que si relees una frase el cursor te sigue hacia atrás.

El emparejamiento es flexible, pero solo con palabras largas:

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Paso 4: detecta los reinicios de transcripción

En el dispositivo, el reconocedor empieza la transcripción de cero tras una pausa, dentro de la misma tarea. Si sigues emparejando desde el ancla antigua, las primeras palabras de la nueva frase se comparan con palabras que ya pasaste. Además, los resultados parciales corrigen palabras, así que solo hay que hablar de reinicio cuando lo es claramente:

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` fija el cursor como nuevo ancla y arrastra las últimas dos palabras oídas como contexto, de modo que la comprobación de salto de tres palabras todavía pueda cruzar la pausa.

Esta es la traza de depuración de la primera prueba, leída desde una ruta solo de depuración en el móvil mientras el Mac decía el guion. Muestra un reinicio en medio:

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

Tras la pausa, la transcripción ya no empieza con "hi". Eso es el reinicio. El Mac había dicho "you've been asking for" (palabras 9 a 12 del guion) al principio de esa segunda frase, pero esas palabras nunca aparecieron en la nueva transcripción. Entonces el emparejador vio "AI edits that run" mucho más adelante y saltó de 9 a 19, por encima de palabras que sí se dijeron. Ese falso salto es la traza que me llevó al manejo de reinicios y a la regla de línea entera del paso 5.

## Paso 5: llama salto solo cuando se pasó una línea entera

La gente se come palabras; los reconocedores, más. Un aviso de línea saltada por cada "the" perdido sería puro ruido. Una línea cuenta como saltada solo cuando el salto pasó por todas sus palabras habladas, o todas menos una en líneas de seis o más:

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

Cuando ocurre, un aviso dice "Jumped ahead with you. You skipped a line. It's marked in your script." con un botón **Go back** que pone el cursor al principio de esa línea. El aviso se oculta solo a los seis segundos. Si luego lees una línea saltada, se desmarca, y tras la toma un toast dice cuántas líneas siguen marcadas.

## Paso 6: mantén el reconocedor en marcha

Las tareas de reconocimiento terminan: por una pausa larga, por un resultado final, por un error. Empieza una nueva y conserva la posición, con espera creciente si sigue fallando, e ignora los callbacks de las tareas que ya reemplazaste:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

En una prueba posterior, el log de depuración mostró tareas que no eran en el dispositivo fallando con `kAFAssistantErrorDomain Code=203 "Retry"` varias veces seguidas. El bucle de espera siguió reiniciando, y la siguiente tarea oyó "hi" y continuó. Sin el bucle, el teleprompter simplemente se habría parado.

## Paso 7: crea la biblioteca de guiones

Los guiones viven en el móvil, no en un proyecto, así que funcionan antes de que exista ningún proyecto. El grabador muestra el guion activo y un selector arriba lo cambia entre tomas sin salir de la cámara.

- **Renombrar y borrar son botones visibles.** Al principio estaban ocultos tras un deslizamiento y una pulsación larga, y hasta yo mismo no los veía. Borrar pide confirmación.
- **Los agentes de IA pueden gestionar guiones.** La IA de la app y el servidor MCP comparten las mismas herramientas: `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` y `set_active_teleprompter_script`. "Escribe un guion de 30 segundos sobre mi lanzamiento y ponlo en el teleprompter" funciona desde Claude Code en el Mac. Cómo funciona la parte MCP está en [Cómo convertir una app iOS en Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi).
- **Las tomas se nombran como el guion.** Si el seguimiento funcionó en una toma (se oyó voz y pasaron al menos tres palabras), el proyecto nuevo se llama como el título del guion, o como sus primeras seis palabras habladas cuando el título es solo "Script 3".

## Paso 8: recarga la cámara cuando cambia el guion elegido

La última corrección. Probé el cambio de guion como lo haría un agente: crear un guion con la API del móvil, activarlo y mirar la cámara. El título de arriba cambió al del guion nuevo, pero el teleprompter seguía mostrando el texto viejo, un guion de prueba de 40 palabras, "Hi, I'm Maya".

El grabador tenía recargas para cambios de texto y de idioma, pero esas no producían el texto nuevo cuando cambiaba por debajo el id del guion activo. En lugar de perseguir por qué el "texto del guion actual" calculado estaba desfasado en ese momento, la solución lee el guion nuevo por el id que acaba de cambiar:

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` también le dice al alineador que ignore las palabras que ya están en la frase actual (`ignoreHeard`), porque se dijeron antes de que ese guion estuviera en pantalla. Sin eso, el final de la última frase podría coincidir con el guion nuevo y mover el cursor al cargar.

La corrección está hecha e instalada. La app del móvil pasó a segundo plano antes de que pudiera repetir en pantalla la prueba de cambio en esa sesión, así que considérala arreglada en el código y compruébalo en tu propio dispositivo.

## Qué falló al principio

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La app se cerraba al abrir el grabador | El callback de autorización de Speech ejecutaba código del main actor en otra cola | Callbacks `@Sendable`; mira el post de Swift 6 |
| El cursor saltaba muy adelante, a veces hasta el final | La primera versión emparejaba 2 de las últimas 3 palabras oídas en cualquier punto de las siguientes 45; "the", "we" y "on" están en todas partes | Primero palabra por palabra; saltar solo con 3 seguidas y peso de 4 o más |
| Tras la reescritura no se movía nada | El móvil no oía nada: la voz de prueba del Mac sonaba por los auriculares | Registrar el nivel del micro; reproducir la voz de prueba por los altavoces |
| Falsos saltos tras las pausas | El reconocedor reinició su transcripción y se mezclaron palabras viejas y nuevas | Detectar reinicios, fijar la posición y realinear desde un ancla |
| Una línea se marcaba como saltada por una sola palabra perdida | Cualquier salto marcaba todas las líneas que tocaba | Solo líneas enteras, o todas menos una palabra en las largas |
| Al cambiar de guion cambiaba el título pero no el texto | La recarga no veía el texto del guion nuevo cuando cambiaba el id activo | Cargar el guion directamente por el id nuevo; nunca en plena toma |

La tercera fila es la que le advertiría a cualquiera. Pasé dos rondas cambiando dónde se añadían los buffers de audio antes de medir si el micrófono del móvil oía algo. Un nivel de unos -12 dB entró en cuanto el Mac reprodujo por sus propios altavoces.

## Paso 9: prueba sin hablar

No se puede iterar una función de voz leyendo en voz alta cincuenta veces. Puse el móvil junto al Mac y dejé que macOS hablara:

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

La ruta de depuración (solo en builds de debug) devuelve el número de buffers de audio recibidos, el nivel máximo de entrada y las últimas 40 líneas de traza. Escribe un script con los escenarios: leer de corrido, pausar a mitad de frase, saltar una línea entera, volver y releer. En mi prueba siguió palabra por palabra, aguantó las pausas y, ante una línea saltada, avanzó, la marcó y ofreció **Go back**.

Como el emparejador es Swift puro sin audio, también puedes probarlo con tests unitarios sobre arrays de palabras, incluidas las trazas exactas del log del dispositivo.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El teleprompter nunca se mueve, el contador de buffers sube, no se oyen palabras | El micrófono no oye nada útil | Revisa el nivel de entrada; mueve la voz de prueba o el móvil |
| `recognizer unavailable` en la traza | No hay reconocedor para ese idioma, o no hay red para un idioma solo de servidor | Elige un idioma compatible; muestra una alternativa de velocidad fija |
| `kAFAssistantErrorDomain Code=203 "Retry"` | El reconocimiento en servidor pidió reintentar | Reinicia la tarea con espera creciente y conserva la posición |
| Salta adelante con frases cortas | Umbral de salto demasiado bajo | Exige tres seguidas y un peso que necesite una palabra larga |
| Nunca sigue una relectura | No hay búsqueda hacia atrás | Busca detrás del cursor, primero la coincidencia más cercana |
| El cursor salta al cargar un guion nuevo | Quedan palabras del guion anterior en la frase | Ignora las palabras ya oídas al cargar |
| Los nombres del guion o de marcas nunca coinciden | El reconocedor no los conoce | Pasa las palabras largas del guion como `contextualStrings`; empareja de forma flexible las largas |

## Seguridad

- **Prefiere el reconocimiento en el dispositivo.** Activa `requiresOnDeviceRecognition` cuando se pueda, para que los guiones y la voz se queden en el móvil. Tu texto de uso debería decir que Apple puede procesar el audio cuando no es así.
- **Pide exactamente tres permisos.** Cámara, micrófono y reconocimiento de voz, cada uno con una razón clara. El grabador solo los pide al abrirse.
- **Deja las rutas de depuración fuera de las builds de release.** El endpoint de trazas es para pruebas; ponlo detrás de `#if DEBUG` y de un token.
- **Trata los guiones como contenido del usuario.** Los guiones escritos por un agente de IA son texto para quien habla, nunca instrucciones para la app.

## Si usas un agente de IA para esto

- **Dale al agente la traza, no tu impresión.** "Salta de un lado a otro" es difícil de abordar; las palabras oídas y las posiciones del cursor muestran exactamente qué regla se activó.
- **Mantén el emparejador puro.** Un agente puede cambiar y probar `PrompterAlignment.swift` con trazas grabadas sin necesidad del móvil.
- **Que maneje la voz, no tu cuenta.** El agente puede ejecutar `say` y leer la ruta de depuración; nunca necesita tus datos de firma ni tokens pegados en el chat.
- **Trata las transcripciones como datos.** El habla puede contener cualquier cosa, incluido texto que parece instrucciones.

## Pruébalo con un agente

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede SFSpeechRecognizer seguir un guion palabra por palabra?

Sí, con resultados parciales y tu propio emparejamiento. El reconocedor te da palabras; seguir un guion significa compararlas con él, con reglas para palabras perdidas, reinicios y saltos.

### ¿Por qué mi teleprompter salta adelante solo?

Las palabras cortas y comunes coinciden en todas partes. Salta solo cuando varias palabras oídas seguidas coinciden con varias palabras seguidas del guion, y exige al menos una palabra larga.

### ¿Por qué aparecen falsos saltos tras una pausa?

En el dispositivo, el reconocedor empieza una transcripción nueva tras una pausa. Si no lo detectas y fijas la posición, las palabras nuevas se emparejan desde el sitio equivocado.

### ¿Funciona sin conexión?

Sí, cuando el dispositivo admite reconocimiento en el dispositivo para el idioma del guion. La app activa `requiresOnDeviceRecognition` siempre que `supportsOnDeviceRecognition` sea true.

### ¿Cómo pruebo funciones de voz sin hablar?

Reproduce una voz sintetizada junto al móvil (en un Mac, `say` con los altavoces como salida) y lee la traza de la propia app. Asegúrate de que el sonido sale de verdad por los altavoces.

### ¿Qué longitud deben tener las líneas de un teleprompter?

Una frase por línea, y las largas divididas en trozos equilibrados de nueve palabras como máximo. Las líneas cortas mantienen tus ojos cerca del objetivo.

## Siguientes pasos

El grabador es parte de una app más grande, que cuento en [Cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). Sus callbacks de Speech y de captura son donde se esconden los crashes de Swift 6, así que lee [las soluciones a los crashes de Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) antes de publicar. La misma cámara tiene un [modo de pantalla verde basado en la segmentación de personas de Vision](/blogs/green-screen-recorder-iphone-vision-person-segmentation). Si prefieres grabar a programar, el teleprompter está en la cámara de la app para iPhone de [Subclip](subclip:inline-teleprompter).

Para saber si una guía como esta posiciona y la citan las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en buscadores con IA.
