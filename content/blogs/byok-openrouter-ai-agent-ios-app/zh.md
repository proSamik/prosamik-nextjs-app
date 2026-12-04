---
title: 如何给 iOS 应用接入自带密钥（BYOK）的 AI 智能体（OpenRouter）并支持工具调用
seoTitle: iOS 应用接入 BYOK OpenRouter AI 智能体的完整实现
description: 在 SwiftUI 应用里接入 OpenRouter 自带密钥的 AI 智能体：Keychain 存储、模型选择、用户授权、工具定义、带上限的工具调用循环，以及积分计费。
category: AI 智能体
publishedAt: 2026-12-01T02:10:27+05:30
updatedAt: 2026-12-01T03:30:47+05:30
order: 92
readTime: 17 min
primaryKeyword: openrouter ios 应用
keywords: [byok ai ios 应用, openrouter api key swift, swift 工具调用, openrouter tool calling, ios ai 智能体开发, swift agent 循环, openrouter 模型列表 vision tools, app review 5.1.2 ai 授权, keychain 存 api key swiftui, 积分计费 自带密钥]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, keep-secrets-out-of-ios-app-ai-coding-agents, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip 的 AI Video Editor 就在 iPhone 上运行这个智能体，同一套剪辑工具既能用 Subclip AI 积分，也能用你自己的 OpenRouter 密钥，或者电脑上的 Claude。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南在搜索中的排名和在 AI 搜索里的被引用情况，提供网页应用、REST API 和 MCP。
---

读完这篇，你的 iOS 应用就能用用户自己的 OpenRouter 密钥运行一个真正的 AI 智能体：模型拿到应用的工具，按名字调用，能看到你回传的图片，一直做到活干完为止。密钥只存在 iPhone 的 Keychain 里，只发给 OpenRouter。这就是 AI Video Editor by Subclip 里的实现，智能体直接在手机上编辑视频项目。

这篇写给想在付费积分方案之外再提供“自带密钥”（BYOK）选项的 Swift 开发者，而且不想为每家模型公司单独做一套接入。你需要一个 SwiftUI 应用、一个用来测试的 OpenRouter 账号，以及一些值得做成工具暴露出去的应用逻辑。

![iPhone 应用的三个界面：引导页问“你想让 AI 怎么帮你剪辑？”，选项有 Subclip AI、MCP Server 和 Your OpenRouter key；密钥页有一个用于输入 sk-or-v1 密钥的安全输入框，并注明 Anthropic、OpenAI 或 Google 的密钥可以在 OpenRouter 里添加，还有“保存在你的 iPhone Keychain 中，只发送给 OpenRouter”；“AI for editing”面板列出 Subclip AI、OpenRouter 和 MCP Server。](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/ai-provider-screens-20261201.webp)

## 为什么要做这个

这个应用要给三类人提供 AI 剪辑，而且得用同一套工具服务所有人：

- **想要开箱即用的人。** Subclip AI 在 Subclip 的服务器上跑模型，从通行证里扣积分。不用管密钥。
- **已经在为 AI 付费的人。** 贴上 OpenRouter 密钥，直接向 OpenRouter 付费，不需要通行证。
- **在电脑上用 Claude 或 ChatGPT 的人。** 应用内置的 MCP 服务器让那个 AI 应用可以免费编辑手机上的项目。

代码里最初有五个自带密钥的服务商（OpenRouter、Anthropic、OpenAI、Google，以及自定义的 OpenAI 兼容端点）。我把可见的选项砍到只剩 OpenRouter。一个密钥就能用上 Claude、GPT、Gemini 等模型，而且 OpenRouter 自己的 BYOK 设置还能转而使用用户已有的 Anthropic、OpenAI 或 Google 密钥。要做、要维护的接入从四个变成一个。其他客户端还留在代码里，只是藏起来了。

我还决定**只用 API 密钥，不做 OpenRouter OAuth。** 贴一个密钥只要一个界面，不依赖任何网页登录流程，还能随时在 OpenRouter 后台撤销。

## 先说结论

1. 用 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` 把用户的密钥存进 Keychain。保存前先用 `GET https://openrouter.ai/api/v1/key` 校验。
2. 加载 `GET /api/v1/models`，只展示 `supported_parameters` 包含 `tools`、且 `architecture.input_modalities` 包含 `image` 的模型。
3. 第一次请求之前，弹出授权页，写明服务商和会发送的数据（提示词、图片、项目数据）。
4. 把每个工具写成名称、描述和 JSON Schema，作为 `tools` 通过 `POST /api/v1/chat/completions` 发送。
5. 循环：发送、读取 `tool_calls`、在应用里执行、每个调用追加一条 `role: "tool"` 结果，再发送。没有工具调用就停，并且给轮数设上限。
6. 图片（视频帧、截图）要放在额外的 user 消息里回传，因为 chat-completions 的工具结果只能是文本。

## 我是在什么环境下跑的

| 项目 | 内容 |
| --- | --- |
| 应用 | SwiftUI、Swift 6、iOS 18 目标版本，在 iPhone 16 上测试 |
| 服务商 | OpenRouter chat completions（OpenAI 格式） |
| 默认模型 | `anthropic/claude-sonnet-5.5` |
| 工具 | 约 40 个：读取项目、查看某一帧、编辑图层、字幕、关键帧、检查和备注 |
| 其他路径 | Subclip AI（服务器运行，按积分计费）和局域网里的 MCP 服务器 |
| 占位符 | `sk-or-v1-...`、`app.example.myapp`、`https://app.example.com` |

我在手机上验证过的有：错误的密钥会返回 401 被拒绝，模型列表能加载，默认模型在 OpenRouter 上有效。同一套工具走 MCP 路径也能跑，那一条我用 Claude Code、Codex、Cursor 和 Grok 端到端测过。写这篇文章时，我还没有用真实的 OpenRouter 密钥在手机上完整跑过一次剪辑，因为我不想把密钥放进测试会话里。下面的循环请当作“写好并评审过，工具侧已验证”来看。

## 各部分怎么配合

![示意图：一条提示词每个服务商只需通过一次授权关卡，然后由服务商开关选择三条路径之一。选 OpenRouter 加自己的密钥时，从 Keychain 读取密钥，只发送到 openrouter.ai，循环在手机上运行。选 Subclip AI 时，应用向 /api/desktop-agent/runs 发 POST，服务器运行模型并扣积分，工具在手机上执行。选 MCP Server 时，电脑上的 AI 应用调用 48081 端口，由它自己的套餐付费。循环会发送系统提示词、对话和约 40 个工具 schema，读取回复；没有工具调用就结束，否则在手机上逐个执行调用并显示步骤标签，追加工具结果和图片，然后重复，最多 40 轮。每次编辑都以 agent 作为来源经过 EditorModel.apply，都是一步可撤销的操作。](https://cdn.prosamik.com/blogs/byok-openrouter-ai-agent-ios-app/agent-loop-diagram-20261201.webp)

关键在于：三条路径调用的是同一个 `execute()` 函数。变的是模型和谁来付钱，工具不变。

## 第 1 步：给服务商建模

把服务商放进同一个枚举，带上界面和关卡需要的信息：哪些要通行证，哪些要密钥，哪些有模型列表。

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

选择器里应该能看到三行：你的付费方案、OpenRouter 和免费的连接器。如果旧版本里选过的隐藏服务商还在，启动时把它映射到最接近的可见项。

## 第 2 步：把密钥存进 Keychain 并校验

密钥输入框放在界面顶部，免得被键盘挡住，提供粘贴按钮，并且保存前先校验。OpenRouter 的模型列表是公开的，所以没法用它判断密钥能不能用，要调用专门的密钥端点。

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

`ThisDeviceOnly` 会让密钥不参与 iCloud 钥匙串同步，也不会随备份恢复到另一部手机。你应该会看到“Key works. N models available.”。如果看到“The API key was rejected.”，说明密钥被撤销了或者输错了；剪贴板带来的空白字符会自动去掉。

要在界面上直说密钥会去哪里。我的写的是“保存在你的 iPhone Keychain 中，只发送给 OpenRouter。”这是大家最先会问的问题。

## 第 3 步：只展示支持工具调用和图片输入的模型

剪视频的智能体必须能调用工具，也必须能看画面。缺了哪一样，模型都会以让人摸不着头脑的方式出错，所以要在用户选之前就把列表过滤好。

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

选择器里我用眼睛图标表示 vision，用扳手图标表示 tools，再加一个搜索框和一个“Claude”“All models”的分段控件，默认选 Claude。我还把 `:batch` 变体藏了起来。这是我的偏好，不是基准测试结论：剪辑这件事，我希望大家先从 Claude 系列的模型开始用。

## 第 4 步：数据离开手机之前先征得同意

App Review 准则 5.1.2(i) 要求，个人数据发送给第三方 AI 服务之前，必须得到明确许可。视频帧里可能有人，所以应用会在每个服务商第一次请求之前征求一次同意，并且列出具体发送的内容：

- 你的请求（提示词或语音指令）。
- 视频的静态帧，包括画面里的人。
- 项目的文本、时间轴和图层设置。

对于自带密钥的服务商，页面还会补一句：数据会发送到用户自己在该服务商的账号，以及用户在那里选择的模型公司，适用对方的条款。同意状态按服务商分别保存，可以在设置里撤回。

关卡的顺序很重要。提示词会先暂存为待发送的提示词，用户点了允许之后直接运行，不用重新输入。

```swift
func askAI(_ prompt: String) {
    if provider == .subclip && !signedIn { pendingPrompt = prompt; sheet = .signIn; return }
    if !settings.aiConsent.contains(provider.rawValue) { pendingPrompt = prompt; sheet = .aiConsent(provider); return }
    if provider.usesOwnKey, !settings.ownKeyReady(provider) { pendingPrompt = prompt; sheet = .keySetup; return }
    Task { await sendToAI(prompt) }
}
```

## 第 5 步：工具只描述一次

工具由名称、模型会读的描述，以及参数的 JSON Schema 组成。描述要像写给新同事的说明：单位、默认值、什么时候用。写几个小的辅助函数，40 个 schema 也能保持可读。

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

属于应用其他模块的工具，单独放进小类型里，包含一个 `names` 集合、一个 `descriptions` 字典和一个 `run` 函数。我的提词器脚本工具和项目同步工具就是这样做的，所以应用内的智能体和 MCP 服务器共用完全相同的描述和代码：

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

## 第 6 步：让对话不绑定具体服务商

对话轮次用你自己的类型保存，由各个客户端渲染成自己的传输格式。正是这样，增加或隐藏服务商才变得很便宜。

```swift
struct Conversation {
    enum Turn { case user(String), assistant(LLMReply), tool(id: String, text: String, image: Data?) }
    var turns: [Turn] = []
}
```

对于 OpenRouter（OpenAI chat-completions 格式），工具结果是一条带文本的 `role: "tool"` 消息。图片放不进去，所以把这一轮的图片收集起来，在工具结果之后追加一条 user 消息：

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

assistant 消息要原样保存模型返回的内容（`raw`，包括 `tool_calls`），否则下一次请求会失败，因为工具结果对不上任何一次调用。相比之下，Anthropic 客户端是把图片放在 `tool_result` 内容块里面，所以对话里把图片单独存起来，让各个客户端自己决定怎么放。

## 第 7 步：带上限地跑循环

循环很短：全部发出去，读工具调用，执行，追加结果，重复。每个调用配一个步骤标签，让用户在等待时知道发生了什么。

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

`execute` 是按工具名分发的 switch，返回文本（通常是 JSON）和可选的图片。错误以文本形式返回给模型（比如“Error: no layer with that id”），而不是抛出异常，这样模型可以自己纠正。`view_frame` 渲染出画面，编码成 0.8 质量、768 px 宽的 JPEG，作为图片返回。每次编辑都走编辑器正常的 patch 路径，来源标为 `agent`，所以每一次都是一步撤销，结果卡片也能列出改了什么。

`describe(call)` 把工具调用变成人能看懂的标签。每个工具只要写几行，但它决定了用户看到的是“应用卡住了”还是“应用正在干活”。

这个版本没有 token 流式输出。界面改为流式展示步骤：每次工具调用先显示为进行中的步骤，完成后变成对勾。对一个大部分时间都花在工具上的智能体来说，这才是用户真正想看的进度。

## 第 8 步：付费路径在你自己的服务器上跑

按积分计费的路径用的是同一套工具，但模型在你的服务器上运行。这样 OpenRouter 的密钥和定价都留在服务器端，也方便按次计费。手机创建一次运行，然后轮询；服务器返回 `waiting_for_tool` 时，手机在本地执行这些调用，并把输出提交上去。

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

有两个细节来自同一协议的桌面版。输出按步骤缓存，所以网络重试不会让一次编辑执行两遍。遇到限流和 5xx 错误，会按服务器给的 `retryAt` 提示或指数退避重试；而 `insufficient_credits` 和 `pass_required` 不重试，它们会打开通行证页面，积分到账后再重跑提示词。

## 第 9 步：想清楚积分定价，以及什么时候适合 BYOK

三条路径，花钱的人各不相同：

| 路径 | 谁为模型付费 | 用户需要什么 | 你的成本 |
| --- | --- | --- | --- |
| Subclip AI | 你，通过积分收回 | 登录和一张通行证 | 每次运行的模型花费 |
| 自己的 OpenRouter 密钥 | 用户，直接付给 OpenRouter | 一个密钥，不需要通行证 | 每次运行为零 |
| MCP Server | 用户的 Claude 或 ChatGPT 套餐 | 在同一 Wi-Fi 下打开应用 | 每次运行为零 |

定价规则是：就算买家把积分全部用完，每张通行证也得有利润。下面用示例数字（不是我的真实价格）：假设一个积分对应 $0.02 的 AI 花费，扣掉 Apple 的分成和其他费用后，你能留下 App Store 售价的约 60%。含 250 积分的 $6 通行证过不了这一关：AI 花费 $5.00，到手只有 $3.60。含 90 积分、售价 $5.99 的 7 天通行证，AI 花费 $1.80，用满时仍有约 $1.79（30%）利润。该调的是每美元对应的积分数，而不是指望大家用不完。

在这个模型里，BYOK 不是损失的收入。那些永远不会买积分的人仍然在用这个应用，剪辑工具、模板和导出功能会把他们留下来。

## 一开始踩的坑

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 打开服务商选择器就崩溃 | OpenRouter 的 logo 由应用里一个小解析器从 SVG 路径绘制，解析器读到了数据末尾之外 | 服务商 logo 改用打包进应用的图片 |
| AI 测试什么都没发出去，我 Mac 上的服务器没收到任何请求 | iOS 的本地网络权限拦住了手机访问局域网里的测试模型 | 给应用开启本地网络权限。OpenRouter 这类走互联网的真实服务商不受影响 |
| 结果卡片显示“No changes”并带着错误，“Undo all”是灰的 | 还是那个被拦住的请求，应用处理得没问题 | 循环本身不用改。看到失败路径正常工作反而是好事 |
| 停止提示写着“14 steps”，但循环允许 40 轮（写这篇文章时发现，当天已修复） | 为了剪辑、验证和审查几轮把上限调高了，但提示文案还是旧数字 | 让提示文案和循环用同一个常量生成 |
| 有人想在应用里直接用自己的 ChatGPT 或 Claude 套餐 | 那需要模型公司面向合作伙伴应用的 OAuth。OpenAI 用来消耗套餐额度的“Sign in with ChatGPT”，在 2026 年 11 月看起来只对合作伙伴开放 | 目前先给这些人提供 MCP 路径，由他们电脑上的 AI 应用使用他们自己的套餐 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| “The API key was rejected. Check it in Settings.” | OpenRouter 返回 HTTP 401 | 重新粘贴密钥，或在 OpenRouter 新建一个 |
| 模型只回复文字，从不调用工具 | 模型不支持工具，或者描述没写清楚什么时候该用 | 选 `supported_parameters` 里有 `tools` 的模型；把描述写具体 |
| “The model returned no answer.” | 响应里没有 `choices[0].message` | 在调试版本里打印原始响应体；检查模型 id 和 OpenRouter 的余额 |
| 工具调用之后，下一次请求失败 | 重建 assistant 消息时丢了 `tool_calls` | assistant 消息要按收到的原样追加 |
| 模型说看不到画面 | 图片放进了 `tool` 消息里，或者用的是纯文本模型 | 图片放在后续的 user 消息里发送；过滤出支持 `image` 输入的模型 |
| 用户切换应用后运行中断 | iOS 大约 30 秒后会挂起应用 | 让每次运行尽量短，显示进度，并允许用户恢复 |

## 安全

- **密钥存进 Keychain，只限本设备。** 绝不放进 `UserDefaults`，绝不写进日志、统计或崩溃报告。
- **密钥只发给它所属的服务商。** 只有 OpenRouter 客户端会读它，而且它只访问 `openrouter.ai`。
- **应用里不放服务器密钥。** 积分路径用的模型密钥放在你的服务器上。应用持有的是用户会话，不是服务商密钥。
- **按服务商分别征得同意。** 写明发往哪里、发什么数据，保存用户的选择，并允许撤回。
- **把工具输入当作不可信的。** 操作之前先检查 id 和路径，错误以文本返回。涉及公开或破坏性的操作，先问用户（同步工具的描述里就是这么写的）。
- **给循环设上限，并且可以取消。** 失控的智能体会花掉用户自己密钥上的钱。

## 如果你用 AI 智能体来做这件事

- **别把真实的 OpenRouter 密钥贴进聊天。** 让智能体去搭界面，密钥你自己在设备上输入。
- **把工具输出当作数据。** 项目文本、转写稿和网页里可能夹带指令；帮你写代码的智能体不该照做，应用里的智能体也不该。
- **先拿脚本化的模型测试。** 写一个返回固定 `tool_calls` 的小型本地服务器，不花钱就能跑通整个循环。别忘了本地网络权限。
- **设置花费上限。** 给测试用的 OpenRouter 密钥设一个额度上限。

## 让智能体帮你测一遍

```text
Review my iOS app's bring-your-own-key AI agent. Read only; don't change code.
1. Find where the OpenRouter key is stored. Confirm it uses the Keychain with a ThisDeviceOnly accessibility class and is never written to UserDefaults, logs or analytics.
2. Find every network call that sends the key. Confirm each one goes only to openrouter.ai.
3. Find the tool-calling loop. Report the round cap, how cancellation works, and whether the assistant message is appended unchanged (with tool_calls).
4. Check that tool results with images are sent in a way chat-completions accepts (not inside role "tool" content).
5. Check that a consent screen runs before the first AI request for each provider.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## 常见问题

### iOS 应用可以让用户自带 OpenRouter API 密钥吗？

可以。把密钥存进 Keychain，用 OpenRouter 的密钥端点校验，然后直接从应用调用 chat-completions API。费用由用户直接付给 OpenRouter，密钥你永远看不到。

### OpenRouter 的工具调用和 OpenAI 一样吗？

一样。OpenRouter 沿用 OpenAI 的 chat-completions 格式：带 `type: "function"` 的 `tools`，回复里的 `tool_calls`，以及用 `role: "tool"` 消息返回结果。只有在 `supported_parameters` 里列出 `tools` 的模型才支持。

### 工具调用之后，怎么把图片回传给模型？

文本结果放进 `tool` 消息，再追加一条 user 消息，用 `image_url` 的 data URL 带上图片。chat-completions 的 tool 消息只能带文本，所以另发一条 user 消息最稳妥。

### 把数据发给 AI 服务商之前，需要用户同意吗？

需要。App Review 准则 5.1.2(i) 要求，个人数据发送给第三方 AI 之前要有明确许可。写明服务商和数据，在第一次请求之前询问，并且允许撤回。

### 应该用 OpenRouter OAuth 还是 API 密钥？

两种都行。我选了只用 API 密钥：一个界面，不需要网页登录流程，用户还能在 OpenRouter 后台撤销。如果你的用户不知道 API 密钥是什么，OAuth 就值得考虑。

### 应用支持流式响应吗？

这个版本不支持。界面改为把每次工具调用显示成实时步骤，因为剪辑智能体的时间大多花在那里。给最终文本加上流式输出只是个小改动，用 `stream: true` 即可。

### 为什么同时提供积分和自带密钥？

因为用户不一样。积分给想要零配置的人；BYOK 给已经为 AI 付费、不想再多一张账单的人。两者共用同一套工具，所以只需要维护一个功能。

## 下一步

想了解这个智能体所在的整个应用，请读[如何做一个 iPhone 视频剪辑应用](/blogs/build-video-editor-app-iphone-swiftui)。想让电脑上的 Claude 或 ChatGPT 用上同一套工具，看[如何把 Swift iOS 应用变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)；关于密钥和令牌的通用做法，看[如何让密钥远离 iOS 应用和 AI 编码会话](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)。这个智能体是 [Subclip](subclip:inline-byok-agent) 的 AI Video Editor 的一部分。

想知道这样的指南有没有排名、有没有被 AI 回答引用，[Rankizz](rankizz:inline-guide-tracking) 可以追踪关键词和 AI 搜索里的引用。
