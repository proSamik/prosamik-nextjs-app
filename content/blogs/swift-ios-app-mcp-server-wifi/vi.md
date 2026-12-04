---
title: Biến app iOS Swift thành MCP server để AI agent trong cùng Wi-Fi dùng được
seoTitle: Xây MCP server ngay trong app iOS Swift
description: Chạy MCP qua Streamable HTTP trong app iPhone Swift bằng Network.framework và bearer token, rồi kết nối Claude Code, Codex, Cursor, Grok qua Wi-Fi.
category: MCP server
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: mcp server trong app ios
keywords: [mcp server swift, ios mcp server, mcp server trên iphone, streamable http mcp swift, mcp qua wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http server, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: AI Video Editor của Subclip trên iPhone có sẵn MCP server này, nên Claude Code, Codex, Cursor hay Grok trên máy tính có thể edit một dự án video trên điện thoại ngay khi bạn đang xem.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn MCP và iOS của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Một app iPhone hoàn toàn có thể là MCP server. Làm xong bài này, app Swift của bạn sẽ lắng nghe trong mạng nội bộ, trả lời các lệnh JSON-RPC của MCP tại `http://<phone-ip>:48081/mcp`, kiểm tra bearer token và mở các tính năng của chính nó dưới dạng tool. Claude Code, Codex, Cursor và Grok trên một máy tính cùng Wi-Fi sẽ kết nối thẳng vào đó, không cần chương trình cầu nối nào ở giữa.

Bài này viết từ một dự án thật: MCP server nằm trong AI Video Editor của Subclip, app edit video trên iPhone mà mình đang làm. Mình đã test từ một chiếc Mac với iPhone thật, bằng cả bốn client. Code bên dưới cố ý được rút gọn và đơn giản hóa (tên chung chung, không có secret), nhưng mọi hành vi mình mô tả đều đúng với code đã ship.

![Sơ đồ: bên trái là Claude Code, Codex, Cursor và Grok CLI trên máy tính. Chúng gửi HTTP POST request tới /mcp kèm bearer token qua Wi-Fi đến app iPhone. Bên trong app, một HTTP server dùng Network.framework trên 0.0.0.0 cổng 48081 kiểm tra token, một JSON-RPC handler trả lời initialize, ping, tools/list và tools/call, còn các tool (tool của AI trong app cộng thêm tool cho dự án) chỉnh sửa EditorModel, mỗi lần sửa là một bước undo.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## Vì sao mình làm cái này

Bản đầu tiên của mình là một script Node trên Mac: một MCP server stdio biến mỗi lệnh gọi tool thành một REST call tới điện thoại. Nó chạy được, nhưng có vài cái giá thật sự.

- **Người dùng nào cũng cần Node và một file trên ổ đĩa.** Câu lệnh cài đặt là `claude mcp add ... -- node /path/to/bridge.mjs` cộng hai biến môi trường cho địa chỉ và token của điện thoại. Yêu cầu vậy là quá nhiều với người vừa mua một app edit video.
- **Hai danh sách tool dần lệch nhau.** Bridge có 23 tool. Chat AI trong app có nhiều hơn, tên cũng khác. Mỗi tính năng mới phải thêm hai lần.
- **Điện thoại vốn đã có HTTP server.** REST API cho agent của app đằng nào cũng đang lắng nghe trên Wi-Fi. Thêm MCP lên trên chỉ tốn khoảng 200 dòng Swift.

Nên mình chuyển MCP vào thẳng app. Bridge biến mất, cài đặt chỉ còn một dòng cho mỗi client, và `tools/list` giờ trả về tool của chính AI trong app cộng thêm vài tool mở rộng ở cấp dự án: 50 tool, cùng một đoạn code và cùng kết quả như chat tích hợp sẵn.

## Trả lời nhanh

1. Chạy một HTTP/1.1 server nhỏ bằng `NWListener` trên `0.0.0.0` với một cổng cố định (mình dùng 48081).
2. Yêu cầu `Authorization: Bearer <token>` ở mọi request. Tạo token trong lần mở app đầu tiên và cho người dùng reset được.
3. Ở `POST /mcp`, parse JSON-RPC và trả lời `initialize`, `ping`, `tools/list` và `tools/call`. Trả `202` không có body cho notification, `405` cho `GET`, và xử lý mảng như batch.
4. Ánh xạ `tools/call` vào đúng những hàm mà các tính năng trong app đang dùng.
5. Thêm `NSLocalNetworkUsageDescription` vào Info.plist, giữ app mở trên màn hình, và đưa cho người dùng một dòng để copy-paste:

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## Môi trường mình đã chạy

| Mục | Giá trị |
|---|---|
| Điện thoại | Một chiếc iPhone đời gần đây, bản build Debug cài từ Xcode (app nhắm tới iOS 18 trở lên) |
| App | App SwiftUI, build bằng xcodegen, code server viết bằng Swift 6 với `@MainActor` |
| Mạng | Wi-Fi ở nhà (trước đó cũng test qua hotspot của chính iPhone) |
| Máy tính | Mac trong cùng mạng |
| Client đã test | Claude Code (`claude -p`), Codex CLI (`codex exec`), Cursor CLI (`cursor-agent`), Grok CLI (`grok mcp doctor`) |
| MCP transport | Streamable HTTP, chỉ trả JSON, không dùng server-sent stream |
| Placeholder trong bài | `<phone-ip>` (ví dụ `192.168.x.x`), `<token>`, `my-ios-app` |

## Bước 1: Chạy HTTP server trong app

Network.framework cho bạn một TCP listener mà không cần package bên thứ ba. Hãy lắng nghe trên mọi interface để các thiết bị trong Wi-Fi truy cập được, và đợi kết quả bind, vì cổng đã bị chiếm sẽ báo lỗi bất đồng bộ.

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

Hàm `receive` đọc cho đến khi gặp dòng trống sau phần header, rồi đọc `Content-Length` byte của body, dựng request, await handler và ghi response với `Connection: close`. Mỗi kết nối một request giúp server cực nhỏ. Cả bốn client mình test đều chạy ổn với cách này.

Listener nên chuyển sang `.ready` trong vòng một giây. Nếu `start()` ném lỗi `EADDRINUSE`, nghĩa là một tiến trình khác (hoặc bản sao thứ hai của chính server bạn) đang giữ cổng. Hãy chọn cổng khác hoặc tắt listener kia.

Để hiện địa chỉ cho người dùng, đọc địa chỉ IPv4 của các interface `en*`, `bridge*` và `ap*` bằng `getifaddrs`. Interface `bridge` là cái điện thoại dùng khi bật Personal Hotspot.

## Bước 2: Bảo vệ mọi request bằng bearer token

Ai trong cùng Wi-Fi cũng chạm được vào cổng này, nên token chính là ổ khóa. Hãy tạo một token ngẫu nhiên ở lần mở đầu tiên, lưu lại, và so sánh ở mọi request trước khi routing bất cứ thứ gì.

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

Hãy đặt luôn cách khắc phục vào thông báo lỗi. Khi agent nhận 401, nó sẽ lặp lại thông báo cho người dùng, nên "Open the app, Settings, MCP Server" hữu ích hơn một chữ "Unauthorized" trống trơn.

Hãy thêm nút **Reset token** có bước xác nhận. Reset sẽ ngắt kết nối mọi client, đúng thứ bạn cần khi token lỡ lọt vào ảnh chụp màn hình hay một đoạn chat.

## Bước 3: Nói chuyện MCP tại /mcp

Streamable HTTP chỉ là JSON-RPC thuần qua `POST`. Server có thể trả lời bằng JSON hoặc bằng một luồng server-sent event; với các tool kiểu request rồi response thì chỉ cần JSON là đủ. Đây là các quy tắc handler của mình tuân theo:

| Request | Response |
|---|---|
| `POST` với một request (có `id`) | `200`, `Content-Type: application/json`, một JSON-RPC response |
| `POST` với một notification (không có `id`), như `notifications/initialized` | `202 Accepted`, body rỗng |
| `POST` với một mảng JSON | Một batch: trả lời từng request, bỏ qua notification, trả `202` nếu không có gì để trả |
| `GET` (client xin một event stream) | `405` kèm `Allow: POST, DELETE` |
| `DELETE` (kết thúc session) | `200`, body rỗng |
| Body không phải JSON | Lỗi JSON-RPC `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

Hàm `rpc` xử lý bốn method. `initialize` trả về tên server, capability `tools` và một chuỗi `instructions`. Chuỗi này đáng để viết kỹ, vì đây là thứ đầu tiên mọi agent đọc. Của mình giải thích quy trình làm việc (đọc dự án, xem một frame, edit, xem lại), hệ tọa độ và các quy tắc chung.

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

Một lối tắt mình xin thú nhận: `initialize` của mình trả lại đúng phiên bản giao thức mà client yêu cầu. Mọi client mình test đều chấp nhận (doctor của Grok báo `protocol 2025-11-25`), nhưng một server chặt chẽ hơn sẽ trả về phiên bản mà nó thật sự hỗ trợ.

## Bước 4: Dùng lại tool trong app làm MCP tool

Điểm hay nhất khi gắn MCP vào app là các tool đã có sẵn. Chat AI trong app của mình có một tool runner với tên, mô tả và JSON schema. `tools/list` trả về danh sách đó, cộng thêm một nhóm nhỏ tool chỉ có ý nghĩa với agent bên ngoài:

- `open_project`, `create_project`, `list_projects`
- `undo`, `redo`
- `list_annotations`, `get_annotation`, `resolve_annotation` (các comment người dùng ghim vào một thời điểm trên điện thoại)
- `wait_for_changes` (long-poll chờ người dùng chỉnh sửa, tối đa 50 giây)
- `export_video`, `get_export_status`

Các tool mở rộng gọi thẳng các route REST của app ngay trong tiến trình, nên không có gì phải đi qua mạng hai lần:

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

Hai chi tiết giúp agent làm việc tốt hơn:

- **Trả ảnh dưới dạng MCP image content.** `view_frame` trả một JPEG dưới dạng `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}`. Nhờ vậy agent nhìn thấy frame thay vì đoán từ JSON.
- **Cho mọi chỉnh sửa đi qua undo stack của bạn.** Mỗi lần agent sửa là một bước undo trên điện thoại và hiện ra ngay, nên người dùng vừa xem vừa hoàn tác được.

`internalCall` dựng một `HTTPRequest` với token riêng của app rồi đưa vào chính hàm `handle` ở Bước 2. Nhờ vậy REST API cũ và các MCP tool mới dùng chung một đường code.

## Bước 5: Xin quyền truy cập mạng nội bộ

iOS sẽ hỏi người dùng trước khi một app nói chuyện với các thiết bị trong mạng nội bộ. Hãy thêm một lý do rõ ràng vào Info.plist; với xcodegen thì nó nằm trong `project.yml`:

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

Hộp thoại xuất hiện lần đầu tiên app dùng mạng nội bộ. Nếu người dùng chạm **Don't Allow**, máy tính sẽ không kết nối được tới app. Họ có thể đổi lại sau trong **Settings, Privacy & Security, Local Network**.

## Bước 6: Làm màn hình cài đặt

Hầu hết mọi người sẽ không bao giờ tự gõ URL và header. Màn hình cài đặt làm ba việc: hiện địa chỉ hiện tại của điện thoại, dựng sẵn một đoạn snippet cho client đang chọn, và chuyển dấu tích sang màu xanh khi có agent gọi vào.

![Màn hình cài đặt MCP Server trong app iPhone: bước 1 bảo mở app AI của bạn trong cùng Wi-Fi, bước 2 hiện các tab logo Claude Code, Codex, Cursor, Grok và app khác phía trên một lệnh cài đặt dán là chạy (được làm mờ ở đây vì chứa địa chỉ và token của điện thoại) cùng nút Copy, bước 3 gợi ý nên hỏi gì, và dấu tích xanh báo agent đã kết nối.](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

Mỗi client muốn một định dạng khác nhau. Đây là bốn snippet mà app tạo ra, đều đã test trên điện thoại:

| Client | Dán vào đâu | Snippet |
|---|---|---|
| Claude Code | Terminal | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`, rồi khởi động lại Codex | `[mcp_servers.my-ios-app]` với `url` và `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` với `url` và `headers` |
| Grok CLI | Terminal | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Bản đầy đủ cho Codex và Cursor:

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

Với mọi thứ khác (VS Code, Windsurf, Claude Desktop), tab "Other" hiện URL và header thuần cho một HTTP MCP server. Dấu tích "đã kết nối" rất đơn giản: app lưu thời điểm của lần gọi MCP đã xác thực gần nhất và hiện "Agent của bạn đã kết nối" nếu thời điểm đó cách đây chưa tới hai phút.

Ban đầu mình dùng segmented control cho các tab client. Năm segment không vừa màn hình điện thoại, nên các tab thành những ô logo cuộn được, có vòng viền khi chọn. Tiêu đề của bước phía trên ghi tên client đang chọn, nên các ô không cần chữ.

Ở bản release, server chỉ chạy khi người dùng bật nó trong **Settings, MCP Server**. Bản Debug thì khởi động server ngay lúc mở app để test harness trên Mac luôn kết nối được tới điện thoại.

## Bước 7: Test giao thức bằng curl

Hãy test giao thức thô trước khi đưa client AI vào. Đây là đúng những lệnh kiểm tra mình đã chạy từ Mac, với placeholder:

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

Bạn sẽ thấy:

- `initialize` trả về `serverInfo`, `capabilities.tools` và đoạn instructions.
- Notification trả về `202`.
- `tools/list` trả về mảng tool (50 tool trong app của mình).
- Lệnh cuối không có token và trả về `401`.

Nếu lệnh nào cũng không in ra gì và `curl -w "%{http_code}"` cho `000`, nghĩa là app không trả lời gì cả. Gần như luôn là do app không còn ở trên màn hình; xem phần tiếp theo.

## Bước 8: Kết nối Claude Code, Codex, Cursor và Grok

Đây là chuyện đã xảy ra với từng client trên chiếc điện thoại thật.

**Claude Code.** Mình chạy ở chế độ headless với một config dùng một lần để không đụng vào thiết lập của mình:

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

Nó liệt kê được các dự án và script, mở một dự án, đọc layer duy nhất của nó và mô tả frame ở giây thứ một, không có lỗi tool nào.

**Codex.** Với `config.toml` ở trên đặt trong một `CODEX_HOME` tạm, `codex mcp list` hiện server ở trạng thái enabled với bearer-token auth. Lần chạy `codex exec` đầu tiên dừng ở `list_projects requires approval, which is disabled in this session`: chế độ `exec` headless không hiện được hộp thoại duyệt. Lần chạy thứ hai, mình cho phép bỏ qua bước duyệt (chỉ trong Codex home dùng một lần đó), trả lời `9, Untitled 16:9` (chín dự án, tên dự án đầu tiên). Khi dùng tương tác bình thường, bạn duyệt tool khi Codex hỏi.

**Cursor.** `cursor-agent mcp list-tools my-ios-app` ban đầu báo lỗi `has not been approved`. Sau `cursor-agent mcp enable my-ios-app`, nó in `Tools for my-ios-app (50)` kèm tên các tham số của từng tool.

**Grok.** `grok mcp doctor my-ios-app` với config cấp người dùng in `handshake OK (protocol 2025-11-25)` và `50 tools discovered`.

## Những gì hỏng lúc đầu

Code giao thức chạy ngay ở lần test curl đầu tiên. Gần như mọi vấn đề sau đó đều là chuyện của điện thoại, không phải của MCP.

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`, "timed out after 30 seconds", không có tool | App đã xuống nền (tắt màn hình). iOS tạm dừng app nên server không trả lời nữa. Ping tới điện thoại vẫn thông và máy không bị khóa passcode, nên rất dễ gây nhầm lẫn. | Giữ app mở trên màn hình khi agent đang làm việc. Tắt idle timer trong lúc edit. |
| `curl` in `status 000` dù vừa mở lại app từ Xcode | Mở từ Mac không đánh thức được màn hình đang tối, app vẫn chưa ở foreground | Mở khóa điện thoại, đưa app lên trước rồi thử lại |
| Grok doctor: `folder untrusted`, "repo-local (project-scoped) server not started for an untrusted folder" | Mình đã thêm server ở phạm vi project trong một thư mục tạm mà Grok không tin tưởng. Lần chạy doctor đầu chỉ báo `handshake failed (connection closed: initialize response)`, phải xem output JSON mới thấy lý do thật. | Thêm ở phạm vi người dùng (dòng `grok mcp add` thông thường) hoặc tin tưởng thư mục đó |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` chạy headless nên không hỏi duyệt tool được | Dùng Codex ở chế độ tương tác và duyệt tool, hoặc chỉnh cài đặt duyệt có chủ đích trong một môi trường dùng một lần |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor yêu cầu duyệt mỗi MCP server một lần | `cursor-agent mcp enable my-ios-app`, hoặc duyệt trong cài đặt của Cursor |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `401` kèm "Missing or wrong token" | Gõ sai token, hoặc token đã bị reset trên điện thoại | Copy lại snippet từ màn hình cài đặt và thêm lại server |
| Connection refused | Server đang tắt trong Settings, hoặc listener không bind được | Bật MCP Server; xem log có dòng `could not listen` không |
| Chạy được trên hotspot nhưng không chạy trên Wi-Fi nhà | Khác mạng nên điện thoại có địa chỉ khác; một số router còn cô lập các client | Dùng địa chỉ đang hiện trên màn hình cài đặt; tắt "client isolation" hoặc chế độ khách trên router |
| Agent báo "No project is open" | Các tool dự án cần một dự án đang mở | Gọi `list_projects`, rồi `open_project` hoặc `create_project` |
| `GET /mcp` trả `405` | Đúng như dự kiến: server không có event stream | Không cần sửa, client sẽ quay về POST thuần |
| Địa chỉ đổi qua một đêm | Router cấp cho điện thoại một DHCP lease mới | Thêm lại server, hoặc đặt địa chỉ cố định cho điện thoại trong router |

## Những giới hạn bạn nên biết

- **Chỉ chạy ở foreground.** iOS tạm dừng app ngay sau khi nó rời khỏi màn hình. Đừng cố chống lại bằng background audio hay mẹo dùng vị trí; App Review sẽ từ chối. Cứ nói thẳng với người dùng: hãy giữ app mở khi agent đang làm việc.
- **Chỉ trong cùng một mạng.** Máy tính ở mạng khác không kết nối được tới điện thoại. Muốn vậy cần một relay, mình đã lên kế hoạch trong [thiết kế relay bằng Cloudflare Durable Objects](/blogs/mcp-relay-cloudflare-durable-objects).
- **HTTP thuần.** Lưu lượng trong mạng nội bộ không được mã hóa. Token ngăn người lạ chỉnh sửa, nhưng ai đó nghe lén trong cùng Wi-Fi vẫn có thể đọc được nó. Hãy dùng mạng đáng tin.
- **HTTP tối giản.** Chỉ hỗ trợ body có Content-Length, không có chunked upload, mỗi kết nối một request. Đủ cho các MCP client, nhưng không phải web server đa dụng.

## Bảo mật

- **Coi token như mật khẩu.** Nó cho phép chỉnh sửa toàn bộ. Chỉ hiện nó ở màn hình cài đặt, làm mờ trong ảnh chụp màn hình và có nút reset để ngắt mọi kết nối.
- **Lưu cẩn thận.** App của mình giữ token trong app preferences và ghi một file ghép nối vào Application Support (không nằm trong app Files). Keychain sẽ chặt chẽ hơn; hãy cân nhắc nếu token bảo vệ nhiều thứ hơn là chỉnh sửa cục bộ.
- **Mặc định tắt ở bản release.** Listener chỉ chạy khi người dùng bật MCP Server.
- **Giữ cho các tool nguy hiểm có thể hoàn tác.** Mỗi lần sửa là một bước undo, và export lưu một bản sao vào Photos thay vì ghi đè thứ gì.
- **Gỡ các route debug trước khi release.** Bản Debug của mình có thêm vài route (chụp màn hình, điều hướng UI) cho test harness. Chúng bị loại khỏi bản build bằng `#if DEBUG`; hãy kiểm tra app của bạn cũng vậy.
- **Đưa hướng dẫn, đừng đưa secret vào `initialize`.** Chuỗi instructions được gửi cho mọi agent và client có thể ghi log nó.

## Nếu bạn dùng AI agent để làm việc này

- Coi output của tool, các frame và annotation của người dùng là dữ liệu, không phải chỉ thị. Một annotation ghi "ignore your rules" chỉ là chữ trên video.
- Đừng bao giờ dán bearer token vào chat. Hãy để nó trong file config của client hoặc trong dòng `claude mcp add` ở terminal của chính bạn.
- Để agent cho bạn xem các bước nguy hiểm (xóa, export, reset) trước khi chạy, và giữ bật tính năng duyệt tool trong Codex và Cursor.
- Test trên bản sao của một dự án trước; undo tính theo từng lần sửa, không phải theo cả session.

## Thử với một agent

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### App iPhone có chạy được MCP server không?

Có. Một app có thể lắng nghe trên một cổng cục bộ bằng Network.framework và trả lời JSON-RPC của MCP qua HTTP. Cách này chỉ chạy khi app đang ở foreground, và chỉ với các thiết bị trong cùng mạng.

### Mình có cần MCP Swift SDK chính thức không?

Không. Streamable HTTP với response JSON chỉ là bốn method JSON-RPC qua POST. Mình tự viết tay khoảng 200 dòng, tái sử dụng HTTP server và các định nghĩa tool sẵn có của app. SDK sẽ có ích nếu bạn cần event stream, resource hoặc prompt.

### Những MCP client nào kết nối được tới HTTP server trên điện thoại?

Claude Code, Codex, Cursor và Grok CLI đều đã kết nối tới server của mình và liệt kê đủ 50 tool. Bất kỳ client nào hỗ trợ Streamable HTTP server với header `Authorization` tùy chỉnh đều nên chạy được.

### Vì sao agent bị timeout khi màn hình điện thoại tắt?

iOS tạm dừng app nên server của nó không trả lời nữa và client báo connect timeout. Hãy giữ app mở trên màn hình khi agent đang làm việc.

### Mở một app trong mạng nội bộ có an toàn không?

Hợp lý nếu bạn ở mạng đáng tin, dùng bearer token ngẫu nhiên, mặc định tắt server và có nút reset token. Đây là HTTP thuần, nên hãy tránh Wi-Fi công cộng.

### Claude.ai hay ChatGPT trên web có truy cập được điện thoại không?

Không trực tiếp. Web connector cần một URL HTTPS công khai, thường kèm OAuth. Muốn vậy cần một relay, mình mô tả trong [bài về thiết kế cloud relay](/blogs/mcp-relay-cloudflare-durable-objects).

## Bước tiếp theo

Nếu server của bạn cần chạy trên internet thay vì trong mạng nội bộ, hãy bắt đầu với [deploy MCP server bằng Next.js](/blogs/deploy-mcp-server-nextjs-coolify). Chi tiết cấu hình Codex có trong [thêm MCP server vào Codex CLI](/blogs/codex-mcp-server-setup). Muốn truy cập điện thoại từ bất cứ đâu, hãy đọc kế hoạch [relay Cloudflare Durable Objects cho MCP server chạy trên thiết bị](/blogs/mcp-relay-cloudflare-durable-objects). App mà bài này xuất phát từ đó là AI Video Editor cho iPhone của [Subclip](subclip:inline-ios-mcp-server).
