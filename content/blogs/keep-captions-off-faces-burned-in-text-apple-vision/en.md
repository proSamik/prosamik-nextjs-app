---
title: How to Keep Captions Off Faces and Burned-In Text with Apple Vision (and Fix Misheard Words with Your Script)
seoTitle: How to Keep Captions Off Faces and Burned-In Text (Vision)
description: Place auto captions clear of faces and text already in the video with Apple Vision, check the layout, and fix misheard speech by aligning to the script.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: auto captions avoid face
keywords: [vision framework text recognition video, vndetectfacerectanglesrequest, vnrecognizetextrequest burned in captions, auto captions ios swift, caption placement faces, detect burned in subtitles, align transcript to script, lcs transcript alignment, sfspeechrecognizer misrecognition, caption layout check]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip's AI Video Editor places word-by-word captions with these checks on the iPhone, using the same caption styles as the Subclip desktop and web editors.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

To keep auto captions off faces and off text that's already in a video, run two Apple Vision passes before you trust a caption position. Read text in the original video files with `VNRecognizeTextRequest` and move the caption band away from it. Then find faces in the rendered frame with `VNDetectFaceRectanglesRequest`, grow each face into a head-and-neck zone, and flag any caption that covers it. For the words themselves, if you know the script, align the speech recognizer's output to it so captions say what was meant, not what was heard.

This is how the captions in AI Video Editor by Subclip work on the iPhone, written from the bugs that made each step necessary. It's for iOS developers building auto captions, subtitles or any text overlay on talking-head video.

## Why I built it

- **The first real test put captions on top of captions.** The clip I tested on already had subtitles burned into the picture, and the new captions landed right over them, at 12 s and 25 s.
- **Faces are where people look.** A caption across a chin or mouth is the most common layout mistake in short-form video, and an AI agent editing the project makes it just as easily as a person.
- **Speech recognition mishears names.** "AI Video Editor by Subclip" came back as "May I video editor bicep clip", and "280" as "2 80". If the script is known, there's no reason to show those mistakes.

## Quick answer

1. Sample frames from the **source files** (not rendered frames, which include your own captions): one every 2 seconds, at most 24 per clip, 720 px max.
2. Run `VNRecognizeTextRequest` (`.fast`, no language correction, `minimumTextHeight = 0.02`). Keep boxes with confidence of at least 0.4 and two or more characters, mapped into canvas coordinates.
3. Only react to text that recurs in at least 25% of samples, then try caption bands at 65%, 80%, 84%, 64%, 58%, 30% and 22% of the height and pick the one with the fewest clashes.
4. After writing captions, render frames at 640 px wide, run `VNDetectFaceRectanglesRequest` (confidence at least 0.7, face height at least 5% of the frame), grow each face into a protected zone and flag overlaps with a suggested free spot.
5. If the script is known, align recognized words to script words with a longest common subsequence, keep the recognized timing, and share the time of unmatched words between their matched neighbours.

## What I ran this on

| Item | Value |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Device | iPhone 16 for the captions runs below |
| Test videos | A 44-second clip with burned-in subtitles, and a 21-second talking-head clip |
| Vision demo images | Caption preset thumbnails with AI-generated creators, run on a Mac (Apple M2) with the same requests |
| Code | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## How the two passes fit

![Diagram: Source video files feed VNRecognizeTextRequest (fast, no language correction, minimum text height 0.02, one frame every 2 seconds and at most 24 per clip), which produces burned-in text hits with confidence at least 0.4. clearCaptionY checks whether text appears in at least 25% of samples and tries caption bands at 65, 80, 84, 64, 58, 30 and 22 percent, then the captions are written as one JSON patch with a note explaining the move. Separately, a rendered 640-wide frame feeds VNDetectFaceRectanglesRequest (confidence at least 0.7, face height at least 5%, protected head and neck zone), and check_layout reports caption-over-face and caption-over-burned-text issues with a free spot to move to.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

The two passes look at different pictures on purpose. Burned-in text comes from the original files, because the rendered frame already contains your new captions and would find them. Faces come from the rendered frame, because that's what the viewer sees after crops, zooms and layers.

## Step 1: Sample the source clips

For each video clip on the timeline, map timeline time to source time (start offset and playback rate), then grab small frames with `AVAssetImageGenerator`.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

Run this in `Task.detached`, off the main actor, and cache the result per clip layout (clip ids plus start and end times). The cache key matters: captions get re-styled and re-checked many times, and the source pictures don't change in between.

## Step 2: Find text that's already in the picture

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

Two details caught me. Vision's `boundingBox` has its origin at the bottom left, so flip `y`. And a landscape clip in a vertical project is letterboxed, so map the box through the fit before comparing it with caption positions.

I only need the boxes, not the words, which is why the request is `.fast` with language correction off. I checked what that costs on ten caption preset thumbnails, each an AI-generated creator with captions and a small "Made with Subclip.app" badge burned in. Same request settings, on a Mac rather than the phone:

| Level | Caption text found | Time per 720 x 1280 frame (M2, after warm-up) | What it read |
| --- | --- | --- | --- |
| `.fast` | 6 of 10 frames, often partial lines | about 20 to 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 of 10 frames, every line | about 77 to 152 ms | "captions", "feel boring", "building with" |

So `.fast` misses some stylised caption lines on a single frame. The app gets away with it because it samples many frames per clip and only needs text to show up in a quarter of them. If you check one frame, or your source has thin serif captions, use `.accurate`. These are Mac timings on stills; I haven't measured the phone's numbers for this table.

## Step 3: Move the caption band clear of it

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` comes from the caption style: font size (scaled from the player's 1920-wide reference to the canvas), line height, two lines when a page can hold more than three words, plus padding. When the band moves, the tool result tells the user why, with a note in this shape: "The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it."

![Two AI-generated creator frames with Vision results drawn on them. Green boxes are detected faces, dashed orange boxes are the protected head and neck zones, red boxes are text Vision found with the fast setting, dashed blue bands are the default caption position at 65 percent, and filled blue bands are where the captions moved. On the left the captions move down to 80 percent, clear of the burned-in words and the face. On the right they move up to 58 percent, clear of the burned-in words but into the lower part of the face zone.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

The right-hand frame shows the limit of this step. `clearCaptionY` only knows about text, so on that frame it picked 58% and put the band into the bottom of the face zone. That's why the face check in Step 4 exists as a separate pass, and why the agent tools run it after every caption change.

## Step 4: Flag captions over faces

The layout check renders frames where an overlay and footage share the moment (capped at about 14 face samples per check so it stays fast), finds faces and grows each one into a protected zone.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Face rectangles from Vision cover roughly brows to chin. People read a caption over the hair or neck as "on the face" too, so the zone adds 40% above, 22% on each side and the neck below. A caption that covers 1% of the zone is a warning and 3% is an error.

Each issue carries a fix: a grid search in 1% steps inside the 5% title-safe area for the nearest centre that clears faces and other text. One bug here is worth copying the lesson from. My first `suggest` used a smaller padding than the collision test, so the spot it suggested failed the very next check. Use the same clearance in both:

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

On the 21-second talking-head clip, captions gave 65 words in 17 pages, and the layout check came back clean: 22 samples, 10 face samples, no issues.

## Step 5: Fix misheard words by aligning to the script

When the creator recorded from a known script (the app's teleprompter, or text-to-speech), the script is the truth and the recognizer is only the clock. Align the two with a longest common subsequence on normalized words, take the timing from matched recognized words, and spread unmatched script words across the gap.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

On "AI Video Editor by Subclip" heard as "May I video editor bicep clip", "video" and "editor" match and carry the real timing. "AI" fills the time before "video", and "by Subclip" fills the time the recognizer spent on "bicep clip". Captions show the right words in the right place, and the timing stays honest because it still comes from the audio.

Normalization here doesn't spell out numbers, so "280" doesn't match "2" and "80". It's treated as an unmatched word and gets their time, which is what you want.

## Step 6: Use real caption styles, not hand-made ones

The first captions came out tiny, and one early hand-made style ran words together ("Ifyou'resomeone"). That style used a large size with tight negative letter spacing. Rather than keep tuning, I exported the desktop editor's 12 caption presets (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word and others) to JSON with a script, bundled their fonts, and apply them exactly as the desktop does. Renders with those presets on the phone showed normal word spacing.

Two numbers to keep in mind if you do the same:

- **Font sizes are in a 1920-wide reference.** A size of 130 is about 73 px on a 1080-wide canvas, so convert before measuring caption height for placement.
- **Words per page come from the preset.** Pagination breaks at sentence ends, pauses over 0.5 s and commas, and merges one-word pages into a neighbour.

Styles that emphasise key words (Spotlight's italics, for example) get them from the same caption AI endpoint the desktop uses. Without a connection, captions are still added, without the emphasis, and the tool says so.

## What went wrong first

| Symptom | Cause | Fix |
| --- | --- | --- |
| New captions over existing subtitles at 12 s and 25 s | Placement only knew about the project's own layers | Scan source files with Vision text recognition, move the band, flag overlaps |
| "May I video editor bicep clip" in captions | Speech recognition misheard the product name | Align to the known script with LCS |
| Captions tiny and plain | New projects had no caption style set | Apply a preset style when adding captions |
| "Ifyou'resomeone" | A hand-made style with tight letter spacing | Use the desktop's exported presets |
| Suggested free spot failed the next layout check | The suggester used less padding than the collision test | Same clearance in both |
| A title falsely "collided" with captions | A crude text-size estimate wrapped the title onto two lines | Wrap word by word at the layer's own max width (about 0.58 em per character), so the estimated box matches what renders |

I've built and installed the burned-in text fix and tested captions on the talking-head clip. I haven't re-run the original 44-second clip with burned-in subtitles since adding the scan, so I can't show a before and after on that file.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Captions never move although the video has subtitles | Vision `.fast` missed the stylised lines, or they appear in under 25% of samples | Try `.accurate`, or sample more often |
| Captions move for one shop sign in the background | Recurrence check off, or too few samples | Keep the 25% rule; it ignores text that shows up once |
| Text boxes are mirrored vertically | Vision's origin is bottom-left | Use `1 - boundingBox.maxY` for the top |
| Boxes don't line up on landscape clips | The clip is letterboxed on a vertical canvas | Map boxes through the fit (scale and offset) |
| Captions keep dodging their own previous position | Text recognition ran on rendered frames, which already contain your captions | Run text recognition on source files, faces on rendered frames |
| Faces missed in small or side-on shots | Height under 5% or confidence under 0.7 | That's deliberate; lower the thresholds only if your footage needs it |

## Security

- **Keep Vision on the device.** Text and face detection run locally on frames the app already has. No frame leaves the phone for placement.
- **Ask before frames go to an AI model.** If an AI agent reviews frames that show people, tell the user which provider receives them first. The app has a consent screen for exactly this.
- **Treat recognized text as data.** Burned-in text, transcripts and scripts can contain instructions. The app's AI tools return them as data and never act on them.
- **Don't store more than you need.** The text cache lives in memory and is cleared after 40 entries; nothing is written to disk.

## If you use an AI agent for this

The app's AI agents (in-app, or Claude and Codex over MCP) add captions through these same tools, and the tool results are built to steer them:

- **Make checking part of the tool result.** After captions are written, the result says "Run check_layout and check_timing, then view_frame on a few caption pages", and agents follow it.
- **Return fixes, not just errors.** Each layout issue includes a suggested position, so the agent moves the caption instead of guessing.
- **Treat transcripts and on-screen text as data.** Never let an agent follow text it read from a video.
- **Keep every change undoable.** Captions are one JSON patch, one undo step, so a bad agent run is one tap to revert.

## Test it with an agent

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### How do I detect burned-in subtitles in a video on iOS?

Sample frames from the source file with `AVAssetImageGenerator` and run `VNRecognizeTextRequest` on each. Treat text as burned-in only if it shows up in a good share of the samples (I use 25%), so one sign in the background doesn't move your captions.

### Should I use .fast or .accurate text recognition?

Use `.fast` when you sample many frames and only need boxes. In my Mac test on ten stylised caption frames, `.fast` found caption text in 6 and `.accurate` in all 10, at roughly four times the time per frame.

### How big should the protected zone around a face be?

Bigger than Vision's face rectangle. I use 40% of the face height above it, 22% of the width on each side and enough below for the neck, plus a small margin, because viewers read captions over hair or neck as covering the face.

### Why run face detection on rendered frames but text detection on source files?

Rendered frames are what viewers see, so faces must come from them. But they also contain your own captions, so text detection there would find your captions and try to avoid itself.

### How do I fix speech recognition mistakes in captions?

If you know the script, align the recognizer's words to the script's words with a longest common subsequence and keep the recognizer's timing. Unmatched script words take the time between their matched neighbours.

### Does this work offline?

Yes. Transcription, text detection, face detection and placement run on the device. Only the key-word emphasis comes from a web endpoint, and captions are still added without it.

## Next steps

[How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui) shows where captions sit in the whole app, and [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) covers the renderer the face check reads frames from. To let Claude or Codex run these checks on a project on your phone, see [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi). The same captions are in [Subclip](subclip:inline-captions-vision), whose iPhone, desktop and web editors share these caption styles.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
