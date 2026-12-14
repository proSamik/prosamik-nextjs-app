---
title: 如何在 Next.js 中搭建安全的事件上报路由（第一方追踪与统计代理）
seoTitle: 如何在 Next.js 中搭建安全的事件上报路由
description: 用 Next.js 路由处理器接收客户端事件，完成校验和限流后转发到后端。同时介绍 PostHog 的 rewrites 代理方案，不用写代码也能搞定。
category: 可观测性
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs 事件上报 路由处理器
keywords: [nextjs 事件上报路由, nextjs 统计代理, nextjs 第一方统计, nextjs 路由处理器 限流, posthog 反向代理 nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你向同事展示事件如何从浏览器经由路由流向后端。
rankizzBlurb: Rankizz 追踪你发布的文章在搜索中的排名和被 AI 搜索引用的情况，可以和你收集的页面级事件互相补充。
---

事件上报路由，就是你自己域名下的一个 Next.js 路由处理器：接收来自浏览器或服务端的追踪、统计事件，检查后再转发给后端。这样上报密钥不会暴露在客户端，校验和限流有了统一的入口，流量也成了第一方流量。本文会搭一个小而安全的版本，并介绍 PostHog 官方文档给出的替代方案：不写代码，用 rewrites 就行。

你需要一个 Next.js 应用（App Router），以及一个能通过 HTTP 接收事件的目标服务。

![示意图：浏览器用 sendBeacon 把事件发到 POST /api/events。在 app/api/events/route.ts 里依次经过五项检查：Origin 是否等于 MY_PUBLIC_APP_URL（否则 403）、是否在限流之内（429）、body 是否小于 2,000 字节（413）、JSON 是否有效（400）、事件名和路径是否在允许列表里（422）。通过后，干净的事件由服务端带 Bearer MY_INGEST_TOKEN 转发到你的后端。只需代理 PostHog 的话，用 rewrites。](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## 先说结论

新建 `app/api/events/route.ts`，只接受 POST，限制请求体大小，对照事件名和字段的白名单校验 JSON，按客户端限流，再用服务端密钥把清洗后的事件转发给后端，最后返回不带响应体的 `204`。原始请求头、Cookie 和自由文本一律不要转发。如果目标是 PostHog，而且只需要一个代理，就不用写代码，直接在 `next.config` 里配置 `rewrites`，并设置 `skipTrailingSlashRedirect: true`。

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x，App Router 路由处理器 |
| 运行时 | Node.js（`runtime = 'nodejs'`） |
| 目标地址 | `MY_INGEST_URL`（占位符，运行时变量） |
| 目标密钥 | `MY_INGEST_TOKEN`（占位符，运行时变量） |
| 公开域名 | `app.example.com` |

## 第 1 步：定义事件能包含什么

不设限的接口，谁发什么都会照单全收。所以先定好事件的结构，其余一律拒绝。事件名用白名单，字符串限制长度，不接受任意属性。

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

注意，时间戳由服务端生成。重要的场景不要信任客户端时钟。除非你确实需要，否则也不要复制查询字符串或用户标识。

## 第 2 步：加上限流

按客户端 key 计数的固定窗口计数器，就足以挡住一般的滥用。这个版本把计数存在内存里。

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

内存里的计数器是按进程算的。多个实例各数各的，重启后还会清零。想要共享限流，就把计数器放到所有实例都能访问的数据库或缓存里。另外要定期清理旧的 key，否则 map 会越长越大。

key 怎么取很关键。不要信任客户端随便传来的 `X-Forwarded-For`。只有在你自己的代理会设置该请求头、并且会清除客户端自带的值时，才能使用它。如果没法可靠地识别客户端，就改用全局限流。

## 第 3 步：编写路由

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

这段代码做了这些事：用你配置的公开 URL（而不是请求自带的 host）校验 `Origin`，限流，限制请求体大小，校验内容，带着只存在于服务端的密钥转发，3 秒后超时。`MY_PUBLIC_APP_URL` 要填准确的 origin，比如 `https://app.example.com`。`x-real-ip` 那一行只是占位：请换成你自己的反向代理会设置并覆盖的请求头，也请参考上面的注意事项。

## 第 4 步：从浏览器发送事件

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` 就是为页面卸载时发送少量数据设计的。不可用时，回退到带 `keepalive` 的 `fetch`。

## 第 5 步：用 `onRequestError` 上报服务端错误

服务端错误可以用 Next.js 文档里的钩子。在 `instrumentation.ts` 中导出 `onRequestError`，就能把错误发给你自己的可观测性服务。文档说明，里面的异步操作必须 await，而且拿到的错误可能不是原始实例，所以要用 `digest` 来识别。

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

留意一下这里去掉了什么：请求头和查询字符串。文档会把请求头传给这个钩子，里面可能带有 Cookie 和令牌，所以不要转发。根据版本历史，`onRequestError` 是在 Next.js 15.0.0 引入的。

## 替代方案：用 rewrites 做 PostHog 代理

如果目标是 PostHog，只需要代理浏览器 SDK，PostHog 文档给出的做法是在 `next.config` 里配置 rewrites：

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

按文档说明：EU Cloud 把 `us` 换成 `eu`；static 和 array 的 rewrites 要放在兜底规则之前；路径名要选你应用独有的，因为屏蔽工具会拦截 `/analytics`、`/posthog` 这类一眼就能看出来的名字。如果你有 `middleware.ts` 或 `proxy.ts`，要确保它的 matcher 不会拦截代理路径。再把浏览器 SDK 的 `api_host` 指向这个路径。

只要代理，就用 rewrites；需要校验、限流、脱敏或分发到多个目标时，就用路由处理器。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 广告拦截器屏蔽了该路径 | 事件送不到 | 换成应用独有的路径名 |
| 多个实例 | 内存限流在各实例间不一致 | 用共享存储保存计数器 |
| 目标服务挂了 | 转发失败 | 超时后丢弃，或者进队列 |
| 请求体过大或格式错误 | 浪费内存和 CPU | 限制字节数，返回 413 或 400 |
| 跨站 POST | 其他网站也能发事件 | 校验 `Origin`，白名单从严 |
| `sendBeacon` 被拦截 | 信标没发出去 | 回退到带 `keepalive` 的 `fetch` |
| Edge 运行时 | 仅限 Node 的代码会报错 | 让这个路由保持在 `nodejs` |

## 排查

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| 路由返回 `403` | `Origin` 与 `MY_PUBLIC_APP_URL` 不一致 | 填准确的 origin，不要带结尾斜杠 |
| 看起来正常的事件返回 `422` | 事件名不在白名单里 | 把名字加到 `ALLOWED` |
| 正常用户收到 `429` | 共用了同一个 key，比如都在同一个代理后面 | 修正客户端 key 的取法 |
| `503` | 缺少 `MY_INGEST_URL` 或令牌 | 设置运行时变量并重新部署 |
| PostHog 代理路径出现 `308` 重定向 | 结尾斜杠重定向 | 设置 `skipTrailingSlashRedirect: true` |
| 代理路径返回应用自己的 404 页面 | 中间件 matcher 拦截了它 | 在 matcher 里排除该路径 |
| 错误没有任何日志 | `onRequestError` 没有 await，或文件位置不对 | 把 `instrumentation.ts` 放在项目根目录或 `src` 下 |

## 安全

公开的上报路由，不加防护就是一扇敞开的门。

- 目标令牌只放在服务端，绝不能发到浏览器。
- 事件名和字段用白名单，拒绝未知结构。
- 不接收、不转发个人信息。邮箱、姓名、IP 地址和自由文本，没有明确理由就不要处理。
- 限制请求体大小，给上游调用设置超时，并做好限流。
- 用你配置的公开 URL 校验 `Origin`，不要信任任意的 `Host` 或转发请求头。
- 不要在 `onRequestError` 中转发请求头。

## 如果让 AI 智能体来做

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体把它们打印出来。
- 删除资源、修改 DNS、强制部署这类破坏性命令，要让它先展示出来，等你批准再执行。
- 权限给到最小：用限定范围的上报令牌，并且先在测试环境的项目里试。

## 常见问题

### 什么是第一方事件上报路由？
就是你自己域名下的一个路由，接收事件后转发给统计或日志后端，这样浏览器只和你自己的域名通信。

### 该用 rewrites 还是路由处理器？
只是代理 PostHog 的话，rewrites 就够了。需要校验、脱敏和限流，就用路由处理器。

### 内存限流在生产环境能用吗？
按进程算是可以的。有多个实例或会重启的话，请用共享存储。

### 怎么在 Next.js 中捕获服务端错误？
在 `instrumentation.ts` 中导出 `onRequestError`，Next.js 15.0.0 起可用。里面的异步操作记得 await。

### 广告拦截器还是会拦截吗？
有可能，如果路径名看起来像追踪。PostHog 文档建议使用应用独有的路径名。

## 下一步

- [Next.js 的 PostHog 服务端日志](/blogs/posthog-server-logs-nextjs)
- [Vercel Observability 的替代方案](/blogs/vercel-observability-alternatives)
- [在 Coolify 中查看 Next.js 日志](/blogs/nextjs-logs-in-coolify)
- 另一个需要保护的路由：[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)

想知道文章发布后表现如何，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪排名和 AI 搜索引用。
