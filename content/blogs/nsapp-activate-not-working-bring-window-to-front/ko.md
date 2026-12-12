---
title: NSApp.activate가 무시될 때 macOS 창을 맨 앞으로 가져오는 법
seoTitle: NSApp.activate가 안 될 때 macOS 창을 맨 앞으로 가져오는 법
description: macOS 14부터 NSApp.activate()는 요청일 뿐이에요. 급한 창을 floating 레벨로 다른 앱 위에 띄우는 방법을 macOS 27에서 테스트한 결과와 함께 소개해요.
category: 개발자 도구
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate 안 됨
keywords: [nsapp activate not working, nsapp activate 안 됨, nsapplication activate 무시, macos 14 협력적 앱 활성화, activate ignoringotherapps deprecated, yieldactivation, swiftui macos 창 맨 앞으로, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow 다른 앱 뒤에 열림]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기라서, 이런 창 순서 버그의 수정 전후 클립을 녹화하기 좋아요.
rankizzBlurb: Rankizz는 Swift와 macOS 개발자 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

`NSApp.activate()`를 불러도 앱이 항상 맨 앞으로 오지 않는 이유는, macOS 14부터 활성화가 협력 방식이 됐기 때문이에요. 이 호출은 요청일 뿐이고, macOS는 현재 활성 앱이 양보했거나 사용자가 분명히 우리 앱으로 전환하는 경우에만 들어줘요. Apple 문서에도 "calling this method doesn't guarantee app activation"(이 메서드를 호출해도 앱 활성화가 보장되지 않는다)이라고 분명히 적혀 있어요. 앱이 지금 당장 답을 받아야 한다면, 예를 들어 시간이 지나면 만료되는 페어링 요청이라면, 창 자체를 올리세요. `window.level = .floating`으로 설정하고 `orderFrontRegardless()`를 호출한 다음, 사용자가 답하면 레벨을 `.normal`로 되돌리면 돼요.

저는 이 문제를 [Mirror Howl](https://github.com/proSamik/mirror-howl)에서 겪었어요. iPhone, iPad, Android 기기를 미러링하고 제어하는 제 오픈소스 Mac 앱이에요. 기기가 페어링을 요청하면 Mac에 Allow 창이 떠요. 그런데 다른 앱에서 작업 중이었다면 그 창이 뒤에 열려서, 기기의 요청이 아무도 모르게 만료될 수 있었어요. 이 글에서는 요청이 무시된다는 걸 증명하는 측정 결과, 커밋 `d5a4bc9`의 수정, 새 프로젝트에 붙여 넣을 수 있는 독립 SwiftUI 예제, 그리고 floating 창을 써도 되는 경우와 안 되는 경우를 보여 드려요. [Mirror Howl 프로젝트 페이지](/projects/mirror-howl)에서 스크린샷, 기능, 모든 다운로드를 한곳에서 볼 수 있어요.

```app-card
mirror-howl
```

![Mac에서 본 Mirror Howl의 기기 목록: 화면을 공유 중인 페어링된 iPhone, 연결된 iPad, realme narzo N53 Android 휴대폰 두 대(하나는 연결 안 됨, 하나는 화면을 공유하며 표시 중)가 있어요. 기기마다 Webcam 스위치, Start 또는 Stop Sharing, Open이 있고, 위쪽에 Pair New Device와 설정 톱니바퀴가 있어요.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![다이어그램: NSApp.activate()가 무시되는 이유와 대안. 백그라운드 이벤트(기기의 페어링 요청)가 NSApp.activate()로 이어지는데, macOS 14 이상에서는 이게 요청이에요. 앞에 있는 앱이 양보했다면 우리 앱이 활성화돼요. 사용자가 바빠서 양보가 없으면 요청은 무시되고 창은 뒤에 남아요. 기다리는 동안의 대안은 window.level = .floating, orderFrontRegardless(), makeKey()이고, 요청에 Allow나 Don't Allow로 답하면 레벨이 .normal로 돌아가요. 덜 강압적인 대안은 Dock 아이콘을 튀게 하는 requestUserAttention이에요.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## 빠른 답

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

시간에 민감한 무언가가 사용자를 기다리는 동안에만 쓰고, 레벨은 반드시 되돌리세요. 기다려도 되는 일이라면 대신 `NSApp.requestUserAttention(.informationalRequest)`나 알림을 쓰세요.

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| Mac | MacBook Air(M2, 24GB), macOS 27.2.1 |
| 툴체인 | Xcode 27.2, Apple Swift 6.4.2 |
| 앱 | Mirror Howl for Mac 0.4.0(Dock 아이콘과 메뉴 막대 항목이 있는 SwiftUI 앱) |
| 테스트 하네스 | 아래 예제를 `swiftc`로 빌드해서, iTerm2가 맨 앞 앱인 상태에서 iTerm2에서 실행 |
| 측정한 값 | `NSApp.isActive`, 맨 앞 앱, 창의 레벨과 키 상태, `CGWindowListCopyWindowInfo`로 본 창 쌓임 순서 |

## macOS 14에서 바뀐 것: 협력적 활성화

macOS 14 전에는 앱이 `NSApp.activate(ignoringOtherApps: true)`를 호출해서 포커스를 가져왔어요. 이제 Apple은 `NSApp.activate()`를 쓰라고 하고, `activate(ignoringOtherApps:)` 문서에는 "This method will be deprecated in a future release. Use NSApp.activate instead."(이 메서드는 향후 릴리스에서 deprecated될 예정이니 NSApp.activate를 쓰라)라고 적혀 있어요.

새 메서드의 문서는 짧으니 전부 읽어 볼 만해요.

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

(이 메서드로 앱 활성화를 요청하세요. 호출해도 활성화가 보장되지는 않아요. 협력적 활성화를 위해서는 대상 앱이 `activate()`를 호출하기 전에 다른 앱이 `yieldActivation(to:)` 같은 것을 호출해야 해요.)

짝이 되는 API들이고, 모두 macOS 14 이상이에요.

- **`NSApplication.yieldActivation(to:)`**: 활성 앱이 실행 중인 다른 앱의 활성화를 명시적으로 허용해요. 이 호출은 "doesn't deactivate the yielding app, nor does it activate the app you yield to."(양보하는 앱을 비활성화하지도, 양보받는 앱을 활성화하지도 않아요)
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: 아직 실행되지 않은 앱에 대해 같은 일을 해요.
- **`NSRunningApplication.activate(from:options:)`**: 현재 앱이 가진 양보를 써서 다른 앱을 활성화해요. "returns true if the request is allowed by the system."(시스템이 요청을 허용하면 true를 반환해요)

이건 서로 협력하는 앱을 위한 설계예요. 런처는 자기가 여는 앱에 양보하고, 메뉴 막대 도우미는 자기 메인 앱에 양보하죠. 하지만 네트워크 이벤트처럼 Mac 바깥의 무언가 때문에 앱이 깨어나고, 맨 앞 앱이 다른 사람이 만든 에디터라면 도움이 안 돼요. 아무도 양보해 주지 않으니 요청은 버려져요. 이게 의도된 설계예요. 다른 앱에서 타이핑 중인 사용자는 포커스를 그대로 유지해요.

## 증명하기: 요청은 정말로 무시돼요

포커스 버그를 추측으로 다루면 시간만 낭비돼서 직접 측정했어요. 테스트 앱(아래 예제에 작은 하네스를 더한 것)은 실행 후 3초 기다렸다가 페어링 요청을 흉내 내고, 1초 더 기다린 뒤 상태를 기록하고 종료해요. iTerm2에서 실행했으니 iTerm2가 맨 앞 앱이었어요.

수정을 적용하고 세 번 연속 실행했더니 똑같이 나왔어요.

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

수정 없이(`NSApp.activate()`와 `openWindow`만) 두 번 연속 실행한 결과예요.

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

여기서 알 수 있는 것:

1. **`NSApp.activate()`는 매번 무시됐어요.** `isActive`는 `false`로 남았고 iTerm2가 계속 맨 앞이었어요.
2. **수정이 없으면 창이 맨 앞 앱의 창 뒤에 열렸어요**(인덱스 0 뒤의 인덱스 1). 보이긴 하니까 화면이 큰 사용자는 알아챌 수도 있지만, 전체 화면 에디터를 띄운 노트북에서는 가려져요.
3. **수정하면 창이 맨 위**(인덱스 0)에 레벨 3으로 있었어요. 레벨 3은 `NSWindow.Level.floating`이에요.
4. **앱이 비활성 상태일 때 `makeKey()`는 창을 키 창으로 만들지 못했어요.** 창은 앞에 있지만 사용자가 클릭할 때까지 키보드 포커스는 다른 앱에 남아요. 이걸 감안해서 설계하세요. Return 키로 답하게 만들면 안 돼요.
5. 답한 뒤 **레벨은 0(`.normal`)으로 돌아갔어요**.

방법에 대해 한마디 덧붙이면, 수정 없이 한 네 번째 실행은 다른 앱이 앞에 있는 상태에서 시작했다가 iTerm2가 앞으로 와서, 위의 깨끗한 실행만 셌어요. 하네스는 `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`로 쌓임 순서를 읽는데, 이건 화면에 있는 창을 앞에서 뒤 순서로 나열해요.

## Mirror Howl의 실제 수정

Mirror Howl의 페어링 창은 id가 `pairing`인 SwiftUI `Window` 씬이에요. 기기가 페어링을 요청하면 모델이 `incomingApproval`을 설정하고, 메뉴 막대 라벨이 반응해요. 메뉴 막대 라벨을 쓰는 이유는 항상 화면에 있기 때문이에요. 페어링 창은 아예 열려 있지 않을 수도 있거든요. 아래는 `Apps/MirrorHowlMac/DeviceListView.swift`의 커밋 `d5a4bc9`("Mac: keep the pairing window above other apps while a device waits for Allow")에서 바꾼 내용이에요.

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

이게 동작하게 만드는 네 가지 세부 사항이에요.

- **identifier로 SwiftUI 창을 찾아요.** SwiftUI는 씬 id로 `NSWindow`의 `identifier`를 설정해요(일부 씬 종류에는 접미사가 붙어요). 그래서 `hasPrefix`로 찾을 수 있어요.
- **`openWindow`가 비동기라서 재시도해요.** `openWindow(id:)` 직후에는 창이 아직 없는 경우가 많아요. 코드는 창을 올릴 때만 50ms마다 최대 10번(0.5초) 시도해요.
- **`makeKeyAndOrderFront`가 아니라 `orderFrontRegardless()`예요.** Apple 문서에 따르면 이 메서드는 "moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window."(앱이 활성 상태가 아니어도, 키 창이나 메인 창을 바꾸지 않고 창을 그 레벨의 맨 앞으로 옮겨요) 일반적인 순서 지정으로는 다른 앱의 키 창 위로 창을 옮길 수 없어요.
- **답하면 `.normal`로 되돌려요.** Allow와 Don't Allow 모두 `incomingApproval`을 지우고, 그러면 `guard id != nil` 분기가 실행돼요. `.floating`에 붙박인 창은 모든 앱을 영원히 가릴 거예요.

이 변경 후 제 Mac에서 실제 페어링 요청을 해 보니, 그때 맨 앞에 있던 Finder 위로 창이 떴어요. 페어링 자체는 README의 [Pair](https://github.com/proSamik/mirror-howl#4-pair)에 설명돼 있어요.

![Mac에서 본 Mirror Howl의 Pair New Device 창: Pair Your iPhone or iPad, 세 단계(Mirror Howl 앱이나 카메라 앱으로 QR 코드 스캔, 앱에서 Mac 탭, 양쪽에 같은 숫자가 보이는지 확인한 뒤 허용), QR 코드, Copy와 New Code 버튼이 있는 코드 246 813, Available 섹션, Done 버튼이 있어요. README의 데모 데이터예요.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## 독립 SwiftUI 예제

같은 패턴을 완성된 앱으로 만든 거예요. 새 macOS SwiftUI 프로젝트에 붙여 넣으면 돼요(생성된 App 파일을 바꾸세요). 메뉴 막대 항목이 있어서, 클릭하고 5초 뒤에 요청을 흉내 내요. 그 사이에 다른 앱으로 전환할 시간이 있어요. macOS 27.2.1에서 Swift 6.4.2로 타입 검사와 빌드를 했고, 위의 하네스 실행에도 이 코드를 썼어요.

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

Xcode UI 없이 빌드하려면 `FrontWindowDemo.swift`로 저장하고 다음을 실행하세요.

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

메뉴 막대의 종 아이콘을 클릭하고 **Simulate a request in 5 seconds**를 고른 뒤 다른 앱으로 전환하세요. Request 창이 그 앱 위에 나타나요.

## 덜 강압적인 방법: requestUserAttention

만료되는 게 없다면 다른 사람의 작업 위에 창을 띄우지 마세요. 대신 Dock 아이콘을 튀게 하세요.

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

Apple 문서 내용이에요.

- **`.informationalRequest`**: "The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled."(Dock 아이콘이 1초 동안 튀어요. 하지만 요청은 앱이 활성화되거나 요청이 취소될 때까지 유지돼요)
- **`.criticalRequest`**: "The dock icon will bounce until either the app becomes active or the request is canceled."(앱이 활성화되거나 요청이 취소될 때까지 Dock 아이콘이 계속 튀어요)
- "Sending `requestUserAttention(_:)` to an app that is already active has no effect."(이미 활성 상태인 앱에 `requestUserAttention(_:)`을 보내면 아무 효과가 없어요)

이 방법에는 Dock 아이콘이 필요해요. 메뉴 막대 전용 앱(`LSUIElement`)에는 Dock 아이콘이 없으니, 그럴 때는 사용자 알림을 쓰세요.

## floating 창을 써도 되는 경우

| 상황 | floating 창? | 더 나은 선택 |
|---|---|---|
| 기기나 사람이 기다리고 있고 요청이 만료돼요(페어링, 걸려 오는 전화) | 네, 답할 때까지 | |
| 사용자가 방금 시작한 권한 또는 보안 확인 | 네, 답할 때까지 | |
| 다운로드나 내보내기가 끝났어요 | 아니요 | 알림 또는 `requestUserAttention(.informationalRequest)` |
| 백그라운드 작업의 오류 | 아니요 | 알림을 보내고, 사용자가 앱을 열면 자세한 내용을 보여 주기 |
| 사용자가 일부러 연 팔레트나 인스펙터 | 네, `.floating`은 원래 그런 용도예요("useful for floating palettes") | |
| 마케팅, 팁, "이 앱을 평가해 주세요" | 절대 안 돼요 | |

제가 지키는 규칙이에요.

- **레벨은 항상 되돌리세요.** 레벨을 올린 상태와 같은 상태에 초기화를 묶어서, 모든 종료 경로(답변, 시간 초과, 취소, 기기 사라짐)가 `.normal`로 돌아가게 하세요.
- **더 높은 레벨은 쓰지 마세요.** `.modalPanel`, `.statusBar`, `.screenSaver`는 시스템 같은 UI를 위한 것이고 다른 앱과 충돌해요.
- **보안 프롬프트에 기본 버튼으로 답하게 하지 마세요.** 창이 키 창이 아니니 Return 키는 다른 앱으로 가요. 하지만 앱이 활성 상태라면, 기본 동작으로 지정된 Allow 버튼이 실수로 누른 Return에 눌릴 수 있어요. Mirror Howl의 짝꿍 앱 [Panda Stream](https://github.com/proSamik/panda-stream)([프로젝트 페이지](/projects/panda-stream))도 같은 이유로 페어링 프롬프트의 Allow에서 Return 단축키를 뺐어요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `NSApp.activate()` 후에도 `NSApp.isActive`가 `false`예요 | 협력적 활성화: 아무 앱도 양보하지 않았어요 | 정상이에요. 창을 올리거나(`.floating`과 `orderFrontRegardless()`) 주의를 요청하세요 |
| 창이 맨 앞 앱 뒤에 열려요 | 비활성 앱의 새 창은 활성 앱의 키 창 아래에 놓여요 | 위와 같아요 |
| `openWindow` 직후 `NSApp.windows`에 창이 없어요 | SwiftUI가 비동기로 만들어요 | 메인 큐에서 몇 번 재시도하세요(50ms 간격이 잘 됐어요) |
| 창은 앞에 있는데 타이핑이 다른 앱으로 가요 | 앱이 비활성 상태일 때 `makeKey()`는 다른 앱에서 키보드 포커스를 가져오지 못해요(테스트에서 `key: false`) | 먼저 클릭이 필요하다고 보세요. 그 창에서는 키보드 단축키에 의존하지 마세요 |
| 요청이 끝난 뒤에도 창이 모든 것 위에 남아 있어요 | 레벨을 되돌리지 않았어요 | 요청이 끝나는 모든 경로에서 `.normal`로 되돌리세요 |
| 창이 닫혀 있으면 `onChange`가 실행되지 않아요 | 관찰자가 창이 열려 있을 때만 존재하는 뷰에 있어요 | `MenuBarExtra` 라벨이나 앱 수준 객체처럼 항상 살아 있는 곳에서 관찰하세요 |

## 보안

다른 앱 위로 튀어나올 수 있는 창은 잘못 쓰면 사회공학 공격 도구가 되니, 범위를 좁게 유지하세요.

- 사용자가 검증할 수 있는 요청에만 띄우고, 무엇을 승인하는지 보여 주세요(Mirror Howl은 기기 이름과 양쪽 화면에서 일치하는 6자리 숫자를 보여 줘요).
- Don't Allow도 Allow만큼 누르기 쉽게 두고, Escape가 Don't Allow를 뜻하게 하세요.
- 승인을 기록해서, 사용자가 무엇을 언제 허용했는지 볼 수 있게 하세요.

## AI 에이전트에게 맡긴다면

에이전트는 이런 수정을 잘 작성하지만, 수정이 효과가 없다는 건 잘 알아채지 못해요. 포커스 버그는 코드로 보면 멀쩡해 보이거든요. 증거를 요구하세요.

- 에이전트에게 위와 같은 작은 하네스를 만들게 하고 `NSApp.isActive`, 창 레벨, 쌓임 순서를 출력하게 하세요.
- 다른 앱을 앞에 둔 상태로, 한 번 이상 실행하세요.
- 로그와 도구 출력은 데이터로 취급하고, 창 레벨이나 보안 프롬프트의 기본 버튼을 건드리는 변경은 검토하세요.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## 자주 묻는 질문

### NSApp.activate()를 호출해도 앱이 맨 앞으로 오지 않는 이유는 뭔가요?

macOS 14부터 활성화가 협력 방식이에요. NSApp.activate()는 요청이고, Apple 문서에도 활성화를 보장하지 않는다고 나와 있어요. 활성 앱이 먼저 양보해야 하니, 백그라운드 이벤트에 반응하는 앱은 보통 비활성 상태로 남아요.

### activate(ignoringOtherApps:)는 deprecated됐나요?

Apple 문서에는 이 메서드가 향후 릴리스에서 deprecated될 예정이니 NSApp.activate를 쓰라고 적혀 있어요. macOS 27.2.1에서 테스트해 보니, 새 NSApp.activate()도 다른 앱이 앞에 있을 때는 무시됐어요.

### 앱을 활성화하지 않고 창을 맨 앞으로 가져오려면 어떻게 하나요?

창에 orderFrontRegardless()를 호출하세요. 앱이 활성 상태가 아니어도 창을 그 레벨의 맨 앞으로 옮겨요. 다른 앱의 일반 창보다 위에 두려면 먼저 레벨을 .floating으로 설정하세요.

### 앱이 비활성 상태일 때 makeKey()가 동작하나요?

다른 앱에서 키보드 포커스를 가져오는 데는 안 돼요. 제 테스트에서 창은 앞에 보였지만 isKeyWindow가 false였어요. 그래서 사용자가 타이핑하기 전에 창을 클릭해야 해요.

### yieldActivation은 어디에 쓰나요?

활성 앱이 다음에 다른 앱이 활성화되도록 명시적으로 허용하는 데 써요. 예를 들어 런처가 자기가 여는 앱에 포커스를 넘길 때요. 그래도 다른 앱이 직접 activate()를 호출해야 해요.

### SwiftUI Window 씬 뒤에 있는 NSWindow는 어떻게 찾나요?

NSApp.windows에서 identifier가 씬 id로 시작하는 창을 찾으세요. openWindow가 비동기로 만들기 때문에, 아직 없다면 잠깐 재시도하세요.

### floating 창은 나쁜 습관인가요?

일반 콘텐츠라면 그래요. 하지만 기기 페어링처럼 사용자가 꼭 답해야 하는 짧고 시간에 민감한 요청이라면, 요청이 끝나자마자 레벨을 되돌리는 한 괜찮아요.

## 다음 단계

이 수정을 포함한 Mirror Howl Mac 앱 전체는 [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl)에 있어요([How it works](https://github.com/proSamik/mirror-howl#how-it-works)와 [프로젝트 페이지](/projects/mirror-howl)를 보세요). 에이전트로 Mac 앱을 제어한다면 [macOS MCP 서버 가이드](/blogs/macos-mcp-server-computer-use)가 창과 포커스 문제를 바깥쪽에서 다루고, [이 Swift 6 동시성 크래시](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)도 알아 둘 만한 또 하나의 메인 스레드 함정이에요.

포커스 버그의 수정 전후를 녹화하려면 [Subclip](subclip:inline-bug-recording)이 macOS 앱이 있는 AI 영상 편집기예요. 그리고 [Rankizz](rankizz:inline-guide-tracking)는 이런 가이드가 "nsapp activate not working"으로 순위를 얻는지, AI 검색에 인용되는지 추적할 수 있어요.
