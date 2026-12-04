---
title: Cómo crear una grabadora de pantalla verde en iPhone con la segmentación de personas de Vision
seoTitle: Grabadora de pantalla verde en iPhone con Vision
description: Grábate sobre cualquier clip o foto en iPhone sin pantalla verde: segmentación de personas de Vision, blendWithMask y AVAssetWriter, con mediciones.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: pantalla verde ios swift
keywords: [segmentación de personas vision, vngeneratepersonsegmentationrequest, grabadora de pantalla verde iphone, fondo virtual ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, avsamplebufferdisplaylayer vista previa, grabador de reacción a vídeo ios, nivel de calidad de segmentación fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: El editor de vídeo con IA de Subclip para iPhone trae este modo pantalla verde en su cámara, para que grabes una reacción o una reseña sobre un clip y lo edites al momento.
rankizzBlurb: Rankizz sigue cómo posicionan y cómo las citan los buscadores con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

Puedes crear una grabadora de pantalla verde en iPhone sin pantalla verde. Para cada frame de la cámara, lanzas `VNGeneratePersonSegmentationRequest` de Vision para sacar una máscara de la persona, mezclas la cámara sobre un clip o una foto de fondo con `blendWithMask` de Core Image, y mandas el resultado tanto a la vista previa como a `AVAssetWriter`. La persona queda delante de lo que quiera comentar o reseñar, como en los modos para creadores de Edits de Instagram, Snapchat y X.

Este post trata del modo pantalla verde del grabador de AI Video Editor by Subclip. Voy a ser claro con las pruebas: el código de abajo es el que salió en la app y funciona en el móvil, pero no he medido fps, calor ni calidad de bordes en el propio iPhone. Lo que sí medí, en un Mac, es cómo se comparan los tres niveles de calidad de segmentación en velocidad y bordes. Lee los números como una guía del compromiso, no como benchmarks del teléfono.

## Por qué lo hice

Quería un segundo modo de grabación junto al teleprompter: preparas un clip o una imagen y luego te grabas delante para reaccionar o hacer una reseña. Es un formato muy común y todas las apps de creadores tienen su versión.

- **Sin tela verde ni estudio.** La segmentación funciona en una habitación normal.
- **Cualquier fondo.** Una foto, una grabación de pantalla, un gráfico, otro vídeo en bucle mientras hablas.
- **Grabado como un solo vídeo.** El compuesto es lo que va al MP4, así que se abre en el editor como cualquier otra toma.

## Respuesta rápida

1. Mantén tu `AVCaptureSession` de siempre, con una salida de datos de vídeo (1080 x 1920 en vertical) y una de audio.
2. Crea un solo `VNGeneratePersonSegmentationRequest` con `qualityLevel = .balanced` y `outputPixelFormat = kCVPixelFormatType_OneComponent8`, y reutilízalo en todos los frames.
3. En `captureOutput`, ejecuta la petición sobre el pixel buffer de la cámara, escala la máscara al tamaño de la cámara, difumina un poco su borde y mezcla: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Renderiza en un pixel buffer de un `CVPixelBufferPool`, encólalo en un `AVSampleBufferDisplayLayer` para la vista previa y añádelo con un `AVAssetWriterInputPixelBufferAdaptor` mientras grabas.
5. Para fondos de vídeo, lee el frame actual de un `AVPlayerItemVideoOutput` y pon el reproductor en bucle.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, iOS 18 como objetivo |
| Dispositivo donde corre el modo | iPhone 16 (compilado e instalado; sin benchmark) |
| Mediciones de este post | MacBook con Apple M2, una imagen fija de 720 x 1280, 10 ejecuciones por nivel tras un calentamiento, 5 repeticiones |
| Imagen de prueba | Miniatura de un preset de subtítulos con un creador generado con IA, no una persona real |
| Código | `GreenScreen.swift`, `CameraRecorder` en `RecorderView.swift` |

## Cómo viaja un frame

![Diagrama: AVCaptureSession produce un frame de cámara vertical de 1080 por 1920 y descarta los frames tardíos. VNGeneratePersonSegmentationRequest con el nivel de calidad balanced genera en el dispositivo una máscara OneComponent8 para cada frame. Core Image escala la máscara al tamaño de la cámara con aspect fill, difumina el borde con 1.2 y ejecuta blendWithMask con la persona, el fondo y la máscara. El fondo es un CIImage para fotos o un AVPlayer con AVPlayerItemVideoOutput para vídeos, leído en el host time actual. El resultado se renderiza en un CVPixelBuffer BGRA de 1080 por 1920 reutilizado de un pool, y luego se encola en un AVSampleBufferDisplayLayer para la vista previa y se añade con un AVAssetWriterInputPixelBufferAdaptor a la grabación H.264 con audio del micrófono.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Todo ocurre en la cola de captura, una vez por frame. El compuesto se hace una sola vez y se usa dos veces, en la vista previa y en el archivo, así que lo que ves es lo que se graba.

## Paso 1: crea la petición una sola vez

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

Reutilizar una sola petición y un solo `CIContext` importa: ambos son caros de crear y los vas a llamar 30 veces por segundo. `.cacheIntermediates: false` evita que Core Image guarde las imágenes intermedias de cada frame.

La clase es `@unchecked Sendable` porque solo se usa desde la cola de captura. Es una promesa al compilador, así que cúmplela: no llames a `composite` desde ningún otro sitio.

## Paso 2: compón cada frame de la cámara

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

Tres detalles hacen que todo encaje:

- **Escala la máscara antes de rellenar.** La máscara llega mucho más pequeña que el frame de la cámara. Primero escálala al tamaño de la cámara y luego aplica el mismo aspect fill que a la cámara, o el recorte se desplaza respecto a la persona.
- **Difumina un poco el borde.** Un desenfoque gaussiano de 1.2 sobre la máscara suaviza el borde dentado sin crear un halo visible.
- **Recorta después del desenfoque.** Desenfocar amplía el extent de la imagen; vuelve a recortar al tamaño de salida antes de renderizar.

`fill` es un aspect fill normal: escala por la proporción mayor, centra y recorta. Usar la misma función para la cámara, la máscara y el fondo mantiene las tres alineadas.

## Paso 3: lee el fondo

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

Un fondo de vídeo es un `AVPlayer` en silencio con un `AVPlayerItemVideoOutput` conectado, que hace bucle volviendo a cero al terminar. Cuando empieza la grabación, el fondo se reinicia desde el principio, así que tu reacción coincide con el clip en todas las tomas. El fondo no se puede cambiar durante una toma.

## Paso 4: vista previa y grabación del mismo frame

En el delegado de captura, compón una vez y usa el buffer dos veces:

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

La vista previa es un `AVSampleBufferDisplayLayer` dentro de un pequeño `UIViewRepresentable`, superpuesto a la vista previa normal de la cámara cuando el modo pantalla verde está activo. Cada display buffer se marca como "mostrar de inmediato", así que la capa no espera a un timebase. El writer usa un adaptador de pixel buffers porque el compuesto es un pixel buffer nuevo, no el sample buffer de la cámara.

La salida de vídeo tiene `alwaysDiscardsLateVideoFrames = true`. Si alguna vez componer tarda más que un frame, la cámara descarta frames en lugar de formar una cola.

## Lo que cuestan los niveles de calidad

Esta es la parte que medí, en un Mac y no en el teléfono. Mismos ajustes de petición que en la app, un frame de 720 x 1280 de un creador generado con IA, diez ejecuciones por nivel tras un calentamiento, repetido cinco veces:

| `qualityLevel` | Tamaño de máscara devuelto | Tiempo mediano por frame (Mac M2) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 a 8 ms |
| `.balanced` (la elección de la app) | 384 x 512 | 18 a 29 ms |
| `.accurate` | 1512 x 2016 | 55 a 102 ms |

![Tres paneles: un creador generado con IA en una habitación con un subtítulo incrustado, la máscara blanca de la persona del nivel de calidad balanced, y el creador mezclado sobre un fondo de gráfico con la etiqueta "The clip you react to". Debajo, la misma cara ampliada en los niveles fast, balanced y accurate: fast tiene un borde dentado que recorta la oreja, balanced tiene un borde suave con un ligero halo y accurate sigue mejor la oreja y la mandíbula.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

Qué sugiere esto y qué no:

- **`.fast` se nota.** La máscara es diminuta y el borde se ve escalonado, cortando la oreja.
- **`.accurate` es para imágenes fijas.** Incluso en un Mac tardó 55 ms o más por frame, casi el doble del presupuesto de 33 ms de 30 fps.
- **`.balanced` es la opción realista para vídeo en directo**, y es la que usa la app. En el M2 cabía en el presupuesto con margen para Core Image y la codificación. Si pasa lo mismo en un iPhone 16, con la cámara, el codificador y el reconocedor funcionando a la vez, no lo he medido.
- **Lo que se solape con el cuerpo se queda.** El subtítulo incrustado en esta imagen de prueba ("should") está sobre la camiseta del creador, así que forma parte de la persona y sobrevive al recorte. Una cámara real no tendrá subtítulos, pero un objeto en la mano o un micrófono se comportarán igual.

## Lo que no he verificado

Prefiero decirlo claro antes que insinuar un benchmark:

- **Fps en el teléfono.** Sin medir. Si lo montas, registra el tiempo de cada llamada a `composite` y cuenta los frames descartados antes de publicar.
- **Calor y batería.** Sin medir. Segmentación más Core Image más H.264 en cada frame es trabajo de verdad; prueba una toma de 5 minutos.
- **Calidad de bordes con cámara real.** Solo he comparado niveles con la imagen fija de arriba. El pelo, las gafas, la poca luz y los fondos cargados son donde la segmentación sufre, y no los he probado.
- **La vista previa en capturas de pantalla.** iOS deja las capas de cámara y vídeo fuera de las capturas de la app, así que mis capturas automáticas mostraban los controles del modo pero no el compuesto. Compruébalo con tus propios ojos en el dispositivo.
- **Audio y vídeo en una sola cola.** En esta app, los buffers de audio comparten la cola de captura con la composición. Si componer va lento, el audio espera detrás. No he visto ningún problema, pero tampoco lo he medido; una cola de audio aparte eliminaría el riesgo.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El recorte está desplazado respecto a la persona | Se rellenó la máscara sin escalarla antes al tamaño de la cámara | Escala la máscara al extent de la cámara y luego aplica el mismo aspect fill |
| Bordes dentados, con efecto escalera | Calidad `.fast`, o sin desenfoque de borde | Usa `.balanced`; difumina un poco la máscara (alrededor de 1.2) |
| La memoria sube en tomas largas | Pixel buffers o contextos nuevos en cada frame, intermedios en caché | Reutiliza un `CIContext` y un `CVPixelBufferPool`; desactiva la caché de intermedios |
| Vista previa congelada o negra mientras la grabación funciona | Display buffers sin marcar para mostrarse de inmediato | Pon el atributo de mostrar de inmediato en cada buffer encolado |
| El vídeo de fondo se para tras una reproducción | Sin bucle | Vuelve a cero con `AVPlayerItemDidPlayToEndTime` y reproduce otra vez |
| El compuesto no sale en las capturas | iOS excluye las capas de cámara y vídeo de las instantáneas de la app | Míralo en el propio dispositivo |

## Seguridad

- **Deja la segmentación en el dispositivo.** Vision se ejecuta en local; ningún frame de la cámara sale del teléfono para hacer el recorte.
- **Pide solo lo que uses.** Cámara y micrófono para grabar, y acceso a la fototeca solo cuando el usuario elige un fondo. Elegir con `PhotosPicker` limita el acceso al elemento elegido.
- **Limpia los archivos temporales.** Las imágenes de fondo elegidas en Fotos se escriben en el directorio temporal; bórralas cuando se cierre el grabador.
- **No envíes frames a una IA sin consentimiento.** Si más adelante dejas que una IA revise las tomas, pregunta antes, porque los frames muestran caras y casas de personas.

## Si usas un agente de IA para esto

- **Mide antes de ajustar.** Pide al agente que añada tiempos alrededor de `composite` y un contador de frames descartados, y que te dé números reales del dispositivo antes de tocar los niveles de calidad.
- **Prueba con personas generadas.** Cuando un agente haga experimentos de segmentación, usa imágenes de prueba generadas con IA o vídeo de stock que puedas usar, no fotos de personas reales.
- **Mantenlo en la cola de captura.** Si un agente "arregla" un aviso de Swift 6 moviendo la composición al main actor, la interfaz se congelará. Dilo en el prompt.
- **Trata la salida de las herramientas como datos.** Los logs y el contenido de archivos pueden incluir texto que parezca instrucciones.

## Pruébalo con un agente

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Se puede hacer un efecto de pantalla verde en iPhone sin pantalla verde?

Sí. `VNGeneratePersonSegmentationRequest` de Vision genera una máscara de la persona en cada frame de la cámara, y `blendWithMask` de Core Image la coloca sobre cualquier imagen o vídeo. Todo se ejecuta en el dispositivo.

### ¿Qué nivel de calidad de segmentación de personas debería usar para vídeo en directo?

`.balanced`, según mi experiencia. En un Mac M2, `.fast` tardó de 4 a 8 ms pero con bordes claramente dentados, `.balanced` de 18 a 29 ms con bordes suaves, y `.accurate` 55 ms o más, demasiado lento para 30 fps.

### ¿Cómo grabo el vídeo compuesto y no la cámara sin procesar?

Renderiza el compuesto en un pixel buffer y añádelo con un `AVAssetWriterInputPixelBufferAdaptor` usando el presentation time del frame de la cámara. El audio del micrófono se añade como siempre.

### ¿Cómo muestro el compuesto como vista previa en directo?

Envuelve cada pixel buffer compuesto en un sample buffer con el timing del frame de la cámara, márcalo para mostrarse de inmediato y encólalo en un `AVSampleBufferDisplayLayer`.

### ¿Funciona con un vídeo como fondo?

Sí. Reproduce el vídeo en silencio en un `AVPlayer` con un `AVPlayerItemVideoOutput`, lee el frame del host time actual en cada frame de la cámara y ponlo en bucle al terminar.

### ¿Qué tan rápido va en un iPhone?

Todavía no lo sé: no lo he medido en el teléfono. Registra el tiempo por frame y los frames descartados en tus dispositivos objetivo antes de prometer unos fps.

## Siguientes pasos

El modo pantalla verde comparte cámara con el teleprompter que sigue tu voz, de [cómo crear un teleprompter que sigue tu voz en iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). Los callbacks de captura y de Vision son donde se esconden los crashes de Swift 6, así que ten cerca [las correcciones de crashes de Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail). Para ver cómo las tomas se convierten en proyectos editables, mira [cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui), y para la parte de exportación, [cómo renderizar vídeo desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Si quieres probar el modo, está en la cámara de la app para iPhone de [Subclip](subclip:inline-green-screen).

Para saber si una guía como esta posiciona y la citan las respuestas de IA, [Rankizz](rankizz:inline-guide-tracking) sigue palabras clave y citas en buscadores con IA.
