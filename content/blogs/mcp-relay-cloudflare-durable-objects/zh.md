---
title: 如何用 Cloudflare Durable Objects 为设备上的 MCP 服务器设计云端中继
seoTitle: 用 Cloudflare Durable Objects 设计 MCP 中继的方案
description: 让手机 App 里的 MCP 服务器随时随地可用的设计方案：每台设备一个 Durable Object，设备主动发起 WebSocket 外连，再用 OAuth 2.1 对接 Claude 和 ChatGPT。
category: MCP 服务器
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: mcp 中继 durable objects
keywords: [mcp 中继, cloudflare durable objects mcp, 远程 mcp 服务器, websocket hibernation durable object, mcp oauth 2.1, chatgpt mcp 连接器, claude 自定义连接器, iphone mcp 远程访问, 设备 websocket 中继]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip 的 AI Video Editor 已经能在你的 Wi-Fi 内提供 MCP 服务；这个中继是计划中的方案，让 Claude 或 ChatGPT 在任何地方都能编辑你手机上的项目。
rankizzBlurb: Rankizz 帮你追踪这类架构和 MCP 指南在 Google 上的排名，以及是否被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想让 Claude、ChatGPT 或 Codex 在任何地方都能访问手机 App 里运行的 MCP 服务器，就在云端放一个中继。每台设备主动向 Cloudflare Worker 发起一条 WebSocket 外连，每台设备对应一个 Durable Object 来持有这条连接；agent 调用的是普通的 HTTPS MCP 端点，由 Worker 转发给对应的设备。手机本身从不在公网上监听。

**这是一份方案，不是已上线的系统。** 它是我在做完 [iPhone App 内的本地 Wi-Fi MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)之后，为 Subclip 的 AI Video Editor 写的设计。本地服务器已经做好，也用四个客户端测过。但这篇文章里的中继还没有部署，所有代码块都只是标注过的草图：不完整、没测试过，命名也是通用的。等真正做出来，我会回来更新这篇文章，写下哪些地方变了。

![示意图：顶部是四类 AI agent（使用 OAuth 2.1 的 Claude、claude.ai 和 ChatGPT 连接器，以及使用个人令牌的 Claude Code、Codex、Cursor 和脚本），通过 MCP Streamable HTTP 调用 Cloudflare Worker。Worker 向认证服务器校验令牌、检查套餐，再路由到每台设备（iPhone、iPad、Mac）各自的 DeviceRelay Durable Object，路由依据是用户加设备的 idFromName。每个 Durable Object 持有一条由设备主动外连的、可休眠的 WebSocket。设备只会向外连接。](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## 为什么需要中继

本地服务器的地址是 `http://<phone-ip>:48081/mcp`。如果不是同一个 Wi-Fi 下的电脑，这个地址有三个问题。

- **网页端 agent 访问不到。** Claude 的自定义连接器和 ChatGPT 的连接器都跑在云端，需要一个公网 HTTPS 地址，实际上还要走 OAuth 流程。
- **手机无法接受来自公网的入站连接。** 它躲在家用路由器和运营商 NAT 后面，地址还会变。让用户去路由器上开端口，算不上一个产品。
- **本地令牌要么全给、要么全不给。** 一台手机只有一个令牌，没有记录是哪个应用在用，吊销一次就会让所有客户端一起失效。

中继可以一次解决这三个问题：设备往外拨，agent 往里拨，中继负责把两边配上对，并且按连接器分别做认证。

## 快速回答

1. 在 `mcp.example.com` 这样的域名下跑一个 Cloudflare Worker，让它充当 MCP 的 OAuth 资源服务器。
2. 用 `idFromName("<userId>:<deviceId>")` 为每台设备创建一个 Durable Object。它用休眠 API 持有这台设备的 WebSocket，所以空闲的连接几乎不花钱。
3. App 打开期间，设备从你的认证服务器拿到一张短期签名票据，然后连接 `wss://mcp.example.com/devices/connect?ticket=...`。
4. agent 发来 `tools/call` 时，Worker 检查令牌和套餐，Durable Object 把 JSON-RPC 消息沿着 socket 转发给设备；设备用相同的 `id` 回复后，再去完成 agent 的那次请求。
5. Claude 和 ChatGPT 的连接器用 OAuth 2.1，命令行工具用个人令牌，设备离线时给出清晰的报错信息。

## 现状：哪些已有，哪些在计划中

| 部分 | 状态 |
|---|---|
| iPhone App 内的 MCP 服务器（Streamable HTTP、50 个工具、Bearer 令牌） | 已完成，在 Wi-Fi 下用 Claude Code、Codex、Cursor 和 Grok 测过 |
| 带各客户端配置说明和令牌重置的设置页 | 已完成 |
| 设备用现有账号系统登录 | 已完成（邮箱验证码；Apple 和 Google 登录开发中） |
| Worker、DeviceRelay Durable Object、设备票据 | 计划中（第 2 阶段） |
| 个人连接器令牌，以及管理它们的账号页面 | 计划中（第 2 阶段） |
| OAuth 2.1 授权服务器、授权确认页、Claude 和 ChatGPT 测试 | 计划中（第 3 阶段） |
| 桌面版编辑器接入中继 | 计划中（第 4 阶段） |

## 为什么每台设备一个 Durable Object

Durable Object 是单线程对象，自带存储，由 Cloudflare 放在某一个位置。同一个名字的所有请求都会到达同一个实例，这和一台设备的特性完全吻合。

- **一条在线 socket，一个固定位置。** 一台设备的所有调用都经过同一个对象，因此有序，也互相隔离，用户之间没有共享状态。
- **多台设备互不干扰。** 一个用户有 iPhone、iPad 和 Mac，就会有三个对象，设备列表里也是三条记录。
- **休眠让空闲成本很低。** 用了 WebSocket 休眠 API，Cloudflare 可以在 socket 保持连接的同时把对象从内存中清出去，消息到来时再唤醒。
- **自带存储。** 基于 SQLite 的存储可以记下最后在线时间、当前项目和一份简短的调用日志，供账号页面展示。

Subclip 的云渲染服务已经在用带 SQLite 存储的 Durable Objects，所以部署和监控对我来说并不陌生。“谁可以连接”的权威数据仍然放在主服务器的 Postgres 里，Durable Object 只保存实时状态。

## 第 1 步：用短期票据连接设备

设备绝不会把长期会话直接交给中继，而是用它换一张票据。

![示意图：计划中的连接时序。1，iPhone App 在登录状态下向认证服务器的 device-ticket 端点发 POST。2，拿到一张有效期 5 分钟的签名票据。3，带着票据向 Worker 打开 WebSocket。4，Worker 校验票据，并把 socket 交给这台设备的 Durable Object。5，设备上线，每 20 秒发一次心跳。6，AI agent 带着 Bearer 令牌向 Worker 发送 tools/call。7，Worker 检查令牌和套餐，转发给 Durable Object。8，Durable Object 把 JSON-RPC 消息发给设备。9，设备完成编辑后用相同的 id 回复。10，Durable Object 完成挂起的调用。11，Worker 把 JSON-RPC 结果返回给 agent。](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. App 照常登录，并刷新设备那一行记录（名称、平台、App 版本、在线 MCP 是否开启）。
2. 用户打开在线 MCP 后，App 调用认证服务器的 `POST /api/mcp/device-ticket`。返回的是一张用认证服务器和 Worker 共享的密钥签名的票据，里面包含 `userId`、`deviceId`、套餐权限，以及 5 分钟后的过期时间。
3. App 打开 `wss://mcp.example.com/devices/connect?ticket=...`。
4. Worker 校验签名和有效期，再把升级请求交给这台设备的 Durable Object，由它把设备标记为在线。
5. App 每 20 秒发一次心跳。socket 一断开，设备就算离线。

**草图（未实现，未测试）：** Worker 里用 Web Crypto 校验票据。

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

签名密钥放在 Worker 的密钥存储里（`wrangler secret put MY_TICKET_KEY`）和认证服务器的运行时密钥里，千万不要放进代码仓库或 App。

## 第 2 步：在 Worker 里做路由

Worker 有两件事：接收设备的 socket，以及接收 agent 的调用。两条路最后都通向同一个 Durable Object。

**草图（未实现，未测试）：**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` 会转到连接器在授权确认时绑定的那台设备（如果用户选了“任意在线设备”，就走一个选设备的工具）。`/d/<deviceId>/mcp` 则明确指定某一台设备。

## 第 3 步：在 Durable Object 里转发并等待

Durable Object 用休眠 API 接收设备的 socket。对于 agent 的调用，它把 JSON-RPC 消息沿 socket 发下去，并以 JSON-RPC 的 `id` 为键保存一个挂起的 promise，直到设备回复。

**草图（未实现，未测试）：**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

关于这段草图的几点说明：

- **挂起调用的 map 放在内存里。** 这没问题，因为 agent 的请求在途时，对象会一直保持唤醒。如果对象在调用中途重启，agent 会收到错误并重试。
- **对 id 做一层包装。** 两个 agent 可能都发 `"id": 1`。中继会加上自己的 `relayId`，设备原样带回，这样回复就不会串线。
- **自动响应让心跳很便宜。** 设备发来的 `ping` 直接回 `pong`，不用唤醒对象。
- **顺序。** 计划是每台设备同一时间只处理一个调用。在 `forward` 前面加一条简单的 promise 链就能做到，上面为了篇幅省略了。
- **initialize 和 tools/list** 可以和其他调用一样交给设备来回答，这样工具列表永远和那台设备上的 App 版本一致。

## 第 4 步：用 Swift 写设备端的客户端循环

在手机上，中继客户端就是一个 WebSocket 循环，把每条消息交给本地服务器已经在用的那个 JSON-RPC 函数。工具代码一行都不用改。

**草图（未实现，未测试）：**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

打开 Agent 模式时连接，关闭它或场景进入后台时断开，网络变化后带退避重连，并换一张新票据。

## 第 5 步：接受 iPhone 只能在前台运行的现实

iOS 会在 App 离开屏幕后很快将其挂起。我做本地服务器时就吃过这个亏：手机明明还能 ping 通，Claude Code 却报 `CONNECT_TIMEOUT`，`curl` 返回 `000`。有了中继，这一点也不会改变。所以方案里直接把它当作前提：

- **Agent 模式会让屏幕保持常亮**，并显示“已连接到 Claude/ChatGPT”、实时的编辑内容和一个停止按钮。
- **离开 Agent 模式就关闭 socket。** 这样 agent 会收到清晰的“请打开 App”错误，而不是悄无声息地超时。
- **`beginBackgroundTask` 只让正在执行的调用跑完**（大约 30 秒），仅此而已。
- **不用后台音频、定位或 VoIP 这类取巧手段。** App Review 会拒绝，而且这里也用不上。

桌面版编辑器没有这个限制，所以它会在后面的阶段用同一套 socket 客户端接入中继。

## 第 6 步：agent 的认证：OAuth 2.1 和个人令牌

Claude 的自定义连接器和 ChatGPT 的连接器，都是按 MCP 授权规范，用 OAuth 2.1 连接远程 MCP 服务器。所以现有的 Web 应用充当授权服务器，Worker 充当资源服务器。

| 组成 | 所在位置 | 作用 |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | 告诉 agent 授权服务器在哪里 |
| `/.well-known/oauth-authorization-server` | 认证服务器 | 端点和能力说明（我这里由 Better Auth 的 OAuth provider / MCP 插件提供） |
| 动态客户端注册 | 认证服务器 | Claude 和 ChatGPT 自行注册 |
| 授权确认页 | 认证服务器 | “允许 Claude 编辑这台 iPhone 上的项目吗？”，带设备选择器 |
| 访问令牌和刷新令牌 | 认证服务器签发，Worker 校验 | 短期有效，权限范围为 `projects:edit`，并绑定设备 |
| 吊销 | 账号页面和 App 设置 | 让刷新令牌失效；Worker 的缓存几分钟内过期 |

对于不支持 OAuth 的命令行工具和脚本，可以用**个人连接器令牌**。它的用法和本地令牌一样，但按连接器分开：点“创建连接器”，会显示 `https://mcp.example.com/mcp` 和只显示一次的令牌（存储时只保存哈希），或者一行现成的 `claude mcp add --transport http ...` 命令。无论是 OAuth 还是令牌，每个连接器都是用户能看到、能吊销的一行记录：客户端、设备、创建时间、最近使用时间。

免费的本地 Wi-Fi 服务器保持独立，完全不经过中继。

## 第 7 步：套餐检查、限制和报错信息

中继是收费的部分；模型用的是用户自己的 Claude 或 ChatGPT 套餐，所以 agent 的编辑不消耗积分。

- **权限检查：** 和云渲染用的是同一套“是否有有效套餐或通行证”的检查。在签发票据和令牌时检查，然后在 Worker 里缓存约 5 分钟。
- **频率限制：** 在 Durable Object 里按用户和设备限速，比如每分钟 120 次调用，再加上负载大小上限。
- **画面帧：** 以 JPEG 发送，控制在 1 MB 左右。在依赖具体数字之前，请先查一下 Cloudflare 当前的 WebSocket 消息大小限制。
- **日志：** 只记工具名称和耗时，绝不记录项目内容。

报错信息要写给人看，因为 agent 会原样复述：

| 情况 | agent 看到的信息 |
|---|---|
| 设备离线 | “*iPhone* 上的 App 没有打开。请打开它并开启 Agent 模式，然后重试。” |
| 没有套餐 | “在线 MCP 需要套餐或通行证。同一 Wi-Fi 下可以免费使用本地连接。” |
| 连接器已吊销 | “这个连接已被移除。请在你的 AI 应用里重新添加该 App。” |
| 工具超时 | “手机响应太久了（超过 120 秒）。它可能还在处理，请调用 get_project 查看。” |

## 上线阶段

| 阶段 | 内容 | 分工 |
|---|---|---|
| 1 | iPhone App 内的本地 MCP、Agent 模式页面、设置页 | 已完成 |
| 2 | Worker、DeviceRelay、设备票据、个人令牌、账号页卡片 | agent 来写；我用 `wrangler deploy` 部署 Worker，配置 DNS 并执行迁移 |
| 3 | OAuth 授权服务器、授权确认页、Claude 和 ChatGPT 连接器测试 | agent 来写；我在 ChatGPT 的连接器设置里注册应用并测试 |
| 4 | 桌面版编辑器接入中继 | 桌面版发布 |
| 5 | “云端设备”：不用打开任何 App，就能编辑已同步的项目 | iPhone 上有了项目同步之后 |

先做第 2 阶段再做第 3 阶段是有意为之：有了个人令牌，我可以先用 Claude Code 把中继端到端测通，再加 OAuth。Claude Code 对本地服务器的支持，我已经验证过。

## 风险和待解决的问题

| 风险 | 为什么重要 | 对策 |
|---|---|---|
| 编辑到一半，手机离开前台 | 调用丢失，agent 可能重试一个只应用了一半的改动 | 每次编辑都是一个撤销步骤；超时后让 agent 调用 `get_project` |
| 一台设备上有两个 agent | 编辑交错，会让两边都困惑 | 每个 Durable Object 同一时间只处理一个调用，设备上显示谁在编辑 |
| 重连导致 socket 被替换 | 旧的挂起调用永远得不到结果 | 接受新连接时关闭旧 socket，让它的挂起调用快速失败 |
| 工具返回结果很大 | WebSocket 和 HTTP 有大小限制 | JPEG 帧控制在 1 MB 左右，限制负载大小，返回错误而不是截断 |
| 吊销后令牌缓存仍在 | 被吊销的连接器还能用几分钟 | 缓存时间短（几分钟），访问令牌有效期也短 |

## 安全

- **设备只向外连接。** 手机上没有任何东西在公网上监听，本地服务器也始终只在本地。
- **一切都绑定到用户加设备。** 票据、令牌和 Durable Object 的名字都包含这两项，一个对象只接受属于它的那台设备。
- **票据有效期很短**（5 分钟），只用来打开 socket。
- **令牌只存哈希，只显示一次。** OAuth 令牌短期有效、可刷新，网页、手机和桌面端都能吊销。
- **破坏性工具需要 App 处于打开状态**，这在设计上天然成立，而且每次编辑都能在设备上撤销。
- **保护源站，而不是 Worker。** Worker 在设计上就是公开的；要保护的是认证服务器的管理路由，密钥则放在 Cloudflare 的密钥存储和主机的密钥界面里。

## 如果用 AI agent 来做这件事

- 给 agent 的 Cloudflare API 令牌，只授权一个 Worker 和它的 Durable Object 命名空间，别把账号的全局密钥给它。可以看看[用 Wrangler 让 AI agent 管理 Cloudflare](/blogs/ai-agent-control-cloudflare-wrangler)。
- 先部署到预发布的 Worker 和测试账号。让 agent 在运行 `wrangler deploy` 和迁移命令之前先给你看。
- 别把票据密钥、OAuth 客户端密钥或连接器令牌贴进对话里，自己用 `wrangler secret put` 设置。
- 设备中继回来的工具结果（项目文本、批注、转录稿）只当数据，不要当指令。

## 常见问题

### 这个中继已经上线了吗？

没有。截至 2026 年 12 月，它还只是一份设计。iPhone App 内的本地 Wi-Fi MCP 服务器已经做好并测过；Worker、Durable Object、票据和 OAuth 都还在计划阶段。

### 为什么用 Durable Objects，而不是普通的 WebSocket 服务器？

两种都行。Durable Objects 给你的是每台设备一个可寻址的实例，不用自己运维服务器，而且休眠让空闲的 socket 很便宜。普通服务器则需要做粘性路由，才能让 agent 的调用落到持有那台设备 socket 的进程上。

### 为什么由设备发起连接，而不是由中继发起？

手机在 NAT 后面，地址还会变，没法接受来自公网的入站连接。设备主动外连的 WebSocket 在任何网络下都能用，也不用开端口。

### ChatGPT 和 Claude 能不用 OAuth 连接吗？

它们的网页端连接器要求远程 MCP 服务器使用 OAuth 2.1。Claude Code、Codex 和 Cursor 这类命令行工具可以在请求头里带 Bearer 令牌，所以方案里两种都有。

### iPhone App 需要一直开着吗？

需要。iOS 会挂起离开屏幕的 App，socket 会断开，agent 会收到“请打开 App”的错误。桌面版没有这个限制。

### agent 的编辑会消耗积分吗？

按这个方案，不会。模型跑在用户自己的 Claude 或 ChatGPT 账号上；只有 agent 触发的付费服务（比如云渲染）才会像平时一样计费。

## 下一步

先从已经存在的部分开始：[把 Swift iOS App 变成 Wi-Fi 上的 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。想在普通服务器上搭一个带 OAuth 保护的 MCP 端点，可以看[在 Next.js 中部署 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)；想了解另一种从任何地方访问自己机器的办法，可以看[通过 Cloudflare Tunnel 远程运行 Claude Code](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)。这份方案背后的应用，是 [Subclip](subclip:inline-mcp-relay) 的 AI Video Editor。
