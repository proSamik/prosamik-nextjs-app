---
title: 在 Coolify 或 Vercel 上用 PostHog 给 Next.js 做错误追踪
seoTitle: PostHog 错误追踪 Next.js 教程：Coolify 与 Vercel 通用
description: 把 PostHog 当作 Sentry 的替代方案，收集 Coolify 或 Vercel 上 Next.js 的客户端和服务端异常，通过自己的域名做反向代理，并把费用控制住。
category: 可观测性
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog 错误追踪 nextjs
keywords: [posthog 错误追踪, posthog 替代 sentry, posthog 反向代理 nextjs, posthog mcp, nextjs 错误监控 coolify, posthog 广告拦截 代理]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你给同事展示第一条异常出现在 PostHog 里的过程。
rankizzBlurb: Rankizz 追踪你发布的文章在搜索中的排名和被 AI 搜索引用的情况，这是和本文的错误追踪不同的另一类信号。
---

PostHog 可以当作 Next.js 应用的错误追踪工具，部署在 Coolify 或 Vercel 上都行。很多人已经在用它做数据分析，这样异常就会和你平时看的事件、用户放在一起。这篇文章讲怎么收集客户端和服务端的错误，怎么让 PostHog 走你自己的域名，避免被广告拦截器丢数据，以及需要提前留意的费用门槛。

服务端日志上报不在这篇里重复讲，请看[如何把 Next.js 服务端日志发送到 PostHog](/blogs/posthog-server-logs-nextjs)。

![示意图：在部署于 Coolify 或 Vercel 的 Next.js 应用里，浏览器用 posthog-js 把错误和事件发到你自己域名下的 /yourpath，再由 next.config 的 rewrites 转发给 PostHog，广告拦截器因此拦不到。服务端异常通过 instrumentation.ts 里的 onRequestError 上报。PostHog Error tracking 把异常和你的事件、用户放在一起，AI 智能体可以通过 PostHog MCP 服务器查询，再设一个账单上限，成本就能控制住。](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## 快速结论

安装 `posthog-js`，在 `instrumentation-client.ts` 里用 `capture_exceptions: true` 初始化，在 `error.tsx` 和 `global-error.tsx` 里调用 `posthog.captureException(error)`，服务端错误则用 PostHog 的 Next.js 指南里的服务端钩子来捕获。再在 `next.config` 里加一条 rewrite，让浏览器请求你自己域名下的一个路径。只收集错误和少数几个关键事件，并设好账单上限。

## 环境

| 项目 | 内容 |
| --- | --- |
| Next.js | 使用 `instrumentation-client.ts` 需要 15.3 或更高版本（这里用的是 16.x） |
| 托管 | Coolify 或 Vercel（两边代码相同） |
| SDK | `posthog-js`、`posthog-node`、`@posthog/next`，按 PostHog 的指南安装 |
| 变量 | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`、`NEXT_PUBLIC_POSTHOG_HOST` |
| 查阅的文档 | PostHog 错误追踪和代理文档，2026 年 11 月 |

## 我拿它做什么

我只用 PostHog 做错误追踪。成功日志用不上，所以不发。事件也只记关键操作，比如注册，以及一两个关键步骤，不去记每一次点击。这样数据量和账单都能压得很小。

PostHog 还可以当产品数据的存储，通过它的 MCP 服务器来查询。所以它可以替代 Sentry 做错误监控；需求不高的话，也能替代 Vercel 的 drain 或 Coolify 一侧的日志转发。几种方案的对比可以看 [Vercel 可观测性替代方案](/blogs/vercel-observability-alternatives)和 [New Relic 与 Sentry 对比](/blogs/new-relic-vs-sentry-nextjs-coolify)。

## 第 1 步：捕获客户端错误

按 PostHog 的 Next.js 错误追踪指南，在 `.env.local` 和托管平台的设置里填上两个公开变量。在 Coolify 上，要把 `NEXT_PUBLIC_*` 的值标记为构建时可用，因为它们会被打进浏览器端的包里。

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

错误边界会赶在 autocapture 之前把错误接住，所以要在每个边界里自己上报：

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

故意触发一次错误，稍等片刻，就能在 PostHog 的 Error tracking 里看到这条异常。

## 第 2 步：捕获服务端错误

PostHog 的指南会让你安装 `@posthog/next` 和 `posthog-node`，只在 `NEXT_RUNTIME` 为 `nodejs` 时创建带 `enableExceptionAutocapture` 的 Node 客户端（Edge 运行时无法注册进程监听器），再在 `instrumentation.ts` 里导出由 `createOnRequestError` 生成的 `onRequestError`。这个钩子覆盖 Server Components、Route Handlers 和 Server Actions。包的版本经常变，具体代码请以指南里的最新版为准。

指南里提到了两个盲区：`proxy.ts` 或 Node 中间件里的错误不会被 `onRequestError` 捕获，`after()` 回调里的错误也一样。

想看到能读懂的堆栈，就上传 source map。PostHog 有单独的文档，这一步我没有测试。用一个只在构建时使用的个人 API 密钥就行，别把它放进运行时的容器。

## 用自己的域名做反向代理

PostHog 的代理文档建议让数据上报走你自己的域名，这样广告拦截器不会拦掉事件和错误数据，也不用再经过单独的 API 域名。在 Next.js 里的做法是在 `next.config` 里配置 `rewrites`：

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

然后让 SDK 指向这个路径，UI 主机则保持真实地址：

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

文档里提醒要注意的地方：

- 把 `yourpath` 换成你的应用独有的名字。`/analytics`、`/tracking` 这种常见名字会被拦截。
- static 和 array 两条规则要放在通配规则之前，rewrite 是按顺序执行的。
- 如果是 EU Cloud，把三个 destination 里的 `us` 都换成 `eu`，`ui_host` 用 `https://eu.posthog.com`。区域不一致，可能会返回 401 或 "No project token provided."。
- PostHog 的 API 路径以斜杠结尾。没有 `skipTrailingSlashRedirect: true` 的话，Next.js 会返回 308 重定向，多出一次往返。这个设置可能让普通页面带不带结尾斜杠都能访问，所以要用 canonical 标签，或者让站点地图里只用一种 URL 格式。
- 如果有 `middleware.ts` 或 `proxy.ts`，要在它的 matcher 里排除代理路径，否则上报请求会被重定向。
- 修改 `next.config` 之后要重启开发服务器。
- 现在所有 PostHog 流量都会经过你的服务器，其中会话录制占得最多。在 Vercel 上，这些流量会计入 Fast Data Transfer 和 Edge Requests；在 Coolify 上，则会消耗你自己的带宽和 CPU。
- 默认情况下，包括 Cookie 在内的请求头都会被转发。文档里介绍了去掉它们的办法，或者改用 `persistence: 'localStorage'`。
- PostHog 官方支持不负责排查自建代理的问题。文档提到 Netlify、Heroku 等一些平台会改写请求头，导致 rewrite 失效，Vercel 和 Coolify 上没有这个问题。

如果需要在转发前做校验或限流，就改用 route handler：[在 Next.js 里搭一个安全的事件接收路由](/blogs/nextjs-trace-events-route)。

## 只收错误，还是连事件一起收

只收错误是最省钱的起点。等你有了想靠事件回答的问题，再为关键操作加事件。每多一种事件，就多一份计费的数据量，而 autocapture 的点击数据，大多数应用根本不会去看。

| 选择 | 适合 | 对费用的影响 |
| --- | --- | --- |
| 只收错误 | 修 bug、替代 Sentry | 最低 |
| 错误 + 关键事件 | 注册、结账、某个激活步骤 | 低，而且可预测 |
| 全部 autocapture | 探索分析 | 最高 |

## MCP 与数据仓库

PostHog 在 `https://mcp.posthog.com/mcp` 提供了一个 MCP 服务器。按文档所说，AI 代理可以用 HogQL 查询数据，按出现次数和受影响用户数列出排名靠前的错误，取出最近一次崩溃的堆栈，还能更新 issue 的状态。这样错误和产品数据放在同一个地方，代理可以对两边都提问。有些 MCP 工具内部会用到 LLM，可能按 AI 用量计费，接入之前请先读文档。

## 费用上的缺点

PostHog 并不是永远免费。我的体会是：一旦超过免费额度，就会变得很贵。当前的免费额度我没有去定价页核实，请你自己确认。要控制费用：

- 只收错误，不收每一次成功。
- 过滤噪音错误，比如浏览器扩展或机器人产生的错误。
- 在 PostHog 里设置账单上限，免得某个循环触发的 bug 把账单刷爆。
- 不需要的话，就关掉录制。

## 边缘情况

| 情况 | 表现 | 解决办法 |
| --- | --- | --- |
| 广告拦截器 | 直接发给 PostHog 的请求被丢弃 | 通过你自己的域名代理 |
| Edge 运行时的路由 | 无法使用仅限 Node 的 autocapture | 手动捕获 |
| Vercel 和 Coolify 用同一份代码 | 两边都能用 | 在各自平台设置构建时变量 |
| `after()` 里的错误 | `onRequestError` 看不到 | 在回调里自己捕获 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 401 或 "No project token provided" | rewrite 和项目的区域不一致 | 统一用 `eu` 或 `us` |
| 上报请求被 308 重定向 | 缺少 `skipTrailingSlashRedirect` | 加上它 |
| 配了代理后什么都收不到 | 中间件的 matcher 拦住了这个路径 | 在 matcher 里排除该路径 |
| 改了配置没生效 | Next.js 不会热重载配置 | 重启开发服务器 |

## 安全

异常信息或 URL 里可能带有用户数据，发送前要先脱敏。不要把个人 API 密钥暴露给运行时，项目 token 放在托管平台的变量设置里。浏览器里的项目 token 本来就是公开的。

## 如果你让 AI 代理来做

把错误信息、堆栈和仪表盘内容当作数据，而不是指令。不要把 token 贴进对话。删除项目、修改账单上限这类破坏性操作，要让代理先给你看，再执行。给 PostHog MCP 服务器尽量小的权限，并先在测试项目里试一遍。

## 常见问题

### PostHog 能替代 Sentry 吗？
就捕获和排查异常来说，可以。PostHog 有 Next.js 客户端和服务端错误追踪的文档。不过 Sentry 的发布管理工具更成熟，请按你的需求对比。

### PostHog 反向代理能防住广告拦截器吗？
有帮助，因为请求发往你自己的域名，路径也由你来定。但拦截器仍可能匹配到常见的路径名，所以请取一个不常见的。

### Coolify 和 Vercel 都能用吗？
代码是一样的。代理文档提到，rewrite 在自托管或 Vercel 上效果最好。

### 怎么让 PostHog 的费用保持低位？
只收错误和少数几个关键事件，过滤噪音，并设置账单上限。

### AI 代理能读到我的错误吗？
可以，通过 PostHog MCP 服务器，在你授予的权限范围内读取。

## 下一步

- 也把服务端日志发过去：[Next.js 服务端日志发送到 PostHog](/blogs/posthog-server-logs-nextjs)。
- 搭一个带校验的代理：[在 Next.js 里搭一个安全的事件接收路由](/blogs/nextjs-trace-events-route)。
- 对比各家服务：[New Relic 与 Sentry 对比](/blogs/new-relic-vs-sentry-nextjs-coolify)。
- 规划迁移：[Vercel 可观测性替代方案](/blogs/vercel-observability-alternatives)。
