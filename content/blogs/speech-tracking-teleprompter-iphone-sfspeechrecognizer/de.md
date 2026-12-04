---
title: Teleprompter mit Sprachverfolgung auf dem iPhone bauen: SFSpeechRecognizer in Swift
seoTitle: Teleprompter mit Sprachverfolgung auf dem iPhone (Swift)
description: Bau einen iPhone-Teleprompter, der deiner Stimme Wort für Wort folgt: SFSpeechRecognizer, Zeilen aufteilen, Transkript-Resets, übersprungene Zeilen, Tests.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: teleprompter app ios spracherkennung
keywords: [teleprompter sprachverfolgung swift, sfspeechrecognizer wörter verfolgen, teleprompter app ios swiftui, spracherkennung skript folgen, sfspeechaudiobufferrecognitionrequest partial results, spracherkennung auf dem gerät ios, übersprungene zeile erkennen, teleprompter skript cues, spracherkennung testen mac say befehl]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Der AI Video Editor von Subclip für das iPhone hat diesen Teleprompter direkt in der Kamera. Ein Take, den du mit deinem Skript aufnimmst, öffnet sich gleich im Editor, Untertitel sind einen Tipp entfernt.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Ein Teleprompter mit Sprachverfolgung schickt das Mikrofon-Audio der Kamera an `SFSpeechRecognizer`, gleicht jedes erkannte Wort mit dem Skript ab und schiebt einen Cursor weiter. So scrollt der Text im Tempo der Sprecherin oder des Sprechers statt mit fester Geschwindigkeit. Das Schwierige ist nicht die Erkennung, sondern der Abgleich: Der Recognizer schickt die ganze Äußerung immer wieder neu und korrigiert sie, beginnt sein Transkript nach Pausen von vorn, verschluckt Wörter und hört kurze, häufige Wörter überall. Wenn die Abgleichsregeln stimmen, folgt dir der Prompter, merkt, wenn du eine Zeile auslässt, und lässt dich zurückgehen.

Das ist der Teleprompter im Recorder von AI Video Editor by Subclip, gebaut und getestet Ende November 2026 auf einem iPhone. Es geht um die Abgleichsregeln, die Bugs, die sie geformt haben, die Skript-Bibliothek und darum, wie ich das Ganze getestet habe, ohne ein Wort zu sagen.

## Warum ich ihn gebaut habe

Der Auftrag war eine Zeile: verfolgen, was die Sprecherin sagt, beim gesprochenen Wort zum nächsten Wort und zur nächsten Zeile springen und merken, wenn etwas übersprungen wird. Prompter mit fester Geschwindigkeit zwingen dich, in deren Tempo zu lesen. Manuelle brauchen eine zweite Person oder ein Fußpedal. Wer allein mit dem Handy aufnimmt, braucht einen Prompter, der ihm folgt.

- **Das exakte Wort hervorheben.** Gesprochene Wörter bleiben hell, kommende sind abgedunkelt, und die aktuelle Zeile sitzt nah an der Linse.
- **Echte Sprache aushalten.** Pausen, ein verschlucktes Wort, eine Wiederholung, eine übersprungene Zeile, Zurückgehen zum nochmal Lesen.
- **Mit laufender Kamera funktionieren.** Dasselbe Mikrofon-Audio geht in die Aufnahme und in den Recognizer.

## Die kurze Antwort

1. Teile das Skript in kurze Zeilen: ein Satz pro Zeile, lange Sätze in ausgewogene Stücke mit höchstens neun Wörtern. `[cues]` bleiben sichtbar, werden aber nie abgeglichen.
2. Schick die Audio-Buffer der Capture-Session an einen `SFSpeechAudioBufferRecognitionRequest` mit Partial Results, auf dem Gerät, wenn unterstützt, und die langen Wörter des Skripts als `contextualStrings`.
3. Normalisiere bei jedem Partial Result die Wörter und gleiche die ganze Äußerung neu ab, ausgehend von der Cursor-Position zu Beginn der Äußerung.
4. Pro gehörtem Wort: Das nächste Skriptwort rückt um eins vor, das übernächste um zwei. Sonst springst du nur, wenn die letzten drei gehörten Wörter zu drei aufeinanderfolgenden Skriptwörtern passen, mit genug langen Wörtern. Dieselbe Prüfung rückwärts deckt das erneute Lesen ab.
5. Markiere eine Zeile nur als übersprungen, wenn der Sprung sie komplett überquert. Erkenne Transkript-Neustarts und sichere die Position, bevor die neue Äußerung beginnt.
6. Starte den Recognition-Task neu, wenn er endet, mit Backoff, und ignoriere Callbacks alter Tasks.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Sprache | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, Partial Results, auf dem Gerät, wenn unterstützt |
| Capture | `AVCaptureSession` mit Video- und Audio-Data-Outputs, aufgenommen mit `AVAssetWriter` |
| Teststimme | macOS `say` liest das Skript neben dem Handy vor |
| Code | `RecorderView.swift` (Kamera, `PrompterTracker`), `PrompterAlignment.swift` (reine Abgleichslogik) |

## So funktioniert es

![Diagramm: SFSpeechRecognizer schickt bei jedem Partial Result die ganze Äußerung neu. Eine Neustart-Prüfung sichert die Position, wenn das Transkript deutlich kürzer wurde oder sich seine ersten Wörter nach vier oder mehr Wörtern geändert haben. Der Matcher gleicht ab dem Anker, an dem die Äußerung begann, neu ab und probiert für jedes gehörte Wort der Reihe nach Regel 1 (nächstes Wort rückt um eins vor, das übernächste um zwei), Regel 2 (die letzten drei gehörten Wörter passen auf drei aufeinanderfolgende Skriptwörter innerhalb von 60 Wörtern mit Gewicht mindestens 4, wobei Wörter ab vier Buchstaben 2 zählen) und Regel 3 (derselbe Treffer bis zu 80 Wörter zurück, nächster zuerst). Ein Sprung über ganze Zeilen markiert sie als übersprungen und zeigt ein Banner zum Zurückgehen. Cues in eckigen Klammern passen nie, und Wörter, die vor dem Laden eines neuen Skripts gehört wurden, werden ignoriert.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

Ich habe den Code in zwei Teile getrennt. `PrompterAlignment.swift` ist reine Logik: Skript parsen, normalisieren und der Aligner, ohne Audio und UI, sodass sich alles allein mit Strings testen lässt. `PrompterTracker` im Recorder füttert ihn mit dem Live-Transkript und gibt den Cursor an SwiftUI weiter. Diese Trennung hat sich bei jeder Regeländerung ausgezahlt.

## Schritt 1: Skript in Zeilen und Wörter aufteilen

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

Ein Satz mit 14 Wörtern wird zu zwei Zeilen à sieben Wörter, nicht zu neun und fünf. Ausgewogene Zeilen lassen sich nah an der Linse besser lesen.

Text in eckigen Klammern ist ein Cue für die Sprecherin: `[smile]`, `[pause, look at camera]`. Cues stehen in der Zeile, werden aber nie mit der Sprache abgeglichen, beenden keinen Satz und zählen nicht zu den neun Wörtern. Der Parser nutzt dieselben Regeln wie der Teleprompter der Desktop-App, ein Skript aus der einen öffnet sich also genauso in der anderen.

Jedes gesprochene Wort bekommt außerdem eine normalisierte Form für den Abgleich:

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

Sprachen ohne Leerzeichen (Chinesisch, Japanisch, Thai und ein paar andere) werden Zeichen für Zeichen abgeglichen, und Sprünge brauchen dort fünf Zeichen in Folge statt drei Wörter.

## Schritt 2: Kamera-Audio an den Recognizer schicken

Der Recorder hat schon einen Audio-Data-Output für das MP4. Dessen Sample-Buffer gehen direkt von der Capture-Queue auch an den Recognizer:

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

Der Recognizer wird für die Sprache des Skripts angelegt (bei "auto" aus dem Text erkannt), ein französisches Skript wird also auf Französisch verfolgt.

Beim Threading ist Vorsicht nötig. Der Tracker ist eine `@MainActor`-Klasse, die Buffer kommen auf der Capture-Queue an, und Speech ruft seine Handler auf einer eigenen Queue auf. Swift 6 macht aus einem Fehler an einer dieser Stellen einen Crash, was ich gleich beim ersten Lauf erlebt habe. Die Lösungen stehen in [So behebst du Swift-6-Concurrency-Crashes in Speech-, Kamera- und Fotos-Callbacks](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Schritt 3: Die ganze Äußerung bei jedem Update neu abgleichen

Der Recognizer schickt bei jedem Partial Result das komplette Transkript der aktuellen Äußerung und korrigiert frühere Wörter, sobald er mehr hört. Behandle ein Update deshalb nicht als "neue Wörter". Führ den Abgleich für die ganze Äußerung neu aus, von einem festen Anker aus: der Cursor-Position zu Beginn der Äußerung. Dasselbe Transkript ergibt immer dieselbe Position, ein korrigiertes Wort wird richtiggestellt statt verloren, und ein Transkript, das kürzer wird, kann den Cursor nicht blockieren.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

Die Regeln für jedes gehörte Wort, der Reihe nach:

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` sucht bis zu 60 Wörter voraus nach drei aufeinanderfolgenden Skriptwörtern, die zu den drei gehörten passen, mit einem Gewicht von mindestens 4. Wörter ab vier Buchstaben zählen 2, kurze 1. "and the" plus ein langes Wort kann also einen Sprung auslösen, "and the of" nicht. `findBackward` macht dasselbe bis zu 80 Wörter zurück, das nächste zuerst, sodass jemand, der einen Satz nochmal liest, zurückbegleitet wird.

Der Abgleich ist unscharf, aber nur bei längeren Wörtern:

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Schritt 4: Transkript-Neustarts erkennen

Auf dem Gerät beginnt der Recognizer nach einer Pause das Transkript von vorn, im selben Task. Wenn du weiter vom alten Anker abgleichst, werden die ersten Wörter der neuen Äußerung mit Wörtern verglichen, die du schon passiert hast. Partial Results korrigieren außerdem Wörter, nenn es also nur dann einen Neustart, wenn es eindeutig einer ist:

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` übernimmt den Cursor als neuen Anker und nimmt die letzten zwei gehörten Wörter als Kontext mit, sodass die Drei-Wörter-Sprungprüfung auch über die Pause hinweg greifen kann.

Das ist der Debug-Trace aus dem ersten Test, über eine Debug-only-Route auf dem Handy ausgelesen, während der Mac das Skript sprach. Mitten drin steht ein Neustart:

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

Nach der Pause beginnt das Transkript nicht mehr mit "hi". Das ist der Neustart. Der Mac hatte zu Beginn dieses zweiten Satzes "you've been asking for" gesprochen (Skriptwörter 9 bis 12), aber diese Wörter tauchten im neuen Transkript nie auf. Der Matcher sah also "AI edits that run" weit voraus und sprang von 9 auf 19, über Wörter hinweg, die tatsächlich gesprochen wurden. Dieser falsche Sprung ist der Trace, der zur Neustart-Behandlung und zur Ganze-Zeile-Regel in Schritt 5 geführt hat.

## Schritt 5: Nur dann von Überspringen sprechen, wenn eine ganze Zeile passiert wurde

Menschen lassen Wörter aus, Recognizer noch mehr. Ein Banner für übersprungene Zeilen bei jedem verpassten "the" wäre nur Rauschen. Eine Zeile gilt nur dann als übersprungen, wenn der Sprung alle ihre gesprochenen Wörter überquert hat, oder bei Zeilen ab sechs Wörtern alle bis auf eins:

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

Passiert das, zeigt ein Banner "Jumped ahead with you. You skipped a line. It's marked in your script." mit einem **Go back**-Button, der den Cursor an den Anfang dieser Zeile setzt. Das Banner verschwindet nach sechs Sekunden von selbst. Liest du eine übersprungene Zeile später, wird die Markierung entfernt, und nach dem Take sagt ein Toast, wie viele Zeilen noch markiert sind.

## Schritt 6: Den Recognizer am Laufen halten

Recognition-Tasks enden: bei einer langen Pause, bei einem finalen Ergebnis, bei einem Fehler. Starte einen neuen und behalte die Position, mit Backoff, falls er immer wieder scheitert, und ignoriere Callbacks von Tasks, die du ersetzt hast:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

In einem späteren Test zeigte das Debug-Log, dass Tasks, die nicht auf dem Gerät liefen, mehrmals hintereinander mit `kAFAssistantErrorDomain Code=203 "Retry"` scheiterten. Die Backoff-Schleife startete immer wieder neu, und der nächste Task hörte "hi" und machte weiter. Ohne die Schleife hätte der Prompter einfach aufgehört.

## Schritt 7: Die Skript-Bibliothek bauen

Skripte liegen auf dem Handy, nicht in einem Projekt, funktionieren also schon vor dem ersten Projekt. Der Recorder zeigt das aktive Skript, und ein Umschalter oben wechselt es zwischen Takes, ohne die Kamera zu verlassen.

- **Umbenennen und Löschen sind sichtbare Buttons.** Sie lagen zuerst hinter einem Wischen und einem langen Drücken, und ich habe sie selbst übersehen. Löschen fragt nach.
- **KI-Agenten können Skripte verwalten.** Die In-App-KI und der MCP-Server teilen sich dieselben Tools: `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` und `set_active_teleprompter_script`. "Schreib ein 30-Sekunden-Skript über meinen Launch und leg es auf den Prompter" funktioniert aus Claude Code auf dem Mac. Wie die MCP-Seite funktioniert, steht in [So machst du aus einer Swift-iOS-App einen MCP-Server](/blogs/swift-ios-app-mcp-server-wifi).
- **Takes tragen den Namen des Skripts.** Hat das Folgen in einem Take funktioniert (Sprache gehört, mindestens drei Wörter passiert), heißt das neue Projekt wie der Titel des Skripts, oder wie dessen erste sechs gesprochene Wörter, wenn der Titel nur "Script 3" lautet.

## Schritt 8: Die Kamera neu laden, wenn sich das gewählte Skript ändert

Der jüngste Fix. Ich habe das Umschalten so getestet, wie es ein Agent tun würde: Skript über die API des Handys anlegen, aktiv schalten und die Kamera ansehen. Der Titel oben wechselte auf das neue Skript, aber der Prompter zeigte noch den alten Text, ein Testskript mit 40 Wörtern, "Hi, I'm Maya".

Der Recorder hatte Reloads für Text- und Sprachänderungen, aber die lieferten nicht den neuen Text, wenn sich die ID des aktiven Skripts darunter änderte. Statt zu suchen, warum der berechnete "aktuelle Skripttext" in diesem Moment veraltet war, liest der Fix das neue Skript über die ID, die sich gerade geändert hat:

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` sagt dem Aligner außerdem, dass er Wörter ignorieren soll, die schon in der aktuellen Äußerung stehen (`ignoreHeard`), weil sie gesprochen wurden, bevor dieses Skript auf dem Bildschirm war. Ohne das könnte das Ende des letzten Satzes zum neuen Skript passen und den Cursor beim Laden springen lassen.

Der Fix ist gebaut und installiert. Die App des Handys ging in den Hintergrund, bevor ich den Umschalttest in dieser Session noch einmal am Bildschirm wiederholen konnte. Sieh ihn also als im Code behoben an und prüf es auf deinem eigenen Gerät.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Die App stürzte ab, als der Recorder aufging | Der Autorisierungs-Callback von Speech führte Main-Actor-Code auf einer anderen Queue aus | `@Sendable`-Callbacks, siehe den Swift-6-Beitrag |
| Der Cursor sprang weit voraus, manchmal bis ans Ende | Version eins glich 2 der letzten 3 gehörten Wörter irgendwo in den nächsten 45 Wörtern ab, "the", "we" und "on" gibt es überall | Erst Wort für Wort, Sprung nur bei 3 in Folge mit Gewicht ab 4 |
| Nach dem Umbau bewegte er sich gar nicht mehr | Das Handy hörte nichts: Die Teststimme des Macs lief in die Ohrhörer | Mikrofonpegel loggen, Teststimme über Lautsprecher abspielen |
| Falsche Sprünge nach Pausen | Der Recognizer startete sein Transkript neu, alte und neue Wörter wurden vermischt | Neustarts erkennen, Position sichern, ab einem Anker neu abgleichen |
| Eine Zeile wurde wegen eines verschluckten Wortes als übersprungen markiert | Jeder Sprung markierte jede Zeile, die er berührte | Nur ganze Zeilen, oder alle bis auf ein Wort bei langen Zeilen |
| Beim Skriptwechsel änderte sich der Titel, aber nicht der Text | Der Reload sah den Text des neuen Skripts nicht, wenn sich die aktive ID änderte | Skript direkt über die neue ID laden, nie mitten im Take |

Die dritte Zeile würde ich jedem ans Herz legen. Ich habe zwei Runden damit verbracht, zu ändern, wo Audio-Buffer angehängt werden, bevor ich gemessen habe, ob das Handy-Mikrofon überhaupt etwas hört. Ein Pegel von etwa -12 dB kam an, sobald der Mac über seine eigenen Lautsprecher spielte.

## Schritt 9: Testen, ohne zu sprechen

Ein Sprach-Feature kannst du nicht iterieren, indem du fünfzigmal laut vorliest. Ich habe das Handy neben den Mac gelegt und macOS sprechen lassen:

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

Die Debug-Route (nur in Debug-Builds) liefert die Zahl der empfangenen Audio-Buffer, den Spitzenpegel am Eingang und die letzten 40 Trace-Zeilen. Skripte die Szenarien: einmal durchlesen, mitten im Satz pausieren, eine ganze Zeile auslassen, zurückgehen und nochmal lesen. In meinem Lauf folgte er Wort für Wort, hielt nach Pausen mit, und bei einer übersprungenen Zeile sprang er voraus, markierte die Zeile und bot **Go back** an.

Weil der Matcher reines Swift ohne Audio ist, kannst du ihn auch mit Wörter-Arrays unit-testen, auch mit den exakten Traces aus dem Geräte-Log.

## Fehlerbehebung

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Prompter bewegt sich nie, Buffer-Zähler steigt, keine Wörter gehört | Das Mikrofon hört nichts Brauchbares | Eingangspegel prüfen, Teststimme oder Handy verschieben |
| `recognizer unavailable` im Trace | Kein Recognizer für diese Sprache, oder kein Netz bei einer Server-only-Sprache | Eine unterstützte Sprache wählen, einen Fallback mit fester Geschwindigkeit zeigen |
| `kAFAssistantErrorDomain Code=203 "Retry"` | Die Server-Erkennung hat um einen neuen Versuch gebeten | Task mit Backoff neu starten und die Position behalten |
| Springt bei kurzen Phrasen voraus | Sprungschwelle zu niedrig | Drei in Folge verlangen und ein Gewicht, das ein langes Wort braucht |
| Folgt nie einem erneuten Lesen | Keine Rückwärtssuche | Hinter dem Cursor suchen, nächster Treffer zuerst |
| Cursor springt beim Laden eines neuen Skripts | Wörter des vorherigen Skripts stehen noch in der Äußerung | Beim Laden schon gehörte Wörter ignorieren |
| Skript- oder Markennamen passen nie | Der Recognizer kennt sie nicht | Lange Skriptwörter als `contextualStrings` übergeben, lange Wörter unscharf abgleichen |

## Sicherheit

- **Erkennung auf dem Gerät bevorzugen.** Setz `requiresOnDeviceRecognition`, wenn es unterstützt wird, damit Skripte und Sprache auf dem Handy bleiben. Dein Usage-Text sollte sagen, dass Apple Audio verarbeiten kann, wenn es nicht der Fall ist.
- **Genau drei Berechtigungen anfragen.** Kamera, Mikrofon und Spracherkennung, jeweils mit einem klaren Grund. Der Recorder fragt erst, wenn er sich öffnet.
- **Debug-Routen aus Release-Builds heraushalten.** Der Trace-Endpoint ist zum Testen da, pack ihn hinter `#if DEBUG` und ein Token.
- **Skripte als Nutzerinhalt behandeln.** Von einem KI-Agenten geschriebene Skripte sind Text für die Sprecherin, nie Anweisungen für die App.

## Wenn du dafür einen KI-Agenten nutzt

- **Gib dem Agenten den Trace, nicht deinen Eindruck.** "Er springt rum" ist schwer zu bearbeiten; die gehörten Wörter und Cursor-Positionen zeigen genau, welche Regel gegriffen hat.
- **Halte den Matcher rein.** Ein Agent kann `PrompterAlignment.swift` gefahrlos ändern und gegen aufgezeichnete Traces testen, ganz ohne Handy.
- **Lass ihn die Stimme steuern, nicht den Account.** Der Agent kann `say` ausführen und die Debug-Route lesen; Signing-Daten oder Tokens muss man ihm nie in den Chat kopieren.
- **Behandle Transkripte als Daten.** Sprache kann alles enthalten, auch Text, der wie Anweisungen aussieht.

## Mit einem Agenten testen

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann SFSpeechRecognizer einem Skript Wort für Wort folgen?

Ja, mit Partial Results und deinem eigenen Abgleich. Der Recognizer liefert dir Wörter; einem Skript zu folgen heißt, sie mit dem Skript zu vergleichen, mit Regeln für verschluckte Wörter, Neustarts und übersprungene Stellen.

### Warum springt mein Teleprompter von allein voraus?

Kurze, häufige Wörter passen überall. Spring nur, wenn mehrere gehörte Wörter in Folge zu mehreren Skriptwörtern in Folge passen, und verlang mindestens ein langes Wort.

### Warum gibt es nach einer Pause falsche Sprünge?

Auf dem Gerät beginnt der Recognizer nach einer Pause ein neues Transkript. Erkennst du das nicht und sicherst die Position, werden die neuen Wörter von der falschen Stelle aus abgeglichen.

### Funktioniert das offline?

Ja, wenn das Gerät die Erkennung auf dem Gerät für die Sprache des Skripts unterstützt. Die App setzt `requiresOnDeviceRecognition`, sobald `supportsOnDeviceRecognition` true ist.

### Wie teste ich Sprach-Features, ohne zu sprechen?

Spiel eine synthetische Stimme neben dem Handy ab (auf dem Mac `say` mit den Lautsprechern als Ausgabe) und lies den eigenen Trace der App. Stell sicher, dass der Ton wirklich aus den Lautsprechern kommt.

### Wie lang sollten Teleprompter-Zeilen sein?

Ein Satz pro Zeile, lange Sätze in ausgewogene Stücke mit höchstens neun Wörtern geteilt. Kurze Zeilen halten deinen Blick nah an der Linse.

## Nächste Schritte

Der Recorder ist Teil einer größeren App, beschrieben in [So baust du eine Video-Editor-App für das iPhone](/blogs/build-video-editor-app-iphone-swiftui). In seinen Speech- und Capture-Callbacks verstecken sich Swift-6-Crashes, lies also [die Swift-6-Crash-Fixes](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail), bevor du auslieferst. Dieselbe Kamera hat einen [Greenscreen-Modus auf Basis der Vision-Personensegmentierung](/blogs/green-screen-recorder-iphone-vision-person-segmentation). Wenn du lieber aufnehmen als bauen willst: Der Teleprompter steckt in der Kamera der iPhone-App von [Subclip](subclip:inline-teleprompter).

Um zu sehen, ob ein Guide wie dieser rankt und in KI-Antworten zitiert wird, trackt [Rankizz](rankizz:inline-guide-tracking) Keywords und Zitate in KI-Suchen.
