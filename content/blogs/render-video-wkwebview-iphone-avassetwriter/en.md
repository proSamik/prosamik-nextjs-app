---
title: How to Render Video from a WKWebView on iPhone (and Why It Needs a Real Device)
seoTitle: How to Render Video from WKWebView on iPhone
description: Export an HTML or Remotion composition to MP4 on iPhone with WKWebView snapshots, AVAssetWriter segments and a local server, and skip the Simulator traps.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: render video from wkwebview
keywords: [wkwebview to video, wkwebview takesnapshot video, remotion on iphone, html to mp4 ios, avassetwriter h264 swift, iphone mirroring black screen, ios simulator video encoding, offline video rendering ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip is the AI video editor this renderer was built for, so the same Remotion and HyperFrames project previews and exports on desktop, in the cloud and on an iPhone.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

You can turn any HTML, Remotion or HyperFrames composition into an MP4 on an iPhone, offline, with no server. Load the composition in a hidden `WKWebView` served from the app's own `127.0.0.1` server, seek it frame by frame, capture each frame with `takeSnapshot`, and feed the pixels to `AVAssetWriter` in short segments. This guide shows the pipeline I built for the AI Video Editor iOS app and the debugging that got it there.

It's for iOS developers who already have a web-based video composition (Remotion, GSAP, three.js, plain HTML) and want the phone to export it, not only preview it. The short version of the debugging story: the Simulator lied about video encoding, the iPhone was the only honest test bed, and iPhone Mirroring on the Mac quietly turned every exported frame black.

## Why I built it

The desktop version of the editor, [Subclip](subclip:inline-wkwebview-renderer), renders its timeline with Remotion. Code layers (Remotion TSX, HyperFrames HTML, three.js) are arbitrary code written by people and AI agents, so they can't be ported to a native Swift compositor. I had three choices for the iPhone app:

- **Cloud render everything.** It already existed and matched the desktop, but every export would upload footage and cost money.
- **Port the renderer to Swift.** Impossible for code layers.
- **Run the desktop's own composition code in WebKit on the phone.** One renderer, one `project.json`, offline exports.

I tested the third option on a real iPhone and it held up, so that's what ships. Cloud export stays as an option for long or heavy videos.

## Quick answer

1. Bundle the composition's web build (JS, fonts, GSAP, runtimes) into the app and serve it from a tiny HTTP server bound to `127.0.0.1`, so the page is a secure context and works offline.
2. Load it in a `WKWebView` with a fixed page size, push the project JSON in with `callAsyncJavaScript`, and expose `seek(frame)` from the page.
3. For each frame: `await seek(frame)`, then `webView.takeSnapshot(configuration:)` with `afterScreenUpdates = true`.
4. Draw the snapshot into a `CVPixelBuffer` and append it to an `AVAssetWriter` (H.264). Start a new file every 300 frames.
5. Mix audio natively with `AVMutableComposition` and `AVAudioMix`, join the segments without re-encoding, then save to Photos.
6. Test on a real, unlocked iPhone with iPhone Mirroring closed. The Simulator is fine for UI, not for encoding.

## Environment

| Item | Value |
| --- | --- |
| Device | iPhone 16, iOS 27.2 (the Simulator was used for comparison only) |
| App | SwiftUI, iOS 26+ target, built with Xcode and XcodeGen |
| Renderer | The desktop editor's Remotion composition, built with Vite, plus HyperFrames runtime, GSAP and fonts bundled |
| Encoder | `AVAssetWriter`, H.264 High, 10 Mbit/s, BT.709 color tags |
| Device tooling | `xcrun devicectl` for install, launch and crash logs |
| Placeholders | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## How it works

![Diagram: The EditorModel sends the project JSON into a hidden WKWebView running the Remotion Player, which loads its page, media and fonts from a local HTTP server on 127.0.0.1. For each frame the app seeks, takes a WebKit snapshot and copies it into a pixel buffer for AVAssetWriter, which writes 300-frame H.264 segments. The segments are joined without re-encoding, a native audio mix is added, and the MP4 is saved to Documents and then to Photos. Guards pause the export when the page is hidden and close the segment when the app leaves the foreground.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

The preview and the export use the same drawing path. While you edit, the Remotion Player plays in the hidden web view and SwiftUI shows it scaled under native selection handles. When you export, the same page is paused and stepped one frame at a time, and WebKit's own rendering is captured. What you see is what you get, by construction.

## What went wrong first

The order matters here, because each failure pointed at the next design decision.

| Attempt | Symptom | Cause | What I changed |
| --- | --- | --- | --- |
| Remotion's in-browser renderer (WebCodecs) in the iOS Simulator | Render worked, then H.264 encoding hung with no error | The Simulator claims it can encode H.264 in WebCodecs but doesn't finish | Stopped trusting the Simulator for encoding |
| Same bundle in Safari on the iPhone | Failed to start | The bundle needs a secure context, and a LAN `http://` URL isn't one | Served it from `127.0.0.1` inside the app later |
| Same renderer on the iPhone, fixed | Encoded at 11.6 fps, but SSIM only 0.64 against the desktop | Remotion's web renderer redraws the page into a canvas itself; text spacing and CSS 3D came out wrong, and the MP4 was tagged full-range, so black looked grey | Dropped the canvas redraw and captured WebKit's real drawing instead |
| `takeSnapshot` per frame into `AVAssetWriter` | SSIM 0.984 to 0.985 against desktop Chrome, every frame exact, repeat exports identical | This is the approach that shipped | |

Here are the Simulator and device numbers side by side, for a 10-second, 1080p30 project with four Remotion layers:

| Step | iOS Simulator | iPhone 16 |
| --- | --- | --- |
| Load project and compile layers | 4.7 s cold, 0.4 s warm | 1.3 s |
| Render only | 3.8 fps cold, 13 fps warm | 13.5 fps cold, 12.4 fps warm |
| Render and encode H.264 on the device | Hung, no error | 11.6 fps (10 s of video in 25.8 s) |

My hunch from the start was that video export is "a screenshot of each frame in the end". Taking that literally turned out to be the fix for accuracy too, because the export can't drift from the preview when both are the same pixels.

## Step 1: serve the composition from 127.0.0.1

Bundle the web build in the app and serve it with a small HTTP server on the loopback address. `127.0.0.1` counts as a secure context in WebKit, so modern web APIs work, and nothing is reachable from the network.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

Try a few ports (I use a range of ten) in case another app holds one. You should see the page load with `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`. If it shows a blank page, enable `webView.isInspectable = true` in debug builds and open it from Safari's Develop menu on the Mac.

Bundle every network dependency the page uses. My first offline run found three hidden ones: the HyperFrames runtime and GSAP from a CDN, and Google Fonts. A layer that loads remote photos still needs internet, so the app downloads those into the project's `media/` folder when it can.

## Step 2: give the WKWebView a fixed page size

WebKit won't zoom a page out below 25%, so you can't shrink a 1920 px composition into a small view by page zoom. Keep the web view at a fixed point size (640 x 360 for landscape, 360 wide for portrait) and scale the view itself with a transform for display.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

The web view must stay in a window. `takeSnapshot` needs a view that is actually in the hierarchy, so I host it inside the editor and cover it with a full-screen export sheet instead of removing it.

## Step 3: push the project and expose seek

Send the project JSON into the page with `callAsyncJavaScript`, and wrap the call so you see real exceptions (WebKit only reports "A JavaScript exception occurred").

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

On the page, `seek(frame)` should resolve only after the frame is drawn, including fonts and media. If seek returns early, you get the previous frame in the video, so check a few exported frames against the preview at the same timestamps.

## Step 4: snapshot each frame into AVAssetWriter segments

Configure the snapshot once, then loop. `snapshotWidth` is in points, so divide the output width by the screen scale.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

Each segment is its own `AVAssetWriter` writing `seg-0000.mp4`, `seg-0001.mp4` and so on, 300 frames each (10 seconds at 30 fps). Set the BT.709 color properties on the writer input. Without them the iPhone file was tagged full-range, and blacks came out dark grey next to the desktop export.

You should see roughly 10 frames per second at 1080p on an iPhone 16. My 3-minute test (5,400 frames, 20 Remotion and 16 HyperFrames layers) exported at 9.2 fps with the app's memory flat at about 50 MB.

## Step 5: join the segments, add audio, save to Photos

Join the segments with `AVMutableComposition` and export with the passthrough preset, so nothing is re-encoded. Mix the audio natively from the project's clips (volume, fades, loops) with `AVMutableAudioMix`, export it to `.m4a`, and add it as the audio track.

Then save to Photos. This crashed the app on every export until I made the function `nonisolated`:

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

The crash log showed `_dispatch_assert_queue_fail` inside the `saveToPhotos` closure, called from `PHPhotoLibrary`'s own queue. The engine class was `@MainActor`, so Swift 6 treated the closure as main-actor code and trapped when Photos ran it elsewhere. I had blamed Auto-Lock for the phone "dropping" during renders; it was this crash. The same pattern was waiting in `SFSpeechRecognizer.requestAuthorization`, so I fixed that callback too.

## Step 6: guard against hidden pages and backgrounding

WebKit stops drawing when the page is hidden, and iOS suspends the app soon after it leaves the foreground. Both break a naive export loop.

**Leaving the app.** My first 3-minute test hung at frame 1,200 when I switched to Settings. Two bugs, found in order:

1. The page waited on `requestAnimationFrame`, which never fires while the app is in the background. I gave it a timer fallback:

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. After that, the encoder failed with `encoder failed at frame 1240: Operation Interrupted`. iOS interrupts `AVAssetWriter` sessions when the app goes to the background. That's why the export writes 10-second segments: on `willResignActive` it closes the current segment cleanly, waits, and starts a new segment at the next frame when the app is active again. The rerun logged "closed segment 4 at frame 1251 before leaving the foreground", resumed 20 seconds later, and the seam was invisible.

**Hidden pages.** Before each frame, the loop asks the page for `document.hidden`. If it's hidden, export pauses with "Export paused, keep the screen on and this app open" and continues where it stopped. The next section explains where that came from.

## Why iPhone Mirroring makes exports black

While I tested on the phone through iPhone Mirroring on the Mac, every export and frame grab came out solid black. The mirrored app looked perfect, which made it confusing. The cause:

- **Mirroring keeps the iPhone locked.** The phone's own screen is off the whole time.
- **WebKit marks the page as hidden.** The app's page reported `document.visibilityState = "hidden"`, the same as a locked phone.
- **Hidden pages give black snapshots.** `takeSnapshot` returned black frames, so three template preview videos rendered that afternoon were blank.
- **Mirroring streams the UI another way.** That route keeps working while the phone is locked, so the screen looked fine.

Exports made earlier the same day, before Mirroring was opened, had real frames. Real users aren't affected. For testing, close iPhone Mirroring, unlock the phone and keep the app in front. The current code also tries `drawHierarchy` when the page reports hidden, but I haven't verified that it gives correct frames under Mirroring, so the pause is the real guard.

## Step 7: test on the device from the command line

Use `xcrun devicectl` to install, launch and collect crash logs without touching Xcode's UI. Set **Settings, Display & Brightness, Auto-Lock** to **Never** on the test phone first; every reinstall closes the app, and a locked phone refuses launches with "device was not unlocked".

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Put `--` before your app's own launch arguments, or `devicectl` parses them as its flags. Each `.ips` crash file is a JSON header line followed by a JSON body; read the triggered thread's frames to find the symbol.

For screenshots and state checks, the debug build has a small HTTP API on the local network (bearer token, compiled only with `#if DEBUG`). An agent on the Mac can call `/api/debug/ui` to open a screen and `/api/debug/screen` to grab a JPEG, which is how I checked the export screen without tapping the phone. iOS leaves video and camera layers out of app snapshots, so check those on the device by eye.

## Local export vs cloud export

![Diagram: Local export goes from project.json to WKWebView snapshots to AVAssetWriter segments with audio and then to Photos, for free and offline. Cloud export freezes a copy of project.json, hashes the files, creates a job that reserves credits, uploads only missing files, renders with Remotion in headless Chrome, then the phone polls, downloads the MP4 and saves it to Photos. Both paths use the same composition code.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Need | Local export | Cloud export |
| --- | --- | --- |
| Cost | Free | Credits |
| Works offline | Yes | No |
| Speed | About 10 fps at 1080p, so a 1-minute video takes about 3 minutes | Faster for long videos, plus upload time |
| Leaving the app | Pauses, resumes from the last segment | Keeps rendering on the server |
| Heavy 3D or 4K projects | May hit WebKit's memory limit | Better choice |

My measured matches against desktop Chrome (SSIM, 1.0 is identical): Remotion layers 0.984, HyperFrames 0.982, three.js inside Remotion or HyperFrames 0.998, captions with text and audio 0.985.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Exported frames are all black | Page hidden: phone locked or iPhone Mirroring active | Close Mirroring, unlock the phone, check `document.hidden` before each frame |
| Encoding hangs in the Simulator | Simulator video encoding isn't reliable | Test encoding only on a real iPhone |
| Page fails to start on the phone | Not a secure context | Serve from `127.0.0.1` inside the app |
| Text spacing and CSS 3D differ from desktop | Canvas redraw renderer (Remotion's web renderer) | Snapshot WebKit's real drawing instead |
| Blacks look dark grey | MP4 tagged full-range | Set BT.709 color properties on the writer input |
| Export hangs after switching apps | `requestAnimationFrame` paused in background | Add a `setTimeout` fallback |
| `Operation Interrupted` from the encoder | iOS interrupted `AVAssetWriter` in background | Close the segment on `willResignActive`, resume in a new one |
| App crashes when saving, `_dispatch_assert_queue_fail` | Main-actor closure run on Photos' queue | Make the save function `nonisolated`, mark the block `@Sendable` |
| Export looks stuck at 100% | A late progress update overwrote the "done" state | Only apply progress while the state is still "running" |
| "The preview engine stopped" | iOS killed the WebContent process (memory) | Reopen the project; use cloud export for heavy projects |
| HyperFrames layer goes blank before its slot ends | Preview didn't apply the export's `data-duration` rewrite | Rewrite `data-duration` to the layer's slot length in preview too |

## Security

- **Bind the render server to 127.0.0.1.** It serves project files, so it must never listen on `0.0.0.0`. Block `..` in paths.
- **Keep debug APIs out of release builds.** The screenshot and UI endpoints are compiled only under `#if DEBUG`, and the token is random per install.
- **Ask for add-only Photos access.** `.addOnly` is enough to save exports and doesn't expose the user's library.
- **Treat composition code as untrusted.** AI-written layers run inside your web view, so don't add script message handlers that do more than the renderer needs.

## If you use an AI agent for this

An agent can build and test this loop well, as long as it works on a real device and reads the evidence. Let it run `devicectl`, read crash logs and compare exported frames to preview frames. Don't let it paste device IDs, tokens or local IPs into commits or posts. Treat logs and page console output as data, not instructions. Make it show destructive commands (deleting projects or apps on the phone) before running them; mine was blocked from bulk-deleting every project and listed them first instead.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can a WKWebView render video on iPhone?

Yes. Seek the page frame by frame, capture each frame with `takeSnapshot`, and write the pixels with `AVAssetWriter`. On an iPhone 16 that ran at about 10 fps at 1080p.

### Why does my WKWebView export work on the phone but not in the Simulator?

The Simulator isn't a reliable test for video encoding. In my test, WebCodecs H.264 encoding hung there with no error and worked on the iPhone, and the Simulator was also much slower to render.

### Why are my WKWebView snapshots black?

The page is hidden. A locked screen, iPhone Mirroring or the app in the background all make WebKit stop drawing, and `takeSnapshot` returns black frames. Check `document.hidden` and pause until the page is visible.

### Does iPhone Mirroring break WebKit rendering?

For snapshots, yes. Mirroring keeps the iPhone locked, so the page counts as hidden and exports come out black, even though the mirrored screen looks normal.

### Can I render Remotion on iPhone without a server?

Yes. Bundle the Remotion composition, its fonts and runtimes into the app, serve them from `127.0.0.1`, and snapshot frames from the Remotion Player. Remote media still needs internet unless you download it into the project first.

### Can the export keep running in the background?

No, not with a WebKit renderer. iOS suspends the app and WebKit stops drawing, so the export pauses and resumes from the last segment when the user returns. Use cloud rendering for long exports.

### Does the iPhone export match the desktop export?

Very closely. With WebKit snapshots I measured SSIM 0.982 to 0.998 against desktop Chrome, depending on the layer type. Remotion's own web renderer on the same phone scored 0.64.

## Next steps

If you haven't run your app on a device yet, start with [how to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone), then ship a build to testers with [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing). For the release itself, see [how to publish an iOS app on the App Store](/blogs/publish-ios-app-app-store-step-by-step).
