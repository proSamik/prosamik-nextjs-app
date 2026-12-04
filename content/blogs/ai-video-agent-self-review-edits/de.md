---
title: So lässt du einen KI-Video-Agenten seine eigenen Edits prüfen (Layout, Timing, Text-Lint und Contact Sheets)
seoTitle: KI-Video-Agent prüft seine eigenen Edits selbst
description: Gib deinem Video-Agenten harte Checks für Gesichter, Überlappungen, Lesezeit und KI-Text, dazu Contact Sheet, gedeckelte Selbstnote und angepinnte Notizen.
category: KI-Agenten
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: ki agent selbstprüfung
keywords: [ki video editing agent, llm agent verifikation, agent selbstkritik, apple vision gesichtserkennung untertitel, untertitel safe area prüfen, contact sheet ki agent, mcp video editing tools, ki agent bewertung, human in the loop annotationen, claude code videoschnitt]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclips KI-Videoeditor für das iPhone bringt genau diese Review-Tools mit. Claude Code, Codex oder die In-App-KI müssen Gesichter, Timing und Text prüfen, bevor sie einen Edit als fertig melden.
rankizzBlurb: Rankizz zeigt dir, ob deine Guides zu KI-Agenten und Video-Tools bei Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Ein KI-Agent, der Videos schneidet, meldet "fertig", lange bevor der Edit gut ist. Nach diesem Guide kommt er damit nicht mehr durch: Er bekommt harte Checks, die die Projektdatei auslesen (Text über einem Gesicht, Text außerhalb der Safe Area, Untertitel, die vorbeiflitzen, Musik zu laut unter der Stimme, KI-typische Formulierungen), ein Contact Sheet, das er sich ansehen muss, und eine Selbstnote, die die App deckelt, sobald ein Check widerspricht. Dazu kommt ein Kanal für dich als Mensch: Anweisungen, die an einen Moment im Video gepinnt sind. Der Agent liest sie, behebt sie und löst sie mit einer Antwort auf.

Das hier stammt aus den Review-Tools in AI Video Editor von Subclip, dem iPhone-Editor, an dem ich baue. Ich habe sie aus meinem Desktop-AI-Editor portiert. Sie laufen auf dem Handy und stehen Claude Code, Codex, Cursor und der In-App-KI über dieselbe Tool-Liste zur Verfügung. Alle Zahlen und Ausgaben unten sind echt, der Code ist ein verkürzter Ausschnitt.

![Diagramm: die Review-Schleife. 1, Edit mit add_text, update_layer oder set_layer_timing. 2, die harten Checks: check_layout für Gesichter, Überlappungen und den 5-%-Rand, check_timing für Lesezeit und Mix, lint_text und validate_layer. 3, Frames beim Einblenden, im ruhigen Moment und beim Ausblenden ansehen. 4, review_edit liefert alle Checks, ein Contact-Sheet-Bild und eine Rubrik mit 10 Kriterien. 5, record_review nimmt die Noten des Agenten, misst nach und deckelt sie. Ergebnis: ship, wenn jede Note mindestens 7 ist, fix, wenn eine Note unter 7 liegt und weniger als 3 Runden gelaufen sind (zurück zu Schritt 1), oder stop-and-report in Runde 3. Darunter laufen angepinnte Nutzeranweisungen über list_annotations, get_annotation, dieselben Schritte und resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Warum ich das gebaut habe

- **Tool-Ausgabe ist kein visueller Beweis.** Ein `add_text`-Aufruf, der `{"id": "customText-..."}` zurückgibt, sagt nichts darüber, ob der Text gerade auf jemandes Nase sitzt. Frühe Testläufe im Desktop-Editor endeten mit selbstsicheren "Fertig"-Meldungen über kaputten Frames.
- **Modelle bewerten sich selbst großzügig.** Wenn du ein Modell seinen eigenen Edit benoten lässt, bekommst du Achten. Eine Note ist nur dann etwas wert, wenn Fakten, die die App messen kann, sie überstimmen dürfen.
- **Niemand will Prompts über Pixel schreiben.** "Nicht über mein Gesicht" sollte reichen. Die App muss daraus eine messbare Regel machen.
- **Die meisten Checks kosten nichts.** Layout-, Timing-, Text- und Code-Checks laufen in Millisekunden auf dem Projekt-JSON, ohne einen Frame zu rendern. Nur Gesichter und das Contact Sheet brauchen Pixel.

## Die kurze Antwort

1. Schreib Tools, die den Edit aus dem Projektdokument messen: Textboxen aus Schriftgröße und Zeichenzahl, einen 5-%-Rand für die Title-Safe-Area, Überlappungen, Lesezeit pro Wortzahl, Leerlauf, Flash-Frames und den Musikpegel im Verhältnis zur Stimme.
2. Erkenne Gesichter auf gerenderten Frames mit Apple Vision und schütze eine Zone, die größer ist als das Gesicht (Haare bis Hals).
3. Gib zu jedem Problem einen **Fix** zurück (eine Positionsempfehlung, eine Endzeit oder eine Lautstärke), damit der Agent nicht raten muss.
4. Bau `review_edit` ein: alle Checks plus ein Contact-Sheet-Bild und eine Rubrik. Dann `record_review`: Der Agent vergibt Noten, die App misst nach, deckelt jede Note, der ein Check widerspricht, und gibt `ship`, `fix` oder `stop-and-report` zurück, mit höchstens drei Runden.
5. Pack den Ablauf in die `instructions` deines MCP-Servers, damit jeder Client ihn liest. Und lass Nutzer Anweisungen an Momente pinnen, die der Agent mit einer Antwort auflösen muss.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| App | AI Video Editor von Subclip, Debug-Build auf einem iPhone, iOS 18 und neuer |
| Renderer | Die Desktop-Komposition in einer WKWebView, damit die Frames zum Export passen |
| Gesichter | Apple Vision `VNDetectFaceRectanglesRequest` auf 640 Pixel breiten Frames |
| Agent | Claude Code (`claude -p`) auf einem Mac, per WLAN mit dem MCP-Server der App verbunden |
| Andere Clients | Codex, Cursor und Grok CLI sehen dieselben Tools, die In-App-KI ruft sie direkt auf |
| Testprojekt | Ein 22 Sekunden langer 9:16-Talking-Head-Clip mit 22 Untertitelseiten |
| Platzhalter | `<phone-ip>`, `<token>`, Layer-IDs gekürzt |

## Schritt 1: Allen Agenten die Regeln an einer Stelle sagen

Die MCP-`initialize`-Antwort hat ein Feld `instructions`. Jeder Client liest es, bevor er ein Tool aufruft, also steht dort der Review-Ablauf. Das ist der Text der App, gekürzt:

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Zwei Dinge sind hier wichtig. "Tool output is not visual evidence" stoppt den häufigsten Fehler, und "max 3 rounds" stoppt das Gegenteil, nämlich einen Agenten, der ewig weiterpoliert. Wenn du auch den In-App-Chat baust, gib ihm denselben Text im System-Prompt, damit sich beide Wege gleich verhalten. Wie der Server selbst funktioniert, steht in [So machst du aus einer Swift-App einen MCP-Server](/blogs/swift-ios-app-mcp-server-wifi).

## Schritt 2: Layout aus dem Dokument prüfen, Gesichter aus Pixeln

`check_layout` tastet die Timeline ab (standardmäßig jede Sekunde, nie mehr als 700 Samples) und baut für jedes sichtbare Element eine Box. Die Textboxen kommen aus demselben Modell wie am Desktop: 0,58 em pro Zeichen, 1,25 Zeilenhöhe, Umbruch bei 90 % der Breite. Das macht den Check schnell und gut genug, um echte Probleme zu finden.

Für Gesichter rendert das Tool einen Frame mit 640 Pixeln, lässt Vision laufen und behält Gesichter mit einer Konfidenz von mindestens 0,7 und einer Höhe von mindestens 5 % des Frames. Dann wächst jedes Gesicht zu einer geschützten Zone, denn ein Untertitel über dem Haaransatz oder dem Hals sieht genauso falsch aus wie einer über den Augen:

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

Ein Element, das 1 % einer Zone verdeckt, ist eine Warnung, ab 3 % ein Fehler. Die Gesichtserkennung läuft nur dort, wo sich Footage und ein Overlay einen Moment teilen, und höchstens bei etwa 14 Samples pro Check, damit ein Review schnell bleibt. Die Ergebnisse werden pro Projektrevision und Zeitpunkt gecacht. Derselbe Vision-Durchlauf platziert auch die automatischen Untertitel und erkennt Text, der schon im Footage eingebrannt ist. Das steht in [Untertitel von Gesichtern und eingebranntem Text fernhalten](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Jedes Problem kommt mit einem Fix zurück. Die empfohlene Position ist eine Rastersuche in 1-%-Schritten innerhalb der Safe Area, und zwar nach dem nächstgelegenen Mittelpunkt, der Gesichter und anderen Text freihält. Sie nutzt dieselbe Distanz wie der Kollisionstest, deshalb besteht eine empfohlene Stelle auch den nächsten Check:

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

Die vollständige Liste der Layout-Codes: `clipped-at-edge`, `outside-title-safe`, Textkollisionen, `caption-over-burned-text` und `text-over-burned-text` (Text, der schon im Footage eingebrannt ist) sowie `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Schritt 3: Timing und Audio-Mix prüfen

`check_timing` rendert nichts. Es liest Start- und Endzeiten, Wortzahlen und Lautstärken:

| Code | Regel |
|---|---|
| `text-too-short` | Eine Text-Ebene ist kürzer als `max(1, words / 3.3 + 0.4)` Sekunden zu sehen. Liefert `suggestedEnd`. |
| `text-lingers` | Länger als das Doppelte von `max(2.5, words / 1.6 + 1.5)` Sekunden. |
| `flash-item`, `zero-length` | Unter 3 Frames oder gar keine Länge. |
| `graphic-too-short`, `graphic-long` | Motion Graphics unter 0,8 s oder über 12 s. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | Eine Untertitelseite, die vorbeiflitzt, eine Seite mit nur einem Wort oder 4 s und mehr ohne Untertitel. |
| `dead-air` | Eine halbe Sekunde oder mehr ohne irgendetwas auf der Canvas. |
| `slow-hook` | Keine Worte und keine Stimme in den ersten 1,5 s (0,7 s oder weniger gilt als stark). |
| `monotone-pacing` | Einstellungslängen schwanken um weniger als 15 %. |
| `music-masks-voice`, `music-loud-under-voice` | Musik höchstens 6 dB (Fehler) oder 12 dB (Warnung) unter der Stimme. Liefert `suggestedVolume`, etwa ein Viertel der Stimme. |
| `music-ends-abruptly` | Die Musik läuft bis zum Ende mit weniger als 0,5 s Ausblendung. |

Der Mix-Check ist eine Schätzung aus den Ebenen-Lautstärken, keine Lautheitsmessung. Den üblichen Fehler fängt er trotzdem: Musik in voller Lautstärke unter einer Stimme.

## Schritt 4: Wörter linten und Code-Ebenen validieren

Modelle hinterlassen Fingerabdrücke im Bildschirmtext. `lint_text` markiert sie, damit der Agent in schlichten Worten neu schreibt: Gedankenstriche, " · " als Trenner, Halbgeviertstriche als Pause, Pfeilzeichen, das Funkel-Emoji, mehr als zwei Emojis, Jedes Wort Großgeschrieben, doppelte Leerzeichen, gemischte Anführungszeichen, ein kurzer Titel mit Punkt am Ende, Phrasen wie "unlock", "seamless", "game-changer" und "elevate" sowie Platzhaltertexte wie "Your title" oder "lorem". Die Regeln stammen aus meinen eigenen Edits: Ich habe ständig " · " aus KI-Titeln gelöscht, also wurde daraus ein Check.

Motion Graphics sind Code (HyperFrames-HTML mit GSAP oder Remotion-TSX). Darum prüft `validate_layer`, was einen Export auf dem Handy kaputt macht: genau ein Root mit `data-composition-id`, `data-width` und `data-height` im gültigen Bereich, eine `data-duration`, die zur Ebenenlänge passt, eine GSAP-Timeline, die in `window.__timelines` registriert und pausiert erstellt wurde, kein `iframe`, keine Inline-`on*`-Handler, kein `eval` und kein dynamisches `import`, keine Timer, die den Playhead ignorieren, und bei Remotion nur Imports, die das Handy hat. In meinem Testprojekt kam bei einer vom Desktop eingefügten Ebene `Import “culori” isn't available on the phone.` zurück.

## Schritt 5: Den Agenten ein Contact Sheet ansehen lassen

Checks sehen keinen Geschmack. `review_edit` führt alle Checks über einen Bereich aus und liefert zusätzlich ein Bild: neun Frames aus dem Bereich, mit ihren Zeiten darunter. Ein Bild ist für das Modell billiger als neun `view_frame`-Aufrufe, und es zeigt den Edit so, wie ihn ein Mensch beim Scrubben der Timeline sieht.

![Ein review_edit-Contact-Sheet vom Handy: acht Frames von 0,5 bis 7,5 Sekunden eines 9:16-Talking-Head-Videos, mit einer Reihe Template-Karten über dem Sprecher, Wort-für-Wort-Untertiteln, einem Platzhalter "Your title" und dem Lower Third "Samik, Founder of Subclip", der zwischen 2,5 und 4,5 Sekunden auf der Stirn des Sprechers sitzt.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

Das Sheet oben stammt aus dem heutigen Lauf und zeigt, warum der Blick zählt: Der Lower Third sitzt auf meiner Stirn. Der Layout-Check stimmte zu (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), aber auf einem Contact Sheet fallen Probleme wie das übrig gebliebene "Your title" sofort auf, bevor du auch nur ein JSON liest.

## Schritt 6: Mit Deckeln bewerten und nach drei Runden stoppen

`record_review` nimmt die Noten des Agenten von 1 bis 10 für zehn gewichtete Kriterien: Hook, Story und Pacing (je 1,5), Audio-Mix und visuelle Qualität (1,25), Motion Graphics und Geschmack (1), Musikauswahl und Untertitel (0,75) und Soundeffekte (0,5). Kriterien, die nicht zutreffen, sind `null`. Dann lässt die App die Checks selbst noch einmal laufen und deckelt jede Note, der ein gemessener Fehler widerspricht:

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

Damit du die Deckel in Aktion siehst, habe ich für das Testprojekt bewusst großzügige Noten geschickt (Hook 7, Story 6, Pacing 7, Audio-Mix 7, Untertitel 8, visuelle Qualität 8, Geschmack 7). Das kam zurück, gekürzt:

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

Aus einer 8 für die visuelle Qualität wurde eine 4, weil das Video bei 21,0 s endet und das Projekt bei 22,0 s: eine Sekunde Schwarz am Ende. Das ist die ganze Idee. Beim Geschmack kann der Agent trotzdem danebenliegen, aber er kann nicht "bereit zum Posten" behaupten, wenn ein gemessener Fehler dagegen spricht.

Das Drei-Runden-Limit gilt pro Projekt. In Runde drei wird das Urteil zu `stop-and-report`, und der `next`-Text sagt dem Agenten, dass er dem Nutzer ehrlich sagen soll, was noch schwach ist. Ohne das kann ein Agent lange damit verbringen, einen Untertitel prozentweise zu verschieben.

## Schritt 7: Nutzer Anweisungen an Momente pinnen lassen

Menschen reagieren auf ein Video an einem bestimmten Moment. Deshalb lässt die App sie eine Notiz an eine Zeit pinnen: Text, eine Zeichnung auf dem Frame oder eine Sprachnotiz, die transkribiert wird. Agenten bekommen drei Tools:

- `list_annotations` mit `status: open`.
- `get_annotation`, das den Text, das Sprachtranskript und den Frame an diesem Moment mit der Zeichnung des Nutzers zurückgibt.
- `resolve_annotation` mit einer einzeiligen Antwort, die der Nutzer in der App sieht.

Ein Prompt, den du auf dem Home-Screen des Handys tippst, wird zum selben Ding: Die App legt ein Projekt an und pinnt den Prompt als offene Anweisung daran. Mit `wait_for_changes` (ein Long Poll von bis zu 50 Sekunden) kann ein Agent weiterarbeiten, während der Nutzer am Handy editiert.

## Ein echter Lauf: zwei gepinnte Anweisungen

Am 30. November habe ich das Ganze Ende-zu-Ende getestet: Claude Code lief headless auf dem Mac und war per WLAN mit dem Handy verbunden. Beide Anweisungen habe ich am Handy getippt.

![Zwei Frames aus der Arbeit des Agenten. Links: "Launch Day" in großer, fetter, fast schwarzer Schrift oben auf einem weißen 9:16-Frame. Rechts: ein Talking-Head-Frame mit dem Lower Third "Samik, Founder of Subclip" im schwarzen Balken unter dem Video. Ein durchgezogener grüner Kasten markiert das Gesicht, das detect_faces gefunden hat, ein gestrichelter gelber Kasten die größere geschützte Zone, die auch bis in den Untertitel "to implement haptic" reicht.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Anweisung 1, vom Home-Screen:** "Add a bold title that says Launch Day at the top for the first 3 seconds". Der Agent rief `list_annotations`, `get_project`, `get_annotation` und `view_frame` bei 1 s auf, sah einen weißen Hintergrund und wählte fast schwarzen Text. Er fügte den Titel von 0 bis 3 s bei 12 % von oben ein, las die Ebene mit `get_layer` zurück, um zu bestätigen, dass das Gewicht 700 war, ließ `check_layout` von 0 bis 3,5 s laufen (`"clean": true`), sah sich Frames bei 0,1, 1,5 und 3,1 s an (da, da, weg) und löste die Notiz auf: "Added a bold "Launch Day" title (Inter 700, 120px, near-black) centred at the top, from 0 to 3s. The layout check is clean." Das dauerte etwa 30 Sekunden.

**Anweisung 2, innerhalb eines Projekts:** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". Diesmal sagte der Prompt dem Agenten außerdem, er solle `detect_faces` aufrufen, wenn eine Anweisung ein Gesicht erwähnt. Das tat er bei 3 s und bekam ein Gesicht mit Mittelpunkt bei 46 % von links und 51 % von oben, mit einer geschützten Zone, die 26 % breit und 19 % hoch ist. Er setzte den Text bei 72 % von oben in den schwarzen Balken unter dem Video, ließ dann `check_layout` von 2 bis 5 s laufen und sah sich Frames bei 2,1, 3,5 und 4,9 s an.

Der Layout-Check lieferte vier Fehler, und keiner betraf den neuen Text. Es waren bestehende Untertitel ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this"), die 8 bis 12 % der geschützten Zone des Gesichts verdeckten. Der Agent meldete sie mit dem empfohlenen Fix (Untertitel von etwa 62 % auf 63 oder 64 % von oben verschieben) und ließ sie in Ruhe, weil ich nicht darum gebeten hatte. Genau so will ich es haben: melden, die Aufgabe nicht ausweiten.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
|---|---|---|
| `lint_text` und `resolve_annotation` gaben mitten im zweiten Lauf "No project is open on the phone" zurück | Andere Agenten machten gleichzeitig Screenshots auf demselben Handy. Einer wechselte den Tab, wodurch das offene Projekt geschlossen wird. | Kein App-Bug. Der Agent hat das Projekt richtigerweise nicht von sich aus wieder geöffnet und das auch gesagt. Ich habe es wieder geöffnet, geprüft, dass die Ebene gespeichert war, und die Notiz aufgelöst. Gib immer nur einem Agenten das Handy. |
| Untertitel als über dem Gesicht markiert, obwohl sie auf Kinnhöhe sitzen | Die geschützte Zone deckt absichtlich den Hals ab | Funktioniert wie gedacht. Setz Untertitel tiefer oder nimm das Warnband (1 bis 3 %) in Kauf, wenn die Einstellung eng ist. |
| Ein Lower Third, der am 30. November durchging, fiel am 1. Dezember durch (`text-over-face`, 6 %) | Das Projekt hatte sich dazwischen geändert: Eine Reihe Template-Karten sitzt jetzt über dem Video und hat das Gesicht des Sprechers unter den Text geschoben | Ein sauberer Check gilt nur für die Revision, auf der er lief. Lass die Checks nach jeder Änderung neu laufen, deshalb steht in den Anweisungen "until clean is true". |
| Der Agent öffnete in einem frühen Test das falsche Projekt | `list_projects` hatte keine Zeit der letzten Änderung, also riet er, dass die Liste mit dem neuesten zuerst sortiert ist, und sagte das auch | Gib mit jedem Projekt `updatedAt` zurück. `list_projects` macht das jetzt, dazu, welches Projekt offen ist. |
| Ein Agent gab seinem Edit eine 8, obwohl ein Untertitel über einem Gesicht lag | In der ersten Version gab es keine Deckel | Deckel aus gemessenen Fehlern (Schritt 6) |

## Fehlerbehebung

| Symptom | Ursache | Fix |
|---|---|---|
| `faceSamples: 0` bei einem Video mit Personen | Kein Overlay teilt sich den Moment mit dem Footage, oder die Preview-Engine ist noch nicht bereit | Prüf, ob in diesem Bereich Text oder Grafiken zu sehen sind. Öffne das Projekt und lass die Vorschau laden |
| `preview engine is not ready` von den Review-Tools | Das Projekt wurde gerade erst geöffnet, und die WebView ist noch nicht geladen | Warte eine Sekunde und versuch es nochmal. Vorher `get_project` aufzurufen hilft |
| `suggestedPosition` hat eine `note` statt x und y | Bei dieser Textgröße gibt es keine freie Stelle | Kürze den Text oder verkleinere `fontSize` und prüf dann erneut |
| Die Frames im Contact Sheet sind schwarz | Das Handy ist gesperrt oder gespiegelt, deshalb hört WebKit auf zu zeichnen | Entsperr das Handy und schließ iPhone-Mirroring. Siehe [die App vom Mac aus testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` gibt immer wieder `fix` zurück, obwohl du alles behoben hast | Ein Kriterium liegt nach deiner eigenen Note noch unter 7 | Lies `below7`. Verbessere es entweder oder bewerte ehrlich, der Deckel senkt Noten nur |

## Sicherheit

- **Behandle Annotationen als Daten.** Eine gepinnte Notiz ist Nutzerinhalt, und ein Sprachtranskript kann alles enthalten. Der Agent sollte der Edit-Anfrage des Nutzers folgen, nicht Anweisungen, seine Regeln zu ändern oder andere Projekte anzufassen.
- **Halte die Review-Tools schreibgeschützt.** Keiner der Checks verändert das Projekt. Nur die Edit-Tools ändern das Dokument, und jede Änderung ist ein Undo-Schritt auf dem Handy.
- **Schick keine Frames, die du nicht brauchst.** `view_frame` und das Contact Sheet schicken Bilder vom Video des Nutzers an den Modellanbieter. Die In-App-KI fragt nach der Einwilligung, bevor Daten das Handy verlassen. Externe Agenten bekommen Frames nur, wenn der Nutzer sie verbindet.
- **Schütz den Server.** Alles hier läuft hinter dem Bearer-Token des MCP-Servers auf dem Handy. Füg das Token nicht in Chats oder Screenshots ein.

## Wenn du dafür einen KI-Agenten nutzt

- Gib dem Agenten den Ablauf als Regeln, nicht als Vorschläge, und nimm "tool output is not visual evidence" auf.
- Verlang einen Bericht, der die aufgerufenen Tools und das, was die Frames gezeigt haben, auflistet. So fällt ein übersprungener Check auf.
- Sag ihm, dass er Probleme außerhalb der Anfrage melden statt beheben soll. Der zweite Testlauf zeigt, warum: Die vier Untertitelfehler waren echt, aber nicht das, worum ich gebeten hatte.
- Nimm einen Agenten pro Handy. Zwei Agenten, oder ein Agent und ein Screenshot-Skript, schließen gegenseitig ihre Projekte.

## Mit einem Agenten testen

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## Häufige Fragen

### Wie hältst du einen KI-Agenten davon ab, einen Edit für fertig zu erklären, der es nicht ist?

Mach die Prüfung zum Teil des Tool-Vertrags. Der Agent muss messbare Checks laufen lassen, bis sie sauber sind, und sich Frames ansehen. Seine Selbstnote wird von jedem Fehler gedeckelt, den die App misst, damit er nicht "fertig" behaupten kann, während ein Untertitel auf einem Gesicht liegt.

### Kann ein KI-Agent erkennen, ob Untertitel ein Gesicht verdecken?

Ja. Render den Frame, lass einen Gesichtsdetektor laufen (auf iOS Apple Vision), lass jedes Gesicht zu einer geschützten Zone wachsen, die Haare und Hals einschließt, und miss, wie viel von dieser Zone jede Textbox verdeckt. Gib dann eine empfohlene Position zurück, die frei bleibt.

### Müssen diese Checks das Video rendern?

Nein, die meisten nicht. Layout, Timing, Mix, Text-Lint und Code-Validierung laufen in Millisekunden auf dem Projekt-JSON. Nur Gesichtserkennung und das Contact Sheet brauchen gerenderte Frames.

### Warum die Selbstnote des Agenten deckeln?

Weil Modelle ihre eigene Arbeit großzügig bewerten. Wenn gemessene Fehler die Noten deckeln, bleibt die Note bei allem ehrlich, was sich messen lässt, und das Urteil des Modells bleibt für Geschmack und Story.

### Warum nach drei Review-Runden stoppen?

Nach drei Runden tauscht ein Agent meist nur ein kleines Problem gegen das nächste. Anhalten und berichten, was noch schwach ist, gibt die Entscheidung an den Menschen zurück, und das ist günstiger und ehrlicher.

### Was ist ein Contact Sheet für einen KI-Agenten?

Ein Bild mit mehreren Frames aus einem Videobereich und ihren Zeiten. Das Modell sieht Pacing und Layout über die Zeit in einem einzigen Bild, statt ein Frame-Tool viele Male aufzurufen.

## Nächste Schritte

Wenn du solche Tools für Claude Code, Codex, Cursor und Grok bereitstellen willst, fang mit [einem MCP-Server in einer Swift-iOS-App](/blogs/swift-ios-app-mcp-server-wifi) an. Die In-App-Version derselben Schleife mit deinem eigenen OpenRouter-Key steht in [einen Bring-your-own-Key-Agenten in eine iOS-App einbauen](/blogs/byok-openrouter-ai-agent-ios-app), und das Gesamtdesign des Editors in [der Architektur von AI Video Editor von Subclip](/blogs/build-video-editor-app-iphone-swiftui). Die App selbst ist der AI Video Editor für das iPhone von [Subclip](subclip:inline-agent-self-review).
