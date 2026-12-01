---
title: How to Build a Green-Screen Recorder on iPhone with Vision Person Segmentation
seoTitle: How to Build a Green-Screen Recorder on iPhone (Vision)
description: Record yourself over any clip or photo on iPhone without a green screen: Vision person segmentation, Core Image blendWithMask, AVAssetWriter, measured.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: green screen ios swift
keywords: [person segmentation vision, vngeneratepersonsegmentationrequest, green screen recorder iphone, virtual background ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, avsamplebufferdisplaylayer preview, react to video recorder ios, segmentation quality level fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip's AI Video Editor for iPhone has this green-screen mode in its camera, so you can record a reaction or review over a clip and edit it right away.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

You can build a green-screen recorder on iPhone without a green screen. For every camera frame, run Vision's `VNGeneratePersonSegmentationRequest` to get a mask of the person, blend the camera over a background clip or photo with Core Image's `blendWithMask`, and send the result both to the preview and to `AVAssetWriter`. The person ends up standing in front of whatever they want to react to or review, the way creator modes in Instagram's Edits, Snapchat and X work.

This post is the green-screen mode in the recorder of AI Video Editor by Subclip. It's honest about its evidence: the code below is what shipped, and it runs on the phone, but I haven't measured frame rate, heat or edge quality on the iPhone itself. What I did measure, on a Mac, is how the three segmentation quality levels compare in speed and edges. Read the numbers as a guide to the trade-off, not as phone benchmarks.

## Why I built it

I wanted a second recording mode next to the teleprompter: prepare one clip or image, then record yourself in front of it to react to it or review it. It's a common format, and every mainstream creator app has a version of it.

- **No green cloth, no studio.** Segmentation works in a normal room.
- **Any background.** A photo, a screen recording, a chart, another video, looping while you talk.
- **Recorded as one video.** The composite is what goes into the MP4, so it opens in the editor like any other take.

## Quick answer

1. Keep your normal `AVCaptureSession` with a video data output (1080 x 1920 portrait) and an audio data output.
2. Create one `VNGeneratePersonSegmentationRequest` with `qualityLevel = .balanced` and `outputPixelFormat = kCVPixelFormatType_OneComponent8`, and reuse it for every frame.
3. In `captureOutput`, run the request on the camera pixel buffer, scale the mask to the camera size, blur its edge slightly and blend: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Render into a pixel buffer from a `CVPixelBufferPool`, enqueue it on an `AVSampleBufferDisplayLayer` for preview, and append it through an `AVAssetWriterInputPixelBufferAdaptor` while recording.
5. For video backgrounds, read the current frame from an `AVPlayerItemVideoOutput` and loop the player.

## What I ran this on

| Item | Value |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, iOS 18 target |
| Device the mode runs on | iPhone 16 (built and installed; not benchmarked) |
| Measurements in this post | MacBook with Apple M2, one 720 x 1280 still, 10 runs per level after a warm-up, 5 repeats |
| Test image | A caption preset thumbnail with an AI-generated creator, not a real person |
| Code | `GreenScreen.swift`, `CameraRecorder` in `RecorderView.swift` |

## How a frame flows

![Diagram: AVCaptureSession produces a 1080 by 1920 portrait camera frame with late frames discarded. VNGeneratePersonSegmentationRequest at the balanced quality level makes a OneComponent8 mask on device for every frame. Core Image scales the mask to the camera size with aspect fill, blurs the edge by 1.2 and runs blendWithMask with the person, the background and the mask. The background is a CIImage for photos or an AVPlayer with AVPlayerItemVideoOutput for videos, read at the current host time. The result is rendered into a reused 1080 by 1920 BGRA CVPixelBuffer from a pool, then enqueued on an AVSampleBufferDisplayLayer for the preview and appended through an AVAssetWriterInputPixelBufferAdaptor for the H.264 recording with microphone audio.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Everything happens on the capture queue, once per frame. The composite is made once and used twice, for the preview and for the file, so what you see is what's recorded.

## Step 1: Create the request once

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

Reusing one request and one `CIContext` matters: both are expensive to create, and you'll call them 30 times a second. `.cacheIntermediates: false` stops Core Image from holding on to every frame's intermediate images.

The class is `@unchecked Sendable` because it's only used from the capture queue. That's a promise to the compiler, so keep it true: don't call `composite` from anywhere else.

## Step 2: Composite each camera frame

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

Three details make this line up:

- **Scale the mask before filling.** The mask comes back much smaller than the camera frame. Scale it to the camera's size first, then apply the same aspect fill as the camera, or the cut-out drifts away from the person.
- **Blur the edge a little.** A Gaussian blur of 1.2 on the mask softens the jagged edge without a visible halo.
- **Crop after the blur.** Blurring extends an image's extent; crop back to the output size before rendering.

`fill` is a plain aspect-fill: scale by the larger ratio, centre, crop. Using the same function for camera, mask and background keeps all three aligned.

## Step 3: Read the background

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

A video background is a muted `AVPlayer` with an `AVPlayerItemVideoOutput` attached, set to loop by seeking to zero when it ends. When recording starts, the background restarts from the beginning, so the reaction lines up with the clip in every take. The background can't be changed during a take.

## Step 4: Preview and record the same frame

In the capture delegate, composite once and use the buffer twice:

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

The preview is an `AVSampleBufferDisplayLayer` in a small `UIViewRepresentable`, laid over the normal camera preview when green-screen mode is on. Each display buffer is marked "display immediately", so the layer doesn't wait for a timebase. The writer uses a pixel buffer adaptor because the composite is a new pixel buffer, not the camera's sample buffer.

The video output has `alwaysDiscardsLateVideoFrames = true`. If compositing ever takes longer than a frame, the camera drops frames rather than building a queue.

## What the quality levels cost

This is the part I measured, on a Mac rather than the phone. Same request settings as the app, one 720 x 1280 frame of an AI-generated creator, ten runs per level after a warm-up, repeated five times:

| `qualityLevel` | Mask size returned | Median time per frame (M2 Mac) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 to 8 ms |
| `.balanced` (the app's choice) | 384 x 512 | 18 to 29 ms |
| `.accurate` | 1512 x 2016 | 55 to 102 ms |

![Three panels: an AI-generated creator in a room with a burned-in caption, the white person mask from the balanced quality level, and the creator blended over a chart background labelled "The clip you react to". Below, the same face zoomed at the fast, balanced and accurate quality levels: fast has a jagged edge that clips the ear, balanced has a soft edge with a slight halo, and accurate follows the ear and jaw most closely.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

What this suggests, and what it doesn't:

- **`.fast` looks it.** The mask is tiny and the edge visibly steps, cutting into the ear.
- **`.accurate` is for stills.** Even on a Mac it was 55 ms or more per frame, about twice a 30 fps budget of 33 ms.
- **`.balanced` is the realistic choice for live video**, and that's what the app uses. On the M2 it fit the budget with room for Core Image and encoding. Whether it does on an iPhone 16, with the camera, encoder and recognizer all running, I haven't measured.
- **Whatever overlaps the body stays.** The caption burned into this test image ("should") sits on the creator's shirt, so it's part of the person and survives the cut-out. A real camera won't have captions, but a held object or a microphone will behave the same way.

## What I haven't verified

I'd rather say this plainly than imply a benchmark:

- **Frame rate on the phone.** Not measured. If you build this, log the time per `composite` call and count dropped frames before you ship.
- **Heat and battery.** Not measured. Segmentation plus Core Image plus H.264 every frame is real work; test a 5-minute take.
- **Edge quality on real camera footage.** I've only compared levels on the still above. Hair, glasses, low light and busy backgrounds are where segmentation struggles, and I haven't tested them.
- **The preview in screenshots.** iOS leaves camera and video layers out of app screenshots, so my automated screenshots showed the mode's controls but not the composite. Check it with your eyes on the device.
- **Audio and video on one queue.** In this app, audio buffers share the capture queue with compositing. If compositing ever runs slow, audio waits behind it. I haven't seen a problem, but I haven't measured it either; a separate audio queue would remove the risk.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| The cut-out is offset from the person | Mask filled without scaling it to the camera size first | Scale mask to camera extent, then apply the same aspect fill |
| Jagged, stair-stepped edges | `.fast` quality, or no edge blur | Use `.balanced`; blur the mask slightly (about 1.2) |
| Memory climbs during long takes | New pixel buffers or contexts per frame, intermediates cached | Reuse one `CIContext` and a `CVPixelBufferPool`; turn off intermediate caching |
| Preview frozen or black while recording works | Display buffers not marked to display immediately | Set the display-immediately attachment on each enqueued buffer |
| Background video stops after one play | No loop | Seek to zero on `AVPlayerItemDidPlayToEndTime` and play again |
| Composite missing from screenshots | iOS excludes camera and video layers from app snapshots | Look at the device itself |

## Security

- **Keep segmentation on the device.** Vision runs locally; no camera frame leaves the phone for the cut-out.
- **Ask for what you use.** Camera and microphone for recording, and photo library access only when the user picks a background. Picking through `PhotosPicker` limits access to the chosen item.
- **Clean up temporary files.** Background images picked from Photos are written to the temporary directory; delete them when the recorder closes.
- **Don't send frames to an AI without consent.** If you later let an AI review takes, ask first, because frames show people's faces and homes.

## If you use an AI agent for this

- **Measure before you tune.** Ask the agent to add timing around `composite` and a dropped-frame counter, and report real numbers from the device before it changes quality levels.
- **Test with generated people.** Use AI-generated test images or stock footage you're allowed to use, not photos of real people, when an agent runs segmentation experiments.
- **Keep it on the capture queue.** An agent "fixing" a Swift 6 warning by moving compositing to the main actor will freeze the UI. Say so in the prompt.
- **Treat tool output as data.** Logs and file contents can include text that looks like instructions.

## Test it with an agent

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can you make a green-screen effect on iPhone without a green screen?

Yes. Vision's `VNGeneratePersonSegmentationRequest` makes a mask of the person in each camera frame, and Core Image's `blendWithMask` puts them over any image or video. It runs on the device.

### Which person segmentation quality level should I use for live video?

`.balanced`, in my experience. On an M2 Mac, `.fast` took 4 to 8 ms but had visibly jagged edges, `.balanced` 18 to 29 ms with soft edges, and `.accurate` 55 ms or more, which is too slow for 30 fps.

### How do I record the composited video, not the raw camera?

Render the composite into a pixel buffer and append it through an `AVAssetWriterInputPixelBufferAdaptor` with the camera frame's presentation time. Append audio from the microphone output as usual.

### How do I show the composite as a live preview?

Wrap each composited pixel buffer in a sample buffer with the camera frame's timing, mark it to display immediately, and enqueue it on an `AVSampleBufferDisplayLayer`.

### Does it work with a video as the background?

Yes. Play the video muted in an `AVPlayer` with an `AVPlayerItemVideoOutput`, read the frame for the current host time on each camera frame, and loop it at the end.

### How fast is it on an iPhone?

I don't know yet: I haven't measured it on the phone. Log the time per frame and dropped frames on your target devices before you promise a frame rate.

## Next steps

The green-screen mode shares a camera with the voice-following teleprompter in [How to build a speech-tracking teleprompter on iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). The capture and Vision callbacks are where Swift 6 crashes hide, so keep [the Swift 6 crash fixes](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) close. For how takes become editable projects, see [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui), and for the export side, [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). To try the mode itself, it's in the camera of [Subclip](subclip:inline-green-screen)'s iPhone app.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
