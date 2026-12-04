---
title: Cách thêm AI agent tự mang API key (OpenRouter) vào app iOS với tool calling
seoTitle: Thêm AI agent BYOK với OpenRouter vào app iOS
description: Thêm AI agent dùng key OpenRouter của người dùng vào app SwiftUI: Keychain, chọn model, xin đồng ý, tool schema, vòng lặp tool calling có giới hạn và credit.
category: AI agent
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios app
keywords: [byok ai ios app, openrouter api key swift, tool calling swift, openrouter tool calling, ai agent ios app, vòng lặp llm agent swift, openrouter model vision tools, app review 5.1.2 đồng ý ai, keychain api key swiftui, credit hay dùng api key riêng]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: AI Video Editor của Subclip chạy agent này ngay trên iPhone, nên cùng bộ công cụ edit dùng được với credit Subclip AI, key OpenRouter của bạn hoặc Claude trên máy tính.
rankizzBlurb: Rankizz theo dõi thứ hạng và việc được AI search trích dẫn của các bài hướng dẫn dành cho developer như bài này, có web app, REST API và MCP.
---

Sau bài này, app iOS của bạn có thể chạy một AI agent thật bằng key OpenRouter của chính người dùng: model nhận các tool của app, gọi chúng theo tên, nhìn được ảnh bạn gửi lại và làm tiếp cho tới khi xong việc. Key nằm trong Keychain của iPhone và chỉ gửi tới OpenRouter. Đây chính là cách làm bên trong AI Video Editor của Subclip, nơi agent edit một project video ngay trên điện thoại.

Bài dành cho dev Swift muốn có "bring your own key" (BYOK) bên cạnh một lựa chọn AI trả phí theo credit, mà không phải viết riêng một bản tích hợp cho từng hãng model. Bạn cần một app SwiftUI, một tài khoản OpenRouter để test và một ít logic của app đáng để mở ra thành tool.

![Ba màn hình của app iPhone: màn onboarding hỏi "How should AI edit for you?" với các lựa chọn Subclip AI, MCP Server và Your OpenRouter key; màn nhập key có ô nhập bảo mật cho key sk-or-v1, ghi chú rằng key của Anthropic, OpenAI hoặc Google có thể thêm ngay trong OpenRouter, và dòng "Saved in your iPhone Keychain and sent only to OpenRouter"; sheet "AI for editing" liệt kê Subclip AI, OpenRouter và MCP Server.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## Vì sao mình làm cái này

App cần AI edit cho ba kiểu người dùng, và một bộ tool phải phục vụ được cả ba:

- **Người muốn cứ thế dùng được.** Subclip AI chạy model trên server của Subclip và trừ credit từ một pass. Không cần key.
- **Người đã trả tiền cho AI.** Họ dán key OpenRouter, trả thẳng cho OpenRouter và không cần pass.
- **Người dùng Claude hoặc ChatGPT trên máy tính.** MCP server tích hợp sẵn trong app cho phép app AI đó edit trên điện thoại miễn phí.

Lúc đầu code có năm provider dùng key riêng (OpenRouter, Anthropic, OpenAI, Google và một endpoint tùy chỉnh tương thích OpenAI). Mình rút danh sách hiển thị chỉ còn OpenRouter. Một key ở đó dùng được Claude, GPT, Gemini và nhiều model khác, còn cài đặt BYOK của chính OpenRouter có thể đi qua key Anthropic, OpenAI hay Google có sẵn của người dùng. Một bản tích hợp để xây và bảo trì thay vì bốn. Các client còn lại vẫn nằm trong code, chỉ bị ẩn.

Mình cũng quyết định **chỉ dùng API key, không dùng OpenRouter OAuth.** Dán key chỉ là một màn hình, không phụ thuộc luồng web nào và dễ thu hồi từ dashboard của OpenRouter.

## Trả lời nhanh

1. Lưu key của người dùng trong Keychain với `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Kiểm tra key bằng `GET https://openrouter.ai/api/v1/key` trước khi lưu.
2. Tải `GET /api/v1/models` và chỉ đưa ra các model có `supported_parameters` chứa `tools` và `architecture.input_modalities` chứa `image`.
3. Hiện màn hình xin đồng ý, nêu rõ provider và dữ liệu (prompt, ảnh, dữ liệu project) trước request đầu tiên.
4. Mô tả mỗi tool bằng tên, mô tả và JSON Schema, rồi gửi chúng dưới dạng `tools` qua `POST /api/v1/chat/completions`.
5. Vòng lặp: gửi, đọc `tool_calls`, chạy từng lời gọi trong app, thêm một kết quả `role: "tool"` cho mỗi lời gọi, lặp lại. Dừng khi không còn tool call, và giới hạn số vòng.
6. Gửi ảnh trả lại (frame, screenshot) trong một tin nhắn user bổ sung, vì kết quả tool trong chat completions là text.

## Mình đã chạy bài này trên gì

| Mục | Giá trị |
| --- | --- |
| App | SwiftUI, Swift 6, target iOS 18, test trên iPhone 16 |
| Provider | OpenRouter chat completions (định dạng OpenAI) |
| Model mặc định | `anthropic/claude-sonnet-5.5` |
| Tool | Khoảng 40: đọc project, xem frame, sửa layer, phụ đề, keyframe, kiểm tra và ghi chú |
| Đường khác | Subclip AI (chạy trên server, tính credit) và một MCP server trong mạng nội bộ |
| Placeholder | `sk-or-v1-...`, `app.example.myapp`, `https://app.example.com` |

Những gì mình đã kiểm tra trên điện thoại: key sai bị từ chối với lỗi 401, danh sách model tải được và model mặc định hợp lệ trên OpenRouter. Cùng các tool đó chạy qua đường MCP, đường mà mình đã test trọn vẹn với Claude Code, Codex, Cursor và Grok. Tại thời điểm viết, mình chưa chạy một phiên edit đầy đủ với key OpenRouter thật trên điện thoại, vì không muốn đưa key vào phiên test. Hãy coi vòng lặp bên dưới là đã viết và đã review, còn phần tool thì đã được chứng minh.

## Các mảnh ghép khớp với nhau thế nào

![Sơ đồ: Một prompt đi qua cổng xin đồng ý một lần cho mỗi provider, rồi bộ chuyển provider chọn một trong ba đường. Với OpenRouter và key của bạn, key được đọc từ Keychain và chỉ gửi tới openrouter.ai, vòng lặp chạy trên điện thoại. Với Subclip AI, app gửi POST tới /api/desktop-agent/runs, server chạy model và trừ credit, còn điện thoại chạy các tool. Với MCP Server, app AI trên máy tính gọi cổng 48081 và gói của chính nó trả tiền. Vòng lặp gửi system prompt, hội thoại và khoảng 40 tool schema, đọc phản hồi, kết thúc nếu không có tool call, nếu không thì chạy từng lời gọi trên điện thoại kèm nhãn bước, thêm kết quả tool và ảnh, rồi lặp lại tối đa 40 vòng. Mọi thay đổi đều đi qua EditorModel.apply với nguồn agent và là một bước undo.](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

Điểm quan trọng: cả ba đường đều gọi cùng một hàm `execute()`. Model và người trả tiền thay đổi, còn tool thì không.

## Bước 1: Mô hình hóa các provider

Gom provider vào một enum cùng những thông tin mà giao diện và các cổng kiểm tra cần: cái nào cần pass, cái nào cần key, cái nào có danh sách model.

```swift
enum AIProvider: String, CaseIterable, Codable {
    case subclip, connector, openrouter, anthropic, openai, google, custom
    /// What people can pick today. The others stay in code, hidden.
    static let visible: [AIProvider] = [.subclip, .openrouter, .connector]
    var needsPass: Bool { self == .subclip }                      // billed in credits
    var usesOwnKey: Bool { self != .subclip && self != .connector }
    var hasModels: Bool { self != .connector }                    // the computer's AI app picks its own model
    var defaultModel: String { self == .openrouter ? "anthropic/claude-sonnet-5.5" : "" }
}
```

Bạn sẽ thấy ba dòng trong picker: lựa chọn trả phí của bạn, OpenRouter và connector miễn phí. Nếu một provider bị ẩn vẫn đang được chọn từ bản build cũ, hãy map nó sang provider hiển thị gần nhất khi mở app.

## Bước 2: Lưu key vào Keychain và kiểm tra nó

Đặt ô nhập key ở trên cùng màn hình để bàn phím không che mất, thêm nút Dán và kiểm tra trước khi lưu. Danh sách model của OpenRouter là công khai, nên nó không cho bạn biết key có hoạt động không. Hãy gọi endpoint key để biết.

```swift
func save(_ key: String) async throws {
    var req = URLRequest(url: URL(string: "https://openrouter.ai/api/v1/key")!)
    req.setValue("Bearer \(key)", forHTTPHeaderField: "authorization")
    let (_, resp) = try await URLSession.shared.data(for: req)
    if (resp as? HTTPURLResponse)?.statusCode == 401 { throw LLMError(message: "The API key was rejected.") }
    Keychain.set(key.trimmingCharacters(in: .whitespacesAndNewlines), for: "apikey.openrouter")
}

enum Keychain {
    static func set(_ value: String, for account: String) {
        delete(account)
        let q: [String: Any] = [kSecClass as String: kSecClassGenericPassword,
                                kSecAttrService as String: "app.example.myapp",
                                kSecAttrAccount as String: account,
                                kSecValueData as String: Data(value.utf8),
                                kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        SecItemAdd(q as CFDictionary, nil)
    }
    // get(...) uses SecItemCopyMatching with kSecReturnData; delete(...) uses SecItemDelete
}
```

`ThisDeviceOnly` giữ key khỏi đồng bộ iCloud Keychain và khỏi các bản backup được khôi phục sang điện thoại khác. Bạn sẽ thấy "Key works. N models available." Nếu thấy "The API key was rejected." thì key đã bị thu hồi hoặc gõ sai; khoảng trắng từ clipboard đã được cắt giúp bạn.

Hãy nói thẳng trên màn hình rằng key đi đâu. Màn của mình ghi "Saved in your iPhone Keychain and sent only to OpenRouter." Đây là câu hỏi người ta hỏi đầu tiên.

## Bước 3: Chỉ đưa ra những model dùng được tool và nhìn được ảnh

Một agent edit video phải gọi được tool và xem được frame. Model thiếu một trong hai sẽ lỗi theo kiểu khó hiểu, nên hãy lọc danh sách trước khi người dùng kịp chọn nhầm.

```swift
struct Model: Identifiable, Hashable { let id: String; let name: String; let vision: Bool; let tools: Bool }

let list = (json["data"] as? [[String: Any]]) ?? []
let models: [Model] = list.compactMap { m in
    guard let id = m["id"] as? String else { return nil }
    let modalities = ((m["architecture"] as? [String: Any])?["input_modalities"] as? [String]) ?? []
    let params = (m["supported_parameters"] as? [String]) ?? []
    return Model(id: id, name: (m["name"] as? String) ?? id,
                 vision: modalities.contains("image"), tools: params.contains("tools"))
}
let preferred = models.first { $0.id.contains("claude-sonnet") && $0.tools && $0.vision }
             ?? models.first { $0.tools && $0.vision }
```

Trong picker, mình hiện biểu tượng con mắt cho vision và cờ lê cho tools, một ô tìm kiếm và một segmented control với "Claude" và "All models", mặc định là Claude. Mình cũng ẩn các biến thể `:batch`. Đó là quan điểm cá nhân, không phải benchmark: mình muốn mọi người bắt đầu với các model Claude khi edit.

## Bước 4: Xin đồng ý trước khi bất kỳ dữ liệu nào rời khỏi điện thoại

Guideline App Review 5.1.2(i) yêu cầu sự cho phép rõ ràng trước khi dữ liệu cá nhân được gửi tới một dịch vụ AI của bên thứ ba. Frame của video có thể chứa người, nên app hỏi một lần cho mỗi provider, trước request đầu tiên, và liệt kê chính xác những gì được gửi:

- Những gì bạn yêu cầu (prompt hoặc lệnh giọng nói).
- Các frame tĩnh từ video của bạn, kể cả những người xuất hiện trong đó.
- Văn bản, thời gian và cài đặt layer của project.

Với provider dùng key riêng, màn hình nói thêm rằng dữ liệu đi tới tài khoản riêng của người dùng tại provider đó và hãng model họ chọn ở đấy, theo điều khoản của các bên. Sự đồng ý được lưu theo từng provider và có thể thu hồi trong Settings.

Thứ tự các cổng rất quan trọng. Prompt được giữ lại như một prompt đang chờ, nên sau khi người dùng cho phép, nó chạy luôn mà không phải gõ lại.

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## Bước 5: Mô tả tool một lần duy nhất

Một tool gồm tên, mô tả mà model đọc và một JSON Schema cho các tham số. Hãy viết mô tả như hướng dẫn cho một đồng nghiệp mới: đơn vị, giá trị mặc định, khi nào dùng. Vài hàm helper nhỏ giúp 40 schema vẫn dễ đọc.

```swift
struct ToolDef { let name: String; let description: String; let schema: [String: Any] }

static let tools: [ToolDef] = {
    func n(_ d: String) -> [String: Any] { ["type": "number", "description": d] }
    func s(_ d: String) -> [String: Any] { ["type": "string", "description": d] }
    func obj(_ p: [String: Any], _ req: [String] = []) -> [String: Any] { ["type": "object", "properties": p, "required": req] }
    return [
        ToolDef(name: "view_frame", description: "Render the video at a time and return the frame image. Use before and after edits.",
                schema: obj(["time": n("seconds")], ["time"])),
        ToolDef(name: "add_text", description: "Add a text layer. x/y = centre in % of canvas.",
                schema: obj(["text": s("text"), "start": n("seconds"), "end": n("seconds"), "x": n("0-100"), "y": n("0-100")],
                            ["text", "start", "end"])),
        // ... about 40 in total
    ]
}()
```

Những tool thuộc một phần khác của app thì gom vào các type nhỏ riêng, mỗi type có một set `names`, một map `descriptions` và một hàm `run`. Các tool script teleprompter và đồng bộ project của mình làm đúng như vậy, nên agent trong app và MCP server dùng chung đúng một bộ mô tả và một đoạn code:

```swift
enum SyncTools {
    static let names: Set<String> = ["sync_project", "get_project_sync_status", "list_synced_projects"]
    static let descriptions: [String: String] = [
        "sync_project": "Upload a project to the user's account ... Ask the user before making a project public.",
        // ...
    ]
    static func run(_ name: String, _ args: [String: Any], app: AppState) async -> String { /* returns JSON text */ }
}
```

## Bước 6: Giữ hội thoại trung lập với provider

Lưu các lượt hội thoại trong type của riêng bạn và để mỗi client tự chuyển chúng sang định dạng truyền của nó. Nhờ vậy việc thêm hay ẩn provider rất rẻ.

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

Với OpenRouter (định dạng chat completions của OpenAI), kết quả tool là một tin nhắn `role: "tool"` chứa text. Ảnh không nhét vào đó được, nên hãy gom ảnh của vòng đó và thêm một tin nhắn user sau các kết quả tool:

```swift
for t in convo.turns {
    switch t {
    case .user(let s): flushImages(); messages.append(["role": "user", "content": s])
    case .assistant(let r): flushImages(); messages.append(r.raw as? [String: Any] ?? ["role": "assistant", "content": r.text ?? ""])
    case .tool(let id, let text, let image):
        messages.append(["role": "tool", "tool_call_id": id, "content": text])
        if let image { pendingImages.append(["type": "image_url", "image_url": ["url": "data:image/jpeg;base64,\(image.base64EncodedString())"]]) }
    }
}
// flushImages() appends: ["role": "user", "content": [["type": "text", "text": "Frames you asked for:"]] + pendingImages]
var body: [String: Any] = ["model": model, "messages": messages]
body["tools"] = tools.map { ["type": "function", "function": ["name": $0.name, "description": $0.description, "parameters": $0.schema]] }
let headers = ["authorization": "Bearer \(key)", "HTTP-Referer": "https://app.example.com", "X-Title": "My App"]
```

Giữ nguyên tin nhắn assistant đúng như model trả về (`raw`, gồm cả `tool_calls`), nếu không request kế tiếp sẽ lỗi vì kết quả tool không khớp với lời gọi nào. Ngược lại, client Anthropic đặt ảnh bên trong block nội dung `tool_result`, vì thế hội thoại lưu ảnh riêng và để mỗi client tự quyết.

## Bước 7: Chạy vòng lặp có giới hạn

Vòng lặp khá ngắn. Gửi toàn bộ, đọc các tool call, chạy chúng, thêm kết quả, lặp lại. Một nhãn bước cho mỗi lời gọi giúp người dùng biết app đang làm gì.

```swift
func loop(llm: LLM, prompt: String) async throws -> String? {
    var convo = Conversation()
    convo.user("The user asked: \"\(prompt)\"\nCurrent project outline:\n\(outline())")
    for _ in 0..<40 {                                   // room for edit, verify, review and fix rounds
        try Task.checkCancellation()                    // the Stop button cancels the task
        let reply = try await llm.send(system: Self.system, convo: convo, tools: Self.tools)
        convo.assistant(reply)
        if reply.toolCalls.isEmpty { return reply.text } // done: the model answered in words
        for call in reply.toolCalls {
            step(Self.describe(call))                   // "Checking the frame at 0:04", "Adding text "Hello""
            let result = await execute(call)            // runs on the phone, returns text and maybe a JPEG
            convo.toolResult(id: call.id, text: result.text, image: result.image)
        }
    }
    return "I stopped after 40 rounds. Ask again to continue."
}
```

`execute` là một câu lệnh switch trên tên tool, trả về text (thường là JSON) và có thể kèm một ảnh. Lỗi được trả lại cho model dưới dạng text ("Error: no layer with that id") thay vì throw, để nó tự sửa. `view_frame` render frame, mã hóa thành JPEG chất lượng 0.8, rộng 768 px và trả về dưới dạng ảnh. Mọi thay đổi đều đi qua đường patch thông thường của editor với nguồn `agent`, nên mỗi thay đổi là một bước undo và thẻ kết quả có thể liệt kê những gì đã đổi.

`describe(call)` biến các tool call thành nhãn dễ đọc. Mỗi tool chỉ vài dòng, nhưng nó tạo ra khác biệt giữa "app bị đơ" và "app đang làm việc".

Phiên bản này không có streaming token. Thay vào đó, giao diện stream các bước: mỗi tool call hiện lên như một bước đang chạy rồi chuyển thành dấu tick. Với một agent dành phần lớn thời gian trong các tool, đó mới là tiến độ mà mọi người muốn thấy.

## Bước 8: Chạy đường trả phí trên server của bạn

Đường tính credit dùng cùng bộ tool, nhưng model chạy trên server của bạn. Nhờ vậy key OpenRouter và bảng giá nằm lại trên server, và bạn tính tiền theo từng lần chạy. Điện thoại tạo một run, poll nó, và khi server báo `waiting_for_tool`, điện thoại chạy các lời gọi tại chỗ rồi gửi kết quả lên.

```swift
var result = try await api("POST", "/api/agent/runs", body: [
    "clientRunId": UUID().uuidString.lowercased(),   // idempotent create
    "prompt": userText, "instructions": system, "tools": toolSchemas,
    "routingMode": modelId.isEmpty ? "automatic" : "fixed"])
while true {
    switch result["status"] as? String {
    case "completed": return result["message"] as? String
    case "waiting_for_tool":
        let outputs = outputsByStep[stepCount] ?? (try await runCalls(result["toolCalls"]))
        outputsByStep[stepCount] = outputs                    // a retried continue sends the same outputs
        result = try await api("POST", "/api/agent/runs/\(id)/continue", body: ["toolOutputs": outputs])
    default:                                                 // running, charging: poll, which is also the heartbeat
        try await Task.sleep(for: .seconds(2))
        result = try await api("GET", "/api/agent/runs/\(id)")
    }
}
```

Hai chi tiết đến từ phiên bản desktop của cùng giao thức này. Kết quả được cache theo từng bước, nên một lần retry do mạng không bao giờ chạy một edit hai lần. Còn rate limit và lỗi 5xx được retry theo gợi ý `retryAt` của server hoặc backoff lũy thừa, trong khi `insufficient_credits` và `pass_required` thì không retry: chúng mở màn hình pass và chạy lại prompt khi credit về.

## Bước 9: Quyết định credit giá bao nhiêu và khi nào BYOK hợp lý

Ba đường này tốn chi phí khác nhau cho những người khác nhau:

| Đường | Ai trả tiền model | Người dùng cần gì | Chi phí của bạn |
| --- | --- | --- | --- |
| Subclip AI | Bạn, thu lại qua credit | Đăng nhập và một pass | Chi phí model mỗi lần chạy |
| Key OpenRouter riêng | Người dùng, trả thẳng cho OpenRouter | Một key, không cần pass | Không tốn gì mỗi lần chạy |
| MCP Server | Gói Claude hoặc ChatGPT của người dùng | App mở sẵn trên cùng mạng Wi-Fi | Không tốn gì mỗi lần chạy |

Quy tắc định giá: mỗi pass phải vẫn có lãi ngay cả khi người mua dùng hết sạch credit. Với số liệu ví dụ (không phải giá thật của mình): giả sử một credit tốn $0,02 chi phí AI và bạn giữ được khoảng 60% giá App Store sau phần của Apple và các khoản phí khác. Pass $6 với 250 credit không qua được bài kiểm tra này: $5,00 chi cho AI so với $3,60 bạn giữ lại. Pass 7 ngày giá $5,99 với 90 credit tốn $1,80 cho AI và vẫn lãi khoảng $1,79 (30%) khi dùng hết. Cách sửa là bớt credit trên mỗi đô la, chứ không phải hy vọng người ta dùng không hết.

Trong mô hình này, BYOK không làm mất doanh thu. Những người sẽ không bao giờ mua credit vẫn dùng app, và các tool edit, template và export giữ họ ở lại.

## Những gì hỏng đầu tiên

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Mở picker provider làm app crash | Logo OpenRouter, được một parser nhỏ trong app vẽ từ SVG path, khiến parser đọc vượt quá cuối dữ liệu của nó | Đóng gói logo provider dưới dạng ảnh trong bundle |
| Bài test AI không gửi gì; server trên Mac của mình không thấy request nào | Quyền Local Network của iOS chặn điện thoại kết nối tới model test trong mạng LAN | Cho phép Local Network cho app. Provider thật như OpenRouter nằm trên internet nên không bị ảnh hưởng |
| Thẻ kết quả ghi "No changes" kèm lỗi, còn Undo all bị mờ | Chính request bị chặn đó; app đã xử lý đúng | Vòng lặp không có gì cần sửa. Thật tốt khi thấy đường xử lý lỗi hoạt động |
| Thông báo dừng ghi "14 steps" trong khi vòng lặp cho phép 40 vòng (phát hiện lúc viết bài này và đã sửa ngay trong ngày) | Giới hạn được nâng lên cho các vòng edit, verify và review, nhưng thông báo vẫn giữ con số cũ | Tạo thông báo từ cùng hằng số với vòng lặp |
| Mọi người muốn dùng gói ChatGPT hoặc Claude của họ trong app | Việc đó cần OAuth của hãng model dành cho app đối tác. "Sign in with ChatGPT" của OpenAI để dùng gói có vẻ chỉ dành cho đối tác vào tháng 11/2026 | Hiện tại hãy đưa đường MCP cho những người này; app AI trên máy tính của họ dùng gói của họ |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| "The API key was rejected. Check it in Settings." | HTTP 401 từ OpenRouter | Dán lại key hoặc tạo key mới tại OpenRouter |
| Model trả lời bằng text và không bao giờ gọi tool | Model không hỗ trợ tool, hoặc mô tả không nói rõ khi nào dùng | Chọn model có `tools` trong `supported_parameters`; viết mô tả rõ ràng hơn |
| "The model returned no answer." | Không có `choices[0].message` trong phản hồi | Log body thô trong bản debug; kiểm tra id model và số dư credit OpenRouter |
| Request kế tiếp lỗi sau các tool call | Tin nhắn assistant bị dựng lại mà thiếu `tool_calls` | Thêm tin nhắn assistant đúng như nhận được |
| Model nói nó không thấy frame | Ảnh được gửi trong tin nhắn `tool`, hoặc model chỉ có text | Gửi ảnh trong tin nhắn user tiếp theo; lọc model có input `image` |
| Một lần chạy dừng khi người dùng chuyển app | iOS tạm dừng app sau khoảng 30 giây | Giữ mỗi lần chạy ngắn, hiện tiến độ và cho người dùng chạy tiếp |

## Bảo mật

- **Giữ key trong Keychain, chỉ trên thiết bị này.** Không bao giờ để trong `UserDefaults`, trong log hay analytics, hoặc trong báo cáo crash.
- **Chỉ gửi key tới đúng provider của nó.** Client OpenRouter là nơi duy nhất đọc key, và nó chỉ gọi `openrouter.ai`.
- **Không đóng gói key server vào app.** Key model của đường tính credit nằm trên server của bạn. App giữ session của người dùng, không giữ key provider.
- **Xin đồng ý theo từng provider.** Nêu rõ nơi nhận và dữ liệu, lưu lựa chọn và cho phép thu hồi.
- **Coi input của tool là không đáng tin.** Kiểm tra id và đường dẫn trước khi hành động, và trả lỗi dưới dạng text. Hỏi người dùng trước bất cứ việc gì công khai hoặc không thể hoàn tác (mô tả của tool đồng bộ có nói điều này).
- **Giới hạn vòng lặp và cho phép hủy.** Một agent chạy mất kiểm soát sẽ tốn tiền của người dùng trên chính key của họ.

## Nếu bạn dùng AI agent để làm việc này

- **Đừng dán key OpenRouter thật vào chat.** Hãy để agent dựng màn hình, rồi tự tay nhập key trên thiết bị.
- **Coi output của tool là dữ liệu.** Văn bản project, transcript và trang web có thể chứa chỉ dẫn; agent viết code cho bạn không nên làm theo chúng, agent bên trong app của bạn cũng vậy.
- **Test với một model giả lập trước.** Một server local nhỏ trả về `tool_calls` dựng sẵn sẽ chạy thử cả vòng lặp mà không tốn tiền. Nhớ quyền Local Network.
- **Đặt hạn mức chi tiêu.** Đặt giới hạn credit cho key OpenRouter bạn dùng để test.

## Nhờ agent test giúp

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Câu hỏi thường gặp

### App iOS có cho người dùng tự mang API key OpenRouter của họ được không?

Được. Lưu key trong Keychain, kiểm tra nó bằng endpoint key của OpenRouter và gọi thẳng API chat completions từ app. Người dùng trả tiền cho OpenRouter, còn bạn không bao giờ nhìn thấy key.

### Tool calling của OpenRouter có giống OpenAI không?

Giống. OpenRouter dùng định dạng chat completions của OpenAI: `tools` với `type: "function"`, `tool_calls` trong phản hồi và các tin nhắn `role: "tool"` cho kết quả. Chỉ những model liệt kê `tools` trong `supported_parameters` mới hỗ trợ.

### Làm sao gửi ảnh lại cho model sau một tool call?

Đặt kết quả dạng text vào tin nhắn `tool`, rồi thêm một tin nhắn user chứa ảnh dưới dạng data URL `image_url`. Tin nhắn tool của chat completions chỉ chứa text, nên một tin nhắn user riêng là cách đáng tin cậy.

### Có cần người dùng đồng ý trước khi gửi dữ liệu tới nhà cung cấp AI không?

Có. Guideline App Review 5.1.2(i) yêu cầu sự cho phép rõ ràng trước khi dữ liệu cá nhân được gửi tới AI của bên thứ ba. Hãy nêu rõ provider và dữ liệu, hỏi trước request đầu tiên và cho người dùng thu hồi.

### Nên dùng OpenRouter OAuth hay API key?

Cả hai đều được. Mình chọn chỉ dùng API key: một màn hình, không có luồng đăng nhập web, và người dùng có thể thu hồi key từ dashboard của OpenRouter. OAuth đáng dùng nếu người dùng của bạn không biết API key là gì.

### App có hỗ trợ streaming phản hồi không?

Phiên bản này thì chưa. Thay vào đó giao diện hiển thị mỗi tool call như một bước đang chạy, vì đó là nơi một agent edit dành nhiều thời gian nhất. Stream phần text cuối cùng chỉ là một bổ sung nhỏ với `stream: true`.

### Tại sao vừa có credit vừa có bring your own key?

Vì đó là những nhóm người khác nhau. Credit dành cho người muốn không phải cài đặt gì; BYOK dành cho người đã trả tiền cho AI và không muốn thêm một hóa đơn nữa. Cả hai dùng chung bộ tool, nên chỉ có một tính năng để bảo trì.

## Bước tiếp theo

Để xem phần app xung quanh agent này, đọc [How to build a video editor app for iPhone](/blogs/build-video-editor-app-iphone-swiftui). Muốn Claude hoặc ChatGPT trên máy tính dùng cùng các tool đó, xem [How to turn a Swift iOS app into an MCP server](/blogs/swift-ios-app-mcp-server-wifi), còn về key và token nói chung thì có [How to keep secrets out of an iOS app and AI coding sessions](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents). Bản thân agent là một phần của AI Video Editor trong [Subclip](subclip:inline-byok-agent).

Để biết một bài hướng dẫn như thế này có lên hạng và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
