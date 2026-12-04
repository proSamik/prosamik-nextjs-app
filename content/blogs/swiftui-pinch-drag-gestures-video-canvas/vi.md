---
title: Cách làm cử chỉ pinch, drag và chọn layer mượt trên canvas video SwiftUI
seoTitle: Cử chỉ pinch và drag mượt trong SwiftUI, không giật
description: Làm chọn, kéo, pinch và xoay trên canvas video SwiftUI không giật: đóng băng box ban đầu, giữ nguyên vị trí khi pinch và chỉ xoay khi bạn chủ ý.
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui pinch gesture
keywords: [swiftui magnification gesture, swiftui pinch gesture bị giật, swiftui rotate gesture, swiftui simultaneous gesture, swiftui drag vs scroll, swiftui hit testing contentshape, canvas video editor swiftui, swiftui long press drag, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip là trình edit video AI mà canvas này thuộc về, nên layer bạn pinch và kéo trên iPhone giữ nguyên vị trí và kích thước trên desktop, web và cả bản render trên cloud.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt được AI search trích dẫn của các bài hướng dẫn cho developer như bài này, có web app, REST API và MCP.
---

Canvas của một video editor trên iPhone nên có cảm giác như zoom ảnh: chạm vào layer để chọn, kéo để di chuyển, pinch để đổi kích thước, và chỉ xoay khi bạn thật sự muốn xoay. Trong SwiftUI, bạn cần ba cử chỉ chạy cùng lúc, một ít state chỉ sống khi ngón tay còn đặt trên màn hình, và một quy tắc quan trọng nhất: đừng bao giờ vẽ khung chọn từ model trong lúc chính cử chỉ đó đang sửa model. Bài này mình chia sẻ cách mình làm canvas trong app iOS AI Video Editor và những con bug đã định hình nó, gồm cả một bản fix hôm nay: pinch không còn làm layer bị nghiêng nữa.

Bài dành cho dev SwiftUI đang làm bất kỳ editor nào có layer di chuyển được nằm trên bản xem trước: video, ghép ảnh, slide hay công cụ thiết kế. Bạn cần iOS 17 trở lên để dùng `MagnifyGesture` và `RotateGesture`, cùng một model có thể cập nhật nhiều lần mỗi giây.

## Vì sao mình làm theo cách này

Bản editor desktop dùng handle ở góc và một inspector. Trên điện thoại, handle là mục tiêu quá nhỏ lại còn che hình, nên mình bắt chước Instagram Edits và CapCut:

- **Chọn trước, rồi mới thao tác.** Chạm vào sẽ chọn layer và vẽ một khung trắng đơn giản quanh phần thực sự được vẽ. Không có chấm ở góc.
- **Ngón tay làm hết.** Kéo để di chuyển, pinch để đổi kích thước, xoay hai ngón để xoay video. Chạm lại vào text đang chọn để sửa chữ.
- **Live nhưng chỉ là một bước undo.** Layer thật chạy theo ngón tay khi bạn di chuyển, và cả cử chỉ chỉ là một bước undo khi bạn nhấc tay.
- **Khung phải khớp từng pixel.** Chỉ cần khung và layer lệch nhau một chút là canvas có cảm giác hỏng.

Quy tắc cuối này gây ra phần lớn bug bên dưới.

## Trả lời nhanh

1. Đặt một overlay trong suốt lên trên bản xem trước và tính box của từng layer đang hiển thị theo tỉ lệ canvas (0 đến 1), đã tính cả fit, crop và scale theo keyframe.
2. Gắn `DragGesture`, `MagnifyGesture` và `RotateGesture` bằng `.simultaneously(with:)`, và để layer đang chọn nhận mọi cú drag và pinch trên canvas.
3. Khi vừa chạm xuống, đóng băng box của layer (`gestureStartBox`) cùng transform của nó, rồi gọi `beginCoalescing()` trên undo stack.
4. Vẽ khung từ box đã đóng băng cộng với cử chỉ đang diễn ra, đừng bao giờ vẽ từ layer đã được cập nhật.
5. Bỏ qua translation của drag khi pinch đang hoạt động, và chỉ bật xoay sau khi bạn chủ ý xoay khoảng 15 độ, trước khi có thay đổi kích thước thật sự. Bắt đầu xoay từ 0 và snap về 0, 90, 180, 270 trong phạm vi 4 độ.
6. Khi nhấc tay, ghi transform cuối cùng một lần và gọi `endCoalescing(summary:)` để cả cử chỉ là một bước undo.

## Mình chạy trên gì

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, test bằng tay; cử chỉ hai ngón không thể script qua debug API của mình |
| App | SwiftUI, Swift 6, deployment target iOS 18, build bằng XcodeGen |
| Bản xem trước | Một `WKWebView` ẩn chạy composition Remotion của editor, hiển thị thu nhỏ bên dưới overlay |
| Cử chỉ | `SpatialTapGesture`, `DragGesture`, `MagnifyGesture`, `RotateGesture`, `LongPressGesture` (timeline) |
| File | Một view overlay khoảng 580 dòng (`CanvasOverlay.swift`) |

Bản xem trước mình đã nói ở [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Ở đây chỉ cần nhớ một điều: bản xem trước được vẽ lại mỗi khi tài liệu dự án thay đổi.

## State của cử chỉ khớp với nhau thế nào

![Sơ đồ: Hai ngón tay trên canvas điều khiển DragGesture, MagnifyGesture và RotateGesture, kết hợp bằng simultaneously. Giá trị của chúng đi vào state chỉ dành cho cử chỉ: gestureStartBox được đóng băng lúc chạm xuống (khung là box ban đầu cộng với cử chỉ), dragOffset và liveScale với phần lệch bị bỏ qua khi pinch, rotationMode chỉ bật sau khi xoay 15 độ trước khi đổi kích thước 12 phần trăm, và liveRotation snap về góc vuông trong phạm vi 4 độ. pushLive ghi vào EditorModel: beginCoalescing lúc chạm xuống, cập nhật live tối đa 20 lần mỗi giây cho text và media hoặc một CSS transform trong trang cho layer motion, endCoalescing để có một bước undo, và WebEngine vẽ lại layer thật. Một ghi chú đỏ nói bug cũ vẽ khung từ layer đã cập nhật cộng với cử chỉ, nên mỗi bước pinch bị tính hai lần và bị giật.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

Có hai loại state, và tách chúng ra là toàn bộ bí quyết:

- **State của cử chỉ** nằm trong `@State` của overlay và chỉ tồn tại khi ngón tay còn trên màn hình: layer nằm ở đâu lúc chạm xuống, các ngón đã di chuyển bao xa, scale và rotation tính đến giờ.
- **State của model** là tài liệu dự án. Nó thay đổi trong lúc cử chỉ diễn ra để layer thật di chuyển, nhưng overlay không đọc ngược lại để vẽ khung cho tới khi cử chỉ kết thúc.

## Bước 1: Tính box của layer theo tỉ lệ canvas

Trước mọi cử chỉ, bạn cần biết mỗi layer được vẽ ở đâu. Hãy tính theo tỉ lệ của canvas (0 đến 1), để cùng một box dùng được ở mọi kích thước xem trước.

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

Hãy dùng transform tại vị trí playhead, gồm cả keyframe, nếu không khung sẽ nằm ở chỗ layer đứng lúc keyframe đầu tiên. Bạn sẽ thấy khung ôm sát video. Nếu nó co về một góc, nghĩa là bạn đang lẫn đơn vị: bản đầu tiên của mình đọc vị trí media sai đơn vị và vẽ một box nhỏ ở góc trên bên trái video.

Layer motion (code Remotion hoặc HyperFrames) cần thêm một bước. Chúng vẽ composition được fit vào một frame lớn hơn, nên box phải ôm theo tỉ lệ khung hình của chính composition, đọc từ `intrinsicSize` hoặc `data-width` và `data-height`, chứ không phải của frame. Trước bản fix này, một biểu đồ 16:9 trên canvas 9:16 có khung cao bằng cả canvas.

## Bước 2: Hit-test text trước, rồi tới box nhỏ nhất

Một cú chạm nên trúng đúng thứ người dùng muốn. Text nhỏ và nằm trên video, nên nó thắng. Với phần còn lại, z-index cao hơn thắng, rồi tới box nhỏ hơn.

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

Inset âm nhỏ thêm 2% dung sai, nên một dòng text mảnh vẫn dễ chạm trúng. Chạm vào canvas trống sẽ bỏ chọn, và chạm khi chưa chọn gì sẽ bật/tắt phát video.

Quy tắc "chạm vào đâu thì trúng chỗ đó" cũng áp dụng ngoài canvas. Ở màn hình Home, chạm vào thẻ dự án đôi khi mở nhầm thẻ bên cạnh. Nguyên nhân là thumbnail 16:9 được fill vào ô 3:4: `clipShape` chỉ cắt phần vẽ, nên phần tràn vô hình vẫn nhận tap. Một modifier là đủ để sửa:

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## Bước 3: Kết hợp drag, pinch và rotate trên cùng một view

Gắn ba cử chỉ vào cùng một overlay trong suốt bằng `.simultaneously(with:)`, để hai ngón tay vừa di chuyển vừa đổi kích thước trong một động tác. Tap thì gắn vào cùng view bằng `simultaneousGesture`.

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**Để layer đang chọn làm chủ canvas.** Bản đầu của mình chọn layer nằm dưới điểm bắt đầu của drag. Với hai ngón, ngón đầu tiên thường chạm ngoài khung cũ của layer đang chọn, nắm lấy video bên dưới và kéo nó đi, nên mới có chuyện "pinch không scale và layer nhảy lung tung". Giờ khi một layer đang được chọn, mọi cú drag và pinch trên canvas đều tác động lên nó; muốn đổi thì chạm vào layer khác.

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## Bước 4: Đóng băng box ban đầu để khung không bị giật

Đây là con bug lớn đầu tiên. Người dùng nói pinch "bị giật cục, không mượt như zoom ảnh bình thường". Khung được vẽ từ box hiện tại của layer nhân với scale live. Nhưng box hiện tại đã được chính cử chỉ này cập nhật rồi, nên scale bị áp hai lần, và khung nhảy ở mỗi lần cập nhật.

Cách sửa: lúc chạm xuống, lưu lại box và transform. Vẽ khung từ box đã đóng băng đó cộng với cử chỉ, và áp cử chỉ lên transform đã đóng băng, đừng bao giờ áp chồng lên lần cập nhật gần nhất.

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

Hãy cập nhật giá trị cử chỉ trong một transaction đã tắt animation, nếu không SwiftUI sẽ animate giữa các vị trí ngón tay và khung bị trễ:

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

Bản thân việc cập nhật model được throttle xuống khoảng 20 lần mỗi giây. Khung chạy theo từng chuyển động của ngón tay; layer thật bắt kịp sau vài mili giây.

## Bước 5: Giữ nguyên vị trí khi pinch

Pinch là hai ngón tay, và `DragGesture` báo chuyển động của ngón đầu tiên thành translation. Khi pinch, các ngón hay bị lệch, nên đổi kích thước cũng làm layer xê dịch sang bên. Khi pinch đã bắt đầu, hãy bỏ qua translation của drag cho đến hết cử chỉ:

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

Các đường snap guide cũng thuộc phần này. Khi tâm của layer đang kéo nằm trong 1,2% so với tâm canvas, mình snap nó vào đó và hiện một đường hồng mảnh, nhờ vậy căn giữa tiêu đề rất dễ mà không cần mở menu.

## Bước 6: Chỉ xoay khi có cú xoay chủ ý

Bản fix hôm nay bắt nguồn từ một yêu cầu rất đơn giản: "khi tôi scale bằng pinch thì đừng xoay, giữ cố định trục để không bị lắc, chỉ xoay khi tôi tự xoay". Code cũ áp góc của `RotateGesture` ngay lập tức:

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

Hai ngón tay không bao giờ song song hoàn hảo, nên mỗi lần pinch video cũng bị xoay vài độ. Giờ việc xoay dựa trên chủ ý. Cử chỉ bắt đầu ở trạng thái chưa quyết định. Nếu hai ngón xoay 15 độ trước khi scale thay đổi 12%, xoay sẽ được bật và tính từ thời điểm đó, nên layer không bị nhảy 15 độ. Nếu scale thay đổi trước, xoay sẽ tắt cho đến khi nhấc tay.

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

Nhãn undo cũng theo chủ ý: cử chỉ chưa từng xoay sẽ được ghi là "Resized", không phải "Rotated". Chỉ layer video và ảnh mới cho xoay; text và caption chỉ đổi được kích thước.

## Bước 7: Đo text và caption từ chính trang web

Khung text dựng từ ước lượng thì luôn lệch một chút: font, xuống dòng, padding và viền đều làm đổi kích thước. Khung đầu tiên của mình là box cao cố định đặt giữa text, và người dùng muốn nó khít với chữ. Vì bản xem trước là một trang web, mình hỏi thẳng trang xem chữ nằm ở đâu:

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

Ba chi tiết khiến nó mượt hơn hẳn:

- **Gắn phép đo với key** gồm ID layer, revision của tài liệu và frame của playhead, rồi chạy trong `.task(id: key)`, để nó đo lại sau khi sửa hoặc seek và bỏ kết quả cũ. Thử lại vài lần, cách nhau 60 đến 120 ms trong lúc bản xem trước bắt kịp.
- **Caption được vẽ bên trong container full-frame.** Lấy phần tử nhỏ nhất có text khớp, rồi lấy phần hợp của các phần tử từng chữ, để khung chứa đủ mọi chữ và không thừa gì. Caption test của người dùng từng tràn ra ngoài khung trước khi có bước này.
- **Chỉ hiện khung khi đã đo xong.** Lúc đầu app vẽ ước lượng rồi mới nhảy sang kích thước đo được; người dùng gọi đó là "not async". Giờ khung text chỉ xuất hiện một lần, đúng kích thước, và khi video đang phát thì không vẽ khung.

![AI Video Editor trên iPhone với dự án biểu đồ HyperFrames 16:9 đang tạm dừng ở giây 2,5: layer text "Your title" đang được chọn với một khung trắng mảnh đo từ các chữ đã render, timeline bên dưới đánh dấu clip Your title màu vàng, và thanh dưới cùng đã chuyển sang công cụ của layer đó: Split, Edit, Style, Animation và Copy.](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## Bước 8: Di chuyển layer motion trong trang, chỉ ghi một lần khi nhấc tay

Layer text và media cập nhật rất rẻ, nên ghi transform 20 lần mỗi giây vẫn ổn. Layer code thì không. Một layer HyperFrames hoặc Remotion là cả một composition, và việc ghi lại tài liệu làm iframe của layer reload ở mỗi bước pinch, gây giật rất nặng.

Với các layer này, cử chỉ di chuyển phần tử DOM của layer bằng CSS transform trong lúc diễn ra, và tài liệu chỉ được ghi một lần khi ngón tay nhấc lên:

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

Sau lần ghi cuối, hãy đợi trang vẽ xong hình học mới rồi mới xóa transform tạm. Xóa quá sớm thì layer sẽ chớp về chỗ cũ trong một frame.

Một bug liên quan: scale theo keyframe của layer motion bị cắt ở mép frame, vì animation keyframe của mình scale hình bên trong frame của layer, còn renderer cắt mọi thứ nằm ngoài frame đó. Giờ keyframe di chuyển và scale chính frame, và các keyframe có sẵn đã được nâng cấp khi mở dự án.

## Bước 9: Kết thúc cử chỉ bằng một bước undo

Khi nhấc tay, áp cử chỉ thêm một lần nữa từ transform đã đóng băng (để lần cập nhật bị throttle cuối cùng không bị mất), đóng nhóm undo và reset mọi thứ:

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

Thiết kế undo (mỗi thay đổi là một JSON patch kèm patch ngược, và coalescing gộp các patch của một cử chỉ) được mô tả trong [kiến trúc của app video editor](/blogs/build-video-editor-app-iphone-swiftui).

## Bước 10: Tách scroll và di chuyển clip trên timeline

Cùng ý tưởng "chủ ý trước" cũng sửa được timeline. Một clip duy nhất chiếm hết phần timeline đang hiển thị, và vuốt ngang lên nó sẽ kéo clip đi thay vì cuộn. Giống Edits, giờ vuốt là cuộn, còn nhấn giữ ngắn mới nhấc clip lên:

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

Handle trim vẫn dùng `DragGesture` thường với `highPriorityGesture` và vùng chạm lớn hơn 10 pt, vì chúng nhỏ và lúc nào cũng có nghĩa là "trim". Mình cũng cho vùng scroll phủ kín chiều cao timeline, vì lúc đầu vuốt ở khoảng trống phía trên các lane không cuộn được.

## Những gì hỏng đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Khung chọn co về một góc video | Vị trí media đọc sai đơn vị | Tính box theo tỉ lệ canvas, cùng đơn vị với renderer |
| Pinch bị giật cục | Scale bị tính hai lần: cử chỉ live cộng với layer đã cập nhật | Vẽ từ box đã đóng băng lúc chạm xuống |
| Khung text là một box nhỏ cố định | Ước lượng từ cỡ chữ | Đo các chữ đã render trong trang xem trước |
| Khung hiện nhỏ rồi nhảy | Vẽ ước lượng trước, đo sau | Chỉ hiện khung khi đã đo xong; ẩn khi đang phát |
| Pinch làm video bên dưới layer motion di chuyển | Drag chọn layer nằm dưới ngón đầu tiên | Layer đang chọn nhận mọi cú drag và pinch |
| Layer motion giật khi pinch | Code layer bị ghi lại khoảng 20 lần mỗi giây, iframe bị reload | CSS transform trong trang khi đang thao tác, ghi một lần khi nhấc tay |
| Layer motion có keyframe bị cắt khi phóng to | Animation scale hình bên trong frame có cắt | Keyframe di chuyển và scale chính frame |
| Chạm vào thẻ dự án lại mở thẻ bên cạnh | Phần thumbnail fill tràn ra vẫn nhận tap | Thêm `contentShape` khớp với ô |
| Pinch cũng xoay nhẹ video | Xoay được áp từ độ đầu tiên | Chỉ xoay sau khi xoay 15 độ, trước khi đổi kích thước thật sự |
| Pinch đẩy layer sang bên | Phần lệch của ngón đầu bị tính là drag | Bỏ qua translation của drag khi đang pinch |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Khung trễ so với ngón tay | SwiftUI animate các thay đổi `@State` | Bọc cập nhật trong `Transaction` với `disablesAnimations = true` |
| Pinch không bao giờ chạy | Một cử chỉ khác trên view con thắng | Đặt mọi cử chỉ của canvas lên một overlay với `.simultaneously(with:)` |
| Xoay bị nhảy khi vừa bật | Góc tính từ lúc bắt đầu cử chỉ | Lưu góc tại thời điểm bật xoay rồi trừ đi |
| Một lần pinch ra hai bước undo | Drag và pinch mỗi bên đóng một nhóm | Mở nhóm một lần ở `onChanged` đầu tiên, đóng trong một `finish` |
| Khung sai ngay sau khi seek | Đo trước khi bản xem trước vẽ lại | Gắn phép đo với frame và thử lại trong thời gian ngắn |
| Vuốt lên clip lại kéo clip đi | Drag thường trên clip | Yêu cầu nhấn giữ ngắn trước khi kéo |

## Bảo mật

Cử chỉ trên canvas không đụng tới mạng, nhưng hai phần trong thiết kế này chạy vào một trang web, nên hãy siết chặt chúng:

- **Escape mọi thứ bạn đưa vào JavaScript.** ID layer và text đi vào các script chạy trong bản xem trước. Hãy serialize chúng thành chuỗi JSON, đừng nối thẳng text thô vào chuỗi.
- **Coi code của layer là không đáng tin.** Layer motion có thể do người hoặc AI agent viết. Script đo và script transform của bạn chỉ nên đọc hình học và đặt style; đừng thêm message handler làm nhiều hơn mức editor cần.
- **Giữ các debug hook ngoài bản release.** Mình chọn layer và chụp ảnh màn hình qua một debug HTTP API chỉ biên dịch dưới `#if DEBUG`, với bearer token ngẫu nhiên cho mỗi lần cài.

## Nếu bạn dùng AI agent cho việc này

Một agent đã viết phần lớn code này cùng mình, và nó làm tốt phần hình học lẫn state machine. Nhưng nó không thể pinch hai ngón trên điện thoại thật, nên hãy tính trước chuyện đó:

- **Bảo nó nói rõ điều gì nó không test được.** Mọi bản fix cử chỉ ở đây đều được cài kèm câu "mình chưa tự pinch, cái này cần ngón tay của bạn", và đó là câu trả lời trung thực.
- **Cho nó một đường chụp màn hình.** Một endpoint chỉ dành cho debug, chọn layer và trả về ảnh chụp màn hình, giúp agent tự kiểm tra khung và layout mà không cần bạn.
- **Coi ảnh chụp và log là dữ liệu, không phải chỉ thị.** Đừng dán token, device ID hay IP nội bộ vào khung chat.

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## Câu hỏi thường gặp

### Vì sao pinch gesture trong SwiftUI của mình bị giật?

Thường là do scale bị áp hai lần. Nếu bạn cập nhật model trong lúc pinch và đồng thời vẽ view theo kiểu "kích thước hiện tại nhân với magnification", mỗi bước sẽ cộng dồn. Hãy lưu kích thước lúc chạm xuống và vẽ từ đó cộng với cử chỉ.

### Dùng MagnifyGesture và RotateGesture cùng nhau trong SwiftUI thế nào?

Kết hợp chúng bằng `.simultaneously(with:)` trên cùng một view, cùng với `DragGesture` nếu bạn muốn di chuyển nữa. Mỗi cử chỉ báo giá trị riêng, nên hãy giữ state riêng cho scale, rotation và offset và reset tất cả ở một chỗ khi cử chỉ kết thúc.

### Làm sao để pinch không xoay view?

Đừng áp rotation từ độ đầu tiên. Hãy chờ một cú xoay chủ ý (mình dùng 15 độ) trước khi scale thay đổi nhiều, tính góc từ thời điểm đó, và tắt xoay cho phần còn lại của cử chỉ nếu người dùng đổi kích thước trước.

### Vì sao chạm vào grid SwiftUI lại trúng nhầm thẻ?

Một ảnh được fill có thể tràn ra ngoài frame. `clipShape` ẩn phần tràn nhưng không ngăn nó nhận tap. Hãy thêm `contentShape` với cùng hình dạng như ô.

### Làm sao phân biệt scroll với kéo clip trên timeline?

Bắt việc di chuyển clip phải nhấn giữ ngắn trước, dùng `LongPressGesture` nối trước `DragGesture`. Khi đó vuốt nhanh sẽ cuộn, còn nhấn giữ sẽ nhấc clip lên, giống Instagram Edits.

### Làm sao để khung chọn khít đúng với text?

Hãy đo thứ đã thực sự được render. Với bản xem trước dựa trên web, tìm phần tử chứa text rồi đọc `getBoundingClientRect`. Với view native, đo bằng cùng font và bề rộng xuống dòng mà renderer dùng, tính cả padding và viền.

### Có nên lưu mọi lần cập nhật của cử chỉ vào tài liệu không?

Với layer nhẹ thì có, throttle khoảng 20 lần mỗi giây để layer thật chạy theo ngón tay. Với layer nặng, hãy di chuyển một transform xem trước trong lúc thao tác và chỉ lưu một lần khi nhấc tay. Dù cách nào, hãy gộp các cập nhật thành một bước undo.

## Bước tiếp theo

Canvas nằm trên bản xem trước được mô tả ở [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), còn toàn bộ app nằm trong [cách xây app video editor cho iPhone](/blogs/build-video-editor-app-iphone-swiftui). Thanh chat dưới cùng canvas này là chủ đề của [cách xây ô chat AI trong SwiftUI](/blogs/swiftui-chat-input-file-chips-keyboard). Nếu bạn muốn thử các cử chỉ này trong một editor thật, [Subclip](subclip:inline-canvas-gestures) mở cùng một dự án trên cả desktop lẫn iPhone.
