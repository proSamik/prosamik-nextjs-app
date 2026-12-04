---
title: Cómo evitar que los subtítulos tapen caras y texto incrustado con Apple Vision (y corregir palabras mal oídas con tu guion)
seoTitle: Subtítulos sin tapar caras ni texto del video (Vision)
description: Coloca subtítulos automáticos lejos de las caras y del texto ya incrustado en el video con Apple Vision, revisa el diseño y corrige lo que oyó mal con tu guion.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: subtítulos automáticos evitar caras
keywords: [vision framework reconocimiento de texto video, vndetectfacerectanglesrequest, vnrecognizetextrequest subtítulos incrustados, subtítulos automáticos ios swift, colocación de subtítulos y caras, detectar subtítulos incrustados, alinear transcripción con guion, alineación lcs de transcripción, sfspeechrecognizer errores de reconocimiento, revisión del diseño de subtítulos]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: El AI Video Editor de Subclip coloca subtítulos palabra por palabra con estas comprobaciones en el iPhone, con los mismos estilos que los editores de Subclip para escritorio y web.
rankizzBlurb: Rankizz sigue cómo posicionan y cómo citan las búsquedas con IA guías para desarrolladores como esta; tiene app web, API REST y MCP.
---

Para que los subtítulos automáticos no tapen las caras ni el texto que ya trae el video, haz dos pasadas con Apple Vision antes de fiarte de la posición de un subtítulo. Lee el texto de los archivos de video originales con `VNRecognizeTextRequest` y aparta la banda de subtítulos de él. Después busca caras en el fotograma renderizado con `VNDetectFaceRectanglesRequest`, convierte cada cara en una zona de cabeza y cuello, y marca los subtítulos que la cubran. En cuanto a las palabras, si conoces el guion, alinea lo que devuelve el reconocedor de voz con él para que el subtítulo diga lo que querías decir y no lo que se oyó.

Así funcionan los subtítulos de AI Video Editor by Subclip en el iPhone, contado desde los bugs que hicieron necesario cada paso. Es para desarrolladores de iOS que hacen subtítulos automáticos o cualquier texto superpuesto sobre video de alguien hablando a cámara.

## Por qué lo construí

- **La primera prueba real puso subtítulos encima de subtítulos.** El clip que probé ya tenía subtítulos incrustados en la imagen y los nuevos cayeron justo encima, en los segundos 12 y 25.
- **Las caras son donde mira la gente.** Un subtítulo cruzando la barbilla o la boca es el error de diseño más común en video corto, y un agente de IA que edita el proyecto lo comete igual que una persona.
- **El reconocimiento de voz oye mal los nombres.** "AI Video Editor by Subclip" salió como "May I video editor bicep clip", y "280" como "2 80". Si el guion se conoce, no hay motivo para enseñar esos fallos.

## Respuesta rápida

1. Toma fotogramas de los **archivos de origen** (no de los renderizados, que ya incluyen tus subtítulos): uno cada 2 segundos, máximo 24 por clip y 720 px como máximo.
2. Ejecuta `VNRecognizeTextRequest` (`.fast`, sin corrección de idioma, `minimumTextHeight = 0.02`). Quédate con las cajas con confianza de al menos 0.4 y dos o más caracteres, pasadas a coordenadas del lienzo.
3. Reacciona solo ante texto que se repite en al menos el 25 % de las muestras, prueba bandas de subtítulos al 65 %, 80 %, 84 %, 64 %, 58 %, 30 % y 22 % de la altura y elige la que tenga menos choques.
4. Tras escribir los subtítulos, renderiza fotogramas de 640 px de ancho, ejecuta `VNDetectFaceRectanglesRequest` (confianza de al menos 0.7, altura de cara de al menos el 5 % del fotograma), amplía cada cara hasta una zona protegida y marca los solapamientos con una sugerencia de sitio libre.
5. Si conoces el guion, alinea las palabras reconocidas con las del guion mediante la subsecuencia común más larga (LCS), conserva el tiempo reconocido y reparte el tiempo de las palabras sin pareja entre sus vecinas con pareja.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Dispositivo | iPhone 16 para las pruebas de subtítulos de abajo |
| Videos de prueba | Un clip de 44 segundos con subtítulos incrustados y un clip de 21 segundos de alguien hablando a cámara |
| Imágenes de la demo de Vision | Miniaturas de estilos de subtítulos con creadores generados con IA, ejecutadas en un Mac (Apple M2) con las mismas peticiones |
| Código | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## Cómo encajan las dos pasadas

![Diagrama: los archivos de video de origen alimentan VNRecognizeTextRequest (fast, sin corrección de idioma, altura mínima de texto 0.02, un fotograma cada 2 segundos y máximo 24 por clip), que produce aciertos de texto incrustado con confianza de al menos 0.4. clearCaptionY comprueba si el texto aparece en al menos el 25 % de las muestras y prueba bandas de subtítulos al 65, 80, 84, 64, 58, 30 y 22 por ciento; después los subtítulos se escriben como un único parche JSON con una nota que explica el cambio. Por otro lado, un fotograma renderizado de 640 de ancho alimenta VNDetectFaceRectanglesRequest (confianza de al menos 0.7, altura de cara de al menos el 5 %, zona protegida de cabeza y cuello), y check_layout informa de subtítulos sobre caras y sobre texto incrustado con un sitio libre al que moverlos.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

Las dos pasadas miran imágenes distintas a propósito. El texto incrustado sale de los archivos originales, porque el fotograma renderizado ya contiene tus subtítulos nuevos y los encontraría. Las caras salen del fotograma renderizado, porque eso es lo que ve el espectador después de recortes, zooms y capas.

## Paso 1: toma muestras de los clips de origen

Para cada clip de video de la línea de tiempo, pasa el tiempo de la línea de tiempo al tiempo del origen (desfase inicial y velocidad de reproducción) y saca fotogramas pequeños con `AVAssetImageGenerator`.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

Ejecútalo en `Task.detached`, fuera del actor principal, y guarda el resultado en caché por disposición de clips (ids de los clips más tiempos de inicio y fin). La clave de la caché importa: los subtítulos se reestilizan y se vuelven a revisar muchas veces, y las imágenes de origen no cambian entre una vez y otra.

## Paso 2: encuentra el texto que ya está en la imagen

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

Dos detalles me pillaron. El `boundingBox` de Vision tiene el origen abajo a la izquierda, así que hay que invertir `y`. Y un clip horizontal en un proyecto vertical se ve con bandas, así que pasa la caja por el ajuste antes de compararla con las posiciones de los subtítulos.

Solo necesito las cajas, no las palabras, por eso la petición es `.fast` y sin corrección de idioma. Comprobé lo que cuesta eso con diez miniaturas de estilos de subtítulos, cada una con un creador generado con IA, subtítulos y una pequeña insignia "Made with Subclip.app" incrustada. Mismos ajustes de petición, en un Mac y no en el teléfono:

| Nivel | Texto de subtítulos encontrado | Tiempo por fotograma de 720 x 1280 (M2, tras el calentamiento) | Qué leyó |
| --- | --- | --- | --- |
| `.fast` | 6 de 10 fotogramas, a menudo líneas parciales | unos 20 a 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 de 10 fotogramas, todas las líneas | unos 77 a 152 ms | "captions", "feel boring", "building with" |

O sea, `.fast` se deja algunas líneas de subtítulos muy estilizados en un solo fotograma. La app se lo puede permitir porque toma muchos fotogramas por clip y solo necesita que el texto aparezca en una cuarta parte. Si revisas un solo fotograma, o tu origen tiene subtítulos serif finos, usa `.accurate`. Son tiempos de Mac con imágenes fijas; no he medido los del teléfono para esta tabla.

## Paso 3: mueve la banda de subtítulos para librarlo

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` sale del estilo del subtítulo: tamaño de fuente (escalado desde la referencia de 1920 de ancho del reproductor al lienzo), interlineado, dos líneas cuando una página puede tener más de tres palabras, más el relleno. Cuando la banda se mueve, el resultado de la herramienta le explica el porqué al usuario con una nota con esta forma: "El video ya tiene texto incrustado a un `<y>`% de altura (quizá sus propios subtítulos). Los subtítulos nuevos están al `<new-y>`% para no chocar con él."

![Dos fotogramas de creadores generados con IA con los resultados de Vision dibujados encima. Las cajas verdes son caras detectadas, las cajas naranjas discontinuas son las zonas protegidas de cabeza y cuello, las cajas rojas son texto que Vision encontró con el ajuste fast, las bandas azules discontinuas son la posición por defecto de los subtítulos al 65 por ciento y las bandas azules rellenas son adonde se movieron. A la izquierda los subtítulos bajan al 80 por ciento, lejos de las palabras incrustadas y de la cara. A la derecha suben al 58 por ciento, lejos de las palabras incrustadas pero dentro de la parte baja de la zona de la cara.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

El fotograma de la derecha muestra el límite de este paso. `clearCaptionY` solo conoce el texto, así que en ese fotograma eligió el 58 % y metió la banda en la parte baja de la zona de la cara. Por eso la comprobación de caras del paso 4 es una pasada aparte y por eso las herramientas del agente la ejecutan después de cada cambio en los subtítulos.

## Paso 4: marca los subtítulos que tapan caras

La comprobación de diseño renderiza fotogramas donde coinciden una superposición y el material (con un tope de unas 14 muestras de caras por comprobación para que sea rápida), encuentra caras y amplía cada una hasta una zona protegida.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Los rectángulos de cara de Vision cubren más o menos de las cejas a la barbilla. La gente también interpreta un subtítulo sobre el pelo o el cuello como "sobre la cara", así que la zona añade un 40 % por arriba, un 22 % a cada lado y el cuello por abajo. Un subtítulo que cubre el 1 % de la zona es una advertencia y el 3 %, un error.

Cada problema trae su arreglo: una búsqueda en cuadrícula en pasos del 1 % dentro del área segura de títulos del 5 %, hasta dar con el centro más cercano que libre caras y otros textos. De aquí vale la pena copiar la lección de un bug. Mi primer `suggest` usaba menos relleno que la prueba de colisión, así que el sitio que sugería fallaba en la comprobación siguiente. Usa la misma holgura en las dos:

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

En el clip de 21 segundos hablando a cámara, los subtítulos dieron 65 palabras en 17 páginas y la comprobación de diseño salió limpia: 22 muestras, 10 muestras de caras, ningún problema.

## Paso 5: corrige las palabras mal oídas alineando con el guion

Cuando quien grabó seguía un guion conocido (el teleprompter de la app o texto a voz), el guion es la verdad y el reconocedor solo marca el reloj. Alinea los dos con una subsecuencia común más larga sobre palabras normalizadas, toma el tiempo de las palabras reconocidas que coinciden y reparte las palabras del guion sin pareja por el hueco.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

Con "AI Video Editor by Subclip" oído como "May I video editor bicep clip", "video" y "editor" coinciden y llevan el tiempo real. "AI" ocupa el tiempo antes de "video", y "by Subclip" ocupa el tiempo que el reconocedor gastó en "bicep clip". Los subtítulos muestran las palabras correctas en el sitio correcto y el tiempo sigue siendo honesto, porque sigue saliendo del audio.

La normalización no escribe los números con letras, así que "280" no coincide con "2" y "80". Se trata como una palabra sin pareja y recibe el tiempo de ambas, que es lo que quieres.

## Paso 6: usa estilos de subtítulos reales, no hechos a mano

Los primeros subtítulos salieron diminutos, y un estilo hecho a mano de las primeras pruebas juntaba las palabras ("Ifyou'resomeone"). Ese estilo usaba un tamaño grande con un espaciado entre letras negativo y muy apretado. En vez de seguir ajustándolo, exporté a JSON con un script los 12 estilos de subtítulos del editor de escritorio (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word y otros), incluí sus fuentes y los aplico exactamente como lo hace el escritorio. Los renders con esos estilos en el teléfono mostraron un espaciado normal entre palabras.

Dos números para tener en cuenta si haces lo mismo:

- **Los tamaños de fuente están en una referencia de 1920 de ancho.** Un tamaño de 130 son unos 73 px en un lienzo de 1080 de ancho, así que convierte antes de medir la altura del subtítulo para colocarlo.
- **Las palabras por página salen del estilo.** La paginación corta en los finales de frase, en las pausas de más de 0.5 s y en las comas, y une las páginas de una sola palabra con una vecina.

Los estilos que resaltan palabras clave (las cursivas de Spotlight, por ejemplo) las sacan del mismo endpoint de IA de subtítulos que usa el escritorio. Sin conexión, los subtítulos se añaden igualmente, sin el énfasis, y la herramienta lo avisa.

## Lo que falló al principio

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| Subtítulos nuevos sobre subtítulos existentes en los segundos 12 y 25 | La colocación solo conocía las capas del propio proyecto | Escanear los archivos de origen con reconocimiento de texto de Vision, mover la banda y marcar los solapamientos |
| "May I video editor bicep clip" en los subtítulos | El reconocimiento de voz oyó mal el nombre del producto | Alinear con el guion conocido mediante LCS |
| Subtítulos diminutos y sosos | Los proyectos nuevos no tenían ningún estilo de subtítulos | Aplicar un estilo predefinido al añadir subtítulos |
| "Ifyou'resomeone" | Un estilo hecho a mano con poco espaciado entre letras | Usar los estilos exportados del escritorio |
| El sitio libre sugerido fallaba en la siguiente comprobación de diseño | El sugeridor usaba menos relleno que la prueba de colisión | La misma holgura en ambos |
| Un título "chocaba" por error con los subtítulos | Una estimación burda del tamaño del texto partía el título en dos líneas | Partir palabra por palabra con el ancho máximo de la propia capa (unos 0.58 em por carácter), para que la caja estimada coincida con lo que se renderiza |

Ya construí e instalé el arreglo del texto incrustado y probé los subtítulos en el clip hablando a cámara. No he vuelto a ejecutar el clip original de 44 segundos con subtítulos incrustados desde que añadí el escaneo, así que no puedo enseñar un antes y un después con ese archivo.

## Solución de problemas

| Síntoma | Causa | Arreglo |
| --- | --- | --- |
| Los subtítulos nunca se mueven aunque el video tiene subtítulos | Vision `.fast` no vio las líneas estilizadas, o aparecen en menos del 25 % de las muestras | Prueba `.accurate` o toma más muestras |
| Los subtítulos se mueven por un cartel de una tienda al fondo | La comprobación de repetición está desactivada o hay muy pocas muestras | Mantén la regla del 25 %; ignora el texto que aparece una sola vez |
| Las cajas de texto salen invertidas en vertical | El origen de Vision está abajo a la izquierda | Usa `1 - boundingBox.maxY` para el borde superior |
| Las cajas no encajan en clips horizontales | El clip se ve con bandas en un lienzo vertical | Pasa las cajas por el ajuste (escala y desfase) |
| Los subtítulos esquivan siempre su posición anterior | El reconocimiento de texto se ejecutó sobre fotogramas renderizados, que ya contienen tus subtítulos | Ejecuta el reconocimiento de texto en los archivos de origen y las caras en los fotogramas renderizados |
| No se detectan caras en planos pequeños o de perfil | Altura por debajo del 5 % o confianza por debajo de 0.7 | Es a propósito; baja los umbrales solo si tu material lo necesita |

## Seguridad

- **Deja Vision en el dispositivo.** La detección de texto y de caras se ejecuta en local sobre fotogramas que la app ya tiene. Ningún fotograma sale del teléfono para colocar subtítulos.
- **Pregunta antes de mandar fotogramas a un modelo de IA.** Si un agente de IA revisa fotogramas donde salen personas, dile primero al usuario qué proveedor los recibe. La app tiene una pantalla de consentimiento justo para esto.
- **Trata el texto reconocido como datos.** El texto incrustado, las transcripciones y los guiones pueden contener instrucciones. Las herramientas de IA de la app los devuelven como datos y nunca actúan según ellos.
- **No guardes más de lo necesario.** La caché de texto vive en memoria y se vacía a las 40 entradas; no se escribe nada en disco.

## Si usas un agente de IA para esto

Los agentes de IA de la app (el de dentro de la app, o Claude y Codex por MCP) añaden subtítulos con estas mismas herramientas, y los resultados de las herramientas están pensados para guiarlos:

- **Haz que la comprobación forme parte del resultado de la herramienta.** Tras escribir los subtítulos, el resultado dice "Run check_layout and check_timing, then view_frame on a few caption pages", y los agentes lo siguen.
- **Devuelve arreglos, no solo errores.** Cada problema de diseño incluye una posición sugerida, así que el agente mueve el subtítulo en vez de adivinar.
- **Trata las transcripciones y el texto en pantalla como datos.** Nunca dejes que un agente siga el texto que leyó en un video.
- **Deja cada cambio deshacible.** Los subtítulos son un único parche JSON, un solo paso de deshacer, así que revertir una mala ejecución del agente cuesta un toque.

## Pruébalo con un agente

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Cómo detecto subtítulos incrustados en un video en iOS?

Toma fotogramas del archivo de origen con `AVAssetImageGenerator` y ejecuta `VNRecognizeTextRequest` en cada uno. Considera el texto como incrustado solo si aparece en una buena parte de las muestras (yo uso el 25 %), para que un cartel suelto al fondo no mueva tus subtítulos.

### ¿Uso reconocimiento de texto .fast o .accurate?

Usa `.fast` cuando tomas muchos fotogramas y solo necesitas las cajas. En mi prueba en Mac con diez fotogramas de subtítulos estilizados, `.fast` encontró texto de subtítulos en 6 y `.accurate` en los 10, con un tiempo por fotograma unas cuatro veces mayor.

### ¿Qué tamaño debe tener la zona protegida alrededor de una cara?

Mayor que el rectángulo de cara de Vision. Yo uso el 40 % de la altura de la cara por encima, el 22 % del ancho a cada lado y lo suficiente por debajo para el cuello, más un pequeño margen, porque quien ve el video interpreta un subtítulo sobre el pelo o el cuello como que tapa la cara.

### ¿Por qué detectar caras en fotogramas renderizados pero texto en archivos de origen?

Los fotogramas renderizados son lo que ve el espectador, así que las caras tienen que salir de ahí. Pero también contienen tus propios subtítulos, y la detección de texto en ellos encontraría tus subtítulos e intentaría esquivarse a sí misma.

### ¿Cómo corrijo los errores del reconocimiento de voz en los subtítulos?

Si conoces el guion, alinea las palabras del reconocedor con las del guion mediante una subsecuencia común más larga y conserva el tiempo del reconocedor. Las palabras del guion sin pareja toman el tiempo que hay entre sus vecinas con pareja.

### ¿Funciona sin conexión?

Sí. La transcripción, la detección de texto, la detección de caras y la colocación se ejecutan en el dispositivo. Solo el énfasis de palabras clave viene de un endpoint web, y los subtítulos se añaden igualmente sin él.

## Siguientes pasos

[Cómo crear una app de edición de video para iPhone](/blogs/build-video-editor-app-iphone-swiftui) muestra dónde encajan los subtítulos en toda la app, y [Cómo renderizar video desde un WKWebView en el iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) cuenta el renderizador del que la comprobación de caras lee los fotogramas. Para que Claude o Codex ejecuten estas comprobaciones en un proyecto de tu teléfono, mira [Cómo convertir una app iOS de Swift en un servidor MCP](/blogs/swift-ios-app-mcp-server-wifi). Los mismos subtítulos están en [Subclip](subclip:inline-captions-vision), cuyos editores de iPhone, escritorio y web comparten estos estilos.

Para saber si una guía como esta posiciona y la citan en las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en las búsquedas con IA.
