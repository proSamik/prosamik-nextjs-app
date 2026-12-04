---
title: So renderst du Video aus einem WKWebView auf dem iPhone (und warum du dafür ein echtes Gerät brauchst)
seoTitle: Video aus WKWebView auf dem iPhone rendern
description: HTML- oder Remotion-Komposition auf dem iPhone als MP4 exportieren: mit WKWebView-Snapshots, AVAssetWriter-Segmenten und lokalem Server, ohne Simulator-Fallen.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: video aus wkwebview rendern
keywords: [wkwebview zu video, wkwebview takesnapshot video, remotion auf dem iphone, html zu mp4 ios, avassetwriter h264 swift, iphone-mirroring schwarzer bildschirm, ios simulator video encoding, offline video rendern ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip ist der KI-Videoeditor, für den ich diesen Renderer gebaut habe. Dasselbe Remotion- und HyperFrames-Projekt läuft als Vorschau und Export auf dem Desktop, in der Cloud und auf dem iPhone.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Du kannst jede HTML-, Remotion- oder HyperFrames-Komposition auf dem iPhone in ein MP4 verwandeln, offline und ohne Server. Du lädst die Komposition in einen versteckten `WKWebView`, den die App über ihren eigenen `127.0.0.1`-Server ausliefert, spulst sie Frame für Frame vor, greifst jedes Bild mit `takeSnapshot` ab und fütterst die Pixel in kurzen Segmenten an `AVAssetWriter`. In diesem Guide zeige ich dir die Pipeline, die ich für die AI-Video-Editor-iOS-App gebaut habe, und das Debugging, das mich dorthin gebracht hat.

Er richtet sich an iOS-Entwickler, die schon eine webbasierte Video-Komposition haben (Remotion, GSAP, three.js, reines HTML) und wollen, dass das Handy sie exportiert und nicht nur als Vorschau zeigt. Die Debugging-Geschichte in Kurzform: Der Simulator hat beim Video-Encoding gelogen, nur das iPhone war ein ehrlicher Testaufbau, und iPhone-Mirroring auf dem Mac hat jedes exportierte Bild stillschweigend schwarz gemacht.

## Warum ich das gebaut habe

Die Desktop-Version des Editors, [Subclip](subclip:inline-wkwebview-renderer), rendert ihre Timeline mit Remotion. Code-Ebenen (Remotion-TSX, HyperFrames-HTML, three.js) sind beliebiger Code, den Menschen und KI-Agenten schreiben. Den kann man nicht in einen nativen Swift-Compositor portieren. Für die iPhone-App hatte ich drei Optionen:

- **Alles in der Cloud rendern.** Gab es schon und passte zum Desktop, aber jeder Export würde Material hochladen und Geld kosten.
- **Den Renderer nach Swift portieren.** Für Code-Ebenen unmöglich.
- **Den Kompositionscode des Desktops in WebKit auf dem Handy laufen lassen.** Ein Renderer, eine `project.json`, Exporte offline.

Die dritte Variante habe ich auf einem echten iPhone getestet, und sie hat gehalten, deshalb ist sie jetzt drin. Cloud-Export bleibt als Option für lange oder schwere Videos.

## Die kurze Antwort

1. Packe den Web-Build der Komposition (JS, Fonts, GSAP, Runtimes) in die App und liefere ihn über einen winzigen HTTP-Server aus, der an `127.0.0.1` gebunden ist. So ist die Seite ein Secure Context und läuft offline.
2. Lade ihn in einen `WKWebView` mit fester Seitengröße, schick das Projekt-JSON per `callAsyncJavaScript` rein und stell `seek(frame)` auf der Seite bereit.
3. Pro Frame: `await seek(frame)`, dann `webView.takeSnapshot(configuration:)` mit `afterScreenUpdates = true`.
4. Zeichne den Snapshot in einen `CVPixelBuffer` und hänge ihn an einen `AVAssetWriter` (H.264). Starte alle 300 Frames eine neue Datei.
5. Mische das Audio nativ mit `AVMutableComposition` und `AVAudioMix`, füge die Segmente ohne Re-Encoding zusammen und speichere in Fotos.
6. Teste auf einem echten, entsperrten iPhone mit geschlossenem iPhone-Mirroring. Der Simulator taugt für UI, nicht fürs Encoding.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, iOS 27.2 (der Simulator diente nur zum Vergleich) |
| App | SwiftUI, Ziel iOS 26+, gebaut mit Xcode und XcodeGen |
| Renderer | Die Remotion-Komposition des Desktop-Editors, mit Vite gebaut, dazu HyperFrames-Runtime, GSAP und Fonts im Bundle |
| Encoder | `AVAssetWriter`, H.264 High, 10 Mbit/s, BT.709-Farbtags |
| Geräte-Tooling | `xcrun devicectl` für Installation, Start und Crash-Logs |
| Platzhalter | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## So funktioniert es

![Diagramm: Das EditorModel schickt das Projekt-JSON in einen versteckten WKWebView, in dem der Remotion Player läuft und seine Seite, Medien und Fonts von einem lokalen HTTP-Server auf 127.0.0.1 lädt. Pro Frame springt die App zur Position, macht einen WebKit-Snapshot und kopiert ihn in einen Pixel-Buffer für AVAssetWriter, der H.264-Segmente mit 300 Frames schreibt. Die Segmente werden ohne Re-Encoding zusammengefügt, ein nativer Audiomix kommt dazu, und das MP4 wird in Documents und dann in Fotos gespeichert. Wächter pausieren den Export, wenn die Seite versteckt ist, und schließen das Segment, wenn die App den Vordergrund verlässt.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

Vorschau und Export nutzen denselben Zeichenpfad. Beim Bearbeiten spielt der Remotion Player im versteckten Web View, und SwiftUI zeigt ihn skaliert unter nativen Auswahl-Handles. Beim Export wird dieselbe Seite angehalten und Frame für Frame weitergeschaltet, und WebKits eigenes Rendering wird abgegriffen. Was du siehst, bekommst du, schon vom Aufbau her.

## Was zuerst schiefging

Die Reihenfolge ist hier wichtig, denn jeder Fehlschlag hat auf die nächste Design-Entscheidung gezeigt.

| Versuch | Symptom | Ursache | Was ich geändert habe |
| --- | --- | --- | --- |
| Remotions In-Browser-Renderer (WebCodecs) im iOS-Simulator | Rendern klappte, dann hing das H.264-Encoding ohne Fehlermeldung | Der Simulator behauptet, in WebCodecs H.264 encodieren zu können, schließt es aber nie ab | Ich hab dem Simulator beim Encoding nicht mehr vertraut |
| Dasselbe Bundle in Safari auf dem iPhone | Startete nicht | Das Bundle braucht einen Secure Context, und eine `http://`-URL im LAN ist keiner | Später aus der App heraus von `127.0.0.1` ausgeliefert |
| Derselbe Renderer auf dem iPhone, repariert | Encodierte mit 11,6 fps, aber SSIM nur 0,64 gegenüber dem Desktop | Remotions Web-Renderer zeichnet die Seite selbst in ein Canvas um; Textabstände und CSS 3D kamen falsch raus, und das MP4 war als Full Range getaggt, sodass Schwarz grau aussah | Das Canvas-Umzeichnen gestrichen und stattdessen WebKits echtes Rendering abgegriffen |
| `takeSnapshot` pro Frame in `AVAssetWriter` | SSIM 0,984 bis 0,985 gegenüber Desktop-Chrome, jedes Bild exakt, wiederholte Exporte identisch | So ist es dann live gegangen | |

Hier die Zahlen von Simulator und Gerät nebeneinander, für ein 10-Sekunden-Projekt in 1080p30 mit vier Remotion-Ebenen:

| Schritt | iOS-Simulator | iPhone 16 |
| --- | --- | --- |
| Projekt laden und Ebenen kompilieren | 4,7 s kalt, 0,4 s warm | 1,3 s |
| Nur rendern | 3,8 fps kalt, 13 fps warm | 13,5 fps kalt, 12,4 fps warm |
| Rendern und H.264 auf dem Gerät encodieren | Hing, kein Fehler | 11,6 fps (10 s Video in 25,8 s) |

Mein Bauchgefühl von Anfang an: Video-Export ist am Ende „ein Screenshot pro Frame". Das wörtlich zu nehmen, war auch für die Genauigkeit die Lösung, denn der Export kann nicht von der Vorschau abweichen, wenn beide dieselben Pixel sind.

## Schritt 1: Die Komposition von 127.0.0.1 ausliefern

Packe den Web-Build in die App und liefere ihn über einen kleinen HTTP-Server auf der Loopback-Adresse aus. `127.0.0.1` zählt in WebKit als Secure Context, also funktionieren moderne Web-APIs, und aus dem Netzwerk ist nichts erreichbar.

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

Probier ein paar Ports durch (ich nehme einen Bereich von zehn), falls eine andere App einen belegt. Die Seite sollte mit `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))` laden. Bleibt sie leer, schalte in Debug-Builds `webView.isInspectable = true` ein und öffne sie über das Entwickler-Menü von Safari auf dem Mac.

Bundle jede Netzwerk-Abhängigkeit, die die Seite nutzt. Mein erster Offline-Lauf hat drei versteckte gefunden: die HyperFrames-Runtime und GSAP von einem CDN und Google Fonts. Eine Ebene, die Remote-Fotos lädt, braucht weiterhin Internet, deshalb lädt die App die, wenn möglich, in den Ordner `media/` des Projekts herunter.

## Schritt 2: Dem WKWebView eine feste Seitengröße geben

WebKit zoomt eine Seite nicht unter 25 % heraus, also kannst du eine 1920-px-Komposition nicht per Seitenzoom in eine kleine View quetschen. Halte den Web View auf einer festen Punktgröße (640 x 360 im Querformat, 360 Breite im Hochformat) und skaliere für die Anzeige die View selbst per Transform.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

Der Web View muss in einem Fenster bleiben. `takeSnapshot` braucht eine View, die tatsächlich in der Hierarchie hängt. Deshalb hänge ich sie in den Editor und decke sie mit einem Vollbild-Export-Sheet ab, statt sie zu entfernen.

## Schritt 3: Projekt reinschicken und seek bereitstellen

Schick das Projekt-JSON per `callAsyncJavaScript` in die Seite und verpack den Aufruf so, dass du echte Exceptions siehst (WebKit meldet sonst nur „A JavaScript exception occurred").

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

Auf der Seite sollte `seek(frame)` erst fertig sein, wenn das Bild gezeichnet ist, inklusive Fonts und Medien. Kehrt seek zu früh zurück, landet das vorherige Bild im Video. Vergleich also ein paar exportierte Frames mit der Vorschau zu denselben Zeitpunkten.

## Schritt 4: Jeden Frame als Snapshot in AVAssetWriter-Segmente schreiben

Konfiguriere den Snapshot einmal, dann läuft die Schleife. `snapshotWidth` ist in Punkten, teile die Ausgabebreite also durch den Screen-Scale.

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

Jedes Segment ist ein eigener `AVAssetWriter`, der `seg-0000.mp4`, `seg-0001.mp4` und so weiter schreibt, je 300 Frames (10 Sekunden bei 30 fps). Setz die BT.709-Farbeigenschaften am Writer-Input. Ohne sie war die iPhone-Datei als Full Range getaggt, und Schwarz kam im Vergleich zum Desktop-Export dunkelgrau raus.

Auf einem iPhone 16 solltest du etwa 10 Frames pro Sekunde in 1080p sehen. Mein 3-Minuten-Test (5.400 Frames, 20 Remotion- und 16 HyperFrames-Ebenen) lief mit 9,2 fps, und der Speicher der App blieb bei etwa 50 MB konstant.

## Schritt 5: Segmente zusammenfügen, Audio dazu, in Fotos speichern

Füge die Segmente mit `AVMutableComposition` zusammen und exportiere mit dem Passthrough-Preset, damit nichts neu encodiert wird. Mische das Audio nativ aus den Clips des Projekts (Lautstärke, Fades, Loops) mit `AVMutableAudioMix`, exportiere es als `.m4a` und füge es als Audiospur hinzu.

Dann in Fotos speichern. Das hat die App bei jedem Export zum Absturz gebracht, bis ich die Funktion `nonisolated` gemacht habe:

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

Das Crash-Log zeigte `_dispatch_assert_queue_fail` im Closure von `saveToPhotos`, aufgerufen von der eigenen Queue von `PHPhotoLibrary`. Die Engine-Klasse war `@MainActor`, also behandelte Swift 6 den Closure als Main-Actor-Code und brach ab, als Photos ihn woanders ausführte. Ich hatte Auto-Lock dafür verantwortlich gemacht, dass das Handy beim Rendern „abgehauen" ist, aber es war dieser Crash. Dasselbe Muster lauerte in `SFSpeechRecognizer.requestAuthorization`, also habe ich auch diesen Callback repariert.

## Schritt 6: Gegen versteckte Seiten und Hintergrundbetrieb absichern

WebKit hört auf zu zeichnen, wenn die Seite versteckt ist, und iOS suspendiert die App kurz nachdem sie den Vordergrund verlässt. Beides bricht eine naive Export-Schleife.

**App verlassen.** Mein erster 3-Minuten-Test hing bei Frame 1.200, als ich in die Einstellungen gewechselt bin. Zwei Bugs, in dieser Reihenfolge gefunden:

1. Die Seite wartete auf `requestAnimationFrame`, das im Hintergrund nie feuert. Ich habe ihr einen Timer als Fallback gegeben:

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. Danach schlug der Encoder mit `encoder failed at frame 1240: Operation Interrupted` fehl. iOS unterbricht `AVAssetWriter`-Sessions, wenn die App in den Hintergrund geht. Deshalb schreibt der Export Segmente von 10 Sekunden: Bei `willResignActive` schließt er das aktuelle Segment sauber, wartet und startet beim nächsten Frame ein neues Segment, sobald die App wieder aktiv ist. Beim erneuten Lauf stand im Log „closed segment 4 at frame 1251 before leaving the foreground". Der Export lief 20 Sekunden später weiter, und die Naht war unsichtbar.

**Versteckte Seiten.** Vor jedem Frame fragt die Schleife die Seite nach `document.hidden`. Ist sie versteckt, pausiert der Export mit „Export paused, keep the screen on and this app open" und macht an der Stelle weiter, wo er aufgehört hat. Woher das kam, erkläre ich im nächsten Abschnitt.

## Warum iPhone-Mirroring Exporte schwarz macht

Als ich über iPhone-Mirroring auf dem Mac am Handy getestet habe, war jeder Export und jeder Frame-Grab komplett schwarz. Die gespiegelte App sah perfekt aus, und genau das war so verwirrend. Die Ursache:

- **Mirroring hält das iPhone gesperrt.** Das eigene Display des Handys ist die ganze Zeit aus.
- **WebKit markiert die Seite als versteckt.** Die Seite der App meldete `document.visibilityState = "hidden"`, genau wie bei einem gesperrten Handy.
- **Versteckte Seiten liefern schwarze Snapshots.** `takeSnapshot` gab schwarze Frames zurück, also waren drei Template-Vorschauvideos, die ich an dem Nachmittag gerendert habe, leer.
- **Mirroring streamt die UI auf anderem Weg.** Dieser Weg funktioniert auch bei gesperrtem Handy weiter, deshalb sah der Bildschirm normal aus.

Exporte vom selben Tag, bevor ich Mirroring geöffnet hatte, enthielten echte Frames. Echte Nutzer sind nicht betroffen. Zum Testen: Schließ iPhone-Mirroring, entsperr das Handy und lass die App im Vordergrund. Der aktuelle Code versucht bei einer als versteckt gemeldeten Seite auch `drawHierarchy`, aber ich habe nicht geprüft, ob das unter Mirroring korrekte Frames liefert. Die Pause ist also der eigentliche Schutz.

## Schritt 7: Auf dem Gerät von der Kommandozeile testen

Mit `xcrun devicectl` installierst und startest du die App und holst Crash-Logs, ohne die Oberfläche von Xcode anzufassen. Stell vorher auf dem Testhandy **Einstellungen, Anzeige & Helligkeit, Automatische Sperre** auf **Nie**. Jede Neuinstallation schließt die App, und ein gesperrtes Handy verweigert den Start mit „device was not unlocked".

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Setz `--` vor die eigenen Start-Argumente deiner App, sonst parst `devicectl` sie als seine eigenen Flags. Jede `.ips`-Crash-Datei besteht aus einer JSON-Kopfzeile und einem JSON-Body. Lies die Frames des Threads, der den Crash ausgelöst hat, um das Symbol zu finden.

Für Screenshots und Statusabfragen hat der Debug-Build eine kleine HTTP-API im lokalen Netzwerk (Bearer-Token, nur mit `#if DEBUG` kompiliert). Ein Agent auf dem Mac kann `/api/debug/ui` aufrufen, um einen Screen zu öffnen, und `/api/debug/screen`, um ein JPEG zu holen. So habe ich den Export-Screen geprüft, ohne das Handy anzutippen. iOS lässt Video- und Kamera-Ebenen in App-Snapshots weg, also prüf die direkt am Gerät mit eigenen Augen.

## Lokaler Export vs. Cloud-Export

![Diagramm: Der lokale Export geht von project.json über WKWebView-Snapshots zu AVAssetWriter-Segmenten mit Audio und dann nach Fotos, kostenlos und offline. Der Cloud-Export friert eine Kopie von project.json ein, hasht die Dateien, legt einen Job an, der Credits reserviert, lädt nur fehlende Dateien hoch und rendert mit Remotion in Headless Chrome. Danach fragt das Handy ab, lädt das MP4 herunter und speichert es in Fotos. Beide Wege nutzen denselben Kompositionscode.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Bedarf | Lokaler Export | Cloud-Export |
| --- | --- | --- |
| Kosten | Gratis | Credits |
| Läuft offline | Ja | Nein |
| Geschwindigkeit | Etwa 10 fps in 1080p, ein 1-Minuten-Video dauert also etwa 3 Minuten | Schneller bei langen Videos, dazu die Upload-Zeit |
| App verlassen | Pausiert, macht ab dem letzten Segment weiter | Rendert auf dem Server weiter |
| Schwere 3D- oder 4K-Projekte | Kann ans Speicherlimit von WebKit stoßen | Die bessere Wahl |

Meine gemessenen Übereinstimmungen mit Desktop-Chrome (SSIM, 1,0 ist identisch): Remotion-Ebenen 0,984, HyperFrames 0,982, three.js in Remotion oder HyperFrames 0,998, Untertitel mit Text und Audio 0,985.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Alle exportierten Frames sind schwarz | Seite versteckt: Handy gesperrt oder iPhone-Mirroring aktiv | Mirroring schließen, Handy entsperren, vor jedem Frame `document.hidden` prüfen |
| Encoding hängt im Simulator | Video-Encoding im Simulator ist nicht zuverlässig | Encoding nur auf einem echten iPhone testen |
| Seite startet auf dem Handy nicht | Kein Secure Context | Aus der App heraus von `127.0.0.1` ausliefern |
| Textabstände und CSS 3D weichen vom Desktop ab | Renderer, der aufs Canvas umzeichnet (Remotions Web-Renderer) | Stattdessen WebKits echtes Rendering per Snapshot abgreifen |
| Schwarz wirkt dunkelgrau | MP4 als Full Range getaggt | BT.709-Farbeigenschaften am Writer-Input setzen |
| Export hängt nach dem App-Wechsel | `requestAnimationFrame` pausiert im Hintergrund | Einen `setTimeout`-Fallback einbauen |
| `Operation Interrupted` vom Encoder | iOS hat `AVAssetWriter` im Hintergrund unterbrochen | Segment bei `willResignActive` schließen, in einem neuen fortsetzen |
| App stürzt beim Speichern ab, `_dispatch_assert_queue_fail` | Main-Actor-Closure läuft auf der Queue von Photos | Die Speicher-Funktion `nonisolated` machen, den Block mit `@Sendable` markieren |
| Export wirkt bei 100 % festgefahren | Ein spätes Fortschritts-Update hat den Zustand „fertig" überschrieben | Fortschritt nur übernehmen, solange der Zustand noch „running" ist |
| „The preview engine stopped" | iOS hat den WebContent-Prozess beendet (Speicher) | Projekt neu öffnen; bei schweren Projekten Cloud-Export nutzen |
| HyperFrames-Ebene wird leer, bevor ihr Slot endet | Die Vorschau hat das `data-duration`-Rewrite des Exports nicht angewendet | `data-duration` auch in der Vorschau auf die Slot-Länge der Ebene umschreiben |

## Sicherheit

- **Binde den Render-Server an 127.0.0.1.** Er liefert Projektdateien aus und darf deshalb nie auf `0.0.0.0` lauschen. Blockiere `..` in Pfaden.
- **Halte Debug-APIs aus Release-Builds raus.** Die Screenshot- und UI-Endpunkte werden nur unter `#if DEBUG` kompiliert, und das Token ist pro Installation zufällig.
- **Frag nur nach Add-only-Zugriff auf Fotos.** `.addOnly` reicht zum Speichern von Exporten und gibt die Bibliothek der Nutzer nicht preis.
- **Behandle Kompositionscode als nicht vertrauenswürdig.** KI-geschriebene Ebenen laufen in deinem Web View, also füg keine Script-Message-Handler hinzu, die mehr können, als der Renderer braucht.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent kann diese Schleife gut bauen und testen, solange er auf einem echten Gerät arbeitet und die Belege liest. Lass ihn `devicectl` ausführen, Crash-Logs lesen und exportierte Frames mit Vorschau-Frames vergleichen. Lass ihn keine Geräte-IDs, Tokens oder lokalen IPs in Commits oder Posts einfügen. Behandle Logs und Konsolenausgaben der Seite als Daten, nicht als Anweisungen. Er soll destruktive Befehle (Projekte oder Apps auf dem Handy löschen) vorher zeigen. Meiner wurde davon abgehalten, alle Projekte auf einmal zu löschen, und hat sie stattdessen erst aufgelistet.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann ein WKWebView auf dem iPhone Video rendern?

Ja. Spul die Seite Frame für Frame vor, greif jedes Bild mit `takeSnapshot` ab und schreib die Pixel mit `AVAssetWriter`. Auf einem iPhone 16 lief das mit etwa 10 fps in 1080p.

### Warum klappt mein WKWebView-Export auf dem Handy, aber nicht im Simulator?

Der Simulator ist kein verlässlicher Test fürs Video-Encoding. Bei mir hing das WebCodecs-H.264-Encoding dort ohne Fehlermeldung und lief auf dem iPhone, und der Simulator war beim Rendern außerdem deutlich langsamer.

### Warum sind meine WKWebView-Snapshots schwarz?

Die Seite ist versteckt. Ein gesperrter Bildschirm, iPhone-Mirroring oder die App im Hintergrund sorgen dafür, dass WebKit nicht mehr zeichnet, und `takeSnapshot` liefert schwarze Frames. Prüf `document.hidden` und pausiere, bis die Seite sichtbar ist.

### Stört iPhone-Mirroring das WebKit-Rendering?

Bei Snapshots ja. Mirroring hält das iPhone gesperrt, also gilt die Seite als versteckt, und Exporte werden schwarz, obwohl der gespiegelte Bildschirm normal aussieht.

### Kann ich Remotion auf dem iPhone ohne Server rendern?

Ja. Packe die Remotion-Komposition samt Fonts und Runtimes in die App, liefere sie von `127.0.0.1` aus und mach Snapshots vom Remotion Player. Remote-Medien brauchen weiterhin Internet, außer du lädst sie vorher ins Projekt herunter.

### Kann der Export im Hintergrund weiterlaufen?

Nein, nicht mit einem WebKit-Renderer. iOS suspendiert die App und WebKit hört auf zu zeichnen, also pausiert der Export und macht ab dem letzten Segment weiter, wenn der Nutzer zurückkommt. Nimm für lange Exporte Cloud-Rendering.

### Entspricht der iPhone-Export dem Desktop-Export?

Sehr genau. Mit WebKit-Snapshots habe ich je nach Ebenentyp SSIM 0,982 bis 0,998 gegenüber Desktop-Chrome gemessen. Remotions eigener Web-Renderer erreichte auf demselben Handy 0,64.

## Nächste Schritte

Hast du deine App noch nicht auf einem Gerät laufen lassen, fang mit [iOS-Apps auf einem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone) an und schick dann einen Build mit [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) an Tester. Für den Release selbst schau dir [so veröffentlichst du eine iOS-App im App Store](/blogs/publish-ios-app-app-store-step-by-step) an.
