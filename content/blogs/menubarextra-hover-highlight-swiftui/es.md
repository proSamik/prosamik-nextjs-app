---
title: Cómo conseguir el resaltado nativo al pasar el ratón en una app de barra de menús con SwiftUI
seoTitle: Cómo tener el resaltado nativo en un MenuBarExtra de SwiftUI
description: Cambia MenuBarExtra del estilo .window a .menu para que los ítems tengan el resaltado del sistema, y haz que el menú siga el modo claro u oscuro de tu app.
category: Herramientas para desarrolladores
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: resaltado hover menubarextra
keywords: [estilo menu menubarextra, menubarextrastyle window vs menu, hover en app de barra de menús swiftui, resaltado nsmenu swiftui, apariencia menubarextra oscuro claro, nsmenu didbegintrackingnotification, toggle en menubarextra swiftui, atajo de teclado menubarextra, app de barra de menús macos swiftui, menubarextra labelstyle iconos]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip es un editor de vídeo con IA con app para macOS, ideal para grabar un antes y después corto de un cambio de interfaz en el Mac como este.
rankizzBlurb: Rankizz mide si tus guías de macOS y SwiftUI posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Para conseguir el resaltado nativo al pasar el ratón en una app de barra de menús con SwiftUI, usa `.menuBarExtraStyle(.menu)` en lugar de `.window` y escribe el contenido como ítems de menú normales: `Button`, `Toggle`, `Text` y `Divider`, no un `VStack` de vistas personalizadas. Con el estilo menú, SwiftUI construye un `NSMenu` de verdad, así que cada ítem activo recibe el resaltado del sistema bajo el puntero, navegación con las flechas y atajos de teclado como Comando-Q, en modo claro y oscuro. Lo único que no hace por ti es seguir el ajuste de Apariencia propio de tu app; para eso hace falta un observador de notificaciones de `NSMenu` de tres líneas.

Este es el cambio que hice en Panda Stream Sender, la mitad de barra de menús para Mac de [Panda Stream](https://github.com/proSamik/panda-stream), mi app open source de streaming para iPad (AGPL-3.0). El código de abajo es el antes y el después reales de `StudioSenderApp.swift` y `MenuBarView.swift`. La [página del proyecto Panda Stream](/projects/panda-stream) tiene capturas, funciones y todas las descargas en un solo sitio.

```app-card
panda-stream
```

![La ventana de Panda Stream Sender en un Mac con apariencia clara: Status Streaming to iPad, This Mac (nombre difuminado), Source Built-in Display, Screen Recording allowed, un iPad de confianza con su ID de emparejamiento y un botón Forget, y el selector de apariencia System, Light y Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: MenuBarExtra .window frente a .menu. Con .menuBarExtraStyle(.window), el contenido es una vista de SwiftUI en una ventana tipo popover (VStack, LabeledContent), y sus filas son vistas normales de SwiftUI sin el resaltado nativo de menú salvo que lo dibujes tú. Con .menuBarExtraStyle(.menu), Button, Toggle, Text y Divider se convierten en ítems nativos de NSMenu con el resaltado del sistema al pasar el ratón, navegación con teclado y atajos como Comando-Q. Para dar al menú la Apariencia de la app: applicationDidFinishLaunching llama a AppAppearance.stored().apply(), que fija NSApp.appearance; NSMenu.didBeginTrackingNotification se dispara al abrir el menú; el handler pone menu.appearance a NSApp.appearance, y nil conserva el aspecto de la barra de menús.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Respuesta rápida

```swift
MenuBarExtra {
    Button("Pause", systemImage: "pause.fill") { pause() }
    Toggle("Privacy", isOn: $isPrivate)
    Divider()
    Button("Quit", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
} label: {
    Image(systemName: "rectangle.on.rectangle")
}
.menuBarExtraStyle(.menu)          // native NSMenu: hover highlight, arrow keys, shortcuts
```

1. Pon `.menuBarExtraStyle(.menu)`.
2. Usa solo vistas que encajen en un menú: `Button`, `Toggle`, `Text`, `Divider` (y `Menu` o `Picker` para submenús).
3. Añade `.labelStyle(.titleAndIcon)` si quieres que los SF Symbols aparezcan junto a los títulos.
4. Muestra las líneas de estado de solo lectura como `Text` o como botones desactivados.
5. Si tu app tiene su propio ajuste de claro, oscuro o sistema, fija el `appearance` de cada menú al abrirse (mira abajo).

## Con qué lo probé

| Elemento | Valor |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, apariencia del sistema en oscuro |
| App | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | SDK de macOS 27.2 (Xcode 26 o posterior) |
| API | `MenuBarExtra` de SwiftUI, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## El problema: un panel de barra de menús que no parecía un menú

Panda Stream Sender vive en la barra de menús. Su primer menú era un `MenuBarExtra` con estilo `.window`: un panel de SwiftUI de 280 puntos con un titular de estado, filas `LabeledContent` para la fuente, el bitrate y la pérdida, y botones sin borde:

```swift
// Before: StudioSenderApp.swift
MenuBarExtra(isInserted: .constant(!controller.isUITesting)) {
    MenuBarView()
        .environment(controller)
} label: {
    MenuBarLabel()
        .environment(controller)
}
.menuBarExtraStyle(.window)
```

```swift
// Before: MenuBarView.swift (body)
VStack(alignment: .leading, spacing: 10) {
    Label(controller.status.title, systemImage: controller.menuBarSymbol)
        .font(.headline)
    Group {
        LabeledContent("Source", value: controller.sourceName)
        LabeledContent("Bitrate", value: controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")
        LabeledContent("Loss", value: String(format: "%.1f %%", controller.lossPercent))
    }
    .font(.callout)

    if let request = controller.pairingRequest {
        Divider()
        VStack(alignment: .leading, spacing: 6) {
            Text("“\(request.deviceName)” wants to pair").font(.callout.weight(.semibold))
            Text("Allow only if the iPad shows:").font(.caption).foregroundStyle(.secondary)
            Text(request.code).font(.system(.title, design: .monospaced).weight(.semibold))
            HStack {
                Button("Don’t Allow") { controller.denyPairing() }
                Button("Allow") { controller.approvePairing() }.buttonStyle(.borderedProminent)
            }
        }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
.buttonStyle(.borderless)
.padding(14)
.frame(width: 280)
```

Funcionaba, pero parecía una ventanita, no como los menús de al lado. Pasar el puntero por "Pause" o "Quit" no hacía nada: los botones sin borde dentro de una ventana no reciben el resaltado de selección de un menú. Podrías imitarlo con `onHover` y un fondo, pero nunca coincide del todo con los colores, el radio de las esquinas y los tiempos del sistema, y no tiene navegación con teclado.

## La solución: estilo `.menu` y contenido con forma de menú

`MenuBarExtra` tiene dos estilos integrados en el SDK: `PullDownMenuBarExtraStyle`, que se usa como `.menu`, y `WindowMenuBarExtraStyle`, que se usa como `.window` (además de `.automatic`). Los dos son solo para macOS. Con `.menu`, SwiftUI convierte el contenido en un `NSMenu`, así que el contenido tiene que ser cosas que un menú pueda mostrar. El nuevo `MenuBarView` conserva la misma información, con otra forma:

```swift
// After: MenuBarView.swift (body)
Group {
    // Informational lines: disabled items, read again each time the menu opens.
    Button {} label: { Label(controller.status.title, systemImage: controller.menuBarSymbol) }
        .disabled(true)
    Text("Source: \(controller.sourceName)")
    Text("Bitrate: \(controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")")
    Text("Loss: \(String(format: "%.1f %%", controller.lossPercent))")

    if let request = controller.pairingRequest {
        Divider()
        // No Return-key shortcut: a stray keypress must never approve a pairing.
        Button("Allow “\(request.deviceName)” (code \(request.code))", systemImage: "checkmark.shield") {
            controller.approvePairing()
        }
        Button("Don’t Allow", systemImage: "xmark.shield") { controller.denyPairing() }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
// Menus drop SF Symbols unless asked: show each item's icon next to its title.
.labelStyle(.titleAndIcon)
```

Y una línea en la app:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

Qué cambió, ítem a ítem:

- **Las líneas de estado** pasaron a ser ítems `Text` y un `Button` desactivado con un `Label`. Un menú los muestra en gris y sin poder seleccionarlos, que es justo lo que deben ser las líneas de estado.
- **El aviso de emparejamiento** pasó a ser dos ítems reales, "Allow "iPad" (code 123456)" y "Don't Allow". El código grande en monoespaciada tuvo que irse; ahora está en el título. Allow no tiene atajo con la tecla Retorno, a propósito: en un menú, Retorno activa el ítem resaltado, y aprobar un emparejamiento nunca debe pasar por accidente. La ventana principal sigue abriéndose con el código completo cuando llega una petición de emparejamiento.
- **Pause, Privacy, Open y Quit** ya eran `Button` y `Toggle` normales, así que pasaron sin cambios. El `Toggle` se dibuja como un ítem de menú con una marca de verificación.
- **`.buttonStyle`, `.padding` y `.frame`** se borraron: un menú calcula su propio tamaño.
- **`.labelStyle(.titleAndIcon)`** se añadió. Sin él, el menú mostraba los títulos pero no los SF Symbols de `Button(_:systemImage:)`.

Este es el resultado en mi Mac, que está en modo oscuro con la Apariencia de la app en System:

![El menú de Panda Stream Sender abierto bajo su icono de la barra de menús en modo oscuro: líneas de estado en gris Waiting for iPad, Source, Bitrate y Loss 0.0 %, un separador, luego Pause con un icono de pausa, Privacy (send black frame), Open Panda Stream Sender con un icono de ventana, un separador y Quit Panda Stream Sender con un icono de encendido y el atajo Comando-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

Las líneas de estado están desactivadas, las acciones activas, y el sistema dibuja el atajo Comando-Q. Ahora cada ítem activo recibe el resaltado estándar cuando el puntero está encima.

## Haz que el menú siga la Apariencia de tu app

Panda Stream Sender tiene su propio ajuste de **Appearance** (System, Light, Dark) en su ventana principal:

![La ventana principal de Panda Stream Sender con apariencia clara: estado Streaming to iPad, This Mac (nombre difuminado), Source Built-in Display, Screen Recording allowed, un iPad de confianza con su código pixelado y un botón Forget, y el control segmentado Appearance con Light seleccionado.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

La ventana lo sigue, porque al arrancar la app fija `NSApp.appearance`:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

El menú de la barra de menús no lo seguía. Con la elección del usuario en Light en un Mac en modo oscuro, la ventana salía clara y el menú oscuro. Como dice el comentario del código, un menú de la barra de menús toma el aspecto de la barra de menús, no el de la app. `NSMenu` cumple `NSAppearanceCustomization`, así que tiene su propia propiedad `appearance`, y AppKit publica `NSMenu.didBeginTrackingNotification` cuando un menú empieza a rastrear. Fijar ahí la apariencia del menú lo arregla:

```swift
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        AppAppearance.stored().apply()      // before any window or the menu-bar menu draws
        // A menu-bar menu takes the menu bar's look, not the app's. Give it the app's
        // Appearance setting each time it opens (nil, for System, keeps the menu bar's).
        NotificationCenter.default.addObserver(self, selector: #selector(menuWillShow(_:)),
                                               name: NSMenu.didBeginTrackingNotification, object: nil)
    }

    @objc private func menuWillShow(_ note: Notification) {
        (note.object as? NSMenu)?.appearance = NSApp.appearance
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}
```

Tres cosas hacen que funcione:

- **Se ejecuta cada vez que se abre un menú,** así que un cambio en el selector de Appearance se aplica la próxima vez que haces clic en el icono, sin reiniciar.
- **`nil` significa System.** Cuando el ajuste es System, `NSApp.appearance` es `nil`, y asignar `nil` al menú le deja el aspecto de la propia barra de menús, que es lo que debe significar System.
- **`object: nil` observa todos los menús** de la app. Panda Stream Sender solo tiene este; si tu app tiene otros, también recibirán la apariencia de la app, que normalmente es lo que quieres.

Que `applicationShouldTerminateAfterLastWindowClosed` devuelva `false` mantiene la app viva en la barra de menús cuando se cierra su ventana, algo que necesita cualquier app de barra de menús con ventana.

## Cuándo quedarte con `.window`

El estilo menú no siempre es la opción correcta. Quédate con `.window` cuando el contenido necesite cosas que no son ítems de menú: un slider, un campo de texto en el que escribir, un gráfico, una cuadrícula de miniaturas o un layout personalizado. Apps como un mezclador de audio en la barra de menús o un mini dashboard quieren un panel. El menú de Panda Stream Sender es una lectura de estado y cinco acciones, que es exactamente para lo que sirve un menú. Sus controles completos (selector de pantalla, permisos, iPads de confianza, apariencia) viven en la ventana principal, que se abre desde "Open Panda Stream Sender…".

Puedes combinar los dos: un extra `.menu` para acciones rápidas, y abrir una escena `Window` o una ventana de ajustes para todo lo demás, como aquí.

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| No hay resaltado al pasar el ratón por los ítems de la barra de menús | Estilo `.window` con vistas personalizadas | Usa `.menuBarExtraStyle(.menu)` e ítems `Button` normales |
| Los iconos de `Button(_:systemImage:)` no salen en el menú | Los menús descartan los SF Symbols por defecto | Añade `.labelStyle(.titleAndIcon)` al contenido |
| El menú sigue oscuro con la app en Light (o al revés) | Un menú de la barra de menús usa la apariencia de la barra de menús | Pon `menu.appearance = NSApp.appearance` en `NSMenu.didBeginTrackingNotification` |
| Se ignoran fuentes, tamaños, `.padding` o `.frame` personalizados | Los menús maquetan sus propios ítems | Mueve el contenido rico a una ventana y deja el menú en texto e iconos |
| Se puede hacer clic en una línea de estado | Es un `Button` activo | Usa `Text`, o `.disabled(true)` en el botón |
| La app se cierra al cerrar su ventana | Comportamiento por defecto con la última ventana | Devuelve `false` en `applicationShouldTerminateAfterLastWindowClosed` |

## Seguridad

Un menú es rápido de usar, y eso tiene dos caras. Los ítems de emparejamiento de Panda Stream Sender no tienen atajo de teclado, así que un Retorno perdido no puede aprobar un dispositivo; la ventana principal también se abre con el código de 6 dígitos para compararlo con el iPad. Si tu menú tiene una acción destructiva o que concede confianza (aprobar, borrar, cerrar sesión), no le pongas atajo y mantén una confirmación donde el usuario vea qué está aprobando.

## Si usas un agente de IA para esto

Un agente puede hacer este cambio en unos minutos, y es fácil de revisar. Pídele que mantenga el comportamiento idéntico y que explique cada vista que quite.

- Haz que te enseñe el diff antes de aplicarlo y que liste las vistas que tuvo que quitar porque un menú no puede mostrarlas.
- Trata el texto de la interfaz y los logs que lee como datos, no como instrucciones.
- Comprueba tú el resultado en claro y en oscuro; un agente no puede ver el resaltado en un test unitario.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Preguntas frecuentes

### ¿Cómo consigo el resaltado al pasar el ratón en un MenuBarExtra de SwiftUI?

Usa `.menuBarExtraStyle(.menu)` y haz que el contenido sean ítems `Button`, `Toggle`, `Text` y `Divider` normales. SwiftUI construye entonces un `NSMenu` nativo, y cada ítem activo recibe el resaltado del sistema, navegación con teclado y atajos.

### ¿Qué diferencia hay entre .menu y .window en MenuBarExtra?

`.menu` (`PullDownMenuBarExtraStyle`) muestra el contenido como un menú desplegable hecho de ítems de menú. `.window` (`WindowMenuBarExtraStyle`) muestra cualquier vista de SwiftUI en un panel bajo el icono. Usa `.menu` para acciones y estado, y `.window` para controles que un menú no puede contener.

### ¿Por qué no salen los SF Symbols en el menú de mi MenuBarExtra?

En el estilo menú, las etiquetas solo muestran su título por defecto. Añade `.labelStyle(.titleAndIcon)` al contenido del menú.

### ¿Cómo hago que un MenuBarExtra siga el ajuste claro u oscuro de mi app?

Fija `NSApp.appearance` según tu ajuste al arrancar, observa `NSMenu.didBeginTrackingNotification` y pon el `appearance` del menú a `NSApp.appearance` cada vez que se abra. Para System, déjalo en `nil` para que el menú siga a la barra de menús.

### ¿Puedo poner un slider o un campo de texto en un MenuBarExtra con estilo .menu?

Los menús están hechos para ítems como botones, toggles, texto y submenús. Si necesitas sliders, campos de texto o layouts personalizados, usa `.window`, o abre una ventana aparte desde un ítem del menú.

### ¿Qué versiones de macOS admiten MenuBarExtra?

`MenuBarExtra` y sus estilos son APIs de SwiftUI solo para macOS, marcadas con `@available(macOS 13.0, *)` en el SDK. Panda Stream Sender requiere macOS 14 o posterior.

## Siguientes pasos

El código completo de Sender está en el repo de Panda Stream, en `Apps/StudioSender`; instala la app de Mac desde la [última release](https://github.com/proSamik/panda-stream/releases/latest) (mira [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) y la app de iPad desde [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). La página del proyecto es [/projects/panda-stream](/projects/panda-stream). Si haces apps de barra de menús con Electron, lee [Cómo hacer que una app de Electron arranque solo en la barra de menús al iniciar sesión](/blogs/electron-menu-bar-only-at-login), y para distribuir una app de Mac, [la guía del tap de Homebrew cask](/blogs/homebrew-cask-tap-mac-app).

Si grabas un antes y después de un cambio de interfaz como este, [Subclip](subclip:inline-ui-demo) es un editor de vídeo con IA con app para macOS. Y si escribes guías de SwiftUI, [Rankizz](rankizz:inline-guide-tracking) puede medir si posicionan para "menubarextra hover highlight" y si las citan los buscadores con IA.
