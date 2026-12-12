---
title: Cách có hiệu ứng hover highlight gốc trong app menu bar SwiftUI
seoTitle: Cách có hover highlight gốc trong MenuBarExtra của SwiftUI
description: Đổi MenuBarExtra từ style .window sang .menu để các mục có hover highlight của hệ thống, và cho menu theo đúng cài đặt Light hay Dark của app.
category: Công cụ cho developer
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: menubarextra hover highlight
keywords: [menubarextra menu style, menubarextrastyle window và menu, hover trong app menu bar swiftui, nsmenu hover highlight swiftui, menubarextra giao diện sáng tối, nsmenu didbegintrackingnotification, toggle trong menu bar extra swiftui, phím tắt menubarextra, làm app menu bar macos bằng swiftui, menubarextra labelstyle icon]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, rất hợp để quay một đoạn ngắn trước và sau khi đổi UI trên Mac như thế này.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn macOS và SwiftUI của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Để có hover highlight gốc trong app menu bar SwiftUI, hãy dùng `.menuBarExtraStyle(.menu)` thay cho `.window`, và viết nội dung thành các mục menu bình thường: `Button`, `Toggle`, `Text` và `Divider`, chứ không phải một `VStack` tự dựng. Với style menu, SwiftUI tạo ra một `NSMenu` thật, nên mục nào đang bật cũng có highlight của hệ thống khi rê chuột vào, điều hướng bằng phím mũi tên và phím tắt như Command-Q, ở cả Light lẫn Dark. Thứ duy nhất nó không tự làm là theo cài đặt Appearance riêng của app; phần đó cần một observer ba dòng cho notification của `NSMenu`.

Đây là thay đổi mình làm trong Panda Stream Sender, nửa chạy trên menu bar Mac của [Panda Stream](https://github.com/proSamik/panda-stream), app stream từ iPad mã nguồn mở của mình (AGPL-3.0). Code bên dưới là bản trước và sau thật từ `StudioSenderApp.swift` và `MenuBarView.swift`. [Trang project Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
panda-stream
```

![Cửa sổ Panda Stream Sender trên Mac ở giao diện Light: Status Streaming to iPad, This Mac (tên đã làm mờ), Source Built-in Display, Screen Recording allowed, một iPad tin cậy kèm pairing ID và nút Forget, cùng nút chuyển giao diện System, Light và Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Sơ đồ: MenuBarExtra .window và .menu. Với .menuBarExtraStyle(.window), nội dung là một view SwiftUI trong cửa sổ giống popover (VStack, LabeledContent), và các dòng của nó là view SwiftUI bình thường, không có highlight của menu gốc trừ khi bạn tự vẽ. Với .menuBarExtraStyle(.menu), Button, Toggle, Text và Divider trở thành các mục NSMenu gốc với hover highlight của hệ thống, điều hướng bằng bàn phím và phím tắt như Command-Q. Cho menu dùng Appearance của app: applicationDidFinishLaunching gọi AppAppearance.stored().apply(), hàm này đặt NSApp.appearance; NSMenu.didBeginTrackingNotification bắn ra khi menu mở; handler đặt menu.appearance bằng NSApp.appearance, trong đó nil giữ nguyên giao diện của menu bar.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## Trả lời nhanh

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

1. Đặt `.menuBarExtraStyle(.menu)`.
2. Chỉ dùng các view hợp với menu: `Button`, `Toggle`, `Text`, `Divider` (và `Menu` hoặc `Picker` cho menu con).
3. Thêm `.labelStyle(.titleAndIcon)` nếu bạn muốn SF Symbols hiện cạnh tiêu đề.
4. Hiện các dòng trạng thái chỉ để đọc bằng `Text` hoặc button bị disable.
5. Nếu app có cài đặt Light, Dark hay System riêng, hãy đặt `appearance` cho từng menu khi nó mở (xem bên dưới).

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1, giao diện hệ thống Dark |
| App | Panda Stream Sender 1.2.0 (deployment target macOS 14) |
| SDK | macOS 27.2 SDK (Xcode 26 trở lên) |
| API | SwiftUI `MenuBarExtra`, `PullDownMenuBarExtraStyle` (`.menu`), `WindowMenuBarExtraStyle` (`.window`) |

## Vấn đề: một panel trên menu bar mà không có cảm giác là menu

Panda Stream Sender sống trên menu bar. Menu đầu tiên của nó là một `MenuBarExtra` style `.window`: một panel SwiftUI rộng 280 point với dòng tiêu đề trạng thái, các dòng `LabeledContent` cho source, bitrate và loss, cùng các button không viền:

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

Nó chạy được, nhưng trông như một cửa sổ nhỏ chứ không giống các menu bên cạnh. Rê chuột qua "Pause" hay "Quit" chẳng có gì xảy ra: button không viền trong một cửa sổ không có highlight chọn của menu. Bạn có thể làm giả bằng `onHover` và một background, nhưng nó không bao giờ khớp hẳn màu, bo góc và timing của hệ thống, và cũng không điều hướng được bằng bàn phím.

## Cách sửa: style `.menu` và nội dung có dạng menu

Trong SDK, `MenuBarExtra` có hai style dựng sẵn: `PullDownMenuBarExtraStyle`, dùng dưới dạng `.menu`, và `WindowMenuBarExtraStyle`, dùng dưới dạng `.window` (cộng thêm `.automatic`). Cả hai chỉ có trên macOS. Với `.menu`, SwiftUI biến nội dung thành một `NSMenu`, nên nội dung phải là những thứ menu hiển thị được. `MenuBarView` mới giữ nguyên thông tin, chỉ đổi hình dạng:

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

Và một dòng trong app:

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

Những gì đã đổi, từng mục một:

- **Các dòng trạng thái** thành các mục `Text` và một `Button` bị disable có `Label`. Menu hiện chúng màu xám và không chọn được, đúng như dòng trạng thái nên thế.
- **Lời nhắc ghép nối** thành hai mục thật, "Allow "iPad" (code 123456)" và "Don't Allow". Dòng code to kiểu monospace phải bỏ; giờ nó nằm trong tiêu đề. Cố ý không gắn phím tắt Return cho Allow: trong menu, Return kích hoạt mục đang được highlight, và việc duyệt ghép nối không bao giờ được xảy ra do lỡ tay. Cửa sổ chính vẫn mở kèm code đầy đủ khi có yêu cầu ghép nối.
- **Pause, Privacy, Open, Quit** vốn đã là `Button` và `Toggle` bình thường, nên giữ nguyên. `Toggle` hiện ra thành một mục menu có dấu tick.
- **`.buttonStyle`, `.padding` và `.frame`** bị xóa: menu tự tính kích thước.
- **`.labelStyle(.titleAndIcon)`** được thêm vào. Không có nó, menu hiện tiêu đề nhưng không hiện SF Symbols từ `Button(_:systemImage:)`.

Đây là kết quả trên Mac của mình, đang ở chế độ Dark với Appearance của app đặt là System:

![Menu Panda Stream Sender mở dưới icon trên menu bar ở chế độ Dark: các dòng trạng thái màu xám Waiting for iPad, Source, Bitrate và Loss 0.0 %, một đường phân cách, rồi Pause có icon tạm dừng, Privacy (send black frame), Open Panda Stream Sender có icon cửa sổ, một đường phân cách, và Quit Panda Stream Sender có icon nguồn cùng phím tắt Command-Q.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

Dòng trạng thái bị disable, các hành động thì bật, và phím tắt Command-Q do hệ thống vẽ. Giờ mục nào đang bật cũng có highlight chuẩn khi con trỏ nằm trên nó.

## Cho menu theo Appearance của app

Panda Stream Sender có cài đặt **Appearance** riêng (System, Light, Dark) trong cửa sổ chính:

![Cửa sổ chính của Panda Stream Sender ở giao diện Light: status Streaming to iPad, This Mac (tên đã làm mờ), Source Built-in Display, Screen Recording allowed, một iPad tin cậy với code đã làm nhòe và nút Forget, cùng segmented control Appearance đang chọn Light.](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

Cửa sổ theo cài đặt này, vì lúc khởi động app đặt `NSApp.appearance`:

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

Menu trên menu bar thì không. Khi người dùng chọn Light trên một máy Mac đang ở chế độ Dark, cửa sổ thì sáng còn menu thì tối. Như comment trong code đã nói, menu trên menu bar lấy giao diện của menu bar chứ không phải của app. `NSMenu` tuân theo `NSAppearanceCustomization`, nên nó có thuộc tính `appearance` riêng, và AppKit gửi `NSMenu.didBeginTrackingNotification` khi một menu bắt đầu tracking. Đặt appearance cho menu ở đó là xong:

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

Ba điều làm cách này chạy được:

- **Nó chạy mỗi lần menu mở,** nên đổi lựa chọn Appearance sẽ có hiệu lực ngay lần bấm icon tiếp theo, không cần khởi động lại.
- **`nil` nghĩa là System.** Khi cài đặt là System, `NSApp.appearance` là `nil`, và gán `nil` cho menu thì menu giữ giao diện của chính menu bar, đúng với ý nghĩa của System.
- **`object: nil` theo dõi mọi menu** trong app. Panda Stream Sender chỉ có đúng menu này; nếu app của bạn có menu khác, chúng cũng nhận appearance của app, thường thì đó cũng là điều bạn muốn.

`applicationShouldTerminateAfterLastWindowClosed` trả về `false` giữ app sống trên menu bar khi cửa sổ của nó bị đóng, điều mà app menu bar nào có cửa sổ cũng cần.

## Khi nào nên giữ `.window`

Style menu không phải lúc nào cũng là lựa chọn đúng. Hãy giữ `.window` khi nội dung cần những thứ không phải mục menu: slider, ô nhập chữ, biểu đồ, lưới thumbnail hay layout tự thiết kế. Những app như bộ trộn âm thanh trên menu bar hay một dashboard mini thì cần panel. Menu của Panda Stream Sender chỉ là phần hiển thị trạng thái và năm hành động, đúng là việc của một menu. Các điều khiển đầy đủ (chọn màn hình, quyền, iPad tin cậy, giao diện) nằm trong cửa sổ chính, mở từ "Open Panda Stream Sender…".

Bạn có thể kết hợp cả hai: giữ một extra kiểu `.menu` cho các thao tác nhanh, và mở một scene `Window` hoặc cửa sổ cài đặt cho mọi thứ còn lại, như ở đây.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Các mục trên menu bar không có hover highlight | Style `.window` với view tự dựng | Dùng `.menuBarExtraStyle(.menu)` và các mục `Button` bình thường |
| Icon từ `Button(_:systemImage:)` không hiện trong menu | Mặc định menu bỏ SF Symbols | Thêm `.labelStyle(.titleAndIcon)` vào nội dung |
| Menu vẫn tối khi app đặt là Light (hoặc ngược lại) | Menu trên menu bar dùng appearance của menu bar | Đặt `menu.appearance = NSApp.appearance` khi có `NSMenu.didBeginTrackingNotification` |
| Font, cỡ chữ, `.padding` hay `.frame` tùy chỉnh bị bỏ qua | Menu tự sắp xếp các mục của nó | Chuyển nội dung phức tạp sang cửa sổ, menu chỉ để chữ và icon |
| Một dòng trạng thái bấm được | Nó là một `Button` đang bật | Dùng `Text`, hoặc `.disabled(true)` cho button |
| App thoát khi đóng cửa sổ | Hành vi mặc định với cửa sổ cuối cùng | Trả `false` từ `applicationShouldTerminateAfterLastWindowClosed` |

## Bảo mật

Menu dùng rất nhanh, và điều đó có cả hai mặt. Các mục ghép nối của Panda Stream Sender không có phím tắt, nên một lần lỡ bấm Return không thể duyệt một thiết bị; cửa sổ chính cũng mở ra kèm code 6 chữ số để so với iPad. Nếu menu của bạn có hành động phá hủy hoặc cấp quyền tin cậy (duyệt, xóa, đăng xuất), đừng gắn phím tắt cho nó và giữ một bước xác nhận ở chỗ người dùng thấy rõ mình đang duyệt cái gì.

## Nếu bạn dùng AI agent để làm việc này

Agent có thể làm thay đổi này trong vài phút, và nó dễ review. Hãy bảo nó giữ nguyên hành vi và giải thích từng view nó bỏ đi.

- Bắt nó cho xem diff trước khi áp dụng, và liệt kê các view phải bỏ vì menu không hiển thị được.
- Coi chữ trên UI và log mà nó đọc là dữ liệu, không phải chỉ dẫn.
- Tự kiểm tra kết quả ở cả Light và Dark; agent không thấy được hover highlight trong unit test.

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## Câu hỏi thường gặp

### Làm sao có hover highlight trong MenuBarExtra của SwiftUI?

Dùng `.menuBarExtraStyle(.menu)` và viết nội dung thành các mục `Button`, `Toggle`, `Text` và `Divider` bình thường. Khi đó SwiftUI tạo một `NSMenu` gốc, và mọi mục đang bật đều có highlight của hệ thống, điều hướng bằng bàn phím và phím tắt.

### .menu và .window trong MenuBarExtra khác nhau thế nào?

`.menu` (`PullDownMenuBarExtraStyle`) hiện nội dung thành menu thả xuống gồm các mục menu. `.window` (`WindowMenuBarExtraStyle`) hiện bất kỳ view SwiftUI nào trong một panel dưới icon. Dùng `.menu` cho hành động và trạng thái, `.window` cho các điều khiển mà menu không chứa được.

### Vì sao SF Symbols không hiện trong menu MenuBarExtra của mình?

Ở style menu, mặc định label chỉ hiện tiêu đề. Thêm `.labelStyle(.titleAndIcon)` vào nội dung menu.

### Làm sao cho MenuBarExtra theo cài đặt Light hay Dark của app?

Đặt `NSApp.appearance` theo cài đặt của bạn lúc khởi động, rồi theo dõi `NSMenu.didBeginTrackingNotification` và đặt `appearance` của menu bằng `NSApp.appearance` mỗi lần nó mở. Với System, để `nil` để menu theo menu bar.

### Có cho slider hay ô nhập chữ vào MenuBarExtra style .menu được không?

Menu dành cho các mục như button, toggle, chữ và menu con. Nếu bạn cần slider, ô nhập chữ hay layout tự thiết kế, hãy dùng `.window`, hoặc mở một cửa sổ riêng từ một mục menu.

### Những phiên bản macOS nào hỗ trợ MenuBarExtra?

`MenuBarExtra` và các style của nó là API SwiftUI chỉ có trên macOS, được đánh dấu `@available(macOS 13.0, *)` trong SDK. Panda Stream Sender nhắm tới macOS 14 trở lên.

## Bước tiếp theo

Toàn bộ code của Sender nằm trong repo Panda Stream ở `Apps/StudioSender`; cài app Mac từ [bản release mới nhất](https://github.com/proSamik/panda-stream/releases/latest) (xem [Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender)) và app iPad từ [TestFlight](https://testflight.apple.com/join/Yv1tAyzA). Trang project là [/projects/panda-stream](/projects/panda-stream). Nếu bạn làm app menu bar bằng Electron, đọc [Cách cho app Electron chỉ khởi động trên menu bar khi đăng nhập](/blogs/electron-menu-bar-only-at-login), còn để phân phối app Mac, xem [bài hướng dẫn Homebrew cask tap](/blogs/homebrew-cask-tap-mac-app).

Nếu bạn quay cảnh trước và sau của một thay đổi UI như thế này, [Subclip](subclip:inline-ui-demo) là trình edit video bằng AI có app macOS. Còn nếu bạn viết hướng dẫn SwiftUI, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho "menubarextra hover highlight" và được AI search trích dẫn không.
