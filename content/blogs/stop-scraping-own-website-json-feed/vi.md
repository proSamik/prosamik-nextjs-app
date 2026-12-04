---
title: Đừng scrape chính website của bạn từ app: chuyển dữ liệu sang JSON feed có fallback
seoTitle: Đừng scrape website của mình từ app iOS: dùng JSON feed
description: Thay việc parse HTML trong app iOS bằng JSON feed từ Next.js API, ra app trước với fallback, rồi cache danh sách để dùng được cả khi offline.
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: api hay scrape web trong app mobile
keywords: [api hay scrape web trong app mobile, đừng scrape website của mình, json feed cho app ios, cache then network swift, nextjs route handler json feed, parse html trong app ios dễ vỡ, api tương thích ngược ios, swift urlsession cache json, tách app khỏi markup website]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: AI Video Editor của Subclip trên iPhone tải 281 template motion graphics từ feed của subclip.app như mô tả ở đây, poster và preview đều nằm trong một JSON reply.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Nếu app của bạn đọc dữ liệu từ HTML của chính website mình, nó sẽ hỏng đúng ngày có người thiết kế lại trang đó. Cách sửa khá nhỏ: thêm các field app cần vào một JSON endpoint, cho app đọc nó trước, và chỉ giữ đoạn parse HTML cũ làm fallback cho đến khi thay đổi trên server lên live. Sau bài này, bạn sẽ biết cách chuyển đổi mà không cần phối hợp release, và cách cache danh sách để nó vẫn hiện khi offline.

Chuyện này xảy ra với app iPhone của mình. AI Video Editor của Subclip hiển thị 281 template motion graphics từ subclip.app. Tên và danh mục lấy từ một API đàng hoàng, nhưng ảnh poster và video preview của từng template thì mình nhặt từ trang gallery công khai bằng regular expression. Code bên dưới được rút gọn từ các file Swift và Next.js thật.

![Sơ đồ: trước đây app iPhone gọi search API lấy tên và danh mục, rồi tải HTML của trang gallery công khai và dùng regex nhặt link poster và preview, cách này hỏng khi layout trang đổi. Sau khi sửa, app hiển thị danh sách đã cache, rồi lấy name, category, posterUrl, previewUrl và portrait từ search API trong một reply. App chỉ tải trang gallery khi một entry không có posterUrl, lưu danh sách vào web-templates.json trong thư mục Caches, và chỉ tải code của template khi có người dùng nó.](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## Vì sao scrape chính website của mình là vấn đề

Nghe thì vô hại vì bạn sở hữu cả hai phía. Nhưng không phải vậy:

- **Trang web được làm cho con người.** Ai thiết kế lại gallery sẽ nghĩ đến khách truy cập, chứ không nghĩ đến một app đang grep markup của họ. Layout mới, field bị đổi tên hay phiên bản framework khác sẽ âm thầm thay đổi thứ regex nhìn thấy.
- **App không sửa nhanh được.** Trang web đổi chỉ cần một lần deploy. App hỏng thì phải chờ build mới, chờ App Review và chờ người dùng cập nhật.
- **Nó hỏng trong im lặng.** Trong trường hợp của mình, không có gì crash. Template vẫn hiện, vẫn có tên, nhưng là những thẻ xám không có thumbnail hay preview. Không ai nhận được lỗi nào để báo cáo.
- **Nó nặng.** App tải cả trang gallery mỗi lần refresh chỉ để đọc vài trăm cái link.

Phản ứng đầu tiên của mình khi Claude chỉ ra rủi ro này là "xin lỗi, mình không hiểu". Nói đơn giản thì thế này: app lấy thông tin chi tiết từ một danh sách làm cho app, nhưng lấy hình ảnh từ một trang làm cho con người, mà trang làm cho con người thì hay thay đổi.

## Trả lời nhanh

1. Tìm xem app đang scrape gì (ở đây là `posterUrl`, `previewUrl` và hướng ngang/dọc) và kiểm tra xem server đã có những giá trị đó chưa.
2. Thêm chúng vào JSON endpoint mà app vốn đã gọi. Thêm field không làm hỏng client hiện có.
3. Trong app, dùng các field JSON khi có, và chỉ tải rồi parse HTML khi chúng bị thiếu.
4. Ra app khi nó sẵn sàng, deploy server khi nó sẵn sàng. Thứ tự nào cũng chạy được.
5. Cache danh sách tốt gần nhất trên thiết bị, hiển thị nó trước, rồi thay thế sau khi gọi mạng xong.
6. Xóa HTML fallback khi mọi server đã trả về các field mới.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Web | Route handler của Next.js App Router tại `/api/motion-templates/search` |
| App | App iPhone SwiftUI, `URLSession`, `JSONSerialization` |
| Dữ liệu | 281 template (HyperFrames, Remotion và HTML/CSS), mỗi cái có một ảnh poster và một video preview |
| Cache | Một file JSON trong thư mục Caches của app |
| Placeholder trong bài | `app.example.com`, `/api/templates/search`, `/templates` |

## Bước 1: Tìm xem app đang scrape gì

Hãy tìm đoạn parse HTML trong app. Trong app của mình, có một hàm chạy regular expression trên dữ liệu trang nhúng sẵn của trang gallery:

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

Pattern này phụ thuộc vào đúng thứ tự field và cách escape của dữ liệu mà web framework serialize vào trang. Chỉ cần đổi component gallery là nó hỏng. Hãy ghi lại mọi giá trị mà scraper lấy ra. Đó chính là các field mà feed của bạn cần có.

## Bước 2: Thêm field vào JSON feed

Xem trang web lấy các giá trị đó từ đâu. Trong trường hợp của mình, mọi bản ghi template trên server đã có sẵn `posterUrl`, `previewUrl`, `width` và `height`, chỉ là search feed không đưa chúng vào. Thay đổi chỉ là ba dòng trong route handler:

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

Thêm field là tương thích ngược. Ô tìm kiếm của website, cũng dùng feed này, sẽ bỏ qua những field nó không đọc. Hãy để lại comment ghi rằng có app phụ thuộc vào cấu trúc này, để người sau không cắt bớt đi.

Sau khi deploy, bạn sẽ thấy các field mới bằng curl:

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## Bước 3: Đọc feed trước, rồi mới fallback sang trang web

App không nên chờ server deploy, và server cũ (hoặc response cache ở CDN) có thể vẫn trả về cấu trúc cũ một lúc. Vì vậy app lấy các field mới khi có, và chỉ tải trang khi có entry nào đó thiếu chúng:

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

Có ba chi tiết quan trọng:

- **Fallback dùng `try?`.** Nếu việc tải trang hoặc regex thất bại, template vẫn hiện, chỉ là không có hình. Chính feed quyết định danh sách có tải được hay không.
- **Fallback theo từng field.** Mỗi field ưu tiên lấy từ feed, và chỉ dùng giá trị scrape được khi feed không gửi nó.
- **Một comment có ghi điều kiện bỏ.** Comment của mình ghi rằng fallback có thể bỏ khi mọi server đã trả về các field này. Thiếu ghi chú đó, code chết sẽ nằm lại mãi.

Mình đã kiểm tra trên điện thoại trước khi deploy server: cả 281 template đều hiện thumbnail, thông qua fallback. Sau khi deploy, cùng bản build đó dùng feed và không bao giờ tải trang nữa.

## Bước 4: Cache danh sách và refresh ngầm

Template xuất hiện ở màn Home, tab Templates và sheet Motion của editor, nên danh sách phải hiện ngay và chạy được khi offline. App hiển thị danh sách đã lưu gần nhất trước, rồi thay thế khi mạng trả lời:

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **Đừng bao giờ thay một danh sách tốt bằng danh sách rỗng.** Response rỗng được coi là lỗi, nên một lần deploy hỏng không thể xóa sạch cache.
- **Chỉ hiện lỗi khi không có gì để hiển thị.** Nếu đã có danh sách cache, refresh thất bại sẽ im lặng.
- **Caches, không phải Documents.** iOS có thể xóa thư mục Caches khi thiếu dung lượng, và điều đó ổn với dữ liệu bạn tải lại được.
- **Dữ liệu nặng thì tải khi dùng.** Danh sách thì nhỏ. Source code của template đến từ một endpoint riêng, chỉ khi ai đó bấm "Use template", và endpoint đó cần tài khoản đã đăng nhập.

Template mới đăng trên website sẽ hiện ở lần tiếp theo ai đó mở các màn này, không cần cập nhật app. Kéo để refresh trong tab Templates sẽ gọi `load(force: true)`.

## Bước 5: Ra theo thứ tự nào cũng được, rồi xóa fallback

Vì app xử lý được cả hai cấu trúc nên không cần phối hợp release:

| Tình huống | App làm gì |
|---|---|
| Server cũ, app mới | Feed không có `posterUrl`, app tải trang và parse nó (như trước) |
| Server mới, app cũ | App cũ bỏ qua các field mới và tiếp tục parse trang |
| Server mới, app mới | App chỉ dùng feed; trang không bao giờ được tải |
| Offline | App hiển thị danh sách đã cache; ảnh và preview tải từ URL của chúng khi có mạng lại |

Khi server đã deploy xong và các phiên bản app cũ không còn nữa, hãy xóa fallback và regex. Trước đó chúng không tốn gì khi feed đầy đủ, vì trang không bao giờ được tải.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Template hiện tên nhưng thẻ màu xám | Scraper không còn khớp sau khi trang thay đổi | Thêm các field media vào feed; đây chính là lỗi mà việc chuyển đổi này ngăn chặn |
| Field mới không xuất hiện sau khi deploy | CDN vẫn đang trả response cũ đã cache (`s-maxage=3600`) | Chờ hết thời gian cache hoặc purge nó; trong lúc đó app dùng fallback |
| App vẫn tải trang sau khi deploy | Có ít nhất một entry không có `posterUrl` | Tìm các template thiếu media trên server; việc kiểm tra theo "bất kỳ entry nào" là chủ ý |
| Danh sách rỗng khi offline ở lần mở đầu | Chưa có cache | Bình thường; lần mở đầu tiên cần mạng một lần |
| Feed trả về mảng `entries` rỗng | Deploy hỏng hoặc lỗi filter trên server | App giữ danh sách đã cache vì response rỗng bị tính là lỗi; hãy sửa server |

## Bảo mật

- **Feed công khai chỉ nên trả dữ liệu công khai.** URL poster và preview vốn đã công khai trên trang. Source code template vẫn nằm sau endpoint yêu cầu đăng nhập.
- **Đừng tin URL một cách mù quáng.** App tải ảnh và video từ bất cứ gì feed chỉ định. Hãy phục vụ chúng từ domain CDN của bạn và giữ feed trên HTTPS.
- **Định danh client của bạn.** App của mình gửi header `X-Subclip-Client`. Đó không phải bảo mật, nhưng nhờ nó bạn thấy được traffic của app trong log và rate limit riêng được.
- **Header cache cho feed công khai thì ổn, cho dữ liệu cá nhân hóa thì không.** `public, s-maxage` hợp lý ở đây vì mọi người dùng đều nhận cùng một danh sách.

## Nếu bạn dùng AI agent cho việc này

- Nhờ agent liệt kê mọi chỗ app parse HTML từ domain của chính bạn. Đây là một lần audit nhanh và rất đáng làm.
- Cho nó thêm field vào API mà không xóa hay đổi tên field nào, và chạy type-check phần web trước khi bạn deploy.
- Bắt nó test app với server production hiện tại trước khi deploy, để đường fallback được chứng minh là chạy.
- Nhờ nó giải thích rủi ro bằng ngôn ngữ dễ hiểu nữa. Mình cần điều đó, và chính nó khiến thay đổi này dễ được đồng ý.

## Test cùng agent

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## Câu hỏi thường gặp

### App scrape chính website của mình có tệ không?

Có, với bất cứ thứ gì app phụ thuộc vào. Trang web được thiết kế cho con người và thay đổi theo mỗi lần redesign, còn app thì không sửa được nếu không có bản release mới. JSON endpoint là một hợp đồng ổn định.

### Mình có cần release app và server cùng lúc không?

Không. Nếu app ưu tiên các field JSON mới và fallback về nguồn cũ khi chúng thiếu, bạn có thể ra cái nào trước cũng được.

### Thêm field vào API có làm hỏng client hiện có không?

Thường là không. Client JSON bỏ qua các field mà nó không đọc. Xóa hoặc đổi tên field mới là thứ làm hỏng client.

### Làm sao để danh sách trong app SwiftUI hiện ngay lập tức?

Lưu response tốt gần nhất vào một file trong thư mục Caches, hiển thị nó trước, rồi refresh từ mạng và chỉ thay thế nếu danh sách mới không rỗng.

### Mình có cần cập nhật app để hiện mục mới từ website không?

Không, nếu app đọc danh sách từ API lúc chạy. Mục mới sẽ xuất hiện ở lần app refresh danh sách tiếp theo.

### Khi nào mình có thể xóa HTML fallback?

Khi mọi server đã trả về các field mới và các phiên bản app cũ cần đến trang web không còn được dùng nữa. Hãy để lại comment trong code ghi điều kiện này.

## Bước tiếp theo

Để biết phần còn lại của app được xây thế nào, hãy đọc [kiến trúc của AI Video Editor của Subclip](/blogs/build-video-editor-app-iphone-swiftui). Về phía server, xem [host app Next.js trên VPS riêng với Coolify](/blogs/host-nextjs-on-vps-with-coolify). Cùng ý tưởng đó, một bản sao máy đọc được và sạch thay vì scrape trang, nằm sau [llms.txt và bản Markdown song song cho AI agent](/blogs/llms-txt-and-markdown-twins-for-ai-agents). Các template trong bài này chính là những template trong app iPhone của [Subclip](subclip:inline-templates-feed).
