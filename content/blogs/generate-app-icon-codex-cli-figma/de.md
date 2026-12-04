---
title: App-Icon-Varianten mit Codex CLI generieren und in Figma auswählen
seoTitle: App-Icon mit Codex CLI generieren und in Figma prüfen
description: iOS-App-Icons mit codex exec und dem eingebauten Bild-Tool generieren, in Runden überarbeiten, in Figma vergleichen und den Favoriten in Xcode einbauen.
category: KI-Agenten
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: app icon mit ki erstellen
keywords: [app icon mit ki erstellen, codex cli bildgenerierung, codex exec image, app icon ideen ki, ios app icon 1024, ki app icon prompt, codex exec -i image, app icons in figma vergleichen, appiconset einzelne größe, app icon homescreen größe]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: Subclips AI Video Editor für das iPhone trägt das sitzende Pinguin-Icon aus diesem Beitrag, ausgewählt aus Runden von Codex-Varianten, die in Figma verglichen wurden.
rankizzBlurb: Rankizz zeigt dir, ob deine App- und KI-Tool-Guides bei Google ranken und von KI-Suchen zitiert werden. Mit Web-App, REST-API und MCP-Server.
---

Codex CLI kann aus einem schriftlichen Briefing und einem Referenzbild App-Icon-Varianten erzeugen, und ein Agent legt dir alle Varianten in Figma zum Vergleichen aus. Nach diesem Guide hast du einen wiederholbaren Ablauf: Briefing, Generieren mit `codex exec`, Prüfen in Figma, Favorit überarbeiten, in Homescreen-Größe testen, in Xcode einbauen.

Mit diesem Ablauf habe ich das Icon für AI Video Editor von Subclip gebaut. An einem Nachmittag sind Runden mit den Varianten A bis T entstanden: abstrakte Play-Zeichen, ein Pinguin-Maskottchen in vielen Posen, Variationen des "Sub"-Logos und am Ende ein Pinguin, der hinter einer geschwungenen Video-Timeline sitzt. Das ist das Icon, das die App heute hat. Claude Code hat Codex und Figma gesteuert, ich habe ausgewählt und korrigiert.

![Der Abschnitt "App icon options" in Figma: Reihen mit Icon-Kandidaten, von abstrakten Play-Zeichen und frühen Pinguinen mit Headset über Pinguine mit Play-Button oder "AI"-Dreieck, sechs "Sub"-Logo-Varianten, Ganzkörper-Pinguine mit dem Sub-Logo und Pinguine mit dem Editor auf dem Handy bis zu den sitzenden Pinguinen T1 bis T3 mit geschwungener Timeline, dazu ein T3W mit weißem Hintergrund und drei abgerundete 3D-Layer-Zeichen.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## Warum Varianten statt eines einzigen Icons

- **Du kannst kein Icon beschreiben, das du noch nicht gesehen hast.** Meine ersten Briefings waren vernünftig, und die Ergebnisse trotzdem falsch. Erst als ich zehn Varianten gleichzeitig vor mir hatte, wusste ich, was ich will ("das vierte, aber mit einem simplen Play-Button").
- **Änderungen kosten fast nichts.** Codex kann ein angehängtes Bild bearbeiten. "Derselbe Pinguin, weißer Hintergrund" ist also ein weiterer Lauf und kein neues Design.
- **Figma behält den Verlauf.** Jede Runde bleibt auf dem Board, ich konnte also zu einer Variante von vor drei Runden zurück (aus K wurden K2, K3 und dann die T-Serie).
- **Nichts geht ungesehen live.** Meine Regel für den Agenten: Varianten immer erst in Figma zeigen, bevor eine eingebaut wird.

## Kurzantwort

1. Schreib das Briefing in eine Datei (`BRIEF.md`): was gezeichnet werden soll, exakte Dateinamen, 1024 x 1024, randloses Quadrat, keine Transparenz und eine Liste mit verbotenen Dingen.
2. Starte `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`. Prompt vor `-i`, stdin geschlossen.
3. Prüf jede PNG mit `sips` (1024 breit, `hasAlpha: no`) und schau sie dir an.
4. Leg alle Varianten in einer Figma-Section als 450 x 450 Bild-Frames mit Beschriftung ab. Dafür nimmst du `set_image_fill` mit dem lokalen Pfad.
5. Wähl eine aus, überarbeite sie in einem weiteren Codex-Lauf mit dem angehängten Favoriten und prüf sie bei 60 bis 180 px.
6. Kopier den Gewinner nach `AppIcon.appiconset/AppIcon-1024.png` und bau neu.

## Womit ich das gemacht habe

| Posten | Wert |
|---|---|
| Bildgenerierung | Codex CLI 0.172 (`codex exec`), sein eingebautes Bildgenerierungs-Tool (für das eingebaute Tool ist kein `OPENAI_API_KEY` nötig) |
| Steuerung | Claude Code, das Codex im Hintergrund startet und die Ergebnisse in Figma ablegt |
| Figma | Talk to Figma MCP und Plugin, eine Section "App icon options" |
| App | SwiftUI-iPhone-App, Asset-Katalog mit einem einzigen App-Icon in 1024 x 1024 |
| Marke | Cyan `#26C9D6`, Navy `#153592`, Weiß und ein Pinguin-Maskottchen von der 404-Seite der Website |

## Schritt 1: Das Briefing als Datei schreiben

Lange Prompts auf der Kommandozeile brechen an Anführungszeichen und werden in Logs abgeschnitten. Deshalb habe ich das Briefing jeder Runde in eine Datei im Ausgabeordner geschrieben und Codex gesagt, es soll dieser Datei folgen. So sah die erste Pinguin-Runde aus (gekürzt):

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

Das hat Briefings gut gemacht:

- **Exakte Dateinamen**, damit der Agent darauf warten und die Dateien ohne Raten ablegen kann.
- **"Full-bleed square, no rounded corners, no transparency."** iOS maskiert die Ecken selbst, und App-Store-Icons dürfen keinen Alphakanal haben.
- **Eine "STRICT"-Liste mit verbotenen Dingen.** Jeder Punkt darauf ist eine Korrektur aus einer früheren Runde.
- **"Readable at 60px".** Das schiebt das Modell zu großen, einfachen Formen.
- **"Do not stop until the files exist".** Ohne den Satz hat ein Lauf manchmal aufgehört, nachdem er den Plan beschrieben hatte.

## Schritt 2: codex exec ohne die zwei Fallen starten

Dieser Befehl hat funktioniert. Du startest ihn im Ordner mit dem Briefing und dem Referenzbild:

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

Ich bin dabei in zwei Fallen getappt:

| Symptom | Ursache | Lösung |
|---|---|---|
| Codex beendet sich sofort mit `Reading prompt from stdin...` und `No prompt provided via stdin.` | `-i` nimmt eine Liste von Dateien (`-i, --image <FILE>...`). Bei `-i ref.png "prompt"` wurde der Prompt als zweites Bild gelesen, Codex hatte also keinen Prompt | Den Prompt vor `-i` setzen |
| Der Lauf hängt ewig nach `Reading additional input from stdin...`, es erscheinen keine Bilder | Im Hintergrund gestartet, wartete `codex exec` auf weitere Eingaben über stdin | stdin mit `< /dev/null` schließen |

Warte dann auf die Dateien, statt eine Zeit zu schätzen:

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

Du solltest für jede Datei `pixelWidth: 1024` und `hasAlpha: no` sehen. Hat ein Bild einen Alphakanal, lass es neu generieren, mit "no transparency", oder flache es auf die Hintergrundfarbe ab.

In den Logs standen außerdem MCP-Fehler beim Start von Codex (Server in meiner Codex-Konfiguration, die eine Anmeldung brauchen). Die Bildgenerierung haben sie nicht gestört, aber mit einer schlanken Codex-Konfiguration ist das Log leichter zu lesen.

## Schritt 3: Den Favoriten überarbeiten, statt neu anzufangen

Wenn ich eine Variante gewählt hatte, hing das nächste Briefing dieses Bild an und änderte nur eine Sache. So blieben Figur und Stil über die Runden stabil:

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

"Keep everything the same except" ist der entscheidende Satz. Hier meine Runden der Reihe nach, mit dem, was ich dazu gesagt habe:

| Runde | Was ausprobiert wurde | Mein Feedback |
|---|---|---|
| A bis D | Abstrakte Play-Zeichen und ein erstes Maskottchen | D war eine Weile eingebaut |
| I | Pinguin mit Headset | "Don't use headset" |
| K bis N | Pinguin mit Handy, Brille, Sprechblase, neuronalem Play-Button | "I like the 4th, but use a simple play button" |
| N2 bis N6 | Einfacher Play-Button, "AI" darin, zentriert, weißer und Verlaufshintergrund | "Penguin to the center, looking at the camera"; "use white background" |
| S1 bis S6 | Das "Sub"-Logo ohne Pinguin | "Show other options than the penguin" |
| P1 bis P3 | Ganzkörper-Pinguin mit dem Sub-Logo | Als Optionen behalten |
| K2, K3 | Zurück zu K, mit dem echten Editor auf dem Handy-Display | "Use this image but with our editor interface" |
| T1 bis T3 | Pinguin sitzt hinter einer geschwungenen Timeline, nach einem Thumbnail, das mir gefiel | T3 eingebaut |
| T3W | T3 auf Weiß | Als Option behalten |

Zwei Regeln sind daraus entstanden. Nie Sterne oder Funken benutzen, um "AI" zu zeigen (sie sehen aus wie bei jeder anderen KI-App). Und das Bild immer zeigen, bevor es in die App kommt.

## Schritt 4: Jede Runde in Figma auslegen

Ein Raster mit Varianten schlägt einen Ordner voller Dateien. Ich habe Claude Code jede Runde über den Talk to Figma MCP in eine Figma-Section legen lassen, eine Reihe pro Runde:

- 450 x 450 Frames im Abstand von 600 px, Reihen im Abstand von 700 px.
- Jeder Frame mit `set_image_fill` und einem lokalen `imagePath` gefüllt, ganz ohne Base64.
- Eine Beschriftung unter jedem Frame ("T3 Timeline, close crop") und ein Reihentitel ("Full penguin holding Sub logo"), Inter 28.
- Eckenradius bei den abstrakten Zeichen, um die iOS-Maske vorab zu sehen, bei den Pinguin-Bildern keiner.
- Nach jeder Reihe die Section mit Faktor 0,25 exportieren und anschauen.

Eine Regel ist wichtiger als das Layout: **Der Agent verschiebt die Section nie.** Ich habe sie von Hand platziert, neue Reihen kommen also unter die letzte, und die Section wird nur höher. Das habe ich gelernt, nachdem ein Agent sie einmal verschoben hatte. Wie der Agent in Figma allgemein arbeitet, steht in [App-Mockups in Figma mit einem KI-Agenten gestalten](/blogs/design-app-mockups-figma-ai-agent-mcp).

## Schritt 5: Das Icon in Homescreen-Größe prüfen

Ein Bild mit 1024 px versteckt Probleme, die bei 60 px auffallen. Das habe ich in der Session nicht geprüft. Den Vergleich unten habe ich beim Schreiben dieses Beitrags gemacht, mit ImageMagick und der iOS-artigen abgerundeten Maske:

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![Die letzten Kandidaten in 180, 120 und 60 Pixeln auf hellem und dunklem Hintergrund: K3 (Pinguin mit Handy), T1, T2, T3 (eingebaut) und T3W. Bei 60 Pixeln bleiben das Gesicht des Pinguins und die farbigen Timeline-Balken von T1 und T3 lesbar, während der Handy-Bildschirm in K3 zu Rauschen wird.](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

Das Bild zeigt: Die T-Designs behalten bei 60 px ein lesbares Gesicht und farbige Balken, während der Handy-Bildschirm in K3 zum Fleck wird. Bei T3 ist der Ausschnitt enger, das Gesicht ist am größten, deshalb wirkt es am besten. Der weiße Hintergrund von T3W verschwindet auf einem hellen Homescreen. Mach diesen Check, bevor du wählst, nicht danach.

## Schritt 6: Den Gewinner einbauen

Aktuelle Xcode-Versionen akzeptieren ein einziges App-Icon in 1024 x 1024 und erzeugen die kleineren Größen selbst. Meine `Contents.json` hat einen Eintrag:

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

Einbauen heißt kopieren, mit einem Backup des alten Icons:

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

Außerdem habe ich eine 256-px-Kopie in ein eigenes Image-Set gelegt (`sips -Z 256`), für das Logo im Header der App. So passt das Maskottchen in der App zum Homescreen. Bau neu und installier die App, dann erscheint das neue Icon auf dem Gerät. Tut es das nicht, lösch die App einmal vom Handy, denn der Homescreen cached Icons.

## Fehlersuche

| Symptom | Ursache | Lösung |
|---|---|---|
| `No prompt provided via stdin.` | Prompt steht nach `-i` und wird als Bild gelesen | Erst den Prompt, dann `-i file.png` |
| Lauf hängt bei `Reading additional input from stdin...` | stdin ist offen geblieben | `< /dev/null` anhängen |
| Weniger Dateien als verlangt | Der Lauf hat nach ein oder zwei Bildern aufgehört | "Do not stop until all N files exist" ergänzen und auf die Dateianzahl warten |
| `hasAlpha: yes` | Transparenter Hintergrund | "no transparency" verlangen oder auf die Hintergrundfarbe abflachen |
| Sterne oder Funken tauchen immer wieder auf | Der Standardweg des Modells, "AI" darzustellen | In jedem Briefing unter STRICT auflisten |
| Die Figur ändert sich von Runde zu Runde | Neuer Prompt ohne die Referenz | Den Favoriten mit `-i` anhängen und "keep everything the same except" sagen |
| Auf dem Handy erscheint noch das alte Icon | Icon-Cache des Homescreens | App löschen und neu installieren |

## Sicherheit

- **Häng keine privaten Bilder an ein Cloud-Modell.** Referenzen gehen an den Bilddienst. Nimm Marken-Assets, die dir gehören, keine Fotos von Personen.
- **Lass Logos anderer Firmen weg.** Meine Timeline-Idee kam von einem Thumbnail mit Logos von Editor-Marken. Im Briefing stand, dass nur das Layout übernommen werden soll. App Review und Markenrecht interessieren sich beide dafür.
- **Lass Codex in einer engen Sandbox laufen.** `-s workspace-write` mit `-C` auf den Icon-Ordner verhindert, dass es woanders schreibt. Nimm für Bildjobs keine Bypass-Flags.
- **Heb das vorherige Icon auf.** Mach vor jedem Einbau ein Backup, dann kommst du mit einem Kopierbefehl zurück.

## Wenn du dafür einen KI-Agenten nutzt

- Lass ihn das Briefing in eine Datei schreiben und dir die Datei zeigen, bevor er Codex startet.
- Er soll jede Variante in Figma ablegen und auf deine Wahl warten. Ein Icon einzubauen, das du nicht gesehen hast, verschwendet einen Build.
- Gib ihm in jeder Runde die Verbotsliste aus deinem bisherigen Feedback.
- Sag ihm, dass die Position der Figma-Section dir gehört, er also nur Reihen ergänzt und die Höhe wachsen lässt.
- Er soll Größe, Alpha und die 60-px-Vorschau prüfen, bevor er Bericht erstattet.

## Mit einem Agenten testen

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## Häufige Fragen

### Kann Codex CLI Bilder generieren?

Ja. `codex exec` kann das eingebaute Bildgenerierungs-Tool von Codex nutzen. In meinem Setup brauchte es keinen separaten API-Key, und es kann auch ein Bild bearbeiten, das du mit `-i` anhängst.

### Warum sagt codex exec "No prompt provided via stdin"?

Der Prompt stand nach `-i`. Dieses Flag nimmt eine Liste von Dateien, also wurde der Prompt als weiteres Bild gelesen. Setz den Prompt an den Anfang.

### Warum hängt codex exec in einem Skript?

Es wartet auf Eingaben über stdin. Häng `< /dev/null` an den Befehl, wenn du ihn im Hintergrund oder aus einem anderen Agenten startest.

### Welche Größe sollte ein KI-generiertes iOS-App-Icon haben?

1024 x 1024 Pixel, quadratisch, ohne abgerundete Ecken und ohne Transparenz. iOS legt die abgerundete Maske selbst darüber, und das aktuelle Xcode erzeugt die kleineren Größen aus dem einen Bild.

### Wie bespreche ich App-Icon-Varianten mit meinem Team?

Leg alle Varianten mit Beschriftung in einer Figma-Section ab, eine Reihe pro Runde. Das Team kann sie nebeneinander vergleichen und kommentieren, und der Verlauf der Runden bleibt sichtbar.

### Wie bekomme ich ein KI-Icon auf dem Homescreen gut lesbar?

Verlang große, einfache Formen, "readable at 60px". Dann schau dir das Icon vor der Wahl bei 60 bis 180 px mit abgerundeter Maske auf hellem und dunklem Hintergrund an.

## Nächste Schritte

Für den Rest der Designarbeit in derselben Datei lies [App-Mockups in Figma mit einem KI-Agenten gestalten](/blogs/design-app-mockups-figma-ai-agent-mcp). Wenn du Codex mit anderen Tools nutzen willst, schau in [einen MCP-Server zu Codex CLI hinzufügen](/blogs/codex-mcp-server-setup), und für Store-Bilder in [App-Store-Screenshots in Figma erstellen](/blogs/how-to-create-app-store-screenshots-figma). Der Pinguin lebt im AI Video Editor für das iPhone von [Subclip](subclip:inline-app-icon).
