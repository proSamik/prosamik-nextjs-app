---
title: App-Mockups in Figma mit einem KI-Agenten designen (Talk to Figma MCP)
seoTitle: App-Mockups in Figma mit KI-Agent designen (MCP)
description: Lass Claude Code iPhone-Mockups in Figma designen, mit dem Talk to Figma MCP: Channels, Sections, Bild-Fills, Selbstcheck per Export, Sub-Agents, Plugin-Grenzen
category: MCP-Server
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, ki figma mockups erstellen, figma mcp design, claude code figma, figma mcp set_image_fill, figma mcp bild exportieren, app onboarding mockup ki, figma mcp grenzen, ki agent ui design figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip ist der KI-Videoeditor, für den diese Mockups entstanden sind. Die iPhone-App und Viral Captions nutzen die Screens, die ein Agent in Figma gebaut hat.
rankizzBlurb: Rankizz zeigt dir, ob deine Figma- und KI-Design-Guides in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Ein KI-Agent kann echte App-Screens in Figma designen: Frames, Texte, Bilder und Flows, die du öffnen, bearbeiten und an einen Entwickler übergeben kannst. Nach diesem Guide weißt du, wie du das mit Claude Code und dem kostenlosen Talk to Figma MCP-Server aufsetzt, wie du verhinderst, dass der Agent eine gemeinsame Datei zerlegt, wie er seine Arbeit selbst prüft und wo das Plugin an seine Grenzen kommt.

Ich schreibe das aus zwei Design-Jobs in der Figma-Datei für meine iPhone-Apps. Claude Code hat den Onboarding-Flow für AI Video Editor by Subclip gebaut, später hat ein Sub-Agent 16 Screens für Viral Captions v2 designt. Beide Jobs gingen durch mehrere Korrekturrunden, und genau die waren der nützlichste Teil. Deshalb steht alles unten.

![The Viral Captions v2 section in Figma, built by an AI agent: eight onboarding screens on the top row (welcome, where you post, caption style, spoken language, your look, sign in, paywall, Photos primer) and the core app on the bottom row (home, import, captions editor, export on iPhone, cloud render and done), each with a one-line caption above it.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Warum überhaupt mit einem Agenten designen

- **Tempo bei den langweiligen Teilen.** Zwölf einheitliche iPhone-Frames mit echten Texten, echten Preisen und echten Zuständen waren ein Sub-Agent-Lauf, nicht ein Tag Rechtecke schieben.
- **Das Design bleibt editierbar.** Anders als bei einem Bildgenerator bekommst du Figma-Layer. Ein Wort ändern oder ein Bild tauschen mache ich selbst.
- **Der Agent kennt den Code.** Er hat vor dem Zeichnen die SwiftUI-Dateien und die Preisliste der App gelesen, die Mockups passen also zu dem, was die App kann.
- **Das Review läuft dort, wo ich sowieso arbeite.** Jede Variante, jeder Flow und jede Icon-Runde landete in derselben Figma-Datei, und ich habe sie dort freigegeben oder verworfen, bevor sich am Code etwas geändert hat.

Der Haken: Der Geschmack des Agenten ist generisch, bis du ihn korrigierst, und das Plugin hat echte Grenzen (Schriften, Effekte, Dateiverwaltung). Plane Review-Runden ein.

## Die kurze Antwort

1. Installiere den Talk to Figma MCP-Server samt Figma-Plugin ([mein kostenloser Fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), füge den Server mit `claude mcp add -s user` zu Claude Code hinzu und starte das Plugin in einer schlanken Design-Datei.
2. Gib dem Agenten den Channel-Namen des Plugins und sag ihm, dass er zuerst `join_channel` aufrufen soll.
3. Sag ihm genau, wo er arbeiten darf: eine neue Section an fester Position, und welche bestehenden Sections er nie verschieben darf.
4. Lass ihn Frames mit `create_frame`, `create_text` und `set_image_fill` bauen (nimmt einen lokalen Dateipfad), mit echten Assets, auf die du ihn verweist.
5. Lass ihn jeden Frame mit `export_node_as_image` exportieren und das PNG ansehen, bevor er Bericht erstattet.
6. Prüf in Figma, schreib deine Korrekturen als Regeln auf und starte die nächste Runde.

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Agent | Claude Code auf macOS, dazu Sub-Agents für lange Design-Jobs |
| MCP-Server | Talk to Figma ([mein kostenloser Fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) von [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), läuft mit Bun), stdio, User-Scope |
| Figma | Figma-Desktop-App, Plugin läuft in der Datei |
| Datei | Eine Design-Datei mit Sections pro Projekt, am Ende rund 20.000 px hoch |
| Frames | iPhone 393 x 852 |
| Assets | App-Logos, echte Caption-Preset-Thumbnails, als PNG gerenderte Markenicons |

## Schritt 1: Agent mit Figma verbinden

Das Setup von Talk to Figma besteht aus drei Teilen: einem MCP-Server, den der Agent startet, einem kleinen WebSocket-Relay und einem Figma-Plugin, das Befehle in der offenen Datei ausführt. Das Plugin zeigt beim Verbinden einen Channel-Namen an, und der Agent muss diesem Channel beitreten, bevor er irgendetwas anderes aufruft.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Dann in der Agent-Session:

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

Der Channel-Name ändert sich bei jedem Neustart des Plugins. Wenn nach dem erneuten Öffnen des Plugins Aufrufe mit `Request to Figma timed out` scheitern, hängt der Agent noch am alten Channel. Gib ihm den neuen Namen. Zu Scopes und zur Kontrolle, ob der Server geladen wurde, siehe [MCP-Server zu Claude Code hinzufügen](/blogs/claude-mcp-add-claude-code-scopes). Wenn du Figma und das Plugin rund um die Uhr auf einem Server laufen lassen willst, schau dir [das Headless-Setup für Figma MCP](/blogs/figma-mcp-server-linux-vps-headless) an.

## Schritt 2: Mit einer schlanken Datei starten, nicht mit einem Template-Haufen

Mein erster Versuch lief in einer Kopie einer Community-Datei mit über 500 App-Store-Screenshot-Templates. Der Agent hat mit `get_node_info` die Details eines großen Template-Frames angefordert, und das Plugin ist eingefroren. Danach lief sogar `get_pages` in einen Timeout, und erneutes Beitreten zum Channel half nicht.

Die Lösung war eine neue, leere Design-Datei und ein neu gestartetes Plugin. Danach lief alles schnell. Zwei Lehren daraus:

- **Halte die Arbeitsdatei schlank.** Schwere verschachtelte Instanzen machen Lesezugriffe so langsam, dass das Plugin hängt. Kopiere nur die Frames, die du brauchst.
- **Lass den Agenten nie große Nodes blind lesen.** Erst `get_document_info`, dann `get_node_info` auf kleine, gezielte Nodes.

Das Plugin kann außerdem keine Dateien anlegen oder umbenennen. Der Agent hat eine neue Datei geöffnet, indem er die Figma-App auf meinem Mac bedient hat, und mich später gebeten, die Datei von Hand umzubenennen.

## Schritt 3: Gib dem Agenten eine Section und eine Sperrliste

Auf einem gemeinsamen Board ist die wichtigste Anweisung, wo er nicht hinfassen darf. Jedes Briefing, das ich ab dem ersten Tag geschrieben habe, begann so:

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

Die Regel stammt aus einem echten Vorfall. Ein Agent hat der Section „App icon options“ eine Icon-Reihe hinzugefügt, die Section wuchs über andere Frames und wurde per Code verschoben, um Platz zu schaffen. Ich habe sie dann von Hand dorthin gezogen, wo ich sie haben wollte, und Claude gesagt, es soll sich das merken. Daraus wurde eine gespeicherte Memory-Regel: **Zeilen innerhalb einer vom Nutzer platzierten Section anhängen und nur ihre Höhe vergrößern, nie `move_node` darauf aufrufen**. Spätere Agenten haben die Regel gelesen und die Section vergrößert statt verschoben.

## Schritt 4: Mit echten Assets bauen

Das Plugin kann Frames, Rechtecke, Texte und Sections erstellen, Füllungen, Konturen, Eckenradius, Auto Layout und Padding setzen und einen Node mit einem Bild füllen. Letzteres macht Mockups erst glaubwürdig. `set_image_fill` nimmt einen lokalen Dateipfad, der Agent kann also jedes PNG oder JPG von der Platte einsetzen:

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

Der Sub-Agent, der Viral Captions v2 designt hat, hat jeden Screen so gebaut:

1. `create_frame` für den 393 x 852 großen Screen innerhalb der Section.
2. `create_frame` oder `create_rectangle` als Kinder mit `parentId`, für Karten, Buttons und Bildplätze.
3. `create_text` für jedes Label, mit echtem Text.
4. `set_image_fill` für Fotos, Logos und Icons.
5. `clone_node` auf einem fertigen Screen als Startpunkt für den nächsten, damit Ränder und Typo-Skala konsistent bleiben.

**Icons müssen Bilder sein.** In Figma gibt es keine SF Symbols, und das Plugin kann kein SVG importieren. Der Sub-Agent hat Markenlogos von simple-icons und UI-Icons von Lucide geholt (beide offen lizenziert), sie mit Headless Chrome zu PNG gerendert und damit kleine Frames gefüllt. Das Google-G und das Apple-Logo auf den Anmelde-Buttons sind genauso entstanden.

![Three Viral Captions v2 onboarding screens from the Figma file: the welcome screen with three 9:16 caption preset cards, the Subclip logo and the headline "Captions people stop for."; the "Where do you post?" screen with a compact two-column grid of real TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook and Snapchat marks; and the "Pick your caption style" screen with six real preset thumbnails such as Bold Clean, Spotlight and Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Schritt 5: Lass den Agenten seine Frames selbst prüfen

Tool-Ergebnisse sagen nur, dass ein Node erstellt wurde. Ob er gut aussieht, sagen sie nicht. Jedes Briefing von mir endet mit dieser Regel:

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

Damit sind echte Probleme aufgefallen. Auf dem ersten Editor-Screen zeigte der Export, dass die Labels der Tool-Leiste den Home-Indikator berührten und am unteren Rand des Video-Stills ein Streifen eingebrannter Text zu sehen war. In einem anderen Durchgang hatte ein Screen still und leise die Kinder seiner Chip-Leiste und der Tastatur verloren, und nur der Export zeigte die leeren Container. Der Agent hat sie neu gebaut.

Eine Figma-Eigenheit solltest du kennen. Nach einem neuen `set_image_fill` auf demselben Node hat Figma weiter das alte Bild gerendert, obwohl das Plugin einen neuen Image-Hash meldete. Ein anderer Node mit demselben Hash zeigte das neue Bild. Geholfen hat, ein frisches Rechteck zu füllen, es auf denselben Layer-Index zu setzen und das veraltete zu löschen.

## Schritt 6: Flows als verzweigtes Board zeichnen

Fürs Onboarding reicht eine Reihe von Screens nicht. Ich wollte sehen, was nach jeder Auswahl passiert. Echte Connectors gibt es nur in FigJam, deshalb scheiterte `set_default_connector` mit „No connector found in the current page“. Der Agent hat Pfeile als dünne 4-px-Frames gezeichnet, mit Textlabels für jede Auswahl („Subclip AI“, „Claude / ChatGPT“, „Own API key“, „Not now“).

![Diagram in Figma of the AI Video Editor onboarding as a branching flow: welcome, what will you make, permissions and "How should AI edit for you?" in a row, then three labelled branches. Subclip AI goes straight to the home screen; Claude or ChatGPT goes to a connect screen, the pass screen, sign-in and an email code; own API key goes to a key screen and then home. The email field is blurred.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

In der ersten Version schwebte über jeder Linie das Wort „arrow“. Figma zeigt den Namen eines Frames auf dem Canvas an, und jeder Pfeil-Frame hieß „arrow“. Nachdem ich die Namen geleert hatte, war das Board sauber.

Das Board hat auch das Produkt verändert. Beim Anblick der Verzweigungen ist mir klar geworden, dass die Anmeldung nicht direkt nach den Berechtigungen kommen sollte und dass die Wahl von Subclip AI direkt in den Editor führen muss, mit den Pass- und E-Mail-Screens erst beim ersten gesendeten Prompt. Diese Entscheidung hätte ich aus einer Liste von Screens nie getroffen.

## Editierbare Layer oder gerenderte Screens

Einmal habe ich 24 Screens in dunklem und hellem Theme verlangt. Rund 2.000 Layer über Plugin-Aufrufe zu bauen war nicht machbar, also hat der Agent die Screens in einem HTML-Kit gebaut, mit Headless Chrome zu PNG gerendert und als Bild-Fills platziert. Das ging schnell, aber die Frames waren flache Bilder.

| Ansatz | Gut für | Schwach bei |
|---|---|---|
| Editierbare Layer über das Plugin | Finale Screens, die du in Figma nachbearbeitest, Übergabe | Langsam bei Dutzenden komplexer Screens; wenige Schriften und Effekte |
| HTML-Kit zu PNG gerendert, in Figma platziert | Viele Screens, zwei Themes aus einem Farb-Token, schnelle Exploration | Du kannst in Figma kein Wort ändern; HTML anpassen und neu rendern |

Meine Regel heute: mit gerenderten Screens erkunden, dann die gewählte Richtung als editierbare Layer bauen.

## Meine Korrekturen als Regeln

Das sind die Korrekturen aus beiden Jobs. Sie stehen inzwischen in jedem Design-Briefing, weil Agenten diese Fehler wiederholen.

| Was der Agent gemacht hat | Was ich gesagt habe | Die Regel |
|---|---|---|
| Standbilder von mir aus meinem Testvideo als „Creator“ in jedem Frame benutzt | Nimm nicht mein Bild | Keine privaten Fotos. Echte Produkt-Assets oder klar lizenzierte bzw. generierte Personen nehmen |
| Auf generische Stockfotos gewechselt, dann auf generierte Avatare | Nimm unsere echten Caption-Preset-Thumbnails | Die eigenen Assets des Produkts bevorzugen, sie zeigen das echte Feature |
| Plattform-Logos als einfache Glyphen gezeichnet | Die Logos sind falsch, schlechtes Design | Echte Markenlogos als Bilder rendern |
| Labels im Stil „Subclip AI · Claude · Own key“ geschrieben | Nimm die Punkte zwischen den Wörtern raus, das sieht nach KI aus | Keine Mittelpunkte als Trenner; Zeilenumbrüche, Kommas oder einzelne Chips nehmen |
| Die Plattform-Auswahl über eine lange Liste verteilt | Mach das insgesamt kompakter | Zweispaltige Raster und enge Abstände für Auswahllisten |
| Gleich auf dem ersten Screen ein Pass-Badge gezeigt | Zeig den Pass nicht am Eingangstor | Keine Paywall und keine Anmeldung, bevor der Nutzer etwas getan hat |
| Ein Platzhalter-Logo benutzt | Nimm das richtige Subclip-Logo | Nur echte Logo-Dateien |

Den letzten Schwung hat der Sub-Agent umgesetzt, indem er alle 176 Textnodes nach Mittelpunkten durchsucht, jeden Bild-Fill mit meinen Fotos ersetzt und jeden Frame neu exportiert hat. Außerdem hat er seine eigenen Ermessensentscheidungen gemeldet („Recommended“ beim 30-Day Pass, erfundene Beispielzahlen wie „260 credits“), was das Review beschleunigt hat.

## Grenzen des Plugins

| Grenze | Was passiert | Workaround |
|---|---|---|
| Schriften | Alles kam in Inter heraus; das Plugin konnte keine andere Familie wählen | Besondere Schriften über Bilder zeigen (die Preset-Thumbnails trugen die Serif-Stile) |
| Verläufe, Blur, Rotation | Über die Tools nicht verfügbar | Flache Füllungen oder den Effekt als PNG rendern |
| Eckenradius pro Ecke | In diesem Plugin-Build nicht unterstützt | Einheitlicher Radius; einen übergeordneten Frame die Ecken beschneiden lassen |
| Connectors | Nur in FigJam | Dünne Frames als Linien, Textlabels, leere Frame-Namen |
| Dateien | Kann keine Dateien anlegen oder umbenennen | Von Hand machen oder die Figma-App steuern |
| Schwere Dateien | Große `get_node_info`-Reads können das Plugin einfrieren | In einer schlanken Datei arbeiten; Plugin neu starten und wieder beitreten |
| SVG-Import | Nein | SVG zu PNG rendern und `set_image_fill` benutzen |

## Nimm einen Sub-Agent für lange Design-Jobs

Das Design von Viral Captions v2 lief in einem Sub-Agent, während ich in der Haupt-Session an Anmelde-Code gearbeitet habe. So blieben hunderte Figma-Aufrufe aus meinem Haupt-Kontext draußen. Korrekturen kamen mitten im Lauf als Nachrichten bei ihm an, und er hat sie vor dem Bericht umgesetzt. Drei Dinge haben das möglich gemacht:

- **Ein vollständiges Briefing.** Der Channel, die Position der Section, die Sperrliste, die Produktfakten (Preise, die sich nicht ändern dürfen, die Markenfarben, die Spezifikation des Anmelde-Buttons), die Frame-Liste und die Asset-Pfade.
- **Selbstreview im Briefing.** Jeden Frame exportieren, ansehen, dann berichten.
- **Ein strukturierter Bericht.** Frame-IDs, was jeder zeigt, was sich nach den Korrekturen geändert hat und jede Ermessensentscheidung.

## Troubleshooting

| Symptom | Ursache | Fix |
|---|---|---|
| `Request to Figma timed out` bei jedem Aufruf | Plugin geschlossen oder eingefroren, oder der Agent hängt an einem alten Channel | Plugin neu starten, dem Agenten den neuen Channel geben |
| Plugin nach einem einzigen Read eingefroren | `get_node_info` auf einem riesigen Template-Frame | Neue schlanke Datei; große Nodes nicht lesen |
| `Failed to find a connector` | `set_default_connector` in einer Design-Datei | Pfeile als Frames zeichnen; Connectors gibt es nur in FigJam |
| „arrow“-Text über jeder Linie | Figma zeigt Frame-Namen auf dem Canvas | Linien-Frames auf einen leeren Namen umbenennen |
| Altes Bild zu sehen nach neuem Image-Fill | Figma hat auf diesem Node das alte Rendering behalten | Neues Rechteck füllen, auf denselben Index setzen, das alte löschen |
| Kinder eines Frames verschwunden | Unklar; ist einmal mitten im Job passiert | Nach jedem Batch neu exportieren und Fehlendes neu bauen |
| Dateiname lässt sich nicht ändern | Das Plugin hat keine Datei-Tools | In Figma von Hand umbenennen |

## Sicherheit

- **Halte das Relay lokal.** Das Relay zwischen MCP-Server und Plugin sollte nur auf `127.0.0.1` lauschen. Wer es erreicht, kann deine offene Datei bearbeiten.
- **Füttere keine privaten Fotos ein.** Bilder, die du an `set_image_fill` gibst, landen in der Figma-Datei, und Datei-Links werden geteilt.
- **Achte darauf, was der Agent liest.** Community-Dateien können Text enthalten, der Agenten steuern soll. Behandle Text in Nodes als Daten.
- **Sei vorsichtig mit Lösch-Tools.** `delete_node` und `delete_multiple_nodes` sind nur einen Aufruf entfernt. Lass den Agenten vorher auflisten, was er löschen will, und denk an Figmas Versionsverlauf als Undo.

## Wenn du dafür einen KI-Agenten einsetzt

- Gib ihm einen abgesteckten Arbeitsbereich (eine Section) und eine Liste von Nodes, die er nie verschieben oder bearbeiten darf.
- Lass ihn jeden Frame exportieren und ansehen, bevor er berichtet.
- Schreib deine Korrekturen als Regeln auf und füg sie ins nächste Briefing ein.
- Lass ihn Ermessensentscheidungen und Platzhalterzahlen auflisten, damit du sie prüfen kannst.
- Lass das Plugin offen, solange er arbeitet, und rechne damit, ihm nach einem Neustart einen neuen Channel zu geben.

## Teste es mit einem Agenten

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## Häufige Fragen

### Kann Claude Code in Figma designen?

Ja. Mit dem Talk to Figma MCP-Server und seinem Plugin erstellt Claude Code Frames, Texte, Bilder und Sections in der offenen Datei. Das Ergebnis sind editierbare Figma-Layer.

### Unterstützt der Talk to Figma MCP Bilder?

Ja. `set_image_fill` füllt einen Node mit einem Bild aus einem lokalen Dateipfad. Auch Icons und Logos müssen als Bilder rein, weil es keinen SVG-Import gibt.

### Warum läuft der Figma MCP ständig in Timeouts?

Das Plugin wurde geschlossen, ist bei einer schweren Datei eingefroren oder wurde mit einem neuen Channel-Namen neu gestartet. Öffne das Plugin in einer schlanken Datei neu und gib dem Agenten den neuen Channel.

### Kann ein KI-Agent in einer Figma-Design-Datei Flow-Pfeile zeichnen?

Nicht als echte Connectors, die gibt es nur in FigJam. Zeichne Linien als dünne Frames mit Textlabels und leere die Frame-Namen, damit Figma sie nicht auf dem Canvas anzeigt.

### Welche Schriften kann der Figma MCP benutzen?

In meinen Läufen nur Inter. Das Plugin konnte keine Schriftfamilie wählen, deshalb habe ich Stile, die andere Schriften brauchen, über Bilder gezeigt.

### Wie verhindere ich, dass ein KI-Agent mein Figma-Layout verschiebt?

Gib ihm eine neue Section zum Arbeiten und liste die Nodes auf, die er nie verschieben darf. Sag ihm, dass er die Höhe einer Section vergrößern soll, statt sie neu zu positionieren.

## Nächste Schritte

Für die Icon-Seite derselben Figma-Datei lies [App-Icon-Varianten mit Codex CLI erzeugen und in Figma prüfen](/blogs/generate-app-icon-codex-cli-figma). Wie du Figma für Agenten auf einem Server betreibst, steht im [Guide zum Headless-Figma-MCP-Server](/blogs/figma-mcp-server-linux-vps-headless), und für Store-Bilder gibt es [App-Store-Screenshots in Figma erstellen](/blogs/how-to-create-app-store-screenshots-figma). Die Screens hier sind für die iPhone-Apps von [Subclip](subclip:inline-figma-mockups).
