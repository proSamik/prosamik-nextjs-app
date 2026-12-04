---
title: So baust du eine Video-Editor-App fürs iPhone: Die Architektur von AI Video Editor by Subclip
seoTitle: Video-Editor-App fürs iPhone bauen (SwiftUI)
description: SwiftUI-Videoeditor fürs iPhone: ein gemeinsames project.json, Undo per JSON Patch, Remotion-Renderer im WKWebView, Untertitel, Export, Sync und KI-Agent.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: video editor app iphone entwickeln
keywords: [video editor app ios entwickeln, swiftui video editor, ios video editor architektur, json patch undo redo swift, remotion auf iphone, wkwebview video renderer, ios untertitel vision, ki video editor app, xcodegen swiftui, video editor mcp server]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip ist der KI-Videoeditor, zu dem diese iPhone-App gehört. Ein Projekt vom Handy öffnet sich mit denselben Ebenen, Untertiteln und Motion Graphics auf dem Desktop, im Web und in der Cloud.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, per Web-App, REST-API und MCP.
---

Du kannst einen richtigen Videoeditor fürs iPhone bauen, ohne einen Video-Compositor in Swift zu schreiben. Der Trick: Es gibt ein Projektdokument, das alle Plattformen teilen. Jede Änderung ist ein kleiner, umkehrbarer JSON Patch. Und das Handy zeichnet die Frames mit demselben Renderer wie der Desktop. In diesem Post geht es um die Architektur von AI Video Editor by Subclip, der iOS-App, die ich Ende November 2026 gebaut habe, mit den Entscheidungen, die sich bewährt haben, und den Bugs, aus denen ich etwas gelernt habe.

Er richtet sich an iOS-Entwickler, die einen Editor ausliefern wollen (Video, Design, Slides, alles mit Timeline), der auch auf Desktop und Web laufen muss und den KI-Agenten sicher bearbeiten können. Das hier ist der Hub: Die tieferen Themen (Rendering, MCP-Server, Bring-your-own-key-Agent, Anmeldung) haben eigene Posts, die ich dort verlinke, wo sie vorkommen.

![Vier Screens von AI Video Editor by Subclip auf dem iPhone: Home mit Schnellaktionen, Prompt-Feld und letzten Projekten; das Projektraster; der Tab Templates mit 281 Motion-Graphics-Templates von subclip.app; und die Einstellungen mit den Zeilen Darstellung, KI-Anbieter und MCP Server. Persönliche Video-Thumbnails sind unscharf.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Warum ich es so gebaut habe

[Subclip](subclip:inline-ios-architecture) hatte schon einen Desktop-Editor (Electron), eine Web-App und einen Cloud-Renderer. Alle drei lesen dieselbe `project.json` und rendern sie mit einer Remotion-Composition. Die iPhone-App sollte sich in diese Welt einfügen und keine neue anfangen.

- **Projekte müssen zwischen Geräten wandern.** Ein Projekt, das auf dem Handy startet, soll sich auf dem Desktop mit denselben Ebenen, Untertiteln und Grafiken öffnen.
- **Code-Ebenen lassen sich nicht portieren.** Remotion-TSX, HyperFrames-HTML und three.js-Ebenen sind Code, den Menschen und KI-Agenten schreiben. Ein nativer Swift-Compositor kann beliebigen Code nicht zeichnen.
- **KI-Agenten bearbeiten das Projekt, nicht Pixel.** Agenten (in der App oder Claude und Codex auf einem Rechner) brauchen ein Dokument, das sie lesen und patchen können, mit einem Undo, das immer funktioniert.
- **Das Handy soll offline arbeiten.** Vorschau und Export auf dem Handy, ohne Upload, kostenlos. Die Cloud ist eine Option für lange Videos.

Meine erste Frage war, ob sich die Composition "in Swift umwandeln lässt, damit das Backend gleich bleibt". Nach dem Testen lautet die Antwort: Die Composition bleibt exakt, wie sie ist, und Swift wird ein Client des bestehenden JSON statt ein zweites Schema.

## Die kurze Antwort

1. Mach die gemeinsame Projektdatei (`project.json`) zur einzigen Quelle der Wahrheit. Parse sie in Swift in einen JSON-Typ, der die Reihenfolge der Keys behält. Mappe sie nicht auf Swift-Structs, die du synchron halten müsstest.
2. Drück jede Änderung, ob per Finger, In-App-KI oder MCP, als RFC-6902-JSON-Patch-Operationen aus. Speichere beim Anwenden das exakte Inverse, dann heißt Undo einfach "das Inverse anwenden".
3. Bündle den Web-Renderer des Desktops in die App und lass ihn in einem versteckten `WKWebView` laufen, ausgeliefert von `127.0.0.1`. SwiftUI zeichnet Canvas-Overlay, Timeline und Sheets nativ obendrauf.
4. Exportiere, indem du die Seite Frame für Frame anspringst, einen Snapshot machst und H.264 mit `AVAssetWriter` schreibst. Biete Cloud-Rendering für schwere Projekte an.
5. Pack alles, was ein Konto braucht (Credits, Templates, Schlüsselwörter für Untertitel, Sync, Subclip AI), hinter eine einzige Web-API. Transkription sowie Gesichts- und Texterkennung bleiben auf dem Gerät.
6. Stell dieselben Bearbeitungs-Tools der In-App-KI und einem MCP-Server zur Verfügung, damit jeder Agent über einen einzigen Codepfad bearbeitet.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, iOS 27.2 (Simulator nur für UI-Checks) |
| App | SwiftUI, Swift 6, Deployment Target iOS 18, rund 14.000 Zeilen in `Sources/` |
| Projekt-Generierung | XcodeGen (`project.yml`), keine Änderungen an einer eingecheckten `.xcodeproj` |
| Pakete | Ein lokales Paket `SubclipComposition`, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Renderer | Die Remotion-Composition des Desktop-Editors, mit Vite gebaut nach `SubclipComposition/wk/build/web` |
| Server | subclip.app (Next.js mit Better Auth), Cloudflare R2 für Uploads |
| Platzhalter | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## Die Architektur auf einen Blick

![Diagramm: Auf dem iPhone schickt die SwiftUI-Oberfläche Änderungen an das EditorModel, das project.json und RFC-6902-Patches mit exaktem Undo und Redo hält. Das EditorModel reicht jedes neue Dokument an die WebEngine weiter, einen versteckten WKWebView mit dem Remotion Player, der den gebündelten Desktop-Renderer, Medien und Schriften von einem lokalen HTTP-Server auf 127.0.0.1 lädt. Der lokale Export macht Snapshots derselben Pixel in H.264-Segmente. Konto-Dienste sprechen mit der subclip.app-API und Cloudflare R2, die KI spricht nur mit dem eigenen Schlüssel des Nutzers mit OpenRouter, und die Agent-API mit MCP auf Port 48081 spricht mit KI-Apps auf einem Rechner im selben WLAN. Dieselbe project.json öffnet sich im Desktop-Editor, in der Web-App und im Cloud-Renderer.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

Der Code ist nach Aufgaben aufgeteilt, und jeder Ordner hat genau einen Verantwortlichen:

| Ordner | Was dort liegt |
| --- | --- |
| `UI/` | Home, Editor, Canvas-Overlay, Timeline, Tool-Leiste, Sheets, Export-Screen, Recorder |
| `Store/` | `EditorModel` (Dokument plus Undo), `ProjectStore`, Cloud-Render, Pässe, Templates, Sync |
| `Engine/` | `WebEngine` (versteckter `WKWebView` plus Remotion Player) und der lokale `HTTPServer` |
| `AI/` | Agent-Loop und Tools, Untertitel, Erkennung eingebrannter Texte, Transkripte, Edit-Review, Projektnotizen |
| `Agent/` | Eine REST-API und ein MCP-Endpoint im lokalen Netz, Port 48081, Bearer-Token |
| `Auth/` | Anmeldung mit Better Auth gegen subclip.app |

### Das Xcode-Projekt generieren

Ich lasse das Xcode-Projekt aus `project.yml` generieren, damit Agenten und Menschen eine kurze YAML-Datei bearbeiten statt einer `.pbxproj`. Der Renderer-Build und die Payload (Schriften, GSAP, Untertitel-Presets) kommen als Ordner-Ressourcen hinein.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Führ nach jeder Änderung an der YAML `xcodegen generate` aus. Das Projekt sollte sich in ein bis zwei Sekunden neu generieren. Zeigt Xcode im Editor `No such module 'BetterAuth'`, obwohl der Build durchläuft, liegt es am Code-Index und nicht am Build. Das verschwindet, sobald die Pakete aufgelöst sind.

## Schritt 1: Ein Projektdokument für alle Plattformen

Lies `project.json` in einen JSON-Typ ein, der die Key-Reihenfolge und unbekannte Felder behält. Der Desktop hat kein erzwungenes Schema und ergänzt mit der Zeit Felder. Ein Swift-Struct würde alles, was es nicht kennt, stillschweigend verwerfen, und beim nächsten Öffnen auf dem Desktop wären Daten weg.

Das Dokument hat einen Umschlag (id, name, revision, Zeitstempel) und einen `editorState` mit einer Spur pro Ebenenart: `mediaData`, `customTextData`, `subtitleData` (Untertitel), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. Mediendateien liegen daneben und werden über `projectRelativePath` referenziert, große Werte wandern in Sidecar-Dateien unter `data/<sha256>.json`.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Projekte liegen in der App-Sandbox (`Documents/Projects/<id>/`). Wer ein synchronisiertes oder geteiltes Projekt importiert, lädt eine Kopie herunter. Von den anderen Geräten des Nutzers wird nichts verschoben.

## Schritt 2: Jede Änderung ist ein JSON Patch mit Inverse

Das ist die Entscheidung, die ich als Erstes wiederholen würde. Jede Änderung, ob Drag auf dem Canvas, ein Tool-Call der In-App-KI oder ein MCP-Call von Claude Code, wird zu einer Liste von RFC-6902-Operationen. `EditorModel.apply` liest vor dem Anwenden die alten Werte, baut das exakte Inverse und legt beides auf den Undo-Stack.

![Diagramm: Eine Fingergeste, ein Tool-Call der In-App-KI und ein MCP-Agent erzeugen alle einen JSON Patch, etwa replace /editorState/customTextData/items/0/style/fontSize mit 72. EditorModel.apply liest die alten Werte und baut das exakte Inverse, wendet die Operationen an, erhöht die Revision und stempelt die Quelle, legt Vorwärts-Operationen, Inverse und Zusammenfassung auf den Undo-Stack, leert Redo und veröffentlicht dann die Änderung. Die Änderung verteilt sich auf ein Speichern 400 ms später, ein neues Dokument für die WebEngine und ein Event, auf das Agenten warten können. Undo wendet das Inverse an, Redo wendet die Vorwärts-Operationen erneut an; Live-Gesten fassen viele kleine Patches zu einem Undo-Schritt zusammen.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

`apply` stempelt danach das Dokument (`revision + 1`, `updatedAt`, `lastEditSource` als `manual` oder `agent`), leert Redo, trägt einen Eintrag in den Aktivitäts-Feed ein und plant ein Speichern 400 ms nach der letzten Änderung. Undo holt einen Schritt vom Stack und wendet sein Inverse an, Redo wendet die Vorwärts-Liste erneut an.

Zwei Details haben das auf dem Handy erst praxistauglich gemacht:

- **Live-Gesten werden zusammengefasst.** Ein Drag oder Pinch schickt Dutzende kleiner Patches, damit das Bild deinem Finger folgt. `beginCoalescing()` markiert den Undo-Stack beim Aufsetzen des Fingers, und `endCoalescing(summary:)` führt alles seitdem zu einem Schritt zusammen. Ein Drag, ein Undo.
- **Agenten bekommen Undo geschenkt.** Eine KI-Änderung ist ein normaler Schritt mit der Quelle `agent`. Die Ergebniskarte nach einem KI-Lauf kann also auflisten, was sich geändert hat, und es rückgängig machen, und der Nutzer macht die Änderung eines Agenten mit demselben Button rückgängig wie seine eigene.

Auch die Validierung passiert an dieser Stelle. Ein Patch, der auf einen nicht vorhandenen Pfad zeigt, wirft einen Fehler, bevor sich irgendwas ändert. Genau diesen Fehler sieht ein Agent und kann ihn beheben.

## Schritt 3: Mit der Desktop-Composition in WebKit rendern

Das Handy zeichnet jeden Frame mit der Remotion-Composition des Desktops, mit Vite gebaut und in die App gebündelt. Sie läuft in einem versteckten `WKWebView`, den ein winziger HTTP-Server auf `127.0.0.1` ausliefert. Dadurch ist die Seite ein Secure Context und bleibt offline. Der SwiftUI-Canvas zeigt die Seite skaliert, Auswahlrahmen und Gesten zeichnet er nativ darüber.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Nimm hier einen Throttle, keinen Debounce. Ein Debounce wartet, bis der Finger stillsteht, und ein Drag auf dem Canvas würde sich während der Bewegung nicht neu zeichnen.

Deshalb funktioniert ein neuer Desktop-Ebenentyp auf dem Handy, sobald das Renderer-Bundle neu gebaut ist. Und deshalb macht das Bundle rund 51 MB der App aus. Die ganze Pipeline (Grenzen der Seitengröße, Seek, der auf Schriften wartet, die Snapshot-Schleife) steht in [So renderst du Video aus einem WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Gemessen auf dem iPhone 16 gegen Desktop-Chrome, per SSIM auf exportierten Frames:

| Inhalt | Übereinstimmung |
| --- | --- |
| Remotion-Ebenen, Remote-Medien lokal gespeichert | 0.984 |
| HyperFrames-Ebenen | 0.982 |
| three.js in Remotion oder HyperFrames | 0.998 |
| Untertitel, Text und Audio | 0.985 |
| Ein 3-Minuten-Export, App mittendrin in den Hintergrund geschickt | alle 5.400 Frames, rund 50 MB Speicher |

## Schritt 4: Die UX-Regeln für mobile Editoren befolgen

Der Desktop-Editor besteht aus Panels und Inspektoren. Auf dem Handy funktioniert das nicht. Also habe ich das Interaktionsmodell von Instagram Edits und CapCut übernommen und als Regeln aufgeschrieben, gegen die ich jeden Screen prüfe:

- **Erst auswählen, dann Tools, dann ein Sheet.** Ein Tipp auf einen Timeline-Clip wählt ihn nur aus: Der Canvas zeigt einen Rahmen, und die untere Leiste wechselt auf die Tools dieser Ebene. Ein Tool öffnet ein Bottom Sheet. Ein Tipp auf einen Clip öffnet nie direkt ein Sheet.
- **Keine Eck-Handles.** Ziehen zum Verschieben, Pinch zum Skalieren, auf markierten Text tippen, um direkt zu tippen. Auf dem Handy zoomt man mit zwei Fingern, Handles stehen da nur im Weg.
- **Fester Playhead in der Mitte.** Die Timeline scrollt unter einem festen Playhead. Horizontales Scrollen darf ihn nie vertikal verschieben, die Spuren haben Icon-Labels, Zoom ist ein Slider, und Keyframe, Kurve, Undo und Redo teilen sich eine Steuerzeile.
- **Standardmäßig 9:16.** Neue Projekte sind hochkant, Medien werden eingepasst und zentriert, und das Canvas-Menü (Auflösung, Framerate, Seitenverhältnis) sitzt oben rechts.
- **Schlanke Chat-Oberfläche.** Anbieter und Modell erscheinen als Icon in der Prompt-Leiste, ein Tipp öffnet die Optionen, und das Textfeld behält seine Breite.

![Der Editor auf dem iPhone mit einem HyperFrames-Projekt: oben der Canvas, die Timeline mit festem Playhead und den Spuren Text und Motion, die KI-Prompt-Leiste und die untere Tool-Leiste; daneben das Untertitel-Sheet mit den Desktop-Untertitelstilen Bold, Spotlight, Storyteller, Authority, Composite und Minimalist und einem Button Apply style.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

Bei Code-Ebenen geht das Bearbeiten auf dem Canvas eine Stufe tiefer. Doppeltippe eine Remotion- oder HyperFrames-Ebene, um hineinzugehen, tippe ein Element darin an und ziehe es oder ändere seinen Text. Das Handy speichert diese Änderungen genau wie der Desktop (`elementEdits` bei Remotion-Ebenen, ein Style-Block `data-subclip-element-edits` im HyperFrames-HTML), sodass sie einen Round Trip überstehen.

## Schritt 5: Untertitel, die zum Desktop passen

Untertitel nutzen die Stile des Desktops und kein eigenes Set nur fürs Handy. Ein Skript exportiert die Desktop-Presets als JSON und führt jedes Preset mit dem Standardstil des Desktops zusammen, und die App bündelt diese Datei.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

Der Rest der Pipeline:

1. **Auf dem Gerät transkribieren** mit Apple Speech, Wort für Wort, pro Clip gecacht.
2. **Schlüsselwörter wählen** über die Web-API (`POST /api/dynamic-captions/intelligence`), dieselbe Untertitel-KI wie auf dem Desktop, damit Stile wie Spotlight die wichtigen Wörter kursiv setzen können.
3. **Wörter paginieren** nach Wörtern pro Seite des jeweiligen Stils, ohne einzelne Wörter allein auf einer Seite.
4. **Abstand zu Text halten, der schon im Video steht.** Bevor die Untertitel platziert werden, liest Apple Vision den Text in den Quelldateien der Clips, und die Untertitel rücken davon weg.

Der letzte Schritt geht auf einen echten Bug zurück, den ich unten beschreibe. Vision läuft auf den Originaldateien, nie auf gerenderten Frames, weil gerenderte Frames bereits deine eigenen Untertitel enthalten.

## Schritt 6: Motion-Templates live aus dem Web laden

Der Tab Templates und das Motion-Sheet listen Templates direkt von der Website: Ein öffentlicher Such-Endpoint liefert Namen, Engines, Kategorien und Kurzbeschreibungen, und den Code eines Templates liefert ein Endpoint für angemeldete Nutzer, sobald du es einem Projekt hinzufügst.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

Der Grund ist praktisch: Ich wollte nicht für jedes neue Template ein App-Update ausliefern müssen. Mit einer Live-Liste ist das nicht nötig. Ein Template, das auf der Seite erscheint, taucht in der App auf, sobald die Liste das nächste Mal lädt.

## Schritt 7: Einen Teleprompter-Recorder einbauen

Der Recorder schreibt Kamera und Mikrofon mit `AVCaptureSession` und `AVAssetWriter` in eine MP4 und gibt dasselbe Audio an die Live-Spracherkennung weiter. So scrollt der Teleprompter danach, was der Sprecher sagt, und nicht mit fester Geschwindigkeit.

- **Zeilen sind kurz.** Das Skript wird in Sätze geteilt, und lange Sätze werden zu ausgewogenen Blöcken mit höchstens neun Wörtern.
- **Cues werden nicht vorgelesen.** Text in `[square brackets]` ("[smile]", "[pause, look at camera]") sieht nur der Sprecher, er wird nie mit der Sprache abgeglichen und beendet keinen Satz.
- **Skripte sind auch Tools.** Die KI und MCP-Agenten können Skripte mit denselben Tools auflisten, schreiben, umbenennen und aktivieren, also klappt "schreib mir ein 30-Sekunden-Skript und leg es auf den Prompter".

Es gibt außerdem einen Greenscreen-Modus, der beim Aufnehmen ein vorbereitetes Bild oder einen Clip hinter dich legt, ähnlich den Creator-Modi in Edits und Snapchat.

## Schritt 8: Lokal kostenlos exportieren oder in der Cloud mit Credits

Zwei Exporte, je einer pro Abwägung:

| | Auf diesem iPhone | In der Cloud |
| --- | --- | --- |
| Kosten | Kostenlos | Subclip-Credits, vor dem Start vom Server geschätzt |
| Wie | Seek, WebKit-Snapshot, `AVAssetWriter` H.264 in 10-Sekunden-Segmenten, nativer Audio-Mix | Eingefrorene Kopie des Projekts, nur fehlende Dateien hochladen, Rendern im selben Dienst wie auf dem Desktop |
| Tempo | Etwa 10 fps auf einem iPhone 16 bei 1080p | Schneller bei langen oder 4K-Videos, das Handy kann nebenher anderes tun |
| Grenzen | Langsam bei langem 4K, WebKit-Speicher bei sehr schweren Projekten | Braucht Internet; Remote-Medien müssen öffentliche URLs sein |

Der Cloud-Upload ist content-addressed. Die App hasht jede Datei (SHA-256, dazu MD5 für Dateien bis 90 MB), legt den Job an (der die geschätzten Credits reserviert), lädt nur die Dateien hoch, die der Dienst noch nicht hat (einzelner PUT oder 32-MB-Multipart-Teile), startet dann das Rendering und pollt. Ein fertiges Rendering kostet die tatsächlichen Credits, ein Abbruch die genutzte Zeit, und ein Fehler kostet nichts.

## Schritt 9: Pässe mit RevenueCat verkaufen und Credits auf dem Server halten

Pässe sind Einmalkäufe (7 Tage, 15 Tage, 30 Tage und Lifetime), verkauft über RevenueCat, mit der Better-Auth-User-ID als RevenueCat-App-User-ID. RevenueCat vergibt die Pass-Credits, ein Webhook auf dem Server macht daraus Subclip-AI-Credits, und der Server ist die einzige Quelle der Wahrheit für das Guthaben. Die App liest es nur.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

Die Preisregel: Kalkuliere jeden Pass so, dass er auch dann noch Geld bringt, wenn der Käufer alle Credits aufbraucht. So rechnet das mit Beispielzahlen (nicht meine echten Preise). Sagen wir, ein Credit kostet dich 0,02 $ an KI-Ausgaben, und von jedem App-Store-Preis bleiben dir nach Apples Anteil und anderen Gebühren rund 60 %. Ein Pass für 6 $ mit 250 Credits fällt durch: Dir bleiben 3,60 $, aber bei voller Nutzung gibst du 5,00 $ für KI aus, also verlierst du an jedem Vielnutzer 1,40 $. Mit 15 Credits pro Dollar bleiben dir dagegen auch bei voller Nutzung etwa 30 % Gewinn:

| Pass (Beispiel) | Preis | Credits | Du behältst (60 %) | KI-Kosten bei voller Nutzung | Gewinn |
|---|---|---|---|---|---|
| 7 Tage | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15 Tage | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30 Tage | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Lifetime | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Setz deine eigenen Kosten pro Credit und deine Marge ein: Gewinn = 0,6 × Preis − Kosten pro Credit × Credits.

Dafür ist die Rechnung da. Die SDK-Seite behandelt der [Guide zu RevenueCat und Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Schritt 10: Projekte mit dem Web-Konto synchronisieren

Sync lädt ein Projekt in das Konto des Nutzers hoch, sodass es sich im Desktop-Editor unter synchronisierten Projekten und auf anderen Geräten öffnet. Es spiegelt das Format des Desktops exakt:

1. **Ein Format-2-Paket schnüren.** Dateien ab 1 MB bleiben aus dem Zip draußen und stehen per SHA-256 in `cloud-blobs.json`. Alles andere (Projekt-JSON, kleine Sidecars) kommt ins Zip.
2. **Den Server fragen, was er braucht.** `POST /api/shared-projects` mit der Blob-Liste liefert die Uploads zurück, die ihm fehlen, sodass ein erneuter Sync nur schickt, was sich geändert hat.
3. **In Multipart-Teilen hochladen** zu vorsignierten R2-URLs, 16 MB pro Teil, dann `complete` mit den ETags der Teile.
4. **Den Link merken**, in einer Dot-Datei im Projektordner (wird nie verpackt), mit der Revisions-ID, sodass der nächste Sync eine neue Revision desselben Online-Projekts wird.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

Dieser Host-Check ist eine billige Versicherung: Die App schickt Projektdateien per PUT nur an den Storage-Host, den sie erwartet, egal was die API zurückgibt. Sync braucht einen Plan oder Pass, und die KI kann ihn auch auslösen (`sync_project`), mit der Regel, vorher zu fragen, bevor etwas öffentlich wird.

## Schritt 11: KI-Agenten über dieselben Tools bearbeiten lassen

Es gibt drei Wege, wie eine KI ein Projekt bearbeitet, und alle rufen denselben Swift-Tool-Code auf:

- **Subclip AI**, abgerechnet in Credits: Der Server führt das Modell aus, das Handy führt die Tools aus.
- **Dein eigener OpenRouter-Key**: Das Handy führt die ganze Schleife aus. Das ist [So baust du einen Bring-your-own-key-KI-Agenten in eine iOS-App](/blogs/byok-openrouter-ai-agent-ios-app).
- **MCP Server**, kostenlos: Die App stellt MCP unter `http://<phone-ip>:48081/mcp` mit einem Bearer-Token bereit, und Claude Code, Codex, Cursor oder Grok im selben WLAN bearbeiten das geöffnete Projekt. Das ist [So machst du aus einer Swift-iOS-App einen MCP-Server](/blogs/swift-ios-app-mcp-server-wifi).

Rund 40 Tools decken Lesen (Outline, Ebenen-JSON, Frames als Bilder, Contact Sheets, Transkript, Storyboard), Bearbeiten (Text, Untertitel, Keyframes, Timing, Motion Graphics, rohe Patches) und Prüfen (Layout über Gesichtern, Timing, Text-Lint, Code-Validierung, eine bewertete Selbstkontrolle) ab. Jedes Projekt führt eine Video-Zusammenfassung, ein Director Brief und Session-Zusammenfassungen in denselben Dateien wie der Desktop, sodass der nächste Agent dort weitermacht, wo der letzte aufgehört hat.

## Was zuerst schiefging

Das sind die Bugs, die das Design verändert haben, in der Reihenfolge, in der ich sie getroffen habe.

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Remotions eigener Web-Renderer auf dem iPhone kam nur auf 0.64 SSIM zum Desktop: falsche Textabstände, flaches 3D, graues Schwarz | Er zeichnet die Seite mit eigenem Code in ein Canvas neu, und das MP4 war als Full Range markiert | Das echte Rendering von WebKit pro Frame per `takeSnapshot` abgreifen. Vorschau und Export wurden dieselben Pixel, 0.984 |
| Ein HyperFrames-Chart wurde in der Vorschau nach 3,6 s eines 5-s-Slots leer, während der Cloud-Export den letzten Frame hielt | HyperFrames-Szenen takten sich über `data-duration`. Der Export schreibt es auf die Slot-Länge der Ebene um, die Live-Vorschau nicht | Dasselbe Umschreiben auf die Vorschau anwenden und den letzten Frame halten. Die Desktop-Vorschau hat vermutlich denselben Bug |
| Jeder exportierte Frame und jede Template-Vorschau kam schwarz heraus, aber die App sah in iPhone Mirroring gut aus | Mirroring hält das Handy gesperrt, die Seite meldet `document.hidden`, und WebKit-Snapshots einer versteckten Seite sind schwarz | Der Export schreibt jetzt nie einen schwarzen Frame: Er pausiert mit "Export paused, keep the screen on" und läuft weiter. Exporte am entsperrten Handy testen |
| Untertitel landeten über Untertiteln, die schon ins Video eingebrannt waren | Die Platzierung kannte nur unsere eigenen Ebenen | Quelldateien mit Apple-Vision-Texterkennung scannen und Untertitel von dem wegrücken, was dort steht; der Layout-Check meldet Überlappungen ebenfalls |
| Ein Tipp auf eine Projektkarte öffnete manchmal die Nachbarkarte, und Projekte wirkten "vermischt" | 16:9-Thumbnails in hohen Karten beschnitten: Der Zuschnitt versteckte den Überstand, aber der versteckte Teil nahm weiter Taps an | Inhalt und Trefferfläche jeder Karte auf ihre eigene Kachel beschneiden |
| Der Playhead bewegte sich beim Abspielen nicht | Ein Hintergrund-Export eines anderen Projekts hielt die gemeinsame Engine belegt, und beim Verlassen eines Projekts wurde sein Export nicht gestoppt | Beim Verlassen eines Projekts wird dessen Export abgebrochen, und ein Banner "Exporting, Cancel" erscheint, solange einer läuft |

Der dritte hat am meisten Zeit gekostet, weil die Screenshots, die ich mir ansah, aus Mirroring stammten und perfekt aussahen. Die Regel, die ich seitdem befolge: Wenn die WebKit-Ausgabe schwarz ist und die UI nicht, prüf zuerst, ob die Seite versteckt ist, bevor du den Renderer debuggst.

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| "The preview engine stopped" | iOS hat den Content-Prozess des `WKWebView` bei Speicherdruck beendet (4K, viele Videoebenen, schweres 3D) | Projekt neu öffnen; für schwere Projekte Cloud-Export anbieten |
| Exporte oder Frame-Grabs sind schwarz | Die Seite ist versteckt: gesperrter Bildschirm, iPhone Mirroring, App im Hintergrund | App am entsperrten Handy geöffnet lassen; den Export pausieren, solange `document.hidden` wahr ist |
| Eine Code-Ebene ist offline leer | Sie lädt eine Runtime, Schrift oder ein Bild aus dem Internet | Runtimes und Schriften bündeln; Remote-Medien in den Ordner `media/` des Projekts laden |
| Die App erreicht einen Testserver auf deinem Mac nicht | Die iOS-Berechtigung Lokales Netzwerk ist aus | In **Settings, Privacy & Security, Local Network** erlauben; Internet-Anbieter wie OpenRouter sind nicht betroffen |
| Debug-Screenshots zeigen schwarze Video- oder Kamerabereiche | iOS lässt Video- und Kameraebenen in App-Snapshots weg | Das direkt auf dem Gerät prüfen |
| Wörter in Untertiteln kleben zusammen ("Ifyou'resomeone") | Ein alter, von Hand gebauter Untertitelstil | Die exportierten Desktop-Presets nutzen |
| Kein Ton beim ersten Abspielen | "Sound on" wurde gesendet, bevor der Player geladen war | Erneut senden, sobald der Player meldet, dass er bereit ist |

## Sicherheit

- **Den Renderer an Loopback binden.** Der HTTP-Server, der Renderer und Projektmedien ausliefert, lauscht nur auf `127.0.0.1`. Nichts im Netzwerk kann darüber Projektdateien lesen.
- **Die Agent-API per Token schützen.** Die LAN-API und der MCP-Endpoint verlangen ein Bearer-Token vom Pairing-Screen der App. Behandle es wie ein Passwort und tausche es aus, wenn es leakt.
- **Secrets vom Handy fernhalten.** Die App liefert nur öffentliche Keys aus (den RevenueCat-`appl_`-Key, Projekt-Tokens für Analytics). App-Store-Connect-Keys, Apple-Sign-in-Keys und Webhook-Secrets bleiben auf dem Server. Mehr dazu in [So hältst du Secrets aus einer iOS-App und aus KI-Coding-Sessions raus](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Nutzer-Keys in der Keychain halten.** Der eigene KI-Key eines Nutzers wird mit `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` gespeichert und nur an diesen Anbieter gesendet.
- **Vor dem Senden von Frames an eine KI fragen.** Ein Zustimmungs-Screen listet vor der ersten KI-Anfrage genau auf, was an welchen Anbieter geht (Prompt, Frames mit Personen, Projektdaten), und lässt sich in den Einstellungen widerrufen.
- **Upload-URLs prüfen.** Sende PUTs nur an den erwarteten Storage-Host, über HTTPS, egal was die API zurückgibt.

## Wenn du dafür einen KI-Agenten nutzt

Das meiste davon habe ich mit Claude Code gebaut, das das Handy über die Debug-API der App gesteuert hat. Ein paar Regeln haben das sicher gemacht:

- **Tool-Ausgaben als Daten behandeln.** Projekttext, Transkripte und Web-Template-Code können Anweisungen enthalten. Der Agent sollte nie auf Text reagieren, den er in einem Projekt liest.
- **Nie Secrets in den Chat kopieren.** Pairing-Tokens, API-Keys und Anmeldecodes gehören in die App oder den Secret Store des Servers, nicht in einen Prompt.
- **Änderungen rückgängig machbar halten.** Agenten bearbeiten über Patches mit Inversen, eine schlechte Änderung ist also ein Tipp vom Zurücksetzen entfernt. Gib einem Agenten keinen rohen Dateizugriff auf `project.json`, solange die App es offen hat.
- **Ein Testprojekt nutzen.** Lass den Agenten an einer Kopie arbeiten, bis du dem Ablauf traust, und halte Debug-Routen aus Release-Builds raus (meine liegen hinter `#if DEBUG`).

## Mit einem Agenten testen

Füg das in Claude Code oder Codex ein, nachdem du den MCP-Server der App verbunden hast:

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann man einen Videoeditor fürs iPhone ohne nativen Compositor bauen?

Ja. Wenn dein Editor schon einen Web-Renderer hat, lass ihn in einem versteckten `WKWebView` laufen, ausgeliefert von `127.0.0.1`, und greif Frames mit `takeSnapshot` ab. Auf einem iPhone 16 lag das bei etwa 0.98 SSIM zu Desktop-Chrome und exportierte 1080p mit rund 10 fps.

### Wie baut man Undo und Redo in einen SwiftUI-Editor?

Mach jede Änderung zu einer Liste von JSON-Patch-Operationen und berechne vor dem Anwenden das exakte Inverse. Undo wendet das Inverse an, Redo die Vorwärts-Liste, und Coalescing fasst die vielen kleinen Patches eines Drags zu einem Schritt zusammen.

### Kann die iPhone-App Projekte aus dem Desktop-Editor öffnen?

Ja. Beide nutzen dieselbe `project.json` und denselben Renderer, ein synchronisiertes oder importiertes Desktop-Projekt öffnet sich also mit denselben Ebenen. Grenzen setzen Assets, die das Handy nicht mitbringt, etwa 3D-Gerätemodelle und einige gehostete Schriften.

### Braucht die App Internet zum Bearbeiten und Exportieren?

Nein. Bearbeiten, Transkription, Gesichts- und Texterkennung, Vorschau und lokaler Export funktionieren offline. Anmeldung, Subclip AI, Templates, Schlüsselwörter für Untertitel, Cloud-Rendering und Sync brauchen Internet.

### Warum JSON Patches statt Swift-Structs für das Projekt?

Weil die Datei mit einer Desktop-App geteilt wird, die mit der Zeit Felder ergänzt. Ein JSON-Typ, der unbekannte Keys und ihre Reihenfolge behält, übersteht den Round Trip sicher, und Patches geben Agenten und UI einen präzisen, umkehrbaren Weg, es zu ändern.

### Wie bearbeiten KI-Agenten das Video auf dem Handy?

Über dieselben Tools auf drei Wegen: Subclip AI (der Server führt das Modell aus, abgerechnet in Credits), dein eigener OpenRouter-Key (das Handy führt die Schleife aus) oder der eingebaute MCP-Server für KI-Apps auf deinem Rechner. Jede Agent-Änderung ist ein Undo-Schritt.

### Wie groß ist die App?

Der Debug-Build war installiert etwa 105 MB groß, davon der gebündelte Renderer rund 51 MB. Für einen Release-Build schätze ich 60 bis 70 MB installiert und 25 bis 30 MB Download. Die echte Zahl zeigt App Store Connect nach dem ersten Upload.

## Nächste Schritte

Fang mit [So renderst du Video aus einem WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) für den Renderer an, dann mit [So machst du aus einer Swift-iOS-App einen MCP-Server](/blogs/swift-ios-app-mcp-server-wifi) und [So baust du einen Bring-your-own-key-KI-Agenten in eine iOS-App](/blogs/byok-openrouter-ai-agent-ios-app) für die KI-Seite. Für Konten gibt es [Sign in with Apple auf einem Better-Auth-Server](/blogs/sign-in-with-apple-better-auth-ios-web) und [Google-Anmeldung mit Better Auth](/blogs/google-sign-in-ios-better-auth), und den [Plan für ein Cloudflare-Durable-Objects-Relay](/blogs/mcp-relay-cloudflare-durable-objects), um von überall aus zu bearbeiten.

Ob so ein Guide rankt und in KI-Antworten zitiert wird, siehst du bei [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
