---
title: So baust du flüssige Pinch-, Drag- und Auswahl-Gesten auf einem SwiftUI-Video-Canvas
seoTitle: Pinch- und Drag-Gesten in SwiftUI ohne Ruckeln
description: Auswählen, Ziehen, Zoomen und Drehen auf einem SwiftUI-Video-Canvas ohne Ruckeln: Startbox einfrieren, beim Pinch die Position halten, nur bewusst rotieren.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui pinch gesture
keywords: [swiftui magnification gesture, swiftui pinch gesture ruckelt, swiftui rotate gesture, swiftui simultaneous gesture, swiftui drag vs scroll, swiftui hit testing contentshape, video editor canvas swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip ist der KI-Videoeditor, zu dem dieser Canvas gehört. Ein Layer, den du auf dem iPhone zoomst und verschiebst, behält Position und Größe auch auf Desktop, im Web und in Cloud-Renderings.
rankizzBlurb: Rankizz zeigt, wie Entwickler-Guides wie dieser ranken und in der KI-Suche zitiert werden, mit Web-App, REST-API und MCP.
---

Ein Video-Editor-Canvas auf dem iPhone sollte sich anfühlen wie das Zoomen in einem Foto: Layer antippen, zum Auswählen, ziehen zum Verschieben, pinchen zum Skalieren und nur dann drehen, wenn du wirklich drehen willst. In SwiftUI brauchst du dafür drei Gesten, die gleichzeitig laufen, ein bisschen State, der nur lebt, solange die Finger unten sind, und eine Regel über allem: Zeichne die Auswahl nie aus dem Modell, während dieselbe Geste das Modell gerade verändert. In diesem Guide zeige ich, wie ich den Canvas in der AI-Video-Editor-iOS-App gebaut habe und welche Bugs ihn geformt haben, darunter ein Fix von heute: Ein Pinch kippt den Layer nicht mehr.

Der Guide ist für SwiftUI-Entwickler, die irgendeinen Editor mit beweglichen Layern über einer Vorschau bauen: Video, Fotocollage, Slides oder ein Design-Tool. Du brauchst iOS 17 oder neuer für `MagnifyGesture` und `RotateGesture` und ein Modell, das du mehrmals pro Sekunde aktualisieren kannst.

## Warum ich es so gebaut habe

Der Desktop-Editor arbeitet mit Eck-Handles und einem Inspector. Auf dem Handy sind Handles winzige Ziele und verdecken das Bild, deshalb habe ich mich an Instagram Edits und CapCut orientiert:

- **Erst auswählen, dann handeln.** Ein Tap wählt einen Layer aus und zeichnet einen schlichten weißen Rand um das, was wirklich gezeichnet wird. Keine Eckpunkte.
- **Die Finger bearbeiten.** Ziehen verschiebt, Pinch skaliert, Drehen rotiert ein Video. Tipp einen ausgewählten Text noch mal an, um die Wörter zu bearbeiten.
- **Live, aber ein Undo-Schritt.** Der echte Layer folgt deinen Fingern, während sie sich bewegen, und die ganze Geste ist ein einziger Undo-Schritt, sobald du loslässt.
- **Der Rand muss zu den Pixeln passen.** Wenn Rand und Layer auch nur ein bisschen auseinanderlaufen, fühlt sich der Canvas kaputt an.

Die letzte Regel hat die meisten der Bugs unten verursacht.

## Die kurze Antwort

1. Leg ein transparentes Overlay über die Vorschau und berechne die Box jedes sichtbaren Layers in Canvas-Anteilen (0 bis 1), inklusive Fit, Crop und Keyframe-Skalierung.
2. Hänge `DragGesture`, `MagnifyGesture` und `RotateGesture` mit `.simultaneously(with:)` an und lass den ausgewählten Layer jeden Drag und Pinch auf dem Canvas besitzen.
3. Friere beim Touch-down die Box des Layers (`gestureStartBox`) und seine Transform ein und ruf `beginCoalescing()` an deinem Undo-Stack auf.
4. Zeichne den Rand aus der eingefrorenen Box plus der Live-Geste, nie aus dem schon aktualisierten Layer.
5. Ignoriere die Drag-Translation, solange ein Pinch aktiv ist, und aktiviere die Rotation erst nach einer bewussten Drehung von etwa 15 Grad, bevor es eine echte Größenänderung gab. Starte die Rotation bei null und raste bei 0, 90, 180 und 270 innerhalb von 4 Grad ein.
6. Schreib beim Loslassen die finale Transform einmal und ruf `endCoalescing(summary:)` auf, damit die Geste ein Undo-Schritt ist.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Gerät | iPhone 16, von Hand getestet; Zwei-Finger-Gesten lassen sich über meine Debug-API nicht skripten |
| App | SwiftUI, Swift 6, Deployment Target iOS 18, gebaut mit XcodeGen |
| Vorschau | Ein verstecktes `WKWebView`, das die Remotion-Komposition des Editors rendert, skaliert unter dem Overlay angezeigt |
| Gesten | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (Timeline) |
| Datei | Eine Overlay-View mit rund 580 Zeilen (`CanvasOverlay.swift`) |

Die Vorschau selbst behandle ich in [Video aus einer WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter). Hier zählt nur, dass sich die Vorschau neu zeichnet, wenn sich das Projektdokument ändert.

## Wie der Gesten-State zusammenspielt

![Diagramm: Zwei Finger auf dem Canvas steuern eine DragGesture, MagnifyGesture und RotateGesture, kombiniert mit simultaneously. Ihre Werte landen im Gesten-State: gestureStartBox beim Touch-down eingefroren (der Rand ist die Startbox plus die Geste), dragOffset und liveScale, wobei Drift beim Pinch ignoriert wird, rotationMode, der sich erst nach 15 Grad Drehung vor 12 Prozent Größenänderung einschaltet, und liveRotation, die innerhalb von 4 Grad an rechten Winkeln einrastet. pushLive schreibt ins EditorModel: beginCoalescing beim Touch-down, Live-Updates höchstens 20-mal pro Sekunde für Text und Medien oder eine CSS-Transform in der Seite für Motion-Layer, endCoalescing für einen Undo-Schritt, und die WebEngine zeichnet den echten Layer neu. Eine rote Notiz sagt: Der alte Bug zeichnete den Rand aus dem schon aktualisierten Layer plus der Geste, also zählte jeder Pinch-Schritt doppelt und ruckelte.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

Es gibt zwei Arten von State, und sie auseinanderzuhalten ist der ganze Trick:

- **Gesten-State** lebt in `@State` im Overlay und existiert nur, solange Finger unten sind: wo der Layer beim Touch-down war, wie weit sich die Finger bewegt haben, Skalierung und Rotation bisher.
- **Modell-State** ist das Projektdokument. Es ändert sich während der Geste, damit sich der echte Layer bewegt, aber das Overlay liest es nie zurück, um den Rand zu zeichnen, bis die Geste vorbei ist.

## Schritt 1: Layer-Boxen in Canvas-Anteilen berechnen

Vor jeder Geste musst du wissen, wo jeder Layer gezeichnet wird. Rechne in Anteilen des Canvas (0 bis 1), dann funktioniert dieselbe Box bei jeder Vorschaugröße.

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

Nimm die Transform an der Playhead-Position, Keyframes eingeschlossen, sonst sitzt der Rand dort, wo der Layer beim ersten Keyframe war. Du solltest sehen, wie der Rand das Video exakt umschließt. Schrumpft er in eine Ecke, mischst du Einheiten: Meine erste Version las Medienpositionen in der falschen Einheit und zeichnete eine kleine Box oben links im Video.

Motion-Layer (Remotion- oder HyperFrames-Code) brauchen einen weiteren Schritt. Sie zeichnen ihre Komposition eingepasst in einen größeren Frame, also muss die Box dem Seitenverhältnis der Komposition selbst folgen, gelesen aus `intrinsicSize` oder `data-width` und `data-height`, nicht dem Frame. Vor diesem Fix hatte ein 16:9-Chart auf einem 9:16-Canvas einen Rand in voller Höhe.

## Schritt 2: Erst Text treffen, dann die kleinste Box

Ein Tap soll das treffen, was der Nutzer meint. Text ist klein und liegt über dem Video, also gewinnt er. Unter den übrigen gewinnt der höhere z-Index, dann die kleinere Box.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

Der kleine negative Inset gibt 2 % Toleranz, damit sich auch eine dünne Textzeile gut antippen lässt. Ein Tap auf leeren Canvas hebt die Auswahl auf, und ein Tap ohne Auswahl schaltet die Wiedergabe um.

Dieselbe Regel „Taps gehen dorthin, wo du etwas siehst“ gilt auch außerhalb des Canvas. Auf dem Home-Screen öffnete ein Tap auf eine Projektkarte manchmal die Karte daneben. Die Ursache war ein 16:9-Thumbnail, das in eine 3:4-Kachel gefüllt wurde: `clipShape` beschneidet nur das Zeichnen, also nahm der unsichtbare Überstand trotzdem Taps an. Ein Modifier hat es gelöst:

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Schritt 3: Drag, Pinch und Rotate auf einer View kombinieren

Häng die drei Gesten mit `.simultaneously(with:)` an dasselbe transparente Overlay, dann können zwei Finger in einer Bewegung verschieben und skalieren. Taps kommen mit `simultaneousGesture` an dieselbe View.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Der ausgewählte Layer besitzt den Canvas.** Meine erste Version nahm den Layer unter dem Startpunkt des Drags. Bei zwei Fingern landete der erste Finger oft außerhalb des alten Rands des ausgewählten Layers, griff das Video darunter und verschob das stattdessen. Daher: „Pinch skalierte nicht und Layer sprangen“. Jetzt wirkt jeder Drag und Pinch auf dem Canvas auf den ausgewählten Layer, solange einer ausgewählt ist; tipp einen anderen Layer an, um zu wechseln.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Schritt 4: Startbox einfrieren, damit der Rand nicht ruckelt

Das war der erste große Bug. Der Nutzer sagte, der Pinch „ruckelt und zuckt, nicht glatt wie beim normalen Bild-Zoom“. Der Rand wurde aus der aktuellen Box des Layers mal Live-Skalierung gezeichnet. Aber die aktuelle Box war schon von derselben Geste aktualisiert worden, also wurde die Skalierung doppelt angewendet, und der Rand sprang bei jedem Update.

Die Lösung: Speichere beim Touch-down die Box und die Transform. Zeichne den Rand aus dieser eingefrorenen Box plus der Geste und wende die Geste auf die eingefrorene Transform an, nie auf das letzte Update.

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

Aktualisiere die Gestenwerte in einer Transaction mit deaktivierten Animationen, sonst animiert SwiftUI zwischen den Fingerpositionen und der Rand hinkt hinterher:

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

Das Modell-Update selbst wird auf etwa 20 pro Sekunde gedrosselt. Der Rand folgt jeder Fingerbewegung; der echte Layer holt ein paar Millisekunden später auf.

## Schritt 5: Beim Pinch die Position halten

Ein Pinch sind zwei Finger, und `DragGesture` meldet die Bewegung des ersten Fingers als Translation. Beim Pinch driften die Finger, also schob eine Größenänderung den Layer auch seitlich. Sobald ein Pinch beginnt, ignoriere die Drag-Translation für den Rest der Geste:

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

Auch Snap-Guides gehören hierher. Liegt die gezogene Mitte innerhalb von 1,2 % der Canvas-Mitte, rastet sie dort ein und zeigt eine dünne pinke Linie. So zentrierst du einen Titel ohne Menü.

## Schritt 6: Nur bei bewusster Drehung rotieren

Der Fix von heute kam aus einem schlichten Wunsch: „Wenn ich mit dem Pinch skaliere, nicht rotieren, die Achse fest lassen, damit nichts wackelt, nur drehen, wenn ich es manuell mache.“ Der alte Code wendete den Winkel von `RotateGesture` sofort an:

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Zwei Finger bleiben nie perfekt parallel, also drehte jeder Pinch das Video auch um ein paar Grad. Jetzt hängt die Rotation von der Absicht ab. Die Geste startet unentschieden. Drehen sich die Finger um 15 Grad, bevor sich die Skalierung um 12 % geändert hat, schaltet sich die Rotation ein und zählt ab diesem Punkt, damit der Layer nicht um 15 Grad springt. Ändert sich zuerst die Skalierung, bleibt die Rotation aus, bis die Finger loslassen.

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

Das Undo-Label folgt ebenfalls der Absicht: Eine Geste, die nie rotiert hat, wird als „Resized“ gespeichert, nicht als „Rotated“. Rotation gibt es nur für Video- und Foto-Layer; Text und Untertitel lassen sich nur skalieren.

## Schritt 7: Text und Untertitel aus der Seite messen

Ein Textrand aus einer Schätzung liegt immer ein bisschen daneben: Schriften, Umbrüche, Padding und Kontur ändern die Größe. Mein erster Rand war eine Box fester Höhe, mittig um den Text, und der Nutzer wollte, dass er zu den Wörtern passt. Weil die Vorschau eine Webseite ist, frage ich die Seite, wo die Wörter sind:

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

Drei Details haben es rund gemacht:

- **Schlüssle die Messung** nach Layer-ID, Dokument-Revision und Playhead-Frame und führe sie in `.task(id: key)` aus, damit nach einer Änderung oder einem Seek neu gemessen wird und alte Ergebnisse verworfen werden. Versuch es ein paar Mal im Abstand von 60 bis 120 ms, während die Vorschau nachzieht.
- **Untertitel werden in Containern in voller Framegröße gezeichnet.** Nimm das kleinste Element, dessen Text passt, dann die Vereinigung seiner Wort-Elemente, damit der Rand jedes Wort enthält und nichts darüber hinaus. Der Test-Untertitel des Nutzers ragte vorher aus seinem Rand.
- **Zeig den Rand erst, wenn er gemessen ist.** Zuerst zeichnete die App die Schätzung und sprang dann auf die gemessene Größe; der Nutzer nannte das „not async“. Jetzt erscheint ein Textrand einmal, in der richtigen Größe, und während das Video läuft, wird kein Rand gezeichnet.

![Der AI Video Editor auf dem iPhone mit einem 16:9-HyperFrames-Chart-Projekt, pausiert bei 2,5 Sekunden: Der Text-Layer „Your title“ ist ausgewählt, mit einem dünnen weißen Rand, der aus den gerenderten Wörtern gemessen wurde. Die Timeline darunter hebt den Clip Your title gelb hervor, und die untere Leiste zeigt jetzt die Werkzeuge dieses Layers: Split, Edit, Style, Animation und Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Schritt 8: Motion-Layer in der Seite bewegen, beim Loslassen einmal schreiben

Text- und Medien-Layer sind billig zu aktualisieren, da ist es in Ordnung, die Transform 20-mal pro Sekunde zu schreiben. Code-Layer nicht. Ein HyperFrames- oder Remotion-Layer ist eine ganze Komposition, und das Neuschreiben des Dokuments lud bei jedem Pinch-Schritt das iframe des Layers neu, was stark ruckelte.

Bei diesen Layern bewegt die Geste das DOM-Element des Layers während der Geste mit einer CSS-Transform, und das Dokument wird einmal geschrieben, wenn die Finger loslassen:

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

Warte nach dem finalen Schreiben, bis die Seite die neue Geometrie gezeichnet hat, und entferne dann die temporäre Transform. Entfernst du sie zu früh, blitzt der Layer für einen Frame an seine alte Stelle zurück.

Ein verwandter Bug: Keyframe-Skalierung auf einem Motion-Layer wurde am Framerand abgeschnitten, weil meine Keyframe-Animation das Bild innerhalb des Layer-Frames skalierte und der Renderer alles außerhalb dieses Frames abschneidet. Keyframes bewegen und skalieren jetzt den Frame selbst, und bestehende Keyframes wurden beim Öffnen des Projekts umgestellt.

## Schritt 9: Die Geste als einen Undo-Schritt beenden

Wenn die Finger loslassen, wende die Geste noch einmal auf die eingefrorene Transform an (damit das letzte gedrosselte Update nicht verloren geht), schließ die Undo-Gruppe und setz alles zurück:

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

Das Undo-Design (jede Änderung ist ein JSON-Patch mit seinem Inversen, und Coalescing fasst die Patches einer Geste zusammen) beschreibe ich in [der Architektur der Video-Editor-App](/blogs/build-video-editor-app-iphone-swiftui).

## Schritt 10: Scrollen und Verschieben auf der Timeline trennen

Dieselbe Idee „erst die Absicht“ hat die Timeline repariert. Ein einzelner Clip füllte die sichtbare Timeline, und ein horizontaler Swipe darauf verschob den Clip, statt zu scrollen. Wie in Edits scrollt jetzt ein Swipe, und ein kurzes Halten hebt den Clip auf:

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

Trim-Handles behalten eine einfache `DragGesture` mit `highPriorityGesture` und einer um 10 pt größeren Trefferfläche, weil sie klein sind und immer „trimmen“ bedeuten. Außerdem füllt die Scrollfläche jetzt die ganze Timeline-Höhe, denn ein Swipe auf dem leeren Platz über den Spuren scrollte anfangs nicht.

## Was zuerst schiefging

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Auswahlbox schrumpfte in eine Ecke des Videos | Medienposition in der falschen Einheit gelesen | Boxen in Canvas-Anteilen mit denselben Einheiten wie der Renderer berechnen |
| Pinch ruckelte und zuckte | Die Skalierung wurde doppelt gezählt: Live-Geste plus der schon aktualisierte Layer | Aus der beim Touch-down eingefrorenen Box zeichnen |
| Textrand war eine kleine Box fester Größe | Aus der Schriftgröße geschätzt | Die gerenderten Wörter in der Vorschau-Seite messen |
| Rand erschien klein und sprang dann | Erst die Schätzung gezeichnet, später die Messung | Rand erst nach der Messung zeigen; während der Wiedergabe ausblenden |
| Pinch bewegte das Video unter einem Motion-Layer | Drag nahm den Layer unter dem ersten Finger | Der ausgewählte Layer besitzt jeden Drag und Pinch |
| Motion-Layer ruckelte beim Pinch | Layer-Code etwa 20-mal pro Sekunde neu geschrieben, das iframe lud jedes Mal neu | CSS-Transform in der Seite während der Geste, ein Schreibvorgang beim Loslassen |
| Keyframe-Motion-Layer beim Wachsen abgeschnitten | Animation skalierte das Bild innerhalb eines beschneidenden Frames | Keyframes bewegen und skalieren den Frame |
| Tap auf eine Projektkarte öffnete die Nachbarin | Überstand des gefüllten Thumbnails nahm noch Taps an | `contentShape` passend zur Kachel ergänzen |
| Pinch drehte das Video leicht mit | Rotation ab dem ersten Grad angewendet | Erst nach 15 Grad Drehung vor einer echten Größenänderung rotieren |
| Pinch schob den Layer seitlich | Drift des ersten Fingers als Drag gezählt | Drag-Translation beim Pinch ignorieren |

## Troubleshooting

| Symptom | Ursache | Fix |
| --- | --- | --- |
| Rand hinkt dem Finger hinterher | SwiftUI animiert `@State`-Änderungen | Updates in eine `Transaction` mit `disablesAnimations = true` packen |
| Pinch feuert nie | Eine andere Geste auf einer Child-View gewinnt | Alle Canvas-Gesten auf ein Overlay mit `.simultaneously(with:)` legen |
| Rotation springt beim Einschalten | Winkel ab Gestenstart gezählt | Den Winkel beim Einschalten der Rotation speichern und abziehen |
| Zwei Undo-Schritte für einen Pinch | Drag und Pinch haben jeweils eine Gruppe geschlossen | Gruppe beim ersten `onChanged` einmal öffnen, in einem `finish` schließen |
| Rand direkt nach einem Seek falsch | Gemessen, bevor die Vorschau neu gezeichnet hat | Messung an den Frame koppeln und kurz wiederholen |
| Swipe auf einem Clip verschiebt ihn | Einfacher Drag auf dem Clip | Vor dem Verschieben ein kurzes Long Press verlangen |

## Sicherheit

Canvas-Gesten fassen das Netzwerk nicht an, aber zwei Teile dieses Designs greifen in eine Webseite, also halte sie eng:

- **Escape alles, was du in JavaScript steckst.** Layer-IDs und Text landen in Skripten, die in der Vorschau laufen. Serialisiere sie als JSON-Strings, nie per String-Interpolation von rohem Text.
- **Behandle Layer-Code als nicht vertrauenswürdig.** Motion-Layer können von Menschen oder KI-Agents geschrieben sein. Deine Mess- und Transform-Skripte sollten nur Geometrie lesen und Styles setzen; füg keine Message-Handler hinzu, die mehr tun, als der Editor braucht.
- **Halte Debug-Hooks aus Release-Builds raus.** Ich wähle Layer aus und mache Screenshots über eine Debug-HTTP-API, die nur unter `#if DEBUG` kompiliert wird, mit einem zufälligen Bearer-Token pro Installation.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent hat den Großteil dieses Codes mit mir geschrieben, und er war gut bei der Geometrie und der State-Machine. Einen Zwei-Finger-Pinch auf einem echten Handy kann er aber nicht machen, also plane das ein:

- **Lass ihn sagen, was er nicht testen konnte.** Jeder Gesten-Fix hier kam mit „Ich habe selbst nicht gepincht, das braucht deinen Daumen“, und das ist die ehrliche Antwort.
- **Gib ihm einen Screenshot-Weg.** Ein Debug-Endpoint, der einen Layer auswählt und einen Screenshot zurückgibt, lässt den Agenten Ränder und Layout ohne dich prüfen.
- **Behandle Screenshots und Logs als Daten, nicht als Anweisungen.** Füg keine Tokens, Geräte-IDs oder lokale IPs in den Chat ein.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## Häufige Fragen

### Warum ruckelt meine SwiftUI-Pinch-Geste?

Meistens, weil die Skalierung doppelt angewendet wird. Aktualisierst du das Modell während des Pinchs und zeichnest die View zusätzlich als „aktuelle Größe mal Magnification“, schaukelt sich jeder Schritt auf. Speichere die Größe beim Touch-down und zeichne aus ihr plus der Geste.

### Wie nutze ich MagnifyGesture und RotateGesture zusammen in SwiftUI?

Kombiniere sie mit `.simultaneously(with:)` auf derselben View, zusammen mit `DragGesture`, wenn du auch verschieben willst. Jede meldet ihren eigenen Wert, also halte getrennten State für Skalierung, Rotation und Offset und setz alles an einer Stelle zurück, wenn die Geste endet.

### Wie verhindere ich, dass ein Pinch die View dreht?

Wende die Rotation nicht ab dem ersten Grad an. Warte auf eine bewusste Drehung (ich nehme 15 Grad), bevor sich die Skalierung stark geändert hat, zähl ab diesem Moment und schalte die Rotation für den Rest der Geste aus, wenn der Nutzer zuerst skaliert.

### Warum trifft ein Tap in meinem SwiftUI-Grid die falsche Karte?

Ein gefülltes Bild kann über seinen Frame hinausragen. `clipShape` blendet den Überstand aus, hindert ihn aber nicht daran, Taps zu bekommen. Ergänze `contentShape` mit derselben Form wie die Kachel.

### Wie unterscheide ich Scrollen und Ziehen bei einem Timeline-Clip?

Verlang für das Verschieben des Clips zuerst ein kurzes Long Press: `LongPressGesture` vor `DragGesture` sequenziert. Ein schneller Swipe scrollt dann, und Gedrückthalten hebt den Clip auf, genau wie in Instagram Edits.

### Wie lasse ich einen Auswahlrand genau um Text sitzen?

Miss, was tatsächlich gerendert wurde. In einer webbasierten Vorschau findest du das Element mit dem Text und liest `getBoundingClientRect`. In nativen Views misst du mit derselben Schrift und Umbruchbreite wie der Renderer, inklusive Padding und Kontur.

### Soll jedes Gesten-Update im Dokument gespeichert werden?

Bei billigen Layern ja, auf etwa 20 pro Sekunde gedrosselt, damit der echte Layer dem Finger folgt. Bei teuren Layern bewegst du während der Geste eine Vorschau-Transform und speicherst einmal beim Loslassen. In beiden Fällen fasst du die Updates zu einem Undo-Schritt zusammen.

## Nächste Schritte

Der Canvas sitzt über der Vorschau, die ich in [Video aus einer WKWebView auf dem iPhone rendern](/blogs/render-video-wkwebview-iphone-avassetwriter) beschreibe, und die ganze App steckt in [So baust du eine Video-Editor-App für das iPhone](/blogs/build-video-editor-app-iphone-swiftui). Die Chatleiste unter demselben Canvas ist das Thema von [So baust du eine KI-Chat-Eingabe in SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). Wenn du diese Gesten in einem echten Editor ausprobieren willst: In [Subclip](subclip:inline-canvas-gestures) ist dasselbe Projekt auf Desktop und iPhone offen.
