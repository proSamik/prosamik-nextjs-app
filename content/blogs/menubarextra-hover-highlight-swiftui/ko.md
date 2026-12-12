---
title: SwiftUI 메뉴 막대 앱에 기본 호버 하이라이트 넣는 법
seoTitle: SwiftUI MenuBarExtra에 기본 호버 하이라이트 넣는 법
description: MenuBarExtra를 .window에서 .menu 스타일로 바꾸면 항목에 시스템 호버 하이라이트가 생겨요. 메뉴가 앱의 라이트/다크 설정을 따르게 하는 법도 알려 드려요.
category: 개발자 도구
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra 호버 하이라이트
keywords: [menubarextra menu style, menubarextrastyle window vs menu, swiftui 메뉴 막대 앱 호버, nsmenu 호버 하이라이트 swiftui, menubarextra 다크 라이트 모드, nsmenu didbegintrackingnotification, swiftui menu bar extra toggle, menubarextra 키보드 단축키, swiftui macos 메뉴 막대 앱, menubarextra labelstyle 아이콘]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기라서, 이런 Mac UI 변경의 전후 비교를 짧게 녹화하기에 잘 맞아요.
rankizzBlurb: Rankizz는 macOS와 SwiftUI 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

SwiftUI 메뉴 막대 앱에서 기본 호버 하이라이트를 얻으려면 `.window` 대신 `.menuBarExtraStyle(.menu)`를 쓰고, 내용을 커스텀 `VStack` 뷰가 아니라 평범한 메뉴 항목인 `Button`, `Toggle`, `Text`, `Divider`로 작성하면 돼요. 메뉴 스타일에서는 SwiftUI가 진짜 `NSMenu`를 만들기 때문에, 활성화된 항목마다 포인터 아래에서 시스템 하이라이트가 생기고, 화살표 키 탐색과 Command-Q 같은 키보드 단축키도 라이트와 다크 모드 모두에서 동작해요. 알아서 해 주지 않는 건 딱 하나, 앱 자체의 화면 모드(Appearance) 설정을 따르는 거예요. 이건 세 줄짜리 `NSMenu` 알림 옵저버로 해결해요.

제 오픈소스 iPad 스트리밍 앱(AGPL-3.0) [Panda Stream](https://github.com/proSamik/panda-stream)의 Mac 메뉴 막대 쪽인 Panda Stream Sender에서 실제로 한 변경이에요. 아래 코드는 `StudioSenderApp.swift`와 `MenuBarView.swift`의 실제 변경 전후예요. [Panda Stream 프로젝트 페이지](/projects/panda-stream)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

```app-card
panda-stream
```

![라이트 모드 Mac에 떠 있는 Panda Stream Sender 창: 상태 Streaming to iPad, This Mac(이름은 흐리게 처리), 소스 Built-in Display, 화면 기록 허용됨, 페어링 ID와 Forget 버튼이 있는 신뢰하는 iPad 한 대, 그리고 System, Light, Dark 화면 모드 전환 스위치.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![다이어그램: MenuBarExtra .window와 .menu 비교. .menuBarExtraStyle(.window)에서는 내용이 팝오버 같은 창 안의 SwiftUI 뷰(VStack, LabeledContent)이고, 각 행은 평범한 SwiftUI 뷰라서 직접 그리지 않는 한 기본 메뉴 하이라이트가 없어요. .menuBarExtraStyle(.menu)에서는 Button, Toggle, Text, Divider가 기본 NSMenu 항목이 되어 시스템 호버 하이라이트, 키보드 탐색, Command-Q 같은 단축키를 얻어요. 메뉴에 앱의 화면 모드 적용하기: applicationDidFinishLaunching이 AppAppearance.stored().apply()를 호출해 NSApp.appearance를 설정하고, 메뉴가 열릴 때 NSMenu.didBeginTrackingNotification이 발생하며, 핸들러가 menu.appearance를 NSApp.appearance로 설정해요. nil이면 메뉴 막대의 모양을 그대로 유지해요.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## 빠른 답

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

1. `.menuBarExtraStyle(.menu)`를 설정해요.
2. 메뉴에 맞는 뷰만 써요. `Button`, `Toggle`, `Text`, `Divider`(하위 메뉴는 `Menu`나 `Picker`)예요.
3. 제목 옆에 SF Symbols를 보이고 싶다면 `.labelStyle(.titleAndIcon)`을 추가해요.
4. 읽기 전용 상태 줄은 `Text`나 비활성화된 버튼으로 보여 줘요.
5. 앱에 자체 라이트, 다크, 시스템 설정이 있다면, 메뉴가 열릴 때마다 그 메뉴의 `appearance`를 설정해요(아래 참고).

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, 시스템 화면 모드 다크 |
| 앱 | Panda Stream Sender 1.2.0 (배포 타깃 macOS 14) |
| SDK | macOS 27.2 SDK (Xcode 26 이상) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## 문제: 메뉴처럼 느껴지지 않는 메뉴 막대 패널

Panda Stream Sender는 메뉴 막대에 살아요. 첫 메뉴는 `.window` 스타일 `MenuBarExtra`였어요. 상태 제목, 소스와 비트레이트와 손실률을 보여 주는 `LabeledContent` 행, 테두리 없는 버튼으로 된 280포인트 너비의 SwiftUI 패널이었죠.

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

동작은 했지만, 옆에 있는 메뉴들과 달리 작은 창처럼 보였어요. "Pause"나 "Quit" 위로 포인터를 옮겨도 아무 일도 없었어요. 창 안의 테두리 없는 버튼에는 메뉴의 선택 하이라이트가 생기지 않거든요. `onHover`와 배경으로 흉내 낼 수는 있지만, 시스템의 색, 모서리 반경, 타이밍과 완전히 같아지지는 않고 키보드 탐색도 안 돼요.

## 해결: `.menu` 스타일과 메뉴 모양의 내용

SDK에는 `MenuBarExtra`의 기본 스타일이 두 가지 있어요. `.menu`로 쓰는 `PullDownMenuBarExtraStyle`과 `.window`로 쓰는 `WindowMenuBarExtraStyle`이에요(그리고 `.automatic`). 둘 다 macOS 전용이에요. `.menu`에서는 SwiftUI가 내용을 `NSMenu`로 바꾸기 때문에, 내용은 메뉴가 보여 줄 수 있는 것이어야 해요. 새 `MenuBarView`는 같은 정보를 모양만 바꿔서 담았어요.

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

그리고 앱 쪽은 한 줄이에요.

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

항목별로 바뀐 점은 이래요.

- **상태 줄**은 `Text` 항목과, `Label`을 담은 비활성화된 `Button`이 됐어요. 메뉴는 이런 항목을 회색으로, 선택할 수 없게 보여 주는데, 상태 줄이라면 그게 맞아요.
- **페어링 확인**은 진짜 항목 두 개, "Allow "iPad" (code 123456)"과 "Don't Allow"가 됐어요. 크게 표시하던 고정폭 코드는 빠지고, 이제 제목 안에 들어가요. Allow에는 일부러 Return 키 단축키를 달지 않았어요. 메뉴에서 Return은 하이라이트된 항목을 실행하는데, 페어링 승인이 실수로 일어나면 절대 안 되니까요. 페어링 요청이 오면 메인 창이 여전히 전체 코드와 함께 열려요.
- **Pause, Privacy, Open, Quit**은 원래 평범한 `Button`과 `Toggle`이어서 그대로 옮겨 왔어요. `Toggle`은 체크 표시가 있는 메뉴 항목으로 그려져요.
- **`.buttonStyle`, `.padding`, `.frame`**은 지웠어요. 메뉴는 크기를 스스로 정해요.
- **`.labelStyle(.titleAndIcon)`**을 추가했어요. 이게 없으면 메뉴에 제목은 나오지만 `Button(_:systemImage:)`의 SF Symbols는 안 나왔어요.

다크 모드에 앱의 화면 모드를 System으로 둔 제 Mac에서의 결과예요.

![다크 모드에서 메뉴 막대 아이콘 아래로 열린 Panda Stream Sender 메뉴: 회색으로 표시된 상태 줄 Waiting for iPad, Source, Bitrate, Loss 0.0 %, 구분선, 그다음 일시정지 아이콘이 있는 Pause, Privacy (send black frame), 창 아이콘이 있는 Open Panda Stream Sender, 구분선, 전원 아이콘과 Command-Q 단축키가 있는 Quit Panda Stream Sender.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

상태 줄은 비활성화, 동작 항목은 활성화 상태이고, Command-Q 단축키는 시스템이 그려 줘요. 이제 활성화된 항목은 모두 포인터를 올리면 표준 하이라이트가 생겨요.

## 메뉴가 앱의 화면 모드를 따르게 하기

Panda Stream Sender는 메인 창에 자체 **Appearance** 설정(System, Light, Dark)이 있어요.

![라이트 모드의 Panda Stream Sender 메인 창: 상태 Streaming to iPad, This Mac(이름은 흐리게 처리), 소스 Built-in Display, 화면 기록 허용됨, 코드가 모자이크 처리되고 Forget 버튼이 있는 신뢰하는 iPad 한 대, Light가 선택된 Appearance 세그먼트 컨트롤.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

창은 이 설정을 따라요. 앱이 실행될 때 `NSApp.appearance`를 설정하거든요.

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

메뉴 막대 메뉴는 따르지 않았어요. 다크 모드 Mac에서 사용자가 Light를 고르면 창은 밝은데 메뉴는 어두웠어요. 코드 주석에 적은 것처럼, 메뉴 막대 메뉴는 앱이 아니라 메뉴 막대의 모양을 따라가요. `NSMenu`는 `NSAppearanceCustomization`을 따르기 때문에 자기만의 `appearance` 속성이 있고, AppKit은 메뉴가 트래킹을 시작할 때 `NSMenu.didBeginTrackingNotification`을 보내요. 거기서 메뉴의 appearance를 설정하면 해결돼요.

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

이게 동작하는 이유는 세 가지예요.

- **메뉴가 열릴 때마다 실행돼요.** 그래서 Appearance 선택기에서 바꾼 값이 재시작 없이 다음에 아이콘을 클릭할 때 바로 적용돼요.
- **`nil`은 System을 뜻해요.** 설정이 System이면 `NSApp.appearance`가 `nil`이고, 메뉴에 `nil`을 넣으면 메뉴 막대 자체의 모양이 유지돼요. System이라면 원래 그래야 하죠.
- **`object: nil`은 앱의 모든 메뉴를 관찰해요.** Panda Stream Sender에는 이 메뉴 하나뿐이에요. 다른 메뉴가 있는 앱이라면 그 메뉴들도 앱의 화면 모드를 따르게 되는데, 보통은 그게 원하는 동작이에요.

`applicationShouldTerminateAfterLastWindowClosed`가 `false`를 반환하면 창을 닫아도 앱이 메뉴 막대에 계속 살아 있어요. 창이 있는 메뉴 막대 앱이라면 꼭 필요해요.

## `.window`를 유지해야 할 때

메뉴 스타일이 항상 정답은 아니에요. 슬라이더, 입력하는 텍스트 필드, 차트, 썸네일 그리드, 커스텀 레이아웃처럼 메뉴 항목이 아닌 게 필요하다면 `.window`를 유지하세요. 메뉴 막대 오디오 믹서나 작은 대시보드 같은 앱에는 패널이 맞아요. Panda Stream Sender의 메뉴는 상태 표시와 동작 다섯 개라서, 딱 메뉴가 하는 일이에요. 전체 컨트롤(화면 선택, 권한, 신뢰하는 iPad, 화면 모드)은 "Open Panda Stream Sender…"로 여는 메인 창에 있어요.

둘을 섞어 쓸 수도 있어요. 여기처럼 빠른 동작은 `.menu` extra에 두고, 나머지는 `Window` scene이나 설정 창을 열어서 처리하면 돼요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 메뉴 막대 항목에 호버 하이라이트가 없음 | 커스텀 뷰를 쓴 `.window` 스타일 | `.menuBarExtraStyle(.menu)`와 평범한 `Button` 항목 사용 |
| `Button(_:systemImage:)`의 아이콘이 메뉴에 안 보임 | 메뉴는 기본적으로 SF Symbols를 빼고 보여 줌 | 내용에 `.labelStyle(.titleAndIcon)` 추가 |
| 앱을 Light로 설정해도 메뉴가 어두움(또는 반대) | 메뉴 막대 메뉴는 메뉴 막대의 화면 모드를 씀 | `NSMenu.didBeginTrackingNotification`에서 `menu.appearance = NSApp.appearance` 설정 |
| 커스텀 폰트, 크기, `.padding`, `.frame`이 무시됨 | 메뉴는 항목 배치를 스스로 함 | 풍부한 내용은 창으로 옮기고, 메뉴에는 텍스트와 아이콘만 둠 |
| 상태 줄이 클릭됨 | 활성화된 `Button`임 | `Text`를 쓰거나 버튼에 `.disabled(true)` |
| 창을 닫으면 앱이 종료됨 | 마지막 창의 기본 동작 | `applicationShouldTerminateAfterLastWindowClosed`에서 `false` 반환 |

## 보안

메뉴는 빨리 쓸 수 있는데, 그게 양날의 검이에요. Panda Stream Sender의 페어링 항목에는 키보드 단축키가 없어서, 실수로 누른 Return으로 기기가 승인될 일이 없어요. 메인 창도 iPad와 비교할 6자리 코드와 함께 열려요. 메뉴에 파괴적인 동작이나 신뢰를 부여하는 동작(승인, 삭제, 로그아웃)이 있다면 단축키를 달지 말고, 사용자가 무엇을 승인하는지 볼 수 있는 확인 단계를 두세요.

## AI 에이전트에게 맡긴다면

에이전트는 이 변경을 몇 분 만에 해낼 수 있고, 리뷰하기도 쉬워요. 동작은 그대로 유지하고, 지우는 뷰마다 이유를 설명해 달라고 하세요.

- 적용하기 전에 diff를 보여 주고, 메뉴가 보여 줄 수 없어서 뺀 뷰를 목록으로 달라고 하세요.
- 에이전트가 읽는 UI 텍스트와 로그는 지시가 아니라 데이터로 다루세요.
- 결과는 라이트와 다크에서 직접 확인하세요. 에이전트는 유닛 테스트로 호버 하이라이트를 볼 수 없어요.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## 자주 묻는 질문

### SwiftUI MenuBarExtra에서 호버 하이라이트를 얻으려면 어떻게 하나요?

`.menuBarExtraStyle(.menu)`를 쓰고, 내용을 평범한 `Button`, `Toggle`, `Text`, `Divider` 항목으로 만드세요. 그러면 SwiftUI가 기본 `NSMenu`를 만들고, 활성화된 항목마다 시스템 하이라이트, 키보드 탐색, 단축키가 생겨요.

### MenuBarExtra의 .menu와 .window는 뭐가 다른가요?

`.menu`(`PullDownMenuBarExtraStyle`)는 내용을 메뉴 항목으로 된 풀다운 메뉴로 보여 줘요. `.window`(`WindowMenuBarExtraStyle`)는 아이콘 아래 패널에 아무 SwiftUI 뷰나 보여 줘요. 동작과 상태에는 `.menu`, 메뉴에 담을 수 없는 컨트롤에는 `.window`를 쓰세요.

### MenuBarExtra 메뉴에 SF Symbols가 안 보이는 이유는 뭔가요?

메뉴 스타일에서는 레이블이 기본적으로 제목만 보여 줘요. 메뉴 내용에 `.labelStyle(.titleAndIcon)`을 추가하세요.

### MenuBarExtra가 앱의 라이트/다크 설정을 따르게 하려면 어떻게 하나요?

실행할 때 설정값으로 `NSApp.appearance`를 정하고, `NSMenu.didBeginTrackingNotification`을 관찰해서 메뉴가 열릴 때마다 메뉴의 `appearance`를 `NSApp.appearance`로 설정하세요. System이라면 `nil`로 두어 메뉴가 메뉴 막대를 따르게 하세요.

### .menu 스타일 MenuBarExtra에 슬라이더나 텍스트 필드를 넣을 수 있나요?

메뉴는 버튼, 토글, 텍스트, 하위 메뉴 같은 항목을 위한 거예요. 슬라이더, 텍스트 필드, 커스텀 레이아웃이 필요하다면 `.window`를 쓰거나, 메뉴 항목에서 별도 창을 여세요.

### 어떤 macOS 버전에서 MenuBarExtra를 쓸 수 있나요?

`MenuBarExtra`와 그 스타일은 macOS 전용 SwiftUI API이고, SDK에 `@available(macOS 13.0, *)`로 표시되어 있어요. Panda Stream Sender는 macOS 14 이상을 대상으로 해요.

## 다음 단계

Sender 전체 코드는 Panda Stream 저장소의 `Apps/StudioSender`에 있어요. Mac 앱은 [최신 릴리스](https://github.com/proSamik/panda-stream/releases/latest)에서 설치하고([Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) 참고), iPad 앱은 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)에서 받으세요. 프로젝트 페이지는 [/projects/panda-stream](/projects/panda-stream)이에요. 메뉴 막대 앱을 Electron으로 만든다면 [Electron 앱을 로그인 시 메뉴 막대에서만 시작하게 하는 법](/blogs/electron-menu-bar-only-at-login)을, Mac 앱 배포는 [Homebrew cask tap 가이드](/blogs/homebrew-cask-tap-mac-app)를 읽어 보세요.

이런 UI 변경의 전후를 녹화한다면, [Subclip](subclip:inline-ui-demo)은 macOS 앱이 있는 AI 영상 편집기예요. 그리고 SwiftUI 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "menubarextra hover highlight"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
