---
title: Vercel Observability 的替代方案：Next.js 的日志、链路追踪和错误监控怎么选
seoTitle: Vercel Observability 替代方案对比：怎么选
description: 从 Next.js 的日志、链路追踪和错误监控出发，对比 Vercel Observability、Vercel Drains、Coolify 日志转发、OpenTelemetry 和 PostHog，并附决策表。
category: 可观测性
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: vercel observability 替代
keywords: [vercel observability 替代, nextjs 监控, opentelemetry nextjs, coolify 日志转发, posthog 日志, nextjs 自托管监控]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，想给同事演示如何在你选的工具里看日志或链路追踪时，用它很方便。
rankizzBlurb: Rankizz 会追踪你发布的对比文章和教程在搜索中的排名，以及是否被 AI 搜索引用。
---

一个 Next.js 应用要做好四件事：看日志、用链路追踪排查慢请求、捕获错误、了解用户行为。在 Vercel 上，Vercel Observability 覆盖了前三件。如果你要离开 Vercel，或者想把数据放在自己能控制的工具里，就得为每件事各选一个替代品。这篇文章对比了实际可选的方案，并按应用的运行环境告诉你该怎么选。

对比内容只基于官方文档。我没有对这些工具做过基准测试，也不引用第三方的价格，因为我没有核实过。价格请以 2026 年 11 月为准，到各家定价页确认。

![示意图：先看 Next.js 应用跑在哪里。在 Vercel 上，仪表盘够用就选 Vercel Observability，需要在其他工具里保留日志或告警就选 Vercel Drains。在 Coolify 上，小应用只用 Runtime Logs 就行，需要搜索、保留和告警就加一个 Coolify log drain。两边都适用的是：OpenTelemetry 负责链路追踪，PostHog 负责分析、错误和日志。](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## 快速结论

如果继续用 Vercel，先用内置的 Observability，只有在需要把数据送到别的工具时才加 Vercel Drains。如果你在 Coolify 上自托管：日常看日志用 Runtime Logs，需要留存就加一个 Coolify 日志转发，链路追踪通过 `instrumentation.ts` 接入 OpenTelemetry，产品分析用 PostHog，需要的话也可以把服务端日志交给它。每件事只选一个去处，别把所有数据都发到所有地方。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 框架 | Next.js 16.x，App Router |
| 对比的托管方式 | Vercel、Coolify（自托管） |
| 涉及的信号 | 日志、链路追踪、错误、产品分析 |
| 我自己的环境 | 从 Vercel 迁到 Coolify 的一个小型 Next.js 站点，分析用 PostHog |

我自己的经验仅限于这套环境：把两个 Next.js 应用从 Vercel 迁到 Coolify 后，我用 Coolify 日志和自己搭的分析替换了 Vercel 的日志。下面其余内容都来自文档。

## 决策表

| 需求 | Vercel（继续用） | Coolify（自托管） | 两边都能用的工具 |
| --- | --- | --- | --- |
| 看最近的日志 | Observability 和运行时日志 | 应用里的 **Runtime Logs** | 服务器上的 `docker logs` |
| 日志保留数周 | Log Drains 转发到端点或集成 | 日志转发到 Axiom、New Relic、CloudWatch 或 Fluent Bit | 任何支持 OTLP 的存储 |
| 链路追踪 | Vercel 追踪和 Trace Drains | 没有内置 | OpenTelemetry 加 collector |
| 错误告警 | Observability 告警 | 没有内置 | PostHog 之类的错误追踪，或用 `onRequestError` 发到自己的端点 |
| 产品分析 | Vercel Web Analytics | 没有内置 | PostHog |
| 服务端日志和分析放一起 | 通过你自己写的端点转发到 PostHog | 从应用里发送 | PostHog 日志（原生或 OpenTelemetry） |

## 方案 1：Vercel Observability（和 Observability Plus）

Vercel 文档说，Observability 在所有套餐上都可以使用，没有额外费用但有一些限制；Observability Plus 面向 Pro 和 Enterprise，提供更多功能、更高的额度和更长的留存时间。它能在团队和项目两个层级展示 Vercel Functions、External APIs、CDN 请求、Middleware、Image Optimization、ISR 等。文档里的 CLI 示例包括 `vercel logs requests --environment production --query 'httpStatus:500' --json`。

如果你在 Vercel 上，而且仪表盘能回答你的问题，就选它。托管在别处的应用用不了它。

## 方案 2：Vercel Drains

Drains 可以把日志、链路追踪、Speed Insights、Web Analytics 和审计日志转发到自定义 HTTP 端点或 Marketplace 集成。它面向 Pro 和 Enterprise，按用量计费。设置方法见 [Next.js 的 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)。如果你继续用 Vercel，但想在自己掌控的工具里做留存、告警或分析，就选它。

## 方案 3：Coolify 日志和日志转发

Coolify 为每个应用提供 **Runtime Logs** 和 **Deployment Logs**，还有服务器级的日志转发，可以发到 Axiom、New Relic、Amazon CloudWatch Logs，或者自定义的 Fluent Bit 配置。每台服务器同一时间只能启用一个由 Coolify 管理的日志转发，部署日志和构建日志不会被转发。留存和告警由外部服务负责。详情见 [Coolify 中的 Next.js 日志](/blogs/nextjs-logs-in-coolify)。

如果你在 Coolify 上自托管，而且主要想看“应用输出了什么”，就选它。

## 方案 4：Next.js 里的 OpenTelemetry

Next.js 文档把 OpenTelemetry 作为推荐的应用埋点方式，Next.js 自身也已经埋好点。你可以新建 `instrumentation.ts`，用 `@vercel/otel` 的 `registerOTel`，或者为 Node.js 运行时手动配置 `NodeSDK`。文档说 `@vercel/otel` 在 Vercel 上和自托管时都能用，而自托管意味着要自己运行 OpenTelemetry Collector。设置 `NEXT_OTEL_VERBOSE=1` 可以看到更多 span。

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

如果你需要请求链路追踪，并且愿意自己运行或付费使用 collector 和后端，就选它。它的配置比其他几个都要多。

## 方案 5：PostHog

PostHog 覆盖产品分析和错误追踪，它的 Logs 产品被描述为原生支持 OpenTelemetry 的日志存储。对于 Node.js，文档介绍了 `posthog-node` 5.65.0 及以上版本自带的日志器，或者使用 OpenTelemetry。见 [Next.js 的 PostHog 服务端日志](/blogs/posthog-server-logs-nextjs)。如果你已经在用 PostHog 做分析，又想把服务端日志、错误和用户行为放在一处，就选它。

我的网站用 PostHog 做分析。但我没有在自己的应用里验证过它的日志功能，所以这里关于日志的部分来自它的文档。

## 什么情况选什么

| 选择 | 适用情况 |
| --- | --- |
| Vercel Observability | 你在 Vercel 上，仪表盘能回答你的问题 |
| Vercel Drains | 你在 Vercel 上，需要在别的工具里做留存或告警 |
| 只用 Coolify Runtime Logs | 你自托管，小应用只需要看最近的日志 |
| Coolify 日志转发 | 你自托管，需要搜索、留存和告警 |
| OpenTelemetry | 你需要跨路由、fetch 和数据库调用的链路追踪 |
| PostHog | 你想把分析、错误和日志放在同一个项目里 |

对一个自托管的小应用，合理的最低配置是：Runtime Logs、一个日志转发、用 PostHog 做分析和错误追踪，等真的遇到慢请求再考虑链路追踪。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| Edge runtime 的路由 | 仅限 Node 的 OpenTelemetry 配置在那里不会运行 | 用支持 edge 的 `@vercel/otel` |
| 两个工具收到同样的日志 | 成本和告警都会重复 | 每种信号只选一个去处 |
| 从 Vercel 迁走 | Drains 和 Observability 会停止工作 | 切换之前，先为每件事找好替代品 |
| 日志里有个人数据 | 会被复制到每个去处 | 在源头脱敏 |
| 客户端错误 | 服务端日志覆盖不到 | 使用客户端错误追踪 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 看不到任何 span | `register` 已运行，但连不上 exporter 或 collector | 检查 exporter 的 URL 和 collector |
| 在 `register` 里创建的 span 是独立的链路 | 文档提到，`register` 里的 span 不会并入请求链路 | 在处理请求的代码里创建 span |
| 日志转发没有任何内容 | 服务器级转发没开启，或应用没重启 | 开启服务器级转发，然后重启应用 |
| 分析里事件重复 | 客户端和服务端都上报了同一个事件 | 每个事件只在一处上报 |

## 安全

可观测性数据就是生产数据的副本。

- 不要在日志里记录密钥、令牌、Cookie 或请求体。
- 日志和链路追踪的目的地使用只写入的令牌。
- 把 exporter 的凭据放在托管平台的运行时环境变量里。
- 对任何接收转发数据的端点都要验证签名。
- 按目的地分别决定保留时长，不需要的数据就删掉。

## 如果让 AI 智能体来做

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体把它们打印出来。
- 凡是破坏性的命令（删除转发、卷、修改 DNS、强制部署），都要让它先展示出来，等你批准。
- 给它最小的权限：限定范围的令牌，尽量用只读角色，并且先在预发布项目里试。

## 常见问题

### Vercel Observability 免费吗？
文档说，Observability 在所有套餐上都可使用，没有额外费用，但有一些限制；Observability Plus 面向 Pro 和 Enterprise。以 2026 年 11 月为准，请到 Observability Plus 的定价页确认。

### 在 Coolify 上用什么替代 Vercel Observability？
日志可以用 Coolify 的 Runtime Logs 和日志转发。链路追踪需要 OpenTelemetry 加一个后端，错误和分析则要另外的工具。

### Next.js 在 Vercel 之外支持 OpenTelemetry 吗？
支持。Next.js 文档说，`@vercel/otel` 在 Vercel 上和自托管时都能用，自托管时需要自己的 OpenTelemetry Collector。

### PostHog 能替代 Vercel 的日志吗？
通过它原生的 Node 日志器或 OpenTelemetry 发送的日志，它都能存储。但它替代不了 Vercel 的构建和部署视图。

### 这些我都需要吗？
不需要。大多数小应用有最近的日志、一个留存的去处和分析就够了。

## 下一步

- [Next.js 的 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- [Coolify 中的 Next.js 日志](/blogs/nextjs-logs-in-coolify)
- [Next.js 的 PostHog 服务端日志](/blogs/posthog-server-logs-nextjs)
- [Next.js 中的第一方事件路由](/blogs/nextjs-trace-events-route)

如果你也在发布这类对比文章，可以用 [Rankizz](rankizz:inline-guide-tracking)。它是一个 SEO 和 AI 搜索工作台，会追踪已发布的指南在搜索中的排名，以及 AI 搜索是否引用了它。
