---
title: Cách giữ caption tránh khuôn mặt và chữ burn-in bằng Apple Vision (và sửa từ nghe sai bằng kịch bản)
seoTitle: Caption tránh khuôn mặt và chữ burn-in bằng Vision
description: Đặt caption tự động tránh khuôn mặt và chữ có sẵn trong video bằng Apple Vision, kiểm tra bố cục và sửa lỗi nhận dạng giọng nói bằng cách đối chiếu kịch bản.
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: caption tự động tránh khuôn mặt
keywords: [vision framework nhận dạng chữ trong video, vndetectfacerectanglesrequest, vnrecognizetextrequest phụ đề burn-in, caption tự động ios swift, vị trí caption khuôn mặt, phát hiện phụ đề burn-in, đối chiếu transcript với kịch bản, lcs căn chỉnh transcript, sfspeechrecognizer nhận dạng sai, kiểm tra bố cục caption]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: AI Video Editor của Subclip đặt caption từng từ trên iPhone với đúng những bước kiểm tra này, dùng chung kiểu caption với trình chỉnh sửa Subclip trên desktop và web.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn cho developer như bài này xếp hạng ra sao và được AI search trích dẫn thế nào, có web app, REST API và MCP.
---

Để caption tự động không đè lên khuôn mặt và chữ đã có sẵn trong video, bạn chạy hai lượt Apple Vision trước khi tin vào vị trí caption. Đọc chữ trong các file video gốc bằng `VNRecognizeTextRequest` rồi dời dải caption ra xa chỗ đó. Sau đó tìm khuôn mặt trong khung hình đã render bằng `VNDetectFaceRectanglesRequest`, nới mỗi khuôn mặt thành vùng đầu và cổ, rồi đánh dấu mọi caption che vùng này. Còn với chính các từ: nếu bạn biết kịch bản, hãy đối chiếu kết quả của bộ nhận dạng giọng nói với nó, để caption hiện đúng điều định nói chứ không phải điều máy nghe được.

Đây là cách caption trong AI Video Editor của Subclip hoạt động trên iPhone, được viết lại từ những bug khiến mình phải thêm từng bước. Bài dành cho iOS developer đang làm caption tự động, phụ đề hay bất kỳ lớp chữ nào phủ lên video người nói trước camera.

## Vì sao mình làm cái này

- **Lần test thật đầu tiên đặt caption đè lên caption.** Clip mình thử đã có phụ đề burn sẵn vào hình, và caption mới nằm ngay trên đó, ở giây 12 và giây 25.
- **Khuôn mặt là chỗ mọi người nhìn vào.** Caption chắn ngang cằm hay miệng là lỗi bố cục phổ biến nhất trong video ngắn, và một AI agent chỉnh sửa project cũng mắc lỗi đó dễ như người.
- **Nhận dạng giọng nói hay nghe sai tên riêng.** "AI Video Editor by Subclip" trả về thành "May I video editor bicep clip", còn "280" thành "2 80". Nếu đã có kịch bản thì không cần hiện những lỗi này.

## Trả lời nhanh

1. Lấy khung hình từ **file nguồn** (không lấy từ khung đã render, vì trong đó có sẵn caption của bạn): cứ 2 giây một khung, tối đa 24 khung mỗi clip, rộng tối đa 720 px.
2. Chạy `VNRecognizeTextRequest` (`.fast`, không sửa lỗi theo ngôn ngữ, `minimumTextHeight = 0.02`). Giữ các khung có độ tin cậy ít nhất 0.4 và từ hai ký tự trở lên, đổi sang tọa độ canvas.
3. Chỉ phản ứng với chữ lặp lại trong ít nhất 25% số mẫu, rồi thử các dải caption ở 65%, 80%, 84%, 64%, 58%, 30% và 22% chiều cao, chọn dải ít va chạm nhất.
4. Sau khi ghi caption, render khung hình rộng 640 px, chạy `VNDetectFaceRectanglesRequest` (độ tin cậy ít nhất 0.7, chiều cao mặt ít nhất 5% khung hình), nới mỗi khuôn mặt thành vùng được bảo vệ, đánh dấu chỗ chồng lấn và gợi ý một chỗ trống.
5. Nếu biết kịch bản, căn các từ nhận dạng được với các từ trong kịch bản bằng longest common subsequence, giữ nguyên timing đã nhận dạng và chia thời gian của các từ không khớp cho những từ khớp ở hai bên.

## Mình chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| App | AI Video Editor của Subclip, SwiftUI, Swift 6 |
| Thiết bị | iPhone 16 cho các lần chạy caption bên dưới |
| Video test | Clip 44 giây có phụ đề burn-in và clip 21 giây người nói trước camera |
| Ảnh demo Vision | Ảnh thu nhỏ của các preset caption với creator do AI tạo, chạy trên Mac (Apple M2) với cùng các request |
| Code | `BurnedText.swift`, `Captions.swift`, `CaptionPresets.swift`, `EditReview.swift` |

## Hai lượt kiểm tra khớp với nhau thế nào

![Sơ đồ: các file video nguồn đi vào VNRecognizeTextRequest (fast, không sửa lỗi theo ngôn ngữ, chiều cao chữ tối thiểu 0.02, một khung mỗi 2 giây và tối đa 24 khung mỗi clip), cho ra các kết quả chữ burn-in với độ tin cậy ít nhất 0.4. clearCaptionY kiểm tra xem chữ có xuất hiện trong ít nhất 25% số mẫu không, rồi thử các dải caption ở 65, 80, 84, 64, 58, 30 và 22 phần trăm. Sau đó caption được ghi bằng một JSON patch kèm ghi chú giải thích việc dời chỗ. Riêng một khung hình đã render rộng 640 đi vào VNDetectFaceRectanglesRequest (độ tin cậy ít nhất 0.7, chiều cao mặt ít nhất 5%, vùng đầu và cổ được bảo vệ), và check_layout báo lỗi caption đè mặt và caption đè chữ burn-in, kèm một chỗ trống để dời tới.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

Hai lượt nhìn vào hai hình khác nhau là có chủ ý. Chữ burn-in lấy từ file gốc, vì khung hình đã render chứa sẵn caption mới của bạn và sẽ tìm ra chính chúng. Khuôn mặt lấy từ khung hình đã render, vì đó là thứ người xem thấy sau khi crop, zoom và xếp lớp.

## Bước 1: Lấy mẫu từ các clip nguồn

Với mỗi clip video trên timeline, đổi thời gian timeline sang thời gian nguồn (độ lệch bắt đầu và tốc độ phát), rồi lấy các khung nhỏ bằng `AVAssetImageGenerator`.

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

Chạy đoạn này trong `Task.detached`, ngoài main actor, và cache kết quả theo bố cục clip (id clip cộng thời điểm bắt đầu và kết thúc). Khóa cache rất quan trọng: caption bị đổi style và kiểm tra lại nhiều lần, còn hình nguồn thì không đổi trong lúc đó.

## Bước 2: Tìm chữ đã có sẵn trong hình

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

Có hai chi tiết làm mình vấp. `boundingBox` của Vision có gốc ở góc dưới bên trái, nên phải lật `y`. Và một clip ngang trong project dọc sẽ có viền đen, nên hãy đưa khung qua phép fit trước khi so với vị trí caption.

Mình chỉ cần các khung, không cần chữ, nên request chạy `.fast` và tắt sửa lỗi theo ngôn ngữ. Mình đã kiểm tra cái giá của việc đó trên mười ảnh thu nhỏ preset caption, mỗi ảnh là một creator do AI tạo, có caption burn-in và một huy hiệu nhỏ "Made with Subclip.app". Cùng cài đặt request, nhưng chạy trên Mac chứ không phải điện thoại:

| Mức | Chữ caption tìm được | Thời gian mỗi khung 720 x 1280 (M2, sau khi khởi động) | Kết quả đọc được |
| --- | --- | --- | --- |
| `.fast` | 6 trên 10 khung, thường chỉ được một phần dòng | khoảng 20 đến 27 ms | "(aptions", "feel b", "buading with" |
| `.accurate` | 10 trên 10 khung, đủ mọi dòng | khoảng 77 đến 152 ms | "captions", "feel boring", "building with" |

Vậy `.fast` bỏ sót vài dòng caption cách điệu khi chỉ xét một khung. App vẫn ổn vì nó lấy nhiều khung mỗi clip và chữ chỉ cần xuất hiện trong một phần tư số đó. Nếu bạn chỉ kiểm tra một khung, hoặc nguồn có caption chữ có chân mảnh, hãy dùng `.accurate`. Đây là thời gian trên Mac với ảnh tĩnh; mình chưa đo số liệu trên điện thoại cho bảng này.

## Bước 3: Dời dải caption ra khỏi chỗ đó

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` lấy từ style caption: cỡ chữ (quy đổi từ khổ tham chiếu rộng 1920 của player sang canvas), chiều cao dòng, hai dòng khi một trang chứa được hơn ba từ, cộng thêm padding. Khi dải caption bị dời, kết quả của tool nói cho người dùng biết lý do bằng một ghi chú dạng: "The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it."

![Hai khung hình creator do AI tạo với kết quả Vision được vẽ lên. Khung xanh lá là khuôn mặt tìm được, khung cam nét đứt là vùng đầu và cổ được bảo vệ, khung đỏ là chữ Vision tìm thấy ở chế độ fast, dải xanh dương nét đứt là vị trí caption mặc định ở 65 phần trăm, còn dải xanh dương đặc là nơi caption được dời tới. Bên trái, caption dời xuống 80 phần trăm, tránh khỏi chữ burn-in và khuôn mặt. Bên phải, caption dời lên 58 phần trăm, tránh chữ burn-in nhưng lại chạm vào phần dưới của vùng mặt.](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

Khung bên phải cho thấy giới hạn của bước này. `clearCaptionY` chỉ biết về chữ, nên ở khung đó nó chọn 58% và đặt dải caption vào phần dưới vùng mặt. Đó là lý do bước kiểm tra khuôn mặt ở Bước 4 là một lượt riêng, và vì sao các tool của agent chạy nó sau mỗi lần đổi caption.

## Bước 4: Đánh dấu caption đè lên khuôn mặt

Bước kiểm tra bố cục render các khung hình nơi overlay và footage cùng xuất hiện (tối đa khoảng 14 mẫu khuôn mặt mỗi lần kiểm tra để giữ tốc độ), tìm khuôn mặt và nới mỗi khuôn mặt thành vùng được bảo vệ.

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Hình chữ nhật khuôn mặt từ Vision phủ khoảng từ chân mày đến cằm. Người xem cũng đọc caption nằm trên tóc hoặc cổ là "đè lên mặt", nên vùng này thêm 40% phía trên, 22% mỗi bên và phần cổ phía dưới. Caption che 1% vùng này là cảnh báo, che 3% là lỗi.

Mỗi vấn đề đều kèm cách sửa: tìm theo lưới, mỗi bước 1%, trong vùng title-safe 5% để lấy tâm gần nhất mà không đè khuôn mặt và chữ khác. Có một bug ở đây đáng rút bài học. `suggest` đầu tiên của mình dùng padding nhỏ hơn phép thử va chạm, nên chỗ nó gợi ý lại trượt ngay lần kiểm tra kế tiếp. Hãy dùng cùng một khoảng đệm ở cả hai:

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

Với clip người nói 21 giây, caption cho ra 65 từ trong 17 trang, và bước kiểm tra bố cục trả về sạch: 22 mẫu, 10 mẫu khuôn mặt, không có vấn đề.

## Bước 5: Sửa từ nghe sai bằng cách đối chiếu kịch bản

Khi creator quay theo một kịch bản đã biết (teleprompter của app, hoặc text-to-speech), kịch bản là sự thật còn bộ nhận dạng chỉ là cái đồng hồ. Căn hai bên bằng longest common subsequence trên các từ đã chuẩn hóa, lấy timing từ các từ nhận dạng khớp, rồi rải các từ kịch bản không khớp lên khoảng trống.

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

Với "AI Video Editor by Subclip" bị nghe thành "May I video editor bicep clip", "video" và "editor" khớp và mang timing thật. "AI" lấp khoảng thời gian trước "video", còn "by Subclip" lấp khoảng thời gian bộ nhận dạng đã dùng cho "bicep clip". Caption hiện đúng từ ở đúng chỗ, và timing vẫn trung thực vì nó vẫn lấy từ âm thanh.

Bước chuẩn hóa không đọc số thành chữ, nên "280" không khớp với "2" và "80". Nó được coi là từ không khớp và nhận thời gian của hai từ kia, đúng như bạn muốn.

## Bước 6: Dùng style caption thật, đừng tự chế

Những caption đầu tiên ra rất nhỏ, và một style tự chế ban đầu làm các từ dính vào nhau ("Ifyou'resomeone"). Style đó dùng cỡ chữ lớn với khoảng cách chữ âm và rất sát. Thay vì tiếp tục chỉnh, mình dùng script xuất 12 preset caption của trình chỉnh sửa desktop (Bold Clean, Spotlight, Storyteller, Authority, Minimalist, Kinetic, One Word và vài cái khác) ra JSON, đóng gói font của chúng và áp dụng y hệt như desktop. Các bản render với preset này trên điện thoại cho khoảng cách giữa các từ bình thường.

Nếu làm giống vậy, hãy nhớ hai con số:

- **Cỡ chữ tính theo khổ tham chiếu rộng 1920.** Cỡ 130 tương đương khoảng 73 px trên canvas rộng 1080, nên hãy quy đổi trước khi đo chiều cao caption để đặt vị trí.
- **Số từ mỗi trang lấy từ preset.** Trang được ngắt ở cuối câu, ở quãng nghỉ trên 0.5 s và ở dấu phẩy, còn trang chỉ một từ thì gộp vào trang bên cạnh.

Các style nhấn mạnh từ khóa (ví dụ chữ nghiêng của Spotlight) lấy phần nhấn mạnh từ cùng endpoint AI caption mà desktop dùng. Khi không có kết nối, caption vẫn được thêm, chỉ là không có nhấn mạnh, và tool sẽ báo như vậy.

## Những gì hỏng lúc đầu

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Caption mới đè lên phụ đề có sẵn ở giây 12 và giây 25 | Việc đặt vị trí chỉ biết các lớp của chính project | Quét file nguồn bằng nhận dạng chữ của Vision, dời dải caption, đánh dấu chỗ chồng lấn |
| "May I video editor bicep clip" trong caption | Nhận dạng giọng nói nghe sai tên sản phẩm | Căn theo kịch bản đã biết bằng LCS |
| Caption nhỏ và trơn | Project mới chưa đặt style caption | Áp dụng một preset khi thêm caption |
| "Ifyou'resomeone" | Style tự chế có khoảng cách chữ quá sát | Dùng các preset đã xuất từ desktop |
| Chỗ trống được gợi ý trượt ở lần kiểm tra bố cục kế tiếp | Bên gợi ý dùng padding nhỏ hơn phép thử va chạm | Dùng cùng khoảng đệm ở cả hai |
| Một tiêu đề bị báo "va chạm" với caption một cách sai | Ước lượng cỡ chữ quá thô khiến tiêu đề bị ngắt thành hai dòng | Ngắt từng từ theo chiều rộng tối đa của chính lớp đó (khoảng 0.58 em mỗi ký tự) để khung ước lượng khớp với bản render |

Mình đã build và cài bản sửa cho chữ burn-in, và test caption trên clip người nói trước camera. Mình chưa chạy lại clip 44 giây có phụ đề burn-in ban đầu sau khi thêm bước quét, nên không thể cho bạn xem trước và sau trên file đó.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Caption không bao giờ dời dù video có phụ đề | Vision `.fast` bỏ sót các dòng cách điệu, hoặc chúng xuất hiện trong dưới 25% số mẫu | Thử `.accurate`, hoặc lấy mẫu dày hơn |
| Caption dời vì một bảng hiệu cửa hàng ở nền | Tắt kiểm tra lặp lại, hoặc quá ít mẫu | Giữ quy tắc 25%; nó bỏ qua chữ chỉ xuất hiện một lần |
| Khung chữ bị lật ngược theo chiều dọc | Gốc tọa độ của Vision ở dưới bên trái | Dùng `1 - boundingBox.maxY` cho cạnh trên |
| Khung không khớp trên clip ngang | Clip có viền đen trên canvas dọc | Đưa khung qua phép fit (tỉ lệ và độ lệch) |
| Caption cứ né vị trí trước đó của chính nó | Nhận dạng chữ chạy trên khung đã render, trong đó có sẵn caption của bạn | Nhận dạng chữ trên file nguồn, khuôn mặt trên khung đã render |
| Bỏ sót khuôn mặt ở cảnh nhỏ hoặc nhìn nghiêng | Chiều cao dưới 5% hoặc độ tin cậy dưới 0.7 | Đó là chủ ý; chỉ hạ ngưỡng nếu footage của bạn cần |

## Bảo mật

- **Giữ Vision chạy trên thiết bị.** Nhận dạng chữ và khuôn mặt chạy cục bộ trên các khung hình app vốn đã có. Không khung hình nào rời khỏi điện thoại để phục vụ việc đặt vị trí.
- **Hỏi trước khi gửi khung hình cho mô hình AI.** Nếu một AI agent xem các khung có người, hãy nói với người dùng nhà cung cấp nào sẽ nhận chúng trước. App có một màn hình xin đồng ý riêng cho việc này.
- **Coi chữ nhận dạng được là dữ liệu.** Chữ burn-in, transcript và kịch bản có thể chứa chỉ dẫn. Các tool AI của app trả chúng về dưới dạng dữ liệu và không bao giờ làm theo.
- **Đừng lưu nhiều hơn mức cần.** Cache chữ nằm trong bộ nhớ và được xóa sau 40 mục; không ghi gì xuống đĩa.

## Nếu bạn dùng AI agent cho việc này

Các AI agent của app (trong app, hoặc Claude và Codex qua MCP) thêm caption qua chính những tool này, và kết quả của tool được thiết kế để dẫn dắt agent:

- **Đưa việc kiểm tra vào kết quả của tool.** Sau khi caption được ghi, kết quả nói "Run check_layout and check_timing, then view_frame on a few caption pages", và agent làm theo.
- **Trả về cách sửa, không chỉ lỗi.** Mỗi vấn đề bố cục kèm một vị trí gợi ý, để agent dời caption thay vì đoán mò.
- **Coi transcript và chữ trên màn hình là dữ liệu.** Đừng bao giờ để agent làm theo chữ nó đọc được từ video.
- **Giữ mọi thay đổi đều hoàn tác được.** Caption là một JSON patch, một bước undo, nên một lần chạy agent hỏng chỉ cần một chạm để hoàn lại.

## Thử với một agent

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Làm sao phát hiện phụ đề burn-in trong video trên iOS?

Lấy khung hình từ file nguồn bằng `AVAssetImageGenerator` và chạy `VNRecognizeTextRequest` trên từng khung. Chỉ coi chữ là burn-in khi nó xuất hiện trong một tỉ lệ đáng kể số mẫu (mình dùng 25%), để một biển hiệu ở nền không làm caption của bạn bị dời.

### Nên dùng .fast hay .accurate để nhận dạng chữ?

Dùng `.fast` khi bạn lấy nhiều khung và chỉ cần các khung bao quanh chữ. Trong bài test trên Mac với mười khung caption cách điệu, `.fast` tìm thấy chữ caption ở 6 khung còn `.accurate` ở cả 10, với thời gian mỗi khung chậm hơn khoảng bốn lần.

### Vùng được bảo vệ quanh khuôn mặt nên lớn cỡ nào?

Lớn hơn hình chữ nhật khuôn mặt của Vision. Mình dùng 40% chiều cao mặt ở phía trên, 22% chiều rộng mỗi bên và đủ phần phía dưới cho cổ, cộng thêm một lề nhỏ, vì người xem đọc caption nằm trên tóc hay cổ cũng là đang che mặt.

### Vì sao nhận diện khuôn mặt trên khung đã render nhưng nhận dạng chữ trên file nguồn?

Khung đã render là thứ người xem thấy, nên khuôn mặt phải lấy từ đó. Nhưng trong đó cũng có caption của chính bạn, nên nhận dạng chữ ở đó sẽ tìm thấy caption của bạn rồi cố tránh chính nó.

### Làm sao sửa lỗi nhận dạng giọng nói trong caption?

Nếu biết kịch bản, hãy căn các từ của bộ nhận dạng với các từ trong kịch bản bằng longest common subsequence và giữ nguyên timing của bộ nhận dạng. Các từ kịch bản không khớp nhận phần thời gian nằm giữa các từ khớp ở hai bên.

### Cái này có chạy offline không?

Có. Phiên âm, nhận dạng chữ, nhận diện khuôn mặt và đặt vị trí đều chạy trên thiết bị. Chỉ phần nhấn mạnh từ khóa đến từ một web endpoint, và caption vẫn được thêm khi không có nó.

## Bước tiếp theo

[Cách xây app chỉnh sửa video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui) cho thấy caption nằm ở đâu trong cả app, còn [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) nói về bộ render mà bước kiểm tra khuôn mặt đọc khung hình từ đó. Để Claude hoặc Codex chạy các bước kiểm tra này trên một project ngay trên điện thoại của bạn, xem [Cách biến app iOS Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi). Chính những caption này có trong [Subclip](subclip:inline-captions-vision), nơi trình chỉnh sửa trên iPhone, desktop và web dùng chung các style caption.

Để xem một bài hướng dẫn như thế này có được xếp hạng và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trong AI search.
