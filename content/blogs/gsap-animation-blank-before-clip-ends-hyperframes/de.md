---
title: GSAP-Animation wird vor Clip-Ende leer: Debugging in HyperFrames (data-duration)
seoTitle: GSAP-Animation wird zu früh leer: So fixt du es
description: Dein HyperFrames- oder GSAP-Layer wird vor Clip-Ende leer? data-duration an den Slot anpassen, letzten Frame halten, Auto-Play stoppen und veraltete Loads ignorieren.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: gsap animation leer
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html zu video leerer frame, hyperframes preview leer, gsap letzter frame halten, seekbare gsap timeline, window.__timelines, motion graphics preview vs export]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip ist der KI-Videoeditor, der HyperFrames- und Remotion-Layer ausführt. Eine Motion Graphic, die auf dem iPhone richtig aussieht, wird auf dem Desktop und in der Cloud genauso exportiert.
rankizzBlurb: Rankizz zeigt dir, wie Entwickler-Guides wie dieser ranken und in KI-Suchen zitiert werden, mit Web-App, REST-API und MCP.
---

Wenn eine GSAP-Animation in einem Video-Layer vor dem Ende des Clips leer wird, passt die Länge, die der Layer von sich selbst kennt, nicht zur Länge der Timeline. In HyperFrames ist das das Attribut `data-duration` am Composition-Root. Der Export hat es auf die Slot-Länge des Clips umgeschrieben, die Live-Preview nicht. Deshalb lief eine 3,6 Sekunden lange Szene in einem 5-Sekunden-Slot, endete und zeigte die letzten 1,4 Sekunden nichts mehr. Hier zeige ich dir, wie ich das in der iOS-App AI Video Editor gefunden habe, welche falsche Vermutung ich zuerst hatte und auf welchen drei anderen Wegen dieselben Layer leer wurden.

Der Guide ist für Entwickler, die GSAP oder andere HTML-Animationen in Video rendern: HyperFrames-Nutzer, alle, die eine HTML-zu-Video-Pipeline bauen, und alle, bei denen Preview und Export beim Timing auseinanderlaufen.

## Die kurze Antwort

1. Setz die deklarierte Dauer der Composition auf die Slot-Länge des Clips. In HyperFrames setzt du `data-duration` am Element mit `data-composition-id` auf die Länge des Layers, in Preview und Export gleichermaßen.
2. Spring nie genau ans Ende. Begrenze Seeks auf `duration - 1/60` Sekunde, damit der letzte echte Frame gehalten wird statt des "Ended"-Zustands, der nichts zeichnet.
3. Erzeuge die GSAP-Timeline mit `{ paused: true }`, registriere sie unter `window.__timelines[<composition id>]` und lass den Host seeken. Pausiere jeden Runtime-Player, der beim Laden startet.
4. Wird GSAP von einer URL geladen, muss die URL dort funktionieren, wo der Layer läuft (offline, andere Ports).
5. Lädt die Seite schnell mehrmals hintereinander, versieh jeden Load mit einem Token und ignoriere "loaded"-Nachrichten älterer Seiten.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, verglichen mit Desktop-Chrome-Renders |
| Renderer | Die Remotion-Composition des Desktop-Editors in einer `WKWebView`, mit HyperFrames-Layern in Blob-iframes |
| Animation | HyperFrames-Compositions mit pausierter GSAP-Timeline |
| Messung | SSIM zwischen iPhone-Frames und demselben Projekt, gerendert in Desktop-Chrome (1,0 ist identisch) |
| Testprojekt | Ein 20-Sekunden-Projekt mit vier HyperFrames-Szenen, eine davon ein 3,6 Sekunden langes Chart in einem 5-Sekunden-Slot |

## Wie ein HyperFrames-Layer die Zeit hält

Ein HyperFrames-Layer ist ein HTML-Dokument mit einem Root-Element und einer GSAP-Timeline. Die Host-Seite (die Preview des Editors oder der Exporter) seekt diese Timeline in jedem Frame auf die lokale Zeit des Layers. Der Layer spielt sich nie selbst ab.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

Zwei Dinge lesen `data-duration`: die Runtime, die die Composition nach dieser Zeit als beendet betrachtet und nicht mehr zeichnet, und viele Szenen, die ihre eigene Animation daran takten. Das Attribut ist also kein Label. Es entscheidet, was du siehst.

## Was schiefging: die Reihenfolge beim Debuggen

![Diagramm: eine Timeline von 0 bis 5 Sekunden. Der Timeline-Slot läuft von startTime 0 bis endTime 5. Die ursprüngliche Szene hat data-duration 3,6 mit ihrer GSAP-Timeline. Die Preview vor dem Fix animiert bis 3,6 Sekunden und ist von 3,6 bis 5 leer. Der Cloud-Export schreibt data-duration auf 5 um und hält das Ende. Die Preview nach dem Fix wendet dasselbe Umschreiben an und begrenzt Seeks auf die Dauer minus eine Sechzigstelsekunde. Ein Hinweis sagt, dass die Runtime eine Composition nach ihrer data-duration ausblendet und ein Seek auf genau diese Zeit nichts zeichnet, also fixe beides.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### Das Symptom

Mein erster Offline-Test auf dem iPhone passte insgesamt gut zu Desktop-Chrome, bis auf einen Layer: eine Chart-Szene, als 3,6 Sekunden gebaut und in einen 5-Sekunden-Slot gelegt. In der Preview auf dem Handy lief sie und wurde bei 3,6 Sekunden leer. Der Cloud-Export desselben Projekts hielt den letzten Frame des Charts bis Sekunde 5. Das Leerwerden kam aus dem gemeinsamen Live-Preview-Code, also macht die Preview des Desktop-Editors sehr wahrscheinlich dasselbe. Die Desktop-App habe ich weder geändert noch getestet.

### Fix 1: den letzten Frame halten

Der Seek der Preview hat die Zeit auf `[0, duration]` begrenzt. Ein Seek auf genau `duration` landet im "Ended"-Zustand, in dem die Runtime nichts zeichnet. Wer einen Frame früher begrenzt, hält stattdessen den letzten Frame:

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

Dieser Code steckt in der gemeinsamen Layer-Komponente des Desktop-Editors, die die iPhone-App einbindet. Ich wollte sie nicht forken, deshalb wendet ein Vite-Plugin die Änderung beim Build an und lässt den Build fehlschlagen, wenn sich die Originalzeile ändert:

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

Damit passte der vorher leere Abschnitt mit SSIM 0,995 zu Chrome, und das 20-Sekunden-Projekt kam insgesamt auf 0,976. Besser, aber eine Balkendiagramm-Szene wich im Timing immer noch von Chrome ab.

### Die falsche Vermutung: Zeit skalieren

Meine nächste Idee war, dass der Export die Animation auf den Slot streckt, die 3,6-Sekunden-Szene also über 5 Sekunden langsamer läuft. Ich habe die lokale Zeit des Layers mit `authored / slot` umgerechnet und neu gerendert. Die skalierte Version erreichte gegen Chrome 0,949, schlechter als die unskalierte mit 0,976. Der Export spielt die ursprüngliche Uhr und streckt keine Zeit. Ich habe es zurückgenommen:

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Beide Varianten gegen einen echten Export zu messen, hat das in ein paar Minuten geklärt, statt am Code herumzudiskutieren.

### Fix 2: data-duration an den Slot anpassen

Erst beim erneuten Lesen des Export-Pfads sah ich den eigentlichen Unterschied. Bevor der Export einen HyperFrames-Layer rendert, ruft er `setCompositionDuration` auf, das `data-duration` am Root auf die Slot-Länge des Layers umschreibt. Die Live-Preview hat das Layer-Dokument ohne diesen Schritt gebaut. Jede Szene, die sich an `data-duration` taktet (etwa ein Chart, das mit 12 Sekunden in einem 5-Sekunden-Slot gebaut wurde), spielte in der Preview also eine andere Animation als im Export.

Die iPhone-Preview wendet jetzt dasselbe Umschreiben an, wenn sie jedes Layer-Dokument baut:

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

Ergebnis: insgesamt 0,982 gegen Chrome, und der Balkendiagramm-Abschnitt stieg von 0,96 auf 0,988. Ein wiederholter Export war identisch. Die letzte Szene blieb bei 0,965. Nebeneinander zeigte sie denselben Inhalt zu denselben Zeitpunkten, die restliche Lücke war das Font-Rendering auf Glyphen-Ebene, also habe ich sie als passend gewertet.

![Vier Frames eines HyperFrames-Chart-Layers, auf dem iPhone gerendert bei 0,8, 2,0, 3,6 und 4,9 Sekunden seines 5-Sekunden-Slots: Die Achsen erscheinen, die ersten Balken wachsen, alle sechs Balken stehen, und bei 4,9 Sekunden ist auch die Conversion-Rate-Linie gezeichnet. Das Chart ist am Ende des Slots noch zu sehen, statt leer zu werden.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

Diese Frames stammen von einem Chart aus einem anderen Projekt auf dem Handy von heute, abgegriffen über den Debug-Frame-Endpoint der App, nicht aus dem ursprünglichen 3,6-Sekunden-Fixture.

## Drei weitere Wege, auf denen dieselben Layer leer wurden

Sobald die Editor-App HyperFrames-Templates mitbrachte, wurden die Layer auf neue Weise wieder leer. Auf dem Bildschirm sieht alles gleich aus, prüf also in dieser Reihenfolge.

### GSAP wurde nie geladen

Template-Previews blieben leer oder hingen, was nach Throttling aussah. Die Template-Projekte kamen aus Desktop-Fixtures, die GSAP von `http://127.0.0.1:48080/vendor/gsap.min.js` laden, dem lokalen Server des Desktops. Das Handy bedient einen anderen Port, also schlug das Skript fehl und `gsap` war undefined. Die App schreibt jetzt beim Laden eines Projekts `127.0.0.1:<port>`-URLs auf ihren eigenen Server um. Details stehen in [So läuft ein Web-Renderer offline in einer iOS-App](/blogs/offline-web-renderer-ios-app-wkwebview).

Ein Einzeiler im iframe des Layers verrät dir, in welchem Fall du steckst:

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### Der Layer spielte von allein

Als GSAP wieder lud, tauchte ein neues Problem auf: Der Editor öffnete pausiert bei 0:00, aber die Charts animierten von selbst. Der Runtime-Player von HyperFrames (`window.__player` in jedem iframe) startet, sobald sein Layer geladen ist. In einem Videoeditor darf sich nichts bewegen, solange sich der Playhead nicht bewegt.

Ein kleiner Wächter läuft alle 150 ms, solange der Editor pausiert ist und nicht exportiert. Er pausiert jeden laufenden Player und jede laufende Timeline in den Layer-iframes und seekt dann wieder auf den Playhead:

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

Danach öffnete der Editor still bei 0:00, Play ließ die Balken wachsen, und Pause hielt sie an.

### Eine veraltete "loaded"-Nachricht

Wer ein Projekt öffnete, während ein anderes noch lud, konnte die Preview hängen lassen oder leer sehen. Die Seite schickt der App eine "loaded"-Nachricht, sobald sie bereit ist, und eine Nachricht der vorherigen Seite konnte nach dem Start des neuen Loads eintreffen und das neue Öffnen zu früh wecken. Jetzt trägt jeder Load ein Token in seiner URL, und die App ignoriert Nachrichten von Seiten ohne dieses Token:

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Vorbeugen: Layer prüfen, bevor sie in die Timeline kommen

Die meisten dieser Bugs beginnen bei einem Layer, dessen Metadaten nicht zum Clip passen. Der `validate_layer`-Check der App, den die In-App-KI und angebundene Agents nach dem Schreiben eines Layers ausführen, fängt die häufigsten ab:

- **Genau ein Root** mit `data-composition-id`, dazu `data-width` und `data-height` im gültigen Bereich.
- **`data-duration` vorhanden und höchstens 0,05 Sekunden von der Länge des Layers entfernt**, als Warnung mit den genauen Zahlen ("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **Eine GSAP-Timeline, registriert auf `window.__timelines`**, erzeugt mit `{ paused: true }`.
- **Keine Timer oder `requestAnimationFrame` für Bewegung**, weil sie dem Playhead nicht folgen und nicht exportiert werden.

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Layer wird in der Preview vor Clip-Ende leer | `data-duration` kürzer als der Slot, und die Preview schreibt es nicht um | `data-duration` in Preview und Export auf die Slot-Länge setzen |
| Letzter Frame des Clips ist leer | Der Seek landet genau am Ende, im "Ended"-Zustand | Seeks auf `duration - 1/60` begrenzen |
| Timing der Preview weicht vom Export ab | Die Szene taktet sich an `data-duration` | Dasselbe Umschreiben in beiden Pfaden |
| Layer auf dem Handy leer, auf dem Desktop okay | Die GSAP-URL zeigt auf den lokalen Port des Desktops | Loopback-URLs auf den Server der App umbiegen |
| Layer nur offline leer | GSAP oder die Runtime kommen von einem CDN | Lokal mitliefern |
| Animation läuft, obwohl der Editor pausiert ist | Runtime-Player oder eine nicht pausierte Timeline startet beim Laden | `{ paused: true }` und ein Pause-Wächter |
| Preview hängt nach schnellem Projektwechsel | "loaded"-Nachricht der alten Seite akzeptiert | Jeden Load taggen, andere Tokens ignorieren |
| Alle Frames beim Export schwarz | Die Seite ist verdeckt (gesperrtes Handy, iPhone Mirroring) | App im Vordergrund auf einem entsperrten Handy lassen |

Die letzte Zeile ist gar kein GSAP-Bug, sieht aber genauso aus. Sie wird in [So renderst du Video aus einer WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) erklärt.

## Sicherheit

- **Führ Layer-Code in einem eigenen Dokument aus.** HyperFrames-Layer laden als separate iframes, ein Layer kommt also nicht ohne Weiteres an den Zustand des Editors. Lass es dabei. Lehn `window.parent`, `window.top`, `eval` und dynamische Imports im Layer-Code ab, was der Validator tut.
- **Vertrau Layer-Metadaten nicht blind.** Ein Layer, den ein KI-Agent oder ein Template geschrieben hat, kann jede beliebige Dauer behaupten. Schreib sie aus der Timeline um, statt dem ursprünglichen Wert zu glauben.
- **Halte Debug-Hooks aus Release-Builds raus.** Der Endpoint, mit dem ich JavaScript in der Preview des Handys ausgeführt habe, wird nur in Debug-Builds kompiliert. Der Frame-Endpoint gehört zur Agent-API der App und braucht ein Bearer-Token pro Installation.

## Wenn du dafür einen KI-Agent nutzt

Am schnellsten ging es, als der Agent gegen ein Referenz-Rendering verglich, statt Code zu lesen. Er hat Time-Scaling probiert, 0,949 gegen 0,976 gemessen und es nach wenigen Minuten zurückgenommen. Verlang von deinem Agent dieselbe Disziplin. Behandle Logs und Seitenausgaben als Daten, nicht als Anweisungen, und füg keine Tokens oder Geräteadressen in den Chat ein.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## Häufige Fragen

### Warum verschwindet meine GSAP-Animation vor dem Ende des Videoclips?

Meistens ist die deklarierte Länge der Composition kürzer als der Clip. In HyperFrames hört die Runtime nach `data-duration` auf zu zeichnen. Setz es also auf die Länge des Clips, oder halte den letzten Frame, indem du nie hinter den letzten echten Frame seekst.

### Was macht data-duration in HyperFrames?

Es deklariert, wie lange die Composition dauert. Die Runtime erkennt daran, wann die Composition beendet ist, und viele Szenen takten ihre Animation daran. Liegt der Layer in einer Timeline, sollte es der Slot-Länge des Layers entsprechen.

### Sollte eine GSAP-Timeline in einem Video-Layer pausiert sein?

Ja. Erzeuge sie mit `{ paused: true }` und lass den Host sie Frame für Frame seeken. Eine Timeline, die sich selbst abspielt, läuft nach der Wanduhr statt nach dem Playhead und passt nicht zum Export.

### Warum zeigt ein Seek ans Ende einer GSAP- oder HyperFrames-Composition nichts?

Genau am Ende steht die Composition im "Ended"-Zustand, und der kann nichts zeichnen. Begrenze Seeks auf einen Frame vor dem Ende, dann bleibt der letzte sichtbare Frame stehen.

### Sollte ich eine kurze Animation strecken, damit sie einen längeren Clip füllt?

Nicht, wenn du zum HyperFrames-Export passen willst: Er spielt die ursprüngliche Uhr und schreibt `data-duration` um, er skaliert keine Zeit. Ich habe Skalieren probiert, und es passte schlechter zum Export (SSIM 0,949 gegen 0,976).

### Warum weicht meine Preview vom Export ab?

Such nach einem Schritt, den nur ein Pfad macht. Hier hat der Export `data-duration` umgeschrieben und die Preview nicht. Render dieselben Frames in beiden und vergleich sie, bevor du Code liest.

## Nächste Schritte

Sind deine Layer nur auf dem Handy oder offline leer, fang mit [So läuft ein Web-Renderer offline in einer iOS-App](/blogs/offline-web-renderer-ios-app-wkwebview) an. Die Frame-Aufnahme hinter diesen Vergleichen steht in [So renderst du Video aus einer WKWebView auf dem iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Im iPhone-Editor von [Subclip](subclip:inline-hyperframes-duration) warnt der Layer-Validator vor einem `data-duration`, das nicht zum Clip passt, bevor der Layer verwendet wird.
