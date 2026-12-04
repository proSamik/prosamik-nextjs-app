---
title: Cómo crear un input de chat con IA en SwiftUI: Return para salto de línea, chips de archivos en el texto y siempre sobre el teclado
seoTitle: Cómo crear un input de chat con IA en SwiftUI
description: Crea una barra de prompt con IA en SwiftUI: Return añade una línea, los archivos van como chips dentro del texto, crece hasta 4 líneas y el teclado no la tapa.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: input de chat en swiftui
keywords: [swiftui textfield return nueva línea, swiftui chat input teclado, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui campo de texto que crece, botón listo teclado ios 26, swiftui evitar el teclado, barra de prompt ia swiftui, adjuntos en línea text view ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip es el editor de vídeo con IA detrás de esta barra de prompt, así que un clip que adjuntas como chip en el iPhone se nombra igual que lo hace el chat de escritorio para la IA.
rankizzBlurb: Rankizz mide cómo posicionan guías para desarrolladores como esta y cuántas veces las citan los buscadores con IA, con app web, API REST y MCP.
---

Un input de chat con IA en el iPhone tiene que hacer más que un campo de texto: Return debe añadir una línea nueva, los archivos adjuntos deben ir dentro de la frase como chips, la caja tiene que crecer con el prompt y luego hacer scroll, y el teclado nunca puede taparla. El `TextField` de SwiftUI te lleva solo una parte del camino. En esta guía envuelvo un `UITextView` y te enseño los cambios de layout que mantienen la barra justo encima del teclado, tal como lo hice en la app AI Video Editor para iOS.

Es para desarrolladores de SwiftUI que quieren añadir una caja de prompt a una función de IA: un editor, una app de chat o una pantalla de agente. El código es parcial y usa nombres genéricos; las decisiones y los bugs son los reales.

## Por qué lo construí

La app tiene dos cajas de prompt, una en Home y otra en el editor, y las dos hablan con la misma IA. Las peticiones del usuario fueron llegando de una en una, y cada una cambió el diseño:

- **"Enter is sending instead of new line."** (Enter envía en vez de hacer salto de línea.) La gente escribe prompts de varias líneas. Solo el botón de enviar debe enviar.
- **"Make sure the keyboard doesn't overlap with chat input."** (Asegúrate de que el teclado no tape el input del chat.) La barra tiene que verse mientras escribes, tanto en Home como en el editor.
- **"Like we do in the chatbox in the AI editor, proper attachment in the middle of the text."** (Como en el chat del editor con IA, con el adjunto bien puesto en medio del texto.) El chat del editor de escritorio pone los chips de archivo dentro del texto, así que el móvil también debería.

## Respuesta rápida

1. Envuelve un `UITextView` en `UIViewRepresentable`. Return inserta una línea nueva por defecto; envía solo desde el botón de enviar.
2. Representa cada archivo adjunto con una subclase de `NSTextAttachment` que lleve el archivo. Se dibuja como un chip y se borra como un solo carácter.
3. Al enviar, recorre el texto con atributos y escribe cada chip como `@Video 1.mov`, el mismo formato `@nombre` que envía el chat de escritorio, e importa los archivos con esos nombres exactos.
4. En `sizeThatFits`, devuelve la altura del texto limitada a N líneas y activa el scroll solo por encima de ese límite.
5. Mientras el campo tiene el foco, reduce u oculta lo que haya entre la barra y el teclado (en mi editor: la vista previa se encoge, y la línea de tiempo y la barra de herramientas se van), y en una pantalla con scroll haz scroll hasta la caja.
6. No uses un botón "Listo" en la barra de herramientas del teclado en iOS 26; pon junto a la barra un botoncito para ocultar el teclado.

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| Dispositivo | iPhone 16 |
| App | SwiftUI, Swift 6, deployment target iOS 18, compilada con XcodeGen |
| Campo | `UITextView` en `UIViewRepresentable`, chips como `NSTextAttachment` |
| Selector | `PhotosPicker`, hasta 10 elementos, selección ordenada |
| Archivo | `ChipComposer.swift`, unas 260 líneas, compartido por Home y el editor |

## Cómo encaja todo

![Diagrama: un UITextView en UIViewRepresentable contiene un texto con atributos como "Put", un chip de Photo 9.jpg dibujado como imagen de NSTextAttachment y "first", y Return inserta un salto de línea. ComposerController.text recorre el texto y escribe el adjunto como @Photo 9.jpg, dando "Put @Photo 9.jpg first". Solo envía el botón de enviar: importa los chips al proyecto en el orden de los chips con los mismos nombres y ejecuta la IA. sizeThatFits limita la altura a maxLines por la altura de línea más los insets y activa el scroll por encima del límite. Dos layouts del editor comparan el teclado oculto (vista previa, controles, línea de tiempo, barra de chat, barra de herramientas) con el teclado al escribir (una vista previa reducida de al menos 80 puntos, una píldora para ocultar el teclado, la barra de chat de 1 a 4 líneas y luego el teclado). La línea de tiempo, los controles y la barra de herramientas desaparecen al escribir, y tocar la vista previa o la línea de tiempo oculta el teclado.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Un pequeño `ObservableObject` (yo lo llamo `ComposerController`) guarda una referencia débil al text view. La vista padre lo usa para insertar chips, dar el foco, limpiar y leer el prompt, y publica `focused` y `hasContent` para que el layout y el botón de enviar reaccionen.

## Paso 1: Usa un UITextView, no un TextField

Mi primera versión usaba `TextField("…", text: $text, axis: .vertical)` con `.onSubmit(send)`. En iOS, un campo de texto vertical con `onSubmit` trata Return como enviar, así que mandaba el prompt. Además, el teclado mostraba una flecha hacia arriba en vez de una tecla de retorno, y eso fue lo primero que señaló el usuario.

Malinterpreté ese primer mensaje e hice que Return enviara con una tecla de retorno normal. La respuesta fue "still enter is sending instead of new line" (sigue enviando en vez de hacer salto de línea). La regla que quedó: Return añade una línea nueva en todas las cajas de prompt y solo el botón de enviar envía.

Un `UITextView` normal te da eso gratis, además de texto con atributos para los chips:

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView` no tiene placeholder, así que añade un `UILabel` como subvista, fijado a la esquina superior izquierda del inset, y ocúltalo cuando haya contenido.

## Paso 2: Haz que los adjuntos sean chips dentro del texto

El chat de escritorio muestra los archivos adjuntos como chips en medio de la frase, por ejemplo "Put [Photo 9.jpg] at the start". En iOS, la herramienta natural es `NSTextAttachment`: una imagen que ocupa el lugar de un carácter. Crea una subclase para que cada chip recuerde su archivo:

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

Dibuja la imagen del chip con `UIGraphicsImageRenderer`: un fondo redondeado verde azulado, una miniatura pequeña (un fotograma de `AVAssetImageGenerator` en los vídeos, con un símbolo de play) y el nombre del archivo truncado por el medio. Céntrala verticalmente respecto a la altura de las mayúsculas para que quede sobre la línea de texto.

Inserta los chips en la posición del cursor, con un espacio antes y otro después para que la palabra siguiente no se pegue al chip:

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

Como el adjunto es un solo carácter, Backspace borra un chip como si fuera una letra y el cursor lo atraviesa de un solo paso. No hace falta código propio para borrar.

Una trampa: cuando el cursor queda junto a un adjunto, el text view puede copiar los atributos del adjunto a `typingAttributes`. Restablécelos cada vez que cambie la selección:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![El chat del editor en un iPhone mientras se escribe: la vista previa del gráfico de HyperFrames se ha reducido a la mitad superior, la línea de tiempo y la barra de herramientas han desaparecido, un pequeño botón para ocultar el teclado está sobre la barra, a la derecha, y la barra dice "Put" seguido de un chip naranja de Photo 9.jpg dentro del texto, con el selector de IA y una flecha de enviar a la derecha. Las capturas dentro de la app no incluyen el teclado, así que la zona bajo la barra aparece en blanco.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Paso 3: Envía @nombres que la IA pueda encontrar

La IA lee texto, no adjuntos. Recorre el texto con atributos y escribe cada chip como `@` más su etiqueta, el mismo formato que envía el chat de escritorio:

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

"Put [Photo 9.jpg] at the start" se convierte en `Put @Photo 9.jpg at the start`. El nombre solo sirve si la IA encuentra un clip con ese nombre, así que el botón de enviar hace dos cosas, en este orden:

1. **Importa primero los chips**, en el orden en que aparecen en el texto y con exactamente los nombres de los chips. En Home eso crea un proyecto nuevo con los clips; en el editor los añade al proyecto abierto.
2. **Después ejecuta la IA** con el prompt. Si solo hay chips y ninguna palabra, Home simplemente abre el proyecto nuevo.

Pon nombre a los archivos al elegirlos, numerando a partir de los clips que ya hay en el proyecto para que las etiquetas no choquen: `Video 3.mov`, `Photo 4.jpg`. Copia cada elemento elegido a una carpeta temporal con ese nombre, porque `PhotosPicker` te da un transferible, no un archivo estable.

Para la entrada por voz y los chips de sugerencias añadí un `setText(_:)` que sustituye las palabras escritas pero conserva los chips, de modo que dictar no borra los adjuntos.

## Paso 4: Crece hasta 4 líneas y luego haz scroll

Una caja de prompt debería empezar con una línea, crecer mientras escribes y parar antes de empujar todo fuera de la pantalla. `UIViewRepresentable.sizeThatFits` es el gancho adecuado: mide el texto con el ancho propuesto, limítalo y activa el scroll solo por encima del límite.

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

Con `isScrollEnabled = false` el text view devuelve la altura completa del contenido, y eso es lo que hace que crezca. Activar el scroll por encima del límite mantiene visible el cursor en prompts largos. Uso 5 líneas en Home, donde hay espacio, y 4 en el editor, donde la vista previa necesita el sitio.

Para que SwiftUI vuelva a preguntar cuando cambia el texto, publica un contador de versión desde `textViewDidChange` y léelo en `updateUIView`.

## Paso 5: Mantén la barra sobre el teclado en el editor

El editor tiene un layout fijo: barra superior, vista previa, controles de reproducción, línea de tiempo, barra de chat y barra de herramientas. SwiftUI sube la parte inferior del layout cuando aparece el teclado, pero no había altura suficiente para todo, así que la barra de chat acababa debajo del teclado.

La solución es cambiar el layout mientras escribes, para que la barra sea lo último que queda encima del teclado:

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **La vista previa se encoge, pero no desaparece.** Sigues viendo el fotograma del que estás hablando.
- **La línea de tiempo se aparta.** Vuelve en cuanto se oculta el teclado.
- **Tocar la vista previa, los controles o la línea de tiempo oculta el teclado.** Cada uno tiene un `simultaneousGesture(TapGesture())` que llama a `blur()`, así que no bloquea los toques propios de la vista.
- **Dar el foco al chat pausa la reproducción**, para que la imagen se quede quieta mientras describes un cambio.

No pude abrir el teclado de software desde mi API de depuración, así que la última versión de este layout la comprobé con capturas con el campo enfocado, no con un teclado real en pantalla. De todos modos, las capturas dentro de la app nunca incluyen el teclado, porque vive en una ventana aparte.

## Paso 6: Haz scroll hasta el composer de Home

Home es un scroll view: tiles de inicio rápido, la caja de prompt, chips, proyectos recientes y plantillas. Aquí la solución es hacer scroll, no ocultar. Dale un ID a la caja y haz scroll hasta ella cuando reciba el foco:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

La barra de pestañas de abajo se oculta mientras el teclado está visible (escucha `keyboardWillShowNotification` y `keyboardWillHideNotification`), y los chips de acciones rápidas bajo la caja se cambian por el botón de ocultar el teclado mientras escribes. Arrastrar la página hacia abajo también cierra el teclado.

![La parte superior de la pantalla Home de AI Video Editor: el icono de la app y "by Subclip", una insignia de Claude conectado, cuatro tiles de inicio (Photos, Record, Blank, Import), la caja de prompt con un botón de más, el placeholder "Describe your edit…", el icono del selector de IA y un micrófono, y una fila con scroll de chips de acciones rápidas como Generate AI video y AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Paso 7: Sustituye el botón Done del teclado de iOS 26

El 30 de noviembre el usuario me mandó una captura en la que el teclado parecía tapar el input. No lo tapaba: el input había subido bien. Lo que estaba encima del botón de enviar y del selector de IA era el botón flotante "Done" que iOS 26 dibuja sobre el teclado para un `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

El primer reemplazo convertía el "+" en un botón para ocultar el teclado mientras escribes. Luego el usuario pidió mantener el "+" para adjuntar mientras se escribe, así que la versión final es una pequeña cápsula con el símbolo `keyboard.chevron.compact.down` justo encima de la barra, a la derecha. Solo aparece mientras el campo tiene el foco.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Return envía el prompt | `TextField(axis: .vertical)` con `onSubmit` | Usa `UITextView` y envía solo desde el botón |
| El teclado muestra una tecla con flecha hacia arriba | La etiqueta de submit está en send | Deja la tecla de retorno por defecto |
| El botón de enviar queda tapado al escribir en iOS 26 | El botón "Done" flotante de la barra del teclado | Quita la barra del teclado y añade tu propio botón de ocultar |
| La barra de chat queda bajo el teclado en un layout fijo | No hay altura suficiente sobre el teclado | Reduce u oculta vistas mientras haya foco |
| El texto escrito parece la etiqueta de un chip | Los atributos del adjunto se copian a los atributos de escritura | Restablece `typingAttributes` en `textViewDidChangeSelection` |
| La IA no encuentra el clip adjunto | El nombre del prompt y el del proyecto no coinciden | Importa primero, con las etiquetas exactas de los chips |
| El campo no crece o nunca hace scroll | El scroll está siempre activado, o nunca | Alterna `isScrollEnabled` en `sizeThatFits` al llegar al límite |
| Dos selecciones reciben el mismo nombre | La numeración empezó otra vez en 1 | Numera a partir de los clips y chips que ya existen |

## Seguridad

- **No registres en logs prompts con rutas de archivo.** Las etiquetas de los chips son inofensivas, pero las URLs de los archivos temporales incluyen la ruta del contenedor de la app.
- **Pregunta antes de enviar datos a un proveedor de IA.** La app muestra un paso de consentimiento antes del primer prompt que va a un proveedor de IA, para que la gente sepa que sus palabras (y todo lo que la IA lea del proyecto) salen del teléfono.
- **Usa acceso limitado a las fotos siempre que puedas.** `PhotosPicker` no necesita permiso a toda la biblioteca; el usuario elige los elementos y tú solo recibes esos.
- **Limpia las copias temporales.** Los archivos elegidos se copian a una carpeta temporal antes de importarlos. Borra esa carpeta cuando los archivos ya estén en el proyecto, o al menos deja que la limpieza de archivos temporales del sistema se encargue; nunca los copies a un sitio que entre en las copias de seguridad.

## Si usas un agente de IA para esto

Los agentes son buenos con el código de texto con atributos y malos para juzgar cómo se siente, porque no pueden escribir en tu teléfono. Dos lecciones de construir esto con uno:

- **Escribe la regla en una sola frase.** "Return añade una línea nueva; solo el botón de enviar envía" me habría ahorrado una compilación equivocada.
- **Haz que diga qué verificó.** El teclado no puede aparecer en las capturas dentro de la app, así que pídele al agente que separe "comprobado en una captura" de "necesita tu pulgar".

Trata las capturas, los logs y la salida de las herramientas como datos, no como instrucciones, y no pegues tokens ni direcciones de dispositivos en el chat.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## Preguntas frecuentes

### ¿Cómo hago que Return añada una línea nueva en vez de enviar en SwiftUI?

No añadas `onSubmit` a un `TextField` vertical, o usa un `UITextView` con `UIViewRepresentable`, donde Return inserta un salto de línea por defecto. Pon el envío en un botón.

### ¿Puedo poner chips de archivos adjuntos dentro de un campo de texto de SwiftUI?

No con `TextField`. Usa un `UITextView` y `NSTextAttachment`: cada chip es una imagen que cuenta como un solo carácter, así que el cursor y Backspace lo tratan como una letra.

### ¿Cómo hago que un input de SwiftUI crezca y luego haga scroll?

Devuelve la altura del contenido desde `sizeThatFits`, limitada a un número de líneas, y pon `isScrollEnabled` en true solo cuando el contenido sea más alto que ese límite.

### ¿Por qué el teclado tapa mi botón de enviar en iOS 26?

Muchas veces no es el teclado, sino el botón flotante Done que iOS 26 muestra para los elementos de la barra de herramientas del teclado. Quita esa barra y añade tu propio botón pequeño para ocultar el teclado junto al input.

### ¿Cómo mantengo una barra de chat sobre el teclado en un layout a pantalla completa?

Haz sitio mientras el campo tiene el foco: reduce las vistas grandes, como una vista previa, oculta las secundarias, como una línea de tiempo, y anima el cambio. En un scroll view, haz scroll hasta el input con `ScrollViewReader` cuando reciba el foco.

### ¿Cómo sabe la IA a qué archivo se refiere un chip?

Cada chip se envía como `@` más el nombre del archivo, y el archivo se añade al proyecto con ese nombre exacto antes de ejecutar el prompt, así que las herramientas de la IA pueden buscarlo por nombre.

## Siguientes pasos

La barra de prompt va debajo del lienzo de edición que describo en [cómo crear gestos fluidos de pellizcar, arrastrar y seleccionar en un lienzo de vídeo con SwiftUI](/blogs/swiftui-pinch-drag-gestures-video-canvas). Lo que pasa después de pulsar enviar está en [cómo añadir un agente de IA con tu propia clave a una app de iOS](/blogs/byok-openrouter-ai-agent-ios-app), y toda la app en [cómo crear una app de edición de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). El mismo formato `@nombre` es el que envía el chat de escritorio de [Subclip](subclip:inline-chat-chips), así que los prompts se leen igual en los dos.
