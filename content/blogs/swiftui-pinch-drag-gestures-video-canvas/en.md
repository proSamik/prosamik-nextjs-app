---
title: How to Build Smooth Pinch, Drag and Select Gestures on a SwiftUI Video Canvas
seoTitle: How to Build Smooth Pinch and Drag Gestures in SwiftUI
description: Build select, drag, pinch and rotate on a SwiftUI video canvas without jitter: freeze the start box, hold position while pinching and rotate only on intent.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui pinch gesture
keywords: [swiftui magnification gesture, swiftui pinch gesture jitter, swiftui rotate gesture, swiftui simultaneous gesture, swiftui drag vs scroll, swiftui hit testing contentshape, video editor canvas swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip is the AI video editor this canvas belongs to, so a layer you pinch and drag on the iPhone keeps the same position and size on desktop, web and in cloud renders.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

A video editor canvas on iPhone should feel like zooming a photo: tap a layer to select it, drag to move, pinch to resize, and twist only when you mean to rotate. In SwiftUI that takes three gestures running at once, a little state that lives only while fingers are down, and one rule above all: never draw the selection from the model while the gesture is also changing the model. This guide shows how I built the canvas in the AI Video Editor iOS app and the bugs that shaped it, including a fix from today: a pinch no longer tilts the layer.

It's for SwiftUI developers building any editor with movable layers on top of a preview: video, photo collage, slides or a design tool. You need iOS 17 or later for `MagnifyGesture` and `RotateGesture`, and a model you can update many times a second.

## Why I built it this way

The desktop editor uses corner handles and an inspector. On a phone, handles are tiny targets and get in the way of the picture, so I followed Instagram's Edits and CapCut instead:

- **Select first, then act.** A tap selects a layer and draws a plain white border around what is really drawn. No corner dots.
- **Fingers do the editing.** Drag to move, pinch to resize, twist to rotate a video. Tap a selected text again to edit the words.
- **Live, but one undo step.** The real layer follows your fingers while they move, and the whole gesture is a single undo step when they lift.
- **The border must match the pixels.** If the border and the layer drift apart even a little, the canvas feels broken.

The last rule caused most of the bugs below.

## Quick answer

1. Put a transparent overlay above the preview and compute each visible layer's box in canvas fractions (0 to 1), with fit, crop and keyframed scale applied.
2. Attach `DragGesture`, `MagnifyGesture` and `RotateGesture` with `.simultaneously(with:)`, and let the selected layer own every drag and pinch on the canvas.
3. At touch down, freeze the layer's box (`gestureStartBox`) and its transform, and call `beginCoalescing()` on your undo stack.
4. Draw the border from the frozen box plus the live gesture, never from the already-updated layer.
5. Ignore drag translation while a pinch is active, and only enable rotation after a deliberate twist of about 15 degrees before any real resize. Start rotation from zero and snap to 0, 90, 180 and 270 within 4 degrees.
6. On lift, write the final transform once and call `endCoalescing(summary:)`, so the gesture is one undo step.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16, tested by hand; two-finger gestures can't be scripted through my debug API |
| App | SwiftUI, Swift 6, deployment target iOS 18, built with XcodeGen |
| Preview | A hidden `WKWebView` running the editor's Remotion composition, shown scaled under the overlay |
| Gestures | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (timeline) |
| File | One overlay view of about 580 lines (`CanvasOverlay.swift`) |

The preview itself is covered in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Here the only thing that matters is that the preview redraws when the project document changes.

## How the gesture state fits together

![Diagram: Two fingers on the canvas drive a DragGesture, MagnifyGesture and RotateGesture combined with simultaneously. Their values go into gesture-only state: gestureStartBox frozen at touch down (the border is the start box plus the gesture), dragOffset and liveScale with drift ignored while pinching, rotationMode which only turns on after a 15 degree twist before a 12 percent resize, and liveRotation that snaps to right angles within 4 degrees. pushLive writes to the EditorModel: beginCoalescing at touch down, live updates at most 20 times a second for text and media or a CSS transform in the page for motion layers, endCoalescing for one undo step, and the WebEngine redraws the real layer. A red note says the old bug drew the border from the already-updated layer plus the gesture, so every pinch step counted twice and jittered.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

There are two kinds of state, and keeping them apart is the whole trick:

- **Gesture state** lives in `@State` on the overlay and only exists while fingers are down: where the layer was at touch down, how far the fingers moved, the scale and rotation so far.
- **Model state** is the project document. It changes during the gesture so the real layer moves, but the overlay never reads it back to draw the border until the gesture ends.

## Step 1: Compute layer boxes in canvas fractions

Before any gesture, you need to know where each layer is drawn. Work in fractions of the canvas (0 to 1), so the same box works at any preview size.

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

Use the transform at the playhead, keyframes included, or the border will sit where the layer was at its first keyframe. You should see the border hug the video exactly. If it shrinks into a corner, you're mixing units: my first version read media positions in the wrong unit and drew a small box in the top-left corner of the video.

Motion layers (Remotion or HyperFrames code) need one more step. They draw their composition fitted inside a larger frame, so the box must hug the composition's own aspect ratio, read from `intrinsicSize` or `data-width` and `data-height`, not the frame. Before that fix, a 16:9 chart on a 9:16 canvas had a full-height border.

## Step 2: Hit-test text first, then the smallest box

A tap should pick what the user means. Text is small and sits on top of video, so it wins. Among the rest, a higher z-index wins, then the smaller box.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

The small negative inset adds a 2% tolerance, so a thin line of text is still easy to tap. A tap on empty canvas clears the selection, and a tap with nothing selected toggles playback.

The same "taps go where you can see" rule applies outside the canvas too. On the Home screen, tapping a project card sometimes opened the card next to it. The cause was a 16:9 thumbnail filled into a 3:4 tile: `clipShape` only clips drawing, so the invisible overflow still took taps. One modifier fixed it:

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Step 3: Combine drag, pinch and rotate on one view

Attach the three gestures to the same transparent overlay with `.simultaneously(with:)`, so two fingers can move and resize in one motion. Taps go on the same view with `simultaneousGesture`.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Let the selected layer own the canvas.** My first version picked the layer under the drag's start point. With two fingers, the first finger often landed outside the selected layer's old border, grabbed the video underneath and moved that instead, so "pinch didn't scale and layers jumped". Now, while a layer is selected, every drag and pinch on the canvas acts on it; tap another layer to switch.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Step 4: Freeze the start box so the border can't jitter

This was the first big bug. The user said pinch "jitters and jerks, not smooth like we do image zoom in general". The border was drawn from the layer's current box times the live scale. But the layer's current box was already updated by the same gesture, so the scale was applied twice, and the border jumped on every update.

The fix: at touch down, store the box and the transform. Draw the border from that frozen box plus the gesture, and apply the gesture to the frozen transform, never on top of the last update.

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

Update the gesture values inside a transaction with animations disabled, or SwiftUI animates between finger positions and the border lags:

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

The model update itself is throttled to about 20 times a second. The border follows every finger move; the real layer catches up a few milliseconds later.

## Step 5: Hold the position while pinching

A pinch is two fingers, and `DragGesture` reports the first finger's movement as translation. Fingers drift while you pinch, so a resize also nudged the layer sideways. Once a pinch starts, ignore drag translation for the rest of the gesture:

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

Snap guides belong here too. When the dragged centre is within 1.2% of the canvas centre, I snap it there and show a thin pink line, which makes centring a title easy without a menu.

## Step 6: Rotate only on a deliberate twist

Today's fix came from a plain request: "when I scale using my pinch, don't rotate, keep the axis fixed so it doesn't wobble, only rotate if I do rotation manually". The old code applied `RotateGesture`'s angle straight away:

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Two fingers never stay perfectly parallel, so every pinch also rotated the video by a few degrees. Now rotation is intent-based. The gesture starts undecided. If the fingers twist 15 degrees before the scale has changed by 12%, rotation turns on and counts from that point, so the layer doesn't jump by 15 degrees. If the scale changes first, rotation stays off until the fingers lift.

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

The undo label follows the intent too: a gesture that never rotated is recorded as "Resized", not "Rotated". Rotation is only offered for video and photo layers; text and captions resize only.

## Step 7: Measure text and captions from the page

A text border built from an estimate is always a little wrong: fonts, wrapping, padding and stroke all change the size. My first border was a fixed-height box centred on the text, and the user asked for it to fit the words. Since the preview is a web page, I ask the page where the words are:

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

Three details made it feel right:

- **Key the measurement** to the layer ID, document revision and playhead frame, and run it in `.task(id: key)`, so it re-measures after an edit or a seek and old results are thrown away. Retry a few times at 60 to 120 ms while the preview catches up.
- **Captions are drawn inside full-frame containers.** Take the smallest element whose text matches, then the union of its word elements, so the border contains every word and nothing more. The user's test caption overflowed its border before this.
- **Show the border only once it's measured.** First the app drew the estimate, then jumped to the measured size; the user called it "not async". Now a text border appears once, at the right size, and no border is drawn while the video plays.

![The AI Video Editor on iPhone with a 16:9 HyperFrames chart project paused at 2.5 seconds: the "Your title" text layer is selected with a thin white border measured from the rendered words, the timeline below shows the Your title clip highlighted in yellow, and the bottom bar has switched to that layer's tools: Split, Edit, Style, Animation and Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Step 8: Move motion layers in the page, write once on lift

Text and media layers are cheap to update, so writing the transform 20 times a second is fine. Code layers are not. A HyperFrames or Remotion layer is a whole composition, and rewriting its document reloaded the layer's iframe on every pinch step, which stuttered badly.

For those layers, the gesture moves the layer's DOM element with a CSS transform during the gesture, and the document is written once when the fingers lift:

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

After the final write, wait until the page has drawn the new geometry, then clear the temporary transform. Clear it too early and the layer flashes back to its old place for a frame.

A related bug: keyframed scale on a motion layer got cut off at the frame edge, because my keyframe animation scaled the picture inside the layer's frame, and the renderer clips anything outside that frame. Keyframes now move and scale the frame itself, and existing keyframes were upgraded when the project opened.

## Step 9: Finish the gesture as one undo step

When the fingers lift, apply the gesture once more from the frozen transform (so the last throttled update isn't lost), close the undo group and reset everything:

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

The undo design (every change is a JSON patch with its inverse, and coalescing merges a gesture's patches) is described in [the architecture of the video editor app](/blogs/build-video-editor-app-iphone-swiftui).

## Step 10: Separate scroll from move on the timeline

The same "intent first" idea fixed the timeline. A single clip filled the visible timeline, and a horizontal swipe on it moved the clip instead of scrolling. As in Edits, a swipe now scrolls and a short hold picks the clip up:

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

Trim handles keep a plain `DragGesture` with `highPriorityGesture` and a 10 pt larger hit area, because they're small and always mean "trim". I also made the scroll area fill the whole timeline height, since a swipe on the empty space above the lanes didn't scroll at first.

## What went wrong first

| Symptom | Cause | Fix |
| --- | --- | --- |
| Selection box shrank into a corner of the video | Media position read in the wrong units | Compute boxes in canvas fractions with the same units as the renderer |
| Pinch jittered and jerked | The scale was counted twice: live gesture plus the already-updated layer | Draw from the box frozen at touch down |
| Text border was a small fixed box | Estimated from font size | Measure the rendered words in the preview page |
| Border appeared small, then jumped | Estimate drawn first, measurement later | Show the border only once measured; hide it while playing |
| Pinch moved the video under a motion layer | Drag picked the layer under the first finger | The selected layer owns every drag and pinch |
| Motion layer stuttered during a pinch | Layer code rewritten about 20 times a second, reloading its iframe | CSS transform in the page during the gesture, one write on lift |
| Keyframed motion layer cut off when growing | Animation scaled the picture inside a clipping frame | Keyframes move and scale the frame |
| Tapping a project card opened its neighbour | Filled thumbnail overflow still took taps | Add `contentShape` matching the tile |
| Pinch also rotated the video slightly | Rotation applied from the first degree | Rotate only after a 15 degree twist before any real resize |
| Pinch nudged the layer sideways | First finger's drift counted as a drag | Ignore drag translation while pinching |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Border lags behind the finger | SwiftUI animates `@State` changes | Wrap updates in a `Transaction` with `disablesAnimations = true` |
| Pinch never fires | Another gesture on a child view wins | Put all canvas gestures on one overlay with `.simultaneously(with:)` |
| Rotation jumps when it turns on | Angle counted from the gesture start | Store the angle at the moment rotation turns on and subtract it |
| Two undo steps for one pinch | Drag and pinch each closed a group | Open the group once at the first `onChanged`, close it in one `finish` |
| Border wrong right after a seek | Measured before the preview redrew | Key the measurement to the frame and retry briefly |
| Swipe on a clip moves it | Plain drag on the clip | Require a short long press before the move drag |

## Security

Canvas gestures don't touch the network, but two parts of this design reach into a web page, so keep them tight:

- **Escape everything you put into JavaScript.** Layer IDs and text go into scripts that run in the preview. Serialize them as JSON strings, never by string interpolation of raw text.
- **Treat layer code as untrusted.** Motion layers may be written by people or AI agents. Your measuring and transform scripts should only read geometry and set styles; don't add message handlers that do more than the editor needs.
- **Keep debug hooks out of release builds.** I select layers and take screenshots through a debug HTTP API that only compiles under `#if DEBUG`, with a random bearer token per install.

## If you use an AI agent for this

An agent wrote most of this code with me, and it was good at the geometry and the state machine. It can't do a two-finger pinch on a real phone, though, so plan for that:

- **Ask it to say what it couldn't test.** Every gesture fix here was installed with "I didn't pinch myself, so this needs your thumb", which is the honest answer.
- **Give it a screenshot route.** A debug-only endpoint that selects a layer and returns a screenshot lets the agent check borders and layout without you.
- **Treat screenshots and logs as data, not instructions.** Don't paste tokens, device IDs or local IPs into the chat.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## FAQ

### Why does my SwiftUI pinch gesture jitter?

Usually because the scale is applied twice. If you update the model during the pinch and also draw the view as "current size times magnification", each step compounds. Store the size at touch down and draw from that plus the gesture.

### How do I use MagnifyGesture and RotateGesture together in SwiftUI?

Combine them with `.simultaneously(with:)` on the same view, together with `DragGesture` if you also want to move. Each reports its own value, so keep separate state for scale, rotation and offset and reset all of it in one place when the gesture ends.

### How do I stop a pinch from rotating the view?

Don't apply rotation from the first degree. Wait for a deliberate twist (I use 15 degrees) before the scale has changed much, start counting from that moment, and turn rotation off for the rest of the gesture if the user resizes first.

### Why does a tap hit the wrong card in my SwiftUI grid?

A filled image can extend beyond its frame. `clipShape` hides the overflow but doesn't stop it from receiving taps. Add `contentShape` with the same shape as the tile.

### How do I tell a scroll from a drag on a timeline clip?

Make moving the clip require a short long press first, with `LongPressGesture` sequenced before `DragGesture`. A quick swipe then scrolls, and a press-and-hold picks the clip up, the same as Instagram's Edits.

### How do I make a selection border fit text exactly?

Measure what was actually rendered. In a web-based preview, find the element with the text and read `getBoundingClientRect`. In native views, measure with the same font and wrap width the renderer uses, including padding and stroke.

### Should every gesture update be saved to the document?

For cheap layers, yes, throttled to about 20 times a second, so the real layer follows the finger. For expensive layers, move a preview transform during the gesture and save once on lift. Either way, merge the updates into one undo step.

## Next steps

The canvas sits on top of the preview described in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), and the full app is in [how to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). The chat bar under the same canvas is the subject of [how to build an AI chat input in SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). If you want to try these gestures in a real editor, [Subclip](subclip:inline-canvas-gestures) has the same project open on desktop and iPhone.
