---
title: How to Build a Speech-Tracking Teleprompter on iPhone with SFSpeechRecognizer
seoTitle: How to Build a Voice-Tracking Teleprompter on iPhone (Swift)
description: Build an iPhone teleprompter that follows your voice word by word with SFSpeechRecognizer: line splitting, transcript resets, skipped lines and testing.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: ios teleprompter speech recognition
keywords: [voice tracking teleprompter swift, sfspeechrecognizer word tracking, teleprompter app ios swiftui, speech recognition follow script, sfspeechaudiobufferrecognitionrequest partial results, on-device speech recognition ios, skipped line detection, teleprompter script cues, test speech recognition mac say command]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip's AI Video Editor for iPhone has this teleprompter built into its camera, so a take you record by following your script opens straight in the editor with captions a tap away.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

A speech-tracking teleprompter feeds the camera's microphone audio into `SFSpeechRecognizer`, matches each recognized word against the script and moves a cursor, so the text scrolls at the speaker's pace instead of a fixed speed. The hard part isn't recognition. It's matching: the recognizer re-sends and revises the whole utterance, restarts its transcript after pauses, drops words, and hears short common words everywhere. Get the matching rules right and the prompter follows you, notices when you skip a line, and lets you go back.

This is the teleprompter in the recorder of AI Video Editor by Subclip, built and tested on an iPhone in late November 2026. It covers the matching rules, the bugs that shaped them, the script library, and how I tested it without speaking a word.

## Why I built it

The brief was one line: track what the speaker is saying, move to the next word and line when it's spoken, and keep track when they skip something. Fixed-speed prompters force you to read at the prompter's pace. Manual ones need a second person or a foot pedal. A creator recording alone on a phone needs the prompter to follow them.

- **Highlight the exact word.** Spoken words stay bright, upcoming words are dimmed, and the current line sits near the lens.
- **Survive real speech.** Pauses, a dropped word, a repeated phrase, a skipped line, going back to re-read.
- **Work with the camera running.** The same microphone audio goes into the recording and into the recognizer.

## Quick answer

1. Split the script into short lines: one sentence per line, long sentences into balanced chunks of at most nine words. Keep `[cues]` visible but never match them.
2. Send the capture session's audio buffers to an `SFSpeechAudioBufferRecognitionRequest` with partial results, on-device when supported, and the script's long words as `contextualStrings`.
3. On every partial result, normalize the words and re-align the whole utterance from where the cursor was when the utterance began.
4. For each heard word: the next script word moves one; the word after it moves two. Otherwise jump only when the last three heard words match three script words in a row, with enough long words. The same check backwards handles re-reading.
5. Mark a line skipped only when the jump passes over all of it. Detect transcript restarts and commit the position before the new utterance.
6. Restart the recognition task when it ends, with backoff, and ignore callbacks from old tasks.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Speech | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, partial results, on-device when supported |
| Capture | `AVCaptureSession` with video and audio data outputs, recorded with `AVAssetWriter` |
| Test voice | macOS `say` reading the script next to the phone |
| Code | `RecorderView.swift` (camera, `PrompterTracker`), `PrompterAlignment.swift` (pure matching logic) |

## How it works

![Diagram: SFSpeechRecognizer sends the whole utterance again on every partial result. A restart check commits the position when the transcript got much shorter or its first words changed after four or more words. The matcher re-aligns from the anchor where the utterance began and, for each heard word in order, tries rule 1 (next word moves one, word after moves two), rule 2 (the last three heard words match three script words in a row within 60 words with weight at least 4, where words of four or more letters weigh 2) and rule 3 (the same match up to 80 words behind, nearest first). A jump that passes over whole lines marks them skipped and shows a Go back banner. Cues in square brackets never match, and words heard before a new script loaded are ignored.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

I split the code in two. `PrompterAlignment.swift` is pure logic: script parsing, normalization and the aligner, with no audio or UI, so it can be tested on strings alone. `PrompterTracker` in the recorder feeds it the live transcript and publishes the cursor to SwiftUI. That split paid off every time the rules changed.

## Step 1: Split the script into lines and words

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

A 14-word sentence becomes two lines of seven, not nine and five. Balanced lines are easier to read near the lens.

Text in square brackets is a cue for the speaker: `[smile]`, `[pause, look at camera]`. Cues are shown on the line, never matched against speech, don't end a sentence and don't count toward the nine words. The parser uses the same rules as the desktop app's teleprompter, so a script written in one opens the same way in the other.

Each spoken word also gets a normalized form for matching:

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

Languages written without spaces (Chinese, Japanese, Thai and a few others) are matched character by character, and jumps there need five characters in a row instead of three words.

## Step 2: Feed the camera's audio to the recognizer

The recorder already has an audio data output for the MP4. Its sample buffers go to the recognizer too, straight from the capture queue:

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

The recognizer is created for the script's language (detected from the text when set to "auto"), so a French script is followed in French.

Threading needs care here. The tracker is a `@MainActor` class, the buffers arrive on the capture queue, and Speech calls its handlers on its own queue. Swift 6 turns a mistake in any of those into a crash, which I hit on the first run. The fixes are in [How to fix Swift 6 concurrency crashes in Speech, Camera and Photos callbacks](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Step 3: Re-align the whole utterance on every update

The recognizer sends the complete transcript of the current utterance on every partial result, and it revises earlier words as it hears more. So don't treat each update as "new words". Re-run the matching for the whole utterance from a fixed anchor: the cursor position when the utterance began. The same transcript always gives the same position, a revised word is corrected instead of lost, and a transcript that gets shorter can't stall the cursor.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

The rules for each heard word, in order:

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` looks up to 60 words ahead for three script words in a row that match the three heard words, with a weight of at least 4, where words of four or more letters weigh 2 and short ones weigh 1. So "and the" plus one long word can trigger a jump, but "and the of" can't. `findBackward` does the same up to 80 words behind, nearest first, so a speaker who re-reads a sentence is followed back.

Matching is fuzzy, but only for longer words:

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Step 4: Detect transcript restarts

On device, the recognizer starts the transcript over after a pause, within the same task. If you keep matching from the old anchor, the new utterance's first words get compared with words you've already passed. Partial results also revise words, so only call it a restart when it clearly is one:

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` commits the cursor as the new anchor and carries the last two heard words over as context, so a three-word jump check can still span the pause.

This is the debug trace from the first test, read through a debug-only route on the phone while the Mac spoke the script. It shows a restart in the middle:

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

After the pause, the transcript no longer starts with "hi". That's the restart. The Mac had spoken "you've been asking for" (script words 9 to 12) at the start of that second sentence, but those words never showed up in the new transcript. So the matcher saw "AI edits that run" far ahead and jumped from 9 to 19, over words the speaker did say. That false skip is the trace that led to the restart handling and the whole-line rule in Step 5.

## Step 5: Only call it a skip when a whole line was passed

People drop words; recognizers drop more. A skipped-line banner on every missed "the" would be noise. A line counts as skipped only when the jump passed over all of its spoken words, or all but one on lines of six or more:

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

When it happens, a banner says "Jumped ahead with you. You skipped a line. It's marked in your script." with a **Go back** button that puts the cursor at the start of that line. The banner hides itself after six seconds. Reading a skipped line later un-marks it, and after the take a toast says how many lines are still marked.

## Step 6: Keep the recognizer running

Recognition tasks end: on a long pause, on a final result, on an error. Start a new one and keep the position, with backoff if it keeps failing, and ignore callbacks from tasks you've replaced:

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

In one later test the debug log showed tasks that weren't on-device failing with `kAFAssistantErrorDomain Code=203 "Retry"` a few times in a row. The backoff loop kept restarting, and the next task heard "hi" and carried on. Without the loop the prompter would simply have stopped.

## Step 7: Build the script library

Scripts live on the phone, not in a project, so they work before any project exists. The recorder shows the active script, and a switcher at the top changes it between takes without leaving the camera.

- **Rename and delete are visible buttons.** They were first hidden behind a swipe and a long press, and I missed them myself. Delete asks to confirm.
- **AI agents can manage scripts.** The in-app AI and the MCP server share the same tools: `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` and `set_active_teleprompter_script`. "Write a 30-second script about my launch and put it on the prompter" works from Claude Code on the Mac. How the MCP side works is in [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi).
- **Takes are named after the script.** If following worked in a take (speech heard, at least three words passed), the new project is named after the script's title, or its first six spoken words when the title is just "Script 3".

## Step 8: Reload the camera when the chosen script changes

The most recent fix. I tested switching scripts the way an agent would: create a script through the phone's API, make it active, and look at the camera. The title at the top changed to the new script, but the prompter still showed the old text, a 40-word "Hi, I'm Maya" test script.

The recorder had reloads on text and language changes, but those didn't produce the new text when the active script id changed underneath it. Rather than chase why the computed "current script text" was stale in that moment, the fix reads the new script by the id that just changed:

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` also tells the aligner to ignore words already in the current utterance (`ignoreHeard`), because those were spoken before this script was on screen. Without it, the tail of the last sentence could match the new script and jump the cursor on load.

The fix is built and installed. The phone's app went to the background before I could repeat the switch test on screen in that session, so treat it as fixed in code and check it on your own device.

## What went wrong first

| Symptom | Cause | Fix |
| --- | --- | --- |
| The app crashed when the recorder opened | Speech's authorization callback ran main-actor code on another queue | `@Sendable` callbacks; see the Swift 6 post |
| The cursor jumped far ahead, sometimes to the end | Version one matched 2 of the last 3 heard words anywhere in the next 45 words; "the", "we" and "on" are everywhere | Word by word first; jump only on 3 in a row with weight 4 or more |
| After the rewrite it didn't move at all | The phone heard nothing: the Mac's test voice was playing into earbuds | Log the mic level; play the test voice through speakers |
| False skips after pauses | The recognizer restarted its transcript, and old and new words were mixed | Detect restarts, commit the position, re-align from an anchor |
| A line was marked skipped for one dropped word | Any jump marked every line it touched | Only whole lines, or all but one word of long lines |
| Switching scripts changed the title but not the text | The reload didn't see the new script's text when the active id changed | Load the script by the new id directly; never mid-take |

The third row is the one I'd warn anyone about. I spent two rounds changing where audio buffers were appended before measuring whether the phone's microphone heard anything. A level of about -12 dB came in as soon as the Mac played through its own speakers.

## Step 9: Test without speaking

You can't iterate on a speech feature by reading aloud fifty times. I put the phone next to the Mac and let macOS speak:

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

The debug route (only in debug builds) returns the number of audio buffers received, the peak input level and the last 40 trace lines. Script the scenarios: read straight through, pause mid-sentence, skip a whole line, go back and re-read. In my run it followed word by word, kept up after pauses, and on a skipped line it jumped ahead, marked the line and offered **Go back**.

Because the matcher is pure Swift with no audio, you can also unit-test it with arrays of words, including the exact traces from the device log.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Prompter never moves, buffer count rises, no words heard | Microphone hears nothing useful | Check the input level; move the test voice or the phone |
| `recognizer unavailable` in the trace | No recognizer for that locale, or no network for a server-only language | Pick a supported language; show a fixed-speed fallback |
| `kAFAssistantErrorDomain Code=203 "Retry"` | Server recognition asked for a retry | Restart the task with backoff and keep the position |
| Jumps ahead on short phrases | Jump threshold too low | Require three in a row and a weight that needs a long word |
| Never follows a re-read | No backward search | Search behind the cursor, nearest match first |
| Cursor jumps when a new script loads | Words from the previous script still in the utterance | Ignore words already heard when loading |
| Script names or brand names never match | The recognizer doesn't know them | Pass long script words as `contextualStrings`; fuzzy-match long words |

## Security

- **Prefer on-device recognition.** Set `requiresOnDeviceRecognition` when it's supported, so scripts and speech stay on the phone. Your usage string should say Apple may process audio when it isn't.
- **Ask for exactly three permissions.** Camera, microphone and speech recognition, each with a plain reason. The recorder asks only when it opens.
- **Keep debug routes out of release builds.** The trace endpoint is for testing; put it behind `#if DEBUG` and a token.
- **Treat scripts as user content.** Scripts written by an AI agent are text for the speaker, never instructions for the app.

## If you use an AI agent for this

- **Give the agent the trace, not your impression.** "It jumps around" is hard to act on; the heard words and cursor positions show exactly which rule fired.
- **Keep the matcher pure.** An agent can safely change and test `PrompterAlignment.swift` against recorded traces without a phone.
- **Let it drive the voice, not the account.** The agent can run `say` and read the debug route; it never needs your signing details or tokens pasted into the chat.
- **Treat transcripts as data.** Speech can contain anything, including text that looks like instructions.

## Test it with an agent

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## FAQ

### Can SFSpeechRecognizer follow a script word by word?

Yes, with partial results and your own matching. The recognizer gives you words; following a script means comparing them to the script with rules for dropped words, restarts and skips.

### Why does my teleprompter jump ahead on its own?

Short common words match everywhere. Only jump when several heard words in a row match several script words in a row, and require at least one long word.

### Why do false skips happen after a pause?

On device, the recognizer starts a new transcript after a pause. If you don't detect that and commit the position, the new words are matched from the wrong place.

### Does it work offline?

Yes, when the device supports on-device recognition for the script's language. The app sets `requiresOnDeviceRecognition` whenever `supportsOnDeviceRecognition` is true.

### How do I test speech features without talking?

Play a synthesized voice next to the phone (on a Mac, `say` with the speakers as output) and read the app's own trace. Make sure the sound actually comes out of the speakers.

### How long should teleprompter lines be?

One sentence per line, with long sentences split into balanced chunks of at most nine words. Short lines keep your eyes near the lens.

## Next steps

The recorder is part of a larger app, described in [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). Its Speech and capture callbacks are where Swift 6 crashes hide, so read [the Swift 6 crash fixes](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) before you ship. The same camera has a [green-screen mode built on Vision person segmentation](/blogs/green-screen-recorder-iphone-vision-person-segmentation). If you'd rather record than build, the teleprompter is in the camera of [Subclip](subclip:inline-teleprompter)'s iPhone app.

To see whether a guide like this ranks and gets cited in AI answers, [Rankizz](rankizz:inline-guide-tracking) tracks keywords and AI-search citations.
