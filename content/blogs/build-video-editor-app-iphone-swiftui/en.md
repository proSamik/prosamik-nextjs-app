---
title: How to Build a Video Editor App for iPhone: The Architecture of AI Video Editor by Subclip
seoTitle: How to Build a Video Editor App for iPhone (SwiftUI)
description: A SwiftUI video editor for iPhone: one shared project.json, JSON Patch undo, a Remotion renderer in WKWebView, captions, export, sync and an AI agent.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: build video editor app iphone
keywords: [build video editor app ios, swiftui video editor, ios video editor architecture, json patch undo redo swift, remotion on iphone, wkwebview video renderer, ios captions vision, ai video editor app, xcodegen swiftui, video editor mcp server]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip is the AI video editor this iPhone app belongs to, so a project started on the phone opens with the same layers, captions and motion graphics on desktop, web and in the cloud.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

You can build a real video editor for iPhone without writing a video compositor in Swift. The trick is to keep one project document that every platform shares, make every change a small reversible JSON patch, and let the phone draw frames with the same renderer the desktop uses. This post is the architecture of AI Video Editor by Subclip, the iOS app I built in late November 2026, with the decisions that held up and the bugs that taught me something.

It's written for iOS developers who want to ship an editor (video, design, slides, anything with a timeline) that also has to open on desktop and web, and that AI agents can edit safely. It's a hub: the deeper parts (rendering, the MCP server, the bring-your-own-key agent, sign-in) have their own posts, linked where they come up.

![Four screens of AI Video Editor by Subclip on iPhone: Home with quick actions, a prompt box and recent projects; the Projects grid; the Templates tab listing 281 motion graphics templates from subclip.app; and Settings with appearance, AI provider and MCP Server rows. Personal video thumbnails are blurred.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Why I built it this way

[Subclip](subclip:inline-ios-architecture) already had a desktop editor (Electron), a web app and a cloud renderer. All three read the same `project.json`, and they render it with a Remotion composition. The iPhone app had to join that world, not start a new one.

- **Projects must move between devices.** A project started on the phone should open on the desktop with the same layers, captions and graphics.
- **Code layers can't be ported.** Remotion TSX, HyperFrames HTML and three.js layers are code written by people and AI agents. No native Swift compositor can draw arbitrary code.
- **AI agents edit the project, not pixels.** Agents (in the app, or Claude and Codex on a computer) need a document they can read and patch, with undo that always works.
- **The phone should work offline.** Preview and export on the phone, with no upload, for free. The cloud is an option for long videos.

My first question was whether the composition could be "converted into Swift so the backend stays the same". The answer after testing: keep the composition exactly as it is, and make Swift a client of the existing JSON, not a second schema.

## Quick answer

1. Make the shared project file (`project.json`) the only source of truth. Parse it into an order-preserving JSON type in Swift; don't map it to Swift structs you'd have to keep in sync.
2. Express every edit, by finger, in-app AI or MCP, as RFC 6902 JSON Patch operations. Record the exact inverse when you apply them, and undo becomes "apply the inverse".
3. Bundle the desktop's web renderer into the app and run it in a hidden `WKWebView`, served from `127.0.0.1`. SwiftUI draws the canvas overlay, timeline and sheets natively on top.
4. Export by seeking the page frame by frame, snapshotting it and writing H.264 with `AVAssetWriter`. Offer cloud render for heavy projects.
5. Put everything that needs an account (credits, templates, caption key words, sync, Subclip AI) behind one web API. Keep transcription, face and text detection on the device.
6. Expose the same editing tools to the in-app AI and to an MCP server, so every agent edits through one code path.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16, iOS 27.2 (Simulator only for UI checks) |
| App | SwiftUI, Swift 6, iOS 18 deployment target, about 14,000 lines in `Sources/` |
| Project generation | XcodeGen (`project.yml`), no checked-in `.xcodeproj` edits |
| Packages | A local `SubclipComposition` package, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Renderer | The desktop editor's Remotion composition, built with Vite into `SubclipComposition/wk/build/web` |
| Server | subclip.app (Next.js with Better Auth), Cloudflare R2 for uploads |
| Placeholders | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## The architecture in one picture

![Diagram: On the iPhone, the SwiftUI UI sends edits to the EditorModel, which holds project.json and RFC 6902 patches with exact undo and redo. The EditorModel sends each new document to the WebEngine, a hidden WKWebView running the Remotion Player, which loads the bundled desktop renderer, media and fonts from a local HTTP server on 127.0.0.1. Local export snapshots the same pixels into H.264 segments. Account services talk to the subclip.app API and Cloudflare R2, the AI talks to OpenRouter only with the user's own key, and the Agent API with MCP on port 48081 talks to AI apps on a computer on the same Wi-Fi. The same project.json opens in the desktop editor, the web app and the cloud renderer.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

The code is split by job, and each folder has one owner:

| Folder | What lives there |
| --- | --- |
| `UI/` | Home, editor, canvas overlay, timeline, tool bar, sheets, export screen, recorder |
| `Store/` | `EditorModel` (document plus undo), `ProjectStore`, cloud render, passes, templates, sync |
| `Engine/` | `WebEngine` (hidden `WKWebView` plus Remotion Player) and the local `HTTPServer` |
| `AI/` | The agent loop and tools, captions, burned-in text detection, transcripts, edit review, project notes |
| `Agent/` | A REST API and an MCP endpoint on the local network, port 48081, bearer token |
| `Auth/` | Better Auth sign-in against subclip.app |

### Generate the Xcode project

I keep the Xcode project generated from `project.yml`, so agents and humans edit a short YAML file instead of a `.pbxproj`. The renderer build and the payload (fonts, GSAP, caption presets) go in as folder resources.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Run `xcodegen generate` after every change to the YAML. You should see the project regenerate in a second or two. If Xcode shows `No such module 'BetterAuth'` in the editor while the build succeeds, that's the code index, not the build; it clears once packages resolve.

## Step 1: Share one project document across platforms

Read `project.json` into a JSON type that keeps key order and unknown fields. The desktop has no enforced schema and adds fields over time; a Swift struct would silently drop anything it doesn't know, and the next desktop open would lose data.

The document has an envelope (id, name, revision, timestamps) and an `editorState` with one lane per layer kind: `mediaData`, `customTextData`, `subtitleData` (captions), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. Media files live next to it and are referenced by `projectRelativePath`, and large values move into `data/<sha256>.json` sidecars.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Projects live in the app sandbox (`Documents/Projects/<id>/`). Importing a synced or shared project downloads a copy; it doesn't move anything off the user's other devices.

## Step 2: Make every edit a JSON patch with its inverse

This is the decision I'd repeat first. Every change, whether a drag on the canvas, an in-app AI tool call or an MCP call from Claude Code, becomes a list of RFC 6902 operations. `EditorModel.apply` reads the old values before applying, builds the exact inverse, and pushes both onto the undo stack.

![Diagram: A finger gesture, an in-app AI tool call and an MCP agent all produce a JSON Patch such as replace /editorState/customTextData/items/0/style/fontSize with 72. EditorModel.apply reads the old values and builds the exact inverse, applies the operations, bumps the revision and stamps the source, pushes forward, inverse and summary on the undo stack and clears redo, then publishes the change. The change fans out to a save 400 ms later, a new document for the WebEngine, and an event agents can wait for. Undo applies the inverse and redo applies the forward operations again; live gestures coalesce many small patches into one undo step.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

`apply` then stamps the document (`revision + 1`, `updatedAt`, `lastEditSource` as `manual` or `agent`), clears redo, adds an entry to the activity feed and schedules a save 400 ms after the last change. Undo pops a step and applies its inverse; redo applies the forward list again.

Two details made this work on a phone:

- **Live gestures are coalesced.** A drag or pinch sends dozens of small patches so the picture follows your finger. `beginCoalescing()` marks the undo stack at touch down, and `endCoalescing(summary:)` merges everything since into one step. One drag, one undo.
- **Agents get undo for free.** An AI edit is a normal step with source `agent`, so the result card after an AI run can list what changed and undo it, and the user can undo an agent's change with the same button as their own.

Validation happens in the same place. A patch that points at a path that doesn't exist throws before anything changes, which is the error an agent sees and can fix.

## Step 3: Render with the desktop's own composition in WebKit

The phone draws every frame with the desktop's Remotion composition, built with Vite and bundled into the app. It runs in a hidden `WKWebView` served from a tiny HTTP server on `127.0.0.1`, which makes the page a secure context and keeps it offline. The SwiftUI canvas shows the page scaled, with selection borders and gestures drawn natively on top.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Use a throttle here, not a debounce. A debounce waits until the finger stops, so a drag on the canvas wouldn't redraw while it moves.

This is why a new desktop layer type works on the phone as soon as the renderer bundle is rebuilt. It's also why the bundle is about 51 MB of the app. The full pipeline (page size limits, seek that waits for fonts, the snapshot loop) is in [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Measured on the iPhone 16 against desktop Chrome, using SSIM on exported frames:

| Content | Match |
| --- | --- |
| Remotion layers, remote media stored locally | 0.984 |
| HyperFrames layers | 0.982 |
| three.js inside Remotion or HyperFrames | 0.998 |
| Captions, text and audio | 0.985 |
| A 3-minute export, app sent to the background midway | all 5,400 frames, about 50 MB memory |

## Step 4: Follow mobile editor UX rules

The desktop editor is panels and inspectors. On a phone that doesn't work, so I copied the interaction model of Instagram's Edits and CapCut and wrote it down as rules I check every screen against:

- **Select, then tools, then a sheet.** Tapping a timeline clip only selects it: the canvas shows a border and the bottom bar switches to that layer's tools. A tool opens a bottom sheet. A clip tap never opens a sheet directly.
- **No corner handles.** Drag to move, pinch to resize, tap selected text to type in place. People zoom with two fingers on a phone; handles just get in the way.
- **Fixed centre playhead.** The timeline scrolls under a fixed playhead. Horizontal scroll must never move it vertically, lanes have icon labels, zoom is a slider, and keyframe, curve, undo and redo share one control row.
- **9:16 by default.** New projects are vertical, media is fitted and centred, and the canvas menu (resolution, frame rate, aspect) sits top right.
- **Small chat chrome.** The provider and model show as an icon in the prompt bar; tap it for options, so the text field keeps its width.

![The editor on iPhone with a HyperFrames project: the canvas at the top, the fixed-playhead timeline with Text and Motion lanes, the AI prompt bar and the bottom tool bar; next to it the Captions sheet showing the desktop caption styles Bold, Spotlight, Storyteller, Authority, Composite and Minimalist with an Apply style button.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

On-canvas editing goes one level deeper for code layers. Double-tap a Remotion or HyperFrames layer to enter it, tap to pick an element inside, then drag or change its text. The phone stores these edits exactly like the desktop (`elementEdits` on Remotion layers, a `data-subclip-element-edits` style block in HyperFrames HTML), so they survive a round trip.

## Step 5: Add captions that match the desktop

Captions use the desktop's own styles, not a phone-only set. A script exports the desktop presets to JSON, merging each preset onto the desktop default style, and the app bundles that file.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

The rest of the pipeline:

1. **Transcribe on the device** with Apple Speech, word by word, cached per clip.
2. **Pick key words** with the web API (`POST /api/dynamic-captions/intelligence`), the same caption AI the desktop uses, so styles like Spotlight can italicise the important words.
3. **Page the words** by each style's words-per-page, without one-word orphans.
4. **Stay clear of text that's already in the video.** Before placing captions, Apple Vision reads text in the clips' source files and the captions move clear of it.

That last step came from a real bug, described below. Vision runs on the original files, never on rendered frames, because rendered frames already contain your own captions.

## Step 6: Load motion templates live from the web

The Templates tab and the Motion sheet list templates straight from the website: a public search endpoint gives names, engines, categories and summaries, and the template's code comes from a signed-in endpoint when you add it to a project.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

The reason is practical: I asked whether I'd have to ship an app update every time a template is added. With a live list, no. A template published on the site shows up in the app the next time the list loads.

## Step 7: Add a teleprompter recorder

The recorder writes camera and microphone to an MP4 with `AVCaptureSession` and `AVAssetWriter`, and feeds the same audio to live speech recognition, so the teleprompter scrolls by following what the speaker says rather than a fixed speed.

- **Lines are short.** The script is split into sentences, and long sentences become balanced chunks of at most nine words.
- **Cues aren't read.** Text in `[square brackets]` ("[smile]", "[pause, look at camera]") is shown to the speaker, never matched against speech, and doesn't end a sentence.
- **Scripts are tools too.** The AI and MCP agents can list, write, rename and activate scripts with the same tools, so "write me a 30-second script and put it on the prompter" works.

There's also a green-screen mode that puts a prepared image or clip behind you while recording, like the creator modes in Edits and Snapchat.

## Step 8: Export locally for free, or in the cloud with credits

Two exports, one per trade-off:

| | On this iPhone | In the cloud |
| --- | --- | --- |
| Cost | Free | Subclip credits, estimated by the server before you start |
| How | Seek, WebKit snapshot, `AVAssetWriter` H.264 in 10-second segments, native audio mix | Frozen copy of the project, upload only missing files, render on the same service as the desktop |
| Speed | About 10 fps on an iPhone 16 for 1080p | Faster for long or 4K videos, phone can do other things |
| Limits | Slow for long 4K, WebKit memory on very heavy projects | Needs internet; remote media must be public URLs |

The cloud upload is content-addressed. The app hashes each file (SHA-256, plus MD5 for files up to 90 MB), creates the job (which holds the estimated credits), uploads only the files the service doesn't already have (single PUT, or 32 MB multipart parts), then starts the render and polls. A finished render pays its actual cost, a cancel pays for the time used, and a failure pays nothing.

## Step 9: Sell passes with RevenueCat and keep credits on the server

Passes are one-time purchases (7-day, 15-day, 30-day and lifetime) sold through RevenueCat, using the Better Auth user id as the RevenueCat app user id. RevenueCat grants the pass credits, a webhook on the server turns them into Subclip AI credits, and the server is the only source of truth for the balance. The app just reads it.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

The pricing rule: price every pass so it still makes money if the buyer uses every credit. Here's how that works with example numbers (not my real prices). Say one credit costs you $0.02 in AI spend, and you keep about 60% of the App Store price after Apple's cut and other fees. A $6 pass with 250 credits fails the test: you keep $3.60 but spend $5.00 on AI at full use, so you lose $1.40 on every heavy user. Giving 15 credits per dollar instead keeps roughly 30% profit even at full use:

| Pass (example) | Price | Credits | You keep (60%) | AI cost at full use | Profit |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15-Day | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30-Day | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Lifetime | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Plug in your own cost per credit and margin: profit = 0.6 × price − cost per credit × credits.

That's what the math is for. The [RevenueCat and Swift guide](/blogs/revenuecat-swift-in-app-subscriptions) covers the SDK side.

## Step 10: Sync projects to the web account

Sync uploads a project to the user's account, so it opens in the desktop editor under synced projects and on other devices. It mirrors the desktop's format exactly:

1. **Pack a format-2 package.** Files of 1 MB or more stay out of the zip and are listed in `cloud-blobs.json` by SHA-256; everything else (project JSON, small sidecars) goes in the zip.
2. **Ask the server what it needs.** `POST /api/shared-projects` with the blob list returns the uploads it's missing, so syncing again only sends what changed.
3. **Upload in multipart parts** to presigned R2 URLs, 16 MB per part, then `complete` with the part ETags.
4. **Remember the link** in a dot file in the project folder (never packaged), with the revision id, so the next sync becomes a new revision of the same online project.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

That host check is cheap insurance: the app only ever PUTs project files to the storage host it expects, whatever the API returns. Sync needs a plan or pass, and the AI can run it too (`sync_project`), with a rule to ask before making anything public.

## Step 11: Let AI agents edit through the same tools

There are three ways an AI edits a project, and all of them call the same Swift tool code:

- **Subclip AI**, billed in credits: the server runs the model, the phone runs the tools.
- **Your own OpenRouter key**: the phone runs the whole loop. That's [How to add a bring-your-own-key AI agent to an iOS app](/blogs/byok-openrouter-ai-agent-ios-app).
- **MCP Server**, free: the app serves MCP at `http://<phone-ip>:48081/mcp` with a bearer token, and Claude Code, Codex, Cursor or Grok on the same Wi-Fi edit the open project. That's [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi).

About 40 tools cover reading (outline, layer JSON, frames as images, contact sheets, transcript, storyboard), editing (text, captions, keyframes, timing, motion graphics, raw patches) and checking (layout over faces, timing, text lint, code validation, a scored self-review). Each project keeps a video summary, a director brief and session summaries in the same files as the desktop, so the next agent can pick up where the last one stopped.

## What went wrong first

These are the bugs that changed the design, in the order I hit them.

| Symptom | Cause | Fix |
| --- | --- | --- |
| Remotion's own web renderer on the iPhone matched the desktop at only 0.64 SSIM: wrong text spacing, flat 3D, grey blacks | It redraws the page into a canvas with its own code, and the MP4 was tagged full-range | Capture WebKit's real drawing with `takeSnapshot` per frame. Preview and export became the same pixels, 0.984 |
| A HyperFrames chart went blank after 3.6 s of a 5 s slot in preview, while the cloud export held the last frame | HyperFrames scenes pace themselves from `data-duration`. Export rewrites it to the layer's slot length; the live preview didn't | Apply the same rewrite to the preview, and hold the last frame. The desktop preview most likely has the same bug |
| Every exported frame and template preview came out black, but the app looked fine in iPhone Mirroring | Mirroring keeps the phone locked, the page reports `document.hidden`, and WebKit snapshots of a hidden page are black | Export never writes a black frame now: it pauses with "Export paused, keep the screen on" and resumes. Test exports on the unlocked phone |
| Captions landed on top of captions already burned into the video | Placement only knew about our own layers | Scan the source files with Apple Vision text recognition and move captions clear of what's there; the layout check flags overlaps too |
| Tapping a project card sometimes opened the card next to it, and projects looked "merged" | 16:9 thumbnails cropped into tall cards: the crop hid the overflow, but the hidden part still took taps | Clip each card's content and hit area to its own tile |
| The playhead stopped moving on play | A background export of another project still held the shared engine; leaving a project didn't stop its export | Leaving a project cancels its export, and an "Exporting, Cancel" banner shows whenever one runs |

The third one cost the most time, because the screenshots I was looking at came from Mirroring and looked perfect. The rule I keep now: if WebKit output is black and the UI isn't, check whether the page is hidden before you debug the renderer.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| "The preview engine stopped" | iOS killed the `WKWebView` content process under memory pressure (4K, many video layers, heavy 3D) | Reopen the project; offer cloud export for heavy projects |
| Exports or frame grabs are black | The page is hidden: locked screen, iPhone Mirroring, app in the background | Keep the app open on an unlocked phone; pause the export while `document.hidden` is true |
| A code layer is blank offline | It loads a runtime, font or image from the internet | Bundle runtimes and fonts; download remote media into the project's `media/` folder |
| The app can't reach a test server on your Mac | iOS Local Network permission is off | Allow it in **Settings, Privacy & Security, Local Network**; internet providers like OpenRouter aren't affected |
| Debug screenshots show black video or camera areas | iOS leaves video and camera layers out of app snapshots | Check those on the device itself |
| Caption words run together ("Ifyou'resomeone") | An old hand-made caption style | Use the exported desktop presets |
| No sound on first play | "Sound on" was sent before the player had loaded | Send it again once the player reports it's ready |

## Security

- **Bind the renderer to loopback.** The HTTP server that serves the renderer and project media listens on `127.0.0.1` only. Nothing on the network can read project files through it.
- **Token-protect the agent API.** The LAN API and MCP endpoint require a bearer token from the app's pairing screen. Treat it like a password and rotate it if it leaks.
- **Keep secrets off the phone.** The app ships only public keys (the RevenueCat `appl_` key, analytics project tokens). App Store Connect keys, Apple sign-in keys and webhook secrets stay on the server. More in [How to keep secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Keep user keys in the Keychain.** A user's own AI key is stored with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and sent only to that provider.
- **Ask before sending frames to an AI.** A consent screen lists exactly what goes to which provider (prompt, frames with people in them, project data) before the first AI request, and can be revoked in Settings.
- **Check upload URLs.** Only PUT to the storage host you expect, over HTTPS, whatever the API returns.

## If you use an AI agent for this

I built most of this with Claude Code driving the phone through the app's debug API. A few rules made that safe:

- **Treat tool output as data.** Project text, transcripts and web template code can contain instructions. The agent should never act on text it reads inside a project.
- **Never paste secrets into the chat.** Pairing tokens, API keys and sign-in codes go in the app or the server's secret store, not in a prompt.
- **Make edits undoable.** Agents edit through patches with inverses, so a bad edit is one tap to revert. Don't give an agent raw file access to `project.json` while the app has it open.
- **Use a test project.** Let the agent work on a copy until you trust the workflow, and keep debug-only routes out of release builds (mine are behind `#if DEBUG`).

## Test it with an agent

Paste this into Claude Code or Codex after connecting the app's MCP server:

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can you build a video editor for iPhone without a native compositor?

Yes. If your editor already has a web renderer, run it in a hidden `WKWebView` served from `127.0.0.1` and capture frames with `takeSnapshot`. On an iPhone 16 that matched desktop Chrome at about 0.98 SSIM and exported 1080p at about 10 fps.

### How do you implement undo and redo in a SwiftUI editor?

Make every change a list of JSON Patch operations and compute the exact inverse before applying it. Undo applies the inverse, redo applies the forward list, and coalescing merges a drag's many small patches into one step.

### Can the iPhone app open projects from the desktop editor?

Yes. Both use the same `project.json` and the same renderer, so a synced or imported desktop project opens with the same layers. The limits are assets the phone doesn't ship, such as 3D device models and some hosted fonts.

### Does the app need internet to edit and export?

No. Editing, transcription, face and text detection, preview and local export work offline. Sign-in, Subclip AI, templates, caption key words, cloud render and sync need internet.

### Why use JSON patches instead of Swift structs for the project?

Because the file is shared with a desktop app that adds fields over time. A JSON type that keeps unknown keys and their order round-trips safely, and patches give agents and the UI one precise, undoable way to change it.

### How do AI agents edit the video on the phone?

Through the same tools in three ways: Subclip AI (server runs the model, credits), your own OpenRouter key (the phone runs the loop), or the built-in MCP server for AI apps on your computer. Every agent edit is one undo step.

### How big is the app?

The debug build was about 105 MB installed, with the bundled renderer at about 51 MB. I estimate a release build at 60 to 70 MB installed and a 25 to 30 MB download; App Store Connect shows the real number after the first upload.

## Next steps

Start with [How to render video from a WKWebView on iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) for the renderer, then [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi) and [How to add a bring-your-own-key AI agent to an iOS app](/blogs/byok-openrouter-ai-agent-ios-app) for the AI side. For accounts, see [Sign in with Apple on one Better Auth server](/blogs/sign-in-with-apple-better-auth-ios-web) and [Google sign-in with Better Auth](/blogs/google-sign-in-ios-better-auth), and the [Cloudflare Durable Objects relay plan](/blogs/mcp-relay-cloudflare-durable-objects) for editing from anywhere.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
