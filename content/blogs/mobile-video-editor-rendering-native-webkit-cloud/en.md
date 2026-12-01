---
title: How to Choose Between Native, WebKit and Cloud Rendering for a Mobile Video Editor
seoTitle: How to Choose Native, WebKit or Cloud Video Rendering
description: Pick a renderer for an iPhone video editor: native AVFoundation, WebKit snapshots or a cloud render, compared on SSIM, speed, app size, offline use and cost.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: mobile video editor rendering
keywords: [mobile video editor rendering, ios video rendering options, remotion on ios, native vs webkit rendering, cloud video rendering cost, how capcut renders video, wkwebview video export, avfoundation video compositor, offline video export iphone]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip is the AI video editor behind this decision, so one project with Remotion and HyperFrames layers previews and exports on the iPhone, on desktop and in the cloud.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

A mobile video editor has three ways to turn a project into an MP4: a native compositor (AVFoundation and Core Animation on iOS), the phone's own web engine (WebKit), or a server in the cloud. The right choice depends on what your layers are made of, how close the phone's output has to be to the desktop's, and who pays for the render. This post is the decision I made for the AI Video Editor iPhone app, with the numbers I measured on an iPhone 16 before choosing.

It's a decision guide, not a build guide. If you've already picked WebKit and want the snapshot pipeline, read [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). For the whole app around it, see [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui).

## Quick answer

1. **Your project is pure data** (video, text, captions, shapes, presets): render natively. It's the fastest and cheapest, and it works offline.
2. **Your project contains code** (React or Remotion components, HTML and CSS, GSAP, three.js): a native compositor can't draw it. Render it in WebKit on the phone or in Chrome in the cloud.
3. **The phone's export must match the desktop pixel for pixel**: render in the cloud, in the same browser the desktop uses.
4. **"The phone matches its own preview" is enough**: render in WebKit on the phone by capturing one snapshot per frame, and offer the cloud as an option.

I chose option 4. The phone renders every export for free and offline, and "Export in the cloud" stays available for long or heavy videos.

## What I was choosing for

The desktop editor, [Subclip](subclip:inline-render-decision), stores each project as one `project.json` that the desktop app, the web app, the cloud renderer and now the iPhone all read. Many of its layers aren't data. Remotion layers are TSX components, HyperFrames layers are HTML with GSAP timelines, and three.js layers are WebGL scenes. AI agents write many of them, so the set of possible layers has no end.

That one fact decided most of the question. Anything that has to draw those layers needs a JavaScript engine and a browser layout engine.

## Environment

| Item | Value |
| --- | --- |
| Device | iPhone 16, iOS 27.2 (the Simulator for comparison only) |
| Desktop reference | The desktop editor's own exports, and the cloud renderer (Remotion in headless Chrome) |
| Test projects | Real fixture projects: a talking-head video with captions, 4 Remotion layers, HyperFrames charts, three.js scenes, and a 3-minute mix of 20 Remotion and 16 HyperFrames layers |
| Match metric | SSIM from ffmpeg (1.000 = identical), see [how to compare two video renders with SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Test dates | 28 November 2026 |

## The three options side by side

![Diagram: The same project.json, which holds video, text, captions and code layers, can go to three renderers. Native Swift with AVFoundation and Core Animation draws only data layers; the spike rendered 20 seconds of 1080p in 3.3 to 5.8 seconds at SSIM 0.985. WebKit on the phone, with a WKWebView snapshot per frame, draws every layer type with the desktop's own code, free and offline at about 10 fps, at SSIM 0.982 to 0.998 against Chrome, and shipped as the default export. The cloud, Remotion in headless Chrome, gives exact desktop pixels but costs credits and an upload of about 150 MB per minute of 1080p footage, and shipped as an option. Remotion's own web renderer on the iPhone was rejected at SSIM 0.64.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Need | Native (AVFoundation) | WebKit on the phone | Cloud (Chrome) |
| --- | --- | --- | --- |
| Draws code layers (TSX, HTML, three.js) | No | Yes | Yes |
| Match against the desktop (SSIM) | 0.985 on data layers | 0.982 to 0.998 | Same renderer as desktop |
| Speed at 1080p | 3.4x to 6.1x realtime | About 10 fps (a 1-minute video takes about 3 minutes) | Fast render, but the upload comes first |
| Works offline | Yes | Yes, if media and fonts are stored locally | No |
| Cost per export | Free | Free | Credits, plus your server bill |
| App size | Small | About 51 MB for the bundled renderer | Nothing extra |
| Effects must be written twice | Yes, every new effect | No | No |
| Leaving the app mid-export | Not tested | Pauses, resumes from the last segment | Keeps rendering |

## Option 1: native rendering

A native compositor draws each frame with AVFoundation, Core Animation or Metal. On 28 November I built a small Swift spike that read the real `project.json` and drew a talking-head project (video, title, lower third, captions) with no browser at all.

- **It was fast.** 20 seconds of 1080p took 3.3 to 5.8 seconds, about 103 to 183 fps.
- **It was close.** Whole-frame SSIM against the desktop export was 0.985, after I matched the caption font size by eye. Per region: title 0.968, lower third 0.977, captions 0.943.
- **It hit the real limit.** It can't draw a Remotion component or a HyperFrames page, because those are programs, not data. Every new effect would also have to be built twice, once in TypeScript and once in Swift, and kept equal with tests.

The spike also found a schema trap: caption styling wasn't fully in the document. The fixture named a Playfair Display preset at 90 px, but the desktop actually drew Inter at about 58 px because of defaults in its TypeScript renderer. A second renderer reads only what's written down, so every hidden default becomes a visible difference.

Choose native if your editor is a closed set of effects you control. That's the CapCut model, covered below.

## Option 2: WebKit on the phone

iOS ships WebKit, which runs React, HTML, CSS, GSAP and WebGL. So the phone can run the desktop's own composition code. The question was how to turn that into frames, and the first answer was wrong.

| Attempt on the iPhone 16 | Result |
| --- | --- |
| Remotion's own in-browser renderer (`renderMediaOnWeb`, WebCodecs) | Encoded at 11.6 fps, but SSIM only 0.64 against the desktop. Text spacing and CSS 3D drifted, and blacks were grey |
| Same, with the color range tag fixed | SSIM 0.80. The text and 3D gaps stayed |
| Seek the page, take a WKWebView snapshot per frame, encode with `AVAssetWriter` | SSIM 0.984 on Remotion layers, 0.985 on HyperFrames, 300 of 300 frames exact, repeat exports identical (1.000) |

The difference is what draws the pixels. Remotion's web renderer redraws the page into a canvas with its own code, so any measurement where it disagrees with WebKit shows up in the video. A snapshot captures WebKit's real drawing, which is the same thing the preview shows. My first thought had been "it's screenshots in the end", and taking that literally fixed the accuracy too.

After the remaining fixes (remote media stored with the project, fonts and runtimes bundled, a HyperFrames duration bug), the final numbers against desktop Chrome were:

| Content | SSIM | Repeat export identical |
| --- | --- | --- |
| Remotion layers, 0 internet requests | 0.984 | Yes |
| HyperFrames layers | 0.982 | Yes |
| three.js inside Remotion or HyperFrames | 0.998 | Yes |
| Captions, text and audio | 0.985 | Yes |
| 3-minute export, app sent to the background midway | All 5,400 frames, about 50 MB of app memory | Yes |

The costs are real but bounded. Exports run at about 10 fps, the renderer bundle adds about 51 MB to the app, iOS stops WebKit drawing when the app is in the background, and very heavy 3D or 4K projects can hit WebKit's memory limit.

## Option 3: cloud rendering

The cloud renderer already existed for the desktop app: Remotion in headless Chrome on Cloudflare Containers, with the video split into chunks and stitched back together. It's the reference renderer, so its output is the desktop's output.

The surprise was where the cost sits. Rendering is cheap; my notes from the cloud renderer put it at a few cents per output minute or less. Getting the footage there is the expensive part for a phone user:

| 1 minute of 1080p iPhone footage with captions | Cloud export | Phone export |
| --- | --- | --- |
| Upload | About 150 MB, 2 to 3 minutes on cellular | None |
| Render | Seconds | About 3 minutes with WebKit |
| Download | About 20 MB | None |
| Works offline or on bad signal | No | Yes |
| Cost to you | Per minute, at scale | $0 |

If the project is already synced to the cloud, the upload mostly disappears and the cloud wins on speed. For footage that only exists on the phone, it rarely does.

## Why I chose WebKit plus an optional cloud export

The decision came from a chain of questions I asked during testing, and each answer moved it.

- **"So Remotion and HyperFrames won't work on the phone?"** They do. Native can't draw them, but WebKit can, and the cloud can.
- **"So the best option is the cloud?"** Only for exact desktop pixels. Preview can never be in the cloud, because scrubbing needs instant frames, so the phone needs a renderer anyway.
- **"If I preview on the iPhone and render on the iPhone, it's the same?"** Yes, if preview and export use one drawing path. That became the rule: the iPhone matches itself. Snapshots made it match the desktop at about 0.98 as well.

So the app ships this way:

1. **Preview:** always on the phone, in WebKit.
2. **Default export:** on the phone, WebKit snapshots, free and offline.
3. **Option:** "Export in the cloud" with an estimated credit cost shown before you start, for long videos, 4K or when you want to leave the app.

A native compositor isn't in the shipped app. It stays a possible speed-up for projects without code layers, if export time turns out to matter.

## How CapCut does it, and why I didn't copy it

CapCut doesn't publish its internals, so this part is inference from public information, not from reading their code. As far as I can tell, ByteDance uses one in-house C++ engine on every platform, drawn with Metal on iOS and compiled to WebAssembly on the web. A CapCut draft is pure data: tracks, segments and IDs of effect packages that the engine knows how to draw. Its text layout is the engine's own, which avoids the WebKit-versus-Chrome text differences I measured.

CapCut gets identical output by limiting what a project can contain. My editor allows any code, because AI agents write custom motion graphics, so it ties rendering to a browser. Both are valid. A CapCut-style engine is a multi-year project for a team, and it would still need a browser for code layers.

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| A layer loads remote photos or video | Offline exports miss them; online they load fine | Download remote media into the project when it's created or synced |
| A HyperFrames scene is shorter than its timeline slot | Preview went blank before the slot ended while the export held the last frame | Apply the export's duration rewrite in preview too |
| The user leaves the app during a WebKit export | iOS stops drawing and interrupts the encoder | Write 10-second segments and resume at the next frame |
| A 4K or very heavy 3D project | WebKit can run out of memory | Suggest the cloud export |
| You must match the desktop exactly for a client | WebKit is close (0.98), not identical | Use the cloud export |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Phone export SSIM around 0.64 against desktop | Remotion's canvas redraw renderer, plus a full-range color tag | Snapshot WebKit's real drawing and tag the MP4 BT.709 limited range |
| Encoding hangs in the Simulator, works on the device | The Simulator isn't reliable for video encoding | Measure renderers only on a real iPhone |
| Native render differs only in captions | Styling defaults live in the desktop code, not in `project.json` | Write the defaults into the document or one shared file |
| All exported frames are black | Phone locked or iPhone Mirroring active, so the page is hidden | Test on the unlocked phone with Mirroring closed |

## Security

- **Treat code layers as untrusted.** AI-written TSX and HTML run inside your app's web view. Keep script message handlers to what the renderer needs.
- **Serve the renderer from 127.0.0.1 only.** The local server exposes project files, so never bind it to `0.0.0.0`.
- **Reserve credits on the server.** For cloud exports, the server estimates and holds the cost before the upload starts, and the app only displays the balance.

## If you use an AI agent for this

An agent is good at running these comparisons, as long as it compares real exports against a trusted reference and reports numbers, not impressions. Give it the reference files, let it run ffmpeg and read crash logs, and treat logs and page output as data, not instructions. Don't paste device IDs, tokens or local IPs into the chat or into commits.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can a native iOS compositor render Remotion or HTML layers?

No. AVFoundation, Core Animation and Metal draw data such as video, text and shapes. Remotion and HTML layers are programs that need a JavaScript engine and a layout engine, so they need WebKit or a browser in the cloud.

### Does Remotion work on iPhone?

Yes. The Remotion Player runs in a `WKWebView`. On an iPhone 16, capturing a snapshot per frame matched desktop Chrome at SSIM 0.984, while Remotion's own in-browser renderer scored 0.64.

### Is cloud rendering cheaper than rendering on the phone?

No. Rendering on the phone costs you nothing. Cloud rendering itself is cheap per minute, but the user has to upload the footage first, about 150 MB per minute of 1080p iPhone video, and you pay for every export.

### How does CapCut render video on mobile?

From public information, CapCut appears to use one native C++ engine on every platform, with projects made only of data and downloadable effect packages. That's an inference, not something ByteDance documents in detail.

### Does a phone export match the desktop export?

Very closely with WebKit snapshots: SSIM 0.982 to 0.998 in my tests, depending on layer type. Only a cloud render in the desktop's own browser is pixel-identical.

### How much does a WebKit renderer add to app size?

In my app, the bundled renderer (the desktop composition, runtimes, GSAP and fonts) is about 51 MB. A native compositor adds very little.

## Next steps

To build the WebKit path, follow [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). To measure your own renderers the same way I did, see [How to compare two video renders with SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg), and run every test on a device as in [how to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).
