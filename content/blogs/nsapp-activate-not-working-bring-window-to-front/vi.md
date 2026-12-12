---
title: Cách đưa cửa sổ macOS lên trên cùng khi NSApp.activate bị bỏ qua
seoTitle: Đưa cửa sổ macOS lên trên khi NSApp.activate không chạy
description: Từ macOS 14, NSApp.activate() chỉ là một yêu cầu. Đây là cách hiện một cửa sổ khẩn cấp lên trên các app khác bằng level floating, đã test trên macOS 27.
category: Công cụ cho developer
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: nsapp activate không hoạt động
keywords: [nsapp activate không hoạt động, nsapp activate not working, nsapplication activate bị bỏ qua, cooperative app activation macos 14, activate ignoringotherapps deprecated, yieldactivation, đưa cửa sổ lên trên swiftui macos, orderfrontregardless, nswindow level floating, requestuserattention, swiftui openwindow mở phía sau app khác]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, tiện để quay một clip trước và sau cho lỗi thứ tự cửa sổ như lỗi này.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn Swift và macOS của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

`NSApp.activate()` không phải lúc nào cũng đưa app của bạn lên trước, vì từ macOS 14, việc kích hoạt app là cooperative: lời gọi của bạn chỉ là một yêu cầu, và macOS chỉ đồng ý khi app đang active đã nhường, hoặc khi người dùng rõ ràng đang chuyển sang app của bạn. Tài liệu của Apple nói thẳng: "calling this method doesn't guarantee app activation." Khi app của bạn cần câu trả lời ngay, ví dụ một yêu cầu ghép đôi sẽ hết hạn, hãy tự nâng chính cửa sổ lên: đặt `window.level = .floating`, gọi `orderFrontRegardless()`, rồi trả level về `.normal` khi người dùng đã trả lời.

Mình gặp lỗi này trong [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình để mirror và điều khiển iPhone, iPad và thiết bị Android. Khi một thiết bị xin ghép đôi, Mac hiện một cửa sổ Allow. Nếu bạn đang làm việc trong app khác, cửa sổ đó có thể mở ra phía sau app kia, và yêu cầu của thiết bị hết hạn mà không ai thấy. Bài này cho bạn xem các số đo chứng minh yêu cầu bị bỏ qua, bản sửa trong commit `d5a4bc9`, một sample SwiftUI độc lập bạn có thể dán vào project mới, và khi nào thì một cửa sổ floating là chấp nhận được (và khi nào thì không). [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi link tải ở cùng một chỗ.

```app-card
mirror-howl
```

![Danh sách thiết bị của Mirror Howl trên Mac: một iPhone đã ghép đôi đang chia sẻ màn hình, một iPad đang kết nối, và hai điện thoại Android realme narzo N53, một chiếc chưa kết nối và một chiếc đang chia sẻ màn hình và hiển thị, mỗi thiết bị có công tắc Webcam, nút Start hoặc Stop Sharing và Open, phía trên có Pair New Device và bánh răng cài đặt.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![Sơ đồ: vì sao NSApp.activate() bị bỏ qua, và cách dự phòng. Một sự kiện nền, là một thiết bị xin ghép đôi, dẫn tới NSApp.activate(), vốn chỉ là một yêu cầu trên macOS 14 trở lên. Nếu app phía trước đã nhường, app của bạn được kích hoạt. Nếu không có ai nhường vì người dùng đang bận, yêu cầu bị bỏ qua và cửa sổ nằm phía sau. Cách dự phòng trong lúc chờ là window.level = .floating, orderFrontRegardless() và makeKey(); khi yêu cầu được trả lời bằng Allow hoặc Don't Allow, level trở về .normal. Một cách nhẹ nhàng hơn là requestUserAttention, làm icon trên Dock nảy lên.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## Trả lời nhanh

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

Chỉ dùng cách này khi có thứ gì đó gấp đang chờ người dùng, và luôn trả level về như cũ. Với những gì có thể chờ được, hãy dùng `NSApp.requestUserAttention(.informationalRequest)` hoặc một notification.

## Mình đã test trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2, 24 GB), macOS 27.2.1 |
| Toolchain | Xcode 27.2, Apple Swift 6.4.2 |
| App | Mirror Howl for Mac 0.4.0 (app SwiftUI có icon trên Dock và một menu bar extra) |
| Bộ test | Sample bên dưới, build bằng `swiftc`, chạy từ iTerm2 trong lúc iTerm2 là app phía trước |
| Đã đo | `NSApp.isActive`, app phía trước, level và trạng thái key của cửa sổ, và thứ tự xếp chồng cửa sổ từ `CGWindowListCopyWindowInfo` |

## macOS 14 đã thay đổi gì: cooperative activation

Trước macOS 14, các app gọi `NSApp.activate(ignoringOtherApps: true)` để giành focus. Giờ Apple hướng bạn sang `NSApp.activate()`, và tài liệu của `activate(ignoringOtherApps:)` ghi: "This method will be deprecated in a future release. Use NSApp.activate instead."

Tài liệu của method mới rất ngắn và đáng đọc hết:

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

Các API đi kèm, tất cả từ macOS 14 trở lên:

- **`NSApplication.yieldActivation(to:)`**: app đang active chủ động cho phép một app khác đang chạy được kích hoạt. Nó "doesn't deactivate the yielding app, nor does it activate the app you yield to."
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**: tương tự, cho một app chưa chạy.
- **`NSRunningApplication.activate(from:options:)`**: kích hoạt một app khác bằng quyền nhường mà app hiện tại đang giữ. Nó "returns true if the request is allowed by the system."

Cơ chế này được làm cho các app phối hợp với nhau: một launcher nhường cho app nó mở, một helper trên menu bar nhường cho app chính của nó. Nó không giúp gì khi app của bạn thức dậy vì một việc ở ngoài Mac, như một sự kiện mạng, và app phía trước là editor của ai đó khác. Không ai nhường cho bạn, nên yêu cầu bị bỏ. Thiết kế là vậy: người dùng đang gõ trong app khác thì được giữ focus.

## Chứng minh: yêu cầu thật sự bị bỏ qua

Đoán mò về lỗi focus chỉ tốn thời gian, nên mình đo luôn. App test (sample bên dưới cộng một bộ test nhỏ) chờ 3 giây sau khi mở, giả lập một yêu cầu ghép đôi, chờ 1 giây, rồi ghi log trạng thái và thoát. Mình chạy nó từ iTerm2, nên iTerm2 là app phía trước.

Có bản sửa, ba lần chạy liên tiếp đều in ra giống nhau:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

Không có bản sửa (chỉ `NSApp.activate()` và `openWindow`), hai lần liên tiếp:

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

Kết quả cho thấy:

1. **`NSApp.activate()` lần nào cũng bị bỏ qua.** `isActive` vẫn là `false` và iTerm2 vẫn ở trên cùng.
2. **Không có bản sửa, cửa sổ mở ra phía sau cửa sổ của app phía trước** (index 1 nằm sau index 0). Nó vẫn hiện, nên người dùng có màn hình lớn có thể để ý, nhưng trên laptop với một editor toàn màn hình thì nó bị che mất.
3. **Có bản sửa, cửa sổ nằm trên cùng** (index 0) ở level 3, chính là `NSWindow.Level.floating`.
4. **`makeKey()` không làm nó thành key window** khi app đang inactive. Cửa sổ ở trước, nhưng focus bàn phím vẫn nằm ở app kia cho tới khi người dùng click. Hãy thiết kế theo đó: đừng dựa vào phím Return để trả lời.
5. **Level trở về 0** (`.normal`) sau khi trả lời.

Một lưu ý về cách đo: lần chạy thứ tư không có bản sửa bắt đầu khi một app khác đang ở trước rồi iTerm2 mới chiếm lại, nên mình chỉ tính các lần chạy sạch ở trên. Bộ test đọc thứ tự xếp chồng bằng `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)`, hàm này liệt kê các cửa sổ trên màn hình từ trước ra sau.

## Bản sửa thật trong Mirror Howl

Cửa sổ ghép đôi của Mirror Howl là một scene `Window` của SwiftUI với id `pairing`. Khi một thiết bị xin ghép đôi, model đặt `incomingApproval`, và label trên menu bar phản ứng. Mình dùng label trên menu bar vì nó luôn có trên màn hình; còn cửa sổ ghép đôi có thể chưa mở. Đây là thay đổi trong commit `d5a4bc9` ("Mac: keep the pairing window above other apps while a device waits for Allow") ở `Apps/MirrorHowlMac/DeviceListView.swift`:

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

Bốn chi tiết làm nó chạy được:

- **Tìm cửa sổ SwiftUI theo identifier.** SwiftUI đặt `identifier` của `NSWindow` từ id của scene (với một số loại scene thì có thêm hậu tố), nên `hasPrefix` khớp được.
- **Thử lại, vì `openWindow` là bất đồng bộ.** Ngay sau `openWindow(id:)`, cửa sổ thường chưa tồn tại. Code thử mỗi 50 ms, tối đa 10 lần (nửa giây), và chỉ khi đang nâng cửa sổ lên.
- **`orderFrontRegardless()`, không phải `makeKeyAndOrderFront`.** Tài liệu của Apple: nó "moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window." Cách sắp thứ tự thông thường không đưa được một cửa sổ lên trên key window của app khác.
- **Trả về `.normal` khi đã trả lời.** Cả Allow lẫn Don't Allow đều xóa `incomingApproval`, việc này chạy nhánh `guard id != nil`. Một cửa sổ kẹt ở `.floating` sẽ che mọi app mãi mãi.

Sau thay đổi này, một yêu cầu ghép đôi thật trên Mac của mình hiện cửa sổ lên trên Finder, app đang ở phía trước lúc đó. Phần ghép đôi được mô tả trong README ở mục [Pair](https://github.com/proSamik/mirror-howl#4-pair).

![Cửa sổ Pair New Device của Mirror Howl trên Mac: Pair Your iPhone or iPad, ba bước (quét mã QR bằng app Mirror Howl hoặc app Camera, chạm vào Mac trong app, kiểm tra cả hai hiện cùng một số rồi cho phép), một mã QR, mã 246 813 với nút Copy và New Code, mục Available và nút Done. Đây là dữ liệu demo từ README.](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## Một sample SwiftUI độc lập

Đây là cùng pattern đó trong một app hoàn chỉnh mà bạn có thể dán vào một project SwiftUI macOS mới (thay file App được tạo sẵn). Nó có một mục trên menu bar giả lập một yêu cầu 5 giây sau khi bạn click, để bạn kịp chuyển sang app khác. Mình đã type-check và build nó bằng Swift 6.4.2 trên macOS 27.2.1, và các lần chạy bộ test ở trên dùng chính code này.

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

Để build mà không cần giao diện Xcode, lưu nó thành `FrontWindowDemo.swift` rồi chạy:

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

Click vào cái chuông trên menu bar, chọn **Simulate a request in 5 seconds**, rồi chuyển sang app khác. Cửa sổ Request sẽ hiện lên trên app đó.

## Cách nhẹ nhàng hơn: requestUserAttention

Nếu không có gì sắp hết hạn, đừng thả một cửa sổ nổi đè lên việc người ta đang làm. Thay vào đó, cho icon trên Dock nảy lên:

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

Theo tài liệu của Apple:

- **`.informationalRequest`**: "The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled."
- **`.criticalRequest`**: "The dock icon will bounce until either the app becomes active or the request is canceled."
- "Sending `requestUserAttention(_:)` to an app that is already active has no effect."

Cách này cần một icon trên Dock. App chỉ có menu bar (`LSUIElement`) thì không có, nên ở đó hãy dùng user notification.

## Khi nào cửa sổ floating là chấp nhận được

| Tình huống | Cửa sổ floating? | Lựa chọn tốt hơn |
|---|---|---|
| Một thiết bị hoặc một người đang chờ và yêu cầu sẽ hết hạn (ghép đôi, cuộc gọi đến) | Có, cho tới khi được trả lời | |
| Một xác nhận quyền hoặc bảo mật mà người dùng vừa khởi động | Có, cho tới khi được trả lời | |
| Một lượt tải xuống hoặc export đã xong | Không | Notification hoặc `requestUserAttention(.informationalRequest)` |
| Một lỗi trong tác vụ nền | Không | Notification, rồi hiện chi tiết khi người dùng mở app |
| Một palette hoặc inspector người dùng chủ động mở | Có, `.floating` sinh ra cho việc này ("useful for floating palettes") | |
| Marketing, mẹo, "đánh giá app này" | Không bao giờ | |

Những quy tắc mình sẽ giữ:

- **Luôn trả level về như cũ.** Gắn việc trả về với chính trạng thái đã nâng nó lên, để mọi đường thoát (trả lời, hết hạn, hủy, thiết bị biến mất) đều quay về `.normal`.
- **Đừng dùng level cao hơn.** `.modalPanel`, `.statusBar` và `.screenSaver` dành cho UI kiểu hệ thống và sẽ đánh nhau với các app khác.
- **Đừng để một nút mặc định trả lời một lời nhắc bảo mật.** Vì cửa sổ không phải key window, phím Return sẽ đi vào app kia; nhưng nếu app của bạn đang active, một nút Allow có default action có thể bị bấm nhầm bởi một lần gõ Return. App đi kèm Mirror Howl là [Panda Stream](https://github.com/proSamik/panda-stream) ([trang project](/projects/panda-stream)) đã bỏ phím tắt Return khỏi nút Allow trên lời nhắc ghép đôi vì lý do này.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `NSApp.isActive` vẫn là `false` sau `NSApp.activate()` | Cooperative activation: không app nào nhường cho bạn | Bình thường. Nâng cửa sổ lên (`.floating` và `orderFrontRegardless()`) hoặc xin sự chú ý |
| Cửa sổ mở ra phía sau app phía trước | Cửa sổ mới của app inactive được xếp dưới key window của app đang active | Như trên |
| `NSApp.windows` chưa có cửa sổ ngay sau `openWindow` | SwiftUI tạo nó bất đồng bộ | Thử lại vài lần trên main queue (mỗi bước 50 ms là chạy) |
| Cửa sổ ở trước nhưng gõ phím lại vào app kia | `makeKey()` không lấy được focus bàn phím từ app khác khi app của bạn đang inactive (`key: false` trong bài test) | Chờ người dùng click trước; đừng phụ thuộc vào phím tắt trong cửa sổ đó |
| Cửa sổ vẫn nằm trên mọi thứ sau khi xong yêu cầu | Level chưa bao giờ được trả về | Trả về `.normal` trên mọi đường kết thúc yêu cầu |
| `onChange` không bao giờ chạy khi cửa sổ đóng | Observer nằm trong một view chỉ tồn tại khi cửa sổ mở | Quan sát từ thứ gì đó luôn sống, như label của `MenuBarExtra` hoặc một object cấp app |

## Bảo mật

Một cửa sổ có thể nhảy lên trên các app khác sẽ thành công cụ lừa đảo nếu bị lạm dụng, nên hãy giữ phạm vi thật hẹp:

- Chỉ cho nổi với những yêu cầu người dùng kiểm chứng được, và hiện rõ thứ đang được duyệt (Mirror Howl hiện tên thiết bị và một số 6 chữ số khớp nhau trên cả hai màn hình).
- Giữ Don't Allow dễ bấm như Allow, và cho Escape nghĩa là Don't Allow.
- Ghi log các lần duyệt, để người dùng xem được cái gì đã được cho phép và lúc nào.

## Nếu bạn dùng AI agent cho việc này

Agent viết loại bản sửa này rất giỏi, nhưng lại kém trong việc nhận ra nó không chạy, vì lỗi focus nhìn trong code thì thấy ổn. Hãy đòi bằng chứng:

- Bảo agent build một bộ test nhỏ như ở trên và in ra `NSApp.isActive`, level của cửa sổ và thứ tự xếp chồng.
- Chạy nó khi có app khác ở phía trước, và chạy nhiều lần.
- Coi log và output của công cụ là dữ liệu, và review mọi thay đổi đụng tới level cửa sổ hoặc nút mặc định trên lời nhắc bảo mật.

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## Câu hỏi thường gặp

### Vì sao NSApp.activate() không đưa app của mình lên trước?

Từ macOS 14, việc kích hoạt app là cooperative. NSApp.activate() là một yêu cầu, và tài liệu của Apple nói nó không đảm bảo app được kích hoạt. App đang active phải nhường trước, nên một app phản ứng với sự kiện nền thường vẫn ở trạng thái inactive.

### activate(ignoringOtherApps:) có bị deprecated không?

Tài liệu của Apple cho method này nói nó sẽ bị deprecated trong một bản phát hành tương lai và bảo dùng NSApp.activate thay thế. Trong các bài test của mình trên macOS 27.2.1, NSApp.activate() mới bị bỏ qua khi có app khác ở phía trước.

### Làm sao đưa một cửa sổ lên trước mà không kích hoạt app?

Gọi orderFrontRegardless() trên cửa sổ. Nó đưa cửa sổ lên trước trong level của nó kể cả khi app không active. Để đặt nó lên trên các cửa sổ thường của app khác, hãy đặt level thành .floating trước.

### makeKey() có chạy khi app đang inactive không?

Không, nếu nói về việc lấy focus bàn phím từ app khác. Trong bài test của mình, cửa sổ ở phía trước và hiển thị, nhưng isKeyWindow là false, nên người dùng phải click vào nó trước khi gõ.

### yieldActivation dùng để làm gì?

Nó cho app đang active chủ động cho phép một app khác được kích hoạt tiếp theo, ví dụ một launcher chuyển focus cho app nó mở. App kia vẫn phải tự gọi activate().

### Làm sao tìm NSWindow đằng sau một scene Window của SwiftUI?

Tìm trong NSApp.windows một cửa sổ có identifier bắt đầu bằng id của scene. Vì openWindow tạo nó bất đồng bộ, hãy thử lại một chút nếu nó chưa có.

### Cửa sổ floating có phải là cách làm tệ không?

Với nội dung bình thường thì có. Với một yêu cầu ngắn, gấp mà người dùng phải trả lời, như ghép đôi thiết bị, thì hợp lý nếu bạn trả level về ngay khi yêu cầu kết thúc.

## Bước tiếp theo

Toàn bộ app Mac của Mirror Howl, có cả bản sửa này, nằm ở [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) (xem [How it works](https://github.com/proSamik/mirror-howl#how-it-works) và [trang project](/projects/mirror-howl)). Nếu bạn điều khiển app Mac từ một agent, [bài hướng dẫn macOS MCP server](/blogs/macos-mcp-server-computer-use) nói về chuyện cửa sổ và focus nhìn từ bên ngoài, còn [lỗi crash concurrency Swift 6 này](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) là cái bẫy main thread khác đáng biết.

Để quay cảnh trước và sau của một lỗi focus, [Subclip](subclip:inline-bug-recording) là trình edit video bằng AI có app macOS. Còn [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem các bài hướng dẫn như bài này có lên top cho từ khóa "nsapp activate not working" và được AI search trích dẫn không.
