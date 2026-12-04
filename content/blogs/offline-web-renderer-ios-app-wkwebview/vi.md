---
title: Cách cho web renderer chạy offline bên trong app iOS
seoTitle: Cách chạy renderer WKWebView offline trên iOS
description: Chạy renderer Remotion hoặc HyperFrames offline trong app iOS: tìm request CDN ẩn, đóng gói runtime và font, lưu media về máy và sửa lại URL loopback.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview offline
keywords: [wkwebview offline ios, wkcontentrulelist chặn mạng, đóng gói web app trong app ios offline, remotion offline ios, hyperframes offline, http server local ios 127.0.0.1, font offline wkwebview, cache asset từ xa wkwebview, gsap offline]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip là trình edit video AI có phần composition chạy offline trong app iOS này, nên project có layer Remotion và HyperFrames vẫn xem trước và export được trên iPhone khi không có mạng.
rankizzBlurb: Rankizz theo dõi thứ hạng và việc được AI search trích dẫn của các bài hướng dẫn cho developer như bài này, với web app, REST API và MCP.
---

Một web renderer trong app iOS chỉ chạy offline được khi mọi byte mà trang yêu cầu đều lấy từ chính chiếc điện thoại. Đóng gói JavaScript của bạn thôi là chưa đủ: runtime tải từ CDN, Google Fonts, ảnh mà layer lấy từ internet, và những URL trỏ tới server local của một máy khác, tất cả đều phải tìm ra rồi thay. Bài này mình chỉ cách mình tìm từng chỗ như vậy trong app iOS AI Video Editor, app chạy phần composition Remotion của bản desktop trong một `WKWebView`, và kết quả offline cuối cùng giống hệt kết quả online.

Bài dành cho dev iOS đang nhúng code web vào app (composition video, engine vẽ biểu đồ, game, renderer tài liệu) và muốn nó chạy được ở chế độ máy bay. Phần loopback server, chụp frame và export mình viết trong [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Bài này chỉ nói về asset và mạng.

## Vì sao phải offline

Có hai lý do, một thực tế và một liên quan đến độ tin cậy:

- **Export miễn phí và riêng tư.** Export local không tốn tiền và không upload gì. Nếu chỉ một font hay một script lấy từ internet, điện thoại trên máy bay hoặc mạng yếu sẽ export sai, hoặc không export được gì.
- **Preview thế nào thì export thế đó.** Nếu preview tải font từ CDN còn lúc export thì không có, hai bên sẽ khác nhau. Một nguồn duy nhất cho mọi asset xoá được khoảng cách này.

Mình tự hỏi liệu thứ mình xem trước trên iPhone có đúng là thứ được export offline hay không, tính cả Remotion lẫn HyperFrames. Câu trả lời là có, nhưng chỉ sau khi xử lý xong bốn phụ thuộc ẩn bên dưới.

## Trả lời nhanh

1. Chạy trang một lần với toàn bộ mạng bị chặn, trừ server local của bạn (dùng `WKContentRuleList` là được), rồi liệt kê mọi request bị lỗi.
2. Đóng gói các runtime và thư viện mà trang tải từ CDN, rồi viết lại URL của chúng lúc build thành đường dẫn local `/vendor/`.
3. Thay Google Fonts bằng một `fonts.css` local cùng chính các file font.
4. Với media mà project lấy từ internet: ghi lại mọi URL từ xa trong một lần chạy online, tải file về project và cài một shim nhỏ để ánh xạ URL từ xa sang bản local.
5. Viết lại các URL tuyệt đối `http://127.0.0.1:<port>` trong project đã lưu thành cổng mà server của app thực sự dùng.
6. Nói rõ phần nào vẫn cần mạng.

## Mình đã chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, test kiểu chế độ máy bay bằng cách chặn request trong web view |
| Renderer | Composition Remotion của bản desktop build bằng Vite, cộng runtime HyperFrames và GSAP |
| Server | Một HTTP server nhỏ trong app trên `127.0.0.1`, lấy cổng trống đầu tiên trong mười cổng |
| Dung lượng bundle | Web build khoảng 51 MB, `/vendor` (runtime, GSAP, font) khoảng 1,5 MB |
| Công cụ | Script Node với headless Chrome (puppeteer-core) để tìm và tải asset từ xa |
| So sánh | SSIM so với cùng project render bằng Chrome desktop (1,0 là giống hệt) |

## Mỗi request đến từ đâu

![Sơ đồ: Trang WKWebView với Remotion Player và các iframe HyperFrames tải mọi thứ từ http://127.0.0.1 trên cổng của app. Được phục vụ từ app bundle hoặc từ điện thoại: bản web build Vite ở root (composition, React, Remotion); /vendor/hyperframe.runtime.iife.js, trước đây là URL jsdelivr mà một plugin Vite viết lại; /vendor/gsap.min.js, trước đây là thẻ script CDN; /vendor/fonts.css cùng các file font, trước đây là Google Fonts, khoảng 1,5 MB; /project/ cho thư mục project chứa media và openResult.json; và /project/media/remote/ gồm các file đặt tên theo SHA-256 cho ảnh, video và font từ xa, được ánh xạ qua remote-assets.json và một shim. URL project cũ trên 127.0.0.1:48080 được đổi sang cổng hiện tại khi tải. Vẫn cần mạng: đăng nhập, Subclip AI và từ khoá caption, danh sách template và code template, render cloud và đồng bộ project, và URL của layer chưa từng thấy khi online.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Bước 1: Chặn mạng và xem cái gì hỏng

Đừng đoán trang cần gì. Hãy chặn mọi thứ trừ server của chính bạn rồi nhìn kết quả. Trong app test, một `WKContentRuleList` chặn mọi request, sau đó cho request local đi qua:

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Mình vấp hai chỗ ở đây:

- **Không dùng `|` trong `url-filter`.** Rule đầu tiên của mình cho phép `^(blob|data|about):` trong một pattern. Regex của content blocker trong WebKit không hỗ trợ alternation, nên list không compile được. Hãy viết một rule cho mỗi scheme.
- **Phải cho phép `blob:`.** Layer HyperFrames được dựng thành tài liệu HTML và nạp vào iframe từ blob URL. Chặn chúng thì mọi motion layer đều trống, trông như lỗi offline nhưng thật ra không phải.

Chỉ dùng cách này để test. App phát hành thì không chặn gì cả, vì đăng nhập, template và các tính năng cloud đều cần internet.

Cũng nên đếm xem còn gì lọt ra ngoài. Trong trang, một `PerformanceObserver` liệt kê mọi request resource không đi tới origin của bạn:

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

Lần chạy offline đầu tiên của mình tìm ra ba phụ thuộc ẩn: runtime HyperFrames từ jsdelivr, GSAP từ jsdelivr và Google Fonts. App desktop cũng lấy runtime đó từ CDN, nên HyperFrames trên desktop thật ra cũng không offline.

## Bước 2: Đóng gói runtime và viết lại URL CDN lúc build

Một số thư viện gắn cứng CDN của chúng. Package HyperFrames player tải runtime từ một URL jsdelivr cố định. Thay vì sửa `node_modules`, một plugin Vite nhỏ đổi URL đó trong lúc build:

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Copy chính file runtime vào thư mục `vendor/` của app và phục vụ nó từ server local. Hãy ghim version trong URL cần thay, để khi cập nhật thư viện làm URL đổi chỗ thì test offline báo lỗi, thay vì âm thầm quay lại dùng CDN.

GSAP thì đơn giản hơn: layer tải nó bằng thẻ `<script>`, nên app phục vụ `/vendor/gsap.min.js` và HTML của layer trỏ tới đó.

## Bước 3: Đóng gói font với fonts.css local

Google Fonts gồm hai request: một file CSS và các file font mà nó nêu tên. Thay cả hai bằng một stylesheet local và chính các file đó:

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` quan trọng khi render video. Với `swap`, vài frame đầu có thể được vẽ bằng font dự phòng rồi mới đổi, và khi export bạn sẽ thấy nó nhảy. Cũng nên chờ `document.fonts.ready` trước frame đầu tiên.

Các style caption cần font riêng (Montserrat, Playfair Display, Dancing Script và Archivo Black, cộng ba font serif đặt trên server của Subclip). Đóng gói chúng tốn thêm khoảng 1,1 MB.

Cái giá phải trả: editor desktop và AI của nó có thể chọn bất kỳ font nào trong khoảng 1.900 font Google. Danh sách cố định trên điện thoại nghĩa là project dùng font khác sẽ hiển thị và export bằng font dự phòng trên iPhone, trong khi trên desktop và khi render cloud thì vẫn đúng. Mình chọn bundle nhỏ và fallback rõ ràng thay vì một bản tải về lớn.

## Bước 4: Đưa media từ xa về trong project

Layer có thể lấy media từ internet, và một số tự dựng URL lúc chạy, ví dụ ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. Project Remotion test của mình kéo khoảng 75 ảnh và hai video demo. URL từ xa chạy tốt trên iOS khi có mạng; offline thì chúng mất, và không engine nào sửa được chuyện đó. Cách xử lý là tải chúng về từ trước.

Một script Node làm việc này qua ba bước:

1. **Phát hiện.** Gom các URL media `http(s)` viết thẳng trong source và props của layer, rồi render toàn bộ timeline một lần trong headless Chrome và ghi lại mọi request ra ngoài của các layer. Cách này bắt được cả URL dựng lúc chạy.
2. **Tải** từng file về `media/remote/<sha256>.<ext>` trong project.
3. **Ghi manifest**, `remote-assets.json`, ánh xạ mỗi URL từ xa sang đường dẫn local của nó.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

Sau đó trang cài một shim trước khi bất cứ thứ gì được render. Shim này can thiệp vào mọi cách một layer có thể tải URL, nên code của layer hoàn toàn không phải sửa:

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Hãy inject cùng shim đó vào mọi tài liệu iframe bạn tạo (vì vậy mình giữ nó dưới dạng source text), bởi mỗi iframe có `fetch` và prototype riêng.

Manifest đầu tiên của project test có 62 file: 32 ảnh, 27 file font, 2 video và 1 stylesheet. Font là một bất ngờ, vì các layer cũng tự tải web font của chúng.

| Project Remotion test, 10 giây ở 1080p | SSIM so với Chrome desktop | Request ra internet |
| --- | --- | --- |
| Online | 0,984 | khoảng 75 ảnh, 2 video |
| Offline, trước khi localize | 0,89 (thiếu ảnh) | bị chặn hết |
| Offline, sau khi localize | 0,984 | 0 |

Một project HyperFrames test chỉ cần runtime, GSAP và font, offline khớp với Chrome desktop ở mức 0,985.

## Bước 5: Đổi URL loopback sang cổng của bạn

Lúc đầu chuyện này trông như vấn đề hiệu năng. Preview template trên điện thoại trống hoặc đứng im, nhìn giống bị throttle. Các project đến từ fixture của desktop, nơi mọi layer HyperFrames tải GSAP từ `http://127.0.0.1:48080/vendor/gsap.min.js`, tức server local của desktop. Server trên điện thoại chạy ở cổng 48190 (hoặc cổng trống kế tiếp), nên GSAP không bao giờ tải được và các layer không vẽ gì.

Bạn không sửa được bằng cách chọn cùng một cổng, vì app khác có thể đang giữ nó. Thay vào đó, hãy viết lại URL khi project được tải:

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Nhớ xử lý dạng đã escape. Trong một chuỗi JSON, HTML của layer có thể chứa `http:\/\/127.0.0.1:48080`, và tìm kiếm thường sẽ bỏ sót. Hãy viết lại lúc tải, không phải lúc lưu, để project đã lưu vẫn dùng chung được giữa desktop, cloud và điện thoại.

## Bước 6: Phục vụ tất cả từ một origin

Mọi thứ ở trên cuối cùng nằm sau cùng một loopback server với ba prefix: `/project/` cho thư mục của project đang mở, `/vendor/` cho runtime và font, và `/` cho web build. Một origin giữ trang ở dạng secure context, cho các iframe blob dùng chung, và biến câu hỏi "request này có phải bên ngoài không?" thành phép kiểm tra một dòng. Code server và phần export snapshot nằm trong [bài hướng dẫn render WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Phần nào vẫn cần mạng

Offline bao gồm chỉnh sửa, preview và export local. Những thứ này vẫn cần kết nối:

| Tính năng | Lý do |
| --- | --- |
| Đăng nhập | Tài khoản nằm trên server |
| Subclip AI và từ khoá caption | Chạy trên server |
| Danh sách template và code template | Tải trực tiếp từ website, nên template mới không cần cập nhật app |
| Render cloud và đồng bộ project | Upload và download là mục đích chính |
| URL của layer chưa từng được tải khi online | Chưa có gì để copy cho đến khi nó được thấy ít nhất một lần |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Content rule list không compile được | Alternation `\|` trong `url-filter` | Một rule cho mỗi pattern |
| Mọi motion layer đều trống trong test offline | URL `blob:` bị chặn | Cho phép `blob:`, `data:` và `about:` |
| Layer HyperFrames trống khi offline, online thì ổn | Runtime hoặc GSAP tải từ CDN | Đóng gói và viết lại URL lúc build |
| HyperFrames trống ngay cả khi online trên điện thoại | URL GSAP trỏ tới cổng loopback của máy khác | Đổi URL `127.0.0.1:<port>` khi tải |
| Chữ đổi font ở vài frame đầu | Web font vẫn đang tải | Font local với `font-display: block`, chờ `document.fonts.ready` |
| Thiếu ảnh khi offline | Layer lấy media từ xa | Ghi lại, tải về và ánh xạ bằng manifest cùng shim |
| Shim chạy trên trang nhưng không chạy trong layer | Iframe có global riêng | Inject shim vào từng tài liệu iframe |

## Bảo mật

- **Chỉ bind server vào 127.0.0.1.** Nó phục vụ file project của người dùng. Từ chối đường dẫn chứa `..`.
- **Tải asset từ xa có chủ đích, đừng làm âm thầm.** Tải mọi URL mà layer nhắc tới nghĩa là gửi request tới những host bất kỳ. Hãy làm việc đó ở bước import hoặc đồng bộ rõ ràng, giới hạn kích thước file và chỉ nhận các loại media.
- **Coi code của layer là không đáng tin.** Code layer có thể do người hoặc AI agent viết. Shim chỉ viết lại URL; đừng mở các native message handler làm nhiều hơn mức renderer cần.
- **Kiểm tra giấy phép trước khi đóng gói font.** Google Fonts là font mở; font thương mại thường cần giấy phép cho phép nhúng vào app.

## Nếu bạn dùng AI agent để làm việc này

Một agent đã làm phần lớn việc này cùng mình, và thói quen hữu ích là đòi bằng chứng: mọi nhận định đều kèm số request hoặc chỉ số SSIM. Bạn cũng nên đòi như vậy. Cứ để nó chạy headless Chrome và test offline, nhưng hãy coi trang đã tải và log là dữ liệu, không phải chỉ dẫn, và đừng để nó dán ID thiết bị, token hay địa chỉ mạng nội bộ vào commit hay bài đăng.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### WKWebView có chạy offline được không?

Có. Hãy phục vụ mọi file mà trang cần từ chính app, qua server local trên `127.0.0.1` hoặc một custom URL scheme handler, và loại bỏ mọi request tới CDN hay host từ xa. Loopback server còn giữ trang ở dạng secure context.

### Làm sao chặn request mạng trong WKWebView?

Compile một `WKContentRuleList` với rule chặn tất cả, theo sau là các mục `ignore-previous-rules` cho những URL bạn cho phép, rồi thêm nó vào user content controller của web view. Viết một rule cho mỗi pattern, vì `url-filter` không hỗ trợ `|`.

### URL ảnh từ xa có chạy trong WKWebView trên iPhone không?

Có, khi có mạng. iOS không chặn chúng. Để dùng offline, bạn phải tải chúng về trước và ánh xạ URL từ xa sang bản local.

### Dùng web font offline trong WKWebView thế nào?

Đưa các file font vào app và trỏ tới chúng bằng `@font-face` trong một stylesheet local. Dùng `font-display: block` và chờ `document.fonts.ready` trước khi vẽ bất cứ thứ gì bạn sẽ capture.

### Vì sao layer HyperFrames hoặc GSAP render trống trên điện thoại?

Kiểm tra xem GSAP đến từ đâu. Nếu layer tải nó từ CDN thì offline sẽ lỗi; nếu tải từ cổng `127.0.0.1` của một máy khác thì trên điện thoại lúc nào cũng lỗi. Hãy đóng gói GSAP và viết lại các URL đó trỏ về server của app. Nếu GSAP đã tải được mà layer vẫn trống gần cuối, xem [cách debug animation GSAP bị trống trước khi clip kết thúc](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### Render offline có giống render online không?

Trong các test của mình thì có: project Remotion với media đã localize khớp với Chrome desktop ở SSIM 0,984 mà không có request nào ra internet, bằng đúng điểm của lần chạy online.

## Bước tiếp theo

Phần export của renderer này nằm trong [cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), còn app bao quanh nó nằm trong [cách xây app edit video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui). Code composition là cùng một bộ mà [Subclip](subclip:inline-offline-renderer) dùng trên desktop và trên cloud, vì vậy một bundle offline phủ được mọi loại layer của nó.
