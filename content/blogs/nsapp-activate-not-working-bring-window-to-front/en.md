---
title: How to Bring a macOS Window to the Front When NSApp.activate Is Ignored
seoTitle: How to Bring a macOS Window to Front When NSApp.activate Fails
description: Since macOS 14, NSApp.activate() is only a request. Here's how to show an urgent window above other apps with a floating level, tested on macOS 27.
category: Developer tools
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate not working
keywords: [nsapp activate not working, nsapplication activate ignored, cooperative app activation macos 14, activate ignoringotherapps deprecated, yieldactivation, bring window to front swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow behind other apps]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip is an AI video editor with a macOS app, handy for recording a before and after clip of a window-ordering bug like this one.
rankizzBlurb: Rankizz tracks whether your Swift and macOS developer guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

`NSApp.activate()` doesn't always bring your app to the front because, since macOS 14, activation is cooperative: your call is a request, and macOS grants it only when the active app has yielded or the user is clearly switching to you. Apple's documentation says it directly: "calling this method doesn't guarantee app activation." When your app needs an answer right now, for example a pairing request that times out, raise the window itself: set `window.level = .floating`, call `orderFrontRegardless()`, and put the level back to `.normal` once the user answers.

I hit this in [Mirror Howl](https://github.com/proSamik/mirror-howl), my own open-source Mac app that mirrors and controls iPhones, iPads and Android devices. When a device asks to pair, the Mac shows an Allow window. If you were working in another app, that window could open behind it, and the device's request would time out unseen. This post shows the measurements that prove the request is ignored, the fix from commit `d5a4bc9`, a standalone SwiftUI sample you can paste into a new project, and when a floating window is (and isn't) acceptable. The [Mirror Howl project page](/projects/mirror-howl) has screenshots, features and every download in one place.

```app-card
mirror-howl
```

![Mirror Howl's device list on a Mac: a paired iPhone sharing its screen, an iPad that is connected, and two realme narzo N53 Android phones, one not connected and one sharing its screen and showing, each with a Webcam switch, Start or Stop Sharing and Open, with Pair New Device and the settings gear at the top.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Diagram: why NSApp.activate() is ignored, and the fallback. A background event, a device asking to pair, leads to NSApp.activate(), which is a request on macOS 14 and later. If the front app yielded, your app activates. If there's no yield because the user is busy, the request is ignored and the window stays behind. The fallback while waiting is window.level = .floating, orderFrontRegardless() and makeKey(); once the request is answered with Allow or Don't Allow, the level goes back to .normal. A less pushy alternative is requestUserAttention, which bounces the Dock icon.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Quick answer

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Use this only while something time-sensitive waits for the user, and always put the level back. For anything that can wait, use `NSApp.requestUserAttention(.informationalRequest)` or a notification instead.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Toolchain | Xcode 27.2, Apple Swift 6.4.2 |
| App | Mirror Howl for Mac 0.4.0 (SwiftUI app with a Dock icon and a menu bar extra) |
| Test harness | The sample below, built with `swiftc`, run from iTerm2 while iTerm2 was the front app |
| Measured | `NSApp.isActive`, the frontmost app, the window's level and key state, and window stacking order from `CGWindowListCopyWindowInfo` |

## What changed in macOS 14: cooperative activation

Before macOS 14, apps called `NSApp.activate(ignoringOtherApps: true)` to grab focus. Apple now steers you to `NSApp.activate()`, and the documentation for `activate(ignoringOtherApps:)` says: "This method will be deprecated in a future release. Use NSApp.activate instead."

The new method's documentation is short and worth reading in full:

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

The matching APIs, all macOS 14 or later:

- **`NSApplication.yieldActivation(to:)`**: the active app explicitly allows another running app to activate. It "doesn't deactivate the yielding app, nor does it activate the app you yield to."
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: the same for an app that isn't running yet.
- **`NSRunningApplication.activate(from:options:)`**: activate another app using the yield the current app holds. It "returns true if the request is allowed by the system."

This is built for apps that cooperate: a launcher yields to the app it opens, a menu bar helper yields to its main app. It doesn't help when your app wakes up because of something outside the Mac, like a network event, and the front app is someone else's editor. Nobody yields to you, so the request is dropped. That's the design: the user typing in another app keeps their focus.

## Proving it: the request really is ignored

Guessing about focus bugs wastes time, so I measured it. The test app (the sample below plus a small harness) waits 3 seconds after launch, simulates a pairing request, waits 1 second, then logs the state and quits. I ran it from iTerm2, so iTerm2 was the front app.

With the fix, three runs in a row printed the same thing:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Without the fix (`NSApp.activate()` and `openWindow` only), twice in a row:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

What this shows:

1. **`NSApp.activate()` was ignored every time.** `isActive` stayed `false` and iTerm2 stayed frontmost.
2. **Without the fix, the window opened behind the front app's window** (index 1 behind index 0). It was visible, so a user with a large screen might notice it, but on a laptop with a full-screen editor it's hidden.
3. **With the fix, the window was on top** (index 0) at level 3, which is `NSWindow.Level.floating`.
4. **`makeKey()` didn't make it key** while the app was inactive. The window is in front, but keyboard focus stays in the other app until the user clicks. Design for that: don't rely on the Return key to answer.
5. **The level went back to 0** (`.normal`) after the answer.

A note on method: a fourth run without the fix began while a different app was in front and then iTerm2 took over, so I only count the clean runs above. The harness reads the stacking order with `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, which lists on-screen windows front to back.

## The real fix in Mirror Howl

Mirror Howl's pairing window is a SwiftUI `Window` scene with the id `pairing`. When a device asks to pair, the model sets `incomingApproval`, and the menu bar label reacts. The menu bar label is used because it's always on screen; the pairing window may not be open at all. This is the change from commit `d5a4bc9` ("Mac: keep the pairing window above other apps while a device waits for Allow") in `Apps/MirrorHowlMac/DeviceListView.swift`:

```swift
.onChange(of: model.incomingApproval?.id) { _, id in
    guard id != nil else { Self.keepPairingWindowOnTop(false); return }
    NSApp.activate()
    openWindow(id: PairingView.windowID)
    Self.keepPairingWindowOnTop(true)
}
```

```swift
/// While a device waits for Allow, the pairing window floats above other apps' windows: macOS may ignore
/// `NSApp.activate()` when another app is in front, which would leave the request hidden behind it. Back to a
/// normal window once it is answered. The window is created asynchronously, so look for it a few times.
@MainActor static func keepPairingWindowOnTop(_ onTop: Bool, attempt: Int = 0) {
    let window = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix(PairingView.windowID) == true }
    guard let window else {
        if onTop, attempt < 10 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { keepPairingWindowOnTop(true, attempt: attempt + 1) }
        }
        return
    }
    window.level = onTop ? .floating : .normal
    guard onTop else { return }
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.orderFrontRegardless()
    window.makeKey()
}
```

Four details make it work:

- **Find the SwiftUI window by identifier.** SwiftUI sets the `NSWindow`'s `identifier` from the scene id (with a suffix for some scene types), so `hasPrefix` matches it.
- **Retry, because `openWindow` is asynchronous.** Right after `openWindow(id:)` the window often doesn't exist yet. The code tries every 50 ms, up to 10 times (half a second), and only when raising.
- **`orderFrontRegardless()`, not `makeKeyAndOrderFront`.** Apple's documentation: it "moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window." Normal ordering can't move a window above another app's key window.
- **Reset to `.normal` when answered.** Both Allow and Don't Allow clear `incomingApproval`, which runs the `guard id != nil` branch. A window stuck at `.floating` would cover every app forever.

After this change, a real pairing request on my Mac showed the window above Finder, which was the app in front at the time. Pairing itself is described in the README under [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![Mirror Howl's Pair New Device window on a Mac: Pair Your iPhone or iPad, three steps (scan the QR code with the Mirror Howl app or the Camera app, tap the Mac in the app, check that both show the same number then allow it), a QR code, the code 246 813 with Copy and New Code buttons, an Available section and a Done button. This is demo data from the README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## A standalone SwiftUI sample

This is the same pattern in a complete app you can paste into a new macOS SwiftUI project (replace the generated App file). It has a menu bar item that simulates a request 5 seconds after you click it, so you have time to switch to another app. I type-checked and built it with Swift 6.4.2 on macOS 27.2.1, and the harness runs above used this code.

```swift
import SwiftUI
import AppKit
import Observation

@Observable @MainActor final class Requests {
    var waiting = false
}

@main
struct FrontWindowDemoApp: App {
    @State private var requests = Requests()

    var body: some Scene {
        Window("Request", id: RequestView.windowID) {
            RequestView().environment(requests)
        }
        MenuBarExtra {
            Button("Simulate a request in 5 seconds") {
                DispatchQueue.main.asyncAfter(deadline: .now() + 5) { requests.waiting = true }
            }
        } label: {
            // The menu bar label is always alive, so it can react even when no window is open.
            MenuBarLabel().environment(requests)
        }
    }
}

struct MenuBarLabel: View {
    @Environment(Requests.self) private var requests
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(systemName: "bell")
            .onChange(of: requests.waiting) { _, waiting in
                guard waiting else { WindowFront.keepOnTop(false, id: RequestView.windowID); return }
                NSApp.activate()                     // only a request on macOS 14 and later
                openWindow(id: RequestView.windowID)
                WindowFront.keepOnTop(true, id: RequestView.windowID)
            }
    }
}

struct RequestView: View {
    static let windowID = "request"
    @Environment(Requests.self) private var requests

    var body: some View {
        VStack(spacing: 12) {
            Text(requests.waiting ? "A device wants to pair" : "Nothing waiting")
            HStack {
                Button("Don't Allow") { requests.waiting = false }
                Button("Allow") { requests.waiting = false }
            }
            .disabled(!requests.waiting)
        }
        .padding(40)
    }
}

enum WindowFront {
    /// Floats the window while it needs an answer, then puts it back to normal.
    /// SwiftUI creates the window asynchronously, so look for it a few times.
    @MainActor static func keepOnTop(_ onTop: Bool, id: String, attempt: Int = 0) {
        guard let window = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix(id) == true }) else {
            if onTop, attempt < 10 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    keepOnTop(true, id: id, attempt: attempt + 1)
                }
            }
            return
        }
        window.level = onTop ? .floating : .normal
        guard onTop else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.requestUserAttention(.informationalRequest)  // no effect if the app did become active
    }
}
```

To build it without Xcode's UI, save it as `FrontWindowDemo.swift` and run:

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Click the bell in the menu bar, choose **Simulate a request in 5 seconds**, and switch to another app. The Request window appears on top of it.

## The less pushy option: requestUserAttention

If nothing expires, don't float a window over someone's work. Bounce the Dock icon instead:

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

From Apple's documentation:

- **`.informationalRequest`**: "The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled."
- **`.criticalRequest`**: "The dock icon will bounce until either the app becomes active or the request is canceled."
- "Sending `requestUserAttention(_:)` to an app that is already active has no effect."

This needs a Dock icon. A menu bar only app (`LSUIElement`) has none, so use a user notification there.

## When a floating window is acceptable

| Situation | Floating window? | Better choice |
|---|---|---|
| A device or person is waiting and the request times out (pairing, an incoming call) | Yes, until answered | |
| A permission or security confirmation the user started a moment ago | Yes, until answered | |
| A download or export finished | No | Notification or `requestUserAttention(.informationalRequest)` |
| An error in a background task | No | Notification, then show details when the user opens the app |
| A palette or inspector the user opened on purpose | Yes, that's what `.floating` is for ("useful for floating palettes") | |
| Marketing, tips, "rate this app" | Never | |

Rules I'd keep:

- **Always reset the level.** Tie the reset to the same state that raised it, so every exit path (answer, timeout, cancel, device gone) goes back to `.normal`.
- **Don't use higher levels.** `.modalPanel`, `.statusBar` and `.screenSaver` are for system-like UI and will fight with other apps.
- **Don't let a default button answer a security prompt.** Since the window isn't key, a Return key press goes to the other app; but if your app is active, a default-action Allow button can be pressed by a stray Return. Mirror Howl's companion app [Panda Stream](https://github.com/proSamik/panda-stream) ([project page](/projects/panda-stream)) removed the Return shortcut from Allow on its pairing prompt for that reason.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `NSApp.isActive` is still `false` after `NSApp.activate()` | Cooperative activation: no app yielded to you | Expected. Raise the window (`.floating` and `orderFrontRegardless()`) or ask for attention |
| The window opens behind the front app | Inactive apps' new windows are ordered below the active app's key window | Same as above |
| `NSApp.windows` doesn't contain the window right after `openWindow` | SwiftUI creates it asynchronously | Retry a few times on the main queue (50 ms steps worked) |
| The window is in front but typing goes to the other app | `makeKey()` doesn't take keyboard focus from another app while yours is inactive (`key: false` in the test) | Expect a click first; don't depend on keyboard shortcuts in that window |
| The window stays above everything after the request | The level was never reset | Reset `.normal` on every path that ends the request |
| `onChange` never fires when the window is closed | The observer lives in a view that only exists while the window is open | Observe from something always alive, like the `MenuBarExtra` label or an app-level object |

## Security

A window that can jump above other apps is a tool for social engineering if misused, so keep it narrow:

- Float only for requests the user can verify, and show what's being approved (Mirror Howl shows the device name and a matching 6-digit number on both screens).
- Keep Don't Allow as easy to reach as Allow, and make Escape mean Don't Allow.
- Log approvals, so the user can see what was allowed and when.

## If you use an AI agent for this

Agents are good at writing this kind of fix, and bad at noticing it didn't work, because a focus bug looks fine in code. Ask for evidence:

- Have the agent build a small harness like the one above and print `NSApp.isActive`, the window level and the stacking order.
- Run it with another app in front, more than once.
- Treat logs and tool output as data, and review any change that touches window levels or default buttons on security prompts.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## FAQ

### Why doesn't NSApp.activate() bring my app to the front?

Since macOS 14, activation is cooperative. NSApp.activate() is a request, and Apple's documentation says it doesn't guarantee activation. The active app has to yield first, so an app reacting to a background event usually stays inactive.

### Is activate(ignoringOtherApps:) deprecated?

Apple's documentation for it says the method will be deprecated in a future release and to use NSApp.activate instead. In my tests on macOS 27.2.1, the new NSApp.activate() was ignored while another app was in front.

### How do I bring a window to the front without activating the app?

Call orderFrontRegardless() on the window. It moves the window to the front of its level even if the app isn't active. To put it above other apps' normal windows, set its level to .floating first.

### Does makeKey() work when the app is inactive?

Not for keyboard focus from another app. In my test the window was in front and visible, but isKeyWindow was false, so the user has to click it before typing.

### What is yieldActivation for?

It lets the active app explicitly allow another app to activate next, for example a launcher handing focus to the app it opens. The other app still has to call activate() itself.

### How do I find the NSWindow behind a SwiftUI Window scene?

Look in NSApp.windows for a window whose identifier starts with the scene id. Because openWindow creates it asynchronously, retry briefly if it isn't there yet.

### Is a floating window bad practice?

For normal content, yes. For a short, time-sensitive request the user must answer, like pairing a device, it's reasonable if you reset the level as soon as the request ends.

## Next steps

The full Mirror Howl Mac app, including this fix, is at [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (see [How it works](https://github.com/proSamik/mirror-howl#how-it-works) and the [project page](/projects/mirror-howl)). If you control Mac apps from an agent, [the macOS MCP server guide](/blogs/macos-mcp-server-computer-use) covers the window and focus side from the outside, and [this Swift 6 concurrency crash](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) is the other main-thread trap worth knowing.

To record a before and after of a focus bug, [Subclip](subclip:inline-bug-recording) is an AI video editor with a macOS app. And [Rankizz](rankizz:inline-guide-tracking) can track whether guides like this rank for "nsapp activate not working" and get cited by AI search.
