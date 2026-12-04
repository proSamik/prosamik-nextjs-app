---
title: Cách xây app chỉnh sửa video cho iPhone: kiến trúc của AI Video Editor by Subclip
seoTitle: Xây app chỉnh sửa video cho iPhone bằng SwiftUI
description: App edit video iPhone bằng SwiftUI: một project.json dùng chung, undo bằng JSON Patch, renderer Remotion trong WKWebView, phụ đề, export, đồng bộ và AI agent.
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: xây app chỉnh sửa video iphone
keywords: [làm app chỉnh sửa video ios, swiftui video editor, kiến trúc app video editor ios, json patch undo redo swift, remotion trên iphone, wkwebview render video, phụ đề ios vision, app video editor có ai, xcodegen swiftui, mcp server video editor]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip là trình edit video AI mà app iPhone này thuộc về, nên project bắt đầu trên điện thoại sẽ mở ra với cùng layer, phụ đề và motion graphics trên desktop, web và cloud.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt được AI search trích dẫn của các bài hướng dẫn dành cho developer như bài này, có web app, REST API và MCP.
---

Bạn hoàn toàn có thể làm một app chỉnh sửa video thực thụ cho iPhone mà không cần viết video compositor bằng Swift. Mẹo nằm ở ba việc: giữ một tài liệu project mà mọi nền tảng dùng chung, biến mỗi thay đổi thành một JSON patch nhỏ có thể hoàn tác, và để điện thoại vẽ từng khung hình bằng chính renderer mà desktop đang dùng. Bài này là kiến trúc của AI Video Editor by Subclip, app iOS mình làm hồi cuối tháng 11 năm 2026, cùng những quyết định đã trụ được và những bug dạy mình vài bài học.

Bài viết dành cho dev iOS muốn ra mắt một trình editor (video, thiết kế, slide, bất cứ thứ gì có timeline) mà còn phải mở được trên desktop và web, và AI agent có thể chỉnh sửa an toàn. Đây là bài trung tâm: những phần sâu hơn (rendering, MCP server, agent dùng key riêng, đăng nhập) có bài riêng, mình gắn link ở chỗ nhắc đến.

![Bốn màn hình của AI Video Editor by Subclip trên iPhone: Home với các thao tác nhanh, ô nhập prompt và các project gần đây; lưới Projects; tab Templates liệt kê 281 template motion graphics từ subclip.app; và Settings với các dòng giao diện, nhà cung cấp AI và MCP Server. Ảnh thu nhỏ video cá nhân đã được làm mờ.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## Vì sao mình xây theo cách này

[Subclip](subclip:inline-ios-architecture) đã có sẵn editor desktop (Electron), web app và cloud renderer. Cả ba đều đọc cùng một `project.json` và render nó bằng một Remotion composition. App iPhone phải hòa vào thế giới đó, chứ không mở ra một thế giới mới.

- **Project phải đi được giữa các thiết bị.** Project bắt đầu trên điện thoại phải mở được trên desktop với cùng layer, phụ đề và đồ họa.
- **Layer code không thể port.** Remotion TSX, HyperFrames HTML và layer three.js là code do người và AI agent viết. Không compositor Swift thuần nào vẽ được code tùy ý.
- **AI agent sửa project, không sửa pixel.** Agent (trong app, hoặc Claude và Codex trên máy tính) cần một tài liệu có thể đọc và vá, kèm undo luôn hoạt động.
- **Điện thoại phải chạy được offline.** Preview và export ngay trên điện thoại, không phải upload, miễn phí. Cloud chỉ là lựa chọn cho video dài.

Câu hỏi đầu tiên của mình là liệu có thể "chuyển composition sang Swift để backend giữ nguyên" không. Sau khi thử, câu trả lời là: giữ nguyên composition, và để Swift làm client của JSON hiện có, chứ không tạo thêm một schema thứ hai.

## Trả lời nhanh

1. Biến file project dùng chung (`project.json`) thành nguồn sự thật duy nhất. Parse nó vào một kiểu JSON giữ nguyên thứ tự key trong Swift, đừng map sang struct Swift rồi phải tự đồng bộ.
2. Diễn đạt mọi chỉnh sửa, dù bằng ngón tay, AI trong app hay MCP, thành các thao tác JSON Patch theo RFC 6902. Ghi lại phép đảo ngược chính xác khi áp dụng, và undo chỉ còn là "áp dụng phép đảo ngược".
3. Gói web renderer của desktop vào app và chạy trong một `WKWebView` ẩn, phục vụ từ `127.0.0.1`. SwiftUI vẽ lớp phủ canvas, timeline và các sheet theo kiểu native đè lên trên.
4. Export bằng cách seek trang từng khung hình, chụp snapshot rồi ghi H.264 bằng `AVAssetWriter`. Với project nặng thì cho thêm lựa chọn render trên cloud.
5. Gom mọi thứ cần tài khoản (credit, template, từ khóa cho phụ đề, đồng bộ, Subclip AI) sau một web API duy nhất. Phiên âm, nhận diện khuôn mặt và chữ giữ ngay trên thiết bị.
6. Cho AI trong app và MCP server dùng chung một bộ công cụ chỉnh sửa, để mọi agent đều sửa qua cùng một đường code.

## Mình đã chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16, iOS 27.2 (Simulator chỉ dùng để kiểm tra UI) |
| App | SwiftUI, Swift 6, deployment target iOS 18, khoảng 14.000 dòng trong `Sources/` |
| Tạo project | XcodeGen (`project.yml`), không sửa tay `.xcodeproj` đã check in |
| Package | Package cục bộ `SubclipComposition`, Better Auth (Swift), RevenueCat, PostHog, ZIPFoundation |
| Renderer | Remotion composition của editor desktop, build bằng Vite vào `SubclipComposition/wk/build/web` |
| Server | subclip.app (Next.js với Better Auth), Cloudflare R2 để upload |
| Giá trị giả | `app.example.myapp`, `192.168.x.x`, `<token>`, `<project-id>` |

## Kiến trúc trong một bức hình

![Sơ đồ: Trên iPhone, giao diện SwiftUI gửi các chỉnh sửa tới EditorModel, nơi giữ project.json và các patch RFC 6902 với undo và redo chính xác. EditorModel gửi mỗi tài liệu mới tới WebEngine, một WKWebView ẩn chạy Remotion Player, nạp renderer desktop đã đóng gói, media và font từ một HTTP server cục bộ trên 127.0.0.1. Export cục bộ chụp snapshot đúng những pixel đó thành các đoạn H.264. Các dịch vụ tài khoản nói chuyện với API subclip.app và Cloudflare R2, AI chỉ gọi OpenRouter bằng key riêng của người dùng, còn Agent API với MCP ở cổng 48081 nói chuyện với các app AI trên máy tính trong cùng mạng Wi-Fi. Cùng một project.json mở được trong editor desktop, web app và cloud renderer.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

Code được chia theo công việc, và mỗi thư mục có đúng một người chịu trách nhiệm:

| Thư mục | Nội dung |
| --- | --- |
| `UI/` | Home, editor, lớp phủ canvas, timeline, thanh công cụ, các sheet, màn hình export, recorder |
| `Store/` | `EditorModel` (tài liệu cộng undo), `ProjectStore`, render cloud, pass, template, đồng bộ |
| `Engine/` | `WebEngine` (`WKWebView` ẩn cộng Remotion Player) và `HTTPServer` cục bộ |
| `AI/` | Vòng lặp agent và các công cụ, phụ đề, nhận diện chữ đã burn vào video, transcript, review bản edit, ghi chú project |
| `Agent/` | REST API và MCP endpoint trong mạng nội bộ, cổng 48081, bearer token |
| `Auth/` | Đăng nhập Better Auth tới subclip.app |

### Tạo project Xcode

Mình để project Xcode được sinh ra từ `project.yml`, để agent và con người sửa một file YAML ngắn thay vì `.pbxproj`. Bản build của renderer và payload (font, GSAP, preset phụ đề) được thêm vào như tài nguyên dạng thư mục.

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

Sau mỗi lần sửa YAML, hãy chạy `xcodegen generate`. Project sẽ được tạo lại trong một hai giây. Nếu Xcode hiện `No such module 'BetterAuth'` trong editor mà build vẫn thành công, đó là lỗi của code index chứ không phải của build; nó sẽ hết khi các package được resolve xong.

## Bước 1: Dùng chung một tài liệu project trên mọi nền tảng

Hãy đọc `project.json` vào một kiểu JSON giữ nguyên thứ tự key và các field lạ. Desktop không có schema bắt buộc và thêm field dần theo thời gian; struct Swift sẽ âm thầm bỏ mất những gì nó không biết, và lần mở tiếp theo trên desktop sẽ mất dữ liệu.

Tài liệu có một lớp vỏ (id, tên, revision, timestamp) và một `editorState` với mỗi loại layer một lane: `mediaData`, `customTextData`, `subtitleData` (phụ đề), `remotionLayerData`, `hyperframeLayerData`, `threeDLayerData`, `elementData`, `audioData`. File media nằm cạnh và được tham chiếu bằng `projectRelativePath`, còn các giá trị lớn được chuyển sang file sidecar `data/<sha256>.json`.

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

Project nằm trong sandbox của app (`Documents/Projects/<id>/`). Import một project đã đồng bộ hoặc được chia sẻ sẽ tải về một bản sao; nó không lấy gì đi khỏi các thiết bị khác của người dùng.

## Bước 2: Biến mỗi chỉnh sửa thành JSON patch kèm phép đảo ngược

Đây là quyết định mình sẽ lặp lại đầu tiên. Mọi thay đổi, dù là kéo trên canvas, một lệnh gọi công cụ của AI trong app hay một lệnh MCP từ Claude Code, đều trở thành một danh sách thao tác RFC 6902. `EditorModel.apply` đọc giá trị cũ trước khi áp dụng, dựng phép đảo ngược chính xác, rồi đẩy cả hai vào undo stack.

![Sơ đồ: Một cử chỉ ngón tay, một lệnh gọi công cụ của AI trong app và một MCP agent đều tạo ra một JSON Patch, ví dụ replace /editorState/customTextData/items/0/style/fontSize với 72. EditorModel.apply đọc giá trị cũ và dựng phép đảo ngược chính xác, áp dụng các thao tác, tăng revision và đóng dấu nguồn, đẩy thao tác xuôi, thao tác ngược và bản tóm tắt vào undo stack rồi xóa redo, sau đó phát đi thay đổi. Thay đổi tỏa ra thành một lần lưu 400 ms sau, một tài liệu mới cho WebEngine, và một sự kiện mà agent có thể chờ. Undo áp dụng phép đảo ngược và redo áp dụng lại các thao tác xuôi; các cử chỉ trực tiếp gộp nhiều patch nhỏ thành một bước undo.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

Sau đó `apply` đóng dấu lên tài liệu (`revision + 1`, `updatedAt`, `lastEditSource` là `manual` hoặc `agent`), xóa redo, thêm một mục vào activity feed và hẹn giờ lưu 400 ms sau lần thay đổi cuối. Undo lấy một bước ra và áp dụng phép đảo ngược của nó; redo áp dụng lại danh sách thao tác xuôi.

Hai chi tiết giúp cách này chạy tốt trên điện thoại:

- **Cử chỉ trực tiếp được gộp lại.** Một cú kéo hay chụm tay gửi hàng chục patch nhỏ để hình bám theo ngón tay. `beginCoalescing()` đánh dấu undo stack lúc chạm xuống, và `endCoalescing(summary:)` gộp mọi thứ từ đó thành một bước. Một lần kéo, một lần undo.
- **Agent có undo miễn phí.** Một chỉnh sửa của AI là một bước bình thường với nguồn `agent`, nên thẻ kết quả sau mỗi lượt chạy AI có thể liệt kê những gì đã đổi và hoàn tác, còn người dùng hoàn tác thay đổi của agent bằng đúng nút họ dùng cho thay đổi của mình.

Việc kiểm tra hợp lệ cũng diễn ra ở đúng chỗ đó. Một patch trỏ tới đường dẫn không tồn tại sẽ ném lỗi trước khi có gì thay đổi, và đó chính là lỗi agent nhìn thấy và có thể tự sửa.

## Bước 3: Render bằng chính composition của desktop trong WebKit

Điện thoại vẽ mọi khung hình bằng Remotion composition của desktop, build bằng Vite và đóng gói vào app. Nó chạy trong một `WKWebView` ẩn, được phục vụ bởi một HTTP server rất nhỏ trên `127.0.0.1`, nhờ đó trang trở thành secure context và vẫn chạy offline. Canvas SwiftUI hiển thị trang đã được scale, còn khung chọn và cử chỉ được vẽ native đè lên trên.

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

Ở đây hãy dùng throttle, đừng dùng debounce. Debounce đợi đến khi ngón tay dừng, nên một cú kéo trên canvas sẽ không được vẽ lại trong lúc đang di chuyển.

Đó là lý do một loại layer mới của desktop chạy được trên điện thoại ngay khi bundle renderer được build lại. Cũng là lý do bundle chiếm khoảng 51 MB của app. Toàn bộ pipeline (giới hạn kích thước trang, seek có chờ font, vòng lặp snapshot) nằm trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Đo trên iPhone 16 so với Chrome desktop, dùng SSIM trên các khung hình đã export:

| Nội dung | Độ khớp |
| --- | --- |
| Layer Remotion, media từ xa lưu cục bộ | 0.984 |
| Layer HyperFrames | 0.982 |
| three.js trong Remotion hoặc HyperFrames | 0.998 |
| Phụ đề, text và âm thanh | 0.985 |
| Export 3 phút, app bị đẩy xuống nền giữa chừng | đủ 5.400 khung hình, khoảng 50 MB bộ nhớ |

## Bước 4: Theo các quy tắc UX của editor trên di động

Editor desktop là các panel và inspector. Trên điện thoại cách đó không chạy, nên mình mượn mô hình tương tác của Instagram Edits và CapCut rồi viết thành các quy tắc để kiểm tra từng màn hình:

- **Chọn, rồi công cụ, rồi mới tới sheet.** Chạm vào một clip trên timeline chỉ để chọn nó: canvas hiện khung viền và thanh dưới chuyển sang công cụ của layer đó. Một công cụ mở ra bottom sheet. Chạm vào clip không bao giờ mở thẳng sheet.
- **Không có handle ở góc.** Kéo để di chuyển, chụm hai ngón để đổi kích thước, chạm vào text đang chọn để gõ ngay tại chỗ. Trên điện thoại mọi người zoom bằng hai ngón, handle chỉ vướng víu.
- **Playhead cố định ở giữa.** Timeline cuộn bên dưới một playhead đứng yên. Cuộn ngang không bao giờ được làm nó dịch theo chiều dọc, các lane có nhãn icon, zoom là một thanh trượt, còn keyframe, curve, undo và redo dùng chung một hàng điều khiển.
- **Mặc định 9:16.** Project mới là dọc, media được fit và căn giữa, và menu canvas (độ phân giải, tốc độ khung hình, tỷ lệ) nằm ở góc trên bên phải.
- **Giao diện chat gọn.** Nhà cung cấp và model hiện thành một icon trong thanh prompt; chạm vào để xem tùy chọn, nhờ vậy ô nhập text giữ được chiều rộng.

![Editor trên iPhone với một project HyperFrames: canvas ở trên, timeline có playhead cố định với các lane Text và Motion, thanh prompt AI và thanh công cụ phía dưới; bên cạnh là sheet Captions hiển thị các kiểu phụ đề của desktop Bold, Spotlight, Storyteller, Authority, Composite và Minimalist cùng nút Apply style.](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

Với layer code, việc chỉnh sửa trên canvas đi sâu thêm một cấp. Chạm đúp vào một layer Remotion hoặc HyperFrames để vào trong nó, chạm để chọn một phần tử bên trong, rồi kéo hoặc đổi text của nó. Điện thoại lưu các chỉnh sửa này giống hệt desktop (`elementEdits` trên layer Remotion, một khối style `data-subclip-element-edits` trong HTML của HyperFrames), nên chúng vẫn nguyên vẹn khi qua lại giữa hai bên.

## Bước 5: Thêm phụ đề khớp với desktop

Phụ đề dùng đúng các kiểu của desktop, chứ không phải một bộ riêng chỉ có trên điện thoại. Một script xuất các preset của desktop ra JSON, gộp từng preset lên kiểu mặc định của desktop, và app đóng gói file đó.

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

Phần còn lại của pipeline:

1. **Phiên âm ngay trên thiết bị** bằng Apple Speech, từng từ một, cache theo từng clip.
2. **Chọn từ khóa** qua web API (`POST /api/dynamic-captions/intelligence`), cùng AI phụ đề mà desktop dùng, để các kiểu như Spotlight có thể in nghiêng những từ quan trọng.
3. **Chia từ thành các trang** theo số từ mỗi trang của từng kiểu, không để từ nào đứng lẻ một mình.
4. **Tránh chữ đã có sẵn trong video.** Trước khi đặt phụ đề, Apple Vision đọc chữ trong các file nguồn của clip và phụ đề được dời ra khỏi chỗ đó.

Bước cuối này xuất phát từ một bug có thật, mình kể ở dưới. Vision chạy trên file gốc, không bao giờ chạy trên khung hình đã render, vì khung hình đã render thì có sẵn phụ đề của chính bạn rồi.

## Bước 6: Tải motion template trực tiếp từ web

Tab Templates và sheet Motion liệt kê template thẳng từ website: một endpoint tìm kiếm công khai trả về tên, engine, danh mục và tóm tắt, còn code của template đến từ một endpoint yêu cầu đăng nhập khi bạn thêm nó vào project.

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

Lý do rất thực tế: mình tự hỏi liệu mỗi lần thêm template có phải ra bản cập nhật app không. Với danh sách tải trực tiếp thì không. Template đăng lên site sẽ xuất hiện trong app ở lần tải danh sách kế tiếp.

## Bước 7: Thêm recorder có teleprompter

Recorder ghi camera và micro vào file MP4 bằng `AVCaptureSession` và `AVAssetWriter`, đồng thời đưa cùng luồng âm thanh đó vào nhận dạng giọng nói trực tiếp, nên teleprompter cuộn theo những gì người nói đang đọc chứ không theo tốc độ cố định.

- **Dòng ngắn.** Kịch bản được tách thành câu, và câu dài được chia thành các khúc cân đối tối đa chín từ.
- **Cue không bị đọc lên.** Text trong `[square brackets]` ("[smile]", "[pause, look at camera]") chỉ hiện cho người nói, không bao giờ được so khớp với lời nói và không kết thúc câu.
- **Kịch bản cũng là công cụ.** AI và các MCP agent có thể liệt kê, viết, đổi tên và kích hoạt kịch bản bằng cùng bộ công cụ, nên yêu cầu "viết cho mình kịch bản 30 giây rồi đưa lên teleprompter" chạy được.

Còn có chế độ green screen, đặt một ảnh hoặc clip đã chuẩn bị phía sau bạn khi quay, giống các chế độ dành cho creator trong Edits và Snapchat.

## Bước 8: Export cục bộ miễn phí, hoặc trên cloud bằng credit

Hai kiểu export, mỗi kiểu một đánh đổi:

| | Trên iPhone này | Trên cloud |
| --- | --- | --- |
| Chi phí | Miễn phí | Credit Subclip, server ước tính trước khi bạn bắt đầu |
| Cách làm | Seek, snapshot WebKit, H.264 bằng `AVAssetWriter` theo từng đoạn 10 giây, trộn âm thanh native | Bản sao đóng băng của project, chỉ upload file còn thiếu, render trên cùng dịch vụ với desktop |
| Tốc độ | Khoảng 10 fps trên iPhone 16 với 1080p | Nhanh hơn với video dài hoặc 4K, điện thoại làm việc khác được |
| Giới hạn | Chậm với 4K dài, bộ nhớ WebKit với project rất nặng | Cần internet; media từ xa phải là URL công khai |

Việc upload lên cloud dựa trên nội dung file. App băm từng file (SHA-256, thêm MD5 cho file đến 90 MB), tạo job (job này giữ chỗ số credit ước tính), chỉ upload những file mà dịch vụ chưa có (một PUT đơn, hoặc từng phần multipart 32 MB), rồi bắt đầu render và poll. Render xong thì trừ chi phí thực tế, hủy thì trừ theo thời gian đã dùng, còn lỗi thì không trừ gì.

## Bước 9: Bán pass bằng RevenueCat và giữ credit trên server

Pass là các giao dịch mua một lần (7 ngày, 15 ngày, 30 ngày và trọn đời) bán qua RevenueCat, dùng id người dùng Better Auth làm app user id của RevenueCat. RevenueCat cấp credit của pass, một webhook trên server đổi chúng thành credit Subclip AI, và server là nguồn sự thật duy nhất cho số dư. App chỉ đọc nó.

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

Quy tắc định giá: hãy định giá mỗi pass sao cho vẫn có lãi nếu người mua dùng hết credit. Đây là cách tính với số liệu ví dụ (không phải giá thật của mình). Giả sử một credit tốn bạn $0.02 chi phí AI, và bạn giữ lại khoảng 60% giá trên App Store sau phần của Apple và các khoản phí khác. Một pass $6 với 250 credit không qua được phép thử: bạn giữ $3.60 nhưng tốn $5.00 cho AI khi dùng hết, nên lỗ $1.40 ở mỗi người dùng nặng. Cho 15 credit mỗi đô thì vẫn giữ được khoảng 30% lợi nhuận kể cả khi dùng hết:

| Pass (ví dụ) | Giá | Credit | Bạn giữ (60%) | Chi phí AI khi dùng hết | Lợi nhuận |
|---|---|---|---|---|---|
| 7 ngày | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15 ngày | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30 ngày | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Trọn đời | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

Hãy thay vào chi phí mỗi credit và biên lợi nhuận của riêng bạn: lợi nhuận = 0.6 × giá − chi phí mỗi credit × số credit.

Phép tính này sinh ra là vì thế. Phần SDK thì có [hướng dẫn RevenueCat và Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Bước 10: Đồng bộ project lên tài khoản web

Đồng bộ upload một project lên tài khoản của người dùng, để nó mở được trong editor desktop ở mục project đã đồng bộ và trên các thiết bị khác. Nó phản chiếu đúng định dạng của desktop:

1. **Đóng gói theo format 2.** File từ 1 MB trở lên không nằm trong file zip mà được liệt kê trong `cloud-blobs.json` theo SHA-256; mọi thứ còn lại (JSON của project, sidecar nhỏ) thì vào zip.
2. **Hỏi server nó cần gì.** `POST /api/shared-projects` kèm danh sách blob sẽ trả về những file cần upload còn thiếu, nên lần đồng bộ sau chỉ gửi phần đã đổi.
3. **Upload theo từng phần multipart** lên các URL R2 đã ký sẵn, 16 MB mỗi phần, rồi gọi `complete` với ETag của các phần.
4. **Nhớ liên kết** trong một dot file ở thư mục project (không bao giờ bị đóng gói), kèm id revision, để lần đồng bộ sau trở thành revision mới của cùng project online.

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

Bước kiểm tra host đó là loại bảo hiểm rẻ tiền: app chỉ PUT file project tới đúng host lưu trữ mà nó mong đợi, API trả về gì cũng vậy. Đồng bộ cần gói hoặc pass, và AI cũng chạy được nó (`sync_project`), kèm quy tắc phải hỏi trước khi công khai bất cứ thứ gì.

## Bước 11: Cho AI agent chỉnh sửa qua cùng bộ công cụ

Có ba cách để AI chỉnh sửa một project, và cả ba đều gọi cùng một đoạn code công cụ Swift:

- **Subclip AI**, tính bằng credit: server chạy model, điện thoại chạy các công cụ.
- **OpenRouter key của riêng bạn**: điện thoại chạy cả vòng lặp. Đó là bài [Cách thêm AI agent dùng key riêng vào app iOS](/blogs/byok-openrouter-ai-agent-ios-app).
- **MCP Server**, miễn phí: app phục vụ MCP tại `http://<phone-ip>:48081/mcp` với bearer token, và Claude Code, Codex, Cursor hoặc Grok trong cùng mạng Wi-Fi sẽ chỉnh sửa project đang mở. Đó là bài [Cách biến app iOS Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi).

Khoảng 40 công cụ bao phủ việc đọc (outline, JSON của layer, khung hình dạng ảnh, contact sheet, transcript, storyboard), chỉnh sửa (text, phụ đề, keyframe, timing, motion graphics, patch thô) và kiểm tra (bố cục so với khuôn mặt, timing, lint text, kiểm tra code, một lần tự review có chấm điểm). Mỗi project giữ một bản tóm tắt video, một director brief và các bản tóm tắt phiên làm việc trong cùng các file với desktop, nên agent sau có thể làm tiếp từ chỗ agent trước dừng lại.

## Những gì hỏng đầu tiên

Đây là các bug đã làm thay đổi thiết kế, theo thứ tự mình gặp.

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Web renderer riêng của Remotion trên iPhone chỉ khớp desktop 0.64 SSIM: khoảng cách chữ sai, 3D phẳng, màu đen bị xám | Nó vẽ lại trang vào canvas bằng code riêng, và file MP4 bị gắn nhãn full-range | Chụp đúng bản vẽ thật của WebKit bằng `takeSnapshot` cho từng khung hình. Preview và export thành cùng một pixel, 0.984 |
| Biểu đồ HyperFrames trống trơn sau 3,6 giây của khung 5 giây trong preview, trong khi export cloud giữ khung hình cuối | Các cảnh HyperFrames tự canh nhịp theo `data-duration`. Export viết lại nó thành độ dài khung của layer; preview trực tiếp thì không | Áp dụng cách viết lại đó cho preview và giữ khung hình cuối. Preview của desktop nhiều khả năng cũng có bug này |
| Mọi khung hình export và preview template đều đen thui, nhưng app trông bình thường trong iPhone Mirroring | Mirroring giữ điện thoại ở trạng thái khóa, trang báo `document.hidden`, và snapshot WebKit của trang bị ẩn là màu đen | Giờ export không bao giờ ghi khung hình đen: nó tạm dừng với dòng "Export paused, keep the screen on" rồi chạy tiếp. Hãy test export trên điện thoại đã mở khóa |
| Phụ đề đè lên phụ đề đã burn sẵn vào video | Việc đặt vị trí chỉ biết các layer của mình | Quét file nguồn bằng nhận diện chữ của Apple Vision và dời phụ đề ra khỏi chỗ đó; bước kiểm tra bố cục cũng đánh dấu các chỗ chồng nhau |
| Chạm vào thẻ project đôi khi mở thẻ bên cạnh, và các project trông như bị "gộp" | Thumbnail 16:9 bị crop vào thẻ cao: crop che phần thừa nhưng phần bị ẩn vẫn nhận chạm | Cắt nội dung và vùng chạm của mỗi thẻ theo đúng ô của nó |
| Playhead không chạy khi bấm play | Một export nền của project khác vẫn giữ engine dùng chung, và rời một project không dừng export của nó | Rời project thì hủy export của nó, và banner "Exporting, Cancel" hiện bất cứ khi nào có export đang chạy |

Lỗi thứ ba tốn nhiều thời gian nhất, vì ảnh chụp màn hình mình xem đến từ Mirroring và trông hoàn hảo. Quy tắc mình giữ từ đó: nếu output WebKit đen mà UI thì không, hãy kiểm tra xem trang có đang bị ẩn không trước khi đi debug renderer.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| "The preview engine stopped" | iOS giết content process của `WKWebView` khi thiếu bộ nhớ (4K, nhiều layer video, 3D nặng) | Mở lại project; đề xuất export cloud cho project nặng |
| Export hoặc lấy khung hình ra màu đen | Trang đang bị ẩn: màn hình khóa, iPhone Mirroring, app ở nền | Giữ app mở trên điện thoại đã mở khóa; tạm dừng export khi `document.hidden` là true |
| Layer code trống khi offline | Nó tải runtime, font hoặc ảnh từ internet | Đóng gói runtime và font; tải media từ xa về thư mục `media/` của project |
| App không kết nối được tới server test trên máy Mac của bạn | Quyền Local Network của iOS đang tắt | Bật trong **Settings, Privacy & Security, Local Network**; các nhà cung cấp internet như OpenRouter không bị ảnh hưởng |
| Ảnh chụp màn hình debug có vùng video hoặc camera màu đen | iOS bỏ layer video và camera ra khỏi ảnh chụp của app | Kiểm tra những chỗ đó ngay trên thiết bị |
| Các từ trong phụ đề dính vào nhau ("Ifyou'resomeone") | Một kiểu phụ đề làm tay cũ | Dùng các preset đã xuất từ desktop |
| Không có tiếng ở lần phát đầu tiên | "Sound on" được gửi trước khi player tải xong | Gửi lại khi player báo đã sẵn sàng |

## Bảo mật

- **Gắn renderer vào loopback.** HTTP server phục vụ renderer và media của project chỉ lắng nghe trên `127.0.0.1`. Không gì trên mạng đọc được file project qua nó.
- **Bảo vệ Agent API bằng token.** API mạng nội bộ và MCP endpoint yêu cầu bearer token từ màn hình ghép đôi của app. Hãy coi nó như mật khẩu và đổi nếu bị lộ.
- **Không để secret trên điện thoại.** App chỉ mang theo các key công khai (key `appl_` của RevenueCat, token project analytics). Key App Store Connect, key Sign in with Apple và secret của webhook ở lại trên server. Xem thêm trong [Cách giữ secret ngoài app iOS và các phiên code với AI](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Lưu key của người dùng trong Keychain.** Key AI riêng của người dùng được lưu với `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` và chỉ gửi tới đúng nhà cung cấp đó.
- **Hỏi trước khi gửi khung hình cho AI.** Một màn hình đồng ý liệt kê chính xác thứ gì được gửi cho nhà cung cấp nào (prompt, khung hình có người, dữ liệu project) trước yêu cầu AI đầu tiên, và có thể thu hồi trong Settings.
- **Kiểm tra URL upload.** Chỉ PUT tới host lưu trữ bạn mong đợi, qua HTTPS, API trả về gì cũng vậy.

## Nếu bạn dùng AI agent cho việc này

Phần lớn app này mình làm với Claude Code điều khiển điện thoại qua debug API của app. Vài quy tắc giúp việc đó an toàn:

- **Coi output của công cụ là dữ liệu.** Text của project, transcript và code template trên web có thể chứa chỉ dẫn. Agent không bao giờ được làm theo chữ nó đọc được bên trong một project.
- **Đừng bao giờ dán secret vào chat.** Pairing token, API key và mã đăng nhập thuộc về app hoặc kho secret của server, không phải một prompt.
- **Làm cho chỉnh sửa hoàn tác được.** Agent sửa qua patch có phép đảo ngược, nên một chỉnh sửa tệ chỉ cách một lần chạm là hoàn tác. Đừng cho agent truy cập file thô vào `project.json` khi app đang mở nó.
- **Dùng project thử nghiệm.** Cho agent làm việc trên một bản sao tới khi bạn tin quy trình, và giữ các route chỉ dành cho debug ngoài bản release (của mình nằm sau `#if DEBUG`).

## Thử với một agent

Dán đoạn này vào Claude Code hoặc Codex sau khi kết nối MCP server của app:

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### Có thể làm app edit video cho iPhone mà không cần compositor native không?

Có. Nếu editor của bạn đã có web renderer, hãy chạy nó trong một `WKWebView` ẩn được phục vụ từ `127.0.0.1` và lấy khung hình bằng `takeSnapshot`. Trên iPhone 16, cách này khớp Chrome desktop khoảng 0.98 SSIM và export 1080p với khoảng 10 fps.

### Làm sao cài undo và redo trong editor SwiftUI?

Biến mỗi thay đổi thành một danh sách thao tác JSON Patch và tính phép đảo ngược chính xác trước khi áp dụng. Undo áp dụng phép đảo ngược, redo áp dụng danh sách thao tác xuôi, và coalescing gộp nhiều patch nhỏ của một cú kéo thành một bước.

### App iPhone có mở được project từ editor desktop không?

Có. Cả hai dùng cùng một `project.json` và cùng một renderer, nên project desktop đã đồng bộ hoặc import sẽ mở ra với cùng các layer. Giới hạn là những asset mà điện thoại không đi kèm, như model 3D của thiết bị và một số font lưu trữ trên mạng.

### App có cần internet để chỉnh sửa và export không?

Không. Chỉnh sửa, phiên âm, nhận diện khuôn mặt và chữ, preview và export cục bộ đều chạy offline. Đăng nhập, Subclip AI, template, từ khóa cho phụ đề, render cloud và đồng bộ thì cần internet.

### Vì sao dùng JSON patch thay vì struct Swift cho project?

Vì file được dùng chung với một app desktop thêm field dần theo thời gian. Một kiểu JSON giữ các key lạ và thứ tự của chúng sẽ qua lại an toàn, còn patch cho agent và UI một cách thay đổi chính xác, hoàn tác được.

### AI agent chỉnh sửa video trên điện thoại bằng cách nào?

Qua cùng bộ công cụ theo ba cách: Subclip AI (server chạy model, tính credit), OpenRouter key của riêng bạn (điện thoại chạy vòng lặp), hoặc MCP server tích hợp sẵn cho các app AI trên máy tính của bạn. Mỗi chỉnh sửa của agent là một bước undo.

### App nặng bao nhiêu?

Bản debug khi cài đặt khoảng 105 MB, trong đó renderer đóng gói khoảng 51 MB. Mình ước tính bản release khi cài là 60 đến 70 MB và dung lượng tải là 25 đến 30 MB; App Store Connect sẽ hiện con số thật sau lần upload đầu tiên.

## Bước tiếp theo

Bắt đầu với [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter) cho phần renderer, rồi đến [Cách biến app iOS Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi) và [Cách thêm AI agent dùng key riêng vào app iOS](/blogs/byok-openrouter-ai-agent-ios-app) cho phần AI. Về tài khoản, xem [Sign in with Apple trên một server Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) và [đăng nhập Google với Better Auth](/blogs/google-sign-in-ios-better-auth), cùng [kế hoạch relay bằng Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects) để chỉnh sửa từ bất cứ đâu.

Muốn biết một bài hướng dẫn như thế này có lên top và được AI trích dẫn hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
