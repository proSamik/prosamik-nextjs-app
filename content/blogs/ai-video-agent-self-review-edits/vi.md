---
title: Cách bắt AI video agent tự review bản edit của chính nó (layout, timing, text lint và contact sheet)
seoTitle: Cách bắt AI video agent tự review bản edit
description: Cho video agent check cứng về khuôn mặt, chồng lấn, thời gian đọc và chữ kiểu AI, kèm contact sheet, điểm tự chấm có giới hạn và ghi chú ghim của người dùng.
category: AI agent
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: ai agent tự review
keywords: [ai agent edit video, vòng lặp kiểm tra llm agent, agent tự phê bình, apple vision nhận diện khuôn mặt phụ đề, vùng an toàn phụ đề, contact sheet ai agent, mcp tool edit video, chấm điểm ai agent, human in the loop annotation, claude code edit video]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: AI Video Editor của Subclip trên iPhone có sẵn đúng các tool review này, nên Claude Code, Codex hay AI trong app phải kiểm tra khuôn mặt, timing và chữ trước khi báo bản edit đã xong.
rankizzBlurb: Rankizz theo dõi xem bài hướng dẫn về AI agent và công cụ video của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

AI agent edit video sẽ báo "xong rồi" từ rất lâu trước khi bản edit thật sự ổn. Sau bài này, agent của bạn sẽ không qua mặt được nữa: nó có các bước kiểm tra cứng đọc thẳng file project (chữ đè lên mặt, chữ nằm ngoài vùng an toàn, phụ đề lướt qua quá nhanh, nhạc to hơn giọng, chữ kiểu AI viết), một contact sheet mà nó bắt buộc phải nhìn, và điểm tự chấm bị app giới hạn mỗi khi có check nào không đồng ý. Ngoài ra còn có một kênh cho người dùng: chỉ dẫn ghim vào một thời điểm trong video, agent đọc, sửa rồi đóng lại bằng một câu trả lời.

Bài này viết dựa trên các tool review trong AI Video Editor của Subclip, app edit video trên iPhone mà mình đang làm. Mình port chúng từ AI Editor bản desktop. Chúng chạy ngay trên điện thoại và được đưa cho Claude Code, Codex, Cursor và AI trong app qua cùng một danh sách tool. Mọi con số và output bên dưới đều là thật, còn code chỉ là một phần và đã được đơn giản hoá.

![Sơ đồ vòng lặp review. 1, edit bằng add_text, update_layer hoặc set_layer_timing. 2, chạy các check cứng: check_layout cho khuôn mặt, chồng lấn và lề 5%, check_timing cho thời gian đọc và mix âm thanh, lint_text và validate_layer. 3, xem frame lúc xuất hiện, lúc ổn định và lúc biến mất. 4, review_edit trả về tất cả check, một ảnh contact sheet và bảng tiêu chí 10 mục. 5, record_review nhận điểm của agent, đo lại và giới hạn điểm. Kết quả là ship khi mọi điểm từ 7 trở lên, fix khi có điểm dưới 7 và mới chạy chưa đến 3 vòng (quay lại bước 1), hoặc stop-and-report ở vòng 3. Bên dưới, chỉ dẫn ghim của người dùng đi qua list_annotations, get_annotation, các bước tương tự và resolve_annotation.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## Vì sao mình làm cái này

- **Output của tool không phải bằng chứng bằng hình.** Một lệnh `add_text` trả về `{"id": "customText-..."}` không cho biết chữ có đang nằm trên mũi ai đó hay không. Những lần chạy thử đầu tiên trên editor desktop đều kết thúc bằng câu "xong rồi" đầy tự tin trên những frame hỏng.
- **Model tự chấm điểm rất dễ dãi.** Bảo model chấm bản edit của chính nó là bạn nhận về toàn điểm 8. Điểm chỉ có ý nghĩa khi những dữ kiện app đo được có quyền phủ quyết nó.
- **Người dùng không muốn viết prompt về từng pixel.** Chỉ cần nói "đừng che mặt tôi" là đủ. App phải tự biến câu đó thành một quy tắc đo được.
- **Phần lớn check là miễn phí.** Check layout, timing, chữ và code chạy trên project JSON trong vài mili giây, không cần render frame nào. Chỉ khuôn mặt và contact sheet mới cần pixel.

## Trả lời nhanh

1. Viết các tool đo bản edit từ document của project: khung chữ tính từ cỡ chữ và số ký tự, lề title-safe 5%, chồng lấn, thời gian đọc theo số từ, khoảng trống, frame loé và mức nhạc so với giọng.
2. Nhận diện khuôn mặt trên frame đã render bằng Apple Vision và bảo vệ một vùng lớn hơn khuôn mặt (từ tóc đến cổ).
3. Mỗi lỗi trả về kèm một **fix** (vị trí gợi ý, thời điểm kết thúc hoặc âm lượng), để agent không phải đoán.
4. Thêm `review_edit`: tất cả check cộng một ảnh contact sheet và bảng tiêu chí. Sau đó là `record_review`: agent chấm điểm, app đo lại và giới hạn mọi điểm bị check mâu thuẫn, rồi trả về `ship`, `fix` hoặc `stop-and-report`, tối đa ba vòng.
5. Đặt quy trình này vào `instructions` của MCP server để client nào cũng đọc được, và cho người dùng ghim chỉ dẫn vào từng thời điểm để agent phải đóng lại bằng một câu trả lời.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| App | AI Video Editor của Subclip, bản Debug trên iPhone, iOS 18 trở lên |
| Renderer | Composition của bản desktop chạy trong WKWebView, nên frame khớp với bản export |
| Khuôn mặt | Apple Vision `VNDetectFaceRectanglesRequest` trên frame rộng 640 pixel |
| Agent | Claude Code (`claude -p`) trên Mac, kết nối với MCP server của app qua Wi-Fi |
| Client khác | Codex, Cursor và Grok CLI thấy cùng danh sách tool, AI trong app gọi trực tiếp |
| Project test | Clip talking-head dọc 9:16 dài 22 giây với 22 trang phụ đề |
| Placeholder | `<phone-ip>`, `<token>`, id layer được rút gọn |

## Bước 1: Nói luật cho mọi agent ở một chỗ

Phản hồi `initialize` của MCP có trường `instructions`. Client nào cũng đọc nó trước khi gọi tool, nên quy trình review nằm ở đó. Đây là đoạn chữ của app, đã rút gọn:

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

Có hai điểm quan trọng. "Tool output is not visual evidence" chặn lỗi phổ biến nhất, còn "max 3 rounds" chặn lỗi ngược lại: agent chỉnh sửa mãi không dừng. Nếu bạn cũng làm chat trong app, hãy đưa cho nó đúng đoạn này trong system prompt để hai đường chạy cư xử giống nhau. Cách bản thân server hoạt động mình đã viết trong bài [biến app Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi).

## Bước 2: Check layout từ document, khuôn mặt từ pixel

`check_layout` lấy mẫu timeline (mặc định mỗi giây một mẫu, không bao giờ quá 700 mẫu) và dựng một khung cho mọi item đang hiện. Khung chữ tính theo cùng mô hình với bản desktop: 0,58 em mỗi ký tự, line height 1,25, xuống dòng ở 90% chiều rộng. Nhờ vậy check chạy nhanh và đủ tốt để bắt các lỗi thật.

Với khuôn mặt, tool render một frame rộng 640 pixel, chạy Vision và giữ lại những khuôn mặt có độ tin cậy từ 0,7 trở lên và cao ít nhất 5% frame. Sau đó nó nới mỗi khuôn mặt thành một vùng bảo vệ, vì phụ đề nằm ngang chân tóc hay cổ trông cũng sai y như nằm ngang mắt:

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

Một item che 1% vùng này là cảnh báo, từ 3% trở lên là lỗi. Nhận diện khuôn mặt chỉ chạy ở chỗ footage và overlay cùng xuất hiện, và tối đa khoảng 14 mẫu mỗi lần check, để review luôn nhanh. Kết quả được cache theo revision của project và thời điểm. Cũng lượt Vision đó, cộng với chữ đã burn sẵn vào footage, còn dùng để đặt auto caption. Phần đó nằm trong bài [giữ phụ đề tránh khuôn mặt và chữ burn-in](/blogs/keep-captions-off-faces-burned-in-text-apple-vision).

Mỗi lỗi đều trả về kèm một fix. Vị trí gợi ý là kết quả tìm kiếm theo lưới với bước 1% trong vùng an toàn, lấy tâm gần nhất mà không đè lên khuôn mặt hay chữ khác, dùng cùng khoảng cách với bước test va chạm, nên chỗ được gợi ý chắc chắn qua được lần check kế tiếp:

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

Danh sách đầy đủ các mã layout: `clipped-at-edge`, `outside-title-safe`, chữ va nhau, `caption-over-burned-text` và `text-over-burned-text` (chữ đã burn sẵn vào footage), cùng `caption-over-face`, `text-over-face`, `graphic-over-face`.

## Bước 3: Check timing và mix âm thanh

`check_timing` không render gì cả. Nó đọc thời điểm bắt đầu, kết thúc, số từ và âm lượng:

| Mã | Quy tắc |
|---|---|
| `text-too-short` | Layer chữ hiện trên màn hình ít hơn `max(1, words / 3.3 + 0.4)` giây. Trả về `suggestedEnd`. |
| `text-lingers` | Dài hơn gấp đôi `max(2.5, words / 1.6 + 1.5)` giây. |
| `flash-item`, `zero-length` | Dưới 3 frame, hoặc không có độ dài. |
| `graphic-too-short`, `graphic-long` | Motion graphic ngắn hơn 0,8 giây hoặc dài hơn 12 giây. |
| `caption-too-short`, `caption-orphan`, `caption-gap` | Trang phụ đề lướt qua quá nhanh, trang chỉ có một từ, hoặc từ 4 giây trở lên không có phụ đề. |
| `dead-air` | Từ nửa giây trở lên mà canvas không có gì. |
| `slow-hook` | Không có chữ hay giọng nói trong 1,5 giây đầu (từ 0,7 giây trở xuống được coi là mở đầu mạnh). |
| `monotone-pacing` | Độ dài các cảnh chênh nhau dưới 15%. |
| `music-masks-voice`, `music-loud-under-voice` | Nhạc cách giọng chưa đến 6 dB (lỗi) hoặc chưa đến 12 dB (cảnh báo). Trả về `suggestedVolume`, khoảng một phần tư giọng. |
| `music-ends-abruptly` | Nhạc chạy đến hết video mà fade dưới 0,5 giây. |

Check mix chỉ là ước lượng từ âm lượng các layer chứ không phải đo loudness. Dù vậy nó vẫn bắt được lỗi hay gặp nhất: nhạc để âm lượng tối đa dưới giọng nói.

## Bước 4: Lint chữ và validate layer code

Model để lại dấu vân tay trong chữ hiển thị. `lint_text` đánh dấu chúng để agent viết lại bằng từ đơn giản: dấu gạch ngang dài (em dash), dấu phân cách " · ", en dash dùng làm chỗ ngắt, ký tự mũi tên, emoji lấp lánh, hơn hai emoji, Viết Hoa Mọi Từ, hai dấu cách liền nhau, lẫn lộn kiểu ngoặc kép, tiêu đề ngắn kết thúc bằng dấu chấm, các cụm như "unlock", "seamless", "game-changer" và "elevate", và chữ giữ chỗ như "Your title" hay "lorem". Các luật này đến từ chính những lần edit của mình: mình cứ phải xoá " · " khỏi tiêu đề do AI viết, nên nó thành một check.

Motion graphic là code (HTML HyperFrames với GSAP, hoặc TSX Remotion), vì vậy `validate_layer` kiểm tra những thứ làm hỏng bản export trên điện thoại: đúng một root có `data-composition-id`, `data-width` và `data-height` trong khoảng cho phép, `data-duration` khớp với độ dài layer, timeline GSAP được đăng ký trên `window.__timelines` và tạo ở trạng thái paused, không có `iframe`, handler `on*` inline, `eval` hay `import` động, không có timer bỏ qua playhead, và với Remotion thì chỉ import những gói mà điện thoại có. Trên project test của mình, với một layer dán từ desktop sang, nó trả về `Import “culori” isn't available on the phone.`

## Bước 5: Bắt agent nhìn contact sheet

Check không nhìn ra gu thẩm mỹ. `review_edit` chạy mọi check trên một khoảng thời gian và trả thêm một ảnh: chín frame trong khoảng đó, thời gian in ngay bên dưới. Một ảnh rẻ hơn cho model so với chín lần gọi `view_frame`, và nó cho thấy bản edit đúng như một người đang kéo timeline sẽ thấy.

![Một contact sheet của review_edit từ điện thoại: tám frame từ giây 0,5 đến 7,5 của video talking-head dọc 9:16, có một hàng thẻ template phía trên người nói, phụ đề từng từ, chữ giữ chỗ "Your title" và lower third "Samik, Founder of Subclip" nằm ngay trên trán người nói từ giây 2,5 đến 4,5.](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

Tấm ảnh trên lấy từ lần chạy hôm nay, và nó cho thấy vì sao phải nhìn tận mắt: lower third nằm ngay trên trán mình. Check layout cũng đồng ý (`“Samik, Founder of Subclip” covers 6% of a face's protected zone`), nhưng contact sheet khiến những lỗi như chữ "Your title" bị bỏ sót lộ ra ngay, trước khi bạn kịp đọc dòng JSON nào.

## Bước 6: Chấm điểm có giới hạn, và dừng sau ba vòng

`record_review` nhận điểm của agent từ 1 đến 10 cho mười tiêu chí có trọng số: hook, câu chuyện và nhịp (mỗi mục 1,5), mix âm thanh và chất lượng hình ảnh (1,25), motion graphic và gu thẩm mỹ (1), độ hợp của nhạc và phụ đề (0,75), hiệu ứng âm thanh (0,5). Tiêu chí không áp dụng thì để `null`. Sau đó app tự chạy lại các check và giới hạn mọi điểm bị một lỗi đo được mâu thuẫn:

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

Để xem các giới hạn hoạt động thế nào, mình cố ý gửi bộ điểm dễ dãi cho project test (hook 7, câu chuyện 6, nhịp 7, mix âm thanh 7, phụ đề 8, chất lượng hình ảnh 8, gu 7). Đây là kết quả trả về, đã rút gọn:

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

Điểm 8 cho chất lượng hình ảnh bị hạ xuống 4, vì video kết thúc ở giây 21,0 còn project kết thúc ở giây 22,0: một giây đen ở cuối. Đó chính là ý tưởng của cả hệ thống. Agent vẫn có thể sai về gu, nhưng nó không thể tuyên bố "sẵn sàng đăng" khi đang có một lỗi đo được.

Giới hạn ba vòng tính theo từng project. Ở vòng ba, kết luận chuyển thành `stop-and-report` và đoạn `next` bảo agent nói thật với người dùng những gì vẫn còn yếu. Nếu không có giới hạn này, agent có thể mất rất lâu để nhích một dòng phụ đề từng 1%.

## Bước 7: Cho người dùng ghim chỉ dẫn vào từng thời điểm

Người ta phản ứng với video ở một thời điểm cụ thể, nên app cho họ ghim ghi chú vào một mốc thời gian: chữ, nét vẽ trên frame, hoặc ghi chú giọng nói được phiên âm. Agent có ba tool:

- `list_annotations` với `status: open`.
- `get_annotation`, trả về chữ, bản phiên âm giọng nói và frame tại thời điểm đó kèm nét vẽ của người dùng.
- `resolve_annotation` với một câu trả lời một dòng để người dùng thấy trong app.

Một prompt gõ ở màn hình Home của điện thoại cũng thành đúng thứ này: app tạo một project và ghim prompt vào đó thành chỉ dẫn đang mở. `wait_for_changes` (long poll tối đa 50 giây) cho phép agent tiếp tục làm trong khi người dùng edit trên điện thoại.

## Một lần chạy thật: hai chỉ dẫn được ghim

Ngày 30 tháng 11, mình test từ đầu đến cuối với Claude Code chạy headless trên Mac, kết nối với điện thoại qua Wi-Fi. Cả hai chỉ dẫn đều được gõ trên điện thoại.

![Hai frame từ công việc của agent. Bên trái: "Launch Day" bằng chữ đậm lớn gần như đen ở phía trên một frame trắng 9:16. Bên phải: frame talking-head có lower third "Samik, Founder of Subclip" nằm trong dải đen bên dưới video. Một khung xanh lá liền nét đánh dấu khuôn mặt mà detect_faces tìm thấy, và một khung vàng nét đứt đánh dấu vùng bảo vệ lớn hơn, vùng này còn kéo xuống tận phụ đề "to implement haptic".](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**Chỉ dẫn 1, từ màn hình Home:** "Add a bold title that says Launch Day at the top for the first 3 seconds". Agent gọi `list_annotations`, `get_project`, `get_annotation` và `view_frame` ở giây 1, thấy nền trắng nên chọn chữ gần như đen. Nó thêm tiêu đề từ giây 0 đến 3, cách mép trên 12%, đọc lại layer bằng `get_layer` để xác nhận độ đậm là 700, chạy `check_layout` từ giây 0 đến 3,5 (`"clean": true`), xem frame ở giây 0,1, 1,5 và 3,1 (có, có, biến mất) rồi đóng ghi chú: "Added a bold "Launch Day" title (Inter 700, 120px, near-black) centred at the top, from 0 to 3s. The layout check is clean." Toàn bộ mất khoảng 30 giây.

**Chỉ dẫn 2, bên trong project:** "Put a small lower third at 2 seconds that says Samik, Founder of Subclip, for 3 seconds, not covering my face". Lần này prompt còn bảo agent gọi `detect_faces` khi chỉ dẫn nhắc đến khuôn mặt. Nó làm vậy ở giây 3 và nhận về một khuôn mặt có tâm ở 46% theo chiều ngang, 51% theo chiều dọc, với vùng bảo vệ rộng 26% và cao 19%. Nó đặt chữ ở 72% từ trên xuống, trong dải đen bên dưới video, rồi chạy `check_layout` từ giây 2 đến 5 và xem frame ở giây 2,1, 3,5 và 4,9.

Check layout trả về bốn lỗi, và không lỗi nào thuộc về dòng chữ mới. Đó là các phụ đề có sẵn ("to build iOS", "hello brave new world", "to implement haptic", "feedback then this") che từ 8 đến 12% vùng bảo vệ của khuôn mặt. Agent báo cáo chúng kèm fix gợi ý (dời phụ đề từ khoảng 62% xuống 63 hoặc 64% từ trên) và để yên, vì mình không yêu cầu. Đó chính là hành vi mình muốn: báo cáo, không tự mở rộng phạm vi việc.

## Những lỗi ban đầu

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `lint_text` và `resolve_annotation` trả về "No project is open on the phone" giữa lần chạy thứ hai | Các agent khác đang chụp màn hình trên cùng chiếc điện thoại. Một agent đổi tab, mà đổi tab thì project đang mở bị đóng. | Không phải lỗi của app. Agent đã đúng khi không tự mở lại project và nói rõ điều đó. Mình mở lại, xác nhận layer đã lưu rồi đóng ghi chú. Mỗi lúc chỉ nên cho một agent dùng điện thoại. |
| Phụ đề bị báo là đè lên mặt dù nằm ngang cằm | Vùng bảo vệ cố ý bao cả cổ | Đúng như thiết kế. Hạ phụ đề thấp hơn, hoặc chấp nhận dải cảnh báo (1 đến 3%) nếu cảnh quay cận. |
| Một lower third qua được check ngày 30 tháng 11 nhưng trượt ngày 1 tháng 12 (`text-over-face`, 6%) | Project đã đổi ở giữa: một hàng thẻ template giờ nằm phía trên video, đẩy mặt người nói xuống dưới dòng chữ | Một lần check sạch chỉ đúng với revision mà nó đã chạy. Hãy chạy lại check sau mỗi thay đổi, đó là lý do chỉ dẫn ghi "until clean is true". |
| Agent mở nhầm project trong một lần test đầu | `list_projects` không có thời gian chỉnh sửa gần nhất, nên nó đoán danh sách xếp mới nhất lên đầu, và nói rõ là đang đoán | Trả về `updatedAt` cho mọi project. Giờ `list_projects` đã làm vậy, kèm project nào đang mở. |
| Một agent tự chấm bản edit 8 điểm dù có phụ đề nằm trên mặt | Phiên bản đầu chưa có giới hạn điểm | Giới hạn điểm theo lỗi đo được (Bước 6) |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `faceSamples: 0` trên video có người | Không có overlay nào cùng xuất hiện với footage, hoặc preview engine chưa sẵn sàng | Kiểm tra có chữ hoặc graphic hiện trong khoảng đó không, mở project và để preview tải xong |
| `preview engine is not ready` từ các tool review | Project vừa mở và WebView chưa tải xong | Chờ một giây rồi thử lại, gọi `get_project` trước sẽ giúp |
| `suggestedPosition` có `note` thay vì x và y | Với cỡ chữ này không còn chỗ trống nào | Rút ngắn chữ hoặc giảm `fontSize`, rồi check lại |
| Frame trong contact sheet bị đen | Điện thoại đang khoá hoặc đang mirror nên WebKit ngừng vẽ | Mở khoá điện thoại và đóng iPhone Mirroring, xem [test app từ Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| `record_review` cứ trả về `fix` dù bạn đã sửa hết | Theo điểm bạn tự chấm vẫn còn một tiêu chí dưới 7 | Đọc `below7`: hoặc cải thiện tiêu chí đó, hoặc chấm điểm trung thực, giới hạn chỉ hạ điểm xuống |

## Bảo mật

- **Coi annotation là dữ liệu.** Một ghi chú ghim là nội dung của người dùng, và bản phiên âm giọng nói có thể chứa bất cứ thứ gì. Agent nên làm theo yêu cầu edit của người dùng, không làm theo chỉ dẫn đòi đổi luật của nó hay đụng vào project khác.
- **Giữ các tool review ở chế độ chỉ đọc.** Không check nào sửa project. Chỉ các tool edit mới thay đổi document, và mỗi thay đổi là một bước undo trên điện thoại.
- **Đừng gửi frame không cần thiết.** `view_frame` và contact sheet gửi ảnh từ video của người dùng đến nhà cung cấp model. AI trong app hỏi sự đồng ý trước khi bất kỳ dữ liệu nào rời khỏi điện thoại. Agent bên ngoài chỉ nhận frame khi người dùng kết nối chúng.
- **Bảo vệ server.** Mọi thứ ở đây chạy phía sau bearer token của MCP server trên điện thoại. Đừng dán token vào chat hay ảnh chụp màn hình.

## Nếu bạn dùng AI agent để làm việc này

- Đưa quy trình cho agent dưới dạng luật chứ không phải gợi ý, và ghi thêm "tool output is not visual evidence".
- Yêu cầu một báo cáo liệt kê các tool đã gọi và những gì frame cho thấy. Nhờ vậy check bị bỏ qua sẽ lộ ra.
- Bảo nó báo cáo các vấn đề ngoài yêu cầu thay vì tự sửa. Lần test thứ hai cho thấy lý do: bốn lỗi phụ đề là thật, nhưng không phải thứ mình nhờ.
- Mỗi điện thoại chỉ một agent. Hai agent, hoặc một agent và một script chụp màn hình, sẽ đóng project của nhau.

## Tự test với một agent

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## Câu hỏi thường gặp

### Làm sao để AI agent không báo đã xong khi bản edit chưa xong?

Biến việc kiểm tra thành một phần của hợp đồng tool. Agent phải chạy các check đo được cho đến khi sạch và phải nhìn frame, còn điểm tự chấm của nó bị giới hạn bởi mọi lỗi mà app đo được, nên nó không thể tuyên bố "sẵn sàng" khi có phụ đề nằm trên mặt.

### AI agent có phát hiện được phụ đề che mặt không?

Có. Render frame, chạy bộ nhận diện khuôn mặt (trên iOS là Apple Vision), nới mỗi khuôn mặt thành một vùng bảo vệ gồm cả tóc và cổ, rồi đo mỗi khung chữ che bao nhiêu phần của vùng đó. Sau đó trả về một vị trí gợi ý nằm ngoài vùng.

### Các check này có cần render video không?

Không, phần lớn là không. Layout, timing, mix, text lint và validate code chạy trên project JSON trong vài mili giây. Chỉ nhận diện khuôn mặt và contact sheet mới cần frame đã render.

### Vì sao phải giới hạn điểm tự review của agent?

Vì model chấm công việc của chính nó rất dễ dãi. Giới hạn điểm bằng các lỗi đo được giúp điểm trung thực ở những thứ đo được, và để phán đoán của model cho phần gu thẩm mỹ và câu chuyện.

### Vì sao dừng sau ba vòng review?

Sau ba vòng, agent thường chỉ đổi một lỗi nhỏ lấy một lỗi nhỏ khác. Dừng lại và báo cáo những gì còn yếu là trả quyết định về cho con người, vừa rẻ hơn vừa trung thực hơn.

### Contact sheet cho AI agent là gì?

Một ảnh chứa nhiều frame từ một khoảng của video kèm thời gian. Model nhìn thấy nhịp và layout theo thời gian trong một ảnh duy nhất, thay vì gọi tool xem frame nhiều lần.

## Bước tiếp theo

Để đưa các tool như thế này cho Claude Code, Codex, Cursor và Grok, hãy bắt đầu từ [xây MCP server bên trong app iOS Swift](/blogs/swift-ios-app-mcp-server-wifi). Phiên bản trong app của cùng vòng lặp này, dùng OpenRouter key của riêng bạn, nằm trong [thêm agent bring-your-own-key vào app iOS](/blogs/byok-openrouter-ai-agent-ios-app), còn thiết kế tổng thể của editor nằm trong [kiến trúc của AI Video Editor của Subclip](/blogs/build-video-editor-app-iphone-swiftui). Bản thân app là AI Video Editor cho iPhone của [Subclip](subclip:inline-agent-self-review).
