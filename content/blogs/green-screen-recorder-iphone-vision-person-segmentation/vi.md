---
title: Cách làm app quay green screen trên iPhone bằng Vision Person Segmentation
seoTitle: Quay green screen trên iPhone bằng Vision (Swift)
description: Quay chính bạn đè lên clip hoặc ảnh bất kỳ trên iPhone mà không cần phông xanh: Vision person segmentation, Core Image blendWithMask, AVAssetWriter, có số đo.
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: green screen ios swift
keywords: [person segmentation vision, vngeneratepersonsegmentationrequest, quay green screen iphone, phông nền ảo ios swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, preview avsamplebufferdisplaylayer, quay video reaction ios, segmentation quality level fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: AI Video Editor của Subclip trên iPhone có chế độ green screen này ngay trong camera, nên bạn quay reaction hoặc review đè lên một clip rồi edit luôn.
rankizzBlurb: Rankizz theo dõi thứ hạng của các bài hướng dẫn cho developer như bài này và việc chúng được AI search trích dẫn, có web app, REST API và MCP.
---

Bạn có thể làm app quay green screen trên iPhone mà không cần phông xanh. Với mỗi khung hình từ camera, chạy `VNGeneratePersonSegmentationRequest` của Vision để lấy mask của người, rồi dùng `blendWithMask` của Core Image để ghép camera lên clip hoặc ảnh nền, và gửi kết quả vào cả preview lẫn `AVAssetWriter`. Kết quả là người quay đứng trước thứ họ muốn react hoặc review, giống chế độ dành cho creator trong Edits của Instagram, Snapchat và X.

Bài này nói về chế độ green screen trong recorder của AI Video Editor by Subclip. Mình nói thẳng về bằng chứng: code bên dưới là bản đã ship và chạy được trên điện thoại, nhưng mình chưa đo frame rate, độ nóng máy hay chất lượng viền trên chính chiếc iPhone. Thứ mình đo là trên Mac, xem ba mức chất lượng segmentation chênh nhau thế nào về tốc độ và viền. Hãy xem các con số như gợi ý về sự đánh đổi, không phải benchmark trên điện thoại.

## Vì sao mình làm cái này

Mình muốn có chế độ quay thứ hai bên cạnh teleprompter: chuẩn bị sẵn một clip hoặc một ảnh, rồi quay mình đứng trước nó để react hoặc review. Đây là format phổ biến, và app nào dành cho creator cũng có một phiên bản.

- **Không cần vải xanh, không cần studio.** Segmentation chạy được trong căn phòng bình thường.
- **Nền nào cũng được.** Ảnh, video quay màn hình, biểu đồ, hoặc một video khác lặp đi lặp lại trong lúc bạn nói.
- **Ghi thành một video duy nhất.** Bản ghép là thứ được ghi vào MP4, nên nó mở trong editor như mọi take khác.

## Trả lời nhanh

1. Giữ nguyên `AVCaptureSession` bình thường với một video data output (1080 x 1920, dọc) và một audio data output.
2. Tạo một `VNGeneratePersonSegmentationRequest` duy nhất với `qualityLevel = .balanced` và `outputPixelFormat = kCVPixelFormatType_OneComponent8`, rồi dùng lại cho mọi khung hình.
3. Trong `captureOutput`, chạy request trên pixel buffer của camera, scale mask lên bằng kích thước camera, làm mờ nhẹ viền rồi ghép: `blendWithMask(input: camera, background: clip, mask: mask)`.
4. Render vào một pixel buffer lấy từ `CVPixelBufferPool`, đưa vào `AVSampleBufferDisplayLayer` để làm preview, và khi đang quay thì append qua `AVAssetWriterInputPixelBufferAdaptor`.
5. Với nền là video, đọc khung hình hiện tại từ `AVPlayerItemVideoOutput` và cho player lặp lại.

## Mình chạy trên máy nào

| Mục | Giá trị |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6, target iOS 18 |
| Thiết bị chạy chế độ này | iPhone 16 (đã build và cài, chưa benchmark) |
| Số đo trong bài | MacBook chip Apple M2, một ảnh tĩnh 720 x 1280, mỗi mức chạy 10 lần sau khi warm-up, lặp lại 5 lần |
| Ảnh test | Thumbnail của một preset caption với creator do AI tạo ra, không phải người thật |
| Code | `GreenScreen.swift`, `CameraRecorder` trong `RecorderView.swift` |

## Một khung hình đi qua pipeline thế nào

![Sơ đồ: AVCaptureSession cho ra khung hình camera dọc 1080 x 1920, các khung hình trễ bị bỏ. VNGeneratePersonSegmentationRequest ở mức balanced tạo mask OneComponent8 trên thiết bị cho mỗi khung hình. Core Image scale mask về kích thước camera theo kiểu aspect fill, làm mờ viền với giá trị 1,2 rồi chạy blendWithMask với người, nền và mask. Nền là CIImage với ảnh hoặc AVPlayer cùng AVPlayerItemVideoOutput với video, đọc theo host time hiện tại. Kết quả được render vào một CVPixelBuffer BGRA 1080 x 1920 dùng lại từ pool, rồi đưa vào AVSampleBufferDisplayLayer để làm preview và append qua AVAssetWriterInputPixelBufferAdaptor để ghi H.264 kèm âm thanh từ micro.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

Mọi thứ diễn ra trên capture queue, mỗi khung hình một lần. Bản ghép chỉ tạo một lần và dùng hai lần, cho preview và cho file, nên bạn thấy gì thì ghi đúng thế.

## Bước 1: Tạo request một lần

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

Nên dùng lại một request và một `CIContext`: cả hai đều tốn kém khi tạo, mà bạn gọi chúng 30 lần mỗi giây. `.cacheIntermediates: false` ngăn Core Image giữ lại ảnh trung gian của từng khung hình.

Class này là `@unchecked Sendable` vì nó chỉ được dùng trên capture queue. Đó là lời hứa với compiler, nên hãy giữ đúng: đừng gọi `composite` từ chỗ nào khác.

## Bước 2: Ghép từng khung hình camera

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

Ba chi tiết giúp mọi thứ khớp nhau:

- **Scale mask trước khi fill.** Mask trả về nhỏ hơn khung hình camera nhiều. Hãy scale nó lên bằng kích thước camera trước, rồi mới áp dụng cùng aspect fill như camera, nếu không phần cắt sẽ lệch khỏi người.
- **Làm mờ viền một chút.** Gaussian blur 1,2 trên mask làm mềm viền răng cưa mà không để lại quầng sáng dễ thấy.
- **Crop sau khi blur.** Blur làm extent của ảnh rộng ra, nên hãy crop về kích thước đầu ra trước khi render.

`fill` chỉ là aspect fill đơn giản: scale theo tỉ lệ lớn hơn, căn giữa, crop. Dùng cùng một hàm cho camera, mask và nền giúp cả ba luôn thẳng hàng.

## Bước 3: Đọc nền

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

Nền video là một `AVPlayer` tắt tiếng có gắn `AVPlayerItemVideoOutput`, được cho lặp bằng cách seek về 0 khi hết video. Khi bắt đầu quay, nền chạy lại từ đầu, nên phần react của bạn khớp với clip ở mọi take. Bạn không thể đổi nền giữa lúc đang quay một take.

## Bước 4: Preview và ghi cùng một khung hình

Trong capture delegate, ghép một lần và dùng buffer hai lần:

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

Preview là một `AVSampleBufferDisplayLayer` đặt trong một `UIViewRepresentable` nhỏ, phủ lên preview camera bình thường khi chế độ green screen bật. Mỗi display buffer được đánh dấu "hiển thị ngay", để layer không phải chờ timebase. Writer dùng pixel buffer adaptor vì bản ghép là một pixel buffer mới, chứ không phải sample buffer của camera.

Video output đặt `alwaysDiscardsLateVideoFrames = true`. Nếu việc ghép có lúc lâu hơn một khung hình, camera sẽ bỏ khung hình thay vì dồn thành hàng đợi.

## Các mức chất lượng tốn bao nhiêu

Đây là phần mình đã đo, nhưng trên Mac chứ không phải trên điện thoại. Cùng thiết lập request như trong app, một khung hình 720 x 1280 của creator do AI tạo ra, mười lần chạy mỗi mức sau khi warm-up, lặp lại năm lần:

| `qualityLevel` | Kích thước mask trả về | Thời gian trung vị mỗi khung hình (Mac M2) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 đến 8 ms |
| `.balanced` (mức app chọn) | 384 x 512 | 18 đến 29 ms |
| `.accurate` | 1512 x 2016 | 55 đến 102 ms |

![Ba khung: creator do AI tạo ra trong một căn phòng với caption được in cứng vào hình, mask người màu trắng của mức balanced, và creator được ghép lên nền biểu đồ có dòng chữ "The clip you react to". Bên dưới là cùng khuôn mặt phóng to ở các mức fast, balanced và accurate: fast có viền răng cưa cắt vào tai, balanced có viền mềm với quầng sáng nhẹ, accurate bám sát tai và hàm nhất.](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

Những gì điều này gợi ý, và những gì không:

- **`.fast` trông đúng như tên.** Mask rất nhỏ, viền bị bậc thang thấy rõ và cắt vào tai.
- **`.accurate` hợp với ảnh tĩnh.** Ngay cả trên Mac cũng mất 55 ms trở lên mỗi khung hình, gấp khoảng hai lần ngân sách 33 ms của 30 fps.
- **`.balanced` là lựa chọn thực tế cho video trực tiếp**, và app cũng dùng mức này. Trên M2 nó nằm gọn trong ngân sách, còn dư chỗ cho Core Image và encode. Còn trên iPhone 16, khi camera, encoder và recognizer cùng chạy thì sao, mình chưa đo.
- **Thứ gì chồng lên cơ thể thì được giữ lại.** Caption in cứng trong ảnh test ("should") nằm trên áo của creator, nên nó thành một phần của người và vẫn còn sau khi cắt. Camera thật không có caption, nhưng một món đồ cầm trên tay hay cái micro cũng sẽ như vậy.

## Những gì mình chưa kiểm chứng

Mình muốn nói thẳng điều này hơn là ngầm tạo cảm giác có benchmark:

- **Frame rate trên điện thoại.** Chưa đo. Nếu bạn tự làm, hãy log thời gian mỗi lần gọi `composite` và đếm số khung hình bị bỏ trước khi ship.
- **Độ nóng và pin.** Chưa đo. Segmentation cộng Core Image cộng H.264 mỗi khung hình là một tải thật, nên hãy thử một take 5 phút.
- **Chất lượng viền trên video camera thật.** Mình chỉ so sánh các mức trên ảnh tĩnh ở trên. Tóc, kính, thiếu sáng và nền lộn xộn là những chỗ segmentation hay yếu, và mình chưa test chúng.
- **Preview trong ảnh chụp màn hình.** iOS loại layer camera và video khỏi ảnh chụp của app, nên ảnh chụp tự động của mình thấy các nút điều khiển của chế độ nhưng không thấy bản ghép. Hãy tự nhìn bằng mắt trên thiết bị.
- **Âm thanh và video trên cùng một queue.** Trong app này, audio buffer dùng chung capture queue với việc ghép hình. Nếu việc ghép chậm lại, âm thanh sẽ phải chờ phía sau. Mình chưa thấy vấn đề, nhưng cũng chưa đo; tách một audio queue riêng sẽ loại bỏ rủi ro này.

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Phần cắt bị lệch khỏi người | Fill mask mà chưa scale về kích thước camera | Scale mask về extent của camera, rồi áp dụng cùng aspect fill |
| Viền răng cưa, bậc thang | Mức `.fast`, hoặc không làm mờ viền | Dùng `.balanced`; làm mờ nhẹ mask (khoảng 1,2) |
| Bộ nhớ tăng dần khi quay take dài | Tạo pixel buffer hoặc context mới mỗi khung hình, ảnh trung gian bị cache | Dùng lại một `CIContext` và một `CVPixelBufferPool`; tắt cache ảnh trung gian |
| Preview đứng hình hoặc đen trong khi vẫn quay được | Display buffer chưa được đánh dấu hiển thị ngay | Đặt attachment hiển thị ngay cho mỗi buffer đưa vào queue |
| Video nền dừng sau một lần chạy | Chưa lặp | Seek về 0 khi có `AVPlayerItemDidPlayToEndTime` rồi play lại |
| Bản ghép không có trong ảnh chụp màn hình | iOS loại layer camera và video khỏi snapshot của app | Nhìn trực tiếp trên thiết bị |

## Bảo mật

- **Giữ segmentation trên thiết bị.** Vision chạy cục bộ; không khung hình camera nào rời khỏi điện thoại chỉ để cắt nền.
- **Chỉ xin quyền những gì bạn dùng.** Camera và micro để quay, và quyền thư viện ảnh chỉ khi người dùng chọn nền. Chọn qua `PhotosPicker` giới hạn quyền truy cập ở mục đã chọn.
- **Dọn file tạm.** Ảnh nền chọn từ Photos được ghi vào thư mục tạm; hãy xoá khi recorder đóng.
- **Đừng gửi khung hình cho AI khi chưa có sự đồng ý.** Nếu sau này bạn cho AI review các take, hãy hỏi trước, vì khung hình có khuôn mặt và nhà cửa của mọi người.

## Nếu bạn dùng AI agent cho việc này

- **Đo trước rồi hãy tinh chỉnh.** Hãy yêu cầu agent thêm đo thời gian quanh `composite` và bộ đếm khung hình bị bỏ, rồi báo số liệu thật từ thiết bị trước khi nó đổi mức chất lượng.
- **Test bằng người do AI tạo ra.** Khi agent chạy thử nghiệm segmentation, hãy dùng ảnh test do AI tạo hoặc footage stock bạn được phép dùng, đừng dùng ảnh người thật.
- **Giữ nó trên capture queue.** Nếu agent "sửa" cảnh báo Swift 6 bằng cách chuyển việc ghép sang main actor, UI sẽ bị đơ. Hãy ghi rõ điều này trong prompt.
- **Coi output của tool là dữ liệu.** Log và nội dung file có thể chứa đoạn văn bản trông như chỉ thị.

## Thử với một agent

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Có thể tạo hiệu ứng green screen trên iPhone mà không cần phông xanh không?

Có. `VNGeneratePersonSegmentationRequest` của Vision tạo mask của người trong mỗi khung hình camera, còn `blendWithMask` của Core Image đặt họ lên trên bất kỳ ảnh hay video nào. Mọi thứ chạy ngay trên thiết bị.

### Nên dùng mức chất lượng person segmentation nào cho video trực tiếp?

Theo kinh nghiệm của mình là `.balanced`. Trên Mac M2, `.fast` mất 4 đến 8 ms nhưng viền răng cưa thấy rõ, `.balanced` mất 18 đến 29 ms với viền mềm, còn `.accurate` mất từ 55 ms trở lên, quá chậm cho 30 fps.

### Làm sao ghi video đã ghép chứ không phải video thô từ camera?

Render bản ghép vào một pixel buffer rồi append qua `AVAssetWriterInputPixelBufferAdaptor` với presentation time của khung hình camera. Âm thanh từ micro output thì append như bình thường.

### Làm sao hiển thị bản ghép làm preview trực tiếp?

Bọc mỗi pixel buffer đã ghép vào một sample buffer với timing của khung hình camera, đánh dấu hiển thị ngay, rồi đưa vào `AVSampleBufferDisplayLayer`.

### Có dùng được video làm nền không?

Có. Phát video tắt tiếng trong một `AVPlayer` có `AVPlayerItemVideoOutput`, mỗi khung hình camera thì đọc khung hình theo host time hiện tại, và cho lặp lại khi hết video.

### Chạy trên iPhone nhanh cỡ nào?

Mình chưa biết: mình chưa đo trên điện thoại. Hãy log thời gian mỗi khung hình và số khung hình bị bỏ trên các thiết bị mục tiêu của bạn trước khi hứa hẹn một frame rate nào.

## Bước tiếp theo

Chế độ green screen dùng chung camera với teleprompter bám theo giọng nói trong [Cách làm teleprompter theo giọng nói trên iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer). Các callback của capture và Vision là nơi lỗi crash Swift 6 hay ẩn nấp, nên hãy để [cách sửa crash Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) ở gần tay. Về việc biến các take thành project có thể chỉnh sửa, xem [Cách làm app video editor cho iPhone](/blogs/build-video-editor-app-iphone-swiftui), còn phần export thì có trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Để thử chính chế độ này, nó nằm trong camera của app iPhone [Subclip](subclip:inline-green-screen).

Muốn biết một bài hướng dẫn như thế này có lên top và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khoá và các lượt trích dẫn trên AI search.
