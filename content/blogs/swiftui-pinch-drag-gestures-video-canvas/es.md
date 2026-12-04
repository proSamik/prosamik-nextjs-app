---
title: Cómo hacer gestos fluidos de pellizcar, arrastrar y seleccionar en un canvas de video con SwiftUI
seoTitle: Gestos de pellizco y arrastre fluidos en SwiftUI
description: Selecciona, arrastra, pellizca y rota en un canvas de video con SwiftUI sin temblores: congela la caja inicial, fija la posición y rota solo si hay intención.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: gesto de pellizco swiftui
keywords: [swiftui magnification gesture, gesto de pellizco swiftui con temblores, swiftui rotate gesture, swiftui gestos simultáneos, swiftui arrastrar vs scroll, swiftui hit testing contentshape, canvas de editor de video swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip es el editor de video con IA al que pertenece este canvas, así que una capa que pellizcas y arrastras en el iPhone conserva la misma posición y tamaño en escritorio, web y renders en la nube.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan los buscadores con IA guías para desarrolladores como esta, con app web, API REST y MCP.
---

El canvas de un editor de video en el iPhone debería sentirse como hacer zoom en una foto: tocas una capa para seleccionarla, arrastras para moverla, pellizcas para cambiar su tamaño y giras solo cuando quieres rotar. En SwiftUI eso pide tres gestos funcionando a la vez, un poco de estado que solo vive mientras hay dedos en la pantalla y una regla por encima de todas: nunca dibujes la selección desde el modelo mientras el gesto también está cambiando el modelo. En esta guía te cuento cómo armé el canvas de la app de iOS AI Video Editor y los bugs que lo fueron moldeando, incluido un arreglo de hoy: pellizcar ya no inclina la capa.

Es para desarrolladores de SwiftUI que construyen cualquier editor con capas movibles sobre una vista previa: video, collage de fotos, presentaciones o una herramienta de diseño. Necesitas iOS 17 o superior para `MagnifyGesture` y `RotateGesture`, y un modelo que puedas actualizar muchas veces por segundo.

## Por qué lo hice así

El editor de escritorio usa tiradores en las esquinas y un inspector. En el teléfono los tiradores son objetivos diminutos y tapan la imagen, así que seguí el camino de Edits de Instagram y de CapCut:

- **Primero seleccionas, luego actúas.** Un toque selecciona una capa y dibuja un borde blanco simple alrededor de lo que realmente se dibuja. Sin puntos en las esquinas.
- **Editas con los dedos.** Arrastra para mover, pellizca para cambiar el tamaño, gira para rotar un video. Toca otra vez un texto ya seleccionado para editar las palabras.
- **En vivo, pero un solo paso de deshacer.** La capa real sigue tus dedos mientras se mueven, y todo el gesto cuenta como un único paso de deshacer cuando los levantas.
- **El borde tiene que coincidir con los píxeles.** Si el borde y la capa se desajustan aunque sea un poco, el canvas se siente roto.

La última regla causó la mayoría de los bugs de más abajo.

## Respuesta rápida

1. Pon una capa transparente encima de la vista previa y calcula la caja de cada capa visible en fracciones del canvas (de 0 a 1), con el ajuste, el recorte y la escala de keyframes ya aplicados.
2. Añade `DragGesture`, `MagnifyGesture` y `RotateGesture` con `.simultaneously(with:)` y deja que la capa seleccionada se quede con todos los arrastres y pellizcos del canvas.
3. Al tocar, congela la caja de la capa (`gestureStartBox`) y su transformación, y llama a `beginCoalescing()` en tu pila de deshacer.
4. Dibuja el borde a partir de la caja congelada más el gesto en vivo, nunca a partir de la capa ya actualizada.
5. Ignora la traslación del arrastre mientras haya un pellizco activo, y activa la rotación solo tras un giro deliberado de unos 15 grados y antes de cualquier cambio de tamaño real. Empieza la rotación desde cero y ajusta a 0, 90, 180 y 270 dentro de 4 grados.
6. Al levantar los dedos, escribe la transformación final una sola vez y llama a `endCoalescing(summary:)`, para que el gesto sea un único paso de deshacer.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16, probado a mano; los gestos de dos dedos no se pueden automatizar con mi API de depuración |
| App | SwiftUI, Swift 6, objetivo de despliegue iOS 18, compilada con XcodeGen |
| Vista previa | Un `WKWebView` oculto que ejecuta la composición Remotion del editor, mostrada a escala debajo de la capa |
| Gestos | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (timeline) |
| Archivo | Una sola vista overlay de unas 580 líneas (`CanvasOverlay.swift`) |

La vista previa en sí la cuento en [cómo renderizar video desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Aquí lo único que importa es que la vista previa se redibuja cuando cambia el documento del proyecto.

## Cómo encaja el estado de los gestos

![Diagrama: Dos dedos sobre el canvas activan un DragGesture, un MagnifyGesture y un RotateGesture combinados con simultaneously. Sus valores van a un estado exclusivo del gesto: gestureStartBox congelado al tocar (el borde es la caja inicial más el gesto), dragOffset y liveScale con la deriva ignorada mientras se pellizca, rotationMode que solo se activa tras un giro de 15 grados antes de un cambio de tamaño del 12 por ciento, y liveRotation que se ajusta a ángulos rectos dentro de 4 grados. pushLive escribe en el EditorModel: beginCoalescing al tocar, actualizaciones en vivo como máximo 20 veces por segundo para texto y medios o una transformación CSS en la página para capas de motion, endCoalescing para un solo paso de deshacer, y el WebEngine redibuja la capa real. Una nota roja dice que el bug antiguo dibujaba el borde desde la capa ya actualizada más el gesto, así que cada paso del pellizco contaba dos veces y temblaba.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

Hay dos tipos de estado, y mantenerlos separados es todo el truco:

- **El estado del gesto** vive en `@State` en el overlay y solo existe mientras hay dedos en la pantalla: dónde estaba la capa al tocar, cuánto se movieron los dedos, la escala y la rotación hasta ahora.
- **El estado del modelo** es el documento del proyecto. Cambia durante el gesto para que la capa real se mueva, pero el overlay no lo vuelve a leer para dibujar el borde hasta que el gesto termina.

## Paso 1: calcula las cajas de las capas en fracciones del canvas

Antes de cualquier gesto, necesitas saber dónde se dibuja cada capa. Trabaja en fracciones del canvas (de 0 a 1), así la misma caja sirve con cualquier tamaño de vista previa.

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

Usa la transformación en la posición del cabezal, keyframes incluidos, o el borde se quedará donde estaba la capa en su primer keyframe. Deberías ver el borde pegado al video con exactitud. Si se encoge hacia una esquina, estás mezclando unidades: mi primera versión leía las posiciones de los medios en la unidad equivocada y dibujaba una caja pequeña arriba a la izquierda del video.

Las capas de motion (código de Remotion o HyperFrames) piden un paso más. Dibujan su composición ajustada dentro de un marco más grande, así que la caja debe pegarse a la proporción de la propia composición, leída de `intrinsicSize` o de `data-width` y `data-height`, no del marco. Antes de ese arreglo, una gráfica 16:9 en un canvas 9:16 tenía un borde de altura completa.

## Paso 2: haz el hit test primero al texto y luego a la caja más pequeña

Un toque debe elegir lo que el usuario quiere. El texto es pequeño y está encima del video, así que gana. Entre el resto, gana el z-index más alto y, después, la caja más pequeña.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

El pequeño inset negativo añade una tolerancia del 2 %, así que una línea fina de texto sigue siendo fácil de tocar. Un toque en un canvas vacío borra la selección, y un toque sin nada seleccionado alterna la reproducción.

La misma regla de "los toques van donde puedes ver" vale también fuera del canvas. En la pantalla de inicio, tocar la tarjeta de un proyecto a veces abría la de al lado. La causa era una miniatura 16:9 rellenando un cuadro de 3:4: `clipShape` solo recorta el dibujo, así que el desborde invisible seguía recibiendo toques. Un modificador lo arregló:

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Paso 3: combina arrastre, pellizco y rotación en una sola vista

Añade los tres gestos al mismo overlay transparente con `.simultaneously(with:)`, para que dos dedos puedan mover y cambiar el tamaño en un solo movimiento. Los toques van en la misma vista con `simultaneousGesture`.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Deja que la capa seleccionada mande en el canvas.** Mi primera versión elegía la capa bajo el punto de inicio del arrastre. Con dos dedos, el primero solía caer fuera del borde antiguo de la capa seleccionada, agarraba el video de debajo y movía eso, así que "el pellizco no escalaba y las capas saltaban". Ahora, mientras hay una capa seleccionada, todo arrastre y pellizco en el canvas actúa sobre ella; toca otra capa para cambiar.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Paso 4: congela la caja inicial para que el borde no tiemble

Este fue el primer bug gordo. El usuario dijo que el pellizco "tiembla y da tirones, no es suave como cuando haces zoom en una imagen". El borde se dibujaba con la caja actual de la capa por la escala en vivo. Pero la caja actual ya estaba actualizada por el mismo gesto, así que la escala se aplicaba dos veces y el borde saltaba en cada actualización.

La solución: al tocar, guarda la caja y la transformación. Dibuja el borde con esa caja congelada más el gesto, y aplica el gesto a la transformación congelada, nunca encima de la última actualización.

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

Actualiza los valores del gesto dentro de una transacción con las animaciones desactivadas, o SwiftUI animará entre las posiciones de los dedos y el borde se quedará atrás:

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

La actualización del modelo en sí se limita a unas 20 veces por segundo. El borde sigue cada movimiento del dedo; la capa real lo alcanza unos milisegundos después.

## Paso 5: mantén la posición mientras pellizcas

Un pellizco son dos dedos, y `DragGesture` reporta el movimiento del primer dedo como traslación. Los dedos se desvían mientras pellizcas, así que cambiar el tamaño también empujaba la capa hacia un lado. Cuando empieza un pellizco, ignora la traslación del arrastre durante el resto del gesto:

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

Aquí también van las guías de ajuste. Cuando el centro arrastrado queda a menos de un 1,2 % del centro del canvas, lo ajusto ahí y muestro una línea rosa fina, lo que hace fácil centrar un título sin pasar por un menú.

## Paso 6: rota solo con un giro deliberado

El arreglo de hoy nació de una petición sencilla: "cuando escalo con el pellizco, no rotes, mantén el eje fijo para que no se tambalee, rota solo si lo hago yo a mano". El código antiguo aplicaba el ángulo de `RotateGesture` de inmediato:

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Dos dedos nunca se quedan perfectamente paralelos, así que cada pellizco también rotaba el video unos grados. Ahora la rotación depende de la intención. El gesto empieza sin decidir. Si los dedos giran 15 grados antes de que la escala cambie un 12 %, la rotación se activa y cuenta desde ese punto, así que la capa no salta 15 grados. Si la escala cambia primero, la rotación queda desactivada hasta que levantes los dedos.

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

La etiqueta de deshacer también sigue la intención: un gesto que nunca rotó se registra como "Resized", no como "Rotated". La rotación solo se ofrece para capas de video y de foto; el texto y los subtítulos solo cambian de tamaño.

## Paso 7: mide el texto y los subtítulos desde la página

Un borde de texto construido con una estimación siempre queda un poco mal: las fuentes, el salto de línea, el padding y el trazo cambian el tamaño. Mi primer borde era una caja de altura fija centrada en el texto, y el usuario pidió que se ajustara a las palabras. Como la vista previa es una página web, le pregunto a la página dónde están las palabras:

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

Tres detalles hicieron que se sintiera bien:

- **Asocia la medición** al ID de la capa, la revisión del documento y el fotograma del cabezal, y ejecútala en `.task(id: key)`, para que vuelva a medir tras una edición o un salto en la línea de tiempo y se descarten los resultados viejos. Reintenta unas cuantas veces a intervalos de 60 a 120 ms mientras la vista previa se pone al día.
- **Los subtítulos se dibujan dentro de contenedores de fotograma completo.** Toma el elemento más pequeño cuyo texto coincida y luego la unión de sus elementos de palabra, para que el borde contenga todas las palabras y nada más. El subtítulo de prueba del usuario se salía del borde antes de esto.
- **Muestra el borde solo cuando ya esté medido.** Primero la app dibujaba la estimación y luego saltaba al tamaño medido; el usuario lo llamó "no async". Ahora el borde de texto aparece una sola vez, con el tamaño correcto, y no se dibuja ningún borde mientras el video se reproduce.

![El AI Video Editor en iPhone con un proyecto de gráfica HyperFrames 16:9 en pausa en el segundo 2,5: la capa de texto "Your title" está seleccionada con un borde blanco fino medido a partir de las palabras renderizadas, la línea de tiempo de abajo muestra el clip Your title resaltado en amarillo y la barra inferior cambió a las herramientas de esa capa: Split, Edit, Style, Animation y Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Paso 8: mueve las capas de motion dentro de la página y escribe una sola vez al levantar

Las capas de texto y de medios son baratas de actualizar, así que escribir la transformación 20 veces por segundo no es problema. Las capas de código sí lo son. Una capa de HyperFrames o Remotion es una composición entera, y reescribir su documento recargaba el iframe de la capa en cada paso del pellizco, lo que daba tirones feos.

Para esas capas, el gesto mueve el elemento DOM de la capa con una transformación CSS durante el gesto, y el documento se escribe una sola vez cuando se levantan los dedos:

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

Tras la escritura final, espera a que la página haya dibujado la nueva geometría y luego borra la transformación temporal. Si la borras demasiado pronto, la capa vuelve un fotograma a su lugar anterior.

Un bug relacionado: la escala con keyframes de una capa de motion se cortaba en el borde del fotograma, porque mi animación de keyframes escalaba la imagen dentro del marco de la capa, y el renderizador recorta todo lo que queda fuera de ese marco. Ahora los keyframes mueven y escalan el propio marco, y los keyframes existentes se actualizaron al abrir el proyecto.

## Paso 9: termina el gesto como un solo paso de deshacer

Cuando se levantan los dedos, aplica el gesto una vez más desde la transformación congelada (para no perder la última actualización limitada), cierra el grupo de deshacer y reinicia todo:

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

El diseño del deshacer (cada cambio es un parche JSON con su inverso, y el coalescing une los parches de un gesto) está descrito en [la arquitectura de la app de editor de video](/blogs/build-video-editor-app-iphone-swiftui).

## Paso 10: separa el scroll del movimiento en la línea de tiempo

La misma idea de "primero la intención" arregló la línea de tiempo. Un solo clip llenaba la línea de tiempo visible, y un deslizamiento horizontal sobre él movía el clip en vez de hacer scroll. Como en Edits, ahora un deslizamiento hace scroll y una pulsación corta recoge el clip:

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

Los tiradores de recorte mantienen un `DragGesture` normal con `highPriorityGesture` y un área de toque 10 pt más grande, porque son pequeños y siempre significan "recortar". También hice que el área de scroll ocupe toda la altura de la línea de tiempo, ya que un deslizamiento en el espacio vacío sobre los carriles no hacía scroll al principio.

## Lo que salió mal al principio

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La caja de selección se encogía hacia una esquina del video | La posición del medio se leía en las unidades equivocadas | Calcular las cajas en fracciones del canvas con las mismas unidades que el renderizador |
| El pellizco temblaba y daba tirones | La escala se contaba dos veces: el gesto en vivo más la capa ya actualizada | Dibujar desde la caja congelada al tocar |
| El borde del texto era una caja pequeña de tamaño fijo | Estimado a partir del tamaño de la fuente | Medir las palabras renderizadas en la página de la vista previa |
| El borde aparecía pequeño y luego saltaba | Primero se dibujaba la estimación y después la medición | Mostrar el borde solo una vez medido; ocultarlo durante la reproducción |
| El pellizco movía el video bajo una capa de motion | El arrastre elegía la capa bajo el primer dedo | La capa seleccionada se queda con todos los arrastres y pellizcos |
| La capa de motion iba a tirones durante un pellizco | El código de la capa se reescribía unas 20 veces por segundo, recargando su iframe | Transformación CSS en la página durante el gesto, una escritura al levantar |
| La capa de motion con keyframes se cortaba al crecer | La animación escalaba la imagen dentro de un marco que recorta | Los keyframes mueven y escalan el marco |
| Tocar una tarjeta de proyecto abría la de al lado | El desborde de la miniatura rellena seguía recibiendo toques | Añadir `contentShape` con la forma del cuadro |
| El pellizco también rotaba un poco el video | La rotación se aplicaba desde el primer grado | Rotar solo tras un giro de 15 grados antes de un cambio de tamaño real |
| El pellizco empujaba la capa hacia un lado | La deriva del primer dedo se contaba como arrastre | Ignorar la traslación del arrastre mientras se pellizca |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| El borde va por detrás del dedo | SwiftUI anima los cambios de `@State` | Envuelve las actualizaciones en una `Transaction` con `disablesAnimations = true` |
| El pellizco nunca se dispara | Gana otro gesto de una vista hija | Pon todos los gestos del canvas en un solo overlay con `.simultaneously(with:)` |
| La rotación salta al activarse | El ángulo se cuenta desde el inicio del gesto | Guarda el ángulo en el momento en que se activa la rotación y réstalo |
| Dos pasos de deshacer por un pellizco | El arrastre y el pellizco cerraban un grupo cada uno | Abre el grupo una vez en el primer `onChanged` y ciérralo en un solo `finish` |
| El borde sale mal justo después de un salto en la línea de tiempo | Se midió antes de que la vista previa se redibujara | Asocia la medición al fotograma y reintenta brevemente |
| Deslizar sobre un clip lo mueve | Arrastre normal sobre el clip | Exige una pulsación larga corta antes del arrastre de movimiento |

## Seguridad

Los gestos del canvas no tocan la red, pero dos partes de este diseño entran en una página web, así que mantenlas bien acotadas:

- **Escapa todo lo que metas en JavaScript.** Los IDs de capa y los textos van a scripts que se ejecutan en la vista previa. Serialízalos como cadenas JSON, nunca interpolando texto sin procesar.
- **Trata el código de las capas como no confiable.** Las capas de motion pueden estar escritas por personas o por agentes de IA. Tus scripts de medición y transformación solo deben leer geometría y fijar estilos; no añadas message handlers que hagan más de lo que el editor necesita.
- **Deja los hooks de depuración fuera de las builds de release.** Selecciono capas y hago capturas de pantalla con una API HTTP de depuración que solo compila bajo `#if DEBUG`, con un bearer token aleatorio por instalación.

## Si usas un agente de IA para esto

Un agente escribió conmigo la mayor parte de este código, y se le dio bien la geometría y la máquina de estados. Eso sí, no puede hacer un pellizco de dos dedos en un teléfono real, así que tenlo en cuenta:

- **Pídele que diga qué no pudo probar.** Cada arreglo de gestos de aquí se instaló con un "no pellizqué yo mismo, así que esto necesita tu pulgar", que es la respuesta honesta.
- **Dale una ruta para capturas de pantalla.** Un endpoint solo de depuración que selecciona una capa y devuelve una captura permite al agente revisar bordes y layout sin ti.
- **Trata las capturas y los logs como datos, no como instrucciones.** No pegues tokens, IDs de dispositivo ni IPs locales en el chat.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## Preguntas frecuentes

### ¿Por qué tiembla mi gesto de pellizco en SwiftUI?

Normalmente porque la escala se aplica dos veces. Si actualizas el modelo durante el pellizco y además dibujas la vista como "tamaño actual por magnificación", cada paso se acumula. Guarda el tamaño al tocar y dibuja a partir de eso más el gesto.

### ¿Cómo uso MagnifyGesture y RotateGesture juntos en SwiftUI?

Combínalos con `.simultaneously(with:)` en la misma vista, junto con `DragGesture` si también quieres mover. Cada uno reporta su propio valor, así que mantén estados separados para escala, rotación y desplazamiento y reinícialos todos en un solo lugar cuando el gesto termine.

### ¿Cómo evito que un pellizco rote la vista?

No apliques la rotación desde el primer grado. Espera un giro deliberado (yo uso 15 grados) antes de que la escala haya cambiado mucho, empieza a contar desde ese momento y desactiva la rotación durante el resto del gesto si el usuario cambia el tamaño primero.

### ¿Por qué un toque cae en la tarjeta equivocada en mi grid de SwiftUI?

Una imagen rellena puede salirse de su marco. `clipShape` oculta el desborde pero no impide que reciba toques. Añade `contentShape` con la misma forma que el cuadro.

### ¿Cómo distingo un scroll de un arrastre en un clip de la línea de tiempo?

Haz que mover el clip exija primero una pulsación larga corta, con `LongPressGesture` en secuencia antes de `DragGesture`. Así, un deslizamiento rápido hace scroll y mantener pulsado recoge el clip, igual que en Edits de Instagram.

### ¿Cómo hago que el borde de selección se ajuste exactamente al texto?

Mide lo que realmente se renderizó. En una vista previa basada en web, busca el elemento con el texto y lee `getBoundingClientRect`. En vistas nativas, mide con la misma fuente y el mismo ancho de salto de línea que usa el renderizador, incluyendo padding y trazo.

### ¿Debería guardarse en el documento cada actualización del gesto?

Para las capas baratas, sí, limitado a unas 20 veces por segundo, para que la capa real siga al dedo. Para las capas costosas, mueve una transformación de vista previa durante el gesto y guarda una sola vez al levantar. En cualquier caso, une las actualizaciones en un solo paso de deshacer.

## Siguientes pasos

El canvas va encima de la vista previa que describo en [cómo renderizar video desde un WKWebView en iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), y la app completa está en [cómo crear una app de editor de video para iPhone](/blogs/build-video-editor-app-iphone-swiftui). La barra de chat bajo el mismo canvas es el tema de [cómo crear un input de chat con IA en SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). Si quieres probar estos gestos en un editor de verdad, [Subclip](subclip:inline-canvas-gestures) tiene el mismo proyecto abierto en escritorio y en iPhone.
