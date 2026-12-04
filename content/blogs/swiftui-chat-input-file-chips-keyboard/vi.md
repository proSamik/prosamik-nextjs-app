---
title: Cách làm ô nhập chat AI trong SwiftUI: Return xuống dòng, file dạng chip trong văn bản và luôn nằm trên bàn phím
seoTitle: Làm ô nhập chat AI trong SwiftUI
description: Làm thanh prompt AI trong SwiftUI: Return xuống dòng, file nằm trong văn bản dạng chip, ô cao dần đến 4 dòng rồi cuộn, và bàn phím không che mất ô nhập.
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui chat input
keywords: [swiftui textfield xuống dòng bằng return, swiftui chat input bàn phím, uitextview uiviewrepresentable swiftui, nstextattachment chip, swiftui text field tự cao lên, nút done bàn phím ios 26, swiftui bàn phím che ô nhập, thanh prompt ai swiftui, đính kèm file trong văn bản ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip là trình chỉnh sửa video AI đứng sau thanh prompt này, nên clip bạn đính kèm dạng chip trên iPhone được đặt tên giống hệt chat trên desktop để AI tìm ra.
rankizzBlurb: Rankizz theo dõi thứ hạng của các bài hướng dẫn cho developer như bài này và việc chúng được AI search trích dẫn, có web app, REST API và MCP.
---

Ô nhập chat AI trên iPhone phải làm được nhiều hơn một ô text: Return phải xuống dòng, file đính kèm phải nằm ngay trong câu dưới dạng chip, ô phải cao dần theo prompt rồi mới cuộn, và bàn phím không bao giờ được che nó. `TextField` của SwiftUI chỉ giúp bạn được một phần. Bài này mình bọc một `UITextView` thay vào đó, và chỉ ra những thay đổi layout giữ thanh nhập nằm ngay trên bàn phím, như mình đã làm cho app iOS AI Video Editor.

Bài dành cho dev SwiftUI đang thêm ô prompt vào một tính năng AI: trình chỉnh sửa, app chat hay màn hình agent. Code chỉ là các đoạn trích và dùng tên chung chung, còn các quyết định và các bug là thật.

## Vì sao mình làm cái này

App có hai ô prompt, một ở Home và một trong trình chỉnh sửa, và cả hai nói chuyện với cùng một AI. Yêu cầu của người dùng đến từng cái một, và cái nào cũng làm thiết kế đổi theo:

- **"Enter is sending instead of new line."** Người ta viết prompt nhiều dòng. Chỉ nút gửi mới được gửi.
- **"Make sure the keyboard doesn't overlap with chat input."** Thanh nhập phải luôn thấy được khi gõ, ở Home lẫn trong trình chỉnh sửa.
- **"Like we do in the chatbox in the AI editor, proper attachment in the middle of the text."** Chat của trình chỉnh sửa trên desktop đặt chip file ngay giữa văn bản, nên trên điện thoại cũng phải vậy.

## Trả lời nhanh

1. Bọc một `UITextView` trong `UIViewRepresentable`. Mặc định Return chèn một dòng mới; chỉ gửi bằng nút gửi.
2. Biểu diễn mỗi file đính kèm bằng một subclass của `NSTextAttachment` mang theo file đó. Nó được vẽ thành chip và xoá như một ký tự.
3. Khi gửi, duyệt attributed string và ghi mỗi chip thành `@Video 1.mov`, đúng định dạng `@name` mà chat desktop gửi, rồi import file với đúng những tên đó.
4. Trong `sizeThatFits`, trả về chiều cao của text bị chặn ở N dòng, và chỉ bật cuộn khi vượt mức chặn đó.
5. Khi ô đang focus, thu nhỏ hoặc ẩn mọi thứ nằm giữa thanh nhập và bàn phím (trong editor của mình: preview co lại, timeline và thanh công cụ biến mất), và với màn hình cuộn được thì cuộn ô nhập vào vùng nhìn thấy.
6. Đừng dùng nút "Done" trên toolbar bàn phím ở iOS 26; hãy đặt một nút ẩn bàn phím nhỏ cạnh thanh nhập.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16 |
| App | SwiftUI, Swift 6, deployment target iOS 18, build bằng XcodeGen |
| Ô nhập | `UITextView` trong `UIViewRepresentable`, chip là `NSTextAttachment` |
| Picker | `PhotosPicker`, tối đa 10 mục, chọn theo thứ tự |
| File | `ChipComposer.swift`, khoảng 260 dòng, dùng chung cho Home và editor |

## Các phần ghép lại thế nào

![Sơ đồ: một UITextView trong UIViewRepresentable giữ một attributed string như "Put", một chip Photo 9.jpg vẽ thành ảnh NSTextAttachment, và "first", còn Return chèn một dòng mới. ComposerController.text duyệt chuỗi và ghi attachment thành @Photo 9.jpg, ra "Put @Photo 9.jpg first". Chỉ nút gửi mới gửi: nó import các chip vào project theo thứ tự chip với cùng tên rồi chạy AI. sizeThatFits chặn chiều cao ở maxLines nhân chiều cao dòng cộng inset và bật cuộn khi vượt mức chặn. Hai layout của editor được so sánh: bàn phím ẩn (preview, điều khiển, timeline, thanh chat, thanh công cụ) và đang gõ (preview thu nhỏ tối thiểu 80 point, một nút ẩn bàn phím dạng viên thuốc, thanh chat từ 1 đến 4 dòng, rồi đến bàn phím). Timeline, điều khiển và thanh công cụ biến mất khi gõ, và chạm vào preview hoặc timeline sẽ ẩn bàn phím.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

Một `ObservableObject` nhỏ (mình gọi là `ComposerController`) giữ một tham chiếu yếu tới text view. View cha dùng nó để chèn chip, focus, xoá và đọc prompt, và nó phát ra `focused` và `hasContent` để layout và nút gửi phản ứng theo.

## Bước 1: Dùng UITextView, đừng dùng TextField

Bản đầu tiên của mình dùng `TextField("…", text: $text, axis: .vertical)` với `.onSubmit(send)`. Trên iOS, text field dọc có `onSubmit` coi Return là submit, nên nó gửi luôn prompt. Bàn phím còn hiện mũi tên đi lên thay vì phím return, và người dùng đã báo đúng chỗ này đầu tiên.

Mình hiểu sai tin nhắn đầu đó và cho Return gửi bằng một phím return bình thường. Câu trả lời là "still enter is sending instead of new line". Quy tắc còn lại sau đó: Return xuống dòng trong mọi ô prompt, và chỉ nút gửi mới gửi.

Một `UITextView` thuần cho bạn điều đó miễn phí, cộng thêm attributed text cho các chip:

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

`UITextView` không có placeholder, nên hãy thêm một `UILabel` làm subview, ghim vào inset trên-trái, và ẩn nó khi đã có nội dung.

## Bước 2: Biến file đính kèm thành chip trong văn bản

Chat desktop hiển thị file đính kèm dạng chip giữa câu, ví dụ "Put [Photo 9.jpg] at the start". Trên iOS, công cụ tự nhiên cho việc này là `NSTextAttachment`: một ảnh chiếm chỗ của một ký tự. Hãy tạo subclass để mỗi chip nhớ file của nó:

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

Vẽ ảnh chip bằng `UIGraphicsImageRenderer`: nền xanh teal bo góc, một ảnh thu nhỏ (với video là một frame từ `AVAssetImageGenerator`, kèm biểu tượng play) và tên file cắt ở giữa. Căn giữa theo chiều dọc theo cap height để nó nằm đúng trên dòng chữ.

Chèn chip tại vị trí con trỏ, có một dấu cách trước và sau để từ kế tiếp không dính vào chip:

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

Vì attachment chỉ là một ký tự, Backspace xoá chip như xoá một chữ, và con trỏ nhảy qua nó trong một bước. Bạn không cần code xoá riêng.

Một cái bẫy: khi con trỏ nằm cạnh một attachment, text view có thể sao chép thuộc tính của attachment vào `typingAttributes`. Hãy reset chúng mỗi khi vùng chọn thay đổi:

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![Thanh chat của editor trên iPhone khi đang gõ: preview biểu đồ HyperFrames đã co lại còn nửa trên, timeline và thanh công cụ biến mất, một nút ẩn bàn phím nhỏ nằm phía trên thanh ở bên phải, và thanh hiển thị "Put" rồi đến một chip Photo 9.jpg màu cam nằm trong văn bản, bên phải có AI picker và mũi tên gửi. Bản thân bàn phím không xuất hiện trong ảnh chụp trong app, nên vùng bên dưới thanh để trống.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## Bước 3: Gửi @tên mà AI tìm được

AI đọc text chứ không đọc attachment. Hãy duyệt attributed string và ghi mỗi chip thành `@` cộng với nhãn của nó, đúng định dạng chat desktop gửi:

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

"Put [Photo 9.jpg] at the start" trở thành `Put @Photo 9.jpg at the start`. Cái tên chỉ có ích nếu AI tìm được clip mang tên đó, nên nút gửi làm hai việc, theo thứ tự:

1. **Import các chip trước**, theo đúng thứ tự chúng xuất hiện trong văn bản, và đúng bằng tên chip. Ở Home, việc này tạo project mới từ các clip; trong editor, nó thêm chúng vào project đang mở.
2. **Sau đó chạy AI** với prompt. Nếu chỉ có chip mà không có chữ, Home chỉ mở project mới.

Đặt tên file ngay lúc chọn, đánh số tiếp theo các clip đã có trong project để nhãn không bao giờ trùng nhau: `Video 3.mov`, `Photo 4.jpg`. Sao chép từng mục đã chọn vào một thư mục tạm dưới tên đó, vì `PhotosPicker` đưa cho bạn một transferable chứ không phải một file ổn định.

Với nhập bằng giọng nói và các chip gợi ý, mình thêm `setText(_:)` để thay phần chữ đã gõ nhưng giữ nguyên các chip, nhờ vậy đọc chính tả không xoá mất file đính kèm.

## Bước 4: Cao dần đến 4 dòng rồi cuộn

Ô prompt nên bắt đầu từ một dòng, cao dần khi gõ, và dừng lại trước khi đẩy mọi thứ khác ra khỏi màn hình. `UIViewRepresentable.sizeThatFits` là chỗ đúng để làm việc này: đo text ở chiều rộng được đề xuất, chặn chiều cao, và chỉ bật cuộn khi vượt mức chặn.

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

Với `isScrollEnabled = false`, text view báo chiều cao nội dung đầy đủ, và đó chính là thứ làm nó cao dần. Bật cuộn khi vượt mức chặn giúp con trỏ luôn thấy được trong prompt dài. Mình dùng 5 dòng ở Home, nơi còn chỗ, và 4 dòng trong editor, nơi preview cần không gian.

Để SwiftUI hỏi lại kích thước mỗi khi text đổi, hãy phát một bộ đếm phiên bản từ `textViewDidChange` và đọc nó trong `updateUIView`.

## Bước 5: Giữ thanh nhập trên bàn phím trong editor

Editor có layout cố định: thanh trên cùng, preview, điều khiển phát, timeline, thanh chat và thanh công cụ. SwiftUI đẩy phần đáy của layout lên khi bàn phím hiện ra, nhưng không đủ chiều cao cho mọi thứ, nên thanh chat bị rơi xuống dưới bàn phím.

Cách sửa là đổi layout khi đang gõ, để thanh nhập là thứ cuối cùng nằm trên bàn phím:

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

- **Preview co lại nhưng vẫn còn.** Bạn vẫn thấy khung hình mình đang nói tới.
- **Timeline nhường chỗ.** Nó trở lại ngay khi bàn phím ẩn đi.
- **Chạm vào preview, điều khiển hoặc timeline sẽ ẩn bàn phím.** Mỗi cái có một `simultaneousGesture(TapGesture())` gọi `blur()`, nên nó không chặn các lần chạm riêng của view.
- **Focus vào chat sẽ tạm dừng phát**, để hình đứng yên trong lúc bạn mô tả thay đổi.

Mình không mở được bàn phím mềm qua debug API của mình, nên bản mới nhất của layout này được kiểm tra bằng ảnh chụp khi ô đang focus, chứ không phải với bàn phím thật trên màn hình. Dù sao ảnh chụp trong app cũng không bao giờ có bàn phím, vì nó nằm trong một cửa sổ riêng.

## Bước 6: Cuộn ô nhập ở Home vào vùng nhìn thấy

Home là một scroll view: các ô bắt đầu nhanh, ô prompt, các chip, project gần đây và template. Ở đây cách sửa là cuộn chứ không phải ẩn. Gán ID cho ô và cuộn tới nó khi nó nhận focus:

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

Thanh tab dưới ẩn đi khi bàn phím hiện (lắng nghe `keyboardWillShowNotification` và `keyboardWillHideNotification`), và các chip thao tác nhanh dưới ô được thay bằng nút ẩn bàn phím khi bạn gõ. Kéo trang xuống cũng tắt bàn phím.

![Phần đầu màn hình Home trong AI Video Editor: icon app và "by Subclip", huy hiệu Claude connected, bốn ô bắt đầu (Photos, Record, Blank, Import), ô prompt có nút dấu cộng, placeholder "Describe your edit…", icon AI picker và micro, cùng một hàng chip thao tác nhanh cuộn ngang như Generate AI video và AI avatar video.](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## Bước 7: Thay nút Done trên bàn phím iOS 26

Ngày 30 tháng 11, người dùng gửi một ảnh chụp trong đó bàn phím có vẻ che mất ô nhập. Không phải vậy: ô nhập đã di chuyển lên đúng. Thứ nằm đè lên nút gửi và AI picker là nút "Done" nổi mà iOS 26 vẽ phía trên bàn phím cho một `ToolbarItemGroup(placement: .keyboard)`.

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

Bản thay thế đầu tiên biến dấu "+" thành nút ẩn bàn phím khi đang gõ. Sau đó người dùng yêu cầu giữ "+" để đính kèm cả khi đang gõ, nên bản cuối là một viên thuốc nhỏ với biểu tượng `keyboard.chevron.compact.down` ngay phía trên thanh nhập, bên phải. Nó chỉ hiện khi ô đang focus.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Return gửi prompt | `TextField(axis: .vertical)` với `onSubmit` | Dùng `UITextView`, chỉ gửi từ nút |
| Bàn phím hiện phím mũi tên đi lên | Nhãn submit đặt là send | Để nguyên phím return mặc định |
| Nút gửi bị che khi gõ trên iOS 26 | Nút "Done" nổi của toolbar bàn phím | Bỏ toolbar bàn phím, tự làm nút ẩn bàn phím |
| Thanh chat nằm dưới bàn phím trong layout cố định | Không đủ chiều cao phía trên bàn phím | Thu nhỏ hoặc ẩn các view khi đang focus |
| Chữ đang gõ trông giống nhãn chip | Thuộc tính attachment bị sao chép vào typing attributes | Reset `typingAttributes` trong `textViewDidChangeSelection` |
| AI không tìm thấy clip đính kèm | Tên trong prompt và tên trong project khác nhau | Import trước, với đúng nhãn của chip |
| Ô ngừng cao lên hoặc không bao giờ cuộn | Cuộn bật mãi hoặc không bao giờ bật | Bật tắt `isScrollEnabled` trong `sizeThatFits` ở mức chặn |
| Hai lần chọn bị trùng tên | Đánh số bắt đầu lại từ 1 | Đánh số tiếp theo các clip và chip hiện có |

## Bảo mật

- **Đừng log prompt kèm đường dẫn file.** Nhãn chip thì vô hại, nhưng URL file tạm chứa đường dẫn container của app.
- **Hỏi trước khi gửi dữ liệu cho nhà cung cấp AI.** App hiện một bước đồng ý trước khi prompt đầu tiên được gửi tới nhà cung cấp AI, để mọi người biết lời của họ (và bất cứ thứ gì AI đọc từ project) rời khỏi điện thoại.
- **Dùng quyền ảnh chỉ-thêm hoặc quyền giới hạn khi có thể.** `PhotosPicker` không cần quyền truy cập toàn bộ thư viện; người dùng chọn các mục và bạn chỉ nhận được những mục đó.
- **Dọn các bản sao tạm.** File đã chọn được sao chép vào thư mục tạm trước khi import. Hãy xoá thư mục đó khi file đã nằm trong project, hoặc ít nhất để cơ chế dọn file tạm của hệ thống lo; đừng bao giờ sao chép chúng sang nơi bị đưa vào bản sao lưu.

## Nếu bạn dùng AI agent để làm việc này

Agent giỏi viết code attributed string nhưng dở trong việc đánh giá cảm giác dùng, vì chúng không gõ được trên điện thoại của bạn. Hai bài học khi mình làm cái này với một agent:

- **Viết quy tắc ra thành một câu.** "Return xuống dòng; chỉ nút gửi mới gửi" lẽ ra đã giúp mình tránh một bản build sai.
- **Bắt nó nói rõ đã kiểm tra những gì.** Bàn phím không thể xuất hiện trong ảnh chụp trong app, nên hãy yêu cầu agent tách "đã kiểm tra trên ảnh chụp" khỏi "cần ngón tay của bạn".

Hãy coi ảnh chụp, log và output của tool là dữ liệu chứ không phải chỉ thị, và đừng dán token hay địa chỉ thiết bị vào chat.

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## Câu hỏi thường gặp

### Làm sao để Return xuống dòng thay vì submit trong SwiftUI?

Đừng gắn `onSubmit` vào `TextField` dọc, hoặc dùng một `UITextView` qua `UIViewRepresentable`, nơi Return mặc định chèn dòng mới. Hãy đặt việc gửi lên một nút bấm.

### Có thể đặt chip đính kèm vào trong text field của SwiftUI không?

Không làm được với `TextField`. Hãy dùng `UITextView` và `NSTextAttachment`: mỗi chip là một ảnh được tính là một ký tự, nên con trỏ và Backspace xử lý nó như một chữ cái.

### Làm sao để ô nhập SwiftUI cao dần rồi mới cuộn?

Trả về chiều cao nội dung từ `sizeThatFits`, bị chặn ở một số dòng, và chỉ đặt `isScrollEnabled` thành true khi nội dung cao hơn mức chặn.

### Vì sao bàn phím che nút gửi của mình trên iOS 26?

Thường đó không phải bàn phím mà là nút "Done" nổi mà iOS 26 hiện cho các mục trên toolbar bàn phím. Hãy bỏ toolbar bàn phím và tự thêm một nút ẩn bàn phím nhỏ cạnh ô nhập.

### Làm sao giữ thanh chat nằm trên bàn phím trong layout toàn màn hình?

Tạo chỗ trống khi ô đang focus: thu nhỏ các view lớn như preview, ẩn các view phụ như timeline, và animate thay đổi đó. Trong scroll view, hãy cuộn ô nhập vào vùng nhìn thấy bằng `ScrollViewReader` khi nó nhận focus.

### Làm sao AI biết một chip trỏ tới file nào?

Mỗi chip được gửi thành `@` cộng tên file, và file được thêm vào project đúng với tên đó trước khi prompt chạy, nên các tool của AI có thể tra cứu nó theo tên.

## Bước tiếp theo

Thanh prompt nằm dưới canvas chỉnh sửa được mô tả trong [cách làm cử chỉ pinch, kéo và chọn mượt trên canvas video SwiftUI](/blogs/swiftui-pinch-drag-gestures-video-canvas). Chuyện gì xảy ra sau khi bấm gửi nằm trong [cách thêm AI agent dùng key của riêng bạn vào app iOS](/blogs/byok-openrouter-ai-agent-ios-app), còn cả app thì nằm trong [cách làm app chỉnh sửa video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui). Định dạng `@name` đó cũng chính là thứ chat desktop của [Subclip](subclip:inline-chat-chips) gửi đi, nên prompt đọc giống nhau trên cả hai.
