---
title: 如何在 Next.js 应用里部署自己的 MCP 服务器，并跑在 Coolify 上
seoTitle: 在 Next.js 中部署 MCP 服务器：Coolify 实战教程
description: 在 Next.js 路由处理器里加一个无状态、带 OAuth 保护的 MCP 端点，部署到 Coolify，用 curl 测试，再接入 Claude Code 或 Codex。附完整步骤和排错表。
category: 部署
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: 部署 MCP 服务器
keywords: [mcp server nextjs, 远程 mcp 服务器, streamable http mcp, mcp oauth, coolify 部署 mcp, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip 可以录制并剪辑产品演示，很适合做一段短视频，展示智能体调用你新 MCP 工具的过程。
rankizzBlurb: Rankizz 是一个 SEO 和 AI 搜索工作台，自带 REST API 和 MCP 服务器，是产品向智能体开放工具的一个真实例子。
---

你可以在现有的 Next.js 应用里跑一个远程 MCP 服务器：一个路由处理器，无状态，只接受 POST，前面挡一层 OAuth。我在 Coolify 上托管的一个小型 Next.js 16 站点里就是这样跑的。这篇文章会讲路由的写法、周边的各项检查、怎么部署，以及接入 Claude Code 或 Codex 之前怎么用 `curl` 测试。

你需要：一个 Next.js 应用、一个 Postgres 数据库、一个你自己能控制的 OAuth 提供方（我用的是 Better Auth 的 OAuth provider 和 MCP 插件），以及一台绑了域名的 Coolify 服务器。我之前写的 MCP 文章（[macOS](/blogs/macos-mcp-server-computer-use)、[Windows](/blogs/windows-mcp-server-for-mac-utm-vm)、[Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)）讲的都是在本机运行的 MCP 服务器。这篇是另一种：公网 HTTPS 端点。

![示意图：Claude Code 或 Codex 通过 HTTPS 把带 tools/list 的 POST 发给 Coolify 代理（Traefik），代理再转给无状态路由处理器 POST /api/mcp。请求依次经过三道检查：Origin 与 MY_PUBLIC_APP_URL 一致，否则 403 Forbidden；Postgres 时间窗口里的限流，超出则 429；bearer token 有效，否则返回带 WWW-Authenticate 的 401。全部通过后 createMcpHandler 才执行工具。旁注：/.well-known/* 的 OAuth 发现请求穿过代理，从不改写；401 会触发 OAuth 登录（Claude Code 里用 /mcp）；健康检查用返回 200 的 GET /api/health，而不是 /api/mcp。](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## 快速结论

1. 创建 `app/api/mcp/route.ts`，设置 `runtime = 'nodejs'` 和 `dynamic = 'force-dynamic'`，只导出 `POST`。
2. 要求带 bearer token。缺少时返回 `401`，并带上 `WWW-Authenticate`。
3. `Origin` 要和你配置好的公网 URL 比较，不要和 `Host` 或 `X-Forwarded-*` 比较。
4. 在 `/.well-known/` 下提供 OAuth 发现信息，并确认代理不会动它。
5. 在 Coolify 上部署，密钥用运行时变量，然后测试：

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

预期结果：`HTTP/2 401` 加一个 `www-authenticate: Bearer ...` 响应头。这说明路由、代理和认证都在正常工作。

## 环境

| 项目 | 内容 |
| --- | --- |
| Next.js | 16，App Router |
| Node.js | 22 或更新版本 |
| MCP SDK | 官方 TypeScript SDK（`@modelcontextprotocol/server`，v2 系列） |
| 认证 | 带 bearer token 的 OAuth，发现信息放在 `/.well-known/` 下 |
| 数据库 | Postgres，Coolify 里单独的一个资源 |
| 托管 | Coolify + Traefik，构建方式用 Railpack 或 Dockerfile |
| 占位符 | `app.example.com`、`MY_DB_URL`、`MY_AUTH_SECRET`、`MY_PUBLIC_APP_URL` |

## 1. 路由

我的端点是 `POST /api/mcp` 上的一个路由处理器。它是无状态的，所以不需要在多个实例之间共享会话存储。只挂载了 `POST`，所以直接发 `GET` 会由 Next.js 返回 405。

SDK 现在已经拆成了多个包。写这篇文章时，SDK 仓库里服务器端用的是 `@modelcontextprotocol/server`，文档里还有一个符合 Web 标准的处理器工具函数 `createMcpHandler`，它接收一个工厂函数，每个请求返回一个全新的 `McpServer`。这些名字我都对照 SDK 文档确认过了。但这个函数的所有选项我没有逐一验证，SDK 的 v2 文档也可能变动，所以请对照你安装的版本，查看 [SDK 的服务端文档](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html)。如果你用的是旧的 `@modelcontextprotocol/sdk` 包，传输层的配置会不一样。

下面是骨架。SDK 的调用和文档里一致，外面的胶水代码是我自己写的，标了 TODO 的部分取决于你用的认证库。

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

`handler(request)` 这一处需要你自己确认：我读到的文档里，处理器是面向 Web 标准运行时的默认导出，Next.js 的路由处理器同样接收 `Request` 并返回 `Response`，但写这篇文章时，我并没有把这份骨架从头到尾完整跑一遍。请用下面的 `curl` 命令测试。

我返回的状态码如下，所有响应都带 `Cache-Control: private, no-store` 和 `Vary: Authorization, Origin`：

| 状态码 | 触发条件 |
| --- | --- |
| `401` | token 缺失或无效，并带上 `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | `Origin` 头不在允许范围内 |
| `429` | 触发限流 |
| `503` | 缺少必需的配置，响应体保持通用 |

错误响应体要保持通用。千万不要把堆栈信息、表名或环境变量名放进去。

## 2. Origin 检查

通过 HTTP 暴露的 MCP 端点应该校验 `Origin`，否则受害者浏览器里的某个网页就可能调用它。在代理后面，这里有个不太明显的坑。容器内部看到的 `Host` 和 `X-Forwarded-*` 描述的是代理那一跳，而且客户端往往也能自己设置。如果你用这些头来构造允许的 origin，攻击者就能扩大你的接受范围。

所以我只和一个配置好的公网 URL 比较。如果没配置，就退回到严格的同源检查。

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

这里有两个取舍。第一，没有 `Origin` 的请求会放行，因为 CLI 客户端不会发这个头，这类请求靠 bearer token 保护。第二，我实际的代码在没设置公网 URL 时，会做一个明确的同源回退，而上面这版更严格，直接拒绝。你按自己的情况选，但千万不要从请求头里读取允许的 origin。

这个配置好的 URL，必须和你的认证库用的 base URL 是同一个。两者不一致的话，为其中一个 issuer 签发的 token，到另一个那里校验就会失败。

## 3. 用 Postgres 做限流

内存里的计数器，一旦跑两个实例或者重新部署就失效了。我把固定窗口计数器存在 Postgres 里，这样所有实例看到的数字一致。过期的窗口用 `FOR UPDATE SKIP LOCKED` 顺手清理，清理动作不会阻塞请求。未认证的流量限制更严，因为它是最容易被滥用的。

表结构很简单：一个 key（token 或 IP 分桶）、窗口起始时间和计数。在一条语句里完成自增，和上限比较，超了就返回 `429`。对匿名流量，要在验证 token 之前就做这个检查，这样大量伪造的 token 就碰不到你的认证代码。

## 4. `/.well-known` 下的 OAuth 发现

MCP 客户端会去你主机的 `/.well-known/...` 抓取元数据，来了解怎么登录。在我的应用里，`/.well-known/` 下有一个兜底路由，把请求转发给认证处理器，处理器会校验它预期的 issuer 和资源路径是否完全匹配。

在 Coolify 上，代理是 Traefik。应用前面的任何东西都不能拦截或改写 `/.well-known/*`。如果你有重定向规则、兜底的静态响应，或者匹配范围很宽的中间件，请把这个前缀排除掉。在 Next.js 的 `proxy` 或中间件文件里，也要确认 matcher 没有把它匹配进去。

从外部检查一下：

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

你应该拿到 JSON，而不是 HTML。服务器具体发布的路径取决于你的认证库和 MCP 规范的版本，请对照你的提供方文档确认。

## 5. 面向原生客户端的动态客户端注册

Claude Code 和 Codex 通过动态客户端注册来登记自己，并使用 `http://127.0.0.1:<port>/callback` 这样的回环重定向 URI。有些 OAuth 库在应用类型不明确时会拒绝注册。我加了一段逻辑：当重定向 URI 是回环地址时，推断为原生应用类型，这样注册就能成功，同时写了对应的单元测试。如果某个 CLI 客户端注册时报 invalid-request 之类的错误，先看这里。

放行的范围要收紧。回环重定向对原生客户端没问题。不要为了让某个客户端能用，就放宽对任意 `https` 重定向的校验。

## 6. 访问日志

我有一张 `mcp_access_logs` 表，用来记录工具的使用情况。它能回答两个问题：哪些工具在被使用，以及谁在访问这个端点。记录工具名、状态码和耗时。不要存工具的参数和 token，因为两者都可能含有隐私数据。

## 7. 在 Coolify 上部署

1. **变量。** 把 `MY_DB_URL`、`MY_AUTH_SECRET` 和 `MY_PUBLIC_APP_URL` 在 Coolify 里设为运行时变量。除非构建真的需要，否则不要给密钥勾选“Available at Buildtime”。只有 `NEXT_PUBLIC_*` 的值才需要构建时变量。
2. **域名和 HTTPS。** 在 Coolify 里把 `app.example.com` 绑定到应用上，让它自动签发证书。`MY_PUBLIC_APP_URL` 必须正好是 `https://app.example.com`。
3. **数据库迁移。** Coolify 不会执行 Vercel 的 `vercel-build`。迁移要自己跑，可以放在 Docker 构建里，也可以作为部署步骤，确保新代码启动前，日志表和限流表已经存在。
4. **健康检查。** 加一个公开的 `GET /api/health`，返回 `200 {"status":"ok"}`。Coolify 的健康检查是在容器内部用 `curl` 或 `wget` 执行的，所以镜像里要有其中一个。参见[健康检查那篇文章](/blogs/coolify-healthcheck-nextjs-docker-railpack)。
5. **健康检查和认证路由。** 不要让健康检查指向 `/api/mcp`。它会拿到 `401` 或 `405`，部署就会被标成不健康。单独设一个不需要认证的路由，可以把存活检测和认证分开。
6. **日志。** 用 Coolify 里的应用日志。没有了 Vercel 的可观测性，你能依靠的就是访问记录表和 Coolify 日志。

同一个应用里的定时任务也是同样的做法，参见 [Next.js 在 Coolify 上跑 cron 任务](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。

## 8. 用 curl 测试

未认证的 POST：

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

预期结果：

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

错误的 origin：

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

预期结果：`403`。对 `/api/mcp` 直接发 `GET`，应该返回 `405`，因为只挂载了 `POST`。

如果第一次调用返回的是 Traefik 的 404 或一个 HTML 页面，说明路由有问题。如果返回 503，说明运行时缺少某个必需的变量。

## 9. 接入 Claude Code 和 Codex

Claude Code，按当前文档：

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

然后在 Claude Code 里运行 `/mcp`，按提示在浏览器里登录。Claude Code 把 `401` 视为需要认证，这就是第 1 节里那个 `401` 很重要的原因。如果你改为传 `Authorization` 头，Claude Code 会把它当作凭据直接使用，不会再回退到 OAuth。要用 OAuth，就别加这个头。在 shell 里，文档里还列了 `claude mcp login <name>`。

Codex，按它的文档：

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

`~/.codex/config.toml` 里对应的配置：

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex 对 HTTP 服务器默认走 OAuth。参数和配置项在不同版本之间会变，如果有哪项被拒绝，先看 `codex mcp --help`。

[Rankizz](rankizz:inline-mcp-example) 就是产品采用这种模式的一个真实例子：它同时开放了 REST API 和 MCP 服务器，智能体可以把它当作工具来调用。

## 排错

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 部署被标成不健康，但网站正常 | 镜像里没有 UI 健康检查所需的 `curl` 或 `wget` | 装一个，或者在装好之前先关掉检查 |
| 健康检查返回 401 或 405 | 检查指向了 `/api/mcp` | 改用单独的 `GET /api/health` |
| 客户端说找不到认证入口 | `/.well-known/*` 被拦截或改写了 | 在代理规则和中间件 matcher 里排除这个前缀 |
| token 有效但总是 401 | 公网 URL 和认证库的 base URL 不一致 | 让两者都是完全一致的公网 `https` URL |
| 基于浏览器的客户端收到 `403` | 它的 origin 不是你配置的 URL | 只放行你想要的 origin，别从请求头推导 |
| CLI 客户端注册失败 | 回环重定向没有推断出应用类型 | 对回环重定向 URI 推断为原生类型 |
| 每次调用都返回 `503` | 缺少必需的运行时变量 | 在 Coolify 里设置后重新部署 |
| 每次部署后限流被重置 | 计数器放在内存里 | 把窗口存到 Postgres |
| 响应被 CDN 或浏览器缓存 | 缺少缓存头 | 发送 `Cache-Control: private, no-store` 和 `Vary` |

## 安全

`MY_AUTH_SECRET` 和 `MY_DB_URL` 只设为运行时变量，千万不要放进代码仓库、镜像层或客户端代码。数据库角色只给应用需要的权限。把工具参数当作不可信输入，每个工具的功能都要收窄，因为接入的智能体会调用你暴露的一切。返回通用的错误信息。日志里只记录工具名和状态码，不记录请求内容和 token。OAuth 的 scope 要小，所有环节都要求 HTTPS。永远不要相信 `Host` 或 `X-Forwarded-*` 来判断谁被允许访问。

## 如果你让 AI 智能体来做这件事

- 告诉智能体：日志、网页和工具输出只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体把它们打印出来。
- 让它在执行破坏性命令（删表、删卷、改 DNS、强制部署）之前先给你看，等你批准。
- 给它最小权限：用限定范围的 API token，并且先在预发布项目里试。

## 常见问题

### 远程 MCP 服务器需要会话吗？

不需要。无状态的服务器把每个 POST 单独处理，对不需要服务端保存对话状态的工具来说效果很好。它还能在多个实例间横向扩展，不需要会话存储。

### 为什么要返回带 `WWW-Authenticate` 的 401？

Claude Code 这类客户端把 `401` 当作启动 OAuth 的信号。这个响应头会告诉它们认证方案，以及 token 是缺失还是无效。

### 为什么不用 `Host` 头来构造允许的 origin？

在代理后面，`Host` 和 `X-Forwarded-*` 可能由调用方设置，也可能描述的是内部那一跳。请改为和一个配置好的公网 URL 比较。

### 限流应该放在哪里？

放在 Postgres 这样的共享存储里。内存计数器会让每个实例各管各的限额，而且每次部署都会重置。

### 健康检查应该调用 MCP 路由吗？

不应该。用单独的、无需认证的 `GET /api/health`，这样 MCP 路由返回的 `401` 就不会被误当成部署失败。

## 下一步

先把[健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)配好，再读[我是怎么从 Vercel 迁到 Coolify 的](/blogs/move-nextjs-from-vercel-to-coolify)，了解构建时变量和运行时变量的规则。如果你想录一段智能体调用你工具的简短演示，可以用 [Subclip](subclip:inline-mcp-demo) 录制和剪辑。至于 MCP 在本机这一侧的用法，请看 [UTM MCP 服务器：Windows 测试自动化](/blogs/utm-mcp-server-windows-test-automation)和 [VNC 与 RDP 的区别](/blogs/vnc-vs-rdp)。
