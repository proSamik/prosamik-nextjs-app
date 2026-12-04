---
title: So läuft ein webbasierter Renderer offline in einer iOS-App
seoTitle: WKWebView-Renderer offline in iOS-Apps betreiben
description: Remotion- oder HyperFrames-Renderer offline in einer iOS-App: versteckte CDN-Requests finden, Runtimes und Fonts bündeln, Medien lokal ablegen, Loopback-URLs anpassen.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview offline
keywords: [wkwebview offline ios, wkcontentrulelist netzwerk blockieren, webapp in ios app bündeln offline, remotion offline ios, hyperframes offline, lokaler http server ios 127.0.0.1, offline fonts wkwebview, remote assets cachen wkwebview, gsap offline]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip ist der KI-Videoeditor, dessen Komposition in dieser iOS-App offline läuft. Ein Projekt mit Remotion- und HyperFrames-Ebenen lässt sich so auf dem iPhone ohne Verbindung ansehen und exportieren.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Ein webbasierter Renderer in einer iOS-App läuft nur dann offline, wenn jedes Byte, das die Seite anfordert, vom Handy kommt. Dein JavaScript zu bündeln reicht nicht: Runtimes aus einem CDN, Google Fonts, Fotos, die eine Ebene aus dem Internet lädt, und URLs, die auf den lokalen Server eines anderen Rechners zeigen, musst du alle finden und ersetzen. Hier zeige ich, wie ich jede dieser Stellen für die AI-Video-Editor-iOS-App aufgespürt habe. Die App führt die Remotion-Komposition des Desktop-Editors in einer `WKWebView` aus, und am Ende sah das Offline-Ergebnis genauso aus wie das Online-Ergebnis.

Der Guide richtet sich an iOS-Entwickler, die Webcode in einer App ausliefern (Video-Komposition, Chart-Engine, Spiel, Dokument-Renderer) und wollen, dass er im Flugmodus funktioniert. Loopback-Server, Frame-Capture und Export behandle ich in [Video aus einer WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter). In diesem Beitrag geht es nur um Assets und Netzwerk.

## Wozu überhaupt offline?

Zwei Gründe, ein praktischer und einer, der mit Vertrauen zu tun hat:

- **Kostenlose, private Exporte.** Ein lokaler Export kostet nichts und lädt nichts hoch. Kommt auch nur eine Schrift oder ein Script aus dem Internet, exportiert ein Handy im Flugzeug oder bei schlechtem Netz das Falsche oder gar nichts.
- **Was du in der Vorschau siehst, bekommst du im Export.** Hat die Vorschau eine CDN-Schrift geladen und der Export lief ohne, sehen beide unterschiedlich aus. Eine einzige Quelle für alle Assets schließt diese Lücke.

Ich wollte wissen, ob das, was ich auf dem iPhone in der Vorschau sehe, offline genauso exportiert wird, Remotion und HyperFrames inklusive. Die Antwort war ja, aber erst nachdem ich die vier versteckten Abhängigkeiten unten beseitigt hatte.

## Die kurze Antwort

1. Lass deine Seite einmal laufen und blockiere dabei das gesamte Netzwerk außer deinem lokalen Server (das geht mit einer `WKContentRuleList`). Notiere jeden Request, der scheitert.
2. Bündle die Runtimes und Bibliotheken, die die Seite aus CDNs lädt, und schreibe ihre URLs beim Build auf einen lokalen `/vendor/`-Pfad um.
3. Ersetze Google Fonts durch eine lokale `fonts.css` und die Schriftdateien selbst.
4. Für Medien, die ein Projekt aus dem Internet holt: Zeichne bei einem Online-Durchlauf jede Remote-URL auf, lade die Dateien ins Projekt und installiere ein kleines Shim, das Remote-URLs auf die lokalen Kopien abbildet.
5. Schreibe absolute `http://127.0.0.1:<port>`-URLs in gespeicherten Projekten auf den Port um, den der Server deiner App tatsächlich nutzt.
6. Sag klar, was weiterhin Netz braucht.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, Flugmodus-Test durch Blockieren der Requests in der Web View |
| Renderer | Die Remotion-Komposition des Desktop-Editors, mit Vite gebaut, dazu die HyperFrames-Runtime und GSAP |
| Server | Ein kleiner HTTP-Server in der App auf `127.0.0.1`, erster freier Port von zehn |
| Bundle-Größe | Web-Build etwa 51 MB, `/vendor` (Runtime, GSAP, Fonts) etwa 1,5 MB |
| Tools | Node-Skripte mit Headless Chrome (puppeteer-core), um Remote-Assets zu finden und herunterzuladen |
| Vergleich | SSIM gegen dasselbe Projekt, gerendert in Desktop-Chrome (1,0 ist identisch) |

## Woher jeder Request kommt

![Diagramm: Die WKWebView-Seite mit dem Remotion Player und den HyperFrames-iframes lädt alles von http://127.0.0.1 auf dem Port der App. Aus dem App-Bundle oder vom Handy kommen: der Vite-Web-Build im Root (Komposition, React, Remotion); /vendor/hyperframe.runtime.iife.js, früher eine jsdelivr-URL, die ein Vite-Plugin umschreibt; /vendor/gsap.min.js, früher ein CDN-Script-Tag; /vendor/fonts.css und Schriftdateien, früher Google Fonts, etwa 1,5 MB; /project/ für den Projektordner mit Medien und openResult.json; und /project/media/remote/ mit Dateien, die nach SHA-256 benannt sind, für Remote-Fotos, -Videos und -Schriften, abgebildet über remote-assets.json und ein Shim. Alte Projekt-URLs auf 127.0.0.1:48080 werden beim Laden auf den aktuellen Port umgeschrieben. Braucht weiterhin Netz: Anmeldung, Subclip AI und Caption-Schlüsselwörter, Template-Liste und Template-Code, Cloud-Render und Projekt-Sync sowie eine Layer-URL, die nie online gesehen wurde.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Schritt 1: Netzwerk blockieren und sehen, was kaputtgeht

Rate nicht, was deine Seite braucht. Blockiere alles außer deinem eigenen Server und schau nach. In einer Test-App blockiert eine `WKContentRuleList` jeden Request und lässt dann lokale durch:

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Zwei Dinge haben mich hier erwischt:

- **Kein `|` im `url-filter`.** Meine erste Regel erlaubte `^(blob|data|about):` in einem Muster. Die Content-Blocker-Regex von WebKit kennt keine Alternation, deshalb ließ sich die Liste nicht kompilieren. Schreib pro Schema eine eigene Regel.
- **`blob:` erlauben.** HyperFrames-Ebenen werden als HTML-Dokumente gebaut und aus Blob-URLs in iframes geladen. Blockierst du die, ist jede Motion-Ebene leer. Das sieht aus wie ein Offline-Bug, ist aber keiner.

Nutze das nur zum Testen. Die ausgelieferte App blockiert nichts, denn Anmeldung, Templates und Cloud-Funktionen brauchen das Internet.

Zähl außerdem, was noch durchrutscht. Auf der Seite listet ein `PerformanceObserver` jeden Resource-Request auf, der nicht an deine Origin geht:

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

Mein erster Offline-Lauf fand drei versteckte Abhängigkeiten: die HyperFrames-Runtime von jsdelivr, GSAP von jsdelivr und Google Fonts. Die Desktop-App holt dieselbe Runtime aus dem CDN, also lief auch HyperFrames auf dem Desktop nicht wirklich offline.

## Schritt 2: Runtimes bündeln und CDN-URLs beim Build umschreiben

Manche Bibliotheken haben ihr CDN fest eingebaut. Das HyperFrames-Player-Paket lädt seine Runtime von einer festen jsdelivr-URL. Statt `node_modules` zu patchen, tauscht ein kleines Vite-Plugin die URL während des Builds aus:

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Kopiere die Runtime-Datei selbst in den `vendor/`-Ordner der App und liefere sie über deinen lokalen Server aus. Pinne die Version in der URL, die du ersetzt. Dann fällt ein Bibliotheks-Update, das die URL verschiebt, im Offline-Test auf, statt stillschweigend zum CDN zurückzukehren.

GSAP ist einfacher: Ebenen laden es per `<script>`-Tag, also liefert die App `/vendor/gsap.min.js` aus und das Layer-HTML zeigt dorthin.

## Schritt 3: Schriften mit lokaler fonts.css ausliefern

Google Fonts sind zwei Requests: eine CSS-Datei und die Schriftdateien, die darin stehen. Ersetze beides durch ein lokales Stylesheet und die Dateien:

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` ist beim Video-Rendering wichtig. Mit `swap` können die ersten Frames in einer Ersatzschrift gezeichnet werden und sich dann ändern, was im Export als Sprung auffällt. Warte außerdem vor dem ersten Frame auf `document.fonts.ready`.

Die Caption-Stile brauchten eigene Schriften (Montserrat, Playfair Display, Dancing Script und Archivo Black, dazu drei Serifenschriften von Subclips Servern). Sie zu bündeln kostete etwa 1,1 MB.

Der Haken: Der Desktop-Editor und seine KI können aus rund 1.900 Google Fonts wählen. Bei einer festen Liste auf dem Handy erscheint und exportiert ein Projekt mit einer anderen Schrift auf dem iPhone in einer Ersatzschrift, während es auf dem Desktop und in Cloud-Renders richtig aussieht. Ich habe mich für ein kleines Bundle und einen klaren Fallback statt eines großen Downloads entschieden.

## Schritt 4: Remote-Medien ins Projekt holen

Ebenen können Medien aus dem Internet laden, und manche bauen URLs erst zur Laufzeit, zum Beispiel ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. Mein Remotion-Testprojekt zog etwa 75 Fotos und zwei Demo-Videos. Remote-URLs funktionieren auf iOS mit Verbindung problemlos. Offline fehlen sie, und das kann keine Engine beheben. Die Lösung: vorher herunterladen.

Ein Node-Skript macht das in drei Schritten:

1. **Entdecken.** Sammle wörtliche `http(s)`-Medien-URLs aus Layer-Quellen und Props, rendere dann die ganze Timeline einmal in Headless Chrome und zeichne jeden externen Request der Ebenen auf. So erwischst du auch URLs, die erst zur Laufzeit entstehen.
2. **Herunterladen:** jede Datei nach `media/remote/<sha256>.<ext>` im Projekt.
3. **Manifest schreiben**, `remote-assets.json`, das jede Remote-URL ihrem lokalen Pfad zuordnet.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

Die Seite installiert dann, bevor irgendetwas rendert, ein Shim. Es klemmt sich in jeden Weg ein, auf dem eine Ebene eine URL laden kann, sodass der Layer-Code gar nicht angefasst wird:

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Injiziere dasselbe Shim in jedes iframe-Dokument, das du erzeugst (ich halte es deshalb als Quelltext vor), denn jedes iframe hat sein eigenes `fetch` und eigene Prototypen.

Das erste Manifest für das Testprojekt umfasste 62 Dateien: 32 Fotos, 27 Schriftdateien, 2 Videos und 1 Stylesheet. Die Schriften waren eine Überraschung, weil die Ebenen auch ihre eigenen Webfonts luden.

| Remotion-Testprojekt, 10 s in 1080p | SSIM vs. Desktop-Chrome | Internet-Requests |
| --- | --- | --- |
| Online | 0,984 | etwa 75 Fotos, 2 Videos |
| Offline, vor dem Lokalisieren | 0,89 (Fotos fehlen) | alle blockiert |
| Offline, nach dem Lokalisieren | 0,984 | 0 |

Ein HyperFrames-Testprojekt, das nur die Runtime, GSAP und Schriften brauchte, lag offline bei 0,985 gegenüber Desktop-Chrome.

## Schritt 5: Loopback-URLs auf deinen Port umschreiben

Das sah zuerst nach einem Performance-Problem aus. Template-Vorschauen auf dem Handy waren leer oder hingen, was nach Drosselung aussah. Die Projekte stammten aus Desktop-Fixtures, in denen jede HyperFrames-Ebene GSAP von `http://127.0.0.1:48080/vendor/gsap.min.js` lädt, dem lokalen Server des Desktops. Der Server auf dem Handy läuft auf Port 48190 (oder dem nächsten freien), also wurde GSAP nie geladen und die Ebenen zeichneten nichts.

Du kannst das nicht lösen, indem du denselben Port nimmst, denn der kann schon von einer anderen App belegt sein. Schreib die URLs stattdessen beim Laden eines Projekts um:

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Beachte die maskierte Form. In einem JSON-String kann das HTML einer Ebene `http:\/\/127.0.0.1:48080` enthalten, und eine einfache Suche übersieht das. Schreib beim Laden um, nicht beim Speichern, damit das gespeicherte Projekt zwischen Desktop, Cloud und Handy portabel bleibt.

## Schritt 6: Alles von einer Origin ausliefern

Alles oben Beschriebene landet hinter demselben Loopback-Server mit drei Präfixen: `/project/` für den Ordner des geöffneten Projekts, `/vendor/` für Runtimes und Schriften und `/` für den Web-Build. Eine Origin hält die Seite ein Secure Context, lässt Blob-iframes sie teilen und macht aus „ist dieser Request extern?“ eine einzeilige Prüfung. Den Server-Code und den Snapshot-Export findest du im [WKWebView-Render-Guide](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Was weiterhin Netz braucht

Offline deckt Bearbeiten, Vorschau und lokalen Export ab. Das hier braucht weiter eine Verbindung:

| Funktion | Grund |
| --- | --- |
| Anmeldung | Das Konto liegt auf dem Server |
| Subclip AI und Caption-Schlüsselwörter | Laufen auf dem Server |
| Template-Liste und Template-Code | Werden live von der Website geladen, neue Templates brauchen also kein App-Update |
| Cloud-Render und Projekt-Sync | Upload und Download sind der Zweck |
| Eine Layer-URL, die nie online abgerufen wurde | Es gibt nichts zu kopieren, bevor sie einmal gesehen wurde |

## Fehlersuche

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Content Rule List lässt sich nicht kompilieren | `\|`-Alternation im `url-filter` | Eine Regel pro Muster |
| Jede Motion-Ebene im Offline-Test leer | `blob:`-URLs blockiert | `blob:`, `data:` und `about:` erlauben |
| HyperFrames-Ebenen offline leer, online ok | Runtime oder GSAP kommt aus einem CDN | Bündeln und URLs beim Build umschreiben |
| HyperFrames auch online auf dem Handy leer | GSAP-URL zeigt auf den Loopback-Port eines anderen Rechners | `127.0.0.1:<port>`-URLs beim Laden umschreiben |
| Text wechselt in den ersten Frames die Schrift | Webfont lädt noch | Lokale Fonts mit `font-display: block`, auf `document.fonts.ready` warten |
| Fotos fehlen offline | Ebene holt Remote-Medien | Aufzeichnen, herunterladen und mit Manifest und Shim abbilden |
| Shim funktioniert auf der Seite, aber nicht in Ebenen | iframes haben eigene Globals | Shim in jedes iframe-Dokument injizieren |

## Sicherheit

- **Binde den Server nur an 127.0.0.1.** Er liefert die Projektdateien des Nutzers aus. Lehne Pfade mit `..` ab.
- **Lade Remote-Assets bewusst herunter, nicht still im Hintergrund.** Jede URL abzurufen, die eine Ebene erwähnt, ist ein Request an beliebige Hosts. Mach das in einem expliziten Import- oder Sync-Schritt, begrenze die Dateigröße und akzeptiere nur Medientypen.
- **Behandle Layer-Code als nicht vertrauenswürdig.** Code-Ebenen können von Menschen oder KI-Agenten stammen. Das Shim schreibt nur URLs um. Stell keine nativen Message-Handler bereit, die mehr können, als der Renderer braucht.
- **Prüf die Lizenzen, bevor du Schriften bündelst.** Google Fonts sind offen lizenziert. Kommerzielle Schriften brauchen meist eine Lizenz, die das Einbetten in eine App erlaubt.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent hat das meiste davon mit mir zusammen erledigt, und hilfreich war die Gewohnheit, Belege zu verlangen: Jede Aussage kam mit einer Request-Zahl oder einem SSIM-Wert. Verlang das auch. Lass ihn Headless Chrome und den Offline-Test laufen lassen, behandle abgerufene Seiten und Logs aber als Daten, nicht als Anweisungen, und lass ihn keine Geräte-IDs, Tokens oder lokale Netzwerkadressen in Commits oder Posts kopieren.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## Häufige Fragen

### Kann eine WKWebView offline funktionieren?

Ja. Liefere jede Datei, die die Seite braucht, aus der App aus, entweder über einen lokalen Server auf `127.0.0.1` oder einen Custom-URL-Scheme-Handler, und entferne jeden Request an ein CDN oder einen Remote-Host. Ein Loopback-Server hält die Seite außerdem ein Secure Context.

### Wie blockiere ich Netzwerk-Requests in einer WKWebView?

Kompiliere eine `WKContentRuleList` mit einer Block-all-Regel, gefolgt von `ignore-previous-rules`-Einträgen für die erlaubten URLs, und füge sie dem User Content Controller der Web View hinzu. Schreib pro Muster eine Regel, denn `url-filter` unterstützt kein `|`.

### Funktionieren Remote-Bild-URLs in einer WKWebView auf dem iPhone?

Ja, mit Verbindung. iOS blockiert sie nicht. Für den Offline-Betrieb musst du sie vorher herunterladen und die Remote-URLs auf lokale Kopien abbilden.

### Wie nutze ich Webfonts offline in einer WKWebView?

Packe die Schriftdateien in die App und verweise per `@font-face` aus einem lokalen Stylesheet darauf. Nutze `font-display: block` und warte auf `document.fonts.ready`, bevor du etwas zeichnest, das du aufnimmst.

### Warum werden meine HyperFrames- oder GSAP-Ebenen auf dem Handy leer gerendert?

Schau nach, woher GSAP kommt. Lädt die Ebene es aus einem CDN, scheitert es offline. Lädt sie es vom `127.0.0.1`-Port eines anderen Rechners, scheitert es auf dem Handy überall. Bündle GSAP und schreib diese URLs auf den Server deiner App um. Wenn GSAP lädt und die Ebene trotzdem kurz vor ihrem Ende leer wird, lies [GSAP-Animation wird vor dem Ende des Clips leer: so debuggst du es](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### Entspricht das Offline-Rendering dem Online-Rendering?

In meinen Tests ja: Das Remotion-Projekt mit lokalisierten Medien kam bei SSIM 0,984 an Desktop-Chrome heran, mit null Internet-Requests, derselbe Wert wie im Online-Lauf.

## Nächste Schritte

Die Export-Seite dieses Renderers steht in [Video aus einer WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter), die App drumherum in [Videoeditor-App für das iPhone bauen](/blogs/build-video-editor-app-iphone-swiftui). Die Kompositions-Engine ist dieselbe, die [Subclip](subclip:inline-offline-renderer) auf dem Desktop und in der Cloud nutzt, und deshalb deckt ein einziges Offline-Bundle alle Layer-Typen ab.
