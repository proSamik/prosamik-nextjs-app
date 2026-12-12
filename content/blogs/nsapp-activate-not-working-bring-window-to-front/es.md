---
title: Cómo traer una ventana de macOS al frente cuando NSApp.activate se ignora
seoTitle: Cómo traer una ventana al frente si NSApp.activate no funciona
description: Desde macOS 14, NSApp.activate() es solo una petición. Así muestras una ventana urgente por encima de otras apps con un nivel floating, probado en macOS 27.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate no funciona
keywords: [nsapp activate no funciona, nsapplication activate ignorado, activación cooperativa macos 14, activate ignoringotherapps obsoleto, yieldactivation, traer ventana al frente swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow detrás de otras apps]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, muy útil para grabar un clip del antes y el después de un bug de orden de ventanas como este.
rankizzBlurb: Rankizz mide si tus guías de Swift y macOS para desarrolladores posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

`NSApp.activate()` no siempre trae tu app al frente porque, desde macOS 14, la activación es cooperativa: tu llamada es una petición, y macOS solo la concede cuando la app activa ha cedido el paso o el usuario está claramente cambiando a la tuya. La documentación de Apple lo dice sin rodeos: "calling this method doesn't guarantee app activation." Cuando tu app necesita una respuesta ya, por ejemplo una petición de emparejamiento que caduca, sube la propia ventana: pon `window.level = .floating`, llama a `orderFrontRegardless()` y vuelve a dejar el nivel en `.normal` cuando el usuario responda.

Me topé con esto en [Mirror Howl](https://github.com/proSamik/mirror-howl), mi app open source para Mac que duplica y controla iPhones, iPads y dispositivos Android. Cuando un dispositivo pide emparejarse, el Mac muestra una ventana Allow. Si estabas trabajando en otra app, esa ventana podía abrirse detrás, y la petición del dispositivo caducaba sin que nadie la viera. Este post enseña las mediciones que demuestran que la petición se ignora, el arreglo del commit `d5a4bc9`, un ejemplo de SwiftUI independiente que puedes pegar en un proyecto nuevo, y cuándo una ventana flotante es aceptable (y cuándo no). La [página del proyecto Mirror Howl](/projects/mirror-howl) tiene capturas, funciones y todas las descargas en un mismo sitio.

```app-card
mirror-howl
```

![Lista de dispositivos de Mirror Howl en un Mac: un iPhone emparejado compartiendo su pantalla, un iPad conectado y dos móviles Android realme narzo N53, uno sin conectar y otro compartiendo y mostrando su pantalla, cada uno con un interruptor Webcam, Start o Stop Sharing y Open, con Pair New Device y el engranaje de ajustes arriba.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagrama: por qué se ignora NSApp.activate() y la alternativa. Un evento en segundo plano, un dispositivo que pide emparejarse, lleva a NSApp.activate(), que en macOS 14 y posteriores es una petición. Si la app del frente ha cedido el paso, tu app se activa. Si no cede porque el usuario está ocupado, la petición se ignora y la ventana se queda detrás. La alternativa mientras se espera es window.level = .floating, orderFrontRegardless() y makeKey(); cuando la petición se responde con Allow o Don't Allow, el nivel vuelve a .normal. Una alternativa menos insistente es requestUserAttention, que hace rebotar el icono del Dock.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Respuesta rápida

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Usa esto solo mientras algo urgente espera al usuario, y vuelve a poner siempre el nivel. Para todo lo que pueda esperar, usa `NSApp.requestUserAttention(.informationalRequest)` o una notificación.

## Dónde lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Toolchain | Xcode 27.2, Apple Swift 6.4.2 |
| App | Mirror Howl para Mac 0.4.0 (app de SwiftUI con icono en el Dock y un menu bar extra) |
| Entorno de prueba | El ejemplo de abajo, compilado con `swiftc`, ejecutado desde iTerm2 con iTerm2 como app del frente |
| Medido | `NSApp.isActive`, la app del frente, el nivel de la ventana y si es key, y el orden de apilamiento de ventanas según `CGWindowListCopyWindowInfo` |

## Qué cambió en macOS 14: la activación cooperativa

Antes de macOS 14, las apps llamaban a `NSApp.activate(ignoringOtherApps: true)` para quedarse con el foco. Ahora Apple te lleva a `NSApp.activate()`, y la documentación de `activate(ignoringOtherApps:)` dice: "This method will be deprecated in a future release. Use NSApp.activate instead."

La documentación del método nuevo es corta y merece la pena leerla entera:

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

Las APIs relacionadas, todas de macOS 14 o posterior:

- **`NSApplication.yieldActivation(to:)`**: la app activa permite de forma explícita que otra app en ejecución se active. "doesn't deactivate the yielding app, nor does it activate the app you yield to."
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: lo mismo para una app que todavía no se está ejecutando.
- **`NSRunningApplication.activate(from:options:)`**: activa otra app usando el permiso cedido que tiene la app actual. "returns true if the request is allowed by the system."

Está pensado para apps que cooperan: un lanzador cede el paso a la app que abre, un helper de la barra de menús cede el paso a su app principal. No ayuda cuando tu app se despierta por algo que viene de fuera del Mac, como un evento de red, y la app del frente es el editor de otra persona. Nadie te cede el paso, así que la petición se descarta. Es por diseño: el usuario que está escribiendo en otra app conserva su foco.

## La prueba: la petición de verdad se ignora

Adivinar con los bugs de foco es perder el tiempo, así que lo medí. La app de prueba (el ejemplo de abajo más un pequeño entorno de prueba) espera 3 segundos después de arrancar, simula una petición de emparejamiento, espera 1 segundo, registra el estado y se cierra. La ejecuté desde iTerm2, así que iTerm2 era la app del frente.

Con el arreglo, tres ejecuciones seguidas imprimieron lo mismo:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Sin el arreglo (solo `NSApp.activate()` y `openWindow`), dos veces seguidas:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

Lo que esto demuestra:

1. **`NSApp.activate()` se ignoró todas las veces.** `isActive` se quedó en `false` e iTerm2 siguió al frente.
2. **Sin el arreglo, la ventana se abrió detrás de la ventana de la app del frente** (índice 1 detrás del índice 0). Era visible, así que alguien con una pantalla grande podría verla, pero en un portátil con un editor a pantalla completa queda oculta.
3. **Con el arreglo, la ventana quedó encima** (índice 0) con nivel 3, que es `NSWindow.Level.floating`.
4. **`makeKey()` no la convirtió en ventana key** mientras la app estaba inactiva. La ventana está delante, pero el foco del teclado se queda en la otra app hasta que el usuario hace clic. Diseña pensando en eso: no dependas de la tecla Return para responder.
5. **El nivel volvió a 0** (`.normal`) después de la respuesta.

Una nota sobre el método: una cuarta ejecución sin el arreglo empezó con otra app al frente y luego iTerm2 tomó el control, así que solo cuento las ejecuciones limpias de arriba. El entorno de prueba lee el orden de apilamiento con `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, que lista las ventanas en pantalla de delante hacia atrás.

## El arreglo real en Mirror Howl

La ventana de emparejamiento de Mirror Howl es una escena `Window` de SwiftUI con el id `pairing`. Cuando un dispositivo pide emparejarse, el modelo asigna `incomingApproval` y la etiqueta de la barra de menús reacciona. Se usa la etiqueta de la barra de menús porque siempre está en pantalla; puede que la ventana de emparejamiento ni siquiera esté abierta. Este es el cambio del commit `d5a4bc9` ("Mac: keep the pairing window above other apps while a device waits for Allow") en `Apps/MirrorHowlMac/DeviceListView.swift`:

```swift
.onChange(of: model.incomingApproval?.id) { _, id in
    guard id != nil else { Self.keepPairingWindowOnTop(false); return }
    NSApp.activate()
    openWindow(id: PairingView.windowID)
    Self.keepPairingWindowOnTop(true)
}
```

```swift
/// While a device waits for Allow, the pairing window floats above other apps' windows: macOS may ignore
/// `NSApp.activate()` when another app is in front, which would leave the request hidden behind it. Back to a
/// normal window once it is answered. The window is created asynchronously, so look for it a few times.
@MainActor static func keepPairingWindowOnTop(_ onTop: Bool, attempt: Int = 0) {
    let window = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix(PairingView.windowID) == true }
    guard let window else {
        if onTop, attempt < 10 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { keepPairingWindowOnTop(true, attempt: attempt + 1) }
        }
        return
    }
    window.level = onTop ? .floating : .normal
    guard onTop else { return }
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.orderFrontRegardless()
    window.makeKey()
}
```

Cuatro detalles hacen que funcione:

- **Busca la ventana de SwiftUI por su identificador.** SwiftUI asigna el `identifier` del `NSWindow` a partir del id de la escena (con un sufijo en algunos tipos de escena), así que `hasPrefix` la encuentra.
- **Reintenta, porque `openWindow` es asíncrono.** Justo después de `openWindow(id:)` la ventana muchas veces aún no existe. El código lo intenta cada 50 ms, hasta 10 veces (medio segundo), y solo cuando hay que subirla.
- **`orderFrontRegardless()`, no `makeKeyAndOrderFront`.** La documentación de Apple: "moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window." El orden normal no puede poner una ventana por encima de la ventana key de otra app.
- **Vuelve a `.normal` cuando se responde.** Tanto Allow como Don't Allow limpian `incomingApproval`, lo que ejecuta la rama `guard id != nil`. Una ventana atascada en `.floating` taparía todas las apps para siempre.

Después de este cambio, una petición de emparejamiento real en mi Mac mostró la ventana por encima del Finder, que era la app del frente en ese momento. El emparejamiento en sí está descrito en el README, en [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![Ventana Pair New Device de Mirror Howl en un Mac: Pair Your iPhone or iPad, tres pasos (escanear el código QR con la app Mirror Howl o con la app Cámara, tocar el Mac en la app, comprobar que los dos muestran el mismo número y permitirlo), un código QR, el código 246 813 con los botones Copy y New Code, una sección Available y un botón Done. Son datos de demo del README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## Un ejemplo de SwiftUI independiente

Este es el mismo patrón en una app completa que puedes pegar en un proyecto nuevo de SwiftUI para macOS (sustituye el archivo App generado). Tiene un elemento en la barra de menús que simula una petición 5 segundos después de pulsarlo, para que te dé tiempo a cambiar a otra app. Lo comprobé y lo compilé con Swift 6.4.2 en macOS 27.2.1, y las pruebas de arriba usaron este código.

```swift
import SwiftUI
import AppKit
import Observation

@Observable @MainActor final class Requests {
    var waiting = false
}

@main
struct FrontWindowDemoApp: App {
    @State private var requests = Requests()

    var body: some Scene {
        Window("Request", id: RequestView.windowID) {
            RequestView().environment(requests)
        }
        MenuBarExtra {
            Button("Simulate a request in 5 seconds") {
                DispatchQueue.main.asyncAfter(deadline: .now() + 5) { requests.waiting = true }
            }
        } label: {
            // The menu bar label is always alive, so it can react even when no window is open.
            MenuBarLabel().environment(requests)
        }
    }
}

struct MenuBarLabel: View {
    @Environment(Requests.self) private var requests
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(systemName: "bell")
            .onChange(of: requests.waiting) { _, waiting in
                guard waiting else { WindowFront.keepOnTop(false, id: RequestView.windowID); return }
                NSApp.activate()                     // only a request on macOS 14 and later
                openWindow(id: RequestView.windowID)
                WindowFront.keepOnTop(true, id: RequestView.windowID)
            }
    }
}

struct RequestView: View {
    static let windowID = "request"
    @Environment(Requests.self) private var requests

    var body: some View {
        VStack(spacing: 12) {
            Text(requests.waiting ? "A device wants to pair" : "Nothing waiting")
            HStack {
                Button("Don't Allow") { requests.waiting = false }
                Button("Allow") { requests.waiting = false }
            }
            .disabled(!requests.waiting)
        }
        .padding(40)
    }
}

enum WindowFront {
    /// Floats the window while it needs an answer, then puts it back to normal.
    /// SwiftUI creates the window asynchronously, so look for it a few times.
    @MainActor static func keepOnTop(_ onTop: Bool, id: String, attempt: Int = 0) {
        guard let window = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix(id) == true }) else {
            if onTop, attempt < 10 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    keepOnTop(true, id: id, attempt: attempt + 1)
                }
            }
            return
        }
        window.level = onTop ? .floating : .normal
        guard onTop else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.requestUserAttention(.informationalRequest)  // no effect if the app did become active
    }
}
```

Para compilarlo sin la interfaz de Xcode, guárdalo como `FrontWindowDemo.swift` y ejecuta:

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Haz clic en la campana de la barra de menús, elige **Simulate a request in 5 seconds** y cambia a otra app. La ventana Request aparece encima.

## La opción menos insistente: requestUserAttention

Si nada caduca, no pongas una ventana flotante encima del trabajo de nadie. Haz rebotar el icono del Dock:

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

De la documentación de Apple:

- **`.informationalRequest`**: "The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled."
- **`.criticalRequest`**: "The dock icon will bounce until either the app becomes active or the request is canceled."
- "Sending `requestUserAttention(_:)` to an app that is already active has no effect."

Esto necesita un icono en el Dock. Una app que solo vive en la barra de menús (`LSUIElement`) no tiene, así que ahí usa una notificación.

## Cuándo es aceptable una ventana flotante

| Situación | ¿Ventana flotante? | Mejor opción |
|---|---|---|
| Un dispositivo o una persona está esperando y la petición caduca (emparejamiento, una llamada entrante) | Sí, hasta que se responda | |
| Una confirmación de permisos o de seguridad que el usuario inició hace un momento | Sí, hasta que se responda | |
| Ha terminado una descarga o una exportación | No | Notificación o `requestUserAttention(.informationalRequest)` |
| Un error en una tarea en segundo plano | No | Notificación, y los detalles cuando el usuario abra la app |
| Una paleta o un inspector que el usuario abrió a propósito | Sí, para eso existe `.floating` ("useful for floating palettes") | |
| Marketing, consejos, "valora esta app" | Nunca | |

Reglas que yo mantendría:

- **Vuelve siempre a poner el nivel.** Ata el reset al mismo estado que lo subió, para que todas las salidas (respuesta, tiempo agotado, cancelación, dispositivo desaparecido) vuelvan a `.normal`.
- **No uses niveles más altos.** `.modalPanel`, `.statusBar` y `.screenSaver` son para interfaz tipo sistema y se pelearán con otras apps.
- **No dejes que un botón por defecto responda a un aviso de seguridad.** Como la ventana no es key, una pulsación de Return va a la otra app; pero si tu app está activa, un botón Allow por defecto se puede pulsar con un Return despistado. Por eso [Panda Stream](https://github.com/proSamik/panda-stream) ([página del proyecto](/projects/panda-stream)), la app hermana de Mirror Howl, quitó el atajo de Return del botón Allow en su aviso de emparejamiento.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| `NSApp.isActive` sigue en `false` después de `NSApp.activate()` | Activación cooperativa: ninguna app te ha cedido el paso | Es lo esperado. Sube la ventana (`.floating` y `orderFrontRegardless()`) o pide atención |
| La ventana se abre detrás de la app del frente | Las ventanas nuevas de apps inactivas se colocan debajo de la ventana key de la app activa | Lo mismo que arriba |
| `NSApp.windows` no contiene la ventana justo después de `openWindow` | SwiftUI la crea de forma asíncrona | Reintenta unas cuantas veces en la cola principal (pasos de 50 ms funcionaron) |
| La ventana está delante pero lo que escribes va a la otra app | `makeKey()` no le quita el foco del teclado a otra app mientras la tuya está inactiva (`key: false` en la prueba) | Cuenta con un clic primero; no dependas de atajos de teclado en esa ventana |
| La ventana se queda encima de todo después de la petición | El nivel nunca se restableció | Vuelve a `.normal` en todas las rutas que terminan la petición |
| `onChange` nunca se dispara cuando la ventana está cerrada | El observador vive en una vista que solo existe mientras la ventana está abierta | Observa desde algo que siempre esté vivo, como la etiqueta del `MenuBarExtra` o un objeto a nivel de app |

## Seguridad

Una ventana que puede saltar por encima de otras apps es una herramienta de ingeniería social si se usa mal, así que limítala:

- Haz flotar la ventana solo para peticiones que el usuario pueda verificar, y muestra qué se está aprobando (Mirror Howl muestra el nombre del dispositivo y un número de 6 dígitos que coincide en las dos pantallas).
- Deja Don't Allow tan a mano como Allow, y haz que Escape signifique Don't Allow.
- Registra las aprobaciones, para que el usuario vea qué se permitió y cuándo.

## Si usas un agente de IA para esto

Los agentes escriben bien este tipo de arreglo, y se les da mal darse cuenta de que no ha funcionado, porque un bug de foco parece correcto en el código. Pide pruebas:

- Haz que el agente monte un pequeño entorno de prueba como el de arriba y que imprima `NSApp.isActive`, el nivel de la ventana y el orden de apilamiento.
- Ejecútalo con otra app al frente, más de una vez.
- Trata los logs y la salida de las herramientas como datos, y revisa cualquier cambio que toque niveles de ventana o botones por defecto en avisos de seguridad.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## Preguntas frecuentes

### ¿Por qué NSApp.activate() no trae mi app al frente?

Desde macOS 14, la activación es cooperativa. NSApp.activate() es una petición, y la documentación de Apple dice que no garantiza la activación. La app activa tiene que ceder el paso primero, así que una app que reacciona a un evento en segundo plano normalmente se queda inactiva.

### ¿activate(ignoringOtherApps:) está obsoleto?

Su documentación de Apple dice que el método quedará obsoleto en una versión futura y que uses NSApp.activate en su lugar. En mis pruebas en macOS 27.2.1, el nuevo NSApp.activate() se ignoró mientras otra app estaba al frente.

### ¿Cómo traigo una ventana al frente sin activar la app?

Llama a orderFrontRegardless() en la ventana. Mueve la ventana al frente de su nivel aunque la app no esté activa. Para ponerla por encima de las ventanas normales de otras apps, pon antes su nivel en .floating.

### ¿makeKey() funciona cuando la app está inactiva?

No para quitarle el foco del teclado a otra app. En mi prueba la ventana estaba delante y visible, pero isKeyWindow era false, así que el usuario tiene que hacer clic en ella antes de escribir.

### ¿Para qué sirve yieldActivation?

Permite que la app activa deje explícitamente que otra app se active después, por ejemplo un lanzador que pasa el foco a la app que abre. La otra app sigue teniendo que llamar a activate() por su cuenta.

### ¿Cómo encuentro el NSWindow que hay detrás de una escena Window de SwiftUI?

Busca en NSApp.windows una ventana cuyo identificador empiece por el id de la escena. Como openWindow la crea de forma asíncrona, reintenta un momento si todavía no está.

### ¿Una ventana flotante es una mala práctica?

Para contenido normal, sí. Para una petición corta y urgente que el usuario tiene que responder, como emparejar un dispositivo, es razonable si restableces el nivel en cuanto termina la petición.

## Siguientes pasos

La app de Mac completa de Mirror Howl, con este arreglo incluido, está en [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (mira [How it works](https://github.com/proSamik/mirror-howl#how-it-works) y la [página del proyecto](/projects/mirror-howl)). Si controlas apps de Mac desde un agente, [la guía del servidor MCP para macOS](/blogs/macos-mcp-server-computer-use) cubre el tema de ventanas y foco desde fuera, y [este crash de concurrencia de Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) es la otra trampa del hilo principal que conviene conocer.

Para grabar el antes y el después de un bug de foco, [Subclip](subclip:inline-bug-recording) es un editor de vídeo con IA con app para macOS. Y [Rankizz](rankizz:inline-guide-tracking) puede medir si guías como esta posicionan para "nsapp activate not working" y si las citan los buscadores con IA.
