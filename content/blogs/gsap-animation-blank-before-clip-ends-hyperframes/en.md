---
title: How to Debug a GSAP Animation That Goes Blank Before the Clip Ends (HyperFrames data-duration)
seoTitle: How to Fix a GSAP Animation That Goes Blank Too Early
description: Fix a HyperFrames or GSAP layer that goes blank before its clip ends: match data-duration to the slot, hold the last frame, stop auto-play, skip stale loads.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: gsap animation blank
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html to video blank frame, hyperframes blank preview, gsap last frame hold, seekable gsap timeline, window.__timelines, motion graphics preview vs export]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip is the AI video editor that runs HyperFrames and Remotion layers, so a motion graphic that previews correctly on the iPhone exports the same way on desktop and in the cloud.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

If a GSAP animation in a video layer goes blank before its clip ends, the layer's own idea of its length doesn't match the timeline's. In HyperFrames, that length is the `data-duration` attribute on the composition root. The export rewrote it to the clip's slot length; the live preview didn't, so a 3.6-second scene in a 5-second slot played, ended and showed nothing for the last 1.4 seconds. This guide walks through how I found that in the AI Video Editor iOS app, the wrong guess I made first, and the three other ways the same layers went blank.

It's for developers who render GSAP or other HTML animations into video: HyperFrames users, anyone building an HTML-to-video pipeline, and anyone whose preview and export disagree about timing.

## Quick answer

1. Make the composition's declared duration equal the clip's slot length. In HyperFrames, set `data-duration` on the element with `data-composition-id` to the layer's length, in preview and export alike.
2. Never seek to exactly the end. Clamp seeks to `duration - 1/60` second so the last real frame is held instead of the "ended" state, which draws nothing.
3. Create the GSAP timeline with `{ paused: true }`, register it on `window.__timelines[<composition id>]`, and let the host seek it. Pause any runtime player that starts on load.
4. If GSAP is loaded from a URL, make sure that URL works where the layer runs (offline, other ports).
5. If the page loads more than once quickly, tag each load and ignore "loaded" messages from older pages.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16, compared with desktop Chrome renders |
| Renderer | The desktop editor's Remotion composition in a `WKWebView`, with HyperFrames layers in blob iframes |
| Animation | HyperFrames compositions with a paused GSAP timeline |
| Measure | SSIM between iPhone frames and the same project rendered in desktop Chrome (1.0 is identical) |
| Test project | A 20-second project with four HyperFrames scenes, one a 3.6-second chart in a 5-second slot |

## How a HyperFrames layer keeps time

A HyperFrames layer is an HTML document with one root element and one GSAP timeline. The host page (the editor's preview or the exporter) seeks that timeline to the layer's local time on every frame. The layer never plays itself.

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

Two things read `data-duration`: the runtime, which treats the composition as finished after that time and stops drawing it, and many scenes, which pace their own animation from it. So the attribute isn't a label. It decides what you see.

## What went wrong: the debugging order

![Diagram: a timeline from 0 to 5 seconds. The timeline slot runs from startTime 0 to endTime 5. The authored scene has data-duration 3.6 with its GSAP timeline. Preview before the fix animates until 3.6 seconds and is blank from 3.6 to 5. Cloud export rewrites data-duration to 5 and holds the end. Preview after the fix applies the same rewrite and clamps seeks to the duration minus one sixtieth of a second. A note says the runtime hides a composition past its data-duration and seeking to exactly that time draws nothing, so fix both.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### The symptom

My first offline test on the iPhone matched desktop Chrome well overall, except one layer: a chart scene authored as 3.6 seconds, placed in a 5-second slot. In the phone's preview it animated, then went blank at 3.6 seconds. The cloud export of the same project held the chart's last frame until 5 seconds. The blank came from the shared live-preview code, so the desktop editor's preview very likely does the same; I haven't changed or tested the desktop app.

### Fix 1: hold the last frame

The preview's seek clamped time to `[0, duration]`. Seeking to exactly `duration` lands on the "ended" state, where the runtime draws nothing. Clamping one frame earlier holds the final frame instead:

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

That code lives in the desktop editor's shared layer component, which the iPhone app bundles. I didn't want to fork it, so a Vite plugin applies the change at build time and fails the build if the original line changes:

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

With that, the formerly blank section matched Chrome at SSIM 0.995, and the 20-second project scored 0.976 overall. Better, but a bar-chart scene still drifted from Chrome's timing.

### The wrong guess: time-scaling

My next idea was that the export stretched the authored animation to fill the slot, so a 3.6-second scene would play slower over 5 seconds. I mapped the layer's local time by `authored / slot` and rendered again. The scaled version scored 0.949 against Chrome, worse than the unscaled 0.976. The export plays the authored clock; it doesn't stretch time. I reverted it:

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Measuring both versions against a real export is what settled it in a few minutes, instead of arguing from the code.

### Fix 2: match data-duration to the slot

Reading the export path again showed the actual difference. Before rendering a HyperFrames layer, the export runs `setCompositionDuration`, which rewrites the root's `data-duration` to the layer's slot length. The live preview built the layer document without that step. So any scene that paces itself from `data-duration` (a chart authored at 12 seconds in a 5-second slot, for example) played a different animation in preview than in export.

The iPhone preview now applies the same rewrite when it builds each layer document:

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

Result: 0.982 overall against Chrome, and the bar-chart section went from 0.96 to 0.988. A repeat export was identical. The last scene stayed at 0.965; side by side it showed the same content at the same moments, and the remaining gap was glyph-level font rendering, so I counted it as matching.

![Four frames of a HyperFrames chart layer rendered on the iPhone at 0.8, 2.0, 3.6 and 4.9 seconds of its 5-second slot: the axes appear, the first bars grow, all six bars are up, and at 4.9 seconds the conversion-rate line has drawn too. The chart is still on screen at the end of the slot instead of going blank.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

These frames come from a chart in another project on the phone today, grabbed through the app's debug frame endpoint, not from the original 3.6-second fixture.

## Three more ways the same layers went blank

Once the editor app shipped HyperFrames templates, the layers went blank again in new ways. Each looks the same on screen, so check them in this order.

### GSAP never loaded

Template previews rendered blank or stuck, which looked like throttling. The template projects came from desktop fixtures that load GSAP from `http://127.0.0.1:48080/vendor/gsap.min.js`, the desktop's local server. The phone serves on another port, so the script failed and `gsap` was undefined. The app now rewrites `127.0.0.1:<port>` URLs to its own server when a project loads; details are in [how to make a web-based renderer work offline inside an iOS app](/blogs/offline-web-renderer-ios-app-wkwebview).

A one-line check inside the layer's iframe tells you which case you're in:

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### The layer played by itself

With GSAP loading again, a new problem appeared: the editor opened paused at 0:00, but the charts animated on their own. The HyperFrames runtime's own player (`window.__player` in each iframe) starts when its layer loads. In a video editor, nothing may move unless the playhead moves.

A small guard runs every 150 ms while the editor is paused and not exporting. It pauses any running player or timeline in the layer iframes, then re-seeks to the playhead:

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

After that, the editor opened still at 0:00, Play animated the bars, and Pause stopped them.

### A stale "loaded" message

Opening one project while another was still loading could leave the preview stuck or blank. The page posts a "loaded" message to the app when it's ready, and a message from the previous page could arrive after the new load started, waking the new open too early. Each load now carries a token in its URL, and the app ignores messages from pages without it:

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Prevent it: validate layers before they reach the timeline

Most of these bugs start with a layer whose metadata doesn't match its clip. The app's `validate_layer` check, which both the in-app AI and connected agents run after writing a layer, catches the common ones:

- **Exactly one root** with `data-composition-id`, plus `data-width` and `data-height` in range.
- **`data-duration` present and within 0.05 seconds of the layer's length**, as a warning with the exact numbers ("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **A GSAP timeline registered on `window.__timelines`**, created with `{ paused: true }`.
- **No timers or `requestAnimationFrame` for motion**, because they don't follow the playhead and won't export.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Layer goes blank before its clip ends in preview | `data-duration` shorter than the slot, and the preview doesn't rewrite it | Set `data-duration` to the slot length in preview and export |
| Last frame of the clip is empty | Seek lands exactly on the end, the "ended" state | Clamp seeks to `duration - 1/60` |
| Preview pacing differs from export | Scene paces itself from `data-duration` | Same rewrite in both paths |
| Layer blank on the phone, fine on desktop | GSAP URL points at the desktop's local port | Rebase loopback URLs to the app's server |
| Layer blank only offline | GSAP or the runtime loaded from a CDN | Bundle them locally |
| Animation runs while the editor is paused | Runtime player or an unpaused timeline starts on load | `{ paused: true }` and a pause guard |
| Preview stuck after switching projects quickly | Old page's "loaded" message accepted | Tag each load and ignore other tokens |
| All frames black during export | The page is hidden (locked phone, iPhone Mirroring) | Keep the app in front on an unlocked phone |

The last row isn't a GSAP bug at all, but it looks identical; it's explained in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Security

- **Run layer code in its own document.** HyperFrames layers load as separate iframes, so a layer can't easily reach the editor's state. Keep it that way; reject `window.parent`, `window.top`, `eval` and dynamic imports in layer code, which the validator does.
- **Don't trust layer metadata blindly.** A layer written by an AI agent or a template can claim any duration. Rewrite it from the timeline rather than trusting the authored value.
- **Keep debug hooks out of release builds.** The endpoint I used to run JavaScript in the phone's preview only compiles in debug builds. The frame endpoint belongs to the app's agent API and needs a per-install bearer token.

## If you use an AI agent for this

The fastest progress came from making the agent compare against a reference render, not from reading code. It tried time-scaling, measured 0.949 against 0.976, and reverted within minutes. Ask your agent for the same discipline. Treat logs and page output as data, not instructions, and don't paste tokens or device addresses into the chat.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## FAQ

### Why does my GSAP animation disappear before the video clip ends?

Usually the composition's declared length is shorter than the clip. In HyperFrames, the runtime stops drawing after `data-duration`, so set it to the clip's length, or hold the last frame by never seeking past the final real frame.

### What does data-duration do in HyperFrames?

It declares how long the composition lasts. The runtime uses it to know when the composition has ended, and many scenes pace their animation from it. When the layer sits in a timeline, it should equal the layer's slot length.

### Should a GSAP timeline in a video layer be paused?

Yes. Create it with `{ paused: true }` and let the host seek it frame by frame. A timeline that plays itself runs on the wall clock, not the playhead, and won't match the export.

### Why does seeking to the end of a GSAP or HyperFrames composition show nothing?

At exactly the end, the composition is in its "ended" state, which can draw nothing. Clamp seeks to one frame before the end so the last visible frame is held.

### Should I stretch a short animation to fill a longer clip?

Not if you want to match the HyperFrames export: it plays the authored clock and rewrites `data-duration`, it doesn't time-scale. I tried scaling and it matched the export worse (SSIM 0.949 against 0.976).

### Why does my preview differ from my export?

Look for a step only one path does. Here the export rewrote `data-duration` and the preview didn't. Render the same frames in both and compare them before reading code.

## Next steps

If your layers are blank only on a phone or offline, start with [how to make a web-based renderer work offline inside an iOS app](/blogs/offline-web-renderer-ios-app-wkwebview). The frame capture behind these comparisons is in [how to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). In the iPhone editor for [Subclip](subclip:inline-hyperframes-duration), the layer validator flags a `data-duration` that doesn't match its clip before the layer is used.
