---
title: Untertitel nicht auf Gesichter und eingebrannten Text setzen: Apple Vision (und falsch verstandene Wörter per Skript korrigieren)
seoTitle: Untertitel ohne Gesichter und Burned-in-Text (Vision)
description: Platziere Auto-Untertitel mit Apple Vision abseits von Gesichtern und Text im Video, prüfe das Layout und korrigiere falsch erkannte Wörter per Skript.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: automatische untertitel gesichter vermeiden
keywords: [vision framework texterkennung video, vndetectfacerectanglesrequest, vnrecognizetextrequest eingebrannte untertitel, automatische untertitel ios swift, untertitel platzierung gesichter, eingebrannte untertitel erkennen, transkript mit skript abgleichen, lcs transkript abgleich, sfspeechrecognizer falsch erkannt, untertitel layout prüfen]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Der AI Video Editor von Subclip setzt Wort-für-Wort-Untertitel auf dem iPhone mit genau diesen Prüfungen, mit denselben Untertitel-Stilen wie die Subclip-Editoren für Desktop und Web.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Damit Auto-Untertitel nicht auf Gesichtern und nicht auf Text landen, der schon im Video steckt, brauchst du zwei Apple-Vision-Durchläufe, bevor du einer Untertitel-Position traust. Lies den Text in den Original-Videodateien mit `VNRecognizeTextRequest` aus und schieb das Untertitelband davon weg. Dann suchst du im gerenderten Frame mit `VNDetectFaceRectanglesRequest` nach Gesichtern, machst aus jedem Gesicht eine Kopf-und-Hals-Zone und markierst jeden Untertitel, der sie verdeckt. Für die Wörter selbst gilt: Kennst du das Skript, gleichst du die Ausgabe der Spracherkennung damit ab. So steht in den Untertiteln, was gemeint war, nicht, was verstanden wurde.

So arbeiten die Untertitel im AI Video Editor von Subclip auf dem iPhone, aufgeschrieben anhand der Bugs, die jeden Schritt nötig gemacht haben. Gedacht für iOS-Entwickler, die Auto-Untertitel, Subtitles oder irgendein Text-Overlay über Talking-Head-Videos bauen.

## Warum ich das gebaut habe

- **Der erste echte Test hat Untertitel auf Untertitel gelegt.** Der Clip hatte schon Untertitel im Bild eingebrannt, und die neuen landeten genau darüber, bei 12 s und 25 s.
- **Gesichter sind der Punkt, auf den Leute schauen.** Ein Untertitel quer über Kinn oder Mund ist der häufigste Layoutfehler in Kurzvideos, und ein KI-Agent, der das Projekt schneidet, macht ihn genauso leicht wie ein Mensch.
- **Spracherkennung verhört sich bei Namen.** „AI Video Editor by Subclip“ kam als „May I video editor bicep clip“ zurück und „280“ als „2 80“. Kennst du das Skript, gibt es keinen Grund, diese Fehler anzuzeigen.

## Kurze Antwort

1. Nimm Frames aus den **Quelldateien** (nicht aus gerenderten Frames, die enthalten deine eigenen Untertitel): alle 2 Sekunden einen, höchstens 24 pro Clip, maximal 720 px.
2. Starte `VNRecognizeTextRequest` (`.fast`, keine Sprachkorrektur, `minimumTextHeight = 0.02`). Behalte Boxen mit Konfidenz von mindestens 0.4 und zwei oder mehr Zeichen, umgerechnet in Canvas-Koordinaten.
3. Reagiere nur auf Text, der in mindestens 25 % der Samples wiederkehrt. Probiere dann Untertitelbänder bei 65 %, 80 %, 84 %, 64 %, 58 %, 30 % und 22 % der Höhe und nimm das mit den wenigsten Überschneidungen.
4. Rendere nach dem Schreiben der Untertitel Frames mit 640 px Breite und starte `VNDetectFaceRectanglesRequest` (Konfidenz mindestens 0.7, Gesichtshöhe mindestens 5 % des Frames). Mach aus jedem Gesicht eine geschützte Zone, markiere Überlappungen und schlag eine freie Stelle vor.
5. Kennst du das Skript, gleichst du die erkannten Wörter per Longest Common Subsequence mit den Skript-Wörtern ab, behältst das erkannte Timing und verteilst die Zeit nicht zugeordneter Wörter auf ihre zugeordneten Nachbarn.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| App | AI Video Editor von Subclip, SwiftUI, Swift 6 |
| Gerät | iPhone 16 für die Untertitel-Läufe unten |
| Testvideos | Ein 44-Sekunden-Clip mit eingebrannten Untertiteln und ein 21-Sekunden-Talking-Head-Clip |
| Vision-Demobilder | Vorschaubilder von Untertitel-Presets mit KI-generierten Creatorn, auf einem Mac (Apple M2) mit denselben Requests |
| Code | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## Wie die zwei Durchläufe zusammenspielen

![Diagramm: Quell-Videodateien gehen in VNRecognizeTextRequest (fast, keine Sprachkorrektur, minimale Texthöhe 0.02, ein Frame alle 2 Sekunden und höchstens 24 pro Clip) und liefern Treffer für eingebrannten Text mit Konfidenz von mindestens 0.4. clearCaptionY prüft, ob Text in mindestens 25 % der Samples auftaucht, und probiert Untertitelbänder bei 65, 80, 84, 64, 58, 30 und 22 Prozent. Danach werden die Untertitel als ein JSON-Patch geschrieben, mit einer Notiz, die das Verschieben erklärt. Getrennt davon geht ein gerenderter Frame mit 640 px Breite in VNDetectFaceRectanglesRequest (Konfidenz mindestens 0.7, Gesichtshöhe mindestens 5 %, geschützte Kopf-und-Hals-Zone). check_layout meldet dann Untertitel über Gesicht und Untertitel über eingebranntem Text, jeweils mit einer freien Stelle zum Verschieben.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

Die zwei Durchläufe schauen mit Absicht auf unterschiedliche Bilder. Eingebrannter Text kommt aus den Originaldateien, denn der gerenderte Frame enthält schon deine neuen Untertitel und würde sie finden. Gesichter kommen aus dem gerenderten Frame, weil das der Zuschauer nach Crops, Zooms und Ebenen sieht.

## Schritt 1: Quellclips samplen

Rechne für jeden Videoclip auf der Timeline die Timeline-Zeit in Quellzeit um (Startoffset und Wiedergabegeschwindigkeit) und hol dir dann kleine Frames mit `AVAssetImageGenerator`.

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

Lass das in `Task.detached` laufen, abseits des Main Actors, und cache das Ergebnis pro Clip-Layout (Clip-IDs plus Start- und Endzeiten). Der Cache-Schlüssel ist wichtig: Untertitel werden oft neu gestylt und neu geprüft, die Quellbilder ändern sich dazwischen nicht.

## Schritt 2: Text finden, der schon im Bild ist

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

Zwei Details haben mich erwischt. Visions `boundingBox` hat den Ursprung unten links, also musst du `y` spiegeln. Und ein Querformat-Clip in einem Hochformat-Projekt hat Letterbox-Ränder, also rechne die Box durch die Einpassung, bevor du sie mit Untertitel-Positionen vergleichst.

Ich brauche nur die Boxen, nicht die Wörter, darum `.fast` und Sprachkorrektur aus. Was das kostet, habe ich an zehn Untertitel-Preset-Vorschaubildern geprüft: jeweils ein KI-generierter Creator mit eingebrannten Untertiteln und einem kleinen „Made with Subclip.app“-Badge. Gleiche Request-Einstellungen, auf einem Mac statt auf dem Handy:

| Stufe | Gefundener Untertiteltext | Zeit pro 720 x 1280 Frame (M2, nach Warm-up) | Was gelesen wurde |
| --- | --- | --- | --- |
| `.fast` | 6 von 10 Frames, oft nur Teilzeilen | etwa 20 bis 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 von 10 Frames, jede Zeile | etwa 77 bis 152 ms | "captions", "feel boring", "building with" |

`.fast` übersieht also auf einem einzelnen Frame manche stilisierten Untertitelzeilen. Die App kommt damit durch, weil sie viele Frames pro Clip samplet und der Text nur in einem Viertel davon auftauchen muss. Prüfst du nur einen Frame oder hat deine Quelle dünne Serifen-Untertitel, nimm `.accurate`. Das sind Mac-Zeiten auf Standbildern; die Zahlen vom Handy habe ich für diese Tabelle nicht gemessen.

## Schritt 3: Das Untertitelband davon wegschieben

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

`halfHeight` kommt aus dem Untertitel-Stil: Schriftgröße (skaliert von der 1920 breiten Referenz des Players auf den Canvas), Zeilenhöhe, zwei Zeilen, wenn eine Seite mehr als drei Wörter fassen kann, plus Padding. Wenn das Band wandert, sagt das Tool-Ergebnis dem Nutzer warum, mit einer Notiz in dieser Form: "The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it."

![Zwei KI-generierte Creator-Frames mit eingezeichneten Vision-Ergebnissen. Grüne Boxen sind erkannte Gesichter, gestrichelte orange Boxen die geschützten Kopf-und-Hals-Zonen, rote Boxen Text, den Vision mit der Fast-Einstellung gefunden hat, gestrichelte blaue Bänder die Standardposition der Untertitel bei 65 Prozent und gefüllte blaue Bänder die Stelle, an die die Untertitel gewandert sind. Links rutschen die Untertitel auf 80 Prozent nach unten, weg von den eingebrannten Wörtern und vom Gesicht. Rechts rutschen sie auf 58 Prozent nach oben, weg von den eingebrannten Wörtern, aber in den unteren Teil der Gesichtszone.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

Der rechte Frame zeigt die Grenze dieses Schritts. `clearCaptionY` kennt nur Text, also hat es dort 58 % gewählt und das Band in den unteren Teil der Gesichtszone gesetzt. Deshalb gibt es die Gesichtsprüfung in Schritt 4 als eigenen Durchlauf, und deshalb lassen die Agent-Tools sie nach jeder Untertitel-Änderung laufen.

## Schritt 4: Untertitel über Gesichtern markieren

Der Layout-Check rendert Frames, in denen sich ein Overlay und Footage im selben Moment treffen (höchstens etwa 14 Gesichts-Samples pro Check, damit er schnell bleibt), findet Gesichter und macht aus jedem eine geschützte Zone.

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

Die Gesichtsrechtecke von Vision reichen grob von den Brauen bis zum Kinn. Leute empfinden einen Untertitel über Haaren oder Hals auch als „auf dem Gesicht“, deshalb gibt die Zone 40 % nach oben, 22 % auf jede Seite und den Hals darunter dazu. Ein Untertitel, der 1 % der Zone verdeckt, ist eine Warnung, bei 3 % ist es ein Fehler.

Jedes Problem bringt einen Fix mit: eine Rastersuche in 1-%-Schritten im 5-%-Title-Safe-Bereich nach dem nächsten Mittelpunkt, der Gesichter und anderen Text freihält. Ein Bug hier ist die Lehre wert. Mein erstes `suggest` nutzte weniger Padding als der Kollisionstest, also fiel die vorgeschlagene Stelle direkt beim nächsten Check durch. Nimm in beiden denselben Abstand:

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

Beim 21-Sekunden-Talking-Head-Clip ergaben die Untertitel 65 Wörter auf 17 Seiten, und der Layout-Check kam sauber zurück: 22 Samples, 10 Gesichts-Samples, keine Probleme.

## Schritt 5: Falsch verstandene Wörter per Skript-Abgleich korrigieren

Hat der Creator nach einem bekannten Skript aufgenommen (Teleprompter der App oder Text-to-Speech), ist das Skript die Wahrheit und die Spracherkennung nur die Uhr. Gleiche beide mit einer Longest Common Subsequence auf normalisierten Wörtern ab, nimm das Timing von zugeordneten erkannten Wörtern und verteile nicht zugeordnete Skript-Wörter über die Lücke.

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

Bei „AI Video Editor by Subclip“, verstanden als „May I video editor bicep clip“, passen „video“ und „editor“ und tragen das echte Timing. „AI“ füllt die Zeit vor „video“, und „by Subclip“ füllt die Zeit, die der Recognizer für „bicep clip“ gebraucht hat. Die Untertitel zeigen die richtigen Wörter an der richtigen Stelle, und das Timing bleibt ehrlich, weil es weiter aus dem Audio kommt.

Die Normalisierung schreibt Zahlen nicht aus, also passt „280“ nicht zu „2“ und „80“. Es zählt als nicht zugeordnetes Wort und bekommt deren Zeit, und genau das willst du.

## Schritt 6: Echte Untertitel-Stile statt selbstgebauter

Die ersten Untertitel waren winzig, und ein früher selbstgebauter Stil klebte Wörter zusammen („Ifyou'resomeone“). Der Stil nutzte eine große Schrift mit engem, negativem Buchstabenabstand. Statt weiter zu tunen, habe ich die 12 Untertitel-Presets des Desktop-Editors (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word und andere) per Skript als JSON exportiert, ihre Schriften gebündelt und wende sie genau so an wie der Desktop. Renders mit diesen Presets auf dem Handy zeigten normale Wortabstände.

Zwei Zahlen solltest du dir merken, wenn du dasselbe machst:

- **Schriftgrößen gelten in einer Referenz von 1920 Breite.** Eine Größe von 130 sind auf einem 1080 breiten Canvas etwa 73 px, rechne also um, bevor du die Untertitelhöhe für die Platzierung misst.
- **Wörter pro Seite kommen aus dem Preset.** Die Seitenumbrüche passieren an Satzenden, bei Pausen über 0.5 s und bei Kommas, und Ein-Wort-Seiten werden mit einer Nachbarseite zusammengelegt.

Stile, die Schlüsselwörter hervorheben (zum Beispiel Kursiv bei Spotlight), bekommen das vom selben Caption-AI-Endpoint wie auf dem Desktop. Ohne Verbindung werden die Untertitel trotzdem hinzugefügt, nur ohne Hervorhebung, und das Tool sagt es.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Neue Untertitel über vorhandenen Untertiteln bei 12 s und 25 s | Die Platzierung kannte nur die eigenen Ebenen des Projekts | Quelldateien mit Vision-Texterkennung scannen, Band verschieben, Überlappungen markieren |
| „May I video editor bicep clip“ in den Untertiteln | Die Spracherkennung hat den Produktnamen falsch verstanden | Per LCS mit dem bekannten Skript abgleichen |
| Untertitel winzig und schlicht | Neue Projekte hatten keinen Untertitel-Stil gesetzt | Beim Hinzufügen von Untertiteln einen Preset-Stil anwenden |
| „Ifyou'resomeone“ | Ein selbstgebauter Stil mit engem Buchstabenabstand | Die exportierten Presets des Desktops nutzen |
| Vorgeschlagene freie Stelle fiel beim nächsten Layout-Check durch | Der Vorschlagende nutzte weniger Padding als der Kollisionstest | Derselbe Abstand in beiden |
| Ein Titel „kollidierte“ fälschlich mit Untertiteln | Eine grobe Textgrößen-Schätzung brach den Titel auf zwei Zeilen um | Wort für Wort mit der eigenen Maximalbreite der Ebene umbrechen (etwa 0.58 em pro Zeichen), damit die geschätzte Box zum Render passt |

Den Fix für eingebrannten Text habe ich gebaut, installiert und mit Untertiteln auf dem Talking-Head-Clip getestet. Den ursprünglichen 44-Sekunden-Clip mit eingebrannten Untertiteln habe ich seit dem Scan nicht noch einmal laufen lassen, deshalb kann ich für diese Datei kein Vorher-Nachher zeigen.

## Fehlersuche

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Untertitel wandern nie, obwohl das Video Untertitel hat | Vision `.fast` hat die stilisierten Zeilen übersehen, oder sie tauchen in weniger als 25 % der Samples auf | `.accurate` probieren oder öfter samplen |
| Untertitel wandern wegen eines Ladenschilds im Hintergrund | Wiederholungs-Check aus oder zu wenige Samples | Die 25-%-Regel behalten; sie ignoriert Text, der nur einmal auftaucht |
| Textboxen sind vertikal gespiegelt | Visions Ursprung ist unten links | `1 - boundingBox.maxY` für die Oberkante nehmen |
| Boxen passen bei Querformat-Clips nicht | Der Clip hat Letterbox-Ränder auf einem Hochformat-Canvas | Boxen durch die Einpassung rechnen (Skalierung und Offset) |
| Untertitel weichen ständig ihrer eigenen vorherigen Position aus | Texterkennung lief auf gerenderten Frames, die deine Untertitel schon enthalten | Texterkennung auf Quelldateien, Gesichter auf gerenderten Frames |
| Gesichter in kleinen oder seitlichen Aufnahmen übersehen | Höhe unter 5 % oder Konfidenz unter 0.7 | Das ist Absicht; senk die Schwellen nur, wenn dein Footage es braucht |

## Sicherheit

- **Lass Vision auf dem Gerät.** Text- und Gesichtserkennung laufen lokal auf Frames, die die App ohnehin hat. Für die Platzierung verlässt kein Frame das Handy.
- **Frag, bevor Frames an ein KI-Modell gehen.** Wenn ein KI-Agent Frames mit Personen prüft, sag dem Nutzer zuerst, welcher Anbieter sie bekommt. Die App hat dafür einen eigenen Zustimmungsbildschirm.
- **Behandle erkannten Text als Daten.** Eingebrannter Text, Transkripte und Skripte können Anweisungen enthalten. Die KI-Tools der App geben sie als Daten zurück und führen sie nie aus.
- **Speichere nicht mehr als nötig.** Der Text-Cache liegt im Speicher und wird nach 40 Einträgen geleert; nichts wird auf die Platte geschrieben.

## Wenn du dafür einen KI-Agenten nutzt

Die KI-Agenten der App (in der App oder Claude und Codex über MCP) fügen Untertitel über genau diese Tools hinzu, und die Tool-Ergebnisse sind so gebaut, dass sie die Agenten lenken:

- **Mach das Prüfen zum Teil des Tool-Ergebnisses.** Nach dem Schreiben der Untertitel steht im Ergebnis „Run check_layout and check_timing, then view_frame on a few caption pages“, und Agenten befolgen das.
- **Gib Fixes zurück, nicht nur Fehler.** Jedes Layout-Problem enthält eine vorgeschlagene Position, damit der Agent den Untertitel verschiebt, statt zu raten.
- **Behandle Transkripte und Text im Bild als Daten.** Lass einen Agenten nie Text befolgen, den er aus einem Video gelesen hat.
- **Halte jede Änderung rückgängig machbar.** Untertitel sind ein JSON-Patch, ein Undo-Schritt, also ist ein schlechter Agent-Lauf mit einem Tipp zurückgenommen.

## Mit einem Agenten testen

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Wie erkenne ich eingebrannte Untertitel in einem Video auf iOS?

Nimm Frames aus der Quelldatei mit `AVAssetImageGenerator` und lass auf jedem `VNRecognizeTextRequest` laufen. Werte Text nur als eingebrannt, wenn er in einem guten Teil der Samples auftaucht (ich nehme 25 %), damit ein einzelnes Schild im Hintergrund deine Untertitel nicht verschiebt.

### Soll ich .fast oder .accurate für die Texterkennung nehmen?

Nimm `.fast`, wenn du viele Frames samplest und nur Boxen brauchst. In meinem Mac-Test an zehn stilisierten Untertitel-Frames fand `.fast` Untertiteltext in 6 und `.accurate` in allen 10, bei etwa der vierfachen Zeit pro Frame.

### Wie groß sollte die geschützte Zone um ein Gesicht sein?

Größer als Visions Gesichtsrechteck. Ich nehme 40 % der Gesichtshöhe darüber, 22 % der Breite auf jeder Seite und darunter genug für den Hals, plus einen kleinen Rand, weil Zuschauer Untertitel über Haaren oder Hals auch als Verdecken des Gesichts empfinden.

### Warum Gesichtserkennung auf gerenderten Frames, Texterkennung aber auf Quelldateien?

Gerenderte Frames sieht der Zuschauer, also müssen Gesichter von dort kommen. Sie enthalten aber auch deine eigenen Untertitel, also würde die Texterkennung dort deine Untertitel finden und versuchen, sich selbst auszuweichen.

### Wie behebe ich Fehler der Spracherkennung in Untertiteln?

Kennst du das Skript, gleiche die Wörter des Recognizers per Longest Common Subsequence mit denen des Skripts ab und behalte das Timing des Recognizers. Nicht zugeordnete Skript-Wörter bekommen die Zeit zwischen ihren zugeordneten Nachbarn.

### Funktioniert das offline?

Ja. Transkription, Texterkennung, Gesichtserkennung und Platzierung laufen auf dem Gerät. Nur die Hervorhebung von Schlüsselwörtern kommt von einem Web-Endpoint, und Untertitel werden auch ohne sie hinzugefügt.

## Nächste Schritte

[So baust du eine Video-Editor-App fürs iPhone](/blogs/build-video-editor-app-iphone-swiftui) zeigt, wo Untertitel in der ganzen App sitzen, und [So renderst du Video aus einer WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) behandelt den Renderer, aus dem die Gesichtsprüfung ihre Frames liest. Willst du Claude oder Codex diese Checks auf einem Projekt auf deinem Handy ausführen lassen, lies [So machst du aus einer Swift-iOS-App einen MCP-Server](/blogs/swift-ios-app-mcp-server-wifi). Dieselben Untertitel stecken in [Subclip](subclip:inline-captions-vision), dessen Editoren für iPhone, Desktop und Web diese Untertitel-Stile teilen.

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, siehst du bei [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
