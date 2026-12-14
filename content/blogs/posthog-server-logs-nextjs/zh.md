---
title: 如何把 Next.js 服务端日志发送到 PostHog（posthog-node 和 OpenTelemetry）
seoTitle: 如何把 Next.js 服务端日志发送到 PostHog
description: 用 posthog-node 原生 logger 或 OpenTelemetry，把 Next.js 服务端日志发送到 PostHog。包括在 instrumentation.ts 中启动，以及避免把敏感信息写进日志。
category: 可观测性
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: posthog 日志 nextjs
keywords: [posthog 日志 nextjs, posthog-node logger, posthog opentelemetry 日志, nextjs instrumentation.ts, 服务端日志发送到 posthog, otlp 日志 nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你给同事演示第一条服务端日志是怎么出现在 PostHog 里的。
rankizzBlurb: Rankizz 追踪你已发布的教程文章在搜索和 AI 搜索中的排名与引用情况，和本文收集的服务端日志是两类不同的信号。
---

PostHog 可以把 Next.js 的服务端日志和你的分析数据、错误信息放在一起。官方文档把 Logs 描述为原生支持 OpenTelemetry 的日志存储，并为 Node.js 提供了两条路：`posthog-node` 里的原生 logger，或者 OpenTelemetry。这篇文章会讲这两种方式、怎么在 `instrumentation.ts` 里启动它们，以及哪些内容不该写进日志。

我自己的网站用 PostHog 做分析，但还没在自己的应用里跑过 PostHog Logs，所以下面关于它的内容都来自 PostHog 的文档。用之前请对照最新文档核实细节。

![示意图：运行在 Node.js runtime 的 Next.js 路由有两条路通往 PostHog Logs。A 是原生 logger，用 posthog-node 5.65 及以上调用 posthog.logger.info()，配置最少。B 用你自己的 OpenTelemetry SDK，由 instrumentation.ts 在 NEXT_RUNTIME 为 nodejs 时启动，logger.emit() 经 OTLP 日志导出器发到 /i/v1/logs。两者都用 us 或 eu 主机和项目 token。永远不要记录 token、cookie、请求头或个人数据。](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## 简短回答

安装 `posthog-node` 5.65.0 或更高版本，创建客户端时加上 `logs: { serviceName: 'my-app' }`，然后调用 `posthog.logger.info('message', { attributes })`。如果你更想用 OpenTelemetry，就安装 OTLP 日志导出器，把日志发到 `https://us.i.posthog.com/i/v1/logs`（EU 用对应的域名），并带上 `Authorization: Bearer <project token>`。两种方式都在 `instrumentation.ts` 里，放在 Node.js 运行时判断之内启动。用的是项目 token，不是个人 API 密钥。

```bash
npm install posthog-node
```

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x，App Router |
| 运行时 | Node.js（不是 edge） |
| `posthog-node` | 原生 logger 需要 5.65.0 或更高版本 |
| 项目 token | `MY_POSTHOG_TOKEN`（占位符，运行时变量） |
| 主机 | `https://us.i.posthog.com` 或 `https://eu.i.posthog.com` |

## 原生还是 OpenTelemetry

PostHog 所说的“原生”，是指由 SDK 直接记录信号，不依赖任何 OpenTelemetry 包。对于 Node.js，文档列出的原生支持版本是：日志需要 `posthog-node` 5.65.0 或更高，链路追踪需要 5.52.0 或更高（实验性），指标需要 5.43.0 或更高。原生日志记录会带上当前 span 的 trace ID 和 span ID。

| 方式 | 适合的情况 |
| --- | --- |
| 原生 `posthog.logger` | 已经在用 `posthog-node`，想要最省事的配置 |
| OpenTelemetry | 已经在跑 OTel SDK，或者想让日志和链路追踪走同一条管道 |

## 方案 A：原生 logger

按文档所述，用 `logs` 选项启用。

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

用文档里的方法输出日志：

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

文档里还给出了另一种调用：`posthog.captureLog({ body, level, attributes })`。

有两点要注意。PostHog 的 Next.js 指南在初始化服务端客户端时，为事件设置了 `flushAt: 1` 和 `flushInterval: 0`，因为 Next.js 的服务端函数可能很短命，并且会调用 `await posthog.shutdown()` 把队列里的事件刷出去。而我读到的 Node.js 日志页面没有说明日志的 flush 和 shutdown 行为，所以日志是否需要同样的设置，我无法确定。建议用一个短命的路由测试，确认日志真的到了。另外，模块级单例在每个服务端进程里是共享的，更适合 Coolify 里长期运行的容器，而不是短命的函数。

## 方案 B：OpenTelemetry

安装文档里列出的包：

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

在一个仅限 Node 的文件里配置 SDK：

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

PostHog 自己的示例是给 `BatchLogRecordProcessor` 传一个带 `exporter` 键的选项对象。OpenTelemetry 各个版本的构造函数签名变过几次，所以如果 TypeScript 报错，请以你安装版本的类型定义和 PostHog 的页面为准。

用 OpenTelemetry 的日志 API 输出日志：

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog 说，认证可以用 `Authorization: Bearer <project token>` 请求头，也可以在 URL 后面加 `?token=<project token>`。建议用请求头，因为 URL 会留在代理的日志里。EU Cloud 只要把域名换成 `eu.i.posthog.com`，从文档看路径保持不变。

## 步骤：在 instrumentation.ts 里启动

Next.js 会在服务器实例启动时调用一次 `register`，所有运行时都会执行它。文档说，运行时专用的代码要根据 `NEXT_RUNTIME` 做条件导入。OpenTelemetry SDK 只能在 Node 里用。

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

这个文件放在项目根目录；如果你用了 `src`，就放在 `src` 里，不要放进 `app` 或 `pages`。原生 logger 不需要启动什么，客户端会在第一次使用时懒创建。

## 步骤：验证

1. 部署，并在你的主机上把 `MY_POSTHOG_TOKEN` 设为运行时变量（在 Coolify 里，是应用的运行时环境变量）。
2. 访问一个会输出日志的路由。
3. 在 PostHog 项目里打开 Logs，用你的服务名称搜索。

如果什么都没收到，检查 token 类型、主机所在区域，以及容器日志里有没有导出器的报错。主机自带的日志也建议留着当后备，参见 [Coolify 里的 Next.js 日志](/blogs/nextjs-logs-in-coolify)。

## 该记什么，不该记什么

记那些能解释行为的事件：发生了什么、哪个路由、花了多久、原因是什么。不要记请求体、Cookie、授权请求头、token、连接字符串和个人数据。你记的所有内容都会被复制到第三方存储里，而且日志一旦写入就很难删掉。

## 边缘情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| Edge 运行时的路由 | 仅限 Node 的 SDK 不会加载 | 把日志放在 Node 路由里，或者用 `@vercel/otel` |
| 短命进程 | 批处理中的日志可能来不及发送 | 自己测试；我读到的页面没有说明日志的 flush 行为 |
| 两个 PostHog 项目 | token 用错会把日志发到别的项目 | 每个环境用一个 token |
| EU 项目 | US 主机会拒绝或路由错误 | 使用 `eu.i.posthog.com` |
| 客户端日志 | 服务端 logger 覆盖不到浏览器 | 使用浏览器 SDK |
| 日志重复 | 原生 logger 和 OTel 同时开启 | 只选一条路 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| PostHog 里没有日志 | 主机区域或 token 不对 | 让主机和项目区域一致，使用项目 token |
| 导出器返回 401 或 403 | 用了个人 API 密钥，而不是项目 token | 用项目 token，不要用个人密钥 |
| `posthog.logger` 是 undefined | `posthog-node` 版本太旧，或者缺少 `logs` 选项 | 升级到 5.65.0 或更高，并设置 `logs` |
| edge 里 OpenTelemetry 包报 `Module not found` | 在 edge 运行时导入了仅限 Node 的模块 | 用 `NEXT_RUNTIME === 'nodejs'` 判断 |
| 导入 `instrumentation.node` 时构建失败 | 文件不存在，或扩展名不对 | 在 `instrumentation.ts` 旁边创建它 |
| `BatchLogRecordProcessor` 的 TypeScript 报错 | 构造函数签名因版本而异 | 以你安装的包的类型定义为准 |

## 安全

- 数据上报用项目 token。千万不要在应用里使用个人 API 密钥。
- token 放在主机的运行时变量里，不要放进仓库或镜像。
- 不要把密钥、请求头或个人数据写进日志，在调用处就做脱敏。
- 优先用 `Authorization` 请求头，而不是 `?token=` 这种 URL 参数。
- 日志可能暴露内部细节，所以要检查你的 PostHog 项目里谁能读日志。

## 如果你让 AI 智能体来做

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体把密钥打印出来，用 `<YOUR_TOKEN>` 这样的占位符。
- 破坏性的命令（删除资源、修改 DNS、强制部署）要让它先展示出来，等你批准。
- 给它最小权限：用限定范围的 token，并且先在 staging 的 PostHog 项目里试。

## 常见问题

### PostHog 能存储服务端日志吗？
能。PostHog 把 Logs 描述为原生支持 OpenTelemetry 的日志存储，Node.js 既可以用原生 logger，也可以用 OpenTelemetry 发送。

### 哪个版本的 posthog-node 有 logger？
根据 PostHog 的 Node.js 文档，是 5.65.0 或更高版本。

### OTLP 日志端点是什么？
US Cloud 是 `https://us.i.posthog.com/i/v1/logs`。EU 用 `eu` 的主机。

### 用项目 token 还是个人 API 密钥？
项目 token。PostHog 明确说不要使用个人 API 密钥（`phx_`）。

### 还需要容器日志吗？
建议留着当后备。参见 [Coolify 里的 Next.js 日志](/blogs/nextjs-logs-in-coolify)。

## 下一步

- [Vercel Observability 的替代方案](/blogs/vercel-observability-alternatives)
- [Next.js 里一个安全的事件路由](/blogs/nextjs-trace-events-route)
- [Coolify 里的 Next.js 日志](/blogs/nextjs-logs-in-coolify)
- [Next.js 的 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
