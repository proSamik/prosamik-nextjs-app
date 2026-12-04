---
title: Nativ, WebKit oder Cloud: Wie rendert ein mobiler Videoeditor am besten?
seoTitle: Video-Rendering am iPhone: Nativ, WebKit oder Cloud?
description: Welcher Renderer passt zu einem iPhone-Videoeditor? Nativ mit AVFoundation, WebKit-Snapshots oder Cloud im Vergleich: SSIM, Tempo, App-Größe, Offline, Kosten.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: mobile video editor rendering
keywords: [video rendering ios, videoeditor app rendering, remotion auf ios, nativ vs webkit rendering, cloud video rendering kosten, wie rendert capcut videos, wkwebview video export, avfoundation video compositor, video export iphone offline]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip ist der KI-Videoeditor hinter dieser Entscheidung: Ein Projekt mit Remotion- und HyperFrames-Layern wird auf dem iPhone, am Desktop und in der Cloud in der Vorschau gezeigt und exportiert.
rankizzBlurb: Rankizz trackt, wie Entwickler-Guides wie dieser ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Ein mobiler Videoeditor hat drei Wege, aus einem Projekt ein MP4 zu machen: einen nativen Compositor (AVFoundation und Core Animation unter iOS), die Web-Engine des Handys (WebKit) oder einen Server in der Cloud. Welcher der richtige ist, hängt davon ab, woraus deine Layer bestehen, wie nah das Ergebnis vom Handy an dem vom Desktop liegen muss und wer das Rendern bezahlt. Dieser Beitrag zeigt meine Entscheidung für die AI-Video-Editor-App auf dem iPhone, mit den Zahlen, die ich vorher auf einem iPhone 16 gemessen habe.

Das ist ein Entscheidungsleitfaden, keine Bauanleitung. Wenn du dich schon für WebKit entschieden hast und die Snapshot-Pipeline suchst, lies [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter). Für die ganze App drumherum gibt es [Videoeditor-App für das iPhone bauen](/blogs/build-video-editor-app-iphone-swiftui).

## Die kurze Antwort

1. **Dein Projekt besteht nur aus Daten** (Video, Text, Untertitel, Formen, Presets): Rendere nativ. Das ist am schnellsten und billigsten und funktioniert offline.
2. **Dein Projekt enthält Code** (React- oder Remotion-Komponenten, HTML und CSS, GSAP, three.js): Ein nativer Compositor kann das nicht zeichnen. Rendere in WebKit auf dem Handy oder in Chrome in der Cloud.
3. **Der Export vom Handy muss pixelgenau dem vom Desktop entsprechen**: Rendere in der Cloud, im selben Browser wie am Desktop.
4. **„Das Handy stimmt mit seiner eigenen Vorschau überein" reicht**: Rendere in WebKit auf dem Handy und nimm pro Frame einen Snapshot auf. Die Cloud bietest du als Option an.

Ich habe Variante 4 gewählt. Das Handy rendert jeden Export kostenlos und offline, und „In der Cloud exportieren" bleibt für lange oder schwere Videos verfügbar.

## Wofür ich mich entscheiden musste

Der Desktop-Editor [Subclip](subclip:inline-render-decision) speichert jedes Projekt als eine `project.json`, die die Desktop-App, die Web-App, der Cloud-Renderer und jetzt auch das iPhone lesen. Viele seiner Layer sind keine Daten. Remotion-Layer sind TSX-Komponenten, HyperFrames-Layer sind HTML mit GSAP-Timelines, und three.js-Layer sind WebGL-Szenen. Viele davon schreiben KI-Agenten, also ist die Menge möglicher Layer nach oben offen.

Dieser eine Punkt hat den Großteil der Frage entschieden. Alles, was diese Layer zeichnen soll, braucht eine JavaScript-Engine und eine Browser-Layout-Engine.

## Umgebung

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, iOS 27.2 (der Simulator nur zum Vergleich) |
| Desktop-Referenz | Die Exporte des Desktop-Editors selbst und der Cloud-Renderer (Remotion in headless Chrome) |
| Testprojekte | Echte Fixture-Projekte: ein Talking-Head-Video mit Untertiteln, 4 Remotion-Layer, HyperFrames-Charts, three.js-Szenen und ein 3-Minuten-Mix aus 20 Remotion- und 16 HyperFrames-Layern |
| Vergleichsmetrik | SSIM aus ffmpeg (1,000 = identisch), siehe [zwei Video-Renderings mit SSIM vergleichen](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Testdatum | 28. November 2026 |

## Die drei Optionen im Vergleich

![Diagramm: Dieselbe project.json mit Video-, Text-, Untertitel- und Code-Layern kann an drei Renderer gehen. Natives Swift mit AVFoundation und Core Animation zeichnet nur Daten-Layer; der Spike rendert 20 Sekunden 1080p in 3,3 bis 5,8 Sekunden bei SSIM 0,985. WebKit auf dem Handy mit einem WKWebView-Snapshot pro Frame zeichnet jeden Layer-Typ mit dem Code des Desktops, kostenlos und offline mit etwa 10 fps, bei SSIM 0,982 bis 0,998 gegenüber Chrome, und ist als Standard-Export ausgeliefert. Die Cloud, also Remotion in headless Chrome, liefert exakt die Desktop-Pixel, kostet aber Credits und einen Upload von etwa 150 MB pro Minute 1080p-Material, und ist als Option ausgeliefert. Remotions eigener Web-Renderer auf dem iPhone wurde bei SSIM 0,64 verworfen.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Anforderung | Nativ (AVFoundation) | WebKit auf dem Handy | Cloud (Chrome) |
| --- | --- | --- | --- |
| Zeichnet Code-Layer (TSX, HTML, three.js) | Nein | Ja | Ja |
| Übereinstimmung mit dem Desktop (SSIM) | 0,985 bei Daten-Layern | 0,982 bis 0,998 | Derselbe Renderer wie am Desktop |
| Tempo bei 1080p | 3,4x bis 6,1x Echtzeit | Etwa 10 fps (ein 1-Minuten-Video braucht etwa 3 Minuten) | Schnelles Rendern, aber erst kommt der Upload |
| Funktioniert offline | Ja | Ja, wenn Medien und Fonts lokal gespeichert sind | Nein |
| Kosten pro Export | Kostenlos | Kostenlos | Credits plus deine Serverrechnung |
| App-Größe | Klein | Etwa 51 MB für den mitgelieferten Renderer | Nichts extra |
| Effekte müssen doppelt gebaut werden | Ja, jeder neue Effekt | Nein | Nein |
| App während des Exports verlassen | Nicht getestet | Pausiert, macht beim letzten Segment weiter | Rendert weiter |

## Option 1: Natives Rendering

Ein nativer Compositor zeichnet jeden Frame mit AVFoundation, Core Animation oder Metal. Am 28. November habe ich einen kleinen Swift-Spike gebaut, der die echte `project.json` liest und ein Talking-Head-Projekt (Video, Titel, Lower Third, Untertitel) ganz ohne Browser zeichnet.

- **Er war schnell.** 20 Sekunden 1080p dauerten 3,3 bis 5,8 Sekunden, etwa 103 bis 183 fps.
- **Er war nah dran.** Der SSIM über das ganze Bild gegen den Desktop-Export lag bei 0,985, nachdem ich die Untertitel-Schriftgröße nach Augenmaß angepasst hatte. Pro Bereich: Titel 0,968, Lower Third 0,977, Untertitel 0,943.
- **Er stieß an die echte Grenze.** Er kann keine Remotion-Komponente und keine HyperFrames-Seite zeichnen, denn das sind Programme, keine Daten. Außerdem müsste jeder neue Effekt doppelt gebaut werden, einmal in TypeScript und einmal in Swift, und per Tests gleich gehalten werden.

Der Spike hat auch eine Schema-Falle gefunden: Das Untertitel-Styling stand nicht vollständig im Dokument. Die Fixture nannte ein Playfair-Display-Preset mit 90 px, aber der Desktop hat wegen Defaults in seinem TypeScript-Renderer tatsächlich Inter mit etwa 58 px gezeichnet. Ein zweiter Renderer liest nur, was aufgeschrieben ist, also wird jeder versteckte Default zu einem sichtbaren Unterschied.

Nimm nativ, wenn dein Editor ein geschlossener Satz an Effekten ist, die du selbst kontrollierst. Das ist das CapCut-Modell, dazu unten mehr.

## Option 2: WebKit auf dem Handy

iOS bringt WebKit mit, und das führt React, HTML, CSS, GSAP und WebGL aus. Das Handy kann also den Kompositionscode des Desktops selbst laufen lassen. Die Frage war, wie daraus Frames werden, und die erste Antwort war falsch.

| Versuch auf dem iPhone 16 | Ergebnis |
| --- | --- |
| Remotions eigener Renderer im Browser (`renderMediaOnWeb`, WebCodecs) | Encodierte mit 11,6 fps, aber SSIM nur 0,64 gegen den Desktop. Textabstände und CSS 3D wichen ab, Schwarz war grau |
| Dasselbe, mit korrigiertem Farbbereich-Tag | SSIM 0,80. Die Lücken bei Text und 3D blieben |
| Seite per Seek positionieren, pro Frame einen WKWebView-Snapshot machen, mit `AVAssetWriter` encodieren | SSIM 0,984 bei Remotion-Layern, 0,985 bei HyperFrames, 300 von 300 Frames exakt, wiederholte Exporte identisch (1,000) |

Der Unterschied ist, was die Pixel zeichnet. Remotions Web-Renderer zeichnet die Seite mit eigenem Code in ein Canvas neu, also landet jede Abweichung von WebKit im Video. Ein Snapshot fängt das echte Zeichnen von WebKit ein, und das zeigt auch die Vorschau. Mein erster Gedanke war „am Ende sind es Screenshots". Wörtlich genommen hat das auch die Genauigkeit gelöst.

Nach den restlichen Fixes (Remote-Medien mit dem Projekt gespeichert, Fonts und Runtimes gebündelt, ein HyperFrames-Dauerfehler) lagen die Endwerte gegen den Desktop-Chrome so:

| Inhalt | SSIM | Wiederholter Export identisch |
| --- | --- | --- |
| Remotion-Layer, 0 Internet-Requests | 0,984 | Ja |
| HyperFrames-Layer | 0,982 | Ja |
| three.js in Remotion oder HyperFrames | 0,998 | Ja |
| Untertitel, Text und Audio | 0,985 | Ja |
| 3-Minuten-Export, App mittendrin in den Hintergrund geschickt | Alle 5.400 Frames, etwa 50 MB App-Speicher | Ja |

Die Kosten sind real, aber begrenzt. Exporte laufen mit etwa 10 fps, das Renderer-Bundle macht die App etwa 51 MB größer, iOS hört auf, WebKit zeichnen zu lassen, sobald die App im Hintergrund ist, und sehr schwere 3D- oder 4K-Projekte können an WebKits Speichergrenze stoßen.

## Option 3: Cloud-Rendering

Den Cloud-Renderer gab es für die Desktop-App schon: Remotion in headless Chrome auf Cloudflare Containers, wobei das Video in Chunks geteilt und wieder zusammengesetzt wird. Er ist der Referenz-Renderer, sein Ergebnis ist also das Ergebnis des Desktops.

Überraschend war, wo die Kosten sitzen. Rendern ist billig; meine Notizen zum Cloud-Renderer nennen ein paar Cent pro Ausgabeminute oder weniger. Teuer ist für Handynutzer, das Material überhaupt dorthin zu bekommen:

| 1 Minute 1080p-iPhone-Material mit Untertiteln | Cloud-Export | Export am Handy |
| --- | --- | --- |
| Upload | Etwa 150 MB, 2 bis 3 Minuten über Mobilfunk | Keiner |
| Rendern | Sekunden | Etwa 3 Minuten mit WebKit |
| Download | Etwa 20 MB | Keiner |
| Funktioniert offline oder bei schlechtem Empfang | Nein | Ja |
| Kosten für dich | Pro Minute, im großen Maßstab | 0 $ |

Ist das Projekt schon mit der Cloud synchronisiert, entfällt der Upload größtenteils, und die Cloud gewinnt beim Tempo. Bei Material, das nur auf dem Handy liegt, selten.

## Warum ich WebKit plus optionalen Cloud-Export gewählt habe

Die Entscheidung kam aus einer Kette von Fragen, die ich mir beim Testen gestellt habe, und jede Antwort hat sie verschoben.

- **„Dann laufen Remotion und HyperFrames auf dem Handy also nicht?"** Doch. Nativ kann sie nicht zeichnen, aber WebKit kann es, und die Cloud auch.
- **„Dann ist die Cloud also die beste Option?"** Nur für exakte Desktop-Pixel. Die Vorschau kann nie in der Cloud laufen, weil das Scrubben sofortige Frames braucht. Das Handy braucht also so oder so einen Renderer.
- **„Wenn ich auf dem iPhone die Vorschau sehe und auf dem iPhone rendere, ist es dasselbe?"** Ja, wenn Vorschau und Export einen gemeinsamen Zeichenpfad nutzen. Das wurde die Regel: Das iPhone stimmt mit sich selbst überein. Mit Snapshots stimmt es auch mit dem Desktop auf etwa 0,98 überein.

So wird die App also ausgeliefert:

1. **Vorschau:** immer auf dem Handy, in WebKit.
2. **Standard-Export:** auf dem Handy, WebKit-Snapshots, kostenlos und offline.
3. **Option:** „In der Cloud exportieren" mit geschätzten Credit-Kosten, die vor dem Start angezeigt werden, für lange Videos, 4K oder wenn du die App verlassen willst.

Ein nativer Compositor steckt nicht in der ausgelieferten App. Er bleibt eine mögliche Beschleunigung für Projekte ohne Code-Layer, falls die Exportzeit wichtig wird.

## Wie CapCut es macht, und warum ich es nicht kopiert habe

CapCut veröffentlicht seine Interna nicht, dieser Teil ist also eine Schlussfolgerung aus öffentlichen Infos und nicht aus dem Lesen des Codes. Soweit ich das sehe, nutzt ByteDance auf jeder Plattform eine eigene C++-Engine, die unter iOS mit Metal zeichnet und im Web zu WebAssembly kompiliert wird. Ein CapCut-Entwurf besteht nur aus Daten: Spuren, Segmente und IDs von Effektpaketen, die die Engine zu zeichnen weiß. Das Text-Layout stammt aus der Engine selbst, was die WebKit-gegen-Chrome-Textunterschiede vermeidet, die ich gemessen habe.

CapCut erreicht identische Ergebnisse, indem es einschränkt, was ein Projekt enthalten darf. Mein Editor erlaubt beliebigen Code, weil KI-Agenten eigene Motion Graphics schreiben, und bindet das Rendern deshalb an einen Browser. Beides ist legitim. Eine Engine im CapCut-Stil ist für ein Team ein mehrjähriges Projekt, und für Code-Layer bräuchte sie trotzdem einen Browser.

## Sonderfälle

| Fall | Was passiert | Was du tun kannst |
| --- | --- | --- |
| Ein Layer lädt Fotos oder Videos aus dem Netz | Offline-Exporte vermissen sie, online laden sie problemlos | Remote-Medien beim Anlegen oder Synchronisieren ins Projekt laden |
| Eine HyperFrames-Szene ist kürzer als ihr Timeline-Slot | Die Vorschau wurde vor Slot-Ende leer, während der Export den letzten Frame hielt | Die Dauer-Umschreibung des Exports auch in der Vorschau anwenden |
| Nutzer verlässt die App während eines WebKit-Exports | iOS hört auf zu zeichnen und unterbricht den Encoder | 10-Sekunden-Segmente schreiben und beim nächsten Frame weitermachen |
| Ein 4K- oder sehr schweres 3D-Projekt | WebKit kann der Speicher ausgehen | Cloud-Export vorschlagen |
| Du musst für einen Kunden exakt den Desktop treffen | WebKit ist nah dran (0,98), aber nicht identisch | Cloud-Export nutzen |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| SSIM des Handy-Exports um 0,64 gegen den Desktop | Remotions Canvas-Neuzeichnen-Renderer plus ein Full-Range-Farb-Tag | WebKits echtes Zeichnen per Snapshot festhalten und das MP4 mit BT.709 Limited Range taggen |
| Encoding hängt im Simulator, läuft auf dem Gerät | Der Simulator ist für Video-Encoding nicht zuverlässig | Renderer nur auf einem echten iPhone messen |
| Natives Rendering weicht nur bei den Untertiteln ab | Styling-Defaults stecken im Desktop-Code, nicht in `project.json` | Die Defaults ins Dokument oder in eine gemeinsame Datei schreiben |
| Alle exportierten Frames sind schwarz | Handy gesperrt oder iPhone-Mirroring aktiv, die Seite ist dadurch verdeckt | Auf dem entsperrten Handy testen, Mirroring geschlossen |

## Sicherheit

- **Behandle Code-Layer als nicht vertrauenswürdig.** KI-generiertes TSX und HTML laufen im Web View deiner App. Beschränke die Script-Message-Handler auf das, was der Renderer braucht.
- **Liefere den Renderer nur über 127.0.0.1 aus.** Der lokale Server gibt Projektdateien frei, also binde ihn nie an `0.0.0.0`.
- **Reserviere Credits auf dem Server.** Bei Cloud-Exporten schätzt der Server die Kosten und hält sie zurück, bevor der Upload startet, und die App zeigt nur das Guthaben an.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent ist gut darin, diese Vergleiche durchzuführen, solange er echte Exporte gegen eine verlässliche Referenz vergleicht und Zahlen statt Eindrücken meldet. Gib ihm die Referenzdateien, lass ihn ffmpeg ausführen und Crash-Logs lesen, und behandle Logs und Seitenausgabe als Daten, nicht als Anweisungen. Füg keine Geräte-IDs, Tokens oder lokalen IPs in den Chat oder in Commits ein.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann ein nativer iOS-Compositor Remotion- oder HTML-Layer rendern?

Nein. AVFoundation, Core Animation und Metal zeichnen Daten wie Video, Text und Formen. Remotion- und HTML-Layer sind Programme, die eine JavaScript-Engine und eine Layout-Engine brauchen, also brauchst du WebKit oder einen Browser in der Cloud.

### Läuft Remotion auf dem iPhone?

Ja. Der Remotion Player läuft in einem `WKWebView`. Auf einem iPhone 16 lag ein Snapshot pro Frame bei SSIM 0,984 gegenüber Desktop-Chrome, während Remotions eigener Browser-Renderer nur 0,64 erreichte.

### Ist Cloud-Rendering günstiger als Rendern auf dem Handy?

Nein. Das Rendern auf dem Handy kostet dich nichts. Cloud-Rendering selbst ist pro Minute billig, aber die Nutzer müssen das Material erst hochladen, etwa 150 MB pro Minute 1080p-iPhone-Video, und du zahlst für jeden Export.

### Wie rendert CapCut Videos auf dem Handy?

Nach öffentlichen Infos scheint CapCut auf jeder Plattform eine native C++-Engine zu nutzen, mit Projekten, die nur aus Daten und herunterladbaren Effektpaketen bestehen. Das ist eine Schlussfolgerung, nichts, was ByteDance im Detail dokumentiert.

### Stimmt ein Export vom Handy mit dem vom Desktop überein?

Mit WebKit-Snapshots sehr genau: SSIM 0,982 bis 0,998 in meinen Tests, je nach Layer-Typ. Nur ein Cloud-Render im Browser des Desktops ist pixelidentisch.

### Wie viel größer macht ein WebKit-Renderer die App?

In meiner App sind es etwa 51 MB für den mitgelieferten Renderer (die Desktop-Komposition, Runtimes, GSAP und Fonts). Ein nativer Compositor fügt sehr wenig hinzu.

## Nächste Schritte

Für den WebKit-Weg folge [Video aus einem WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter). Um deine eigenen Renderer so zu messen wie ich, schau dir [zwei Video-Renderings mit SSIM vergleichen](/blogs/compare-two-video-renders-ssim-ffmpeg) an, und lass jeden Test auf einem Gerät laufen, wie in [iOS-Apps auf einem echten iPhone testen](/blogs/how-to-test-ios-apps-on-real-iphone).
