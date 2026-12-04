---
title: Render native, WebKit hay cloud: chọn cách render cho app edit video trên mobile
seoTitle: Render video trên iPhone: native, WebKit hay cloud?
description: Chọn cách render cho app edit video trên iPhone: native AVFoundation, snapshot WebKit hay cloud. So sánh về SSIM, tốc độ, dung lượng app, offline và chi phí.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: render video trên app mobile
keywords: [render video ios, cách render video trên iphone, remotion trên ios, native vs webkit rendering, chi phí cloud render video, capcut render video như thế nào, export video wkwebview, avfoundation video compositor, export video iphone offline]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip là app edit video bằng AI đứng sau quyết định này, nên một project có layer Remotion và HyperFrames có thể xem trước và export trên iPhone, trên desktop và trên cloud.
rankizzBlurb: Rankizz theo dõi thứ hạng và việc được AI search trích dẫn của các bài hướng dẫn cho developer như bài này, có web app, REST API và MCP.
---

App edit video trên mobile có ba cách để biến một project thành file MP4: dùng native compositor (AVFoundation và Core Animation trên iOS), dùng engine web có sẵn trên điện thoại (WebKit), hoặc dùng server trên cloud. Cách nào hợp hơn tùy vào việc layer của bạn làm từ gì, kết quả trên điện thoại phải giống desktop đến mức nào, và ai trả tiền cho việc render. Bài này là quyết định mình đã chọn cho app AI Video Editor trên iPhone, kèm những con số mình đo trên iPhone 16 trước khi chọn.

Đây là bài hướng dẫn cách chọn, không phải hướng dẫn xây dựng. Nếu bạn đã chọn WebKit và cần pipeline snapshot, hãy đọc [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Còn cả app xung quanh thì xem [Cách xây dựng app edit video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui).

## Trả lời nhanh

1. **Project của bạn chỉ toàn dữ liệu** (video, text, caption, hình khối, preset): render native. Cách này nhanh nhất, rẻ nhất và chạy được offline.
2. **Project có chứa code** (component React hoặc Remotion, HTML và CSS, GSAP, three.js): native compositor không vẽ được. Hãy render bằng WebKit trên điện thoại hoặc bằng Chrome trên cloud.
3. **Bản export trên điện thoại phải giống desktop từng pixel**: render trên cloud, bằng đúng trình duyệt mà desktop dùng.
4. **"Điện thoại giống với preview của chính nó" là đủ**: render bằng WebKit trên điện thoại, chụp một snapshot cho mỗi frame, và cho cloud làm tùy chọn.

Mình chọn phương án 4. Điện thoại render mọi bản export miễn phí và offline, còn "Export trên cloud" vẫn có sẵn cho video dài hoặc nặng.

## Mình đã chọn dựa trên điều gì

App edit trên desktop, [Subclip](subclip:inline-render-decision), lưu mỗi project thành một file `project.json`, và file này được app desktop, web app, cloud renderer và giờ là cả iPhone đọc. Nhiều layer trong đó không phải dữ liệu. Layer Remotion là component TSX, layer HyperFrames là HTML kèm timeline GSAP, còn layer three.js là cảnh WebGL. Nhiều layer trong số này do AI agent viết, nên số loại layer có thể xuất hiện là không có giới hạn.

Chỉ riêng điều đó đã quyết định phần lớn câu trả lời. Bất cứ thứ gì phải vẽ được các layer này đều cần một JavaScript engine và một layout engine của trình duyệt.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, iOS 27.2 (Simulator chỉ để đối chiếu) |
| Bản tham chiếu từ desktop | Các bản export của chính app desktop, và cloud renderer (Remotion trong headless Chrome) |
| Project test | Project fixture thật: một video talking-head có caption, 4 layer Remotion, biểu đồ HyperFrames, cảnh three.js, và một bản mix dài 3 phút gồm 20 layer Remotion và 16 layer HyperFrames |
| Thang đo độ giống | SSIM từ ffmpeg (1,000 = giống hệt), xem [cách so sánh hai bản render video bằng SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Ngày test | 28 tháng 11 năm 2026 |

## So sánh ba lựa chọn

![Sơ đồ: Cùng một project.json, chứa các layer video, text, caption và code, có thể đưa cho ba renderer. Swift native với AVFoundation và Core Animation chỉ vẽ được layer dữ liệu; bản spike render 20 giây 1080p trong 3,3 đến 5,8 giây với SSIM 0,985. WebKit trên điện thoại, với một snapshot WKWebView cho mỗi frame, vẽ được mọi loại layer bằng chính code của desktop, miễn phí và offline ở khoảng 10 fps, SSIM từ 0,982 đến 0,998 so với Chrome, và được chọn làm kiểu export mặc định. Cloud, tức Remotion trong headless Chrome, cho ra đúng pixel của desktop nhưng tốn credit và phải upload khoảng 150 MB cho mỗi phút footage 1080p, và được chọn làm tùy chọn. Web renderer của chính Remotion trên iPhone bị loại vì SSIM chỉ 0,64.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Nhu cầu | Native (AVFoundation) | WebKit trên điện thoại | Cloud (Chrome) |
| --- | --- | --- | --- |
| Vẽ được layer code (TSX, HTML, three.js) | Không | Có | Có |
| Độ giống với desktop (SSIM) | 0,985 với layer dữ liệu | 0,982 đến 0,998 | Cùng renderer với desktop |
| Tốc độ ở 1080p | 3,4x đến 6,1x realtime | Khoảng 10 fps (video 1 phút mất khoảng 3 phút) | Render nhanh, nhưng phải upload trước |
| Chạy offline | Có | Có, nếu media và font được lưu cục bộ | Không |
| Chi phí mỗi lần export | Miễn phí | Miễn phí | Credit, cộng thêm hóa đơn server của bạn |
| Dung lượng app | Nhỏ | Khoảng 51 MB cho renderer đóng gói kèm | Không tăng thêm |
| Effect phải viết hai lần | Có, mỗi effect mới | Không | Không |
| Thoát app giữa lúc export | Chưa test | Tạm dừng, tiếp tục từ segment cuối | Vẫn tiếp tục render |

## Cách 1: render native

Native compositor vẽ từng frame bằng AVFoundation, Core Animation hoặc Metal. Ngày 28 tháng 11, mình viết một bản spike nhỏ bằng Swift, đọc file `project.json` thật và vẽ một project talking-head (video, tiêu đề, lower third, caption) mà hoàn toàn không dùng trình duyệt.

- **Nó nhanh.** 20 giây 1080p mất 3,3 đến 5,8 giây, tức khoảng 103 đến 183 fps.
- **Nó khá sát.** SSIM toàn khung hình so với bản export của desktop là 0,985, sau khi mình chỉnh cỡ chữ caption bằng mắt. Theo từng vùng: tiêu đề 0,968, lower third 0,977, caption 0,943.
- **Nó chạm đúng giới hạn thật.** Nó không vẽ được component Remotion hay trang HyperFrames, vì đó là chương trình chứ không phải dữ liệu. Ngoài ra mỗi effect mới phải viết hai lần, một lần bằng TypeScript và một lần bằng Swift, rồi dùng test để giữ cho hai bên khớp nhau.

Bản spike cũng lộ ra một cái bẫy về schema: phần style của caption chưa nằm đầy đủ trong document. Fixture ghi preset Playfair Display cỡ 90 px, nhưng desktop thực tế vẽ Inter cỡ khoảng 58 px vì các giá trị mặc định nằm trong renderer TypeScript của nó. Renderer thứ hai chỉ đọc những gì được ghi ra, nên mọi giá trị mặc định ẩn đều biến thành một khác biệt nhìn thấy được.

Hãy chọn native nếu app edit của bạn chỉ có một bộ effect cố định do bạn kiểm soát. Đó là mô hình của CapCut, mình nói thêm ở dưới.

## Cách 2: WebKit trên điện thoại

iOS có sẵn WebKit, chạy được React, HTML, CSS, GSAP và WebGL. Vậy điện thoại có thể chạy chính code composition của desktop. Câu hỏi là biến nó thành frame bằng cách nào, và câu trả lời đầu tiên của mình là sai.

| Thử nghiệm trên iPhone 16 | Kết quả |
| --- | --- |
| Renderer chạy trong trình duyệt của chính Remotion (`renderMediaOnWeb`, WebCodecs) | Encode được 11,6 fps, nhưng SSIM chỉ 0,64 so với desktop. Khoảng cách chữ và CSS 3D bị lệch, màu đen thành xám |
| Như trên, nhưng đã sửa tag dải màu | SSIM 0,80. Chênh lệch ở chữ và 3D vẫn còn |
| Seek trang, chụp một snapshot WKWebView cho mỗi frame, encode bằng `AVAssetWriter` | SSIM 0,984 với layer Remotion, 0,985 với HyperFrames, đúng 300 trên 300 frame, các lần export lặp lại giống hệt nhau (1,000) |

Khác biệt nằm ở thứ vẽ ra pixel. Web renderer của Remotion vẽ lại trang vào canvas bằng code riêng, nên chỗ nào nó lệch với WebKit thì lệch đó hiện ngay trong video. Snapshot thì chụp đúng cách WebKit vẽ thật, và preview cũng hiển thị đúng thứ đó. Ý nghĩ đầu tiên của mình là "cuối cùng thì cũng chỉ là chụp màn hình", và khi làm đúng nghĩa đen như vậy thì độ chính xác cũng được giải quyết luôn.

Sau các bản sửa còn lại (media từ xa được lưu cùng project, font và runtime được đóng gói, một lỗi về thời lượng của HyperFrames), số liệu cuối cùng so với Chrome trên desktop như sau:

| Nội dung | SSIM | Export lặp lại giống hệt |
| --- | --- | --- |
| Layer Remotion, 0 request ra internet | 0,984 | Có |
| Layer HyperFrames | 0,982 | Có |
| three.js trong Remotion hoặc HyperFrames | 0,998 | Có |
| Caption, text và audio | 0,985 | Có |
| Export 3 phút, giữa chừng đưa app xuống background | Đủ 5.400 frame, khoảng 50 MB bộ nhớ app | Có |

Cái giá là có thật nhưng nằm trong tầm kiểm soát. Export chạy khoảng 10 fps, bundle renderer làm app nặng thêm khoảng 51 MB, iOS ngừng cho WebKit vẽ khi app ở background, và các project 3D rất nặng hoặc 4K có thể chạm giới hạn bộ nhớ của WebKit.

## Cách 3: render trên cloud

Cloud renderer vốn đã có sẵn cho app desktop: Remotion trong headless Chrome trên Cloudflare Containers, video được chia thành các chunk rồi ghép lại. Nó là renderer tham chiếu, nên output của nó chính là output của desktop.

Điều bất ngờ là chi phí nằm ở đâu. Render thì rẻ; ghi chú của mình về cloud renderer cho thấy chỉ vài cent cho mỗi phút output, hoặc ít hơn. Phần đắt là đưa footage lên đó, với người dùng điện thoại:

| 1 phút footage iPhone 1080p có caption | Export trên cloud | Export trên điện thoại |
| --- | --- | --- |
| Upload | Khoảng 150 MB, 2 đến 3 phút qua mạng di động | Không |
| Render | Vài giây | Khoảng 3 phút với WebKit |
| Download | Khoảng 20 MB | Không |
| Chạy được offline hoặc khi sóng yếu | Không | Có |
| Chi phí của bạn | Tính theo phút, khi chạy quy mô lớn | 0 $ |

Nếu project đã được đồng bộ lên cloud thì phần upload gần như biến mất và cloud thắng về tốc độ. Còn với footage chỉ có trên điện thoại thì hiếm khi như vậy.

## Vì sao mình chọn WebKit kèm export cloud tùy chọn

Quyết định này đến từ một chuỗi câu hỏi mình tự đặt ra trong lúc test, và mỗi câu trả lời lại đẩy nó đi một chút.

- **"Vậy Remotion và HyperFrames không chạy được trên điện thoại à?"** Chạy được. Native không vẽ được, nhưng WebKit vẽ được, và cloud cũng vẽ được.
- **"Vậy cloud là lựa chọn tốt nhất?"** Chỉ khi cần đúng pixel của desktop. Preview thì không bao giờ chạy trên cloud được, vì kéo timeline cần frame tức thì, nên điện thoại vẫn cần một renderer.
- **"Nếu xem preview trên iPhone và render trên iPhone thì kết quả giống nhau chứ?"** Có, nếu preview và export dùng chung một đường vẽ. Đó thành nguyên tắc: iPhone khớp với chính nó. Nhờ snapshot, nó còn khớp với desktop ở mức khoảng 0,98.

Vì vậy app được phát hành như sau:

1. **Preview:** luôn chạy trên điện thoại, bằng WebKit.
2. **Export mặc định:** trên điện thoại, snapshot WebKit, miễn phí và offline.
3. **Tùy chọn:** "Export trên cloud" kèm chi phí credit ước tính hiện trước khi bắt đầu, dành cho video dài, 4K hoặc khi bạn muốn thoát app.

Native compositor không nằm trong app đã phát hành. Nó vẫn là một cách tăng tốc khả dĩ cho các project không có layer code, nếu sau này thời gian export hóa ra quan trọng.

## CapCut làm thế nào, và vì sao mình không copy

CapCut không công khai phần bên trong, nên đoạn này là suy luận từ thông tin công khai chứ mình không đọc code của họ. Theo mình hiểu, ByteDance dùng một engine C++ nội bộ trên mọi nền tảng, vẽ bằng Metal trên iOS và biên dịch sang WebAssembly trên web. Một bản draft CapCut hoàn toàn là dữ liệu: track, segment và ID của các gói effect mà engine biết cách vẽ. Phần layout chữ là của chính engine, nên tránh được những khác biệt về chữ giữa WebKit và Chrome mà mình đã đo.

CapCut có output giống hệt nhau nhờ giới hạn những gì một project được phép chứa. App của mình cho phép code bất kỳ, vì AI agent viết motion graphics tùy chỉnh, nên việc render gắn với một trình duyệt. Cả hai đều hợp lý. Engine kiểu CapCut là dự án nhiều năm của cả một đội, và nó vẫn cần trình duyệt cho các layer code.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Một layer tải ảnh hoặc video từ xa | Export offline sẽ thiếu chúng; online thì tải bình thường | Tải media từ xa về project lúc tạo hoặc đồng bộ |
| Cảnh HyperFrames ngắn hơn khoảng slot trên timeline | Preview bị trống trước khi hết slot trong khi bản export giữ frame cuối | Áp dụng cách ghi đè thời lượng của export cho cả preview |
| Người dùng thoát app giữa lúc export bằng WebKit | iOS ngừng vẽ và làm gián đoạn encoder | Ghi từng segment 10 giây và tiếp tục ở frame kế tiếp |
| Project 4K hoặc 3D rất nặng | WebKit có thể hết bộ nhớ | Gợi ý export trên cloud |
| Bạn phải khớp desktop chính xác cho khách hàng | WebKit rất sát (0,98) nhưng không giống hệt | Dùng export trên cloud |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| --- | --- | --- |
| SSIM bản export trên điện thoại quanh mức 0,64 so với desktop | Renderer vẽ lại vào canvas của Remotion, cộng thêm tag dải màu full range | Chụp snapshot cách WebKit vẽ thật và gắn tag BT.709 limited range cho file MP4 |
| Encode bị treo trong Simulator nhưng chạy được trên thiết bị | Simulator không đáng tin cho việc encode video | Chỉ đo các renderer trên iPhone thật |
| Render native chỉ khác ở phần caption | Giá trị style mặc định nằm trong code desktop, không nằm trong `project.json` | Ghi các giá trị mặc định vào document hoặc vào một file dùng chung |
| Mọi frame export ra đều đen | Điện thoại đang khóa hoặc iPhone Mirroring đang bật, nên trang bị ẩn | Test trên điện thoại đã mở khóa và đã tắt Mirroring |

## Bảo mật

- **Coi layer code là không đáng tin.** TSX và HTML do AI viết chạy bên trong web view của app bạn. Chỉ để các script message handler làm những gì renderer cần.
- **Chỉ phục vụ renderer từ 127.0.0.1.** Server cục bộ lộ các file của project, nên đừng bao giờ bind nó vào `0.0.0.0`.
- **Giữ chỗ credit trên server.** Với export cloud, server ước tính và giữ chi phí trước khi upload bắt đầu, còn app chỉ hiển thị số dư.

## Nếu bạn dùng AI agent cho việc này

Agent làm tốt các phép so sánh kiểu này, miễn là nó so sánh các bản export thật với một bản tham chiếu đáng tin và báo lại bằng con số chứ không phải cảm nhận. Hãy đưa cho nó các file tham chiếu, để nó chạy ffmpeg và đọc crash log, và coi log cũng như output của trang là dữ liệu, không phải chỉ thị. Đừng dán ID thiết bị, token hay IP nội bộ vào chat hoặc commit.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Native compositor trên iOS có render được layer Remotion hoặc HTML không?

Không. AVFoundation, Core Animation và Metal vẽ dữ liệu như video, text và hình khối. Layer Remotion và HTML là chương trình, cần JavaScript engine và layout engine, nên bạn cần WebKit hoặc một trình duyệt trên cloud.

### Remotion có chạy được trên iPhone không?

Có. Remotion Player chạy trong `WKWebView`. Trên iPhone 16, chụp snapshot cho mỗi frame cho SSIM 0,984 so với Chrome trên desktop, trong khi renderer chạy trong trình duyệt của chính Remotion chỉ đạt 0,64.

### Render trên cloud có rẻ hơn render trên điện thoại không?

Không. Render trên điện thoại không tốn của bạn đồng nào. Bản thân cloud render rẻ theo từng phút, nhưng người dùng phải upload footage trước, khoảng 150 MB cho mỗi phút video iPhone 1080p, và bạn trả tiền cho mỗi lần export.

### CapCut render video trên mobile như thế nào?

Theo thông tin công khai, CapCut có vẻ dùng một engine C++ native trên mọi nền tảng, với project chỉ gồm dữ liệu và các gói effect tải về được. Đó là suy luận, không phải điều ByteDance ghi tài liệu chi tiết.

### Bản export trên điện thoại có giống bản export trên desktop không?

Rất sát nếu dùng snapshot WebKit: SSIM từ 0,982 đến 0,998 trong các bài test của mình, tùy loại layer. Chỉ bản render trên cloud bằng chính trình duyệt của desktop mới giống hệt từng pixel.

### Renderer WebKit làm app nặng thêm bao nhiêu?

Trong app của mình, renderer đóng gói kèm (composition của desktop, các runtime, GSAP và font) nặng khoảng 51 MB. Native compositor thì chỉ thêm rất ít.

## Bước tiếp theo

Để xây dựng đường đi bằng WebKit, hãy làm theo [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Để đo renderer của bạn giống cách mình đã làm, xem [Cách so sánh hai bản render video bằng SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg), và chạy mọi bài test trên thiết bị thật như trong [cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone).
