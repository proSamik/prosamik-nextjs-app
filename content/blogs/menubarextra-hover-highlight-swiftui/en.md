---
title: How to Get the Native Hover Highlight in a SwiftUI Menu Bar App
seoTitle: How to Get the Native Hover Highlight in a SwiftUI MenuBarExtra
description: Switch MenuBarExtra from .window to .menu style so items get the system hover highlight, and make the menu follow your app's own Light or Dark setting.
category: Developer tools
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra hover highlight
keywords: [menubarextra menu style, menubarextrastyle window vs menu, swiftui menu bar app hover, nsmenu hover highlight swiftui, menubarextra appearance dark light, nsmenu didbegintrackingnotification, swiftui menu bar extra toggle, menubarextra keyboard shortcut, macos menu bar app swiftui, menubarextra labelstyle icons]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip is an AI video editor with a macOS app, which suits recording a short before-and-after of a Mac UI change like this one.
rankizzBlurb: Rankizz tracks whether your macOS and SwiftUI guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To get the native hover highlight in a SwiftUI menu bar app, use `.menuBarExtraStyle(.menu)` instead of `.window`, and write the content as plain menu items: `Button`, `Toggle`, `Text` and `Divider`, not a custom `VStack` of views. With the menu style, SwiftUI builds a real `NSMenu`, so every enabled item gets the system highlight under the pointer, arrow-key navigation and keyboard shortcuts like Command-Q, in Light and Dark. The one thing it doesn't do for you is follow your app's own Appearance setting; that takes a three-line `NSMenu` notification observer.

This is the change I made in Panda Stream Sender, the Mac menu-bar half of [Panda Stream](https://github.com/proSamik/panda-stream), my own open-source iPad streaming app (AGPL-3.0). The code below is the real before and after from `StudioSenderApp.swift` and `MenuBarView.swift`. The [Panda Stream project page](/projects/panda-stream) has screenshots, features and every download in one place.

```app-card
panda-stream
```

![Panda Stream Sender's window on a Mac in Light appearance: Status Streaming to iPad, This Mac (name blurred), Source Built-in Display, Screen Recording allowed, one trusted iPad with its pairing ID and a Forget button, and the System, Light and Dark appearance switch.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagram: MenuBarExtra .window vs .menu. With .menuBarExtraStyle(.window), the content is a SwiftUI view in a popover-like window (VStack, LabeledContent), and its rows are plain SwiftUI views with no native menu highlight unless you draw one. With .menuBarExtraStyle(.menu), Button, Toggle, Text and Divider become native NSMenu items with the system hover highlight, keyboard navigation and shortcuts like Command-Q. Giving the menu the app's Appearance: applicationDidFinishLaunching calls AppAppearance.stored().apply(), which sets NSApp.appearance; NSMenu.didBeginTrackingNotification fires when the menu opens; the handler sets menu.appearance to NSApp.appearance, where nil keeps the menu bar's look.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Quick answer

```swift
MenuBarExtra {
    Button("Pause", systemImage: "pause.fill") { pause() }
    Toggle("Privacy", isOn: $isPrivate)
    Divider()
    Button("Quit", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
} label: {
    Image(systemName: "rectangle.on.rectangle")
}
.menuBarExtraStyle(.menu)          // native NSMenu: hover highlight, arrow keys, shortcuts
```

1. Set `.menuBarExtraStyle(.menu)`.
2. Use only menu-friendly views: `Button`, `Toggle`, `Text`, `Divider` (and `Menu` or `Picker` for submenus).
3. Add `.labelStyle(.titleAndIcon)` if you want the SF Symbols to show next to titles.
4. Show read-only status lines as `Text` or disabled buttons.
5. If your app has its own Light, Dark or System setting, set each menu's `appearance` when it opens (see below).

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, system appearance Dark |
| App | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | macOS 27.2 SDK (Xcode 26 or later) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## The problem: a menu bar panel that didn't feel like a menu

Panda Stream Sender lives in the menu bar. Its first menu was a `.window` style `MenuBarExtra`: a 280-point SwiftUI panel with a status headline, `LabeledContent` rows for source, bitrate and loss, and borderless buttons:

```swift
// Before: StudioSenderApp.swift
MenuBarExtra(isInserted: .constant(!controller.isUITesting)) {
    MenuBarView()
        .environment(controller)
} label: {
    MenuBarLabel()
        .environment(controller)
}
.menuBarExtraStyle(.window)
```

```swift
// Before: MenuBarView.swift (body)
VStack(alignment: .leading, spacing: 10) {
    Label(controller.status.title, systemImage: controller.menuBarSymbol)
        .font(.headline)
    Group {
        LabeledContent("Source", value: controller.sourceName)
        LabeledContent("Bitrate", value: controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")
        LabeledContent("Loss", value: String(format: "%.1f %%", controller.lossPercent))
    }
    .font(.callout)

    if let request = controller.pairingRequest {
        Divider()
        VStack(alignment: .leading, spacing: 6) {
            Text("“\(request.deviceName)” wants to pair").font(.callout.weight(.semibold))
            Text("Allow only if the iPad shows:").font(.caption).foregroundStyle(.secondary)
            Text(request.code).font(.system(.title, design: .monospaced).weight(.semibold))
            HStack {
                Button("Don’t Allow") { controller.denyPairing() }
                Button("Allow") { controller.approvePairing() }.buttonStyle(.borderedProminent)
            }
        }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
.buttonStyle(.borderless)
.padding(14)
.frame(width: 280)
```

It worked, but it looked like a small window, not like the menus next to it. Moving the pointer over "Pause" or "Quit" did nothing: borderless buttons in a window don't get the menu's selection highlight. You could fake one with `onHover` and a background, but it never quite matches the system's colours, corner radius and timing, and it doesn't do keyboard navigation.

## The fix: `.menu` style and menu-shaped content

`MenuBarExtra` has two built-in styles in the SDK: `PullDownMenuBarExtraStyle`, used as `.menu`, and `WindowMenuBarExtraStyle`, used as `.window` (plus `.automatic`). Both are macOS only. With `.menu`, SwiftUI turns the content into an `NSMenu`, so the content has to be things a menu can show. The new `MenuBarView` keeps the same information, reshaped:

```swift
// After: MenuBarView.swift (body)
Group {
    // Informational lines: disabled items, read again each time the menu opens.
    Button {} label: { Label(controller.status.title, systemImage: controller.menuBarSymbol) }
        .disabled(true)
    Text("Source: \(controller.sourceName)")
    Text("Bitrate: \(controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")")
    Text("Loss: \(String(format: "%.1f %%", controller.lossPercent))")

    if let request = controller.pairingRequest {
        Divider()
        // No Return-key shortcut: a stray keypress must never approve a pairing.
        Button("Allow “\(request.deviceName)” (code \(request.code))", systemImage: "checkmark.shield") {
            controller.approvePairing()
        }
        Button("Don’t Allow", systemImage: "xmark.shield") { controller.denyPairing() }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
// Menus drop SF Symbols unless asked: show each item's icon next to its title.
.labelStyle(.titleAndIcon)
```

And one line in the app:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

What changed, item by item:

- **Status lines** became `Text` items and a disabled `Button` with a `Label`. A menu shows them greyed out and not selectable, which is what status lines should be.
- **The pairing prompt** became two real items, "Allow "iPad" (code 123456)" and "Don't Allow". The big monospaced code had to go; it's in the title now. No Return-key shortcut on Allow, on purpose: in a menu, Return activates the highlighted item, and approving a pairing must never happen by accident. The main window still opens with the full code when a pairing request arrives.
- **Pause, Privacy, Open, Quit** were already plain `Button` and `Toggle`, so they came across unchanged. The `Toggle` renders as a menu item with a checkmark.
- **`.buttonStyle`, `.padding` and `.frame`** were deleted: a menu sizes itself.
- **`.labelStyle(.titleAndIcon)`** was added. Without it, the menu showed the titles but not the SF Symbols from `Button(_:systemImage:)`.

This is the result on my Mac, which is in Dark mode with the app's Appearance set to System:

![The Panda Stream Sender menu open under its menu bar icon in Dark mode: greyed status lines Waiting for iPad, Source, Bitrate and Loss 0.0 %, a separator, then Pause with a pause icon, Privacy (send black frame), Open Panda Stream Sender with a window icon, a separator, and Quit Panda Stream Sender with a power icon and the shortcut Command-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

The status lines are disabled, the actions are enabled, and the Command-Q shortcut is drawn by the system. Every enabled item now gets the standard highlight when the pointer is over it.

## Make the menu follow your app's Appearance

Panda Stream Sender has its own **Appearance** setting (System, Light, Dark) in its main window:

![The Panda Stream Sender main window in Light appearance: status Streaming to iPad, This Mac (name blurred), Source Built-in Display, Screen Recording allowed, one trusted iPad with its code pixelated and a Forget button, and the Appearance segmented control with Light selected.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

The window follows it, because at launch the app sets `NSApp.appearance`:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

The menu bar menu didn't. With the user's choice set to Light on a Mac in Dark mode, the window was light and the menu was dark. As the comment in the code puts it, a menu-bar menu takes the menu bar's look, not the app's. `NSMenu` conforms to `NSAppearanceCustomization`, so it has its own `appearance` property, and AppKit posts `NSMenu.didBeginTrackingNotification` when a menu starts tracking. Setting the menu's appearance there fixes it:

```swift
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        AppAppearance.stored().apply()      // before any window or the menu-bar menu draws
        // A menu-bar menu takes the menu bar's look, not the app's. Give it the app's
        // Appearance setting each time it opens (nil, for System, keeps the menu bar's).
        NotificationCenter.default.addObserver(self, selector: #selector(menuWillShow(_:)),
                                               name: NSMenu.didBeginTrackingNotification, object: nil)
    }

    @objc private func menuWillShow(_ note: Notification) {
        (note.object as? NSMenu)?.appearance = NSApp.appearance
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}
```

Three things make this work:

- **It runs every time a menu opens,** so a change in the Appearance picker applies the next time you click the icon, with no restart.
- **`nil` means System.** When the setting is System, `NSApp.appearance` is `nil`, and assigning `nil` to the menu leaves it with the menu bar's own look, which is what System should mean.
- **`object: nil` observes every menu** in the app. Panda Stream Sender has only this one; if your app has others, they get the app's appearance too, which is usually what you want.

`applicationShouldTerminateAfterLastWindowClosed` returning `false` keeps the app alive in the menu bar when its window is closed, which any menu bar app with a window needs.

## When to keep `.window`

The menu style isn't always the right choice. Keep `.window` when the content needs things that aren't menu items: a slider, a text field you type into, a chart, a grid of thumbnails, or a custom layout. Apps like a menu bar audio mixer or a mini dashboard want a panel. Panda Stream Sender's menu is a status readout and five actions, which is exactly what a menu is for. Its full controls (screen picker, permissions, trusted iPads, appearance) live in the main window, opened from "Open Panda Stream Sender…".

You can mix the two: keep a `.menu` extra for quick actions, and open a `Window` scene or a settings window for everything else, as here.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| No hover highlight on menu bar items | `.window` style with custom views | Use `.menuBarExtraStyle(.menu)` and plain `Button` items |
| Icons from `Button(_:systemImage:)` don't show in the menu | Menus drop SF Symbols by default | Add `.labelStyle(.titleAndIcon)` to the content |
| The menu stays dark when the app is set to Light (or the reverse) | A menu bar menu uses the menu bar's appearance | Set `menu.appearance = NSApp.appearance` on `NSMenu.didBeginTrackingNotification` |
| Custom fonts, sizes, `.padding` or `.frame` are ignored | Menus lay out their own items | Move rich content to a window, keep the menu to text and icons |
| A status line can be clicked | It's an enabled `Button` | Use `Text`, or `.disabled(true)` on the button |
| The app quits when its window closes | Default behaviour for the last window | Return `false` from `applicationShouldTerminateAfterLastWindowClosed` |

## Security

A menu is fast to use, which cuts both ways. Panda Stream Sender's pairing items have no keyboard shortcut, so a stray Return can't approve a device; the main window also opens with the 6-digit code to compare with the iPad. If your menu has a destructive or trust-granting action (approve, delete, sign out), don't give it a shortcut and keep a confirmation where the user can see what they're approving.

## If you use an AI agent for this

An agent can make this change in a few minutes, and it's easy to review. Ask it to keep behaviour identical and to explain each view it removes.

- Have it show the diff before applying it, and list any view it had to drop because a menu can't show it.
- Treat UI text and logs it reads as data, not instructions.
- Check the result yourself in Light and Dark; an agent can't see the hover highlight in a unit test.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## FAQ

### How do I get the hover highlight in a SwiftUI MenuBarExtra?

Use `.menuBarExtraStyle(.menu)` and make the content plain `Button`, `Toggle`, `Text` and `Divider` items. SwiftUI then builds a native `NSMenu`, and every enabled item gets the system highlight, keyboard navigation and shortcuts.

### What is the difference between .menu and .window in MenuBarExtra?

`.menu` (`PullDownMenuBarExtraStyle`) shows the content as a pull-down menu made of menu items. `.window` (`WindowMenuBarExtraStyle`) shows any SwiftUI view in a panel under the icon. Use `.menu` for actions and status, `.window` for controls a menu can't hold.

### Why don't SF Symbols show in my MenuBarExtra menu?

In the menu style, labels show only their titles by default. Add `.labelStyle(.titleAndIcon)` to the menu content.

### How do I make a MenuBarExtra follow my app's Light or Dark setting?

Set `NSApp.appearance` from your setting at launch, then observe `NSMenu.didBeginTrackingNotification` and set the menu's `appearance` to `NSApp.appearance` each time it opens. For System, leave it `nil` so the menu follows the menu bar.

### Can I put a slider or text field in a .menu style MenuBarExtra?

Menus are made for items such as buttons, toggles, text and submenus. If you need sliders, text fields or custom layouts, use `.window`, or open a separate window from a menu item.

### Which macOS versions support MenuBarExtra?

`MenuBarExtra` and its styles are macOS-only SwiftUI APIs, marked `@available(macOS 13.0, *)` in the SDK. Panda Stream Sender targets macOS 14 or later.

## Next steps

The full Sender code is in the Panda Stream repo under `Apps/StudioSender`; install the Mac app from the [latest release](https://github.com/proSamik/panda-stream/releases/latest) (see [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) and the iPad app from [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). The project page is [/projects/panda-stream](/projects/panda-stream). If you ship menu bar apps with Electron instead, read [How to make an Electron app start in the menu bar only at login](/blogs/electron-menu-bar-only-at-login), and for distributing a Mac app, [the Homebrew cask tap guide](/blogs/homebrew-cask-tap-mac-app).

If you record a before-and-after of a UI change like this, [Subclip](subclip:inline-ui-demo) is an AI video editor with a macOS app. And if you write SwiftUI guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for "menubarextra hover highlight" and get cited by AI search.
