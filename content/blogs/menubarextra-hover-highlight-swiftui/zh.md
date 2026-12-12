---
title: 如何让 SwiftUI 菜单栏 App 拥有原生的悬停高亮
seoTitle: 如何让 SwiftUI MenuBarExtra 拥有原生悬停高亮
description: 把 MenuBarExtra 从 .window 样式换成 .menu 样式，菜单项就能获得系统的悬停高亮；再让菜单跟随 App 自己的浅色或深色外观设置。
category: 开发者工具
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra 悬停高亮
keywords: [menubarextra menu 样式, menubarextrastyle window 和 menu 区别, swiftui 菜单栏 app 悬停, nsmenu 悬停高亮 swiftui, menubarextra 深色 浅色外观, nsmenu didbegintrackingnotification, swiftui menu bar extra toggle, menubarextra 键盘快捷键, macos 菜单栏 app swiftui, menubarextra labelstyle 图标]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器，很适合录一段像这样的 Mac 界面改动前后对比短片。
rankizzBlurb: Rankizz 会追踪你的 macOS 和 SwiftUI 教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想让 SwiftUI 菜单栏 App 拥有原生的悬停高亮，就用 `.menuBarExtraStyle(.menu)` 代替 `.window`，并把内容写成普通的菜单项：`Button`、`Toggle`、`Text` 和 `Divider`，而不是自定义视图组成的 `VStack`。用菜单样式时，SwiftUI 会构建一个真正的 `NSMenu`，所以每个可用的菜单项在指针下都会有系统高亮、方向键导航，以及 Command-Q 这样的键盘快捷键，浅色和深色模式下都一样。它唯一不会替你做的，是跟随 App 自己的外观设置；这需要一个三行的 `NSMenu` 通知监听。

这是我在 Panda Stream Sender 里做的改动。它是 [Panda Stream](https://github.com/proSamik/panda-stream) 在 Mac 菜单栏上的那一半，Panda Stream 是我自己写的开源 iPad 直播 App（AGPL-3.0）。下面的代码是 `StudioSenderApp.swift` 和 `MenuBarView.swift` 改动前后的真实代码。[Panda Stream 项目页](/projects/panda-stream)集中放了截图、功能介绍和所有下载。

```app-card
panda-stream
```

![浅色外观下 Mac 上的 Panda Stream Sender 窗口：状态为 Streaming to iPad，This Mac（名称已模糊），Source 为 Built-in Display，Screen Recording 已允许，一台受信任的 iPad 及其配对 ID 和 Forget 按钮，以及 System、Light、Dark 外观切换。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![示意图：MenuBarExtra 的 .window 与 .menu。用 .menuBarExtraStyle(.window) 时，内容是一个类似弹出窗口里的 SwiftUI 视图（VStack、LabeledContent），每一行都是普通的 SwiftUI 视图，除非你自己画，否则没有原生菜单高亮。用 .menuBarExtraStyle(.menu) 时，Button、Toggle、Text 和 Divider 会变成原生 NSMenu 菜单项，带系统悬停高亮、键盘导航和 Command-Q 这样的快捷键。让菜单使用 App 的外观：applicationDidFinishLaunching 调用 AppAppearance.stored().apply()，设置 NSApp.appearance；菜单打开时触发 NSMenu.didBeginTrackingNotification；处理函数把 menu.appearance 设为 NSApp.appearance，为 nil 时保持菜单栏自己的外观。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## 先说结论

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

1. 设置 `.menuBarExtraStyle(.menu)`。
2. 只用适合菜单的视图：`Button`、`Toggle`、`Text`、`Divider`（子菜单用 `Menu` 或 `Picker`）。
3. 如果想在标题旁边显示 SF Symbols，加上 `.labelStyle(.titleAndIcon)`。
4. 只读的状态行用 `Text` 或禁用的按钮来显示。
5. 如果你的 App 有自己的浅色、深色或跟随系统设置，在每次菜单打开时设置它的 `appearance`（见下文）。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2），macOS 27.2.1，系统外观为深色 |
| App | Panda Stream Sender 1.2.0（部署目标 macOS 14） |
| SDK | macOS 27.2 SDK（Xcode 26 或更高） |
| API | SwiftUI `MenuBarExtra`、`PullDownMenuBarExtraStyle`（`.menu`）、`WindowMenuBarExtraStyle`（`.window`） |

## 问题：一个不像菜单的菜单栏面板

Panda Stream Sender 常驻在菜单栏里。它最初的菜单是 `.window` 样式的 `MenuBarExtra`：一个 280 点宽的 SwiftUI 面板，有一行状态标题，几行显示来源、码率和丢包的 `LabeledContent`，以及无边框按钮：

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

它能用，但看起来像个小窗口，而不像旁边那些菜单。把指针移到 "Pause" 或 "Quit" 上没有任何反应：窗口里的无边框按钮不会有菜单那种选中高亮。你可以用 `onHover` 加背景假装一个，但它永远没法和系统的颜色、圆角和时机完全一致，也不支持键盘导航。

## 解决办法：`.menu` 样式和菜单形状的内容

SDK 里 `MenuBarExtra` 有两种内置样式：`PullDownMenuBarExtraStyle`，写作 `.menu`；以及 `WindowMenuBarExtraStyle`，写作 `.window`（外加 `.automatic`）。两者都只在 macOS 上可用。用 `.menu` 时，SwiftUI 会把内容变成一个 `NSMenu`，所以内容必须是菜单能显示的东西。新的 `MenuBarView` 保留了同样的信息，只是换了个形状：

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

App 里也只改一行：

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

逐项看改了什么：

- **状态行** 变成了 `Text` 菜单项，以及一个带 `Label` 的禁用 `Button`。菜单会把它们显示成灰色、不可选中，状态行本来就该这样。
- **配对提示** 变成了两个真正的菜单项："Allow "iPad" (code 123456)" 和 "Don't Allow"。那个大号等宽字体的代码只能去掉了，现在它在标题里。Allow 故意没有设回车快捷键：在菜单里，回车会激活当前高亮的项，而批准配对绝不能是误操作。收到配对请求时，主窗口仍然会打开并显示完整的代码。
- **Pause、Privacy、Open、Quit** 本来就是普通的 `Button` 和 `Toggle`，所以原样保留。`Toggle` 会显示成一个带对勾的菜单项。
- **`.buttonStyle`、`.padding` 和 `.frame`** 都删掉了：菜单会自己决定尺寸。
- **加上了 `.labelStyle(.titleAndIcon)`。** 没有它，菜单只显示标题，不显示 `Button(_:systemImage:)` 里的 SF Symbols。

下面是在我 Mac 上的效果，系统是深色模式，App 的外观设为 System：

![深色模式下，在菜单栏图标下方打开的 Panda Stream Sender 菜单：灰色的状态行 Waiting for iPad、Source、Bitrate 和 Loss 0.0 %，一条分隔线，然后是带暂停图标的 Pause、Privacy (send black frame)、带窗口图标的 Open Panda Stream Sender，一条分隔线，以及带电源图标和快捷键 Command-Q 的 Quit Panda Stream Sender。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

状态行是禁用的，操作项是可用的，Command-Q 快捷键由系统绘制。现在每个可用的菜单项在指针移上去时都有标准高亮。

## 让菜单跟随 App 的外观设置

Panda Stream Sender 的主窗口里有自己的 **Appearance** 设置（System、Light、Dark）：

![浅色外观下的 Panda Stream Sender 主窗口：状态为 Streaming to iPad，This Mac（名称已模糊），Source 为 Built-in Display，Screen Recording 已允许，一台受信任的 iPad（代码已打码）和 Forget 按钮，以及选中了 Light 的 Appearance 分段控件。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

窗口会跟随这个设置，因为 App 启动时会设置 `NSApp.appearance`：

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

菜单栏菜单却不会。在深色模式的 Mac 上把设置选成 Light，窗口是浅色的，菜单却是深色的。正如代码注释说的，菜单栏菜单用的是菜单栏的外观，而不是 App 的。`NSMenu` 遵循 `NSAppearanceCustomization`，所以它有自己的 `appearance` 属性；菜单开始追踪时，AppKit 会发出 `NSMenu.didBeginTrackingNotification`。在这里设置菜单的外观就解决了：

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

能生效靠的是三点：

- **每次打开菜单都会执行，** 所以在外观选择器里改了设置，下次点图标时就生效，不用重启。
- **`nil` 表示 System。** 设置为 System 时，`NSApp.appearance` 是 `nil`，把 `nil` 赋给菜单，它就保持菜单栏自己的外观，这正是 System 应有的含义。
- **`object: nil` 会监听 App 里的所有菜单。** Panda Stream Sender 只有这一个菜单；如果你的 App 还有别的菜单，它们也会用上 App 的外观，这通常也正是你想要的。

`applicationShouldTerminateAfterLastWindowClosed` 返回 `false`，可以让 App 在窗口关闭后继续留在菜单栏里，任何带窗口的菜单栏 App 都需要这一点。

## 什么时候保留 `.window`

菜单样式并不总是正确的选择。如果内容需要菜单项以外的东西，就保留 `.window`：滑块、可以输入的文本框、图表、缩略图网格，或者自定义布局。菜单栏音频混音器或迷你仪表盘这类 App 需要的是面板。Panda Stream Sender 的菜单只是一组状态读数和五个操作，这恰恰是菜单的用途。它的完整控制项（屏幕选择、权限、受信任的 iPad、外观）都在主窗口里，从 "Open Panda Stream Sender…" 打开。

两者也可以混用：用一个 `.menu` 菜单栏项放快捷操作，其他所有东西放到 `Window` 场景或设置窗口里，就像这里一样。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 菜单栏项没有悬停高亮 | 用的是 `.window` 样式和自定义视图 | 用 `.menuBarExtraStyle(.menu)` 和普通的 `Button` 菜单项 |
| `Button(_:systemImage:)` 的图标在菜单里不显示 | 菜单默认不显示 SF Symbols | 给内容加上 `.labelStyle(.titleAndIcon)` |
| App 设为 Light，菜单却一直是深色（或者反过来） | 菜单栏菜单用的是菜单栏的外观 | 在 `NSMenu.didBeginTrackingNotification` 时设置 `menu.appearance = NSApp.appearance` |
| 自定义字体、字号、`.padding` 或 `.frame` 不生效 | 菜单自己布局菜单项 | 把复杂内容挪到窗口里，菜单只放文字和图标 |
| 状态行可以点击 | 它是一个可用的 `Button` | 改用 `Text`，或者给按钮加 `.disabled(true)` |
| 关闭窗口后 App 退出了 | 关闭最后一个窗口时的默认行为 | 让 `applicationShouldTerminateAfterLastWindowClosed` 返回 `false` |

## 安全

菜单用起来很快，这一点有利也有弊。Panda Stream Sender 的配对菜单项没有键盘快捷键，所以误按回车不会批准设备；主窗口也会打开并显示 6 位代码，供你和 iPad 上的比对。如果你的菜单里有破坏性操作或授予信任的操作（批准、删除、退出登录），不要给它设快捷键，并且在用户能看清自己在批准什么的地方保留确认步骤。

## 如果让 AI 智能体来做这件事

智能体几分钟就能做完这个改动，而且很容易审查。要求它保持行为完全一致，并解释删掉的每个视图。

- 让它在应用改动之前先给出 diff，并列出因为菜单显示不了而不得不去掉的视图。
- 把它读到的界面文字和日志当作数据，而不是指令。
- 自己在浅色和深色模式下检查结果；智能体在单元测试里看不到悬停高亮。

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## 常见问题

### 怎么让 SwiftUI MenuBarExtra 有悬停高亮？

用 `.menuBarExtraStyle(.menu)`，并把内容写成普通的 `Button`、`Toggle`、`Text` 和 `Divider` 菜单项。SwiftUI 会构建一个原生 `NSMenu`，每个可用的菜单项都会有系统高亮、键盘导航和快捷键。

### MenuBarExtra 的 .menu 和 .window 有什么区别？

`.menu`（`PullDownMenuBarExtraStyle`）把内容显示成由菜单项组成的下拉菜单。`.window`（`WindowMenuBarExtraStyle`）在图标下方的面板里显示任意 SwiftUI 视图。操作和状态用 `.menu`，菜单放不下的控件用 `.window`。

### 为什么我的 MenuBarExtra 菜单不显示 SF Symbols？

在菜单样式下，标签默认只显示标题。给菜单内容加上 `.labelStyle(.titleAndIcon)`。

### 怎么让 MenuBarExtra 跟随 App 自己的浅色或深色设置？

启动时根据你的设置设置 `NSApp.appearance`，然后监听 `NSMenu.didBeginTrackingNotification`，每次菜单打开时把它的 `appearance` 设为 `NSApp.appearance`。设置为 System 时保持 `nil`，让菜单跟随菜单栏。

### 能在 .menu 样式的 MenuBarExtra 里放滑块或文本框吗？

菜单是为按钮、开关、文字和子菜单这类菜单项设计的。如果需要滑块、文本框或自定义布局，就用 `.window`，或者从某个菜单项打开一个单独的窗口。

### 哪些 macOS 版本支持 MenuBarExtra？

`MenuBarExtra` 及其样式是只在 macOS 上可用的 SwiftUI API，在 SDK 里标注为 `@available(macOS 13.0, *)`。Panda Stream Sender 的目标是 macOS 14 或更高版本。

## 下一步

Sender 的完整代码在 Panda Stream 仓库的 `Apps/StudioSender` 下；从[最新版本](https://github.com/proSamik/panda-stream/releases/latest)安装 Mac 应用（见 [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)），从 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) 安装 iPad App。项目页是 [/projects/panda-stream](/projects/panda-stream)。如果你用 Electron 做菜单栏 App，读一读[如何让 Electron App 在登录时只在菜单栏启动](/blogs/electron-menu-bar-only-at-login)；关于分发 Mac 应用，见 [Homebrew cask tap 指南](/blogs/homebrew-cask-tap-mac-app)。

如果你要录一段像这样的界面改动前后对比，[Subclip](subclip:inline-ui-demo) 是一款带 macOS 应用的 AI 视频编辑器。如果你写 SwiftUI 教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“menubarextra hover highlight”这类搜索词上的排名，以及有没有被 AI 搜索引用。
