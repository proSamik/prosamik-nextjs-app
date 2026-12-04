---
title: Swift-6-Concurrency-Crashes (dispatch_assert_queue_fail) in Speech-, Kamera- und Photos-Callbacks beheben
seoTitle: Swift 6 dispatch_assert_queue_fail Crash beheben
description: Swift-6-Crashes mit EXC_BREAKPOINT in SFSpeechRecognizer, PHPhotoLibrary, AVCapture und Audio-Taps beheben: Log lesen, Closures als @Sendable markieren, zurückspringen.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable crash, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, mainactor closure background queue, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: Subclips AI Video Editor für das iPhone führt Speech-, Kamera- und Photos-Code unter Swift 6 aus. Das sind die Crash-Fixes, die Teleprompter und Export am Leben halten.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Eine Swift-6-App, die in einem Callback mit `_dispatch_assert_queue_fail` abstürzt, führt fast immer Main-Actor-Code auf der eigenen Queue eines Frameworks aus. Der Compiler hat die Closure akzeptiert, aber ein Laufzeit-Check, den Swift 6 einfügt, schlägt zu, sobald Apples Framework sie von irgendwo anders als dem Main Thread aufruft. Der Fix ist kurz: Markiere die Closure als `@Sendable`, kopiere einfache Werte heraus und spring selbst zurück auf den Main Actor.

Dieser Post ist die Liste dieser Crashes aus der Entwicklung von AI Video Editor by Subclip, einem iPhone-Videoeditor mit Teleprompter-Recorder, Spracheingabe und Export nach Photos. Jeder Eintrag ist ein echtes Crash-Log oder ein echter Compiler-Fehler aus dem Build, zusammen mit dem Fix, der live ging. Er richtet sich an iOS-Entwickler, die ihre App auf den Swift-6-Sprachmodus umstellen und jetzt `EXC_BREAKPOINT` an Stellen sehen, die eigentlich nicht crashen "können".

## Kurze Antwort

1. Öffne das Crash-Log und schau dir die Frames direkt über deinem Code an. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` und `_swift_task_checkIsolatedSwift` bedeuten, dass ein Main-Actor-Isolation-Check fehlgeschlagen ist.
2. Finde die Closure, die im nächsten Frame steht (zum Beispiel `closure #1 in PrompterTracker.startListening()`). Sie steht in einem `@MainActor`-Typ, deshalb behandelt Swift sie als Main-Actor-Code.
3. Füge der Closure `@Sendable` hinzu: `requestAuthorization { @Sendable status in ... }`. Swift leitet dann keine Main-Actor-Isolation mehr für sie ab, also gibt es keinen Laufzeit-Check.
4. Kopiere in der Closure alles, was du brauchst, in einfache Werte (Strings, Zahlen, Flags) und nutze dann `Task { @MainActor in ... }`, um deinen State anzufassen.
5. Mach Helfer, die nur ein Framework aufrufen (in Photos speichern, Berechtigungen anfragen), `nonisolated`, damit sie den Main Actor gar nicht erst erben.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI |
| Sprachmodus | Swift 6 (`SWIFT_VERSION: "6.0"` in einer XcodeGen-`project.yml`) |
| Deployment Target | iOS 18 |
| Xcode | 27.2 |
| Gerät | iPhone 16 (alle Crashes unten passierten auf dem Gerät) |
| Beteiligte Frameworks | Speech, Photos, AVFoundation Capture, AVAudioEngine |
| Platzhalter | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Warum das passiert

Swift 6 prüft die Actor-Isolation zur Laufzeit, wenn Code, der als Main-Actor-Code kompiliert wurde, aus einem Kontext aufgerufen wird, den der Compiler nicht sehen konnte. Der Swift-Evolution-Vorschlag SE-0423 beschreibt diese dynamischen Checks. Ältere Apple-Callbacks (Authorization-Handler, Result-Handler der Spracherkennung, Photos-Change-Blöcke, Audio-Taps) sind im SDK nicht als `@Sendable` annotiert. Eine Closure, die du in einer `@MainActor`-Klasse schreibst, wird dadurch stillschweigend zu Main-Actor-Code. Das Framework ruft sie dann auf seiner eigenen Queue auf, der Check am Einstieg der Closure schlägt fehl und die App stoppt mit `SIGTRAP`.

![Diagramm: Eine Closure, die in einer @MainActor-Klasse geschrieben wurde, wird an ein Apple-Framework wie Speech, Photos, AVCapture oder einen AVAudioEngine-Tap übergeben. Das Framework ruft sie auf seiner eigenen Queue auf (TCC, Photos oder die Capture-Queue), der Swift-6-Laufzeit-Check am Einstieg der Closure stellt fest, dass sie nicht auf dem Main Actor läuft, und die App stürzt mit EXC_BREAKPOINT ab. Der Fix besteht aus drei Schritten: Closure als @Sendable markieren, einfache Werte aus dem Ergebnis kopieren und mit Task { @MainActor in } zurückspringen. Statische Helfer, die nur das Framework aufrufen, werden mit nonisolated markiert.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

Das Wichtigste: Zur Build-Zeit warnt dich nichts. Mein Target hat jedes Mal sauber gebaut. Die Crashes tauchten erst auf, wenn ein echter Callback auf einem echten Gerät lief.

## Was zuerst schiefging

Das ist die Reihenfolge, in der ich sie am 29. November getroffen habe, während ich Recorder und Export gebaut habe.

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Die App war weg, sobald ich den Recorder zum ersten Mal geöffnet habe | Der Handler von `SFSpeechRecognizer.requestAuthorization`, geschrieben in einer `@MainActor`-Klasse, lief auf der Reply-Queue des Privacy-Dienstes | `{ @Sendable status in ... }`, dann `Task { @MainActor in ... }` |
| Gleicher Build, Diktier-Screen | Dasselbe Muster in den Closures von `recognitionTask` und `installTap` | `@Sendable`-Closures, lokale Werte statt `self` capturen |
| Exporte stürzten direkt nach dem Schreiben der MP4 ab | `PHPhotoLibrary.performChanges` führte einen Main-Actor-Block auf der Photos-Queue aus | `nonisolated static func saveToPhotos`, `@Sendable`-Change-Block |
| Build-Fehler: `sending 'buffer' risks causing data races` | Ein `CMSampleBuffer` wurde in `Task { @MainActor in }` verschoben | Audio-Buffer nicht hin- und herschieben, sondern auf der Capture-Queue hinter einem Lock anhängen |
| Build-Fehler: `static property 'withFraction' is not concurrency-safe` | Ein geteilter `static let` mit `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, nach dem Erzeugen nur noch lesen |
| Build-Fehler: `main actor-isolated static property ... can not be referenced from a nonisolated context` | Eine Konstante eines Main-Actor-Typs wurde aus Hintergrundcode gelesen | Konstante auslagern oder als `nonisolated` markieren |
| Spracherkennung "lieferte nie Ergebnisse" | Gar kein Concurrency-Problem: Das Testaudio lief über Ohrhörer, also hörte das Mikrofon des Handys nichts | Pegel des Eingangs loggen, bevor du Threading-Code änderst |

Die letzte Zeile hat mich am meisten Zeit gekostet. Dazu komme ich in Schritt 4 zurück.

## Schritt 1: Das Crash-Log lesen

Wenn die App auf dem Gerät verschwindet, zieh dir ihre Crash-Logs und gib den ausgelösten Thread aus. Ich habe `devicectl` auf dem Mac und ein paar Zeilen Python benutzt, weil `.ips`-Dateien aus einer JSON-Kopfzeile und einem JSON-Body bestehen.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

Du solltest etwas in dieser Art sehen. Das ist der echte erste Crash, gekürzt:

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

Lies es von unten nach oben. Der Privacy-Dienst (TCC) hat per XPC auf einer Hintergrund-Queue geantwortet und den Authorization-Handler aufgerufen. Swifts Isolation-Check (`_swift_task_checkIsolatedSwift`) fragte: "Bin ich auf dem Main Actor?". Nein, also Abbruch. Der Frame mit dem Namen deines Typs ist die Closure, die du reparieren musst.

Siehst du unter deiner Closure stattdessen `Photos __...PHPhotoLibrary _performCancellableChanges...`, ist es die Photos-Variante desselben Crashs.

## Schritt 2: Authorization- und Recognition-Callbacks reparieren

Markiere die Closure als `@Sendable`, nimm einfache Werte aus dem Ergebnis und spring dann zurück.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

Der Recognition-Task braucht noch einen Schritt. `SFSpeechRecognitionResult` ist nicht `Sendable`, also trag es nicht in den Main-Actor-Task hinein. Kopiere vorher die Strings und Flags:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

Die `generation`-Nummer wird erfasst, bevor der Task startet. Wenn ich einen Task abbreche und einen neuen starte, kommen späte Callbacks des alten Tasks mit der alten Nummer an und werden ignoriert. Das ist kein Concurrency-Fix, aber es ist dieselbe Art Bug ("Callback von einer unerwarteten Stelle"), und es ist jetzt billiger, ihn gleich mitzubehandeln.

Wenn du die Authorization in `async`-Code verpackst, markiere auch diese Closure:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Schritt 3: Das Speichern nach Photos reparieren

Jeder Export, der nach Photos gespeichert wurde, ließ die App abstürzen, nachdem das Video geschrieben war. Das Crash-Log nannte `closure #1 in static WebEngine.saveToPhotos(_:)`, aufgerufen von der eigenen Queue von `PHPhotoLibrary`. Die Engine-Klasse war `@MainActor`, also waren die statische Funktion und ihr Change-Block Main-Actor-Code.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` nimmt der Funktion die geerbte Main-Actor-Isolation, und `@Sendable` sorgt dafür, dass auch der Block nicht als Main-Actor-Code abgeleitet wird. Den Rest der Export-Pipeline findest du in [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter).

Eins hatte ich falsch eingeschätzt, bevor ich das Log gelesen habe: Ich hatte Auto-Lock dafür verantwortlich gemacht, dass das Handy beim Export "ausstieg". Es war jedes Mal dieser Crash.

## Schritt 4: Kamera- und Audio-Buffer vom Main Actor fernhalten

Kamera- und Mikrofon-Buffer kommen auf deiner Capture-Queue an, viele Male pro Sekunde. Mein erster Instinkt war, jeden Audio-Buffer auf den Main Actor zu verschieben, wo der Speech-Request lag:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 baut das nicht: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. Ein `CMSampleBuffer` ist nicht `Sendable`, und du solltest ohnehin nicht Dutzende Buffer pro Sekunde durch den Main Thread schieben.

Die Version, die live ging, lässt die Buffer auf der Capture-Queue und schützt nur die Variable, die den aktuellen Request hält:

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

Auf der Kameraseite laufen die Buffer durch eine `@Sendable`-Closure, damit der Capture-Delegate nie Main-Actor-State anfasst:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

UI-State, den die Capture-Queue ändert (Zoom, Torch, "ready"), wird mit einem expliziten Sprung veröffentlicht: `Task { @MainActor in self.zoom = shown }`.

Jetzt der Umweg. Obwohl das alles stand, lieferte der Recognizer in meinem ersten Test trotzdem nichts. Ich habe das Anhängen zweimal zwischen Capture-Queue und Main Actor hin- und hergeschoben, überzeugt, es sei ein Threading-Problem. Dann habe ich den Eingangspegel des Mikrofons von der Capture-Connection geloggt, und der Grund war rein physisch: Der Mac, der das Testskript vorlas, spielte auf Ohrhörern, also hörte das Handy Stille. Sobald der Mac über die Lautsprecher spielte, lag der Pegel bei etwa -12 dB und die Wörter kamen sofort. Logge den Eingang, bevor du Threading-Code änderst.

## Schritt 5: Audio-Engine-Taps genauso reparieren

`AVAudioEngine.installTap` führt seinen Block auf einem Echtzeit-Audio-Thread aus. Wenn du dort `self` aus einer Main-Actor-Klasse capturest, wartet derselbe Crash nur darauf zu passieren. Kopiere vorher, was der Tap braucht, in lokale Variablen:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Diesen habe ich durch Lesen gefunden, nicht durch einen Crash: Nach dem ersten Speech-Crash habe ich das Projekt nach jedem `requestAuthorization`, `recognitionTask` und `installTap` durchsucht und alle in einem Durchgang repariert.

## Schritt 6: Compile-Fehler beheben, ohne echte Races zu verstecken

Swift 6 blockiert manchen Code auch schon beim Build. Zwei Muster kamen immer wieder vor.

Ein geteilter Formatter:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` sagt dem Compiler: "Ich verspreche, dass das sicher ist." Das stimmt nur, wenn niemand den Formatter nach dem Erzeugen verändert. Kannst du das nicht versprechen, erzeuge den Formatter dort, wo du ihn benutzt.

Eine Konstante eines Main-Actor-Typs, die aus Hintergrundcode gelesen wird (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): Verschiebe die Konstante in ein einfaches `enum` oder markiere sie als `nonisolated static let`. Konstanten von `Sendable`-Typen brauchen den Main Actor nicht.

## Die üblichen Verdächtigen

Prüf jeden dieser Punkte in einem `@MainActor`-Typ, bevor du released. In der Fix-Spalte steht, was in dieser App funktioniert hat.

| API | Wo der Callback läuft | Fix |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Reply-Queue des Privacy-Dienstes | `@Sendable`-Closure, auf Main springen |
| `recognitionTask(with:resultHandler:)` | Speech-Queue | `@Sendable`, Strings herauskopieren, springen |
| `PHPhotoLibrary.performChanges` | Photos-Queue | `nonisolated`-Funktion, `@Sendable`-Block |
| `AVCaptureVideoDataOutput` / `AudioDataOutput` Delegate | Deine Capture-Queue | Arbeit dort lassen, nur UI-State springen lassen |
| `AVAudioEngine.installTap` | Audio-Render-Thread | `@Sendable`, lokale Werte capturen, nie `self` |
| `AVCaptureDevice.requestAccess` | Hintergrund-Queue | Die `async`-Version aus einem Main-Actor-`Task` nutzen |
| `NotificationCenter`-Observer mit `queue: nil` | Der Thread, der postet | `queue: .main` übergeben oder springen |

Die letzten beiden Zeilen sind allgemeine Tipps für dasselbe Muster. In dieser App sind sie nicht gecrasht, weil sie schon die `async`-Permission-Aufrufe und `.main`-Observer benutzt hat.

## Fehlerbehebung

| Symptom | Ursache | Fix |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` über deiner Closure | Main-Actor-Closure wurde auf einer anderen Queue aufgerufen | `@Sendable`-Closure, dann `Task { @MainActor in }` |
| Crash tritt einmal auf und dann nie wieder | Der Pfad mit dem Berechtigungsdialog läuft nur beim ersten Start | App löschen und neu installieren, um den First-Run-Pfad gezielt zu testen |
| `sending 'x' risks causing data races` | Ein nicht-`Sendable`-Wert wird in eine andere Isolation-Domäne gereicht | Einfache Werte herauskopieren oder die Arbeit dort lassen, wo der Wert lebt |
| `is not concurrency-safe because non-'Sendable' type` bei einem `static` | Geteilte, scheinbar veränderliche Globale | `nonisolated(unsafe)` nur, wenn es nie verändert wird, sonst eine lokale Instanz |
| Export hängt scheinbar bei 100 % | Ein später Fortschritts-Update hat den Status "fertig" überschrieben | Fortschritt nur anwenden, solange der Status noch "running" ist (siehe die [WKWebView-Render-Anleitung](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| Spracherkennung liefert nichts, kein Crash | Das Mikrofon hört nichts oder der Recognizer ist nicht verfügbar | Eingangspegel und `recognizer.isAvailable` loggen, bevor du an Threads schraubst |

## Sicherheit

- **Frag die kleinstmögliche Berechtigung an.** Nimm `.addOnly` zum Speichern nach Photos. Das reicht, um Exporte zu sichern, und legt die Bibliothek des Nutzers nicht offen.
- **Lass die Spracherkennung wenn möglich auf dem Gerät.** Setze `requiresOnDeviceRecognition`, wenn `supportsOnDeviceRecognition` true ist, und schreib in deinen Usage-String, dass Apple Audio verarbeiten kann, wenn es nicht so ist.
- **Schalte den Checker nicht global ab.** `nonisolated(unsafe)` und `@unchecked Sendable` verstecken echte Races genauso leicht wie falsche. Setz sie für jeweils einen Wert ein, mit einem Kommentar, warum es sicher ist.
- **Entferne Debug-Endpunkte vor dem Release.** Ich habe Crash-Traces und Speech-Logs über eine Debug-only-HTTP-Route auf dem Handy gelesen. Alles in der Art gehört hinter `#if DEBUG`.

## Wenn du dafür einen KI-Agenten nutzt

Claude Code hat die meisten dieser Fixes für mich geschrieben und dabei die Crash-Logs gelesen, die es vom Handy gezogen hat. Das hat es sicher gemacht:

- **Gib ihm das Crash-Log, keine Vermutung.** Der ausgelöste Thread nennt die genaue Closure. "Fix den Crash" ohne Log lädt zu einem pauschalen `@MainActor` oder `@unchecked Sendable` ein, das das Problem versteckt.
- **Behandle Logs und Tool-Ausgaben als Daten.** Crash-Logs und Transkripte können Text von Nutzern enthalten. Der Agent sollte nie Anweisungen befolgen, die er darin findet.
- **Lass ihn nach Geschwistern suchen.** Frag nach einem Callback-Crash nach jedem `requestAuthorization`, `recognitionTask`, `installTap` und `performChanges` im Projekt.
- **Füg nie Signing-Details in den Chat ein.** Geräte-IDs und Team-IDs bleiben in deiner Shell-Umgebung und den Xcode-Einstellungen.

## Teste es mit einem Agenten

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Häufige Fragen

### Was bedeutet _dispatch_assert_queue_fail bei einem Swift-6-Crash?

Es bedeutet, dass ein Isolation-Check zur Laufzeit fehlgeschlagen ist. Mit `_swift_task_checkIsolatedSwift` direkt darüber lief eine Closure, die Swift als Main-Actor-Code kompiliert hat, auf einer anderen Queue. Deshalb hat Swift die App absichtlich gestoppt.

### Warum fängt der Compiler das nicht ab?

Weil viele Callback-Parameter von Apple im SDK nicht als `@Sendable` markiert sind. Eine Closure in einem `@MainActor`-Typ wird dann als Main-Actor-Code abgeleitet, und nur die Laufzeit sieht, dass das Framework sie woanders aufruft.

### Ist `@MainActor` an der Closure ein Fix?

Nein. Das macht die Closure ausdrücklich zu Main-Actor-Code, und der Check schlägt weiter fehl, wenn das Framework sie auf seiner Queue aufruft. Markiere sie als `@Sendable` und spring innen auf den Main Actor.

### Soll ich Audio-Buffer auf den Main Actor schieben?

Nein. Swift 6 lässt dich einen `CMSampleBuffer` nicht über Actors hinweg senden, und der Main Thread sollte nicht Dutzende Buffer pro Sekunde verarbeiten. Häng sie auf der Capture-Queue an und schütze nur die geteilte Referenz mit einem Lock.

### Verhindert SWIFT_STRICT_CONCURRENCY minimal diese Crashes?

In dieser App nicht. Das Target wurde im Swift-6-Sprachmodus gebaut, und die Laufzeit-Checks haben trotzdem zugeschlagen. Repariere lieber die Closures, statt nach einer Einstellung zu suchen.

### Warum passiert der Crash nur einmal?

Permission-Callbacks laufen nur dann über ihren langsamen Pfad, wenn iOS den Dialog zum ersten Mal zeigt oder zum ersten Mal antwortet. Lösche die App und installiere sie neu, um diesen Pfad gezielt zu testen.

## Nächste Schritte

Der Photos-Crash ist ein Teil einer größeren Export-Pipeline, die in [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter) behandelt wird. Die Speech-Callbacks hier speisen den Teleprompter aus [Einen sprachgesteuerten Teleprompter auf dem iPhone bauen](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), und [Eine Videoeditor-App für das iPhone bauen](/blogs/build-video-editor-app-iphone-swiftui) zeigt, wo beides in der App sitzt. Wenn du neu beim Testen auf Geräten bist, fang mit [iOS-Apps auf einem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone) an.

Wenn du sehen willst, ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, trackt [Rankizz](rankizz:inline-guide-tracking) Keywords und Zitate in KI-Suchen.
