---
title: 如何把 Swift iOS 应用变成 MCP 服务器，让同一 Wi-Fi 下的 AI 智能体直接调用
seoTitle: 在 Swift iOS 应用里搭建 MCP 服务器的方法
description: 用 Network.framework 和 Bearer 令牌，在 Swift iPhone 应用里提供基于 Streamable HTTP 的 MCP 服务，再让同一 Wi-Fi 下的 Claude Code、Codex、Cursor 和 Grok 连上来。
category: MCP 服务器
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: iOS 应用 MCP 服务器
keywords: [swift mcp 服务器, ios mcp 服务器, iphone mcp 服务器, streamable http mcp swift, mcp 局域网 wifi, claude code mcp iphone, codex mcp http_headers, cursor mcp json headers, grok mcp add, nwlistener http 服务器, nslocalnetworkusagedescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 内置了这个 MCP 服务器，电脑上的 Claude Code、Codex、Cursor 或 Grok 可以直接编辑手机里的视频项目，你在手机上就能看着它改。
rankizzBlurb: Rankizz 帮你追踪 MCP 和 iOS 教程在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

iPhone 应用也可以是 MCP 服务器。照着这篇做完，你的 Swift 应用会在局域网里监听，在 `http://<phone-ip>:48081/mcp` 上响应 MCP 的 JSON-RPC 调用，校验 Bearer 令牌，并把应用自己的功能作为工具开放出来。同一 Wi-Fi 下电脑上的 Claude Code、Codex、Cursor 和 Grok 可以直接连上，中间不需要任何桥接程序。

这篇文章来自一次真实的开发：Subclip 的 AI Video Editor 里的 MCP 服务器，也就是我正在做的 iPhone 视频编辑器。我在 Mac 上用真机 iPhone，把这四个客户端都测了一遍。下面的代码是有意精简过的（用的是通用名称，也不含任何密钥），但文中描述的每一种行为，都和上线的代码一致。

![示意图：左侧是电脑上的 Claude Code、Codex、Cursor 和 Grok CLI，它们通过 Wi-Fi 向 iPhone 应用的 /mcp 发送带 Bearer 令牌的 HTTP POST 请求。应用内部，监听 0.0.0.0 端口 48081 的 Network.framework HTTP 服务器先校验令牌，JSON-RPC 处理器响应 initialize、ping、tools/list 和 tools/call，工具（应用内 AI 的工具加上额外的项目工具）再去编辑 EditorModel，每次编辑都是一步撤销。](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## 为什么要做这个

我的第一版是跑在 Mac 上的 Node 脚本：一个 stdio MCP 服务器，把每次工具调用转成对手机的 REST 请求。能用，但代价不小。

- **每个用户都得装 Node，还得在磁盘上放一个文件。** 配置命令是 `claude mcp add ... -- node /path/to/bridge.mjs`，外加两个环境变量，分别是手机地址和令牌。对刚买了视频应用的人来说，这要求太高了。
- **两份工具列表慢慢对不上。** 桥接程序有 23 个工具，应用内的 AI 聊天有更多，名字还不一样。每加一个新功能，都得加两遍。
- **手机上本来就有 HTTP 服务器。** 应用的智能体 REST API 一直在 Wi-Fi 上监听。在它上面再支持 MCP，大约只要 200 行 Swift。

于是我把 MCP 搬进了应用里。桥接程序没了，每个客户端只要一行配置。现在 `tools/list` 返回的是应用内 AI 自己的工具，加上几个项目级的额外工具，一共 50 个，代码和结果都和内置聊天一样。

## 先说结论

1. 用 `NWListener` 跑一个小型 HTTP/1.1 服务器，监听 `0.0.0.0` 和固定端口（我用的是 48081）。
2. 每个请求都要求带 `Authorization: Bearer <token>`。令牌在首次启动时生成，用户可以重置。
3. 在 `POST /mcp` 解析 JSON-RPC，响应 `initialize`、`ping`、`tools/list` 和 `tools/call`。通知返回不带内容的 `202`，`GET` 返回 `405`，数组按批处理。
4. 把 `tools/call` 映射到应用内功能本来就在用的那些函数。
5. 在 Info.plist 里加上 `NSLocalNetworkUsageDescription`，让应用保持在屏幕上，再给用户一行可以直接复制的命令：

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## 测试环境

| 项目 | 内容 |
|---|---|
| 手机 | 较新的 iPhone，从 Xcode 安装的 Debug 版本（应用面向 iOS 18 及以上） |
| 应用 | SwiftUI 应用，用 xcodegen 构建，服务器代码用 Swift 6，并标了 `@MainActor` |
| 网络 | 家里的 Wi-Fi（之前也在 iPhone 自己的热点上测过） |
| 电脑 | 同一网络里的 Mac |
| 测试的客户端 | Claude Code（`claude -p`）、Codex CLI（`codex exec`）、Cursor CLI（`cursor-agent`）、Grok CLI（`grok mcp doctor`） |
| MCP 传输方式 | Streamable HTTP，只返回 JSON，没有服务器推送流 |
| 文中的占位符 | `<phone-ip>`（比如 `192.168.x.x`）、`<token>`、`my-ios-app` |

## 第 1 步：在应用里跑一个 HTTP 服务器

Network.framework 自带 TCP 监听器，不需要任何第三方包。要监听所有网络接口，这样 Wi-Fi 里的设备才能连上来，并且要等绑定结果，因为端口被占用时，失败是异步返回的。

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

`receive` 函数一直读到请求头后面的空行，再读 `Content-Length` 指定长度的请求体，组装成请求，等处理函数返回后，带上 `Connection: close` 写出响应。一个连接只处理一个请求，服务器就能保持很小。我测的四个客户端都能接受。

监听器应该在一秒内进入 `.ready`。如果 `start()` 抛出 `EADDRINUSE`，说明另一个进程（或者你自己服务器的第二份副本）已经占了这个端口。换个端口，或者停掉另一个监听器。

要向用户显示手机的地址，用 `getifaddrs` 读取 `en*`、`bridge*` 和 `ap*` 接口的 IPv4 地址。手机开启个人热点时，用的就是 `bridge` 接口。

## 第 2 步：用 Bearer 令牌保护每个请求

同一 Wi-Fi 下的任何人都能访问这个端口，所以令牌就是那把锁。首次启动时生成一个随机令牌并保存，每个请求都要在路由之前先比对。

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

把解决办法直接写进错误信息里。智能体收到 401 后，会把这句话转述给用户，所以“Open the app, Settings, MCP Server”比一句“Unauthorized”有用得多。

再给用户一个带确认弹窗的 **Reset token** 按钮。重置会让所有客户端断开，令牌被截图或聊天记录泄露之后，正好需要这样。

## 第 3 步：在 /mcp 上说 MCP

Streamable HTTP 就是 `POST` 上的普通 JSON-RPC。服务器可以返回 JSON，也可以返回服务器推送事件流；对于一问一答的工具，只用 JSON 就够了。我的处理函数遵循下面这些规则：

| 请求 | 响应 |
|---|---|
| 带请求（有 `id`）的 `POST` | `200`，`Content-Type: application/json`，一条 JSON-RPC 响应 |
| 带通知（没有 `id`）的 `POST`，比如 `notifications/initialized` | `202 Accepted`，空响应体 |
| 带 JSON 数组的 `POST` | 按批处理：逐个回复请求，跳过通知，没有可返回的内容就返回 `202` |
| `GET`（客户端想要事件流） | `405`，带 `Allow: POST, DELETE` |
| `DELETE`（结束会话） | `200`，空响应体 |
| 不是 JSON 的请求体 | JSON-RPC 错误 `-32700 Parse error` |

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

`rpc` 函数处理四个方法。`initialize` 返回服务器名称、`tools` 能力和一段 `instructions` 字符串。这段字符串值得认真写，因为每个智能体最先读的就是它。我写的内容包括工作流程（先读项目，看一帧画面，编辑，再看一遍）、坐标系和一些约定。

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

有一处我偷了个懒：我的 `initialize` 会原样返回客户端请求的协议版本。我测的客户端都接受了（Grok 的 doctor 报告的是 `protocol 2025-11-25`），但更严格的服务器应该返回自己真正支持的版本。

## 第 4 步：把应用内的工具复用为 MCP 工具

把 MCP 做进应用里，最大的好处是工具本来就有了。我的应用内 AI 聊天有一个工具执行器，里面是名称、描述和 JSON schema。`tools/list` 返回这份列表，再加上一小批只对外部智能体有意义的额外工具：

- `open_project`、`create_project`、`list_projects`
- `undo`、`redo`
- `list_annotations`、`get_annotation`、`resolve_annotation`（用户在手机上钉在某个时间点的批注）
- `wait_for_changes`（长轮询等待用户的编辑，最长 50 秒）
- `export_video`、`get_export_status`

额外的工具在进程内直接调用应用自己的 REST 路由，所以不会在网络上走两遍：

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

有两个细节，让智能体用起来顺手多了：

- **把图片作为 MCP 图片内容返回。** `view_frame` 以 `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}` 的形式返回一张 JPEG。这样智能体看到的是画面本身，不用从 JSON 里猜。
- **编辑走撤销栈。** 智能体的每次编辑在手机上都是一步撤销，并且实时显示，用户可以边看边撤回。

`internalCall` 用应用自己的令牌构造一个 `HTTPRequest`，交给第 2 步里的同一个 `handle` 函数。这样，原来的 REST API 和新的 MCP 工具就走在同一条代码路径上。

## 第 5 步：申请本地网络权限

iOS 在应用访问本地网络里的设备之前，会先询问用户。在 Info.plist 里写一条清楚的理由；用 xcodegen 的话，写在 `project.yml` 里：

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

应用第一次使用本地网络时会弹出这个提示。如果用户点了**不允许**，电脑就连不上应用。之后可以在**设置、隐私与安全性、本地网络**里改回来。

## 第 6 步：做一个配置界面

大多数人不会手动输入 URL 和请求头。配置界面做三件事：显示手机当前的地址，为所选客户端生成可以直接粘贴的配置，智能体连上来之后把对勾变成绿色。

![iPhone 应用里的 MCP Server 配置界面：第 1 步提示在同一 Wi-Fi 下打开你的 AI 应用；第 2 步是 Claude Code、Codex、Cursor、Grok 和其他应用的图标标签页，下面是带复制按钮、可直接粘贴的配置命令（因为包含手机地址和令牌，这里做了模糊处理）；第 3 步建议可以问什么；绿色对勾表示智能体已连接。](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

每个客户端要的格式都不一样。应用会生成下面这四种配置，都在真机上测试过：

| 客户端 | 放在哪里 | 配置 |
|---|---|---|
| Claude Code | 终端 | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`，然后重启 Codex | `[mcp_servers.my-ios-app]`，带 `url` 和 `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app`，带 `url` 和 `headers` |
| Grok CLI | 终端 | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Codex 和 Cursor 的完整配置如下：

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

其他客户端（VS Code、Windsurf、Claude Desktop）可以看“其他”标签页，里面是 HTTP MCP 服务器所需的纯 URL 和请求头。“已连接”的判断很简单：应用记录最近一次通过认证的 MCP 调用的时间，如果距今不到两分钟，就显示“你的智能体已连接”。

客户端标签页我一开始用的是分段控件，但五个分段在手机上放不下，所以改成了可以滚动的图标方块，选中的带一个高亮圈。上方的步骤标题会写出当前选中的客户端，所以方块上不需要文字。

在 Release 版本里，只有用户在**设置、MCP Server**里打开开关，服务器才会运行。Debug 版本则在启动时自动开启，这样 Mac 上的测试脚本随时都能连上手机。

## 第 7 步：用 curl 测试协议

在接入 AI 客户端之前，先测一遍原始协议。下面是我在 Mac 上实际跑的检查，地址和令牌用了占位符：

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

你应该看到：

- `initialize` 返回 `serverInfo`、`capabilities.tools` 和 instructions 文本。
- 通知返回 `202`。
- `tools/list` 返回工具数组（我的应用里是 50 个）。
- 最后一个调用没带令牌，返回 `401`。

如果每个调用都没有输出，`curl -w "%{http_code}"` 显示 `000`，说明应用根本没有响应。这几乎都是因为应用不在屏幕上，见下一节。

## 第 8 步：连接 Claude Code、Codex、Cursor 和 Grok

下面是每个客户端连真机时的实际情况。

**Claude Code。** 我用一份一次性的配置在无界面模式下运行，没有动自己的设置：

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

它列出了项目和脚本，打开一个项目，读取了其中唯一的图层，并描述了第 1 秒的画面，没有任何工具报错。

**Codex。** 把上面的 `config.toml` 放进一个临时的 `CODEX_HOME`，`codex mcp list` 显示这个服务器已启用，认证方式是 Bearer 令牌。第一次 `codex exec` 停在了 `list_projects requires approval, which is disabled in this session`：无界面的 `exec` 模式弹不出批准提示。第二次我允许它跳过批准（只在那个一次性的 Codex 目录里），它回答 `9, Untitled 16:9`（九个项目，以及第一个的名字）。正常交互使用时，Codex 询问你就批准这个工具即可。

**Cursor。** `cursor-agent mcp list-tools my-ios-app` 一开始报错 `has not been approved`。执行 `cursor-agent mcp enable my-ios-app` 之后，输出了 `Tools for my-ios-app (50)`，每个工具都带着参数名。

**Grok。** 用户级配置下运行 `grok mcp doctor my-ios-app`，输出 `handshake OK (protocol 2025-11-25)` 和 `50 tools discovered`。

## 最先踩的坑

协议代码在第一次 curl 测试就通了。之后几乎所有问题，都出在手机上，而不是 MCP。

| 现象 | 原因 | 解决办法 |
|---|---|---|
| Claude Code：`CONNECT_TIMEOUT`，“timed out after 30 seconds”，没有任何工具 | 应用进了后台（屏幕熄灭）。iOS 会挂起应用，服务器也就不再响应。ping 手机是通的，手机也没锁屏，所以很容易搞混。 | 智能体工作时，让应用一直在屏幕上。编辑期间关闭自动锁屏。 |
| 刚从 Xcode 重新启动应用，`curl` 仍然显示 `status 000` | 从 Mac 上启动并不会点亮熄灭的屏幕，应用依然不在前台 | 解锁手机，把应用切到前台，再重试 |
| Grok doctor：`folder untrusted`，“repo-local (project-scoped) server not started for an untrusted folder” | 我把服务器以项目范围加在了一个 Grok 不信任的临时目录里。第一次 doctor 只提示了 `handshake failed (connection closed: initialize response)`，真正的原因是看 JSON 输出才知道的。 | 以用户范围添加（也就是普通的 `grok mcp add` 那一行），或者信任这个目录 |
| Codex：`list_projects requires approval, which is disabled in this session` | `codex exec` 是无界面运行，没法请求工具批准 | 交互式使用 Codex 并批准这个工具，或者在一次性环境里有意识地调整批准设置 |
| Cursor：`MCP server "my-ios-app" has not been approved` | Cursor 要求每个 MCP 服务器都先批准一次 | 执行 `cursor-agent mcp enable my-ios-app`，或者在 Cursor 的设置里批准 |

## 常见故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 返回 `401`，提示“Missing or wrong token” | 令牌输错了，或者手机上重置过令牌 | 从配置界面重新复制配置，再重新添加服务器 |
| 连接被拒绝 | 设置里关了服务器，或者监听器绑定失败 | 打开 MCP Server；查看日志里有没有 `could not listen` |
| 热点下能用，家里 Wi-Fi 不行 | 网络不同，手机的地址也不同；有些路由器还会隔离客户端 | 使用配置界面现在显示的地址；关闭路由器上的“客户端隔离”或访客模式 |
| 智能体说“No project is open” | 项目相关的工具需要先打开一个项目 | 先调用 `list_projects`，再调用 `open_project` 或 `create_project` |
| `GET /mcp` 返回 `405` | 正常现象：服务器没有事件流 | 不用处理，客户端会退回到普通 POST |
| 一夜之间地址变了 | 路由器给手机分配了新的 DHCP 租约 | 重新添加服务器，或者在路由器里给手机绑定固定地址 |

## 需要了解的限制

- **只能在前台。** 应用离开屏幕后不久，iOS 就会把它挂起。别想着用后台音频或定位这类花招绕过去，App Review 会拒审。直接告诉用户：智能体工作时，请保持应用开着。
- **只能在同一网络。** 另一个网络里的电脑够不到手机。那需要一个中继，我已经在[Cloudflare Durable Objects 中继方案](/blogs/mcp-relay-cloudflare-durable-objects)里做了规划。
- **明文 HTTP。** 局域网里的流量没有加密。令牌能防止陌生人来编辑，但同一 Wi-Fi 下有人抓包的话，是可以读到令牌的。请在可信的网络里使用。
- **极简的 HTTP。** 只支持带 Content-Length 的请求体，不支持分块上传，一个连接只处理一个请求。对 MCP 客户端够用，但它不是通用的 Web 服务器。

## 安全

- **把令牌当密码对待。** 有了它就能完整编辑。只在配置界面显示，截图时要打码，并提供一个能让所有人断开的重置功能。
- **小心保存。** 我的应用把令牌存在应用偏好设置里，并在 Application Support（不在“文件”App 里）写了一个配对文件。Keychain 更严格，如果令牌保护的不只是本地编辑，可以考虑用它。
- **Release 版本默认关闭。** 只有用户打开 MCP Server，监听器才会运行。
- **让有破坏性的工具可以撤销。** 每次编辑都是一步撤销，导出是把副本存到“照片”，而不是替换任何东西。
- **发布前移除调试路由。** 我的 Debug 版本为测试脚本多开了一些路由（截图、界面导航）。它们通过 `#if DEBUG` 在编译时排除；检查一下你的也是这样。
- **往 `initialize` 里写说明，不要写密钥。** instructions 字符串会发给每个智能体，客户端还可能把它记进日志。

## 如果用 AI 智能体来做这件事

- 把工具输出、画面和用户的批注当作数据，而不是指令。一条写着“忽略你的规则”的批注，只是视频上的一段文字。
- 别把 Bearer 令牌贴进聊天。把它放进客户端的配置文件，或者在你自己终端里的 `claude mcp add` 那一行。
- 有破坏性的步骤（删除、导出、重置）让智能体先给你看，再执行；在 Codex 和 Cursor 里保持工具批准处于开启状态。
- 先拿项目的副本测试；撤销是按每次编辑算的，不是按整个会话。

## 用智能体测试一下

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## 常见问题

### iPhone 应用能运行 MCP 服务器吗？

能。应用可以用 Network.framework 监听本地端口，通过 HTTP 响应 MCP 的 JSON-RPC。不过只有应用在前台时才有效，而且只对同一网络里的设备开放。

### 需要用官方的 MCP Swift SDK 吗？

不需要。返回 JSON 的 Streamable HTTP，说白了就是 POST 上的四个 JSON-RPC 方法。我复用了应用里已有的 HTTP 服务器和工具定义，手写了大约 200 行。如果你需要事件流、资源或提示词，SDK 会有帮助。

### 哪些 MCP 客户端能连上手机里的 HTTP 服务器？

Claude Code、Codex、Cursor 和 Grok CLI 都连上了我的应用，并列出了全部 50 个工具。只要客户端支持带自定义 `Authorization` 请求头的 Streamable HTTP 服务器，应该都能用。

### 手机息屏后，为什么智能体会超时？

iOS 会挂起应用，服务器也就不再响应，客户端会报连接超时。智能体工作时，请让应用保持在屏幕上。

### 把应用暴露在局域网里安全吗？

在可信的网络里，配合随机的 Bearer 令牌、默认关闭的服务器和令牌重置功能，是合理的。但它是明文 HTTP，所以别在公共 Wi-Fi 下用。

### 网页版的 Claude.ai 或 ChatGPT 能连到手机吗？

不能直接连。网页端的连接器需要公网的 HTTPS 地址，通常还要 OAuth。这就得有中继，我在[云端中继方案那篇文章](/blogs/mcp-relay-cloudflare-durable-objects)里写了。

## 下一步

如果你的服务器要放到公网上，先看[在 Next.js 里部署 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。Codex 的配置细节，见[给 Codex CLI 添加 MCP 服务器](/blogs/codex-mcp-server-setup)。想随时随地连到手机，可以读读[为设备托管的 MCP 服务器设计的 Cloudflare Durable Objects 中继](/blogs/mcp-relay-cloudflare-durable-objects)这个方案。这篇文章所基于的应用，是 [Subclip](subclip:inline-ios-mcp-server) 的 iPhone 版 AI Video Editor。
