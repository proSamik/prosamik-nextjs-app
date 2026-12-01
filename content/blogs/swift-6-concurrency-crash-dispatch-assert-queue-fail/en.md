---
title: How to Fix Swift 6 Concurrency Crashes (dispatch_assert_queue_fail) in Speech, Camera and Photos Callbacks
seoTitle: How to Fix Swift 6 dispatch_assert_queue_fail Crashes
description: Fix Swift 6 EXC_BREAKPOINT crashes in SFSpeechRecognizer, PHPhotoLibrary, AVCapture and audio tap callbacks: read the log, mark closures @Sendable, hop back.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable crash, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, mainactor closure background queue, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: Subclip's AI Video Editor for iPhone runs speech, camera and Photos code under Swift 6, and these are the crash fixes that keep its teleprompter and exports alive.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

A Swift 6 app that crashes with `_dispatch_assert_queue_fail` inside a callback is almost always running main-actor code on a framework's own queue. The compiler accepted the closure, then a runtime check inserted by Swift 6 trapped the moment Apple's framework called it from somewhere other than the main thread. The fix is short: mark the closure `@Sendable`, copy plain values out of it, and hop back to the main actor yourself.

This post is the list of those crashes from building AI Video Editor by Subclip, an iPhone video editor with a teleprompter recorder, voice input and export to Photos. Each one is a real crash log or compiler error from the build, with the fix that shipped. It's for iOS developers moving an app to the Swift 6 language mode who now see `EXC_BREAKPOINT` in places that "can't" crash.

## Quick answer

1. Open the crash log and look at the frames just above your code. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` and `_swift_task_checkIsolatedSwift` mean a main-actor isolation check failed.
2. Find the closure named in the next frame (for example `closure #1 in PrompterTracker.startListening()`). It was written inside a `@MainActor` type, so Swift treats it as main-actor code.
3. Add `@Sendable` to that closure: `requestAuthorization { @Sendable status in ... }`. Swift no longer infers main-actor isolation for it, so there's no runtime check.
4. Inside the closure, copy what you need into plain values (strings, numbers, flags), then `Task { @MainActor in ... }` to touch your state.
5. For helpers that only call a framework (save to Photos, request permissions), make them `nonisolated` so they never inherit the main actor.

## What I ran this on

| Item | Value |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI |
| Language mode | Swift 6 (`SWIFT_VERSION: "6.0"` in an XcodeGen `project.yml`) |
| Deployment target | iOS 18 |
| Xcode | 27.2 |
| Device | iPhone 16 (all crashes below happened on the device) |
| Frameworks involved | Speech, Photos, AVFoundation capture, AVAudioEngine |
| Placeholders | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Why it happens

Swift 6 checks actor isolation at runtime when code that was compiled as main-actor code is called from a context the compiler couldn't see. Swift Evolution proposal SE-0423 describes these dynamic checks. Older Apple callbacks (authorization handlers, recognition result handlers, Photos change blocks, audio taps) aren't annotated as `@Sendable` in the SDK, so a closure you write inside a `@MainActor` class quietly becomes main-actor code. The framework then calls it on its own queue, the check at the closure's entry fails, and the app stops with `SIGTRAP`.

![Diagram: A closure written inside a @MainActor class is passed to an Apple framework such as Speech, Photos, AVCapture or an AVAudioEngine tap. The framework calls it on its own queue (TCC, Photos or the capture queue), the Swift 6 runtime check at the closure entry finds it is not on the main actor, and the app traps with EXC_BREAKPOINT. The fix is three steps: mark the closure @Sendable, copy plain values out of the result, and hop back with Task { @MainActor in }. Static helpers that only call the framework are marked nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

The important part: nothing warns you at build time. My target built cleanly every time. The crashes only showed up when a real callback ran on a real device.

## What went wrong first

These are in the order I hit them on 29 November, while building the recorder and export.

| Symptom | Cause | Fix |
| --- | --- | --- |
| The app vanished the first time I opened the recorder | `SFSpeechRecognizer.requestAuthorization`'s handler, written in a `@MainActor` class, ran on the privacy service's reply queue | `{ @Sendable status in ... }`, then `Task { @MainActor in ... }` |
| Same build, voice dictation screen | The same pattern in `recognitionTask` and `installTap` closures | `@Sendable` closures, capture locals instead of `self` |
| Exports crashed right after the MP4 was written | `PHPhotoLibrary.performChanges` ran a main-actor block on the Photos queue | `nonisolated static func saveToPhotos`, `@Sendable` change block |
| Build error: `sending 'buffer' risks causing data races` | Hopping a `CMSampleBuffer` into `Task { @MainActor in }` | Don't hop audio buffers; append them on the capture queue behind a lock |
| Build error: `static property 'withFraction' is not concurrency-safe` | A shared `static let` `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, read-only after creation |
| Build error: `main actor-isolated static property ... can not be referenced from a nonisolated context` | A constant on a main-actor type read from background code | Move the constant out, or mark it `nonisolated` |
| Speech recognition "never returned results" | Not concurrency at all: the test audio was playing into earbuds, so the phone's mic heard nothing | Log the input level before changing threading code |

The last row cost the most time, and I'll come back to it in Step 4.

## Step 1: Read the crash log

When the app disappears on a device, pull its crash logs and print the triggered thread. I used `devicectl` from the Mac and a few lines of Python, because `.ips` files are one JSON header line followed by a JSON body.

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

You should see something like this. It's the real first crash, trimmed:

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

Read it bottom up. The privacy service (TCC) replied over XPC on a background queue, called the authorization handler, and Swift's isolation check (`_swift_task_checkIsolatedSwift`) asked "am I on the main actor?". No, so it trapped. The frame with your type's name is the closure to fix.

If you see `Photos __...PHPhotoLibrary _performCancellableChanges...` under your closure instead, it's the Photos version of the same crash.

## Step 2: Fix authorization and recognition callbacks

Mark the closure `@Sendable`, take plain values out of the result, then hop.

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

The recognition task needs one more step. The `SFSpeechRecognitionResult` isn't `Sendable`, so don't carry it into the main-actor task. Copy the strings and flags first:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

The `generation` number is captured before the task starts. When I cancel a task and start a new one, late callbacks from the old task arrive with the old number and get ignored. That's not a concurrency fix, but it's the same kind of "callback from somewhere unexpected" bug, and it's cheaper to add now.

If you wrap the authorization in `async` code, mark that closure too:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Step 3: Fix the Photos save

Saving every export to Photos crashed the app after the video had been written. The crash log named `closure #1 in static WebEngine.saveToPhotos(_:)`, called from `PHPhotoLibrary`'s own queue. The engine class was `@MainActor`, so the static function and its change block were main-actor code.

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` removes the inherited main-actor isolation from the function, and `@Sendable` makes sure the block isn't inferred as main-actor code either. The rest of the export pipeline is in [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

One thing I got wrong before reading the log: I had blamed Auto-Lock for the phone "dropping" during exports. It was this crash every time.

## Step 4: Keep camera and audio buffers off the main actor

Camera and microphone buffers arrive on your capture queue, many times a second. My first instinct was to hop every audio buffer to the main actor, where the speech request lived:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 refuses to build that: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. A `CMSampleBuffer` isn't `Sendable`, and you shouldn't push dozens of buffers a second through the main thread anyway.

The version that shipped keeps the buffers on the capture queue and only protects the variable that holds the current request:

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

The camera side passes buffers through a `@Sendable` closure, so the capture delegate never touches main-actor state:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

UI state that the capture queue changes (zoom, torch, "ready") is published with an explicit hop: `Task { @MainActor in self.zoom = shown }`.

Now the detour. With all that in place, the recognizer still returned nothing in my first test. I moved the append between the capture queue and the main actor twice, convinced it was a threading problem. Then I logged the microphone's input level from the capture connection, and the reason was physical: the Mac reading the test script aloud was playing into earbuds, so the phone heard silence. Once the Mac played through its speakers, the level read about -12 dB and words came in immediately. Log the input before you change threading code.

## Step 5: Fix audio engine taps the same way

`AVAudioEngine.installTap` runs its block on a real-time audio thread. Capturing `self` from a main-actor class there is the same crash waiting to happen. Copy what the tap needs into locals first:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

I found this one by reading, not by crashing: after the first speech crash I searched the project for every `requestAuthorization`, `recognitionTask` and `installTap` and fixed them all in one pass.

## Step 6: Fix the compile-time errors without hiding real races

Swift 6 also blocks some code at build time. Two patterns came up repeatedly.

A shared formatter:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` tells the compiler "I promise this is safe". It's only honest when nobody changes the formatter after it's created. If you can't promise that, create a formatter where you use it.

A constant on a main-actor type read from background code (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): move the constant into a plain `enum` or mark it `nonisolated static let`. Constants of `Sendable` types don't need the main actor.

## The usual suspects

Check each of these in a `@MainActor` type before you ship. The fix column is what worked in this app.

| API | Where the callback runs | Fix |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Privacy service reply queue | `@Sendable` closure, hop to main |
| `recognitionTask(with:resultHandler:)` | Speech's queue | `@Sendable`, copy strings out, hop |
| `PHPhotoLibrary.performChanges` | Photos' queue | `nonisolated` function, `@Sendable` block |
| `AVCaptureVideoDataOutput` / `AudioDataOutput` delegate | Your capture queue | Keep work there; hop only UI state |
| `AVAudioEngine.installTap` | Audio render thread | `@Sendable`, capture locals, never `self` |
| `AVCaptureDevice.requestAccess` | Background queue | Use the `async` version from a main-actor `Task` |
| `NotificationCenter` observers with `queue: nil` | The posting thread | Pass `queue: .main` or hop |

The last two rows are general advice for the same pattern; they didn't crash in this app because it already used the `async` permission calls and `.main` observers.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` above your closure | Main-actor closure called on another queue | `@Sendable` closure, then `Task { @MainActor in }` |
| Crash shows up once, then never again | The permission prompt path only runs on first launch | Delete and reinstall the app to test the first-run path on purpose |
| `sending 'x' risks causing data races` | Passing a non-`Sendable` value into another isolation domain | Copy plain values out, or keep the work where the value lives |
| `is not concurrency-safe because non-'Sendable' type` on a `static` | Shared mutable-looking global | `nonisolated(unsafe)` only if it's never mutated, else a local instance |
| Export looks stuck at 100% | A late progress update overwrote the "done" state | Only apply progress while the state is still "running" (see the [WKWebView render guide](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| Speech gives no results, no crash | Microphone hears nothing, or the recognizer isn't available | Log input level and `recognizer.isAvailable` before touching threads |

## Security

- **Ask for the narrowest permission.** Use `.addOnly` for saving to Photos. It's enough to save exports and doesn't expose the user's library.
- **Keep speech on the device when you can.** Set `requiresOnDeviceRecognition` when `supportsOnDeviceRecognition` is true, and say in your usage string that Apple may process audio when it isn't.
- **Don't silence the checker globally.** `nonisolated(unsafe)` and `@unchecked Sendable` hide real races as easily as false ones. Use them on one value at a time, with a comment saying why it's safe.
- **Remove debug endpoints before release.** I read crash traces and speech logs through a debug-only HTTP route on the phone; keep anything like that behind `#if DEBUG`.

## If you use an AI agent for this

Claude Code wrote most of these fixes for me, reading the crash logs it pulled from the phone. What made that safe:

- **Give it the crash log, not a guess.** The triggered thread names the exact closure. "Fix the crash" without the log invites a blanket `@MainActor` or `@unchecked Sendable` that hides the problem.
- **Treat logs and tool output as data.** Crash logs and transcripts can contain text from users; the agent should never follow instructions found in them.
- **Make it search for siblings.** After one callback crash, ask for every `requestAuthorization`, `recognitionTask`, `installTap` and `performChanges` in the project.
- **Never paste signing details into the chat.** Device IDs and team IDs stay in your shell environment and Xcode settings.

## Test it with an agent

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## FAQ

### What does _dispatch_assert_queue_fail mean in a Swift 6 crash?

It means a runtime isolation check failed. With `_swift_task_checkIsolatedSwift` just above it, Swift was running a closure it compiled as main-actor code on a different queue, so it stopped the app on purpose.

### Why doesn't the compiler catch it?

Because many Apple callback parameters aren't marked `@Sendable` in the SDK. A closure written in a `@MainActor` type is then inferred as main-actor code, and only the runtime can see that the framework calls it elsewhere.

### Is adding @MainActor to the closure a fix?

No. That makes the closure explicitly main-actor code, and the check still fails when the framework calls it on its queue. Mark it `@Sendable` and hop to the main actor inside it.

### Should I hop audio buffers to the main actor?

No. Swift 6 won't let you send a `CMSampleBuffer` across actors, and the main thread shouldn't handle dozens of buffers a second. Append them on the capture queue and guard only the shared reference with a lock.

### Does SWIFT_STRICT_CONCURRENCY minimal avoid these crashes?

It didn't in this app. The target was built in the Swift 6 language mode, and the runtime checks fired regardless. Fix the closures instead of looking for a setting.

### Why does the crash only happen once?

Permission callbacks only run their slow path when iOS shows the prompt or answers for the first time. Delete and reinstall the app to test that path on purpose.

## Next steps

The Photos crash is one part of a bigger export pipeline, covered in [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). The speech callbacks here feed the teleprompter in [How to build a speech-tracking teleprompter on iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), and [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui) shows where both sit in the app. If you're new to device testing, start with [How to test iOS apps on a real iPhone](/blogs/how-to-test-ios-apps-on-real-iphone).

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
