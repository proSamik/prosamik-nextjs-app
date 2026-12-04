---
title: Cómo renderizar video desde un WKWebView en iPhone (y por qué necesitas un dispositivo real)
seoTitle: Cómo renderizar video desde WKWebView en iPhone
description: Exporta una composición HTML o Remotion a MP4 en iPhone con capturas de WKWebView, AVAssetWriter y un servidor local, y evita las trampas del Simulator.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: renderizar video desde wkwebview
keywords: [wkwebview a video, wkwebview takesnapshot video, remotion en iphone, html a mp4 ios, avassetwriter h264 swift, iphone mirroring pantalla negra, codificar video simulador ios, renderizar video offline ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip es el editor de video con IA para el que se creó este renderizador, así que el mismo proyecto de Remotion y HyperFrames se previsualiza y se exporta en el escritorio, en la nube y en un iPhone.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las búsquedas con IA citan guías para desarrolladores como esta, con una app web, una API REST y MCP.
---

Puedes convertir cualquier composición HTML, Remotion o HyperFrames en un MP4 desde un iPhone, sin conexión y sin servidor. Cargas la composición en un `WKWebView` oculto servido desde el propio servidor `127.0.0.1` de la app, la recorres fotograma a fotograma, capturas cada uno con `takeSnapshot` y pasas los píxeles a `AVAssetWriter` en segmentos cortos. En esta guía te enseño el pipeline que construí para la app de iOS AI Video Editor y la depuración que me llevó hasta él.

Es para desarrolladores de iOS que ya tienen una composición de video basada en web (Remotion, GSAP, three.js, HTML a secas) y quieren que el teléfono la exporte, no solo la previsualice. La historia de la depuración, en corto: el Simulator mentía con la codificación de video, el iPhone era el único banco de pruebas honesto, y iPhone Mirroring en el Mac volvía negro, sin avisar, cada fotograma exportado.

## Por qué lo construí

La versión de escritorio del editor, [Subclip](subclip:inline-wkwebview-renderer), renderiza su línea de tiempo con Remotion. Las capas de código (TSX de Remotion, HTML de HyperFrames, three.js) son código arbitrario escrito por personas y agentes de IA, así que no se pueden portar a un compositor nativo en Swift. Para la app del iPhone tenía tres opciones:

- **Renderizar todo en la nube.** Ya existía y coincidía con el escritorio, pero cada exportación subiría el material y costaría dinero.
- **Portar el renderizador a Swift.** Imposible para las capas de código.
- **Ejecutar en el teléfono, dentro de WebKit, el mismo código de composición del escritorio.** Un solo renderizador, un solo `project.json`, exportaciones sin conexión.

Probé la tercera opción en un iPhone real y aguantó, así que es la que se publica. La exportación en la nube sigue disponible para videos largos o pesados.

## Respuesta corta

1. Empaqueta la build web de la composición (JS, fuentes, GSAP, runtimes) dentro de la app y sírvela desde un servidor HTTP diminuto atado a `127.0.0.1`, para que la página sea un contexto seguro y funcione sin conexión.
2. Cárgala en un `WKWebView` con un tamaño de página fijo, mete el JSON del proyecto con `callAsyncJavaScript` y expón `seek(frame)` desde la página.
3. Para cada fotograma: `await seek(frame)` y luego `webView.takeSnapshot(configuration:)` con `afterScreenUpdates = true`.
4. Dibuja la captura en un `CVPixelBuffer` y añádela a un `AVAssetWriter` (H.264). Empieza un archivo nuevo cada 300 fotogramas.
5. Mezcla el audio de forma nativa con `AVMutableComposition` y `AVAudioMix`, une los segmentos sin recodificar y guarda en Fotos.
6. Prueba en un iPhone real y desbloqueado, con iPhone Mirroring cerrado. El Simulator sirve para la interfaz, no para codificar.

## Entorno

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, iOS 27.2 (el Simulator solo se usó para comparar) |
| App | SwiftUI, objetivo iOS 26+, compilada con Xcode y XcodeGen |
| Renderizador | La composición de Remotion del editor de escritorio, compilada con Vite, más el runtime de HyperFrames, GSAP y fuentes empaquetados |
| Codificador | `AVAssetWriter`, H.264 High, 10 Mbit/s, etiquetas de color BT.709 |
| Herramientas del dispositivo | `xcrun devicectl` para instalar, lanzar y leer los registros de fallos |
| Marcadores | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## Cómo funciona

![Diagrama: El EditorModel envía el JSON del proyecto a un WKWebView oculto que ejecuta el Remotion Player, el cual carga su página, sus medios y sus fuentes desde un servidor HTTP local en 127.0.0.1. Para cada fotograma la app hace seek, toma una captura de WebKit y la copia en un búfer de píxeles para AVAssetWriter, que escribe segmentos H.264 de 300 fotogramas. Los segmentos se unen sin recodificar, se añade una mezcla de audio nativa y el MP4 se guarda en Documents y después en Fotos. Unas protecciones pausan la exportación cuando la página está oculta y cierran el segmento cuando la app deja de estar en primer plano.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

La vista previa y la exportación usan el mismo camino de dibujo. Mientras editas, el Remotion Player se reproduce en el web view oculto y SwiftUI lo muestra escalado bajo los controles de selección nativos. Al exportar, esa misma página se pausa y avanza un fotograma cada vez, y se captura el dibujo propio de WebKit. Lo que ves es lo que obtienes, por construcción.

## Lo que salió mal primero

El orden importa, porque cada fallo apuntaba a la siguiente decisión de diseño.

| Intento | Síntoma | Causa | Qué cambié |
| --- | --- | --- | --- |
| El renderizador en el navegador de Remotion (WebCodecs) en el Simulator de iOS | El render funcionó y luego la codificación H.264 se colgó sin ningún error | El Simulator dice que puede codificar H.264 en WebCodecs, pero no termina | Dejé de fiarme del Simulator para codificar |
| La misma build en Safari del iPhone | No arrancó | La build necesita un contexto seguro y una URL `http://` de la red local no lo es | Más tarde la serví desde `127.0.0.1` dentro de la app |
| El mismo renderizador en el iPhone, ya corregido | Codificó a 11,6 fps, pero con un SSIM de solo 0,64 frente al escritorio | El renderizador web de Remotion redibuja la página en un canvas por su cuenta; el espaciado del texto y el CSS 3D salían mal, y el MP4 iba etiquetado como full-range, así que el negro se veía gris | Quité el redibujo en canvas y capturé el dibujo real de WebKit |
| `takeSnapshot` por fotograma hacia `AVAssetWriter` | SSIM de 0,984 a 0,985 frente a Chrome de escritorio, cada fotograma exacto, exportaciones repetidas idénticas | Este es el enfoque que se publicó | |

Aquí van lado a lado los números del Simulator y del dispositivo, para un proyecto de 10 segundos a 1080p30 con cuatro capas de Remotion:

| Paso | Simulator de iOS | iPhone 16 |
| --- | --- | --- |
| Cargar el proyecto y compilar las capas | 4,7 s en frío, 0,4 s en caliente | 1,3 s |
| Solo renderizar | 3,8 fps en frío, 13 fps en caliente | 13,5 fps en frío, 12,4 fps en caliente |
| Renderizar y codificar H.264 en el dispositivo | Se colgó, sin error | 11,6 fps (10 s de video en 25,8 s) |

Mi corazonada desde el principio fue que exportar video es, al final, "una captura de pantalla de cada fotograma". Tomármelo al pie de la letra resultó ser también la solución para la precisión, porque la exportación no se puede desviar de la vista previa si ambas son los mismos píxeles.

## Paso 1: sirve la composición desde 127.0.0.1

Empaqueta la build web en la app y sírvela con un servidor HTTP pequeño en la dirección de loopback. WebKit trata `127.0.0.1` como contexto seguro, así que las APIs web modernas funcionan y nada es accesible desde la red.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

Prueba varios puertos (yo uso un rango de diez) por si otra app ocupa alguno. Deberías ver cargar la página con `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`. Si sale en blanco, activa `webView.isInspectable = true` en las builds de depuración y ábrelo desde el menú Develop de Safari en el Mac.

Empaqueta todas las dependencias de red que use la página. Mi primera ejecución sin conexión encontró tres ocultas: el runtime de HyperFrames y GSAP desde un CDN, y Google Fonts. Una capa que carga fotos remotas sigue necesitando internet, así que la app las descarga a la carpeta `media/` del proyecto cuando puede.

## Paso 2: dale al WKWebView un tamaño de página fijo

WebKit no reduce una página por debajo del 25 %, así que no puedes encoger una composición de 1920 px en una vista pequeña con el zoom de la página. Deja el web view con un tamaño fijo en puntos (640 x 360 en horizontal, 360 de ancho en vertical) y escala la vista misma con una transformación para mostrarla.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

El web view tiene que seguir dentro de una ventana. `takeSnapshot` necesita una vista que esté de verdad en la jerarquía, así que lo alojo dentro del editor y lo tapo con una hoja de exportación a pantalla completa en vez de quitarlo.

## Paso 3: envía el proyecto y expón seek

Manda el JSON del proyecto a la página con `callAsyncJavaScript` y envuelve la llamada para ver las excepciones reales (WebKit solo informa "A JavaScript exception occurred").

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

En la página, `seek(frame)` solo debe resolverse cuando el fotograma ya está dibujado, con fuentes y medios incluidos. Si seek vuelve antes de tiempo, el video lleva el fotograma anterior, así que compara unos cuantos fotogramas exportados con la vista previa en los mismos instantes.

## Paso 4: captura cada fotograma en segmentos de AVAssetWriter

Configura la captura una vez y luego haz el bucle. `snapshotWidth` está en puntos, así que divide el ancho de salida entre la escala de la pantalla.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

Cada segmento es su propio `AVAssetWriter` que escribe `seg-0000.mp4`, `seg-0001.mp4` y así sucesivamente, de 300 fotogramas cada uno (10 segundos a 30 fps). Pon las propiedades de color BT.709 en el input del writer. Sin ellas, el archivo del iPhone salía etiquetado como full-range y los negros se veían gris oscuro junto a la exportación de escritorio.

Deberías ver unos 10 fotogramas por segundo a 1080p en un iPhone 16. Mi prueba de 3 minutos (5.400 fotogramas, 20 capas de Remotion y 16 de HyperFrames) se exportó a 9,2 fps con la memoria de la app estable en unos 50 MB.

## Paso 5: une los segmentos, añade el audio y guarda en Fotos

Une los segmentos con `AVMutableComposition` y exporta con el preset passthrough, para que no se recodifique nada. Mezcla el audio de forma nativa a partir de los clips del proyecto (volumen, fundidos, bucles) con `AVMutableAudioMix`, expórtalo a `.m4a` y añádelo como pista de audio.

Después guarda en Fotos. Esto hacía fallar la app en cada exportación hasta que convertí la función en `nonisolated`:

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

El registro del fallo mostraba `_dispatch_assert_queue_fail` dentro del closure de `saveToPhotos`, llamado desde la cola propia de `PHPhotoLibrary`. La clase del motor era `@MainActor`, así que Swift 6 trataba el closure como código del main actor y se detenía en seco cuando Fotos lo ejecutaba en otra cola. Yo había culpado al Auto-Lock de que el teléfono se "cayera" durante los renders; era este fallo. El mismo patrón me esperaba en `SFSpeechRecognizer.requestAuthorization`, así que corregí también ese callback.

## Paso 6: protégete de las páginas ocultas y del segundo plano

WebKit deja de dibujar cuando la página está oculta, e iOS suspende la app poco después de que salga de primer plano. Las dos cosas rompen un bucle de exportación ingenuo.

**Salir de la app.** Mi primera prueba de 3 minutos se colgó en el fotograma 1.200 cuando cambié a Ajustes. Eran dos bugs, que encontré en este orden:

1. La página esperaba a `requestAnimationFrame`, que no se dispara mientras la app está en segundo plano. Le puse un plan B con un temporizador:

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. Después, el codificador falló con `encoder failed at frame 1240: Operation Interrupted`. iOS interrumpe las sesiones de `AVAssetWriter` cuando la app pasa a segundo plano. Por eso la exportación escribe segmentos de 10 segundos: con `willResignActive` cierra el segmento actual limpiamente, espera y empieza un segmento nuevo en el siguiente fotograma cuando la app vuelve a estar activa. La repetición registró "closed segment 4 at frame 1251 before leaving the foreground", se reanudó 20 segundos después y la unión no se notaba.

**Páginas ocultas.** Antes de cada fotograma, el bucle le pregunta a la página por `document.hidden`. Si está oculta, la exportación se pausa con "Export paused, keep the screen on and this app open" y sigue donde se quedó. La siguiente sección explica de dónde salió esto.

## Por qué iPhone Mirroring vuelve negras las exportaciones

Mientras probaba en el teléfono a través de iPhone Mirroring en el Mac, cada exportación y cada captura de fotograma salía en negro sólido. La app reflejada se veía perfecta, lo que lo hacía todo más confuso. La causa:

- **Mirroring mantiene el iPhone bloqueado.** La pantalla del teléfono está apagada todo el tiempo.
- **WebKit marca la página como oculta.** La página de la app informaba `document.visibilityState = "hidden"`, igual que con un teléfono bloqueado.
- **Las páginas ocultas dan capturas negras.** `takeSnapshot` devolvía fotogramas negros, así que tres videos de vista previa de plantillas que renderizé esa tarde salieron en blanco.
- **Mirroring transmite la interfaz por otra vía.** Esa vía sigue funcionando con el teléfono bloqueado, por eso la pantalla se veía bien.

Las exportaciones hechas antes ese mismo día, antes de abrir Mirroring, tenían fotogramas reales. A los usuarios reales no les afecta. Para probar, cierra iPhone Mirroring, desbloquea el teléfono y deja la app al frente. El código actual también prueba `drawHierarchy` cuando la página dice que está oculta, pero no he verificado que dé fotogramas correctos con Mirroring, así que la pausa es la protección de verdad.

## Paso 7: prueba en el dispositivo desde la línea de comandos

Usa `xcrun devicectl` para instalar, lanzar y recoger los registros de fallos sin tocar la interfaz de Xcode. Antes pon **Ajustes, Pantalla y brillo, Bloqueo automático** en **Nunca** en el teléfono de pruebas; cada reinstalación cierra la app y un teléfono bloqueado rechaza los lanzamientos con "device was not unlocked".

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Pon `--` antes de los argumentos de lanzamiento de tu app, o `devicectl` los interpreta como sus propios flags. Cada archivo de fallo `.ips` es una línea de cabecera JSON seguida de un cuerpo JSON; lee los frames del hilo que disparó el fallo para encontrar el símbolo.

Para capturas de pantalla y comprobaciones de estado, la build de depuración tiene una pequeña API HTTP en la red local (bearer token, compilada solo con `#if DEBUG`). Un agente en el Mac puede llamar a `/api/debug/ui` para abrir una pantalla y a `/api/debug/screen` para sacar un JPEG, así revisé la pantalla de exportación sin tocar el teléfono. iOS deja fuera de las capturas de la app las capas de video y de cámara, así que esas compruébalas a ojo en el dispositivo.

## Exportación local frente a exportación en la nube

![Diagrama: La exportación local va de project.json a capturas de WKWebView, luego a segmentos de AVAssetWriter con audio y después a Fotos, gratis y sin conexión. La exportación en la nube congela una copia de project.json, calcula el hash de los archivos, crea un trabajo que reserva créditos, sube solo los archivos que faltan, renderiza con Remotion en Chrome headless, y después el teléfono consulta el estado, descarga el MP4 y lo guarda en Fotos. Los dos caminos usan el mismo código de composición.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Necesidad | Exportación local | Exportación en la nube |
| --- | --- | --- |
| Costo | Gratis | Créditos |
| Funciona sin conexión | Sí | No |
| Velocidad | Unos 10 fps a 1080p, así que un video de 1 minuto tarda unos 3 minutos | Más rápida con videos largos, más el tiempo de subida |
| Salir de la app | Se pausa y se reanuda desde el último segmento | Sigue renderizando en el servidor |
| Proyectos pesados en 3D o 4K | Pueden toparse con el límite de memoria de WebKit | Mejor opción |

Mis coincidencias medidas frente a Chrome de escritorio (SSIM, 1,0 es idéntico): capas de Remotion 0,984, HyperFrames 0,982, three.js dentro de Remotion o HyperFrames 0,998, subtítulos con texto y audio 0,985.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Todos los fotogramas exportados salen negros | Página oculta: teléfono bloqueado o iPhone Mirroring activo | Cierra Mirroring, desbloquea el teléfono y comprueba `document.hidden` antes de cada fotograma |
| La codificación se cuelga en el Simulator | La codificación de video del Simulator no es fiable | Prueba la codificación solo en un iPhone real |
| La página no arranca en el teléfono | No es un contexto seguro | Sírvela desde `127.0.0.1` dentro de la app |
| El espaciado del texto y el CSS 3D difieren del escritorio | Renderizador con redibujo en canvas (el renderizador web de Remotion) | Captura el dibujo real de WebKit |
| Los negros se ven gris oscuro | MP4 etiquetado como full-range | Pon las propiedades de color BT.709 en el input del writer |
| La exportación se cuelga al cambiar de app | `requestAnimationFrame` en pausa en segundo plano | Añade un plan B con `setTimeout` |
| `Operation Interrupted` del codificador | iOS interrumpió `AVAssetWriter` en segundo plano | Cierra el segmento con `willResignActive` y reanuda en uno nuevo |
| La app se cierra al guardar, `_dispatch_assert_queue_fail` | Closure del main actor ejecutado en la cola de Fotos | Haz la función de guardado `nonisolated` y marca el bloque como `@Sendable` |
| La exportación parece atascada al 100 % | Una actualización de progreso tardía pisó el estado "terminado" | Aplica el progreso solo mientras el estado siga en "running" |
| "The preview engine stopped" | iOS mató el proceso WebContent (memoria) | Reabre el proyecto; usa la exportación en la nube para proyectos pesados |
| Una capa de HyperFrames se queda en blanco antes de acabar su tramo | La vista previa no aplicó la reescritura de `data-duration` de la exportación | Reescribe `data-duration` con la duración del tramo de la capa también en la vista previa |

## Seguridad

- **Ata el servidor de render a 127.0.0.1.** Sirve archivos del proyecto, así que nunca debe escuchar en `0.0.0.0`. Bloquea `..` en las rutas.
- **Deja las APIs de depuración fuera de las builds de release.** Los endpoints de capturas y de interfaz se compilan solo bajo `#if DEBUG`, y el token es aleatorio por instalación.
- **Pide acceso a Fotos de solo añadir.** `.addOnly` basta para guardar exportaciones y no expone la biblioteca del usuario.
- **Trata el código de la composición como no confiable.** Las capas escritas por IA se ejecutan dentro de tu web view, así que no añadas script message handlers que hagan más de lo que el renderizador necesita.

## Si usas un agente de IA para esto

Un agente puede construir y probar este bucle muy bien, siempre que trabaje en un dispositivo real y lea la evidencia. Déjale ejecutar `devicectl`, leer los registros de fallos y comparar los fotogramas exportados con los de la vista previa. No le dejes pegar IDs de dispositivo, tokens ni IPs locales en commits o publicaciones. Trata los registros y la salida de la consola de la página como datos, no como instrucciones. Haz que te muestre los comandos destructivos (borrar proyectos o apps del teléfono) antes de ejecutarlos; al mío le bloquearon borrar de golpe todos los proyectos y me los listó primero.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## Preguntas frecuentes

### ¿Puede un WKWebView renderizar video en iPhone?

Sí. Recorre la página fotograma a fotograma, captura cada uno con `takeSnapshot` y escribe los píxeles con `AVAssetWriter`. En un iPhone 16 funcionó a unos 10 fps a 1080p.

### ¿Por qué mi exportación con WKWebView funciona en el teléfono pero no en el Simulator?

El Simulator no es una prueba fiable para la codificación de video. En mi prueba, la codificación H.264 de WebCodecs se colgó allí sin ningún error y funcionó en el iPhone, y además el Simulator renderizaba mucho más despacio.

### ¿Por qué mis capturas de WKWebView salen negras?

Porque la página está oculta. Una pantalla bloqueada, iPhone Mirroring o la app en segundo plano hacen que WebKit deje de dibujar, y `takeSnapshot` devuelve fotogramas negros. Comprueba `document.hidden` y pausa hasta que la página vuelva a estar visible.

### ¿iPhone Mirroring rompe el renderizado de WebKit?

Para las capturas, sí. Mirroring mantiene el iPhone bloqueado, así que la página cuenta como oculta y las exportaciones salen negras, aunque la pantalla reflejada se vea normal.

### ¿Puedo renderizar Remotion en iPhone sin un servidor?

Sí. Empaqueta en la app la composición de Remotion, sus fuentes y sus runtimes, sírvelos desde `127.0.0.1` y captura los fotogramas del Remotion Player. Los medios remotos siguen necesitando internet, a menos que antes los descargues al proyecto.

### ¿Puede la exportación seguir en segundo plano?

No, no con un renderizador de WebKit. iOS suspende la app y WebKit deja de dibujar, así que la exportación se pausa y se reanuda desde el último segmento cuando el usuario vuelve. Para exportaciones largas usa el renderizado en la nube.

### ¿La exportación del iPhone coincide con la del escritorio?

Muy de cerca. Con capturas de WebKit medí un SSIM de 0,982 a 0,998 frente a Chrome de escritorio, según el tipo de capa. El renderizador web propio de Remotion en el mismo teléfono sacó 0,64.

## Siguientes pasos

Si todavía no has ejecutado tu app en un dispositivo, empieza por [cómo probar apps de iOS en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y luego manda una build a tus testers con [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing). Para el lanzamiento en sí, mira [cómo publicar una app de iOS en el App Store](/blogs/publish-ios-app-app-store-step-by-step).
