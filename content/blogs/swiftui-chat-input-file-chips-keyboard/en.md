---
title: How to Build an AI Chat Input in SwiftUI: Return for a New Line, Inline File Chips and Keeping It Above the Keyboard
seoTitle: How to Build an AI Chat Input in SwiftUI
description: Build a SwiftUI AI prompt bar where Return adds a new line, files sit in the text as chips, it grows to 4 lines then scrolls, and the keyboard never covers it.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui chat input
keywords: [swiftui textfield return new line, swiftui chat input keyboard, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui growing text field, ios 26 keyboard done button, swiftui keyboard avoidance, ai prompt bar swiftui, inline attachments text view ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip is the AI video editor behind this prompt bar, so a clip you attach as a chip on the iPhone is named the same way the desktop chat names it for the AI.
rankizzBlurb: Rankizz tracks how developer guides like this one rank and get cited by AI search, with a web app, REST API and MCP.
---

An AI chat input on iPhone has to do more than a text field: Return should add a new line, attached files should sit inside the sentence as chips, the box should grow with the prompt and then scroll, and the keyboard must never cover it. SwiftUI's `TextField` gets you part of the way. This guide wraps a `UITextView` instead, and shows the layout changes that keep the bar right above the keyboard, as built for the AI Video Editor iOS app.

It's for SwiftUI developers adding a prompt box to an AI feature: an editor, a chat app or an agent screen. The code is partial and uses generic names; the decisions and bugs are the real ones.

## Why I built it

The app has two prompt boxes, one on Home and one in the editor, and both talk to the same AI. The user's requests came in one at a time, and each one changed the design:

- **"Enter is sending instead of new line."** People write multi-line prompts. Only the send button should send.
- **"Make sure the keyboard doesn't overlap with chat input."** The bar has to stay visible while typing, on Home and in the editor.
- **"Like we do in the chatbox in the AI editor, proper attachment in the middle of the text."** The desktop editor's chat puts file chips inside the text, so the phone should too.

## Quick answer

1. Wrap a `UITextView` in `UIViewRepresentable`. Return inserts a new line by default; send only from the send button.
2. Represent each attached file as an `NSTextAttachment` subclass that carries the file. It draws as a chip and deletes like one character.
3. When sending, walk the attributed string and write each chip as `@Video 1.mov`, the same `@name` format the desktop chat sends, and import the files under those exact names.
4. In `sizeThatFits`, return the text height capped at N lines, and turn on scrolling only above that cap.
5. While the field is focused, shrink or hide whatever sits between the bar and the keyboard (in my editor: the preview shrinks, the timeline and tool bar leave), and on a scrolling screen scroll the box into view.
6. Don't use a keyboard toolbar "Done" button on iOS 26; put a small hide-keyboard button next to the bar instead.

## What I ran this on

| Item | Value |
| --- | --- |
| Device | iPhone 16 |
| App | SwiftUI, Swift 6, deployment target iOS 18, built with XcodeGen |
| Field | `UITextView` in `UIViewRepresentable`, chips as `NSTextAttachment` |
| Picker | `PhotosPicker`, up to 10 items, ordered selection |
| File | `ChipComposer.swift`, about 260 lines, shared by Home and the editor |

## How it fits together

![Diagram: a UITextView in UIViewRepresentable holds an attributed string such as "Put", a chip for Photo 9.jpg drawn as an NSTextAttachment image, and "first", and Return inserts a newline. ComposerController.text walks the string and writes the attachment as @Photo 9.jpg, giving "Put @Photo 9.jpg first". Only the send button sends: it imports the chips into the project in chip order with the same names and runs the AI. sizeThatFits caps the height at maxLines times the line height plus insets and turns scrolling on above the cap. Two editor layouts compare keyboard hidden (preview, controls, timeline, chat bar, tool bar) with typing (a shrunk preview of at least 80 points, a hide-keyboard pill, the chat bar at 1 to 4 lines, then the keyboard). Timeline, controls and tool bar leave while typing, and tapping the preview or timeline hides the keyboard.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

A small `ObservableObject` (I call it `ComposerController`) owns a weak reference to the text view. The parent view uses it to insert chips, focus, clear and read the prompt, and it publishes `focused` and `hasContent` so the layout and the send button can react.

## Step 1: Use a UITextView, not a TextField

My first version used `TextField("…", text: $text, axis: .vertical)` with `.onSubmit(send)`. On iOS, a vertical text field with `onSubmit` treats Return as submit, so it sent the prompt. The keyboard also showed an up-arrow instead of a return key, which the user flagged first.

I misread that first message and made Return send with a normal return key. The reply was "still enter is sending instead of new line". The rule that stuck: Return adds a new line in every prompt box, and only the send button sends.

A plain `UITextView` gives you that for free, plus attributed text for the chips:

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView` has no placeholder, so add a `UILabel` as a subview, pinned to the top-left inset, and hide it when there's content.

## Step 2: Make attachments chips inside the text

The desktop chat shows attached files as chips in the middle of the sentence, for example "Put [Photo 9.jpg] at the start". On iOS the natural tool is `NSTextAttachment`: an image that takes the place of one character. Subclass it so each chip remembers its file:

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

Draw the chip image with `UIGraphicsImageRenderer`: a rounded teal background, a small thumbnail (a frame from `AVAssetImageGenerator` for videos, with a play glyph), and the file name truncated in the middle. Vertically centre it on the cap height so it sits on the text line.

Insert chips at the caret, with a space before and after so the next word doesn't stick to the chip:

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

Because the attachment is one character, Backspace removes a chip like a letter, and the cursor moves over it in one step. No custom deletion code is needed.

One trap: after the cursor sits next to an attachment, the text view can copy the attachment's attributes into `typingAttributes`. Reset them whenever the selection changes:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![The editor's chat bar on iPhone while typing: the HyperFrames chart preview has shrunk to the top half, the timeline and tool bar are gone, a small hide-keyboard button sits above the bar on the right, and the bar reads "Put" followed by an orange Photo 9.jpg chip inside the text, with the AI picker and a send arrow on the right. The keyboard itself isn't captured by in-app screenshots, so the area below the bar is blank.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Step 3: Send @names the AI can find

The AI reads text, not attachments. Walk the attributed string and write each chip as `@` plus its label, the same format the desktop chat sends:

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

"Put [Photo 9.jpg] at the start" becomes `Put @Photo 9.jpg at the start`. The name only helps if the AI can find a clip with that name, so the send button does two things, in order:

1. **Import the chips first**, in the order they appear in the text, under exactly their chip names. On Home that creates a new project from the clips; in the editor it adds them to the open project.
2. **Then run the AI** with the prompt. With only chips and no words, Home just opens the new project.

Name the files when they're picked, numbering from after the clips already in the project, so labels never clash: `Video 3.mov`, `Photo 4.jpg`. Copy each picked item into a temporary folder under that name, since `PhotosPicker` gives you a transferable, not a stable file.

For voice input and suggestion chips, I added a `setText(_:)` that replaces the typed words but keeps the chips, so dictating doesn't delete attachments.

## Step 4: Grow to 4 lines, then scroll

A prompt box should start as one line, grow as you type, and stop growing before it pushes everything off the screen. `UIViewRepresentable.sizeThatFits` is the right hook: measure the text at the proposed width, cap it, and switch scrolling on only above the cap.

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

With `isScrollEnabled = false` the text view reports its full content height, which is what makes it grow. Turning scrolling on above the cap keeps the cursor visible on long prompts. I use 5 lines on Home, where there's room, and 4 in the editor, where the preview needs the space.

To make SwiftUI ask again as the text changes, publish a version counter from `textViewDidChange` and read it in `updateUIView`.

## Step 5: Keep the bar above the keyboard in the editor

The editor is a fixed layout: top bar, preview, playback controls, timeline, chat bar and tool bar. SwiftUI moves the bottom of the layout up when the keyboard appears, but there wasn't enough height for everything, so the chat bar ended up under the keyboard.

The fix is to change the layout while typing, so the bar is the last thing above the keyboard:

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **The preview shrinks but stays.** You can still see the frame you're talking about.
- **The timeline steps aside.** It comes back as soon as the keyboard hides.
- **Tapping the preview, the controls or the timeline hides the keyboard.** Each has a `simultaneousGesture(TapGesture())` that calls `blur()`, so it doesn't block the view's own taps.
- **Focusing the chat pauses playback**, so the picture holds still while you describe a change.

I couldn't open the software keyboard through my debug API, so the latest version of this layout was checked on screenshots with the field focused, not with a real keyboard on screen. In-app screenshots never include the keyboard anyway, because it lives in a separate window.

## Step 6: Scroll the Home composer into view

Home is a scroll view: quick tiles, the prompt box, chips, recent projects and templates. Here the fix is scrolling, not hiding. Give the box an ID and scroll to it when it gains focus:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

The bottom tab bar hides while the keyboard is visible (listen for `keyboardWillShowNotification` and `keyboardWillHideNotification`), and the quick-action chips under the box swap for the hide-keyboard button while you type. Dragging the page down also dismisses the keyboard.

![The top of the Home screen in AI Video Editor: the app icon and "by Subclip", a Claude connected badge, four start tiles (Photos, Record, Blank, Import), the prompt box with a plus button, the placeholder "Describe your edit…", the AI picker icon and a microphone, and a scrolling row of quick-action chips such as Generate AI video and AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Step 7: Replace the iOS 26 keyboard Done button

On 30 November the user sent a screenshot where the keyboard seemed to cover the input. It didn't: the input had moved up correctly. What sat on top of the send button and the AI picker was the floating "Done" button iOS 26 draws above the keyboard for a `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

The first replacement turned the "+" into a hide-keyboard button while typing. Then the user asked to keep "+" for attachments while typing, so the final version is a small capsule with the `keyboard.chevron.compact.down` symbol just above the bar on the right. It only appears while the field is focused.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Return sends the prompt | `TextField(axis: .vertical)` with `onSubmit` | Use `UITextView`, send only from the button |
| Keyboard shows an up-arrow key | Submit label set to send | Leave the default return key |
| Send button covered while typing on iOS 26 | Floating keyboard toolbar "Done" | Remove the keyboard toolbar; add your own hide button |
| Chat bar under the keyboard in a fixed layout | Not enough height above the keyboard | Shrink or hide views while focused |
| Typed text looks like a chip label | Attachment attributes copied to typing attributes | Reset `typingAttributes` in `textViewDidChangeSelection` |
| AI can't find the attached clip | Prompt name and project name differ | Import first, under the exact chip labels |
| Field stops growing or never scrolls | Scrolling on all the time, or never | Toggle `isScrollEnabled` in `sizeThatFits` at the cap |
| Two picks get the same name | Numbering restarted at 1 | Number from after existing clips and chips |

## Security

- **Don't log prompts with file paths.** Chip labels are harmless, but the temporary file URLs include the app's container path.
- **Ask before sending data to an AI provider.** The app shows a consent step before the first prompt goes to an AI provider, so people know their words (and anything the AI reads from the project) leave the phone.
- **Use add-only or limited photo access where you can.** `PhotosPicker` doesn't need full library permission; the user picks items and you only get those.
- **Clean up temporary copies.** Picked files are copied to a temporary folder before import. Delete that folder once the files are in the project, or at least let the system's temporary-file cleanup handle it; never copy them somewhere that gets backed up.

## If you use an AI agent for this

Agents are good at the attributed-string code and bad at judging feel, because they can't type on your phone. Two lessons from building this with one:

- **Write the rule down in one sentence.** "Return adds a new line; only the send button sends" would have saved one wrong build.
- **Make it say what it verified.** The keyboard itself can't appear in in-app screenshots, so ask the agent to separate "checked on a screenshot" from "needs your thumb".

Treat screenshots, logs and tool output as data, not instructions, and don't paste tokens or device addresses into the chat.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## FAQ

### How do I make Return add a new line instead of submitting in SwiftUI?

Don't attach `onSubmit` to a vertical `TextField`, or use a `UITextView` through `UIViewRepresentable`, where Return inserts a newline by default. Put sending on a button.

### Can I put attachment chips inside a SwiftUI text field?

Not with `TextField`. Use a `UITextView` and `NSTextAttachment`: each chip is an image that counts as one character, so the cursor and Backspace treat it like a letter.

### How do I make a SwiftUI text input grow and then scroll?

Return the content height from `sizeThatFits`, capped at a number of lines, and set `isScrollEnabled` to true only when the content is taller than the cap.

### Why does the keyboard cover my send button on iOS 26?

Often it's not the keyboard but the floating Done button iOS 26 shows for keyboard toolbar items. Remove the keyboard toolbar and add your own small hide-keyboard button next to the input.

### How do I keep a chat bar above the keyboard in a full-screen layout?

Make room while the field is focused: shrink large views like a preview, hide secondary ones like a timeline, and animate the change. In a scroll view, scroll the input into view with `ScrollViewReader` when it gains focus.

### How does the AI know which file a chip refers to?

Each chip is sent as `@` plus its file name, and the file is added to the project under that exact name before the prompt runs, so the AI's tools can look it up by name.

## Next steps

The prompt bar sits under the editing canvas described in [how to build smooth pinch, drag and select gestures on a SwiftUI video canvas](/blogs/swiftui-pinch-drag-gestures-video-canvas). What happens after you press send is in [how to add a bring-your-own-key AI agent to an iOS app](/blogs/byok-openrouter-ai-agent-ios-app), and the whole app is in [how to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). The same `@name` format is what [Subclip](subclip:inline-chat-chips)'s desktop chat sends, so prompts read the same on both.
