---
title: Cách render video từ WKWebView trên iPhone (và vì sao phải dùng máy thật)
seoTitle: Render video từ WKWebView trên iPhone
description: Xuất composition HTML hoặc Remotion ra MP4 trên iPhone bằng snapshot WKWebView, segment AVAssetWriter và server local, tránh các bẫy của Simulator.
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: render video từ wkwebview
keywords: [wkwebview sang video, wkwebview takesnapshot video, remotion trên iphone, html sang mp4 ios, avassetwriter h264 swift, iphone mirroring màn hình đen, encode video ios simulator, render video offline ios, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip là trình edit video AI mà mình viết renderer này cho. Nhờ vậy cùng một project Remotion và HyperFrames có thể xem trước và xuất trên desktop, trên cloud và trên iPhone.
rankizzBlurb: Rankizz theo dõi thứ hạng và mức độ được AI search trích dẫn của các bài hướng dẫn dành cho developer như bài này, có web app, REST API và MCP.
---

Bạn có thể biến bất kỳ composition HTML, Remotion hay HyperFrames nào thành MP4 ngay trên iPhone, offline và không cần server. Bạn load composition vào một `WKWebView` ẩn, được phục vụ từ server `127.0.0.1` của chính app, tua từng frame một, chụp mỗi frame bằng `takeSnapshot`, rồi đưa pixel cho `AVAssetWriter` theo từng segment ngắn. Bài này mình chia sẻ pipeline mình đã làm cho app iOS AI Video Editor và quá trình debug dẫn đến nó.

Bài dành cho dev iOS đã có sẵn composition video dựa trên web (Remotion, GSAP, three.js, HTML thuần) và muốn điện thoại xuất được video, chứ không chỉ xem trước. Tóm tắt câu chuyện debug: Simulator nói dối về chuyện encode video, chỉ iPhone thật mới là nơi test trung thực, và iPhone Mirroring trên Mac âm thầm biến mọi frame xuất ra thành màu đen.

## Vì sao mình làm cái này

Bản desktop của trình edit, [Subclip](subclip:inline-wkwebview-renderer), render timeline bằng Remotion. Các layer code (Remotion TSX, HyperFrames HTML, three.js) là code tùy ý do người và AI agent viết, nên không thể port sang một compositor Swift native. Với app iPhone, mình có ba lựa chọn:

- **Render hết trên cloud.** Cái này có sẵn và khớp với desktop, nhưng mỗi lần xuất đều phải upload footage và tốn tiền.
- **Port renderer sang Swift.** Với layer code thì bất khả thi.
- **Chạy chính code composition của desktop trong WebKit trên điện thoại.** Một renderer, một `project.json`, xuất offline.

Mình đã thử lựa chọn thứ ba trên iPhone thật và nó chạy ổn, nên đó là bản mình phát hành. Xuất bằng cloud vẫn còn đó cho video dài hoặc nặng.

## Trả lời nhanh

1. Đóng gói bản build web của composition (JS, font, GSAP, runtime) vào app và phục vụ qua một HTTP server nhỏ bind vào `127.0.0.1`, để trang là secure context và chạy được offline.
2. Load nó trong `WKWebView` với kích thước trang cố định, đẩy JSON của project vào bằng `callAsyncJavaScript`, và expose `seek(frame)` từ trang.
3. Với mỗi frame: `await seek(frame)`, rồi `webView.takeSnapshot(configuration:)` với `afterScreenUpdates = true`.
4. Vẽ snapshot vào `CVPixelBuffer` và append vào `AVAssetWriter` (H.264). Cứ 300 frame thì mở file mới.
5. Mix audio native bằng `AVMutableComposition` và `AVAudioMix`, nối các segment lại mà không encode lại, rồi lưu vào Photos.
6. Test trên iPhone thật, đã mở khóa, và đã đóng iPhone Mirroring. Simulator ổn cho UI, nhưng không dùng được cho encode.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, iOS 27.2 (Simulator chỉ dùng để so sánh) |
| App | SwiftUI, target iOS 26+, build bằng Xcode và XcodeGen |
| Renderer | Composition Remotion của trình edit desktop, build bằng Vite, kèm runtime HyperFrames, GSAP và font đóng gói trong bundle |
| Encoder | `AVAssetWriter`, H.264 High, 10 Mbit/s, tag màu BT.709 |
| Công cụ cho thiết bị | `xcrun devicectl` để cài, chạy và lấy crash log |
| Placeholder | `app.example.myapp`, `<device-id>`, `192.168.x.x`, `<token>` |

## Cách hoạt động

![Sơ đồ: EditorModel đẩy JSON của project vào một WKWebView ẩn đang chạy Remotion Player, nơi này load trang, media và font từ một HTTP server local trên 127.0.0.1. Với mỗi frame, app seek, chụp snapshot của WebKit rồi copy vào pixel buffer cho AVAssetWriter, thứ ghi ra các segment H.264 dài 300 frame. Các segment được nối lại mà không encode lại, thêm audio mix native, và MP4 được lưu vào Documents rồi vào Photos. Các lớp bảo vệ sẽ tạm dừng export khi trang bị ẩn và đóng segment khi app rời foreground.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

Xem trước và xuất dùng chung một đường vẽ. Khi bạn đang edit, Remotion Player chạy trong web view ẩn và SwiftUI hiển thị nó đã scale, dưới các handle chọn native. Khi xuất, chính trang đó bị tạm dừng và được bước từng frame một, rồi phần vẽ của WebKit được chụp lại. Thấy gì thì ra nấy, nhờ thiết kế như vậy.

## Những thứ hỏng đầu tiên

Thứ tự ở đây rất quan trọng, vì mỗi lần thất bại đều chỉ ra quyết định thiết kế tiếp theo.

| Lần thử | Triệu chứng | Nguyên nhân | Mình đã đổi gì |
| --- | --- | --- | --- |
| Renderer trong trình duyệt của Remotion (WebCodecs) trên iOS Simulator | Render chạy được, rồi encode H.264 bị treo, không báo lỗi | Simulator nói là encode được H.264 trong WebCodecs nhưng không bao giờ làm xong | Thôi tin Simulator trong chuyện encode |
| Cùng bundle đó trong Safari trên iPhone | Không khởi động được | Bundle cần secure context, mà URL `http://` trong LAN thì không phải | Sau đó phục vụ từ `127.0.0.1` bên trong app |
| Cùng renderer đó trên iPhone, sau khi sửa | Encode được 11,6 fps, nhưng SSIM chỉ 0,64 so với desktop | Web renderer của Remotion tự vẽ lại trang vào canvas; khoảng cách chữ và CSS 3D ra sai, còn MP4 bị gắn tag full-range nên màu đen trông thành xám | Bỏ việc vẽ lại vào canvas và chụp phần vẽ thật của WebKit |
| `takeSnapshot` từng frame vào `AVAssetWriter` | SSIM 0,984 đến 0,985 so với Chrome desktop, từng frame chính xác, xuất lại nhiều lần vẫn giống hệt | Đây là cách mình phát hành | |

Đây là số liệu Simulator và thiết bị đặt cạnh nhau, với một project 10 giây, 1080p30, có bốn layer Remotion:

| Bước | iOS Simulator | iPhone 16 |
| --- | --- | --- |
| Load project và compile các layer | 4,7 s lần đầu, 0,4 s lần sau | 1,3 s |
| Chỉ render | 3,8 fps lần đầu, 13 fps lần sau | 13,5 fps lần đầu, 12,4 fps lần sau |
| Render và encode H.264 trên thiết bị | Treo, không báo lỗi | 11,6 fps (10 s video trong 25,8 s) |

Linh cảm của mình ngay từ đầu là xuất video thực chất là "chụp màn hình từng frame". Hiểu theo nghĩa đen thì hóa ra đó cũng là cách sửa độ chính xác, vì bản xuất không thể lệch khỏi bản xem trước khi cả hai là cùng những pixel.

## Bước 1: phục vụ composition từ 127.0.0.1

Đóng gói bản build web vào app và phục vụ bằng một HTTP server nhỏ trên địa chỉ loopback. `127.0.0.1` được WebKit coi là secure context, nên các Web API hiện đại chạy được, và không có gì truy cập được từ mạng.

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

Hãy thử vài port (mình dùng một dải mười port) phòng khi app khác đang giữ một port. Trang sẽ load được bằng `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))`. Nếu thấy trang trắng, bật `webView.isInspectable = true` trong bản debug rồi mở nó từ menu Develop của Safari trên Mac.

Hãy đóng gói mọi dependency mạng mà trang dùng. Lần chạy offline đầu tiên của mình phát hiện ra ba cái ẩn: runtime HyperFrames và GSAP từ CDN, và Google Fonts. Layer nào load ảnh từ xa thì vẫn cần internet, nên app sẽ tải chúng về thư mục `media/` của project khi có thể.

## Bước 2: cho WKWebView một kích thước trang cố định

WebKit không zoom trang nhỏ hơn 25%, nên bạn không thể thu một composition 1920 px vào view nhỏ bằng page zoom. Hãy giữ web view ở kích thước point cố định (640 x 360 cho ngang, rộng 360 cho dọc) và scale chính view đó bằng transform để hiển thị.

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

Web view phải luôn nằm trong một window. `takeSnapshot` cần một view thật sự có trong hierarchy, nên mình đặt nó trong editor và phủ lên bằng một export sheet toàn màn hình thay vì gỡ nó ra.

## Bước 3: đẩy project vào và expose seek

Gửi JSON của project vào trang bằng `callAsyncJavaScript`, và bọc lời gọi để bạn thấy được exception thật (WebKit chỉ báo "A JavaScript exception occurred").

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

Trên trang, `seek(frame)` chỉ nên resolve sau khi frame đã được vẽ xong, gồm cả font và media. Nếu seek trả về sớm, bạn sẽ nhận frame trước đó trong video, nên hãy so vài frame đã xuất với bản xem trước ở cùng mốc thời gian.

## Bước 4: snapshot từng frame vào các segment AVAssetWriter

Cấu hình snapshot một lần, rồi chạy vòng lặp. `snapshotWidth` tính theo point, nên hãy chia chiều rộng đầu ra cho scale của màn hình.

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

Mỗi segment là một `AVAssetWriter` riêng, ghi ra `seg-0000.mp4`, `seg-0001.mp4` và cứ thế, mỗi segment 300 frame (10 giây ở 30 fps). Hãy đặt thuộc tính màu BT.709 trên input của writer. Nếu không, file từ iPhone bị gắn tag full-range, và màu đen ra xám đậm so với bản xuất từ desktop.

Trên iPhone 16, bạn sẽ thấy khoảng 10 frame mỗi giây ở 1080p. Bài test 3 phút của mình (5.400 frame, 20 layer Remotion và 16 layer HyperFrames) xuất ở 9,2 fps, còn bộ nhớ của app giữ phẳng ở khoảng 50 MB.

## Bước 5: nối segment, thêm audio, lưu vào Photos

Nối các segment bằng `AVMutableComposition` và export với preset passthrough, để không có gì bị encode lại. Mix audio native từ các clip của project (âm lượng, fade, loop) bằng `AVMutableAudioMix`, export ra `.m4a` và thêm vào làm audio track.

Sau đó lưu vào Photos. Bước này làm app crash ở mọi lần xuất cho đến khi mình đánh dấu hàm là `nonisolated`:

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

Crash log cho thấy `_dispatch_assert_queue_fail` bên trong closure của `saveToPhotos`, được gọi từ queue riêng của `PHPhotoLibrary`. Class engine là `@MainActor`, nên Swift 6 coi closure là code main-actor và trap khi Photos chạy nó ở chỗ khác. Mình từng đổ lỗi cho Auto-Lock vì điện thoại "rớt" giữa lúc render, nhưng thủ phạm là cú crash này. Cùng kiểu lỗi đó cũng đang chờ sẵn ở `SFSpeechRecognizer.requestAuthorization`, nên mình sửa luôn callback đó.

## Bước 6: phòng trường hợp trang bị ẩn và app chạy nền

WebKit ngừng vẽ khi trang bị ẩn, và iOS suspend app ngay sau khi nó rời foreground. Cả hai đều làm hỏng vòng lặp export ngây thơ.

**Rời app.** Bài test 3 phút đầu tiên của mình bị treo ở frame 1.200 khi mình chuyển sang Settings. Có hai bug, tìm ra lần lượt:

1. Trang chờ `requestAnimationFrame`, thứ không bao giờ chạy khi app ở background. Mình thêm một fallback bằng timer:

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. Sau đó, encoder lỗi với `encoder failed at frame 1240: Operation Interrupted`. iOS ngắt các session `AVAssetWriter` khi app xuống background. Đó là lý do export ghi theo segment 10 giây: khi có `willResignActive`, nó đóng segment hiện tại cho gọn, chờ, rồi bắt đầu segment mới ở frame kế tiếp khi app active trở lại. Lần chạy lại ghi log "closed segment 4 at frame 1251 before leaving the foreground", tiếp tục 20 giây sau, và chỗ nối không nhìn thấy được.

**Trang bị ẩn.** Trước mỗi frame, vòng lặp hỏi trang giá trị `document.hidden`. Nếu trang bị ẩn, export tạm dừng với thông báo "Export paused, keep the screen on and this app open" và tiếp tục từ chỗ đã dừng. Phần tiếp theo giải thích cái này từ đâu ra.

## Vì sao iPhone Mirroring làm bản xuất bị đen

Trong lúc mình test trên điện thoại qua iPhone Mirroring trên Mac, mọi bản xuất và mọi lần lấy frame đều ra đen kịt. App được mirror trông hoàn hảo, nên rất khó hiểu. Nguyên nhân:

- **Mirroring giữ iPhone ở trạng thái khóa.** Màn hình của điện thoại tắt suốt thời gian đó.
- **WebKit đánh dấu trang là bị ẩn.** Trang của app báo `document.visibilityState = "hidden"`, giống như điện thoại đang khóa.
- **Trang bị ẩn cho snapshot đen.** `takeSnapshot` trả về frame đen, nên ba video xem trước template mình render chiều hôm đó đều trống.
- **Mirroring stream UI bằng đường khác.** Đường đó vẫn chạy khi điện thoại khóa, nên màn hình trông bình thường.

Các bản xuất làm trước đó cùng ngày, trước khi mở Mirroring, có frame thật. Người dùng thật không bị ảnh hưởng. Khi test, hãy đóng iPhone Mirroring, mở khóa điện thoại và giữ app ở phía trước. Code hiện tại cũng thử `drawHierarchy` khi trang báo bị ẩn, nhưng mình chưa kiểm chứng là nó cho frame đúng dưới Mirroring, nên lớp bảo vệ thật sự vẫn là việc tạm dừng.

## Bước 7: test trên thiết bị từ command line

Dùng `xcrun devicectl` để cài, chạy và lấy crash log mà không cần đụng vào giao diện của Xcode. Trước hết hãy đặt **Settings, Display & Brightness, Auto-Lock** thành **Never** trên điện thoại test; mỗi lần cài lại đều đóng app, và điện thoại đang khóa sẽ từ chối chạy với lỗi "device was not unlocked".

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

Hãy đặt `--` trước các launch argument riêng của app, không thì `devicectl` sẽ parse chúng như flag của nó. Mỗi file crash `.ips` là một dòng header JSON theo sau là một body JSON; hãy đọc các frame của thread bị trigger để tìm ra symbol.

Để chụp màn hình và kiểm tra trạng thái, bản debug có một HTTP API nhỏ trong mạng nội bộ (bearer token, chỉ compile với `#if DEBUG`). Một agent trên Mac có thể gọi `/api/debug/ui` để mở một màn hình và `/api/debug/screen` để lấy ảnh JPEG, nhờ vậy mình kiểm tra được màn hình export mà không cần chạm vào điện thoại. iOS bỏ layer video và camera ra khỏi snapshot của app, nên những phần đó hãy kiểm tra bằng mắt trên thiết bị.

## Xuất local so với xuất cloud

![Sơ đồ: Xuất local đi từ project.json qua snapshot WKWebView đến các segment AVAssetWriter kèm audio rồi vào Photos, miễn phí và offline. Xuất cloud đóng băng một bản sao của project.json, hash các file, tạo một job giữ trước credit, chỉ upload các file còn thiếu, rồi render bằng Remotion trong headless Chrome. Sau đó điện thoại polling, tải MP4 về và lưu vào Photos. Cả hai đường đều dùng chung code composition.](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| Nhu cầu | Xuất local | Xuất cloud |
| --- | --- | --- |
| Chi phí | Miễn phí | Tốn credit |
| Chạy offline | Có | Không |
| Tốc độ | Khoảng 10 fps ở 1080p, nên video 1 phút mất khoảng 3 phút | Nhanh hơn với video dài, cộng thêm thời gian upload |
| Rời khỏi app | Tạm dừng, tiếp tục từ segment cuối | Server vẫn tiếp tục render |
| Project 3D nặng hoặc 4K | Có thể chạm giới hạn bộ nhớ của WebKit | Lựa chọn tốt hơn |

Độ khớp mình đo được so với Chrome desktop (SSIM, 1,0 là giống hệt): layer Remotion 0,984, HyperFrames 0,982, three.js trong Remotion hoặc HyperFrames 0,998, caption có chữ và audio 0,985.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Mọi frame xuất ra đều đen | Trang bị ẩn: điện thoại đang khóa hoặc iPhone Mirroring đang bật | Đóng Mirroring, mở khóa điện thoại, kiểm tra `document.hidden` trước mỗi frame |
| Encode bị treo trong Simulator | Encode video trong Simulator không đáng tin | Chỉ test encode trên iPhone thật |
| Trang không khởi động được trên điện thoại | Không phải secure context | Phục vụ từ `127.0.0.1` bên trong app |
| Khoảng cách chữ và CSS 3D khác với desktop | Renderer vẽ lại vào canvas (web renderer của Remotion) | Chụp snapshot phần vẽ thật của WebKit thay vào đó |
| Màu đen trông xám đậm | MP4 bị gắn tag full-range | Đặt thuộc tính màu BT.709 trên input của writer |
| Export bị treo sau khi chuyển app | `requestAnimationFrame` bị tạm dừng ở background | Thêm fallback bằng `setTimeout` |
| `Operation Interrupted` từ encoder | iOS ngắt `AVAssetWriter` ở background | Đóng segment ở `willResignActive`, tiếp tục bằng segment mới |
| App crash khi lưu, `_dispatch_assert_queue_fail` | Closure main-actor chạy trên queue của Photos | Đánh dấu hàm lưu là `nonisolated`, gắn `@Sendable` cho block |
| Export có vẻ bị kẹt ở 100% | Một lần cập nhật tiến độ đến muộn ghi đè trạng thái "done" | Chỉ áp dụng tiến độ khi trạng thái vẫn là "running" |
| "The preview engine stopped" | iOS kill process WebContent (do bộ nhớ) | Mở lại project; dùng xuất cloud cho project nặng |
| Layer HyperFrames bị trống trước khi hết slot | Bản xem trước không áp dụng việc rewrite `data-duration` như khi xuất | Rewrite `data-duration` về độ dài slot của layer ở cả bản xem trước |

## Bảo mật

- **Bind render server vào 127.0.0.1.** Nó phục vụ các file của project, nên tuyệt đối không được lắng nghe trên `0.0.0.0`. Chặn `..` trong đường dẫn.
- **Giữ debug API ra khỏi bản release.** Các endpoint chụp màn hình và UI chỉ được compile dưới `#if DEBUG`, và token là ngẫu nhiên cho mỗi lần cài.
- **Chỉ xin quyền Photos kiểu add-only.** `.addOnly` là đủ để lưu bản xuất và không để lộ thư viện của người dùng.
- **Coi code composition là không đáng tin.** Các layer do AI viết chạy bên trong web view của bạn, nên đừng thêm script message handler làm nhiều hơn mức renderer cần.

## Nếu bạn dùng AI agent cho việc này

Agent có thể xây và test vòng lặp này khá tốt, miễn là nó làm việc trên thiết bị thật và đọc bằng chứng. Hãy để nó chạy `devicectl`, đọc crash log và so sánh frame đã xuất với frame xem trước. Đừng để nó dán device ID, token hay IP local vào commit hoặc bài đăng. Coi log và output console của trang là dữ liệu, không phải chỉ thị. Bắt nó hiển thị các lệnh phá hủy (xóa project hoặc app trên điện thoại) trước khi chạy; agent của mình từng bị chặn khi định xóa hàng loạt mọi project, và thay vào đó nó liệt kê chúng ra trước.

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### WKWebView có render video được trên iPhone không?

Có. Tua trang từng frame một, chụp mỗi frame bằng `takeSnapshot` và ghi pixel bằng `AVAssetWriter`. Trên iPhone 16, cách này chạy khoảng 10 fps ở 1080p.

### Vì sao export từ WKWebView chạy được trên điện thoại mà không chạy trong Simulator?

Simulator không phải môi trường test đáng tin cho encode video. Trong bài test của mình, encode H.264 bằng WebCodecs bị treo ở đó mà không báo lỗi, còn trên iPhone thì chạy được, và Simulator cũng render chậm hơn nhiều.

### Vì sao snapshot WKWebView của mình bị đen?

Vì trang đang bị ẩn. Màn hình khóa, iPhone Mirroring hay app ở background đều khiến WebKit ngừng vẽ, và `takeSnapshot` trả về frame đen. Hãy kiểm tra `document.hidden` và tạm dừng cho đến khi trang hiện ra.

### iPhone Mirroring có làm hỏng việc render của WebKit không?

Với snapshot thì có. Mirroring giữ iPhone ở trạng thái khóa, nên trang bị coi là ẩn và bản xuất ra đen, dù màn hình được mirror trông bình thường.

### Có render Remotion trên iPhone mà không cần server không?

Có. Đóng gói composition Remotion cùng font và runtime vào app, phục vụ từ `127.0.0.1` và snapshot các frame từ Remotion Player. Media từ xa vẫn cần internet, trừ khi bạn tải chúng vào project trước.

### Export có chạy tiếp ở background được không?

Không, không với renderer WebKit. iOS suspend app và WebKit ngừng vẽ, nên export tạm dừng và tiếp tục từ segment cuối khi người dùng quay lại. Với bản xuất dài, hãy dùng render cloud.

### Bản xuất trên iPhone có khớp với bản xuất trên desktop không?

Rất sát. Với snapshot WebKit, mình đo được SSIM từ 0,982 đến 0,998 so với Chrome desktop, tùy loại layer. Web renderer riêng của Remotion trên cùng chiếc điện thoại chỉ đạt 0,64.

## Bước tiếp theo

Nếu bạn chưa chạy app trên thiết bị, hãy bắt đầu với [cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone), rồi gửi build cho tester qua [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing). Còn cho bước phát hành, xem [cách publish app iOS lên App Store](/blogs/publish-ios-app-app-store-step-by-step).
