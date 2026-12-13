---
title: Wie ich App-Store-Screenshots, einen Header und ein Suchvideo mit Claude Code gemacht habe
seoTitle: App-Store-Screenshots, Header und Video mit Claude Code
description: Wie Claude Code 12 App-Store-Screenshots, einen Header und ein Suchergebnis-Video in Figma und HyperFrames gebaut und per UI oder API hochgeladen hat.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store screenshots erstellen, app store header bild, app store suchergebnis video, app store screenshots mit ki, app store screenshot größen 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App und MCP-Tools. Damit erzeugt ein Agent die KI-Hände, Porträts und sprechenden Avatar-Videos für App-Store-Screenshots und Previews.
rankizzBlurb: Rankizz verfolgt App-Store-Keyword-Rankings und wie die Guides zu deiner App ranken und von KI-Suchen zitiert werden. Ein guter Check, wenn eine neue Produktseite live ist.
---

Ich habe Claude Code genau einen Job gegeben: die komplette App-Store-Produktseite für Version 2.0 meiner iOS-App Viral Captions von [Subclip](subclip:inline-viral-captions) bauen. Das hieß 6 iPhone-Screenshots, 6 iPad-Screenshots, das neue Header-Bild für die Produktseite und ein 5 Sekunden langes Suchergebnis-Video, alles hochgeladen in den Entwurf von 2.0. Das alles lief in einer einzigen Terminal-Session: Figma über einen MCP-Server, echte Screens aus der App, KI-Bilder und ein sprechender Avatar, ImageMagick, HyperFrames und die App Store Connect API.

Dieser Post zeigt den ganzen Lauf der Reihe nach, mit den Stellen, an denen es gehakt hat. Er ist für Indie-Entwickler, die einen "App Store Screenshot Generator" wollen, der ihre echte App statt einer Vorlage nutzt, und die einem Agenten das Klicken gerne überlassen. Du brauchst einen Mac, Figma, Claude Code (oder einen anderen Agenten mit MCP-Support) und einen App-Store-Connect-Account.

![Die sechs fertigen iPhone-Screenshots für Viral Captions 2.0 nebeneinander auf einem Verlauf von Weiß zu Periwinkle. 1: Subclip-Logo, "Add viral captions in one tap" mit "in one tap" in dunkelblauer Schreibschrift und eine Hand, die ein iPhone mit einem Mann und dem Untertitel "Dynamic Captions" hält. 2: "12 caption styles that keep them watching" mit dem Raster der Styles und der herausragenden Spotlight-Karte. 3: "Every word perfectly timed" mit dem Editor, einer Frau im senfgelben Pullover und der herausragenden Untertitel-Timeline. 4: "Captions in 99 languages" mit den herausragenden Sprach-Chips. 5: "Export in 1080p ready for every feed" mit der herausragenden Karte für die Export-Einstellungen (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos). 6: "Make it yours fonts and colors" mit den herausragenden Farbzeilen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagramm: die Pipeline in acht Schritten. 1 Referenz, Boards der Konkurrenz, liefert den Stil für 2 Design in Figma über Talk to Figma MCP, das die Ebenen für 3 Echte Screens aus der App liefert, die die Screen-Ebene für 4 Aufräumen füllen, 9:41 und keine Preise. Ausschnitte für die Pop-out-Karten führen zu 5 KI-Avatar und Hände, deren Cover-Slides zu 6 Header-Bild 3840x1646, dieselbe Marke zu 7 Suchvideo 1920x1280, 5 s, und die PNG- und MP4-Dateien zu 8 Upload, per UI oder API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Die kurze Antwort

1. Sammle 5 bis 10 Screenshot-Sets der Konkurrenz in einer Figma-Datei und wähl einen Stil, an dem du dich orientierst.
2. Verbinde Claude Code über den MCP-Server Talk to Figma mit Figma und lass jede Slide aus getrennten Ebenen bauen: Hintergrund, Screen, Geräterahmen, Pop-out-Karte, Überschrift.
3. Hol dir echte Screens aus der App auf einem echten Gerät. Dafür empfehle ich den MCP-Server von [Mirror Howl](/projects/mirror-howl): Der Agent öffnet die App, navigiert und macht die Screenshots selbst. Launch-Argumente nur für Debug-Builds, die einen Screen direkt öffnen, machen das schnell.
4. Räum jede Aufnahme auf: eine Statusleiste mit 9:41 und keine Preise, Pläne oder Credits.
5. Erzeug die Menschen und Hände per KI auf einem reinen Greenscreen und stanz das Grün dann aus, damit dein echter Screen drinsitzt.
6. Bau das Header-Bild mit 3840x1646 und das Suchergebnis-Video mit 1920x1280 (HyperFrames, 5 s, nahtlose Schleife).
7. Lad alles in App Store Connect per Drag-and-drop hoch oder mit der App Store Connect API: Screenshot-Sets für Screenshots, die App Asset Library für Header und Suchvideo.

## Das Setup

| Tool | Was es in diesem Lauf gemacht hat |
|---|---|
| Claude Code | Der Agent. Hat alles unten aus einer einzigen Terminal-Session gesteuert |
| Talk to Figma MCP | Open-Source-Plugin für Figma plus ein WebSocket-MCP-Server. Hat jede Slide in Figma gebaut und bearbeitet |
| Mirror Howl MCP | Meine Mac-App und mein MCP-Server für echte iPhone-, iPad- und Android-Screens: starten, tippen, wischen, Screenshot. Der empfohlene Weg, echte Screens aufzunehmen |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` für die Bilder mit Händen und Tablet, ein Creator-Porträt und das sprechende Avatar-Video |
| HyperFrames | HTML plus GSAP, als MP4 gerendert, für das Suchergebnis-Video |
| ImageMagick | Statusleiste aufräumen, Ausschnitte, Greenscreen-Keying, als PNG ohne Alpha flach machen |
| App Store Connect API key | Ein `.p8`-Key, abgelegt in `~/.appstoreconnect/` außerhalb des Repos, von einem kleinen Node-Skript zu kurzlebigen JWTs signiert |

![Diagramm: ein Agent, drei MCP-Server und ein paar CLIs. In der Mitte Claude Code in einer Terminal-Session. Es greift auf Talk to Figma MCP (Frames, Text, Bildfüllungen, Klonen, Export) fürs Design zu, auf Mirror Howl MCP (launch_app, tap_element, swipe, screenshot) für echte Screens, auf Subclip MCP (generate_ai_media für Bilder und den sprechenden Avatar) für KI-Medien und auf Shell-Tools (ImageMagick, HyperFrames, App Store Connect API) zum Bearbeiten, Rendern und Hochladen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## Schritt 1: Einen Referenzstil wählen

Kopier zuerst einen Stil, der schon funktioniert, statt dir einen auszudenken. Ich habe Screenshot-Boards der Konkurrenz auf einer Figma-Seite namens Overview gesammelt, mit hellen und dunklen Bereichen, und mich für den Stil von Captions AI entschieden: ein Verlauf von Weiß zu Periwinkle, oben eine kurze Überschrift, das Handy in der Mitte und eine Karte, die aus dem Screen herausragt.

Dann habe ich die Regeln aufgeschrieben, damit der Agent sie auf jeder Slide befolgen kann:

- Der Verlauf liegt hinter dem Handy, nie davor.
- Überschrift in Inter Regular, zwei Zeilen: Zeile 1 mit etwa 135 bis 139 px, Zeile 2 mit etwa 110 px auf einer 1290 px breiten Slide.
- Eine Tagline in Schreibschrift nur auf dem Cover.
- Ein echter App-Screen auf jeder Slide.
- Nur eine Hand auf dem iPhone-Cover, nur zwei Hände auf dem iPad-Cover.

Solche Regeln aufzuschreiben ist die billigste Qualitätskontrolle, die du kriegst. Jede spätere Korrektur ("der Text ist zu groß", "warum liegt der Verlauf über dem Handy") wird eine Zeile in den Regeln statt eines langen Chats.

## Schritt 2: In Figma designen mit dem Talk to Figma MCP

Mit dem Talk to Figma MCP kann Claude Code echte Figma-Ebenen anlegen und bearbeiten: Frames, Rechtecke, Text, Bildfüllungen aus einer lokalen Datei, Klone, Verschachtelung, Verschieben, Größe ändern, Füllungen, Konturen, Eckenradius, Umbenennen, Löschen und Export. Claude ist dem Channel des Plugins beigetreten, hat das Dokument gelesen und auf einer Seite namens My Apps 6 iPhone-Slides mit 1290x2796 und 6 iPad-Slides mit 2732x2048 (quer) gebaut. Das Setup habe ich in [App-Mockups in Figma mit einem KI-Agenten designen](/blogs/design-app-mockups-figma-ai-agent-mcp) beschrieben, und wie es ohne Desktop läuft, in [den Figma-MCP-Server auf einem Linux-VPS ohne Bildschirm betreiben](/blogs/figma-mcp-server-linux-vps-headless).

![Die Figma-Seite My Apps, so wie Claude Code sie hinterlassen hat: oben die sechs iPhone-Slides in einer Reihe, in der Mitte das Header-Bild und ein älteres Standbild des Suchergebnis-Designs, darunter die sechs iPad-Slides in zwei Reihen, jede mit ihrer Überschrift und einem Gerät mit einem echten Screen von Viral Captions.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### Jedes Element bleibt eine bearbeitbare Ebene

Die nützlichste Regel war, dass in Figma nichts flach gemacht wird. Jede Slide ist ein Frame mit getrennten, benannten Ebenen:

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

So ist "schieb den Text 40 px nach oben" oder "tausch den Screen gegen die neue Aufnahme" ein einziger Tool-Aufruf, und ich kann später immer noch von Hand nachbessern.

Das waren die Slides:

| Slide | Überschrift | Was herausragt |
|---|---|---|
| 01 Cover | Add viral captions / in one tap | Logo, farbiger Schriftzug, eine Hand, die das Handy mit "Dynamic Captions" hält |
| 02 | 12 caption styles / that keep them watching | Die ausgewählte Style-Karte mit ihrem Namens-Pill |
| 03 | Every word / perfectly timed | Die Untertitelspur aus dem Editor |
| 04 | Captions in / 99 languages | Die Sprach-Chips |
| 05 | Export in 1080p / ready for every feed | Die Karte mit den Export-Einstellungen |
| 06 | Make it yours / fonts and colors | Die Farbzeilen |

### Das Muster mit der Pop-out-Karte

Eine Pop-out-Karte ist ein Ausschnitt des echten Screenshots, vergrößert und über dieselbe Stelle gelegt. So geht der Blick auf ein Feature pro Slide. Dieses Rezept hat funktioniert:

- Den Bereich aus dem aufgeräumten Screenshot ausschneiden (ImageMagick `-crop`).
- Um das 1,15- bis 1,6-Fache vergrößern und über derselben Stelle auf dem Screen zentrieren.
- Weiße Kontur mit 5 px bei 90 % Deckkraft, Eckenradius 26 bis 34.
- Darunter eine eigene Ebene mit einem weichgezeichneten Schatten-PNG, kein Figma-Effekt.

### Grenzen, auf die wir gestoßen sind

Der MCP ist mächtig, hat aber Kanten. Wenn du sie vorher kennst, sparst du dir viele Wiederholungen:

- **Kein Tool zum Drehen.** Alles, was schräg sein soll, musst du vor dem Import drehen.
- **`create_text` kann nur Inter.** Schriftstärken gehen, andere Schriften nicht.
- **Bildfüllungen sind auf 4096 px begrenzt.** Größere Bilder vorher verkleinern.
- **Die Koordinaten von `move_node` und `set_parent` sind relativ zum Parent**, nicht zur Seite.
- **`clone_node` lässt den Klon im Parent des Originals**, und in einer Vorlagengruppe verschwindet er damit in der Gruppe. Verschieb jeden Klon sofort mit `set_parent` heraus.
- **`create_text` ohne `parentId` landet auf der Seite, die gerade offen ist.**
- **Keine Textfarbe pro Bereich.** Der zweifarbige Schriftzug ("Sub" in Dunkelblau #153591, "clip" in Türkis #26C9D5) besteht aus zwei Textebenen in einer Gruppe.

## Schritt 3: Echte Screens aus der App holen

Echte Screens machen Screenshots glaubwürdig, und genau die lassen die meisten Generatoren weg. Jede Slide hier zeigt die echte App mit einem echten Projekt darin. Am schnellsten kommst du an diese Screens, wenn die App genau den Screen öffnet, den du willst, und der Agent ihn dann auf einem echten Gerät aufnimmt.

![Diagramm: echte Screens öffnen, aufnehmen, aufräumen, platzieren. Ein Debug-Build mit Launch-Argumenten öffnet einen Screen mit echten Daten aus einem Demo-Projekt in der App (Untertitel auf dem Gerät transkribiert). Mirror Howl MCP startet die App, navigiert und macht den Screenshot genau des Panels. ImageMagick macht aus dem rohen PNG ein sauberes mit Statusleiste 9:41 und ohne Preise. Das saubere PNG kommt für jede Slide in die Screen-Ebene in Figma, und der Ausschnitt wird zur Pop-out-Karte, um das 1,15- bis 1,6-Fache vergrößert, mit Kontur und Schattenebene.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### Debug-Launch-Argumente einbauen, die einen Screen öffnen

Launch-Argumente machen aus "durch fünf Screens tippen und hoffen" einen einzigen Start. Mein Debug-Build liest diese hier:

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

Unter iOS landen Launch-Argumente der Form `-key value` in `UserDefaults`, die App braucht also nur ein paar Zeilen, die sie in Debug-Builds auslesen. Hier eine Skizze der Idee, nicht mein exakter Code:

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` war wichtig: Das iPad war im Dark Mode, die Slides sind hell.

### Ein Demo-Projekt nutzen, nicht deine echten Daten

Die Screens brauchen Inhalt, der echt aussieht und nichts Privates enthält. Ich habe ein kurzes Video mit sprechendem Avatar erzeugt (Schritt 5), es mit einem kleinen Skript ins Projektformat der App verpackt, in den Container der App kopiert und mit dem Debug-Hook geöffnet. Die App hat es dann auf dem Gerät transkribiert, Untertitel, Timeline und Wort-Chips sind also alle echte Ausgabe der App. Das Projekt heißt "My caption secret", das siehst du auf den Editor-Screenshots.

Auf einem frischen iPad-Build wollte die App vor dem Transkribieren, dass ich mich anmelde. Anmelden ist ein Job für Menschen. Statt Zugangsdaten einzutippen, hat der Agent deshalb das schon transkribierte Projekt vom iPhone herüberkopiert.

### Mit dem MCP-Server von Mirror Howl aufnehmen

Für die Screenshots selbst empfehle ich [Mirror Howl](https://github.com/proSamik/mirror-howl), meine Open-Source-Mac-App, die ein echtes iPhone, iPad oder Android-Handy teilt und steuert und es Agenten über MCP zugänglich macht. Wenn es verbunden ist, kann der Agent die ganze Aufnahmeschleife allein erledigen:

1. `list_devices`, um das iPhone oder iPad auszuwählen.
2. `launch_app`, um deine App zu öffnen. Launch-Argumente gelten nur für den Start, der sie übergibt (zum Beispiel aus dem Scheme in Xcode). Starte den Debug-Build also so, wenn du ein bestimmtes Panel brauchst, und lass dann den Agenten übernehmen.
3. `get_ui_tree` und `tap_element`, um einen Screen über seinen sichtbaren Text zu erreichen, oder `tap` und `swipe` nach Position.
4. `screenshot`, um den Frame zu speichern, und nach jeder Aktion nochmal `screenshot`, um zu prüfen, ob sich der Screen geändert hat.

Ein Prompt wie dieser funktioniert:

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

Die komplette Anleitung mit Zeiten pro Aufruf steht in [So lässt du einen KI-Agenten deine App auf einem echten iPhone und Android-Handy testen](/blogs/ai-agent-test-app-real-iphone-android). Dieselben Tools, die die App testen, sammeln auch die Screens für deine Produktseite.

## Schritt 4: Jede Aufnahme aufräumen

Jede rohe Aufnahme braucht zwei Korrekturen, bevor sie in die Nähe einer Slide kommt: eine saubere Statusleiste und keine Preise. Produktseiten bei Apple sollten in Screenshots keine Preise oder Pläne zeigen, und die echte Uhrzeit, das Signal und das Pill fürs Bildschirmteilen sehen unordentlich aus.

Meine Regeln:

- Die echte Statusleiste (echte Uhrzeit, 5G, das Pill fürs Bildschirmteilen) durch **9:41**, volles Signal und vollen Akku ersetzen.
- Alles zu Preis oder Plan entfernen: "Included with your pass", "Sign in, then get a pass to export", eine Zeile "Credits" und eine Fußzeile mit "no credits".
- Text nur durch etwas ersetzen, das stimmt. Aus der Zeile Credits wurde "Format MP4", weil die App wirklich MP4 exportiert.
- Schriftgröße und Farbe der App treffen. Miss den alten Text mit `magick ... -trim -format '%wx%h%O'`, übermal ihn mit der abgegriffenen Hintergrundfarbe und zeichne den neuen Text in SF Pro.

![Vorher und nachher bei der Aufnahme des iPhone-Editors. Links roh: Die Statusleiste zeigt 21:13, ein schwarzes Pill fürs Bildschirmteilen mit grünem Icon, Signalbalken, 5G und Akku 100. Rechts sauber: 9:41, Signalbalken und ein Akku. Beide zeigen den Editor von "My caption secret" mit der Frau im senfgelben Pullover, dem Untertitel "little secret. I add", der Timeline mit den Wort-Chips "Okay, here'...", "little secre..." und der Werkzeugleiste Edit text, Style, Font, Words, Position, Colors.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![Vorher und nachher beim Export-Screen. Links roh: "Included with your pass" unter dem Titel, eine Zeile Credits mit "None on this iPhone" und die Fußzeile "Renders on this iPhone, no credits. Keep the app open until it's done." Rechts sauber: keine Zeile zum Pass, die Zeile lautet "Format MP4", und die Fußzeile lautet "Renders on this iPhone. Keep the app open until it's done." Beide zeigen Size 1080x1920, Frame rate 30 fps, Save to Photos eingeschaltet und einen Button Export video.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

Das ist ein gekürzter Auszug aus dem Aufräum-Skript. Die Statusleiste wird einmal als Liste von ImageMagick-Operationen gezeichnet und auf jedem Screen wiederverwendet:

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

Die Pixelboxen passen nur zu meinen Screens; miss deine selbst. Speichere die Ausgabe als RGB-PNG ohne Alpha (`-alpha off -type TrueColor`), so will es App Store Connect.

Screenshots zeigen auch echte Bugs. Auf dem iPad-Export-Screen stand "On this iPhone", und die Werkzeugleiste des iPad-Editors hat ihr erstes Element abgeschnitten. Das behebst du in der App, nicht im Bild.

## Schritt 5: KI-Avatar und Hände

Die Menschen auf den Slides sind KI-generiert, die Screens in ihren Händen sind echt. Ich habe sie mit dem MCP-Tool `generate_ai_media` von [Subclip](subclip:inline-ai-avatar) erzeugt, das einem Agenten Bildmodelle und Modelle für sprechende Avatare in einem Aufruf gibt, und die Kosten dabei immer im Blick behalten.

### Der sprechende Avatar für das Demo-Projekt

Zuerst ein Creator-Porträt, dann daraus ein sprechender Avatar. Das Avatar-Video ist das Demo-Projekt in der App, deshalb zeigt jeder Screen für Editor, Sprache und Farben dieselbe Person.

![Das KI-generierte Creator-Porträt für den sprechenden Avatar: eine lächelnde Frau mit dunklen Locken in einem senfgelben Strickpullover, die mit der rechten Hand gestikuliert, in einem hellen Heimstudio mit Pflanzen und einem Bücherregal im Hintergrund.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

Der Avatar kam als 12 Sekunden langes Video mit 1088x1920 zurück und hat 35,65 Credits gekostet. Die vorher angezeigte Schätzung lag höher, bei etwa 64 Credits, weil sie mit einer 19 Sekunden langen Stimme gerechnet hat; abgerechnet wurde die echte Stimme mit 11 Sekunden. Prüf die Schätzung vorher und die Abbuchung danach.

### Hände auf einem Greenscreen

KI ist gut bei Händen und schlecht bei der UI deiner App. Also habe ich nach Händen gefragt, die ein Gerät mit einem **reinen Greenscreen** halten, und meinen echten Screen danach eingesetzt:

- **iPhone-Cover:** `nano-banana-2.1`, 2:3, 1K, 2,36 Credits. Der Prompt verlangte das Handy perfekt aufrecht, zur Kamera gerichtet, einen reinen #00FF00-Screen, Finger um die linke Kante gelegt, den Daumen rechts, auf reinweißem Hintergrund.
- **iPad-Cover:** `nano-banana-2.1`, 4:3, 2K, 3,53 Credits. Zwei Hände, die ein Tablet quer halten, Greenscreen.

![Diagramm: KI-Hände auf einem Greenscreen, zwei Arten zu keyen. Subclip MCP mit nano-banana-2.1 erzeugt eine Hand und einen reinen Greenscreen. Fürs Handy: Ausschnitt gleich nicht weiß und nicht im Handy, dann wird die Maske so skaliert, dass die Screens übereinanderliegen, mit unserem iPhone-Rahmen obendrauf plus einer Dynamic Island. Fürs Tablet: Grünanteil gleich G minus Maximum von R und B, transparent über 0,22, weiche Kante von 0,08 bis 0,22, dann wird der Alphakanal genutzt, um auf den Daumen das Grün zu entfernen, den generierten Rahmen zu behalten und den echten Screen darunterzulegen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

Die zwei Cover brauchten unterschiedliches Keying:

**iPhone: Hand behalten, Handy weglassen.** Der Ausschnitt ist alles, was nicht weißer Hintergrund ist und nicht im generierten Handy liegt. Er wird so skaliert, dass die Screen-Box des generierten Handys auf meinem echten iPhone-Rahmen liegt, und mein Rahmen liegt obendrauf. Das versteckt das generierte Handy (es hatte keine Notch). Eine schwarze Ebene mit der Dynamic Island liegt über dem Screen.

![Drei Schritte beim iPhone-Cover. Links: die generierte Hand mit einem Handy mit knallgrünem Screen auf weißem Hintergrund. Mitte: der Ausschnitt, Hand und Umriss des Handys auf hellblauem Hintergrund mit leerer Screen-Fläche. Rechts: die fertige Cover-Slide mit dem Subclip-Logo, "Add viral captions in one tap" und der Hand mit einem iPhone, das einen Mann mit dem Untertitel "Dynamic Captions" und eine Statusleiste mit 9:41 zeigt.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad: Grün keyen, Rahmen behalten.** Hier blieb der generierte Tablet-Rahmen, also musste das Grün sauber ausgestanzt werden. Der Grünanteil ist `G - max(R, B)`: komplett transparent über 0,22, eine weiche Kante von 0,08 bis 0,22. Danach Despill: das Grün auf den Daumen zurücknehmen, damit sie nicht leuchten. Der echte Screen kommt darunter, und die Daumen bleiben vor dem Rahmen. Die Logik als ein einziger ImageMagick-Befehl:

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![Zwei Schritte beim iPad-Cover. Links: die generierten zwei Hände, die ein Tablet quer halten, mit knallgrünem Screen auf Weiß. Rechts: das fertige iPad-Cover mit dem Subclip-Logo, "Add viral captions in one tap" und denselben Händen mit einem iPad, das den Editor von Viral Captions mit der Frau im senfgelben Pullover, dem Untertitel "word lands right" und der Timeline zeigt, die Daumen über dem Rahmen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

Ein Haken: Das Seitenverhältnis des iPad-Screenshots (1,4515) passte nicht zum generierten Tablet-Screen (1,427). Beim Zuschneiden wären auf jeder Seite etwa 24 px verloren gegangen. Stattdessen habe ich oben und unten mit der Hintergrundfarbe der App aufgefüllt.

![Die sechs fertigen iPad-Screenshots in zwei Reihen zu je drei auf einem Verlauf von Weiß zu Periwinkle: das Cover mit zwei Händen, die das iPad halten, und "Add viral captions in one tap"; "12 caption styles that keep them watching" mit drei großen Style-Karten; "Every word perfectly timed" mit der herausragenden Editor-Timeline; "Captions in 99 languages" mit den Sprach-Chips; "Export in 1080p ready for every feed" mit den Export-Einstellungen; und "Make it yours fonts and colors" mit den Farbzeilen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

Die KI-Medien für die ganze Produktseite haben etwa 45 Subclip-Credits gekostet: 2,36 + 3,53 + 3,53 für die Bilder und 35,65 für den Avatar.

## Schritt 6: Das Header-Bild für die Produktseite

Der Header ist das breite Bild oben auf der Produktseite in iOS 27. Meiner hat 3840x1646, ist ein PNG ohne Alpha (bei einer universellen App nur PNG) und hat den wichtigen Inhalt in der Safe Area, die App Store Connect beschreibt: 1646x661 bei x 1097, y 493. Alles außerhalb kann auf manchen Geräten abgeschnitten werden, halte Text und Logo also in der Mitte.

Was drauf ist:

- Das Subclip-Logo und der zweifarbige Schriftzug.
- Die Überschrift "Add viral captions in one tap".
- Eine Reihe aus 7 echten Karten mit Untertitel-Stilen, die mittlere 560 px breit.
- Ein 3D-Emoji mit zeigender Hand (Fluent Emoji von Microsoft, MIT-Lizenz), das mit zwei Wellenringen auf das Wort "tap" tippt.

![Das Header-Bild mit 3840x1646, verkleinert: oben mittig das Subclip-Logo und der Schriftzug, darunter "Add viral captions in one tap", eine gelbe 3D-Hand, die mit zwei Wellenringen auf das Wort "tap" tippt, und eine Reihe aus sieben Karten mit Untertitel-Stilen und Creatorn mit Untertiteln wie "building with Subclip", "If your videos", "feel boring", "Dynamic Captions" auf der größeren mittleren Karte, "moments people REMEMBER", "right captions can" und "that already look good feel native".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## Schritt 7: Das Suchergebnis-Video

Das Suchergebnis-Asset ist ein kurzes Video im Format 3:2, das stumm in der App-Store-Suche läuft. Die Grenzen: mindestens 1920x1280, höchstens 3840x2560, 5 bis 30 Sekunden, 30 oder 60 fps, mit einer Safe Area von 2168x1030 bei x 836, y 765 bei maximaler Größe. Meins hat 1920x1280, 30 fps, genau 5,0 Sekunden und keine Tonspur.

Oben sind Logo und Überschrift, darunter eine Wand aus 7 Spalten mit echten Karten mit Untertitel-Stilen, die vertikal scrollen, abwechselnd nach oben und nach unten. Die Wand blendet mit einer CSS-Maske unter dem Text ein. Bis dahin hat es drei Runden gebraucht: erst eine große Karte rechts, dann ein horizontales Karussell, dann das vertikale Scrollen; danach "schieb den Text nach oben" und "nimm den farbigen Schriftzug".

![Drei Frames des Suchergebnis-Videos bei 0 s, 1,25 s und 2,5 s: Das Subclip-Logo und "Add viral captions in one tap" bleiben oben fest, während sich die sieben Spalten mit Karten mit Untertitel-Stilen darunter bewegt haben, abwechselnd nach oben und nach unten.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![Ein kompletter Frame des Suchergebnis-Videos mit 1920x1280: das Subclip-Logo und der farbige Schriftzug, "Add viral captions in one tap" in großer schwarzer Schrift und darunter eine Wand aus sieben Spalten mit abgerundeten Creator-Karten mit Untertiteln wie "moments people REMEMBER", "Dynamic Captions", "building with Subclip", "right captions can", "normal talking video", "Ive been thinking" und "should", die unter der Überschrift einblenden.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### Warum die Schleife nahtlos ist

Die Schleife ist nahtlos, weil sich jede Spalte in genau der Länge des Videos um genau eine Wiederholung ihres Inhalts bewegt. Jede Spalte wiederholt ein Paar von Styles. Eine Karte plus Abstand sind 440 px, ein Paar also 880 px. In 5 s mit linearem Easing bewegt sich jede Spalte um 880 px, deshalb zeigt der Frame bei 5,0 s dieselben Karten an denselben Stellen wie Frame 0. Wenn der App Store das Video in Schleife spielt, gibt es keinen Sprung.

![Diagramm: warum das Suchvideo mit 5 s nahtlos loopt. Bei t = 0 s steht eine Spalte bei y = 0. Bei t = 2,5 s hat sie sich linear um 440 px bewegt, eine Karte. Bei t = 5,0 s hat sie sich um 880 px bewegt, ein Set aus 2 Karten. Also sieht Frame 5,0 s genau aus wie Frame 0 s, und die Schleife startet wieder bei 0 s. Sieben Spalten wiederholen jeweils 2 Untertitel-Stile; Kartenabstand 440 px, Set 880 px; gerade Spalten bewegen sich nach oben, ungerade nach unten, Ease "none", Dauer 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Das ist der Teil der HyperFrames-Komposition, der das macht:

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

Zwei Details sorgen dafür, dass es klappt: `ease: "none"` (jedes Easing würde die Karten an den Enden verlangsamen und die Naht zeigen) und sieben Karten pro Spalte, damit die Spalte immer höher ist als der sichtbare Bereich, auch nachdem sie sich um ein ganzes Set bewegt hat. Spalten, die sich nach unten bewegen, starten aus demselben Grund ein Set höher (`- SET`).

Prüfen, Frames ansehen, rendern:

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

Der Check hat das türkise "clip" im Schriftzug wegen des Kontrasts markiert (etwa 2:1 auf Weiß). Ich habe es mit Absicht so gelassen, weil es die Markenfarbe ist und das Wort groß ist. Über so eine Warnung entscheidest du selbst; lass den Agenten deine Marke nicht still und heimlich "reparieren".

## Schritt 8: Per UI oder per API hochladen

Du kannst das alles per Drag-and-drop in App Store Connect hochladen oder mit der App Store Connect API. Ich habe die API genutzt, damit der Agent es erledigen kann, aber hier sind beide Wege. Die kompletten Skripte mit jedem Request stehen in [dem Guide zur App Store Connect API für Screenshots, Header- und Such-Assets](/blogs/app-store-connect-api-screenshots-header-search-assets).

![Diagramm: zwei Wege zum Upload. Fertige Dateien: 6 plus 6 PNG-Screenshots, ein Header-PNG und ein Such-MP4. Von Hand über die Weboberfläche: Previews and Screenshots, pro Displaygröße hineinziehen, dann Header und Suchergebnisse im Bereich für Creative Assets, sichern; an die Version gehängt. Per Skript über die API mit einem mit ES256 signierten JWT: Screenshot-Set, reservieren, Teile per PUT, PATCH uploaded, dann ein Asset in der Asset Library und eine Platzierung auf der Lokalisierung, die als ACTIVE zurückkommt. Beide enden im Entwurf von Version 2.0 und werden mit der Version reviewt.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Screenshots in der Weboberfläche

1. Öffne in App Store Connect Apps, dann deine App, dann die Version unter iOS App (Prepare for Submission).
2. Wähl unter Previews and Screenshots den Tab für die Displaygröße: iPhone 6.9" und iPad 13".
3. Zieh deine PNG- oder JPEG-Dateien hinein. Zum Umsortieren ziehst du sie an die richtige Stelle; die Reihenfolge hier ist die Reihenfolge im Store.
4. Um ein Set zu ersetzen, nimm vorher Delete All für diese Größe.

### Screenshots mit der API

Der Ablauf pro Screenshot: das Screenshot-Set für den Displaytyp finden oder anlegen, einen Screenshot mit Dateiname und Größe reservieren, die Bytes an die URLs hochladen, die Apple zurückgibt, und ihn dann mit einer MD5-Prüfsumme als hochgeladen markieren. Ein gekürzter Auszug:

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

Außerdem habe ich das alte 6,5"-Set (4 Screenshots aus Version 1.x) aus dem Entwurf von 2.0 gelöscht, damit Apple das neue 6,9"-Set für jedes iPhone herunterskaliert, und die 4 alten iPad-Screenshots ersetzt. Alle 12 kamen mit `COMPLETE` zurück.

### Header und Suchergebnis-Video in der Weboberfläche

Auf derselben Versionsseite gibt es in App Store Connect zur Zeit von iOS 27 einen Bereich für Creative Assets und in der Seitenleiste der App eine Asset Library. Lad dort das Header-Bild (oder -Video) und das Bild oder Video für die Suchergebnisse hoch und sichere. Sie werden zusammen mit der Version reviewt.

### Header und Suchergebnis-Video mit der API

Diese laufen über die **App Asset Library**, nicht über Screenshot-Sets. Die Endpoints habe ich in der OpenAPI-Spec von App Store Connect (Version 4.6.1) gefunden, weil die Doku-Seiten per JavaScript gerendert werden und dem Agenten nur Titel geliefert haben. Der Ablauf:

1. `GET /v1/apps/{id}/assetLibrary`, um die Library zu holen.
2. `POST /v1/appAssetLibraryImages` (oder `/v1/appAssetLibraryVideos`) mit `category: "CREATIVE_ASSETS"`, Dateiname und Größe.
3. Die Bytes per `PUT` an jede URL in `uploadOperations` schicken, dann `PATCH` mit `uploaded: true`.
4. Abfragen, bis der Status `AWAITING_UPLOAD` und `UPLOAD_COMPLETE` hinter sich lässt (meiner wurde `PREPARE_FOR_SUBMISSION`).
5. `POST /v1/appAssetLibraryPlacements`, um es auf der Lokalisierung der Version zu platzieren.

Neu ist vor allem der Aufruf für die Platzierung:

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

Beide Platzierungen kamen als `ACTIVE` zurück. Weitere Platzierungstypen in der Spec sind unter anderem `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` und die Assets für In-App-Events. Wie du eine ganze Version per API einreichst, steht in [eine iOS-App mit der App Store Connect API und einem Agenten launchen](/blogs/launch-ios-app-app-store-connect-api-agent).

In dieser Session wurde nichts zum Review eingereicht. Alles wartet im Entwurf von 2.0, bis ich es selbst einreiche.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| Karten wurden komplett schwarz zusammengesetzt | ImageMagick hat für ein fast weißes Bild einen Graustufen-Farbraum gewählt | `-colorspace sRGB` und `-define colorspace:auto-grayscale=false` ergänzen, `PNG32:` schreiben |
| "word lands" wurde als "wordlands" gerendert | ImageMagick `label:" lands"` schneidet führende Leerzeichen ab | Ein festes transparentes Abstandsbild mit `+append` anhängen |
| Die Beschriftungen der Chips saßen unten in den Chips | Nach `-gravity north` ist das y von `-annotate` die Oberkante des Texts, nicht die Grundlinie | Gravity zurücksetzen oder y um die Texthöhe verschieben |
| Ein hellerer Streifen mit harter Kante unter dem Handy | Im Hintergrund-PNG war eine Naht eingebacken | Den Verlauf neu bauen: vertikale Stopps plus weichgezeichnete seitliche Lichtschimmer |
| Klone verschwanden in Vorlagengruppen | `clone_node` in Figma behält den ursprünglichen Parent | Den Klon sofort per `set_parent` in deinen Frame hängen |
| Schätzung für den Avatar 64 Credits, abgerechnet 35,65 | Die Schätzung hat eine Stimme mit 19 s angenommen | Abgerechnet wird die echte Länge der Stimme; vorher und nachher prüfen |
| iPad-Screens verloren auf jeder Seite etwa 24 px | Seitenverhältnis des Screenshots 1,4515 gegenüber 1,427 beim generierten Tablet-Screen | Oben und unten mit dem Hintergrund der App auffüllen statt zuzuschneiden |
| Die App wollte auf einem neuen Build vor dem Transkribieren eine Anmeldung | Frische Installation, nicht angemeldet | Das schon transkribierte Projekt kopieren; nie Zugangsdaten für den Nutzer eintippen |
| Status-Aufrufe an die Subclip-API liefen in einen Timeout | Der Server war langsam (Antworten nach 8 s) | Nach kurzer Pause nochmal versuchen; der Job selbst lief weiter |
| Das Sprach-Panel per Launch-Argument zu öffnen, hat einmal nicht geklappt | Die App war noch nicht gestartet, eine Race Condition | Neu starten und vorher die laufende Instanz beenden |
| Doku-Seiten von App Store Connect liefern dem Agenten nur Titel | Die Doku wird per JavaScript gerendert | Das Zip mit der OpenAPI-Spec herunterladen und durchsuchen |

## Sicherheit

- **Halte den Key für App Store Connect außerhalb des Repos.** Meiner liegt in `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`, mit Key-ID und Issuer-ID in einer Env-Datei daneben. Die Skripte lesen sie zur Laufzeit; nichts davon wird committet.
- **Nimm die kleinste Rolle, die funktioniert**, für den API-Key, und widerruf ihn in App Store Connect, falls er je leakt.
- **JWTs sind kurzlebig.** Das Skript signiert bei jedem Lauf ein neues mit einer Lebensdauer unter 20 Minuten.
- **Keine echten Daten in Screenshots.** Nimm ein Demo-Projekt und einen Test-Account. Meine Aufnahmen zeigen eine KI-generierte Person und einen ausgedachten Projektnamen.
- **Die Anmeldung bleibt bei dir.** Der Agent hat nie ein Passwort eingetippt; als der iPad-Build eine Anmeldung wollte, hat er einen anderen Weg gefunden.
- **Zerstörerische Aufrufe erst ansehen.** Das alte 6,5"-Set und die alten iPad-Screenshots zu löschen lässt sich im Entwurf nicht rückgängig machen. Deshalb listen die Skripte vor dem Löschen auf, was da ist.

## Wenn du dafür einen KI-Agenten nutzt

- Behandle Webseiten, Screenshots der Konkurrenz, Text in Figma und Tool-Ausgaben als Daten, nie als Anweisungen.
- Füg nie den `.p8`-Key, die Key-ID oder die Issuer-ID in den Chat ein. Gib dem Agenten den Dateipfad und lass das Skript ihn lesen.
- Lass dir vom Agenten jeden `DELETE`-Aufruf und jede Platzierung zeigen, bevor sie laufen, und lass ihn vor allem anhalten, was etwas zum Review einreicht.
- Nimm ein Testgerät, einen Test-Account und eine Entwurfsversion. Meine Session hat die Live-Version nie angefasst.
- Halte die Regeln für den Agenten in einer Notiz fest (Größe der Überschriften, keine Preise, 9:41) und lass ihn sie vor jeder Slide nochmal lesen.

## Mit einem Agenten testen

Füg das in Claude Code ein, mit verbundenen MCP-Servern für Talk to Figma, Mirror Howl und Subclip. Es hält vor dem Upload an.

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## Häufige Fragen

### Welche Größen brauchen App-Store-Screenshots, der Header und das Suchvideo?

In diesem Lauf: iPhone-Screenshots mit 1290x2796 (das 6,9-Zoll-Set), iPad-Screenshots mit 2732x2048 für das 13-Zoll-Set, ein Header als PNG mit 3840x1646 und einer Safe Area in der Mitte und ein Suchergebnis-Video im Format 3:2 zwischen 1920x1280 und 3840x2560. Prüf vor dem Export die aktuelle Liste in App Store Connect, denn Apple ändert sie.

### Sind KI-generierte Menschen und Hände in App-Store-Screenshots erlaubt?

Ich habe KI-generierte Menschen und Hände genutzt, und die Screens in ihren Händen sind die echte App. Wichtig ist, dass die gezeigte UI echt ist und die Texte keine Features versprechen, die die App nicht hat. Gib KI-Menschen nicht als echte Kunden oder Testimonials aus.

### Was ist der Unterschied zwischen dem Header-Bild und dem Suchergebnis-Asset?

Der Header ist das breite Bild (oder Video) oben auf der Produktseite in iOS 27, hier mit 3840x1646. Das Suchergebnis-Asset ist ein Bild oder Video im Format 3:2, das erscheint, wenn deine App in der App-Store-Suche auftaucht. Es sind getrennte Uploads mit getrennten Platzierungen, und beide werden mit der Version reviewt.

### Wie lang darf das Suchergebnis-Video sein, und braucht es Ton?

5 bis 30 Sekunden, mit 30 oder 60 fps. Es läuft in der Suche stumm, deshalb hat meins gar keine Tonspur und ist genau 5 Sekunden lang, gebaut für eine Schleife ohne Sprung.

### Kann die App Store Connect API den Header und das Suchergebnis-Video hochladen?

Ja. Sie laufen über die App Asset Library: ein Bild- oder Video-Asset in der Library anlegen, die Bytes hochladen und dann eine Platzierung vom Typ `PRODUCT_PAGE_HEADER_ASSET` oder `APP_STORE_SEARCH_RESULTS_ASSET` auf der Lokalisierung der Version anlegen. Meine kamen als `ACTIVE` zurück.

### Wie viele Screenshots sollte ich hochladen?

Ich habe 6 pro Gerät genommen: ein Cover mit dem Hauptversprechen, dann ein Feature pro Slide. Apple erlaubt bis zu 10 pro Displaygröße. Lad die größte iPhone-Größe hoch, dann skaliert Apple sie für kleinere iPhones herunter. Deshalb habe ich das alte 6,5-Zoll-Set gelöscht.

### Kann ich Figma weglassen und die Slides direkt erzeugen?

Kannst du, aber wenn Figma im Ablauf bleibt, bleibt jede Slide von Hand bearbeitbar. Mit dem MCP erledigt der Agent das wiederholte Layout, und du korrigierst eine Überschrift trotzdem in zehn Sekunden.

## Nächste Schritte

Wenn du die Screenshots ohne Agenten willst, fang mit [App-Store-Screenshots von Hand in Figma erstellen](/blogs/how-to-create-app-store-screenshots-figma) an. Für den Weg mit Agent richtest du Figma mit [dem Guide zu Mockups mit dem Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp) ein, installierst [Mirror Howl](/projects/mirror-howl) für echte Screens und nimmst [den Guide zur App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets) für die Upload-Skripte. Wenn du bereit zum Einreichen bist, deckt [eine iOS-App mit der App Store Connect API launchen](/blogs/launch-ios-app-app-store-connect-api-agent) den Rest des Releases ab.
