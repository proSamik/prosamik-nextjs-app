---
title: Green-Screen-Recorder fürs iPhone bauen mit Vision Person Segmentation
seoTitle: Green-Screen-Recorder fürs iPhone bauen (Vision)
description: Nimm dich auf dem iPhone vor jedem Clip oder Foto auf, ganz ohne Green Screen: Vision Person Segmentation, Core Image blendWithMask und AVAssetWriter, gemessen.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: green screen ios swift
keywords: [person segmentation vision, vngeneratepersonsegmentationrequest, green screen recorder iphone, virtueller hintergrund ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, avsamplebufferdisplaylayer vorschau, reaction video recorder ios, segmentation quality level fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclips AI Video Editor für das iPhone hat diesen Green-Screen-Modus direkt in der Kamera. So nimmst du eine Reaktion oder ein Review über einem Clip auf und schneidest sofort weiter.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Einen Green-Screen-Recorder fürs iPhone kannst du ohne Green Screen bauen. Für jedes Kamerabild lässt du Visions `VNGeneratePersonSegmentationRequest` laufen und bekommst eine Maske der Person. Dann legst du das Kamerabild mit Core Images `blendWithMask` über einen Hintergrundclip oder ein Foto und schickst das Ergebnis an die Vorschau und an `AVAssetWriter`. Am Ende steht die Person vor dem Material, auf das sie reagieren oder das sie besprechen will, so wie in den Creator-Modi von Instagrams Edits, Snapchat und X.

Dieser Beitrag beschreibt den Green-Screen-Modus im Recorder von AI Video Editor by Subclip. Ich bin ehrlich, was die Belege angeht: Der Code unten ist das, was ausgeliefert wurde, und er läuft auf dem Handy. Bildrate, Hitze und Kantenqualität habe ich aber nicht auf dem iPhone selbst gemessen. Gemessen habe ich auf einem Mac, wie sich die drei Qualitätsstufen der Segmentierung bei Tempo und Kanten schlagen. Nimm die Zahlen als Orientierung für den Trade-off, nicht als Handy-Benchmarks.

## Warum ich das gebaut habe

Neben dem Teleprompter wollte ich einen zweiten Aufnahmemodus: einen Clip oder ein Bild vorbereiten und sich dann davor aufnehmen, um zu reagieren oder etwas zu besprechen. Das Format ist verbreitet, und jede größere Creator-App hat eine Variante davon.

- **Kein grünes Tuch, kein Studio.** Die Segmentierung funktioniert in einem ganz normalen Zimmer.
- **Beliebiger Hintergrund.** Ein Foto, eine Bildschirmaufnahme, ein Chart, ein anderes Video, das in Dauerschleife läuft, während du redest.
- **Als ein einziges Video aufgenommen.** Das Composite landet im MP4, deshalb öffnet es sich im Editor wie jeder andere Take.

## Die kurze Antwort

1. Behalte deine normale `AVCaptureSession` mit einem Video-Data-Output (1080 x 1920, Hochformat) und einem Audio-Data-Output.
2. Erstelle genau einen `VNGeneratePersonSegmentationRequest` mit `qualityLevel = .balanced` und `outputPixelFormat = kCVPixelFormatType_OneComponent8` und verwende ihn für jedes Bild wieder.
3. Führe den Request in `captureOutput` auf dem Kamera-Pixelbuffer aus, skaliere die Maske auf die Kameragröße, weiche ihre Kante leicht auf und blende: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Rendere in einen Pixelbuffer aus einem `CVPixelBufferPool`, reihe ihn für die Vorschau in einen `AVSampleBufferDisplayLayer` ein und hänge ihn während der Aufnahme über einen `AVAssetWriterInputPixelBufferAdaptor` an.
5. Bei Videohintergründen holst du das aktuelle Bild aus einem `AVPlayerItemVideoOutput` und lässt den Player in Schleife laufen.

## Worauf ich das laufen ließ

| Punkt | Wert |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, Ziel iOS 18 |
| Gerät, auf dem der Modus läuft | iPhone 16 (gebaut und installiert, nicht gebenchmarkt) |
| Messungen in diesem Beitrag | MacBook mit Apple M2, ein 720 x 1280 Standbild, 10 Durchläufe pro Stufe nach dem Warm-up, 5 Wiederholungen |
| Testbild | Ein Vorschaubild eines Untertitel-Presets mit KI-generiertem Creator, keine echte Person |
| Code | `GreenScreen.swift`, `CameraRecorder` in `RecorderView.swift` |

## So läuft ein Bild durch die Pipeline

![Diagramm: AVCaptureSession liefert ein Kamerabild in 1080 mal 1920 im Hochformat, späte Bilder werden verworfen. VNGeneratePersonSegmentationRequest auf der Stufe balanced erzeugt für jedes Bild auf dem Gerät eine OneComponent8-Maske. Core Image skaliert die Maske per Aspect Fill auf die Kameragröße, weicht die Kante mit 1,2 auf und führt blendWithMask mit Person, Hintergrund und Maske aus. Der Hintergrund ist ein CIImage bei Fotos oder ein AVPlayer mit AVPlayerItemVideoOutput bei Videos, gelesen zur aktuellen Host-Zeit. Das Ergebnis wird in einen wiederverwendeten BGRA-CVPixelBuffer (1080 mal 1920) aus einem Pool gerendert, dann für die Vorschau in einen AVSampleBufferDisplayLayer eingereiht und für die H.264-Aufnahme mit Mikrofon-Audio über einen AVAssetWriterInputPixelBufferAdaptor angehängt.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Alles passiert auf der Capture-Queue, einmal pro Bild. Das Composite wird einmal gebaut und zweimal genutzt, für die Vorschau und für die Datei. Was du siehst, wird also auch aufgenommen.

## Schritt 1: Den Request einmal erstellen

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

Es lohnt sich, einen Request und einen `CIContext` wiederzuverwenden: Beide sind teuer in der Erstellung, und du rufst sie 30-mal pro Sekunde auf. `.cacheIntermediates: false` verhindert, dass Core Image die Zwischenbilder jedes Frames festhält.

Die Klasse ist `@unchecked Sendable`, weil sie nur auf der Capture-Queue benutzt wird. Das ist ein Versprechen an den Compiler, also halte es ein: Ruf `composite` von nirgendwo sonst auf.

## Schritt 2: Jedes Kamerabild compositen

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

Diese drei Details sorgen dafür, dass alles deckungsgleich sitzt:

- **Skaliere die Maske vor dem Fill.** Die Maske kommt deutlich kleiner zurück als das Kamerabild. Skaliere sie zuerst auf die Kameragröße und wende dann denselben Aspect Fill an wie bei der Kamera, sonst driftet der Ausschnitt von der Person weg.
- **Weiche die Kante leicht auf.** Ein Gaußscher Weichzeichner mit 1,2 auf der Maske mildert die gezackte Kante, ohne dass ein sichtbarer Heiligenschein entsteht.
- **Schneide nach dem Weichzeichnen zu.** Das Weichzeichnen vergrößert die Ausdehnung eines Bildes. Schneide vor dem Rendern wieder auf die Ausgabegröße zu.

`fill` ist ein simpler Aspect Fill: nach dem größeren Verhältnis skalieren, zentrieren, zuschneiden. Dieselbe Funktion für Kamera, Maske und Hintergrund hält alle drei deckungsgleich.

## Schritt 3: Den Hintergrund lesen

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

Ein Videohintergrund ist ein stummgeschalteter `AVPlayer` mit angehängtem `AVPlayerItemVideoOutput`, der per Rücksprung auf null in Schleife läuft, wenn er zu Ende ist. Startet die Aufnahme, beginnt der Hintergrund von vorn, sodass deine Reaktion in jedem Take zum Clip passt. Den Hintergrund kannst du während eines Takes nicht wechseln.

## Schritt 4: Dasselbe Bild für Vorschau und Aufnahme

Im Capture-Delegate compositest du einmal und nutzt den Buffer zweimal:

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

Die Vorschau ist ein `AVSampleBufferDisplayLayer` in einer kleinen `UIViewRepresentable`, die bei aktivem Green-Screen-Modus über die normale Kameravorschau gelegt wird. Jeder Display-Buffer ist als „sofort anzeigen“ markiert, damit der Layer nicht auf eine Timebase wartet. Der Writer nutzt einen Pixelbuffer-Adaptor, weil das Composite ein neuer Pixelbuffer ist und kein Sample Buffer der Kamera.

Der Video-Output hat `alwaysDiscardsLateVideoFrames = true`. Dauert das Compositing einmal länger als ein Bild, verwirft die Kamera Frames, statt eine Warteschlange aufzubauen.

## Was die Qualitätsstufen kosten

Das habe ich gemessen, allerdings auf einem Mac und nicht auf dem Handy. Dieselben Request-Einstellungen wie in der App, ein Bild (720 x 1280) eines KI-generierten Creators, zehn Durchläufe pro Stufe nach einem Warm-up, fünfmal wiederholt:

| `qualityLevel` | Größe der Maske | Median pro Bild (M2 Mac) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 bis 8 ms |
| `.balanced` (Wahl der App) | 384 x 512 | 18 bis 29 ms |
| `.accurate` | 1512 x 2016 | 55 bis 102 ms |

![Drei Bereiche: ein KI-generierter Creator in einem Raum mit eingebrannter Bildunterschrift, die weiße Personenmaske der Stufe balanced und der Creator, über einen Chart-Hintergrund mit der Beschriftung „The clip you react to“ geblendet. Darunter dasselbe Gesicht vergrößert auf den Stufen fast, balanced und accurate: fast hat eine gezackte Kante, die das Ohr abschneidet, balanced hat eine weiche Kante mit leichtem Heiligenschein, accurate folgt Ohr und Kiefer am genauesten.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

Was das nahelegt und was nicht:

- **`.fast` sieht auch so aus.** Die Maske ist winzig, die Kante hat sichtbare Stufen und schneidet ins Ohr.
- **`.accurate` ist etwas für Standbilder.** Selbst auf einem Mac waren es 55 ms oder mehr pro Bild, rund das Doppelte des Budgets von 33 ms bei 30 fps.
- **`.balanced` ist die realistische Wahl für Live-Video**, und die nutzt die App. Auf dem M2 passte sie ins Budget, mit Luft für Core Image und Encoding. Ob das auf einem iPhone 16 gilt, wenn Kamera, Encoder und Recognizer gleichzeitig laufen, habe ich nicht gemessen.
- **Was den Körper überlappt, bleibt.** Die ins Testbild eingebrannte Bildunterschrift („should“) liegt auf dem Shirt des Creators, gehört also zur Person und überlebt den Ausschnitt. Eine echte Kamera sieht keine Untertitel, aber ein gehaltenes Objekt oder ein Mikrofon verhält sich genauso.

## Was ich nicht überprüft habe

Das sage ich lieber offen, als einen Benchmark anzudeuten:

- **Bildrate auf dem Handy.** Nicht gemessen. Wenn du das baust, logge die Zeit pro `composite`-Aufruf und zähle verworfene Frames, bevor du auslieferst.
- **Hitze und Akku.** Nicht gemessen. Segmentierung plus Core Image plus H.264 in jedem Frame ist echte Arbeit. Teste einen Take von 5 Minuten.
- **Kantenqualität bei echtem Kameramaterial.** Ich habe die Stufen nur am Standbild oben verglichen. Haare, Brillen, wenig Licht und unruhige Hintergründe sind die Schwachstellen der Segmentierung, und die habe ich nicht getestet.
- **Die Vorschau in Screenshots.** iOS lässt Kamera- und Video-Layer in App-Screenshots weg. Meine automatischen Screenshots zeigten deshalb die Bedienelemente des Modus, aber nicht das Composite. Schau es dir auf dem Gerät mit eigenen Augen an.
- **Audio und Video auf einer Queue.** In dieser App teilen sich Audio-Buffer die Capture-Queue mit dem Compositing. Wird das Compositing mal langsam, wartet das Audio dahinter. Ein Problem ist mir nicht aufgefallen, gemessen habe ich es aber auch nicht. Eine eigene Audio-Queue würde das Risiko beseitigen.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Der Ausschnitt sitzt neben der Person | Maske gefüllt, ohne sie vorher auf die Kameragröße zu skalieren | Maske auf die Kamera-Extent skalieren, dann denselben Aspect Fill anwenden |
| Gezackte Kanten mit Treppeneffekt | Stufe `.fast` oder kein Kantenweichzeichner | `.balanced` nutzen und die Maske leicht weichzeichnen (etwa 1,2) |
| Speicher wächst bei langen Takes | Neue Pixelbuffer oder Kontexte pro Bild, Zwischenbilder werden gecacht | Einen `CIContext` und einen `CVPixelBufferPool` wiederverwenden, Intermediate-Caching abschalten |
| Vorschau eingefroren oder schwarz, Aufnahme läuft | Display-Buffer nicht als „sofort anzeigen“ markiert | Das Attachment für sofortiges Anzeigen an jeden eingereihten Buffer setzen |
| Hintergrundvideo stoppt nach einem Durchlauf | Keine Schleife | Bei `AVPlayerItemDidPlayToEndTime` auf null zurückspringen und erneut abspielen |
| Composite fehlt in Screenshots | iOS nimmt Kamera- und Video-Layer aus App-Snapshots heraus | Direkt auf dem Gerät ansehen |

## Sicherheit

- **Lass die Segmentierung auf dem Gerät.** Vision läuft lokal. Für den Ausschnitt verlässt kein Kamerabild das Handy.
- **Frag nur nach dem, was du nutzt.** Kamera und Mikrofon für die Aufnahme, Zugriff auf die Fotomediathek nur, wenn jemand einen Hintergrund auswählt. Die Auswahl über `PhotosPicker` beschränkt den Zugriff auf das gewählte Element.
- **Räum temporäre Dateien auf.** Hintergrundbilder aus Fotos landen im temporären Verzeichnis. Lösch sie, wenn der Recorder geschlossen wird.
- **Schick keine Frames ohne Einwilligung an eine KI.** Wenn du später eine KI Takes bewerten lässt, frag vorher nach, denn Frames zeigen Gesichter und Wohnungen von Menschen.

## Wenn du dafür einen KI-Agenten nutzt

- **Erst messen, dann tunen.** Lass den Agenten Zeitmessungen um `composite` und einen Zähler für verworfene Frames einbauen und echte Zahlen vom Gerät melden, bevor er Qualitätsstufen ändert.
- **Teste mit generierten Personen.** Nimm für Segmentierungsexperimente mit einem Agenten KI-generierte Testbilder oder Stockmaterial, das du nutzen darfst, keine Fotos echter Menschen.
- **Lass es auf der Capture-Queue.** Wenn ein Agent eine Swift-6-Warnung „behebt“, indem er das Compositing auf den Main Actor schiebt, friert die UI ein. Schreib das in den Prompt.
- **Behandle Tool-Ausgaben als Daten.** Logs und Dateiinhalte können Text enthalten, der wie eine Anweisung aussieht.

## Teste es mit einem Agenten

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann man auf dem iPhone einen Green-Screen-Effekt ohne Green Screen machen?

Ja. Visions `VNGeneratePersonSegmentationRequest` erzeugt in jedem Kamerabild eine Maske der Person, und Core Images `blendWithMask` setzt sie vor ein beliebiges Bild oder Video. Das läuft auf dem Gerät.

### Welche Qualitätsstufe der Person Segmentation sollte ich für Live-Video nehmen?

Nach meiner Erfahrung `.balanced`. Auf einem M2 Mac brauchte `.fast` 4 bis 8 ms, hatte aber sichtbar gezackte Kanten, `.balanced` 18 bis 29 ms mit weichen Kanten und `.accurate` 55 ms oder mehr, was für 30 fps zu langsam ist.

### Wie nehme ich das gecompositete Video auf und nicht die rohe Kamera?

Rendere das Composite in einen Pixelbuffer und hänge es über einen `AVAssetWriterInputPixelBufferAdaptor` mit der Presentation Time des Kamerabilds an. Das Audio vom Mikrofon-Output hängst du wie gewohnt an.

### Wie zeige ich das Composite als Live-Vorschau?

Verpack jeden gecompositeten Pixelbuffer mit dem Timing des Kamerabilds in einen Sample Buffer, markiere ihn als „sofort anzeigen“ und reihe ihn in einen `AVSampleBufferDisplayLayer` ein.

### Funktioniert das auch mit einem Video als Hintergrund?

Ja. Spiel das Video stumm in einem `AVPlayer` mit `AVPlayerItemVideoOutput` ab, lies bei jedem Kamerabild das Frame zur aktuellen Host-Zeit und lass es am Ende in Schleife laufen.

### Wie schnell ist das auf einem iPhone?

Das weiß ich noch nicht: Ich habe es auf dem Handy nicht gemessen. Logge die Zeit pro Bild und die verworfenen Frames auf deinen Zielgeräten, bevor du eine Bildrate versprichst.

## Nächste Schritte

Der Green-Screen-Modus teilt sich die Kamera mit dem Teleprompter, der deiner Stimme folgt, siehe [So baust du einen sprachgesteuerten Teleprompter fürs iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). In den Capture- und Vision-Callbacks verstecken sich Swift-6-Abstürze, deshalb halte [die Fixes für Swift-6-Abstürze](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) griffbereit. Wie aus Takes bearbeitbare Projekte werden, steht in [So baust du eine Video-Editor-App fürs iPhone](/blogs/build-video-editor-app-iphone-swiftui), und die Export-Seite findest du in [So renderst du Video aus einer WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Den Modus selbst probierst du in der Kamera der iPhone-App von [Subclip](subclip:inline-green-screen) aus.

Ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, siehst du bei [Rankizz](rankizz:inline-guide-tracking), das Keywords und Zitate in KI-Suchen trackt.
