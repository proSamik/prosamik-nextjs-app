---
title: Wie ich App-Store-Screenshots, einen Header und ein Suchvideo mit Claude Code gemacht habe
seoTitle: App-Store-Screenshots, Header und Video mit Claude Code
description: Wie Claude Code mit Figma und HyperFrames App-Store-Screenshots, Header-Videos und Suchergebnis-Videos für vier Apps gebaut und per API hochgeladen hat.
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store screenshots erstellen, app store header bild, app store suchergebnis video, app store screenshots mit ki, app store screenshot größen 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip ist ein KI-Videoeditor mit macOS-App und MCP-Tools. Damit erzeugt ein Agent die KI-Hände, Porträts und sprechenden Avatar-Videos für App-Store-Screenshots und Previews.
rankizzBlurb: Rankizz verfolgt App-Store-Keyword-Rankings und wie die Guides zu deiner App ranken und von KI-Suchen zitiert werden. Ein guter Check, wenn eine neue Produktseite live ist.
---

Ich habe Claude Code genau einen Job gegeben: die komplette App-Store-Produktseite für Version 2.0 meiner iOS-App Viral Captions von [Subclip](subclip:inline-viral-captions) bauen. Das hieß 6 iPhone-Screenshots, 6 iPad-Screenshots, das neue Header-Bild für die Produktseite und ein 5 Sekunden langes Suchergebnis-Video, alles hochgeladen in den Entwurf von 2.0. Das alles lief in einer einzigen Terminal-Session: Figma über einen MCP-Server, echte Screens aus der App, KI-Bilder und ein sprechender Avatar, ImageMagick, HyperFrames und die App Store Connect API. Danach habe ich dieselbe Pipeline für drei weitere Apps laufen lassen, AI Video Editor, Mirror Howl und Panda Stream, diesmal jeweils mit einem Header-Video und einem Suchergebnis-Video.

Dieser Post zeigt den ganzen Lauf der Reihe nach, mit den Stellen, an denen es gehakt hat. Er ist für Indie-Entwickler, die einen "App Store Screenshot Generator" wollen, der ihre echte App statt einer Vorlage nutzt, und die einem Agenten das Klicken gerne überlassen. Du brauchst einen Mac, Figma, Claude Code (oder einen anderen Agenten mit MCP-Support) und einen App-Store-Connect-Account.

![Die sechs fertigen iPhone-Screenshots für Viral Captions 2.0 nebeneinander auf einem Verlauf von Weiß zu Periwinkle. 1: Subclip-Logo, "Add viral captions in one tap" mit "in one tap" in dunkelblauer Schreibschrift und eine Hand, die ein iPhone mit einem Mann und dem Untertitel "Dynamic Captions" hält. 2: "12 caption styles that keep them watching" mit dem Raster der Styles und der herausragenden Spotlight-Karte. 3: "Every word perfectly timed" mit dem Editor, einer Frau im senfgelben Pullover und der herausragenden Untertitel-Timeline. 4: "Captions in 99 languages" mit den herausragenden Sprach-Chips. 5: "Export in 1080p ready for every feed" mit der herausragenden Karte für die Export-Einstellungen (Size 1080x1920, Frame rate 30 fps, Format MP4, Save to Photos). 6: "Make it yours fonts and colors" mit den herausragenden Farbzeilen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![Diagramm: die Pipeline in acht Schritten. 1 Referenz, Boards der Konkurrenz, liefert den Stil für 2 Design in Figma über Talk to Figma MCP, das die Ebenen für 3 Echte Screens aus der App liefert, die die Screen-Ebene für 4 Aufräumen füllen, 9:41 und keine Preise. Ausschnitte für die Pop-out-Karten führen zu 5 KI-Avatar und Hände, deren Cover-Slides zu 6 Header-Bild 3840x1646, dieselbe Marke zu 7 Suchvideo 1920x1280, 5 s, und die PNG- und MP4-Dateien zu 8 Upload, per UI oder API.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## Die kurze Antwort

1. Sammle 5 bis 10 Screenshot-Sets der Konkurrenz in einer Figma-Datei und wähl einen Stil, an dem du dich orientierst.
2. Verbinde Claude Code über den MCP-Server Talk to Figma mit Figma und lass jede Slide aus getrennten Ebenen bauen: Hintergrund, Screen, Geräterahmen, Pop-out-Karte, Überschrift.
3. Hol dir echte Screens aus der App auf einem echten Gerät. Dafür empfehle ich den MCP-Server von [Mirror Howl](/projects/mirror-howl) ([neuestes Release](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f)): Der Agent öffnet die App, navigiert und macht die Screenshots selbst. Launch-Argumente nur für Debug-Builds, die einen Screen direkt öffnen, machen das schnell.
4. Räum jede Aufnahme auf: eine Statusleiste mit 9:41 und keine Preise, Pläne oder Credits.
5. Erzeug die Menschen und Hände per KI auf einem reinen Greenscreen und stanz das Grün dann aus, damit dein echter Screen drinsitzt.
6. Bau den Header (3840x1646, etwa 6 s) und das Suchergebnis-Video (1920x1280, 5 s) in HyperFrames: Zeig, was die App erzeugt, nicht ihre UI, halte wichtigen Text in der Safe Box und lass jede Bewegung nahtlos loopen.
7. Lad alles in App Store Connect per Drag-and-drop hoch oder mit der App Store Connect API: Screenshot-Sets für Screenshots, die App Asset Library für Header und Suchvideo.

## Das Setup

| Tool | Was es in diesem Lauf gemacht hat |
|---|---|
| Claude Code | Der Agent. Hat alles unten aus einer einzigen Terminal-Session gesteuert |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | Open-Source-Plugin für Figma plus ein WebSocket-MCP-Server. Hat jede Slide in Figma gebaut und bearbeitet |
| Mirror Howl MCP | Meine Mac-App und mein MCP-Server für echte iPhone-, iPad- und Android-Screens: starten, tippen, wischen, Screenshot. Der empfohlene Weg, echte Screens aufzunehmen |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` für die Bilder mit Händen und Tablet, ein Creator-Porträt und das sprechende Avatar-Video |
| HyperFrames | HTML plus GSAP, Frame für Frame als MP4 gerendert, für die Header- und Suchergebnis-Videos |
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

Mit dem Talk to Figma MCP kann Claude Code echte Figma-Ebenen anlegen und bearbeiten: Frames, Rechtecke, Text, Bildfüllungen aus einer lokalen Datei, Klone, Verschachtelung, Verschieben, Größe ändern, Füllungen, Konturen, Eckenradius, Umbenennen, Löschen und Export. Claude ist dem Channel des Plugins beigetreten, hat das Dokument gelesen und auf einer Seite namens My Apps 6 iPhone-Slides mit 1290x2796 und 6 iPad-Slides mit 2732x2048 (quer) gebaut, danach dieselben Reihen für die anderen drei Apps. Das Setup habe ich in [App-Mockups in Figma mit einem KI-Agenten designen](/blogs/design-app-mockups-figma-ai-agent-mcp) beschrieben, und wie es ohne Desktop läuft, in [den Figma-MCP-Server auf einem Linux-VPS ohne Bildschirm betreiben](/blogs/figma-mcp-server-linux-vps-headless).

![Die Figma-Seite My Apps mit allen vier Apps, ein Block pro App. Oben Viral Captions: sechs iPhone-Slides, der Header und ein älteres Design für die Suchergebnisse, dann sechs iPad-Slides. Danach AI Video Editor ("Edit videos with AI, just say what you want", Edit on a timeline, Animated captions, Style captions, Motion graphics, Motion templates), Mirror Howl ("Your iPhone on your Mac's screen", Share your screen, Your camera, Control it, Send files, Stays on your local network) und Panda Stream (nur iPad: "Your iPad is the streaming studio", Five scenes, Auto-zoom clicks, Magnify any detail, Any camera, Light on your Mac). Rechts in jedem Block die Poster des Header- und des Suchergebnis-Videos mit einem Link zum bearbeitbaren Projekt.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

Der MCP hatte beim Bauen ein paar Kanten. Alle sind inzwischen in meinem Fork des Talk to Figma MCP behoben, und die neuen Tools stecken im [neuesten GitHub-Release](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest): `set_rotation`, `set_text_style`, `set_text_range_fill`, `set_hyperlink`, absolute Koordinaten, Klonen direkt in einen Parent, `pageId` und das Verkleinern von Bildern. Hier, was jede Grenze war und was du stattdessen nimmst:

- **Kein Tool zum Drehen.** Jetzt dreht `set_rotation` mit `nodeId` und `degrees` einen Node um seinen eigenen Mittelpunkt, eine schräge Karte bleibt also da, wo du sie hingesetzt hast.
- **`create_text` konnte nur Inter.** Jetzt nimmt `create_text` `fontFamily` und `fontStyle` an (zum Beispiel "Montserrat" und "Bold"), und `fontWeight` geht weiterhin. `set_text_style` ändert Schrift, Größe, `lineHeight`, `letterSpacing` und `textAlign` eines Texts, der schon existiert. Fehlt eine Schrift, weicht es auf den nächstpassenden Schnitt oder auf Inter aus und sagt das im Ergebnis.
- **Bildfüllungen sind auf 4096 px begrenzt.** Figma hat diese Grenze weiterhin, aber `set_image_fill` verkleinert größere PNG- und JPEG-Dateien jetzt vorher auf dem Server, behält das Seitenverhältnis und meldet Original- und gesendete Größe. GIF und WEBP über 4096 px musst du weiterhin vorher verkleinern.
- **Die Koordinaten von `move_node` und `set_parent` waren relativ zum Parent.** Mit `absolute: true` sind x und y Seitenkoordinaten, auch in verschachtelten Frames.
- **`clone_node` ließ den Klon im Parent des Originals**, und in einer Vorlagengruppe verschwand er damit in der Gruppe. Jetzt nimmt `clone_node` eine `parentId` (einen Frame oder eine Seiten-ID) plus x und y an, der Klon landet also direkt da, wo du ihn willst.
- **`create_text` ohne `parentId` landete auf der Seite, die gerade offen war.** `create_text`, `create_rectangle` und `create_frame` nehmen jetzt eine `pageId` an, und das Ergebnis nennt immer die Seite, auf der der Node gelandet ist.
- **Keine Textfarbe pro Bereich.** Der zweifarbige Schriftzug ("Sub" in Dunkelblau #153591, "clip" in Türkis #26C9D5) bestand aus zwei Textebenen in einer Gruppe. Jetzt ist es eine Textebene und ein Aufruf von `set_text_range_fill` mit einer Liste `ranges`.
- **Keine Links auf Text.** `set_hyperlink` setzt jetzt eine URL auf eine Textebene (oder einen Teil davon). So verlinkt jeder App-Block auf dem Board auf sein bearbeitbares Videoprojekt.

Diese Änderungen brauchen den aktualisierten MCP-Server und das Figma-Plugin aus dem [neuesten Release](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest). Starte den Server also nach dem Update neu und führ das Plugin nochmal aus.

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

Für die Screenshots selbst empfehle ich [Mirror Howl](https://github.com/proSamik/mirror-howl), meine Open-Source-Mac-App, die ein echtes iPhone, iPad oder Android-Handy teilt und steuert und es Agenten über MCP zugänglich macht. Die Mac-App holst du dir aus dem [neuesten GitHub-Release](https://github.com/proSamik/mirror-howl/releases/latest), die App für iPhone und iPad aus der [öffentlichen TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f). Wenn es verbunden ist, kann der Agent die ganze Aufnahmeschleife allein erledigen:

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

### Drei weitere Apps, dieselbe Pipeline

Nach Viral Captions habe ich dieselben Schritte für drei weitere meiner Apps durchgezogen: dasselbe Ebenenmuster in Figma, echte Aufnahmen, das Aufräumen mit 9:41 und die KI-Hände auf den Covern. Jede App bekam ihr eigenes Farbschema und eigene Überschriften, und nur das, was die App wirklich kann.

| App | Geräte | Überschriften (Zeile 1 / Zeile 2) |
|---|---|---|
| AI Video Editor | iPhone, iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone, iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | nur iPad | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![Die sechs iPhone-Screenshots von AI Video Editor in einer Reihe auf einem Verlauf von Weiß zu Blau: das Cover mit einer Hand, die ein iPhone hält, und "Edit videos with AI, just say what you want"; "Edit on a timeline, trim, layer and arrange" mit der herausragenden Timeline; "Animated captions, pick a style, see it live" mit Karten für Untertitel-Stile; "Style captions, fonts, colors and size" mit der Schriftliste; "Motion graphics, add them to any video" mit dem Panel für Motion Graphics; und "Motion templates, product demos, titles and more" mit der Vorlagen-Galerie.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![Die sechs iPad-Screenshots von AI Video Editor in zwei Reihen zu je drei: das Cover mit zwei Händen, die ein iPad mit dem Editor und dem KI-Avatar halten, danach die Slides zu Timeline, animierten Untertiteln, Untertitel-Stilen, Motion Graphics und Motion Templates, jede mit ihrer zweizeiligen Überschrift über einem echten iPad-Screen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Die sechs iPhone-Screenshots von Mirror Howl in einer Reihe auf einem hellgrauen Verlauf: das Cover mit einer Hand, die ein iPhone hält, und "Your iPhone on your Mac's screen"; "Share your screen live on your Mac"; "Your camera as your Mac's webcam"; "Control it from your Mac"; "Send files to and from your Mac"; und "Stays on your local network", jede mit einem echten Screen von Mirror Howl und einer herausragenden Karte.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Die sechs iPad-Screenshots von Mirror Howl in zwei Reihen zu je drei, im Dark Mode auf einem hellgrauen Verlauf: das Cover mit zwei Händen, die ein iPad halten, und "Your iPad on your Mac's screen", danach Bildschirm teilen mit dem herausragenden gespiegelten Taschenrechner, Kamera, Steuerung, Dateien senden und Bleibt im lokalen Netzwerk.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Die sechs iPad-Screenshots von Panda Stream in zwei Reihen zu je drei auf einem hellgrauen Verlauf: das Cover mit zwei Händen, die ein iPad halten, und "Your iPad is the streaming studio", danach "Five scenes, one tap to switch", "Auto-zoom clicks or follow the cursor", "Magnify any detail with a lens on the cursor", "Any camera, Mac, iPhone, webcam or iPad" und "Light on your Mac, the iPad mixes the show", jede mit dem Studio von Panda Stream, einem Mac-Screen und dem KI-Avatar als Kamera.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl und Panda Stream sind Open Source. Zum Ausprobieren: Mirror Howl über seine [GitHub-Releases](https://github.com/proSamik/mirror-howl/releases/latest) und die [TestFlight-Beta](https://testflight.apple.com/join/3zDd4t7f), Panda Stream über seine [GitHub-Releases](https://github.com/proSamik/panda-stream/releases/latest) und die [TestFlight-Beta](https://testflight.apple.com/join/Yv1tAyzA).

## Schritt 6: Header- und Suchergebnis-Videos planen

Der Header der Produktseite und das Suchergebnis-Asset können ein Standbild oder ein kurzes Video sein. Ich habe für alle vier Apps Videos gemacht: einen 6 Sekunden langen Header mit 3840x1646 und ein 5 Sekunden langes Suchergebnis-Video mit 1920x1280. Viral Captions ging zuerst mit einem Header als Standbild und einem Suchvideo raus; sobald die anderen drei Apps Header-Videos hatten, wurde auch sein Standbild durch ein Video ersetzt.

### Zeig das Ergebnis, nicht die UI

Die Regel, mit der es funktioniert hat: **Zeig, was die App erzeugt, nicht die Screens der App.** Meine ersten Versionen für AI Video Editor, Mirror Howl und Panda Stream waren "UI-Karten", gerahmte Screenshots der App auf einem Verlauf. Ich habe alle drei verworfen. Die UI zeigen schon die Screenshots, zwei Scrolls weiter unten; Header und Such-Kachel sind die Stelle, an der jemand entscheidet, ob er das Ergebnis will. Jedes Video zeigt deshalb jetzt fertige Ergebnisse: Clips mit Untertiteln und Motion Graphics bei AI Video Editor, einen Mac-Desktop, auf dem ein Agent ein Handy steuert, bei Mirror Howl, Live-Stream-Frames bei Panda Stream und Untertitel-Stile bei Viral Captions.

### Größen und Format

| | Header-Video | Suchergebnis-Video |
|---|---|---|
| Größe | 3840x1646 | 1920x1280 (3:2; bis 3840x2560) |
| Länge | etwa 6 s | 5 s (5 bis 30 s erlaubt) |
| Framerate | 30 fps | 30 fps |
| Codec | H.264, yuv420p | H.264, yuv420p |
| Ton | Keine Tonspur (`ffmpeg -an`) | Keine Tonspur (`ffmpeg -an`) |
| Muss sichtbar bleiben | Die Safe Box: x 1097 bis 2743, y 493 bis 1154 | Safe Area 2168x1030 bei x 836, y 765 bei 3840x2560 |

Der Header wird auf schmalen Screens beschnitten. App-Name, Überschrift und das eine, was gesehen werden soll, gehören also in die Safe Box (1646x661 in der Mitte). Alles außerhalb ist Deko, die wegfallen darf. Beide Videos laufen stumm, deshalb habe ich die Tonspur ganz weggelassen, statt Stille mitzuliefern.

### Nur echte Inhalte

Jeder Pixel in diesen Videos stammt aus etwas Echtem: Aufnahmen der echten Apps, echte Vorlagen-Previews und echte Exporte aus AI Video Editor, die echten Szenen-Layouts von Panda Stream und derselbe KI-Avatar aus Schritt 5 als einzige Person. Keine Stock-Menschen, keine KI-generierte App-UI, keine Features, die die App nicht hat, und keine Preise.

### Die vier Ergebnisse

Bei Viral Captions tippt eine Hand auf "tap", dann kommen die Untertitel-Stile; sein Suchvideo ist die Wand aus Untertitel-Stilen:

![Das Header-Video von Viral Captions, animiert: Das Subclip-Logo und "Add viral captions in one tap" starten in der Mitte, während eine gelbe 3D-Hand mit einer Welle auf das Wort "tap" tippt; der Text gleitet nach oben, sieben hochkant laufende Videos mit Untertitel-Stilen und Creatorn kommen nacheinander von links nach rechts herein ("building with Subclip", "If your videos", "feel boring", "Dynamic Captions" auf der größeren mittleren Karte, "moments people REMEMBER", "right captions can", "that already look good feel native"), und am Ende glänzen alle Karten gemeinsam mit einem kleinen Hochskalieren und zurück.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Das Suchergebnis-Video von Viral Captions, animiert: Das Subclip-Logo und "Add viral captions in one tap" bleiben oben fest, während darunter sieben Spalten mit echten Karten mit Untertitel-Stilen scrollen, abwechselnd nach oben und nach unten, in einer nahtlosen Schleife von 5 Sekunden.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor zeigt, wie ein Prompt getippt wird, und das bearbeitete Video, das dabei herauskommt:

![Das Header-Video von AI Video Editor, animiert: oben das App-Icon, "AI Video Editor" und die Tagline "Edit videos with AI, just say what you want", darunter eine Reihe aus sieben Hochkant-Karten (ein Tortendiagramm, die KI-Avatar-Frau im senfgelben Pullover mit Untertiteln, ein Wachstumsdiagramm, Motion Graphics wie "4 HOOK MISTAKES" mit einer Hook-Zeichnung und eine nummerierte Roadmap). Eine Prompt-Leiste tippt "Add captions and a punchy title", und die mittlere Karte bekommt den Titel "my little SECRET" und Wort-für-Wort-Untertitel.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![Das Suchergebnis-Video von AI Video Editor, animiert: links das App-Icon und "Edit videos with AI, just say what you want"; rechts eine große Karte mit dem KI-Avatar zwischen einer Diagramm-Karte und einer Karte "4 HOOK MISTAKES". Darunter tippt eine Prompt-Leiste "Add captions and a punchy title", der Senden-Button wird zu einem Haken, und die Avatar-Karte zoomt leicht hinein, während der Titel "my little SECRET" und die Untertitel "I add captions" und "in one tap" erscheinen.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl zeigt einen Agenten auf einem Mac, der ein echtes Gerät steuert:

![Das Header-Video von Mirror Howl, animiert: links ein iPhone mit dem KI-Avatar, in der Mitte das Mirror-Howl-Icon mit "Your iPhone and iPad live on your Mac's screen" und rechts ein Mac-Desktop mit einem Webcam-Fenster, einem Agenten-Panel, dessen Log-Zeilen sich eintippen, und dem gespiegelten Taschenrechner des iPads. Der Agent tippt 9, mal, 8 und gleich, sodass die Anzeige 72 zeigt, dann tippt der Mauszeiger auf AC, und ein Foto fliegt vom iPhone in den Mirror-Howl-Ordner auf dem Mac.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Das Suchergebnis-Video von Mirror Howl, animiert: links das iPhone mit dem KI-Avatar, die Marke Mirror Howl und "Your iPhone and iPad live on your Mac's screen" und ein Mac-Desktop, auf dem ein Cursor im gespiegelten Taschenrechner 9, mal, 8 und gleich klickt, sodass 72 erscheint, dann AC, während ein Foto vom iPhone in den Mirror-Howl-Ordner des Macs fliegt.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream zeigt die Live-Streams, die das iPad erzeugt:

![Das Header-Video von Panda Stream, animiert: oben das Panda-Stream-Icon und "Your iPad is the streaming studio", darunter eine Reihe aus fünf Live-Stream-Frames: eine Kameraeinstellung des KI-Avatars, eine Szene mit Mac-Screen und Kamera nebeneinander, ein großer Stream in der Mitte, der zwischen Bild-in-Bild, Vollbild, Kamera und der Szene "Be right back" wechselt, mit Auto-Zoom bei Klicks und einer Lupe, und ganz rechts eine Karte "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Das Suchergebnis-Video von Panda Stream, animiert: links das Panda-Stream-Icon, "Your iPad" in großer Schrift und "is the streaming studio"; rechts scrollen zwei Spalten mit Live-Stream-Karten mit roten LIVE-Badges endlos nach oben: Mac-Screens mit der Kamera in einer Ecke, Szenen nebeneinander, Nahaufnahmen des KI-Avatars, eine Lupe über einem Mac-Screen und Karten "Be right back".](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

Jedes gibt es auch als kleines MP4, wenn du Frame für Frame durchgehen willst: AI Video Editor [Header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4) und [Suche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4), Mirror Howl [Header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4) und [Suche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4), Panda Stream [Header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4) und [Suche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4) sowie Viral Captions [Header](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4) und [Suche](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4).

### Als bearbeitbare Projekte öffnen

Die Header- und Suchergebnis-Videos jeder App gibt es auch als bearbeitbares [Subclip](subclip:inline-showcase-projects)-Projekt, jede HyperFrames-Komposition als eigene Ebene. Du kannst also eins öffnen, die Überschrift ändern oder eine Karte tauschen und deine eigene Version exportieren:

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## Schritt 7: Die Videos in HyperFrames bauen

HyperFrames macht aus einer HTML-Seite mit einer pausierten GSAP-Timeline ein Video: Es springt in der Timeline zu jedem Frame, macht einen Screenshot und kodiert die Frames. Weil jeder Frame aus der Zeit berechnet wird, ist ein Render deterministisch, und dieselbe Datei kannst du für einen schnellen Blick im Browser öffnen.

### Ein Projekt anlegen

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### Das Grundgerüst der Komposition

Das ist eine gekürzte, aber lauffähige `index.html` für ein Suchergebnis-Video mit 1920x1280 und 5 Sekunden: ein Root der Komposition mit seinen Timing-Attributen, ein Videoclip mit eigenem Timing und eine pausierte GSAP-Timeline, die in `window.__timelines` registriert ist. Jedes Tween kehrt bis zum Ende an seinen Start zurück, deshalb loopt es. Für den Header änderst du die Größe auf 3840x1646 und die Dauer auf 6.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

Darauf verlässt sich HyperFrames: `data-composition-id`, `data-start`, `data-duration`, `data-width` und `data-height` auf dem Root; `data-start`, `data-duration` (und optional `data-media-start`) auf jedem `<video>`-Clip, den HyperFrames selbst Frame für Frame ansteuert (jedes `<video>` braucht eine `id`, sonst rendert es eingefroren); und eine Timeline, die `paused` angelegt und unter der ID der Komposition registriert wird. Ruf nicht `tl.play()` auf und nimm weder `setTimeout` noch CSS-Animationen: Alles, was nicht von der Timeline gesteuert wird, landet nicht im Render.

### Nahtlos loopen lassen

Der App Store spielt diese Videos in Schleife, der letzte Frame muss also in den ersten übergehen. Drei Regeln decken das ab:

1. **Jedes Tween kehrt bis zum Ende an seinen Start zurück.** Eine Karte, die nach unten driftet, driftet zurück; ein Zoom, der hineinfährt, fährt wieder heraus; Text, der erscheint, ist vor `D` wieder weg (oder in seinem Zustand bei t = 0).
2. **Scrolls bewegen sich um genau eine Periode.** Eine Spalte, die ihren Inhalt alle `P` Pixel wiederholt, bewegt sich in `D` Sekunden um genau `P`, mit `ease: "none"`, sodass der Frame bei `D` dem Frame bei 0 entspricht. Das Diagramm unten zeigt die Wand von Viral Captions: ein Set aus 2 Karten mit 880 px pro 5 s.
3. **Videos in einer Karte blenden in ihren eigenen ersten Frame über.** Ein Clip loopt bei 5 s nicht von selbst. Deshalb lege ich für die letzten 0,5 s eine zweite Kopie darüber, die in der Quelle 0,5 s früher startet, und blende sie ein. Bei `D` zeigt die Kopie genau den Frame, den der Hauptclip bei 0 gezeigt hat.

![Diagramm: warum das Suchvideo mit 5 s nahtlos loopt. Bei t = 0 s steht eine Spalte bei y = 0. Bei t = 2,5 s hat sie sich linear um 440 px bewegt, eine Karte. Bei t = 5,0 s hat sie sich um 880 px bewegt, ein Set aus 2 Karten. Also sieht Frame 5,0 s genau aus wie Frame 0 s, und die Schleife startet wieder bei 0 s. Sieben Spalten wiederholen jeweils 2 Untertitel-Stile; Kartenabstand 440 px, Set 880 px; gerade Spalten bewegen sich nach oben, ungerade nach unten, Ease "none", Dauer 5 s.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

Der Trick mit der Überblendung für einen Clip in einem 6 Sekunden langen Header:

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### Muster 1: Der Prompt tippt sich, dann erscheint das bearbeitete Ergebnis

Das ganze Versprechen von AI Video Editor ist "sag, was du willst", also zeigt das Suchvideo genau das: Eine Prompt-Leiste tippt "Add captions and a punchy title", der Senden-Button wird gedrückt, und die Karte darüber wird zum bearbeiteten Video, mit Titel und Wort-für-Wort-Untertiteln. Jedes Zeichen ist ein eigener Span, der auf der Timeline aufgedeckt wird; das Ergebnis folgt auf das Senden.

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

Der Header nutzt denselben Ablauf über eine Reihe aus sieben Karten, jede eine echte Vorlagen-Preview oder ein echter Export: Diagramme, "4 HOOK MISTAKES", eine Roadmap und der Avatar.

### Muster 2: Untertitel und Pills verdecken nie ein Gesicht

Untertitel sind hier das Produkt. Sie müssen also aussehen wie die Ausgabe der App selbst, und ein Untertitel über dem Mund von jemandem sieht kaputt aus. Ich habe geprüft, wo in jedem Quellclip das Gesicht sitzt, und den Text drumherum platziert: Untertitel im unteren Drittel, unter dem Kinn; den Titel über dem Kopf; das Prompt-Pill unter der Karte, nicht darüber.

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

Bewegt sich ein Gesicht innerhalb eines Clips, prüf ein paar Frames mit `npx hyperframes snapshot` und verschieb den Text für diesen Clip, statt eine Position für das ganze Video zu wählen.

### Muster 3: Harte Schnitte zwischen Untertitelzeilen

Untertitelzeilen wechseln mit einem harten Schnitt: Die alte Zeile verschwindet im selben Frame, in dem die nächste beginnt, so wie sich Untertitel in einem echten Export verhalten. Wenn zwei Untertitelzeilen ineinander überblenden, sind ein paar Frames lang beide unlesbar. Die Wörter innerhalb einer Zeile ploppen trotzdem zu ihren gesprochenen Zeiten auf, und die kommen aus dem Transkript des Avatar-Clips.

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### Muster 4: Ein endloser vertikaler Scroll aus Ergebnis-Karten

Das Suchvideo von Panda Stream besteht aus zwei Spalten mit Live-Stream-Frames, die endlos nach oben scrollen. Jede Spalte enthält 9 Karten in 3 Arten (in der einen Bild-in-Bild mit Follow-Zoom, nebeneinander und "Be right back"; in der anderen Lupe, Kamera und Screen mit Klick-Zooms), der Inhalt wiederholt sich also alle 3 Karten. Jeder Stream-Frame ist aus der echten Szenen-Geometrie der App nachgebaut, mit der echten Mac-Aufnahme und dem Avatar als Kamera, inklusive der Zoom-Feder der App und ihrer Überblendung von 300 ms. Die Komposition ist mit 3840x2560 gebaut und wird am Ende auf 1920x1280 skaliert, so bleibt der kleine Text in den Frames scharf.

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

Gib jeder Spalte mehr Karten, als die sichtbare Höhe braucht, auch nachdem sie sich um eine ganze Periode bewegt hat (hier 9 Karten für 3 Arten), sonst öffnet sich gegen Ende der Schleife unten eine Lücke. Eine CSS-Maske, die die Spalten oben und unten ausblendet, versteckt, wo die Karten ein- und austreten.

### Muster 5: Eine Desktop-Szene, in der ein Agent das Gerät steuert

Das Versprechen von Mirror Howl ist "dein iPhone und iPad live auf dem Bildschirm deines Macs", und das stärkste Ergebnis ist ein Agent, der genau das nutzt. Der Header zeigt ein iPhone und einen Mac-Desktop mit dem gespiegelten Taschenrechner des iPads: Ein Agenten-Panel tippt seine Schritte, während die passenden Tasten aufleuchten und die Anzeige auf 9, dann auf 72 springt; dann übernimmt die Maus und tippt auf AC; und ein Foto fliegt vom iPhone in den Mirror-Howl-Ordner des Macs. Alles ist aus echten Aufnahmen der App-Fenster gebaut; nur das Timing ist komponiert.

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

AC am Ende zu drücken ist nicht nur ein netter Moment: Es setzt die Anzeige auf ihren Zustand im ersten Frame zurück, damit die Schleife schließt.

### Muster 6: Tippen, dann kommen die Karten nacheinander, dann glänzen sie

Der Header von Viral Captions erzählt "in one tap" als kleine Geschichte. In der ersten Sekunde stehen Logo und Überschrift in der Mitte, und eine Hand tippt mit einer Welle auf das Wort "tap". Dann gleitet der Text nach oben, die sieben Untertitel-Videos kommen nacheinander von links nach rechts herein, und am Ende glänzen alle Karten gemeinsam mit einem kleinen Hochskalieren und zurück. Das ist eher eine Geschichte als eine nahtlose Schleife: Wenn der App Store es nochmal abspielt, beginnt es wieder beim Tippen.

Eine gekürzte Skizze der Timeline (nicht der exakte Code der Ebene):

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

Gebaut habe ich es, indem ich die HyperFrames-Ebene im geteilten [Viral-Captions-Projekt](https://www.subclip.app/showcase/o66Hn37) bearbeitet habe. Das hat 3840x2160, also habe ich es in 4K gerendert und den Header-Streifen aus der Mitte ausgeschnitten:

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### Mit Feedback iterieren

Nichts davon hat beim ersten Mal gepasst. Die Feedback-Runden, jede nur eine Zeile:

- "UI-Karten": verworfen, nur Ergebnisse (siehe oben).
- Größere Karten.
- Eine Tagline im Header, nicht nur der App-Name: "Edit videos with AI, just say what you want", "Your iPhone and iPad live on your Mac's screen", "Your iPad is the streaming studio".
- Kein leerer Weißraum links. Layouts, die einen leeren Streifen ließen, wurden neu ausbalanciert, damit der Inhalt das Bild füllt.
- Bei Viral Captions: erst eine große Karte rechts, dann ein horizontales Karussell, dann das vertikale Scrollen; danach "schieb den Text nach oben" und "nimm den farbigen Schriftzug".

Schau dir nach jeder Runde Frames an (`npx hyperframes snapshot --at 0,1,2.5,4`), statt das Ganze zu rendern.

### Prüfen, rendern und kodieren

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

Die Zeile mit `ffprobe` sollte einen Videostream ausgeben (h264, deine Größe, 30/1, yuv420p), keinen Audiostream und eine Dauer von genau 5.000000 (oder 6.000000 beim Header).

Der Check hat das türkise "clip" im Subclip-Schriftzug wegen des Kontrasts markiert (etwa 2:1 auf Weiß). Ich habe es mit Absicht so gelassen, weil es die Markenfarbe ist und das Wort groß ist. Über so eine Warnung entscheidest du selbst; lass den Agenten deine Marke nicht still und heimlich "reparieren".

### Die Schleife mit Zahlen prüfen

Leg den ersten und den letzten Frame nebeneinander und miss sie. Zuerst die Komposition selbst: Der Frame bei 0 und der Frame bei `D` sollten dasselbe Bild sein.

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Dann die gerenderte Datei, erster Frame gegen letzten Frame:

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

Was ich bekommen habe: Die Standbilder von Panda Stream bei 0 s und 5 s kamen auf SSIM 0,987 und PSNR 38 dB (der einzige Unterschied waren die Avatar-Clips, die in den Kamera-Kacheln laufen). Bei den gerenderten Dateien, erster gegen letzten Frame: der Header von Mirror Howl 0,997 und 44 dB, sein Suchvideo 0,991 und 39 dB. Der letzte Frame liegt einen Frame vor dem Loop-Punkt, er ist also nie identisch, und ein schneller Scroll schneidet bei diesem zweiten Test schlechter ab, auch wenn die Schleife perfekt ist; dann vertrau dem Snapshot-Test und schau dir das Paar an. Eine kaputte Schleife, etwa eine Karte, die 40 px daneben endet, oder Text, der nie verschwindet, zeigt sich als deutlicher Einbruch und fällt beim Hinsehen sofort auf.

## Schritt 8: Per UI oder per API hochladen

Du kannst das alles per Drag-and-drop in App Store Connect hochladen oder mit der App Store Connect API. Ich habe die API genutzt, damit der Agent es für alle vier Apps erledigen kann, aber hier sind beide Wege. Die kompletten Skripte mit jedem Request stehen in [dem Guide zur App Store Connect API für Screenshots, Header- und Such-Assets](/blogs/app-store-connect-api-screenshots-header-search-assets).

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

Bei den anderen drei Apps lief es genauso. Als ich später Slides neu gemacht habe, hat das Skript zuerst die Screenshots im Set dieses Displaytyps gelöscht und dann die PNGs des Ordners in Namensreihenfolge hochgeladen. Die Dateinamen (`01-cover.png`, `02-...`) bestimmen also die Reihenfolge im Store.

### Header und Suchergebnis-Video in der Weboberfläche

Auf derselben Versionsseite gibt es in App Store Connect zur Zeit von iOS 27 einen Bereich für Creative Assets und in der Seitenleiste der App eine Asset Library. Lad dort das Header-Bild (oder -Video) und das Bild oder Video für die Suchergebnisse hoch und sichere. Sie werden zusammen mit der Version reviewt.

### Header- und Suchergebnis-Videos mit der API

Diese laufen über die **App Asset Library**, nicht über Screenshot-Sets. Die Endpoints habe ich in der OpenAPI-Spec von App Store Connect (Version 4.6.1) gefunden, weil die Doku-Seiten per JavaScript gerendert werden und dem Agenten nur Titel geliefert haben. Der Ablauf für eine Datei:

1. `GET /v1/apps/{id}/assetLibrary`, um die Library der App zu holen.
2. `POST /v1/appAssetLibraryVideos` (oder `/v1/appAssetLibraryImages` für ein Standbild) mit `category: "CREATIVE_ASSETS"`, Dateiname, Größe und einem `referenceName`.
3. Jeden Teil per `PUT` an seine URL in `uploadOperations` schicken, dann das Asset per `PATCH` mit `uploaded: true` markieren.
4. Abfragen, bis der Status `AWAITING_UPLOAD` und `UPLOAD_COMPLETE` hinter sich lässt. Meiner wurde `PREPARE_FOR_SUBMISSION`; bei `FAILED` gibt es `stateDetails` dazu.
5. `POST /v1/appAssetLibraryPlacements` mit dem `placementType` `PRODUCT_PAGE_HEADER_ASSET` oder `APP_STORE_SEARCH_RESULTS_ASSET` auf der `appStoreVersionLocalization` für en-US der Version.

**Ersetzen** eines Header- oder Suchvideos, das du schon platziert hast, braucht einen Schritt mehr. Eine Lokalisierung hat eine Platzierung pro Typ, also listest du zuerst ihre Platzierungen auf und löschst die alte desselben Typs: `GET /v1/appStoreVersionLocalizations/{id}/placements`, dann `DELETE /v1/appAssetLibraryPlacements/{id}`. Das alte Asset bleibt in der Library, nur seine Platzierung verschwindet.

**Ein Haken:** Ein `referenceName` lässt sich nicht wiederverwenden. Mein zweiter Upload mit demselben Namen wie der erste wurde abgelehnt. Gib also jedem Upload einen neuen Namen, zum Beispiel mit Version und Datum oder einem "v2" darin.

Das ist das Skript, das ich für alle vier Apps genutzt habe, verallgemeinert. Es findet die iOS-Entwurfsversion der App, ersetzt eine vorhandene Platzierung desselben Typs auf der Lokalisierung für en-US, lädt die Datei hoch und platziert sie:

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Einmal pro Datei ausführen:

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

Alle Platzierungen kamen als `ACTIVE` zurück, und die Videos standen auf `PREPARE_FOR_SUBMISSION`, bis die Version ins Review geht. Weitere Platzierungstypen in der Spec sind unter anderem `APP_SCREENSHOT`, `APP_PREVIEW`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET` und die Assets für In-App-Events. Der Schwester-Guide, [der Guide zur App Store Connect API für Screenshots, Header- und Such-Assets](/blogs/app-store-connect-api-screenshots-header-search-assets), geht tiefer: die Zustände, die du sehen wirst, der Rest der Library und wie du die Spec liest. Wie du eine ganze Version per API einreichst, steht in [eine iOS-App mit der App Store Connect API und einem Agenten launchen](/blogs/launch-ios-app-app-store-connect-api-agent).

In dieser Session wurde nichts zum Review eingereicht. Alles wartet im Entwurf von 2.0, bis ich es selbst einreiche.

## Eigenheiten beim Einreichen

Die Visuals zu bauen hat einen Tag gedauert. Die vier Apps (Viral Captions, AI Video Editor, Mirror Howl und Panda Stream) am 14. Dezember 2026 fürs App Review fertig zu machen, hat noch einen Tag voller kleiner Fixes gekostet. Hier ist jeder einzelne, zusammen mit dem, was ihn gelöst hat. Die API-Aufrufe dahinter, samt Skripten, stehen im [Guide zur App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets).

### Der Media Manager will auch ein 6,1"-iPhone-Set

Der neuere Media Manager in App Store Connect zeigt den Slot "iPhone with Dynamic Island (medium display)" als leer an, wenn du nur das 6,7"-Set (`APP_IPHONE_67`) hochgeladen hast. Ich habe dieselben Slides auf 1179x2556 skaliert und als `APP_IPHONE_61` hochgeladen:

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

Danach zeigt die Asset Library die Platzierungsgruppen `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` und `IPAD_13_PROFILE`. Für den neuen Displaytyp gab es noch kein Screenshot-Set. Ein Skript zum Ersetzen muss das Set also anlegen, wenn es fehlt, statt davon auszugehen, dass es existiert. Eine reine iPad-App (`TARGETED_DEVICE_FAMILY = 2`, wie Panda Stream) kann die iPhone-Tabs leer lassen.

### TestFlight: Jeder Build braucht sein eigenes Beta-Review

- Jeder Build braucht seine eigene Freigabe im Beta App Review. Ein freigegebener älterer Build überträgt sich nicht auf den neuen, und TestFlight-Builds laufen sowieso nach 90 Tagen ab.
- `POST /v1/betaAppReviewSubmissions` antwortete mit `422 ENTITY_UNPROCESSABLE` und "Please try again later", ohne Grund. Wir haben die üblichen Ursachen geprüft: "What to Test" war bei einem Build leer, also haben wir es ausgefüllt; Feedback-E-Mail und Kontakt waren gesetzt; `usesNonExemptEncryption` war false; und die Builds kamen aus dem Release-Xcode. Abgelehnt wurde trotzdem.
- Das neuere Web-Layout hat auf der Seite der TestFlight-Gruppe keinen Submit-Button. Schau zuerst nach einem Banner zu einer ausstehenden Vereinbarung und reich dann in App Store Connect ein. Dort siehst du den echten Grund statt eines nackten 422.

### Support-URL, Marketing-URL und What's New

- **Die Support-URL darf kein `mailto:`-Link sein.** Der PATCH antwortete mit 409. Pack einen Support-Abschnitt mit deiner Support-E-Mail auf eine echte Seite (wir haben `#support` auf der GitHub-Pages-Seite jeder App ergänzt) und lass die Support-URL dorthin zeigen. Die Marketing-URL kann eine andere Seite sein; unsere sind die Projektseiten auf prosamik.com.
- **What's New lässt sich bei einer ersten Version 1.0 nicht setzen.** `whatsNew` antwortete mit `409 STATE_ERROR`. Lass es bis zum ersten Update leer.

### Felder, die vor Add for Review gesetzt sein müssen

App Store Connect verlangt all das vor Add for Review, und die API kann jedes davon setzen:

- `copyright` auf der App-Store-Version.
- Die primäre und die sekundäre Kategorie in den App-Infos. Wenn die sekundäre schon die Kategorie hat, die du als primäre willst, bekommst du "You may not select the same category twice". Ändere also zuerst die sekundäre.
- `contentRightsDeclaration` auf der App.
- Die komplette Erklärung zur Altersfreigabe. Sie hat etwa 26 Fragen, und bei einer neuen App sind die meisten davon noch nicht gesetzt.
- Der Review-Kontakt und die Notizen fürs App Review. Den Kontakt haben wir aus den Beta-Review-Details der App in TestFlight übernommen.

### App Privacy geht nur in der Weboberfläche

Die Angaben zu App Privacy lassen sich nicht per API setzen, also machst du sie in App Store Connect:

- Eine App ohne Analytics und ohne Server: "Data Not Collected".
- Eine App mit PostHog: Email, User ID, Product Interaction und Diagnostics für "Analytics", dazu Coarse Location (aus GeoIP) und Device ID (die Installations-ID für Analytics). Alles mit dem Nutzer verknüpft, nichts davon fürs Tracking genutzt.
- Jeder Datentyp wird für sich veröffentlicht, sobald du seinen Dialog abschließt. Ein gemeinsames Veröffentlichen am Ende gibt es nicht.
- Als wir einem schon gespeicherten Datentyp einen Zweck hinzugefügt haben, sprang "Linked to user" bei uns wieder auf No. Öffne am Ende jeden Typ noch einmal und prüf ihn.

### Review-Notizen für Apps, die eine Begleit-App brauchen

Mirror Howl braucht Mirror Howl für Mac, und die Steuerung braucht den Entwicklermodus von iOS 27. Ein Reviewer, der das nicht weiß, lehnt die App ab. Deshalb steht in den Notizen fürs App Review:

- wie man an die Mac-App kommt (ein Link zu den GitHub-Releases);
- wie man sie testet, Schritt für Schritt;
- dass die iOS-App nur öffentliche APIs nutzt und die Steuerung über die Developer-Device-Services von macOS läuft, dieselben, die auch Xcode nutzt;
- dass alles andere ohne Entwicklermodus funktioniert.

Die Notizen von Panda Stream erklären, wo man den Mac-Sender herunterlädt und wie man ihn koppelt, und dass Live gehen optional ist, weil es einen Stream-Key braucht.

### Eine Checkliste für Review-Risiken

Vor dem Einreichen bin ich jede App auf die Dinge durchgegangen, an denen Apps oft scheitern:

- **Zeitlich begrenzte Pässe als Consumables verkauft.** Zugang, der ausläuft, sollte ein Abo oder ein nicht verlängerndes Abo sein.
- **Marken der Konkurrenz in den Keywords**, zum Beispiel "tiktok editor". Raus damit.
- **"Beta" oder TestFlight in der App-Store-Beschreibung.** Der Store-Eintrag beschreibt die veröffentlichte App.
- **GPL- oder AGPL-Code** in einem App-Store-Build. Prüf deine eigene Lizenz und die jeder Abhängigkeit.
- **Sign in with Apple**, wenn die App eine Anmeldung mit Google anbietet.
- **Account-Löschung** in der App, wenn sie Accounts hat.
- **Restore Purchases** (Käufe wiederherstellen), wenn sie irgendetwas verkauft.

### Zwei Bugs auf unserer Seite

**HyperFrames-Video fror in Subclip-Exporten ein.** Ein Video in einer HyperFrames-Ebene zeigte über den ganzen Clip nur seinen ersten Frame. Der Renderer holte Video-Frames nur von öffentlichen HTTPS-Adressen, bekam Projektmedien aber als `127.0.0.1`-Adresse. Ein zweiter Capture-Pfad, der für Segment-Exporte und `view_frame`-Standbilder genutzt wird, hat überhaupt keine Video-Frames eingespeist. Der Fix steckt im Code des AI Editor und kommt mit dem nächsten App-Build: Er verlinkt Projektvideos als lokale Dateien in den Render-Ordner und nutzt den Video-Frame-Injector der HyperFrames-Engine. In einer HyperFrames-Ebene referenzierst du Projektmedien so:

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

Ein geteiltes Subclip-Projekt spielt auf seiner Showcase-Seite nur dann ein Video ab, wenn es einen fertigen, vollständigen Export seiner aktuellen Version hat. Exportier nach einer Änderung noch einmal, damit die Seite ein Video der aktuellen Version hat.

**Der iOS-Editor hat die Projektlänge auf ganze Sekunden aufgerundet.** Ein Clip, der bei 12,03 s endet, ergab ein Projekt mit 13 s. Jetzt entspricht die Länge immer dem Ende des letzten Elements, wächst beim Ziehen live mit und springt zurück, wenn du loslässt. Egal womit du dein Video gemacht hast: Prüf vor dem Hochladen seine echte Länge. Die Zeile mit `ffprobe` in Schritt 7 gibt sie aus.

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
| Ein zweiter Header- oder Such-Upload mit demselben `referenceName` wurde abgelehnt | Referenznamen lassen sich in der Asset Library nicht wiederverwenden | Jedem Upload einen neuen `referenceName` geben ("v2" oder ein Datum anhängen) |
| Ein neues Header- oder Suchvideo soll ein bereits platziertes ersetzen | Die Lokalisierung hat schon eine Platzierung dieses Typs | `GET /v1/appStoreVersionLocalizations/{id}/placements`, `DELETE /v1/appAssetLibraryPlacements/{id}` für denselben Typ, dann das neue Asset platzieren |
| Ein sichtbarer Sprung, wenn das Video loopt | Ein Tween kehrt nicht an seinen Start zurück, oder ein Scroll bewegt sich mehr oder weniger als eine Periode | Jedes Tween dort enden lassen, wo es begonnen hat, Scrolls um genau eine Periode mit `ease: "none"` bewegen und die Standbilder bei 0 s und am Ende vergleichen |
| Ein Clip in einer Karte springt am Loop-Punkt | Der Clip steht am Ende nicht auf seinem ersten Frame | Über die letzten 0,5 s eine zweite Kopie überblenden, damit er auf dem ersten Frame landet |
| Die ersten Versionen von drei Videos wurden verworfen | Sie zeigten die UI der App, nicht das, was sie erzeugt | Ergebnisse zeigen: fertige Videos, Streams, ein Gerät, das gesteuert wird |
| Der Media Manager zeigt den 6,1"-iPhone-Slot als leer an | Nur das 6,7"-Set (`APP_IPHONE_67`) wurde hochgeladen | 1179x2556-Kopien als `APP_IPHONE_61` hochladen und das Set anlegen, falls es fehlt |
| `POST /v1/betaAppReviewSubmissions` antwortet mit 422 "Please try again later" | Kein Grund angegeben; bei uns lag es nicht am leeren What to Test, am Kontakt oder an der Verschlüsselung | Nach einem Banner zu einer ausstehenden Vereinbarung schauen, dann in App Store Connect einreichen, um den echten Grund zu sehen |
| Speichern der Support-URL antwortet mit 409 | Ein `mailto:`-Link wird nicht akzeptiert | Auf eine echte Seite mit Support-Abschnitt zeigen lassen |
| What's New setzen antwortet mit `409 STATE_ERROR` | Die Version ist die erste der App, 1.0 | What's New bis zum ersten Update weglassen |
| "You may not select the same category twice" | Die sekundäre Kategorie hat schon die, die du als primäre willst | Erst die sekundäre ändern, dann die primäre |
| "Linked to user" steht in App Privacy wieder auf No | Ein Zweck, der einem gespeicherten Datentyp hinzugefügt wurde, hat es zurückgesetzt | Am Ende jeden Datentyp neu öffnen und wieder setzen |
| Ein Video in einer HyperFrames-Ebene steht im Subclip-Export auf seinem ersten Frame | Ältere App-Builds haben Projektmedien als `127.0.0.1`-Adresse an den Renderer gegeben | App aktualisieren; Medien als `subclip-media://asset/<id>` referenzieren |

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

In diesem Lauf: iPhone-Screenshots mit 1290x2796 (das 6,9-Zoll-Set), iPad-Screenshots mit 2732x2048 für das 13-Zoll-Set, ein Header mit 3840x1646 (ein 6 Sekunden langes Video bei allen vier Apps; Viral Captions hat mit einem PNG angefangen) mit dem wichtigen Inhalt in der Safe Box bei x 1097 bis 2743, y 493 bis 1154, und ein Suchergebnis-Video im Format 3:2 mit 1920x1280 (bis 3840x2560). Die Videos sind H.264, yuv420p, 30 fps, ohne Tonspur. Prüf vor dem Export die aktuelle Liste in App Store Connect, denn Apple ändert sie.

### Sind KI-generierte Menschen und Hände in App-Store-Screenshots erlaubt?

Ich habe KI-generierte Menschen und Hände genutzt, und die Screens in ihren Händen sind die echte App. Wichtig ist, dass die gezeigte UI echt ist und die Texte keine Features versprechen, die die App nicht hat. Gib KI-Menschen nicht als echte Kunden oder Testimonials aus.

### Was ist der Unterschied zwischen dem Header-Bild und dem Suchergebnis-Asset?

Der Header ist das breite Bild (oder Video) oben auf der Produktseite in iOS 27, hier mit 3840x1646. Das Suchergebnis-Asset ist ein Bild oder Video im Format 3:2, das erscheint, wenn deine App in der App-Store-Suche auftaucht. Es sind getrennte Uploads mit getrennten Platzierungen, und beide werden mit der Version reviewt.

### Wie lang darf das Suchergebnis-Video sein, und braucht es Ton?

5 bis 30 Sekunden, mit 30 oder 60 fps. Es läuft stumm, deshalb haben meine gar keine Tonspur (`ffmpeg -an`). Jedes Suchergebnis-Video ist genau 5 Sekunden lang und jedes Header-Video etwa 6 Sekunden, mit 30 fps, gebaut für eine Schleife ohne Sprung.

### Kann die App Store Connect API den Header und das Suchergebnis-Video hochladen?

Ja. Sie laufen über die App Asset Library: ein Bild- oder Video-Asset mit einem neuen `referenceName` in der Library anlegen, die Bytes hochladen und dann eine Platzierung vom Typ `PRODUCT_PAGE_HEADER_ASSET` oder `APP_STORE_SEARCH_RESULTS_ASSET` auf der Lokalisierung der Version anlegen. Zum Ersetzen löschst du vorher die alte Platzierung desselben Typs. Meine kamen als `ACTIVE` zurück.

### Wie viele Screenshots sollte ich hochladen?

Ich habe 6 pro Gerät genommen: ein Cover mit dem Hauptversprechen, dann ein Feature pro Slide. Apple erlaubt bis zu 10 pro Displaygröße. Lad die größte iPhone-Größe hoch, dann skaliert Apple sie für kleinere iPhones herunter. Deshalb habe ich das alte 6,5-Zoll-Set gelöscht. Der neuere Media Manager zeigt den 6,1-Zoll-Slot "iPhone with Dynamic Island (medium display)" trotzdem als leer an, deshalb habe ich zusätzlich 1179x2556-Kopien als `APP_IPHONE_61` hochgeladen.

### Was braucht App Store Connect, bevor Add for Review funktioniert?

Neben Screenshots und einem Build: das Copyright, eine primäre und eine sekundäre Kategorie, die Erklärung zu Inhaltsrechten, den kompletten Fragebogen zur Altersfreigabe, einen Review-Kontakt mit Notizen, eine Support-URL, die eine echte Webseite ist (kein `mailto:`), und die Angaben zu App Privacy. Bis auf App Privacy lässt sich alles mit der App Store Connect API setzen; App Privacy geht nur in der Weboberfläche.

### Kann ich Figma weglassen und die Slides direkt erzeugen?

Kannst du, aber wenn Figma im Ablauf bleibt, bleibt jede Slide von Hand bearbeitbar. Mit dem MCP erledigt der Agent das wiederholte Layout, und du korrigierst eine Überschrift trotzdem in zehn Sekunden.

## Nächste Schritte

Wenn du die Screenshots ohne Agenten willst, fang mit [App-Store-Screenshots von Hand in Figma erstellen](/blogs/how-to-create-app-store-screenshots-figma) an. Für den Weg mit Agent richtest du Figma mit [dem Guide zu Mockups mit dem Figma MCP](/blogs/design-app-mockups-figma-ai-agent-mcp) ein, installierst [Mirror Howl](/projects/mirror-howl) für echte Screens ([neuestes Release](https://github.com/proSamik/mirror-howl/releases/latest), [TestFlight](https://testflight.apple.com/join/3zDd4t7f)), baust die Videos in HyperFrames oder startest mit einem der [bearbeitbaren Showcase-Projekte](https://www.subclip.app/showcase/1QjBf6T) und nimmst [den Guide zur App Store Connect API](/blogs/app-store-connect-api-screenshots-header-search-assets) für die Upload-Skripte. Wenn du bereit zum Einreichen bist, deckt [eine iOS-App mit der App Store Connect API launchen](/blogs/launch-ios-app-app-store-connect-api-agent) den Rest des Releases ab.
