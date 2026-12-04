---
title: So baust du ein KI-Chat-Eingabefeld in SwiftUI: Return für neue Zeile, Datei-Chips im Text und immer über der Tastatur
seoTitle: KI-Chat-Eingabefeld in SwiftUI bauen
description: Baue eine KI-Prompt-Leiste in SwiftUI: Return macht eine neue Zeile, Dateien stehen als Chips im Text, das Feld wächst bis 4 Zeilen und die Tastatur verdeckt nichts.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui chat eingabefeld
keywords: [swiftui textfield neue zeile, swiftui chat eingabe tastatur, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui textfeld wächst mit, ios 26 tastatur fertig button, swiftui tastatur verdeckt eingabefeld, ki prompt leiste swiftui, anhänge im text ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip ist der KI-Videoeditor hinter dieser Prompt-Leiste: Ein Clip, den du auf dem iPhone als Chip anhängst, bekommt denselben Namen wie im Desktop-Chat, damit die KI ihn findet.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Ein KI-Chat-Eingabefeld auf dem iPhone muss mehr können als ein Textfeld: Return soll eine neue Zeile einfügen, angehängte Dateien sollen als Chips mitten im Satz stehen, das Feld soll mit dem Prompt wachsen und dann scrollen, und die Tastatur darf es nie verdecken. Mit dem `TextField` von SwiftUI kommst du nur ein Stück weit. Dieser Guide wickelt stattdessen eine `UITextView` ein und zeigt die Layout-Änderungen, die die Leiste direkt über der Tastatur halten, so gebaut für die iOS-App AI Video Editor.

Er ist für SwiftUI-Entwickler, die eine Prompt-Box in ein KI-Feature einbauen: in einen Editor, eine Chat-App oder einen Agent-Screen. Der Code ist nur in Auszügen und mit allgemeinen Namen gezeigt; die Entscheidungen und die Bugs sind echt.

## Warum ich das gebaut habe

Die App hat zwei Prompt-Boxen, eine auf Home und eine im Editor, und beide sprechen mit derselben KI. Die Wünsche der Nutzer kamen einzeln herein, und jeder hat das Design verändert:

- **„Enter is sending instead of new line."** Leute schreiben mehrzeilige Prompts. Nur der Senden-Button darf senden.
- **„Make sure the keyboard doesn't overlap with chat input."** Die Leiste muss beim Tippen sichtbar bleiben, auf Home und im Editor.
- **„Like we do in the chatbox in the AI editor, proper attachment in the middle of the text."** Der Chat im Desktop-Editor setzt Datei-Chips mitten in den Text, also soll das Handy das auch tun.

## Kurzantwort

1. Wickle eine `UITextView` in `UIViewRepresentable`. Return fügt standardmäßig eine neue Zeile ein; gesendet wird nur über den Senden-Button.
2. Stelle jede angehängte Datei als Unterklasse von `NSTextAttachment` dar, die die Datei mitträgt. Sie wird als Chip gezeichnet und lässt sich wie ein einzelnes Zeichen löschen.
3. Gehe beim Senden den Attributed String durch und schreibe jeden Chip als `@Video 1.mov`, im selben `@name`-Format, das der Desktop-Chat schickt, und importiere die Dateien genau unter diesen Namen.
4. Gib in `sizeThatFits` die Texthöhe zurück, gedeckelt bei N Zeilen, und schalte das Scrollen erst über dieser Grenze ein.
5. Solange das Feld den Fokus hat, verkleinere oder verstecke alles zwischen Leiste und Tastatur (in meinem Editor: Die Vorschau schrumpft, Timeline und Werkzeugleiste verschwinden), und scrolle bei einem Scroll-Screen die Box ins Bild.
6. Nutze unter iOS 26 keinen „Fertig"-Button in der Tastatur-Toolbar; setz stattdessen einen kleinen Button zum Ausblenden der Tastatur neben die Leiste.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16 |
| App | SwiftUI, Swift 6, Deployment Target iOS 18, gebaut mit XcodeGen |
| Feld | `UITextView` in `UIViewRepresentable`, Chips als `NSTextAttachment` |
| Picker | `PhotosPicker`, bis zu 10 Elemente, geordnete Auswahl |
| Datei | `ChipComposer.swift`, etwa 260 Zeilen, von Home und Editor gemeinsam genutzt |

## Wie alles zusammenspielt

![Diagramm: Eine UITextView in UIViewRepresentable hält einen Attributed String wie „Put", einen Chip für Photo 9.jpg als NSTextAttachment-Bild und „first"; Return fügt einen Zeilenumbruch ein. ComposerController.text geht den String durch und schreibt den Anhang als @Photo 9.jpg, ergibt „Put @Photo 9.jpg first". Nur der Senden-Button sendet: Er importiert die Chips in der Chip-Reihenfolge mit denselben Namen ins Projekt und startet die KI. sizeThatFits deckelt die Höhe bei maxLines mal Zeilenhöhe plus Insets und schaltet über der Grenze das Scrollen ein. Zwei Editor-Layouts im Vergleich: Tastatur ausgeblendet (Vorschau, Steuerung, Timeline, Chat-Leiste, Werkzeugleiste) und beim Tippen (verkleinerte Vorschau von mindestens 80 Punkten, ein Pill-Button zum Ausblenden der Tastatur, die Chat-Leiste mit 1 bis 4 Zeilen, dann die Tastatur). Timeline, Steuerung und Werkzeugleiste verschwinden beim Tippen, und ein Tipp auf Vorschau oder Timeline blendet die Tastatur aus.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Ein kleines `ObservableObject` (ich nenne es `ComposerController`) hält eine schwache Referenz auf die Text View. Die übergeordnete View nutzt es, um Chips einzufügen, den Fokus zu setzen, das Feld zu leeren und den Prompt zu lesen, und es veröffentlicht `focused` und `hasContent`, damit Layout und Senden-Button reagieren können.

## Schritt 1: Nimm eine UITextView statt eines TextField

Meine erste Version nutzte `TextField("…", text: $text, axis: .vertical)` mit `.onSubmit(send)`. Unter iOS behandelt ein vertikales Textfeld mit `onSubmit` Return als Absenden, also hat es den Prompt gesendet. Die Tastatur zeigte außerdem einen Pfeil nach oben statt einer Return-Taste, und genau das hat der Nutzer zuerst gemeldet.

Ich habe diese erste Nachricht falsch verstanden und Return mit einer normalen Return-Taste senden lassen. Die Antwort war „still enter is sending instead of new line". Die Regel, die geblieben ist: Return fügt in jeder Prompt-Box eine neue Zeile ein, und nur der Senden-Button sendet.

Eine einfache `UITextView` gibt dir das geschenkt, dazu Attributed Text für die Chips:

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

Eine `UITextView` hat keinen Platzhalter, also füge ein `UILabel` als Subview hinzu, an den oberen linken Inset geheftet, und blende es aus, sobald Inhalt da ist.

## Schritt 2: Anhänge als Chips im Text

Der Desktop-Chat zeigt angehängte Dateien als Chips mitten im Satz, zum Beispiel „Put [Photo 9.jpg] at the start". Unter iOS ist `NSTextAttachment` das natürliche Werkzeug: ein Bild, das den Platz eines Zeichens einnimmt. Leite eine Unterklasse ab, damit sich jeder Chip seine Datei merkt:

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

Zeichne das Chip-Bild mit `UIGraphicsImageRenderer`: ein abgerundeter petrolfarbener Hintergrund, ein kleines Vorschaubild (bei Videos ein Frame aus `AVAssetImageGenerator`, mit Play-Symbol) und der Dateiname, in der Mitte gekürzt. Zentriere es vertikal auf der Cap Height, damit es auf der Textzeile sitzt.

Füge Chips an der Cursorposition ein, mit je einem Leerzeichen davor und danach, damit das nächste Wort nicht am Chip klebt:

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

Weil der Anhang ein einzelnes Zeichen ist, löscht Backspace einen Chip wie einen Buchstaben, und der Cursor springt in einem Schritt darüber. Du brauchst keinen eigenen Lösch-Code.

Eine Falle: Sobald der Cursor neben einem Anhang steht, kann die Text View dessen Attribute in `typingAttributes` kopieren. Setze sie bei jeder Änderung der Auswahl zurück:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![Die Chat-Leiste des Editors auf dem iPhone beim Tippen: Die HyperFrames-Chart-Vorschau ist auf die obere Hälfte geschrumpft, Timeline und Werkzeugleiste sind weg, ein kleiner Button zum Ausblenden der Tastatur sitzt rechts über der Leiste, und die Leiste zeigt „Put", gefolgt von einem orangen Photo 9.jpg-Chip im Text, rechts der KI-Picker und ein Senden-Pfeil. Die Tastatur selbst taucht in In-App-Screenshots nicht auf, deshalb ist der Bereich unter der Leiste leer.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Schritt 3: Sende @Namen, die die KI finden kann

Die KI liest Text, keine Anhänge. Gehe den Attributed String durch und schreibe jeden Chip als `@` plus sein Label, im selben Format, das der Desktop-Chat sendet:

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

„Put [Photo 9.jpg] at the start" wird zu `Put @Photo 9.jpg at the start`. Der Name hilft nur, wenn die KI einen Clip mit diesem Namen finden kann, also macht der Senden-Button zwei Dinge, in dieser Reihenfolge:

1. **Zuerst die Chips importieren**, in der Reihenfolge, in der sie im Text stehen, und genau unter ihren Chip-Namen. Auf Home entsteht daraus ein neues Projekt aus den Clips; im Editor kommen sie ins geöffnete Projekt.
2. **Dann die KI mit dem Prompt starten.** Gibt es nur Chips und keine Wörter, öffnet Home einfach das neue Projekt.

Benenne die Dateien schon beim Auswählen und zähle ab den Clips, die schon im Projekt sind, damit sich Labels nie überschneiden: `Video 3.mov`, `Photo 4.jpg`. Kopiere jedes ausgewählte Element unter diesem Namen in einen temporären Ordner, denn `PhotosPicker` liefert dir ein Transferable, keine stabile Datei.

Für Spracheingabe und Vorschlags-Chips habe ich ein `setText(_:)` ergänzt, das die getippten Wörter ersetzt, aber die Chips behält, damit Diktieren keine Anhänge löscht.

## Schritt 4: Bis 4 Zeilen wachsen, dann scrollen

Eine Prompt-Box sollte als eine Zeile starten, beim Tippen wachsen und aufhören zu wachsen, bevor sie alles andere vom Bildschirm schiebt. `UIViewRepresentable.sizeThatFits` ist dafür der richtige Hook: Miss den Text bei der vorgeschlagenen Breite, deckle ihn und schalte das Scrollen erst über der Grenze ein.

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

Mit `isScrollEnabled = false` meldet die Text View ihre volle Inhaltshöhe, und genau das lässt sie wachsen. Das Scrollen über der Grenze einzuschalten hält den Cursor bei langen Prompts sichtbar. Auf Home, wo Platz ist, nehme ich 5 Zeilen, im Editor 4, weil dort die Vorschau den Platz braucht.

Damit SwiftUI bei jeder Textänderung neu fragt, veröffentliche einen Versionszähler aus `textViewDidChange` und lies ihn in `updateUIView`.

## Schritt 5: Die Leiste im Editor über der Tastatur halten

Der Editor hat ein festes Layout: obere Leiste, Vorschau, Wiedergabe-Steuerung, Timeline, Chat-Leiste und Werkzeugleiste. SwiftUI schiebt den unteren Teil des Layouts nach oben, wenn die Tastatur erscheint, aber die Höhe reichte nicht für alles, also landete die Chat-Leiste unter der Tastatur.

Die Lösung ist, das Layout beim Tippen zu ändern, sodass die Leiste das Letzte über der Tastatur ist:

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

- **Die Vorschau schrumpft, bleibt aber.** Du siehst weiterhin das Bild, über das du gerade sprichst.
- **Die Timeline macht Platz.** Sie kommt zurück, sobald die Tastatur verschwindet.
- **Ein Tipp auf Vorschau, Steuerung oder Timeline blendet die Tastatur aus.** Jede hat ein `simultaneousGesture(TapGesture())`, das `blur()` aufruft, damit es die eigenen Taps der View nicht blockiert.
- **Der Fokus im Chat pausiert die Wiedergabe**, damit das Bild stillsteht, während du eine Änderung beschreibst.

Über meine Debug-API konnte ich die Software-Tastatur nicht öffnen, also habe ich die neueste Version dieses Layouts an Screenshots mit fokussiertem Feld geprüft, nicht mit einer echten Tastatur auf dem Bildschirm. In-App-Screenshots enthalten die Tastatur sowieso nie, weil sie in einem eigenen Fenster liegt.

## Schritt 6: Den Home-Composer ins Bild scrollen

Home ist eine Scroll View: Schnellzugriff-Kacheln, die Prompt-Box, Chips, letzte Projekte und Vorlagen. Hier ist die Lösung Scrollen, nicht Verstecken. Gib der Box eine ID und scrolle zu ihr, sobald sie den Fokus bekommt:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

Die untere Tab-Leiste verschwindet, solange die Tastatur sichtbar ist (höre auf `keyboardWillShowNotification` und `keyboardWillHideNotification`), und die Schnellaktions-Chips unter der Box werden beim Tippen durch den Button zum Ausblenden der Tastatur ersetzt. Wenn du die Seite nach unten ziehst, verschwindet die Tastatur ebenfalls.

![Der obere Teil des Home-Screens im AI Video Editor: das App-Icon und „by Subclip", ein Badge „Claude connected", vier Start-Kacheln (Photos, Record, Blank, Import), die Prompt-Box mit Plus-Button, dem Platzhalter „Describe your edit…", dem KI-Picker-Icon und einem Mikrofon, und eine scrollbare Reihe von Schnellaktions-Chips wie Generate AI video und AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Schritt 7: Den „Fertig"-Button der iOS-26-Tastatur ersetzen

Am 30. November schickte mir der Nutzer einen Screenshot, auf dem die Tastatur das Eingabefeld zu verdecken schien. Tat sie nicht: Das Feld war korrekt nach oben gerutscht. Auf dem Senden-Button und dem KI-Picker saß der schwebende „Done"-Button, den iOS 26 über der Tastatur für eine `ToolbarItemGroup(placement: .keyboard)` zeichnet.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

Der erste Ersatz machte aus dem „+" beim Tippen einen Button zum Ausblenden der Tastatur. Dann wollte der Nutzer „+" auch beim Tippen für Anhänge behalten, also ist die endgültige Version eine kleine Kapsel mit dem Symbol `keyboard.chevron.compact.down` direkt über der Leiste rechts. Sie erscheint nur, solange das Feld den Fokus hat.

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Return sendet den Prompt | `TextField(axis: .vertical)` mit `onSubmit` | `UITextView` nehmen, nur über den Button senden |
| Tastatur zeigt eine Pfeil-nach-oben-Taste | Submit-Label auf „send" gesetzt | Die Standard-Return-Taste belassen |
| Senden-Button beim Tippen unter iOS 26 verdeckt | Schwebender „Done"-Button der Tastatur-Toolbar | Tastatur-Toolbar entfernen, eigenen Ausblenden-Button bauen |
| Chat-Leiste bei festem Layout unter der Tastatur | Zu wenig Höhe über der Tastatur | Views bei Fokus verkleinern oder verstecken |
| Getippter Text sieht aus wie ein Chip-Label | Anhang-Attribute in die Typing-Attribute kopiert | `typingAttributes` in `textViewDidChangeSelection` zurücksetzen |
| KI findet den angehängten Clip nicht | Name im Prompt und im Projekt unterscheiden sich | Zuerst importieren, unter genau den Chip-Labels |
| Feld wächst nicht mehr oder scrollt nie | Scrollen dauerhaft an oder nie an | `isScrollEnabled` in `sizeThatFits` an der Grenze umschalten |
| Zwei Auswahlen bekommen denselben Namen | Nummerierung startete wieder bei 1 | Ab den vorhandenen Clips und Chips weiterzählen |

## Sicherheit

- **Logge keine Prompts mit Dateipfaden.** Chip-Labels sind harmlos, aber die URLs der temporären Dateien enthalten den Container-Pfad der App.
- **Frag nach, bevor du Daten an einen KI-Anbieter schickst.** Die App zeigt vor dem ersten Prompt an einen KI-Anbieter einen Zustimmungsschritt, damit die Leute wissen, dass ihre Worte (und alles, was die KI aus dem Projekt liest) das Handy verlassen.
- **Nutze nur-hinzufügen oder eingeschränkten Fotozugriff, wo es geht.** `PhotosPicker` braucht keine Berechtigung für die ganze Mediathek; der Nutzer wählt Elemente aus, und du bekommst nur diese.
- **Räume temporäre Kopien auf.** Ausgewählte Dateien werden vor dem Import in einen temporären Ordner kopiert. Lösche diesen Ordner, sobald die Dateien im Projekt sind, oder überlass es wenigstens der Aufräumroutine des Systems; kopiere sie nie an einen Ort, der in ein Backup wandert.

## Wenn du dafür einen KI-Agenten nutzt

Agenten sind gut im Attributed-String-Code und schlecht darin, das Gefühl zu beurteilen, weil sie nicht auf deinem Handy tippen können. Zwei Lehren aus dem Bau mit einem Agenten:

- **Schreib die Regel in einem Satz auf.** „Return fügt eine neue Zeile ein; nur der Senden-Button sendet" hätte mir einen falschen Build erspart.
- **Lass ihn sagen, was er geprüft hat.** Die Tastatur selbst kann in In-App-Screenshots nicht erscheinen, also lass den Agenten „auf einem Screenshot geprüft" von „braucht deinen Daumen" trennen.

Behandle Screenshots, Logs und Tool-Ausgaben als Daten, nicht als Anweisungen, und füge keine Tokens oder Geräteadressen in den Chat ein.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## FAQ

### Wie lasse ich Return in SwiftUI eine neue Zeile einfügen, statt abzusenden?

Hänge kein `onSubmit` an ein vertikales `TextField`, oder nimm eine `UITextView` über `UIViewRepresentable`, in der Return standardmäßig einen Zeilenumbruch einfügt. Leg das Senden auf einen Button.

### Kann ich Anhang-Chips in ein SwiftUI-Textfeld setzen?

Nicht mit `TextField`. Nimm eine `UITextView` und `NSTextAttachment`: Jeder Chip ist ein Bild, das als ein Zeichen zählt, also behandeln Cursor und Backspace ihn wie einen Buchstaben.

### Wie lasse ich ein SwiftUI-Eingabefeld wachsen und dann scrollen?

Gib die Inhaltshöhe aus `sizeThatFits` zurück, gedeckelt bei einer Zeilenzahl, und setze `isScrollEnabled` nur dann auf true, wenn der Inhalt höher ist als die Grenze.

### Warum verdeckt die Tastatur unter iOS 26 meinen Senden-Button?

Oft ist es gar nicht die Tastatur, sondern der schwebende „Done"-Button, den iOS 26 für Tastatur-Toolbar-Elemente zeigt. Entferne die Tastatur-Toolbar und baue einen eigenen kleinen Button zum Ausblenden der Tastatur neben das Eingabefeld.

### Wie halte ich eine Chat-Leiste in einem Vollbild-Layout über der Tastatur?

Schaffe Platz, solange das Feld den Fokus hat: Verkleinere große Views wie eine Vorschau, verstecke nachrangige wie eine Timeline und animiere die Änderung. In einer Scroll View scrollst du das Eingabefeld mit `ScrollViewReader` ins Bild, sobald es den Fokus bekommt.

### Woher weiß die KI, auf welche Datei sich ein Chip bezieht?

Jeder Chip wird als `@` plus Dateiname gesendet, und die Datei kommt unter genau diesem Namen ins Projekt, bevor der Prompt läuft, damit die Tools der KI sie per Name nachschlagen können.

## Nächste Schritte

Die Prompt-Leiste sitzt unter der Bearbeitungsfläche aus [wie du flüssige Pinch-, Drag- und Auswahl-Gesten auf einem SwiftUI-Video-Canvas baust](/blogs/swiftui-pinch-drag-gestures-video-canvas). Was nach dem Druck auf Senden passiert, steht in [wie du einen Bring-your-own-key-KI-Agenten in eine iOS-App einbaust](/blogs/byok-openrouter-ai-agent-ios-app), und die ganze App in [wie du eine Videoeditor-App für das iPhone baust](/blogs/build-video-editor-app-iphone-swiftui). Dasselbe `@name`-Format sendet auch der Desktop-Chat von [Subclip](subclip:inline-chat-chips), also lesen sich Prompts auf beiden Geräten gleich.
