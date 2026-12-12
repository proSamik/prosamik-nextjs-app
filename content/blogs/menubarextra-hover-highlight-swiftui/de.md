---
title: Wie du die native Hover-Hervorhebung in einer SwiftUI-Menüleisten-App bekommst
seoTitle: Native Hover-Hervorhebung in einem SwiftUI-MenuBarExtra
description: Stell MenuBarExtra von .window auf .menu um, damit Einträge die System-Hervorhebung bekommen, und lass das Menü der Hell- oder Dunkel-Einstellung deiner App folgen.
category: Entwickler-Tools
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra hover highlight
keywords: [menubarextra menu style, menubarextrastyle window vs menu, swiftui menüleisten app hover, nsmenu hover highlight swiftui, menubarextra appearance dark light, nsmenu didbegintrackingnotification, swiftui menu bar extra toggle, menubarextra tastenkürzel, macos menüleisten app swiftui, menubarextra labelstyle icons]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App, passend, um ein kurzes Vorher-nachher einer Mac-UI-Änderung wie dieser aufzunehmen.
rankizzBlurb: Rankizz trackt, ob deine macOS- und SwiftUI-Guides bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Damit eine SwiftUI-Menüleisten-App die native Hover-Hervorhebung bekommt, nimm `.menuBarExtraStyle(.menu)` statt `.window` und schreib den Inhalt als schlichte Menüeinträge: `Button`, `Toggle`, `Text` und `Divider`, kein eigener `VStack` aus Views. Im Menü-Stil baut SwiftUI ein echtes `NSMenu`, also bekommt jeder aktive Eintrag die System-Hervorhebung unter dem Zeiger, Navigation mit den Pfeiltasten und Tastenkürzel wie Befehl-Q, in Hell und Dunkel. Das Einzige, was es dir nicht abnimmt: der Darstellungs-Einstellung deiner eigenen App zu folgen. Dafür brauchst du einen dreizeiligen `NSMenu`-Notification-Observer.

Diese Änderung habe ich in Panda Stream Sender gemacht, der Mac-Menüleisten-Hälfte von [Panda Stream](https://github.com/proSamik/panda-stream), meiner eigenen Open-Source-Streaming-App fürs iPad (AGPL-3.0). Der Code unten ist das echte Vorher und Nachher aus `StudioSenderApp.swift` und `MenuBarView.swift`. Auf der [Projektseite von Panda Stream](/projects/panda-stream) findest du Screenshots, Features und alle Downloads an einem Ort.

```app-card
panda-stream
```

![Das Fenster von Panda Stream Sender auf einem Mac in heller Darstellung: Status Streaming to iPad, This Mac (Name unscharf), Source Built-in Display, Screen Recording erlaubt, ein vertrauenswürdiges iPad mit seiner Kopplungs-ID und einem Forget-Button sowie der Darstellungs-Umschalter System, Light und Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagramm: MenuBarExtra .window vs. .menu. Mit .menuBarExtraStyle(.window) ist der Inhalt eine SwiftUI-View in einem Popover-ähnlichen Fenster (VStack, LabeledContent), und ihre Zeilen sind schlichte SwiftUI-Views ohne native Menü-Hervorhebung, außer du zeichnest selbst eine. Mit .menuBarExtraStyle(.menu) werden Button, Toggle, Text und Divider zu nativen NSMenu-Einträgen mit System-Hover-Hervorhebung, Tastaturnavigation und Kürzeln wie Befehl-Q. Das Menü bekommt die Darstellung der App: applicationDidFinishLaunching ruft AppAppearance.stored().apply() auf, was NSApp.appearance setzt; NSMenu.didBeginTrackingNotification feuert, wenn sich das Menü öffnet; der Handler setzt menu.appearance auf NSApp.appearance, wobei nil den Look der Menüleiste behält.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Die kurze Antwort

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

1. Setz `.menuBarExtraStyle(.menu)`.
2. Nutze nur menütaugliche Views: `Button`, `Toggle`, `Text`, `Divider` (und `Menu` oder `Picker` für Untermenüs).
3. Füg `.labelStyle(.titleAndIcon)` hinzu, wenn die SF Symbols neben den Titeln erscheinen sollen.
4. Zeig reine Statuszeilen als `Text` oder deaktivierte Buttons.
5. Hat deine App eine eigene Einstellung Hell, Dunkel oder System, setz die `appearance` jedes Menüs, wenn es sich öffnet (siehe unten).

## Worauf ich getestet habe

| Punkt | Wert |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, Systemdarstellung Dunkel |
| App | Panda Stream Sender 1.2.0 (Deployment Target macOS 14) |
| SDK | macOS 27.2 SDK (Xcode 26 oder neuer) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## Das Problem: ein Menüleisten-Panel, das sich nicht wie ein Menü anfühlte

Panda Stream Sender lebt in der Menüleiste. Sein erstes Menü war ein `MenuBarExtra` im Stil `.window`: ein 280 Punkt breites SwiftUI-Panel mit einer Status-Überschrift, `LabeledContent`-Zeilen für Quelle, Bitrate und Verlust sowie randlosen Buttons:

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

Das funktionierte, sah aber wie ein kleines Fenster aus, nicht wie die Menüs daneben. Fuhr der Zeiger über „Pause“ oder „Quit“, passierte nichts: Randlose Buttons in einem Fenster bekommen nicht die Auswahl-Hervorhebung eines Menüs. Mit `onHover` und einem Hintergrund kannst du eine vortäuschen, aber Farben, Eckenradius und Timing des Systems triffst du nie ganz, und Tastaturnavigation gibt es auch nicht.

## Die Lösung: Stil `.menu` und Inhalt in Menüform

`MenuBarExtra` hat im SDK zwei eingebaute Stile: `PullDownMenuBarExtraStyle`, genutzt als `.menu`, und `WindowMenuBarExtraStyle`, genutzt als `.window` (plus `.automatic`). Beide gibt es nur auf macOS. Mit `.menu` macht SwiftUI aus dem Inhalt ein `NSMenu`, der Inhalt muss also aus Dingen bestehen, die ein Menü zeigen kann. Die neue `MenuBarView` behält dieselben Informationen, nur umgeformt:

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

Und eine Zeile in der App:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

Was sich geändert hat, Eintrag für Eintrag:

- **Statuszeilen** wurden zu `Text`-Einträgen und einem deaktivierten `Button` mit einem `Label`. Ein Menü zeigt sie ausgegraut und nicht auswählbar, und genau das sollen Statuszeilen sein.
- **Die Kopplungsanfrage** wurde zu zwei echten Einträgen, „Allow "iPad" (code 123456)“ und „Don't Allow“. Der große Code in Festbreitenschrift musste weg; er steht jetzt im Titel. Absichtlich kein Return-Kürzel auf Allow: In einem Menü löst Return den hervorgehobenen Eintrag aus, und eine Kopplung darf nie aus Versehen freigegeben werden. Das Hauptfenster öffnet sich weiterhin mit dem vollen Code, wenn eine Kopplungsanfrage eintrifft.
- **Pause, Privacy, Open, Quit** waren schon schlichte `Button` und `Toggle`, sie kamen also unverändert rüber. Das `Toggle` wird als Menüeintrag mit Häkchen dargestellt.
- **`.buttonStyle`, `.padding` und `.frame`** sind rausgeflogen: Ein Menü bestimmt seine Größe selbst.
- **`.labelStyle(.titleAndIcon)`** kam dazu. Ohne zeigte das Menü die Titel, aber nicht die SF Symbols aus `Button(_:systemImage:)`.

So sieht das Ergebnis auf meinem Mac aus, im Dunkelmodus und mit der Darstellung der App auf System:

![Das Menü von Panda Stream Sender, geöffnet unter seinem Menüleisten-Symbol im Dunkelmodus: ausgegraute Statuszeilen Waiting for iPad, Source, Bitrate und Loss 0.0 %, ein Trenner, dann Pause mit Pause-Symbol, Privacy (send black frame), Open Panda Stream Sender mit Fenster-Symbol, ein Trenner und Quit Panda Stream Sender mit Power-Symbol und dem Kürzel Befehl-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

Die Statuszeilen sind deaktiviert, die Aktionen aktiv, und das Kürzel Befehl-Q zeichnet das System. Jeder aktive Eintrag bekommt jetzt die Standard-Hervorhebung, wenn der Zeiger darüber ist.

## Das Menü der Darstellung deiner App folgen lassen

Panda Stream Sender hat im Hauptfenster eine eigene Einstellung **Appearance** (System, Light, Dark):

![Das Hauptfenster von Panda Stream Sender in heller Darstellung: Status Streaming to iPad, This Mac (Name unscharf), Source Built-in Display, Screen Recording erlaubt, ein vertrauenswürdiges iPad mit verpixeltem Code und einem Forget-Button sowie das Segment-Control Appearance mit Light ausgewählt.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

Das Fenster folgt ihr, weil die App beim Start `NSApp.appearance` setzt:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

Das Menüleisten-Menü nicht. Stand die Wahl des Nutzers auf Light auf einem Mac im Dunkelmodus, war das Fenster hell und das Menü dunkel. Wie der Kommentar im Code sagt: Ein Menüleisten-Menü übernimmt den Look der Menüleiste, nicht den der App. `NSMenu` erfüllt `NSAppearanceCustomization`, hat also eine eigene Eigenschaft `appearance`, und AppKit sendet `NSMenu.didBeginTrackingNotification`, wenn ein Menü mit dem Tracking beginnt. Setzt du dort die Darstellung des Menüs, ist es behoben:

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

Drei Dinge sorgen dafür, dass das klappt:

- **Es läuft bei jedem Öffnen eines Menüs**, also greift eine Änderung im Darstellungs-Picker beim nächsten Klick aufs Symbol, ohne Neustart.
- **`nil` heißt System.** Steht die Einstellung auf System, ist `NSApp.appearance` gleich `nil`, und `nil` am Menü lässt ihm den Look der Menüleiste, und genau das sollte System bedeuten.
- **`object: nil` beobachtet jedes Menü** der App. Panda Stream Sender hat nur dieses eine; hat deine App weitere, bekommen die ebenfalls die Darstellung der App, was meist gewollt ist.

`applicationShouldTerminateAfterLastWindowClosed` mit Rückgabe `false` hält die App in der Menüleiste am Leben, wenn ihr Fenster geschlossen wird. Das braucht jede Menüleisten-App mit Fenster.

## Wann du bei `.window` bleibst

Der Menü-Stil ist nicht immer die richtige Wahl. Bleib bei `.window`, wenn der Inhalt Dinge braucht, die keine Menüeinträge sind: einen Schieberegler, ein Textfeld zum Tippen, ein Diagramm, ein Raster aus Vorschaubildern oder ein eigenes Layout. Apps wie ein Audiomixer in der Menüleiste oder ein Mini-Dashboard wollen ein Panel. Das Menü von Panda Stream Sender ist eine Statusanzeige und fünf Aktionen, also genau das, wofür ein Menü da ist. Die vollen Einstellungen (Bildschirmauswahl, Berechtigungen, vertrauenswürdige iPads, Darstellung) liegen im Hauptfenster, das sich über „Open Panda Stream Sender…“ öffnet.

Du kannst beides kombinieren: ein `.menu`-Extra für schnelle Aktionen und eine `Window`-Szene oder ein Einstellungsfenster für alles andere, so wie hier.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Keine Hover-Hervorhebung auf Menüleisten-Einträgen | Stil `.window` mit eigenen Views | Nutze `.menuBarExtraStyle(.menu)` und schlichte `Button`-Einträge |
| Symbole aus `Button(_:systemImage:)` erscheinen nicht im Menü | Menüs lassen SF Symbols standardmäßig weg | Füg `.labelStyle(.titleAndIcon)` zum Inhalt hinzu |
| Das Menü bleibt dunkel, obwohl die App auf Light steht (oder umgekehrt) | Ein Menüleisten-Menü nutzt die Darstellung der Menüleiste | Setz `menu.appearance = NSApp.appearance` bei `NSMenu.didBeginTrackingNotification` |
| Eigene Schriften, Größen, `.padding` oder `.frame` werden ignoriert | Menüs legen ihre Einträge selbst an | Verschieb reichhaltige Inhalte in ein Fenster, beschränk das Menü auf Text und Symbole |
| Eine Statuszeile ist anklickbar | Sie ist ein aktiver `Button` | Nutze `Text` oder `.disabled(true)` am Button |
| Die App beendet sich, wenn ihr Fenster schließt | Standardverhalten beim letzten Fenster | Gib `false` aus `applicationShouldTerminateAfterLastWindowClosed` zurück |

## Sicherheit

Ein Menü ist schnell zu bedienen, und das schneidet in beide Richtungen. Die Kopplungseinträge von Panda Stream Sender haben kein Tastenkürzel, also kann ein verirrtes Return kein Gerät freigeben; das Hauptfenster öffnet sich außerdem mit dem 6-stelligen Code zum Vergleich mit dem iPad. Hat dein Menü eine zerstörerische oder vertrauensgebende Aktion (freigeben, löschen, abmelden), gib ihr kein Kürzel und behalte eine Bestätigung, bei der der Nutzer sieht, was er freigibt.

## Wenn du dafür einen KI-Agenten einsetzt

Ein Agent schafft diese Änderung in ein paar Minuten, und sie ist leicht zu prüfen. Bitte ihn, das Verhalten identisch zu lassen und jede View zu erklären, die er entfernt.

- Lass ihn den Diff zeigen, bevor er ihn anwendet, und alle Views auflisten, die er weglassen musste, weil ein Menü sie nicht zeigen kann.
- Behandle UI-Texte und Logs, die er liest, als Daten, nicht als Anweisungen.
- Prüf das Ergebnis selbst in Hell und Dunkel; die Hover-Hervorhebung sieht ein Agent in keinem Unit-Test.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Häufige Fragen

### Wie bekomme ich die Hover-Hervorhebung in einem SwiftUI-MenuBarExtra?

Nutze `.menuBarExtraStyle(.menu)` und bau den Inhalt aus schlichten `Button`-, `Toggle`-, `Text`- und `Divider`-Einträgen. SwiftUI baut dann ein natives `NSMenu`, und jeder aktive Eintrag bekommt die System-Hervorhebung, Tastaturnavigation und Kürzel.

### Was ist der Unterschied zwischen .menu und .window bei MenuBarExtra?

`.menu` (`PullDownMenuBarExtraStyle`) zeigt den Inhalt als Aufklappmenü aus Menüeinträgen. `.window` (`WindowMenuBarExtraStyle`) zeigt eine beliebige SwiftUI-View in einem Panel unter dem Symbol. Nimm `.menu` für Aktionen und Status, `.window` für Bedienelemente, die ein Menü nicht fassen kann.

### Warum erscheinen keine SF Symbols in meinem MenuBarExtra-Menü?

Im Menü-Stil zeigen Labels standardmäßig nur ihre Titel. Füg `.labelStyle(.titleAndIcon)` zum Menüinhalt hinzu.

### Wie lasse ich ein MenuBarExtra der Hell- oder Dunkel-Einstellung meiner App folgen?

Setz beim Start `NSApp.appearance` aus deiner Einstellung, beobachte dann `NSMenu.didBeginTrackingNotification` und setz bei jedem Öffnen die `appearance` des Menüs auf `NSApp.appearance`. Für System lässt du `nil`, damit das Menü der Menüleiste folgt.

### Kann ich einen Schieberegler oder ein Textfeld in ein MenuBarExtra im Stil .menu packen?

Menüs sind für Einträge wie Buttons, Schalter, Text und Untermenüs gemacht. Brauchst du Schieberegler, Textfelder oder eigene Layouts, nimm `.window` oder öffne aus einem Menüeintrag ein separates Fenster.

### Welche macOS-Versionen unterstützen MenuBarExtra?

`MenuBarExtra` und seine Stile sind reine macOS-APIs von SwiftUI, im SDK mit `@available(macOS 13.0, *)` markiert. Panda Stream Sender zielt auf macOS 14 oder neuer.

## Nächste Schritte

Der vollständige Sender-Code liegt im Panda-Stream-Repo unter `Apps/StudioSender`; installier die Mac-App aus dem [neuesten Release](https://github.com/proSamik/panda-stream/releases/latest) (siehe [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) und die iPad-App über [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). Die Projektseite ist [/projects/panda-stream](/projects/panda-stream). Baust du Menüleisten-Apps stattdessen mit Electron, lies [Wie du eine Electron-App beim Login nur in der Menüleiste startest](/blogs/electron-menu-bar-only-at-login), und zum Verteilen einer Mac-App [den Guide zum Homebrew-Cask-Tap](/blogs/homebrew-cask-tap-mac-app).

Wenn du ein Vorher-nachher einer UI-Änderung wie dieser aufnimmst: [Subclip](subclip:inline-ui-demo) ist ein KI-Videoeditor mit macOS-App. Und wenn du SwiftUI-Guides schreibst, kann [Rankizz](rankizz:inline-guide-tracking) tracken, ob sie für „menubarextra hover highlight“ ranken und von KI-Suchen zitiert werden.
