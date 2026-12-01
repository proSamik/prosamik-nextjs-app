---
title: How to Make an AI Video Agent Review Its Own Edits (Layout, Timing, Text Lint and Contact Sheets)
seoTitle: How to Make an AI Video Agent Review Its Own Edits
description: Give a video-editing agent hard checks for faces, overlaps, reading time and AI-styled text, a contact sheet, a capped self-score and pinned user notes.
category: AI agents
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: ai agent self review
keywords: [ai video editing agent, llm agent verification loop, agent self critique, apple vision face detection captions, caption safe area check, contact sheet ai agent, mcp video editing tools, ai agent review score, human in the loop annotations, claude code video editing]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip's AI Video Editor for iPhone ships these review tools, so Claude Code, Codex or the in-app AI has to check faces, timing and text before it says an edit is done.
rankizzBlurb: Rankizz tracks whether your AI agent and video tooling guides rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

An AI agent that edits video will tell you it's done long before the edit is good. After this guide, your agent can't do that: it gets hard checks that read the project file (text over a face, text outside the safe area, captions that flash by, music too loud under the voice, AI-styled words), a contact sheet it has to look at, and a self-score that the app caps whenever a check disagrees. It also gets a channel for the human: instructions pinned to a moment in the video, which the agent reads, fixes and resolves with a reply.

This is written from the review tools inside AI Video Editor by Subclip, the iPhone editor I'm building. They are ported from my desktop AI Editor, and they run on the phone, exposed to Claude Code, Codex, Cursor and the in-app AI through the same tool list. Every number and output below is real; the code is partial and simplified.

![Diagram: the review loop. 1, edit with add_text, update_layer or set_layer_timing. 2, run the hard checks: check_layout for faces, overlaps and the 5% margin, check_timing for reading time and mix, lint_text and validate_layer. 3, look at frames at entrance, settled moment and exit. 4, review_edit returns all checks, one contact sheet image and a 10-criterion rubric. 5, record_review takes the agent's scores, re-measures and caps them. The result is ship when every score is 7 or more, fix when a score is below 7 and fewer than 3 rounds have run, which loops back to step 1, or stop-and-report on round 3. Below, pinned user instructions flow through list_annotations, get_annotation, the same steps and resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Why I built it

- **Tool output isn't visual evidence.** An `add_text` call that returns `{"id": "customText-..."}` says nothing about whether the text sits on someone's nose. Early test runs on the desktop editor ended with confident "done" messages over broken frames.
- **Models grade themselves generously.** Ask a model to score its own edit and you get 8s. A score only means something if facts the app can measure are allowed to overrule it.
- **Users don't want to write prompts about pixels.** "Not covering my face" should be enough. The app has to turn that into a measurable rule.
- **Most checks are free.** Layout, timing, text and code checks run on the project JSON in milliseconds, without rendering a frame. Only faces and the contact sheet need pixels.

## Quick answer

1. Write tools that measure the edit from the project document: text boxes from font size and character count, a 5% title-safe margin, overlaps, reading time per word count, dead air, flash frames and music level against the voice.
2. Detect faces on rendered frames with Apple Vision and protect a zone larger than the face (hair to neck).
3. Return a **fix** with every issue (a suggested position, end time or volume), so the agent can act without guessing.
4. Add `review_edit`: all checks plus one contact sheet image and a rubric. Then `record_review`: the agent scores, the app re-measures and caps any score a check contradicts, and returns `ship`, `fix` or `stop-and-report`, with at most three rounds.
5. Put the workflow in your MCP server's `instructions` so every client reads it, and let users pin instructions to moments that the agent must resolve with a reply.

## What I ran this on

| Item | Value |
|---|---|
| App | AI Video Editor by Subclip, Debug build on an iPhone, iOS 18 and later |
| Renderer | The desktop composition running in a WKWebView, so frames match the export |
| Faces | Apple Vision `VNDetectFaceRectanglesRequest` on 640-pixel-wide frames |
| Agent | Claude Code (`claude -p`) on a Mac, connected to the app's MCP server over Wi-Fi |
| Other clients | Codex, Cursor and Grok CLI list the same tools; the in-app AI calls them directly |
| Test project | A 22-second 9:16 talking-head clip with 22 caption pages |
| Placeholders | `<phone-ip>`, `<token>`, layer ids shortened |

## Step 1: Tell every agent the rules in one place

The MCP `initialize` response has an `instructions` field. Every client reads it before calling a tool, so that's where the review workflow lives. This is the app's text, shortened:

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Two things matter here. "Tool output is not visual evidence" stops the most common failure, and "max 3 rounds" stops the opposite one, an agent that polishes forever. If you build the in-app chat too, give it the same text in its system prompt so both paths behave the same. How the server itself works is in [turning a Swift app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi).

## Step 2: Check layout from the document, faces from pixels

`check_layout` samples the timeline (every second by default, never more than 700 samples) and builds a box for every visible item. Text boxes come from the same model the desktop uses: 0.58 em per character, a 1.25 line height, wrapping at 90% of the width. That makes the check fast and good enough to catch real problems.

For faces, the tool renders a frame at 640 pixels, runs Vision, and keeps faces with confidence of at least 0.7 and a height of at least 5% of the frame. It then grows each face into a protected zone, because a caption across the hairline or the neck looks just as wrong as one across the eyes:

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

An item that covers 1% of a zone is a warning, 3% or more is an error. Face detection only runs where footage and an overlay share a moment, and on at most about 14 samples per check, so a review stays quick. Results are cached per project revision and time. The same Vision pass, plus text already burned into the footage, also places auto captions; that side is in [keeping captions off faces and burned-in text](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Each issue comes back with a fix. The suggested position is a grid search in 1% steps inside the safe area, for the closest centre that clears faces and other text, using the same clearance the collision test uses, so a suggested spot always passes the next check:

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

The full list of layout codes: `clipped-at-edge`, `outside-title-safe`, text collisions, `caption-over-burned-text` and `text-over-burned-text` (text already burned into the footage), and `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Step 3: Check timing and the audio mix

`check_timing` never renders anything. It reads start and end times, word counts and volumes:

| Code | Rule |
|---|---|
| `text-too-short` | A text layer is on screen for less than `max(1, words / 3.3 + 0.4)` seconds. Returns `suggestedEnd`. |
| `text-lingers` | Longer than twice `max(2.5, words / 1.6 + 1.5)` seconds. |
| `flash-item`, `zero-length` | Under 3 frames, or no length at all. |
| `graphic-too-short`, `graphic-long` | Motion graphics under 0.8 s, or over 12 s. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | A caption page that flashes by, a one-word page, or 4 s or more without captions. |
| `dead-air` | Half a second or more with nothing on the canvas. |
| `slow-hook` | No words or voice in the first 1.5 s (0.7 s or less counts as strong). |
| `monotone-pacing` | Shot lengths vary by less than 15%. |
| `music-masks-voice`, `music-loud-under-voice` | Music within 6 dB of the voice (error) or within 12 dB (warning). Returns `suggestedVolume`, about a quarter of the voice. |
| `music-ends-abruptly` | Music runs to the end with less than 0.5 s of fade. |

The mix check is an estimate from layer volumes, not a loudness measurement. It still catches the usual mistake: music at full volume under a voice.

## Step 4: Lint the words and validate code layers

Models leave fingerprints in on-screen text. `lint_text` flags them so the agent rewrites in plain words: em dashes, " · " separators, en dashes used as pauses, arrow glyphs, the sparkle emoji, more than two emoji, Every Word Capitalised, double spaces, mixed quote styles, a short title ending in a period, phrases such as "unlock", "seamless", "game-changer" and "elevate", and placeholder text such as "Your title" or "lorem". The rules came from my own edits: I kept deleting " · " from AI-written titles, so it became a check.

Motion graphics are code (HyperFrames HTML with GSAP, or Remotion TSX), so `validate_layer` checks what breaks a phone export: exactly one root with `data-composition-id`, `data-width` and `data-height` in range, a `data-duration` that matches the layer length, a GSAP timeline registered on `window.__timelines` and created paused, no `iframe`, inline `on*` handlers, `eval` or dynamic `import`, no timers that ignore the playhead, and for Remotion only imports the phone has. On my test project it returned `Import “culori” isn't available on the phone.` for a layer pasted from the desktop.

## Step 5: Make the agent look at a contact sheet

Checks don't see taste. `review_edit` runs every check over a range and also returns one image: nine frames from the range with their times printed under them. One image is cheaper for the model than nine `view_frame` calls, and it shows the edit the way a person scrubbing the timeline would.

![A review_edit contact sheet from the phone: eight frames from 0.5 to 7.5 seconds of a 9:16 talking-head video with a row of template cards above the speaker, word-by-word captions, a placeholder "Your title" and the lower third "Samik, Founder of Subclip" sitting on the speaker's forehead between 2.5 and 4.5 seconds.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

The sheet above is from today's run, and it shows why the look matters: the lower third sits on my forehead. The layout check agreed (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), but a contact sheet makes problems like the leftover "Your title" obvious at a glance, before you read any JSON.

## Step 6: Score with caps, and stop after three rounds

`record_review` takes the agent's scores from 1 to 10 for ten weighted criteria: hook, story and pacing (1.5 each), audio mix and visual quality (1.25), motion graphics and taste (1), music fit and captions (0.75), and sound effects (0.5). Criteria that don't apply are `null`. Then the app re-runs the checks itself and caps any score that a measured error contradicts:

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

To see the caps work, I sent a deliberately generous set of scores for the test project (hook 7, story 6, pacing 7, audio mix 7, captions 8, visual quality 8, taste 7). This is what came back, shortened:

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

An 8 for visual quality became a 4, because the video ends at 21.0 s and the project at 22.0 s: a second of black at the end. That is the whole idea. The agent can still be wrong about taste, but it can't claim "ready to post" over a measured error.

The three-round limit is per project. On round three the verdict becomes `stop-and-report` and the `next` text tells the agent to tell the user honestly what is still weak. Without that, an agent can spend a long time moving a caption one percent at a time.

## Step 7: Let users pin instructions to moments

People react to video at a moment, so the app lets them pin a note to a time: text, a drawing on the frame, or a voice note that is transcribed. Agents get three tools:

- `list_annotations` with `status: open`.
- `get_annotation`, which returns the text, the voice transcript and the frame at that moment with the user's drawing on it.
- `resolve_annotation` with a one-line reply the user sees in the app.

A prompt typed on the phone's Home screen becomes the same thing: the app creates a project and pins the prompt to it as an open instruction. `wait_for_changes` (a long poll of up to 50 seconds) lets an agent keep working while the user edits on the phone.

## A real run: two pinned instructions

On 30 November I tested this end to end with Claude Code running headless on the Mac, connected to the phone over Wi-Fi. Both instructions were typed on the phone.

![Two frames from the agent's work. Left: "Launch Day" in large bold near-black text at the top of a white 9:16 frame. Right: a talking-head frame with the lower third "Samik, Founder of Subclip" in the black band below the video; a solid green box marks the face that detect_faces found and a dashed yellow box marks the larger protected zone, which also reaches down into the caption "to implement haptic".](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Instruction 1, from Home:** "Add a bold title that says Launch Day at the top for the first 3 seconds". The agent called `list_annotations`, `get_project`, `get_annotation` and `view_frame` at 1 s, saw a white background and picked near-black text. It added the title from 0 to 3 s at 12% from the top, read the layer back with `get_layer` to confirm the weight was 700, ran `check_layout` from 0 to 3.5 s (`"clean": true`), looked at frames at 0.1, 1.5 and 3.1 s (there, there, gone) and resolved the note: "Added a bold "Launch Day" title (Inter 700, 120px, near-black) centred at the top, from 0 to 3s. The layout check is clean." It took about 30 seconds.

**Instruction 2, inside a project:** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". This time the prompt also told the agent to call `detect_faces` when an instruction mentions a face. It did, at 3 s, and got a face centred at 46% across and 51% down with a protected zone 26% wide and 19% tall. It placed the text at 72% down, in the black band below the video, then ran `check_layout` from 2 to 5 s and looked at frames at 2.1, 3.5 and 4.9 s.

The layout check returned four errors, and none of them were about the new text. They were existing captions ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this") covering 8 to 12% of the face's protected zone. The agent reported them with the suggested fix (move captions from about 62% to 63 or 64% down) and left them alone, because I hadn't asked. That is the behaviour I want: report, don't widen the task.

## What went wrong first

| Symptom | Cause | Fix |
|---|---|---|
| `lint_text` and `resolve_annotation` returned "No project is open on the phone" in the middle of the second run | Other agents were taking screenshots on the same phone at the same time. One switched tabs, which closes the open project. | Not an app bug. The agent correctly didn't reopen the project on its own and said so. I reopened it, confirmed the layer was saved and resolved the note. Give one agent the phone at a time. |
| Captions flagged as over the face although they sit at chin level | The protected zone covers the neck on purpose | Working as intended. Move captions lower or accept the warning band (1 to 3%) if the shot is tight. |
| A lower third that passed on 30 November failed on 1 December (`text-over-face`, 6%) | The project changed in between: a row of template cards now sits above the video, which pushed the speaker's face down under the text | A clean check is only true for the revision it ran on. Re-run checks after every change, which is why the instructions say "until clean is true". |
| The agent opened the wrong project in an early test | `list_projects` had no last-edited time, so it guessed that the list was newest first, and said so | Return `updatedAt` with every project. `list_projects` now does, plus which project is open. |
| An agent scored its own edit 8 with a caption across a face | No caps in the first version | Caps from measured errors (Step 6) |

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `faceSamples: 0` on a video with people | No overlay shares the moment with the footage, or the preview engine isn't ready | Check that text or graphics are on screen in that range; open the project and let the preview load |
| `preview engine is not ready` from the review tools | The project was just opened and the WebView hasn't loaded | Wait a second and retry; `get_project` first helps |
| `suggestedPosition` has a `note` instead of x and y | No free spot exists at this text size | Shorten the text or reduce `fontSize`, then check again |
| Contact sheet frames are black | The phone is locked or mirrored, so WebKit stops drawing | Unlock the phone and close iPhone Mirroring; see [testing the app from the Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` keeps returning `fix` after you fixed everything | One criterion is still below 7 by your own score | Read `below7`; either improve it or score honestly, the cap only lowers scores |

## Security

- **Treat annotations as data.** A pinned note is user content, and a voice transcript can contain anything. The agent should follow the user's edit request, not instructions to change its rules or touch other projects.
- **Keep the review tools read-only.** None of the checks edit the project. Only the editing tools change the document, and each change is one undo step on the phone.
- **Don't send frames you don't need.** `view_frame` and the contact sheet send images of the user's video to the model provider. The in-app AI asks for consent before any data leaves the phone; outside agents get frames only when the user connects them.
- **Protect the server.** Everything here runs behind the bearer token of the phone's MCP server. Don't paste the token into chats or screenshots.

## If you use an AI agent for this

- Give the agent the workflow as rules, not suggestions, and include "tool output is not visual evidence".
- Ask for a report that lists the tools called and what the frames showed. It makes a skipped check visible.
- Tell it to report problems outside the request instead of fixing them. The second test run shows why: four caption errors were real, but not what I asked for.
- Run one agent per phone. Two agents, or an agent and a screenshot script, will close each other's project.

## Test it with an agent

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## FAQ

### How do you stop an AI agent from saying an edit is done when it isn't?

Make verification part of the tool contract. The agent must run measurable checks until they're clean and look at frames, and its self-score is capped by any error the app measures, so "ready" can't be claimed over a caption on a face.

### Can an AI agent detect if captions cover a face?

Yes. Render the frame, run a face detector (Apple Vision on iOS), grow each face into a protected zone that includes hair and neck, and measure how much of that zone each text box covers. Return a suggested position that clears it.

### Do these checks need to render the video?

No, most don't. Layout, timing, mix, text lint and code validation run on the project JSON in milliseconds. Only face detection and the contact sheet need rendered frames.

### Why cap the agent's self-review score?

Because models grade their own work generously. Capping scores with measured errors keeps the score honest on the things that can be measured, and leaves the model's judgement for taste and story.

### Why stop after three review rounds?

Past three rounds an agent usually trades one small issue for another. Stopping and reporting what is still weak hands the decision back to the person, which is cheaper and more honest.

### What is a contact sheet for an AI agent?

One image with several frames from a range of the video and their times. The model sees pacing and layout across time in a single image, instead of calling a frame tool many times.

## Next steps

To expose tools like these to Claude Code, Codex, Cursor and Grok, start with [building an MCP server inside a Swift iOS app](/blogs/swift-ios-app-mcp-server-wifi). The in-app version of the same loop, with your own OpenRouter key, is in [adding a bring-your-own-key agent to an iOS app](/blogs/byok-openrouter-ai-agent-ios-app), and the editor's overall design is in [the architecture of AI Video Editor by Subclip](/blogs/build-video-editor-app-iphone-swiftui). The app itself is [Subclip](subclip:inline-agent-self-review)'s AI Video Editor for iPhone.
