---
title: Vercel Log Drains 怎么配置：用 Next.js 搭一个带签名校验的日志接收端
seoTitle: Vercel Log Drains 配置教程：Next.js 签名校验接收端
description: 配置 Vercel Log Drain,写一个校验 x-vercel-signature 的 Next.js 路由处理器,解析 NDJSON 日志,再用采样规则控制成本。附排错表和安全清单。
category: 可观测性
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel 日志外发, vercel log drain 接收端, vercel drains 采样]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip 可以录屏并剪辑演示,想给同事演示 Add Drain 的操作流程,录一段干净的视频就行。
rankizzBlurb: Rankizz 能追踪你发布的文章在搜索和 AI 搜索中的排名与引用情况,维护技术教程类页面时很有用。
---

Vercel Log Drain 会把部署产生的日志发到你自己的 HTTP 端点,这样你就能在 Vercel 之外存储、检索日志并设置告警。这篇文章讲配置步骤、一个接收日志并校验签名的 Next.js 路由处理器,以及 Vercel 文档里提到的成本控制办法。我是把它当作“离开 Vercel”系列的配套文章来写的:迁到自托管之后,Drains 就用不了了,所以才有那几篇替代方案。

你需要一个 Pro 或 Enterprise 计划的 Vercel 团队、一个项目,以及一个能接收日志的公网 HTTPS 端点。

![示意图：Vercel 部署把日志发到在 Team Settings > Drains 里创建的 drain，drain 配有采样规则、过滤器和 NDJSON 格式。drain 把带 x-vercel-signature 头的批次 POST 到 Next.js 路由 /api/vercel-logs，路由读取原始 body，用 MY_DRAIN_SECRET 校验 HMAC SHA-1。签名正确返回 200，记录经过过滤后保存；签名不符返回 403。](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## 先说结论

在 Vercel 控制台进入 **Team Settings > Drains**,点击 **Add Drain**,选择 **Logs**,勾选项目,再选 **Custom Endpoint** 并填入你的 HTTPS 地址。格式选 NDJSON,签名密钥自己保管好,端点要校验 `x-vercel-signature` 请求头并返回 `200 OK`。Vercel 会把负载批量发送,单批最大 1 MB。如果担心日志量或费用,再加一条采样规则。

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x,App Router 路由处理器 |
| 运行时 | Node.js(`runtime = 'nodejs'`) |
| Vercel 套餐 | 非审计日志的 Drain 需要 Pro 或 Enterprise(见 Vercel 文档) |
| 接收端 | `https://app.example.com/api/vercel-logs`(占位地址) |
| 密钥 | `MY_DRAIN_SECRET`(占位名称,运行时变量) |

## Drains 是什么

Drains 把部署产生的可观测性数据转发给外部服务。Vercel 文档列出的数据类型有:日志、追踪(OpenTelemetry 格式)、Speed Insights、Web Analytics、Connect 事件和审计日志。日志 Drain 包含运行时、构建和静态资源的日志。自定义端点可以接收任何类型。Vercel Marketplace 里的原生集成支持日志和追踪,文档中提到了 Dash0、Braintrust 等服务。

可用性和费用,以文档 2026 年 11 月的内容为准:Drains 面向 Pro 和 Enterprise。审计日志 Drain 仅限 Enterprise。Hobby 或 Pro 试用版需要先升级到 Pro。文档给出了 Pro 的 Drains Volume 单价,并说明计费的 GB 数按每条记录未压缩的 JSON 大小计算,所以目的地实际收到的字节数可能比账单上的少。用数字做决定之前,先去看一眼定价页。

## 第 1 步:先把接收端写好

先写端点,再创建 Drain,因为创建 Drain 时 Vercel 会测试自定义端点。你的端点必须返回 `200 OK`。

文档里的签名校验,是对原始请求体做 HMAC。`x-vercel-signature` 请求头是用 Drain 的签名密钥对请求体算出的哈希,文档示例用的是 SHA-1 加十六进制摘要。比较时要按文档建议使用常量时间比较。

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

把 `MY_DRAIN_SECRET` 设成运行这个端点的主机上的运行时变量,不要放进代码仓库。如果没设置,路由会对所有请求返回 403,也就是默认拒绝。

有两个细节要注意。一是用 `request.text()` 读取请求体,并且先校验再解析,因为签名覆盖的是原始字节。二是 JSON 格式发来的是一个数组,而 NDJSON 是每行一个对象,所以上面的解析方式只适用于 NDJSON。如果你选 JSON,请改用 `JSON.parse(rawBody)`。

## 第 2 步:添加 Drain

1. 在 Vercel 控制台进入 **Team Settings > Drains**,点击 **Add Drain**。
2. 数据类型选择 **Logs**。
3. 给 Drain 起个名字,选择全部项目或指定项目。
4. 对于日志,在 **Additional configuration for logs** 里设置日志来源、环境和采样。
5. 选择 **Custom Endpoint**,填入端点地址,选择格式,也可以按需设置自定义签名密钥和自定义请求头。
6. 点击 **Create Drain**。

创建时 Vercel 会测试自定义端点,之后你也可以点 **Test** 再测一次。如果端点本身就部署在 Vercel 上,投递请求也会产生日志。文档说明,Vercel 不会把这些日志发给端点主机名相同的 Drain,因此不会陷入死循环。

可选的日志来源有 `static`、`lambda`、`edge`、`build`、`external`、`firewall` 和 `redirect`。环境有 `production` 和 `preview`。

## 第 3 步:了解会收到什么

文档中的日志结构包含 `id`、`deploymentId`、`source`、`host`、`timestamp`、`projectId`、`level`(`info`、`warning`、`error`、`fatal`)以及可选的 `message` 等字段,`message` 超过 256 KB 时可能被截断。可选字段还有 `requestId`、`statusCode`、`environment`、`traceId`、`spanId`,以及带有请求详情的 `proxy` 对象。配置了 Vercel Tracing 之后,被追踪请求的日志会自动带上 `traceId` 和 `spanId`。

加一个简单的过滤,能让下游更清爽:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## 第 4 步:控制日志量和成本

Vercel 文档里有两种控制手段。

采样规则,适用于 Log 和 Trace Drain:选择环境、百分比和可选的路径前缀。规则从上到下依次匹配。命中规则的请求按该规则的比例发送,其余请求会被丢弃。没有任何规则时,Drain 转发 100%。

过滤器:Vercel 支持在 `log/source`、`log/statusCode`、`log/path` 等字段上使用 OData 过滤表达式,例如 `log/statusCode ge 400`。

比较稳妥的起步方案是:只开生产环境,来源选 `lambda` 和 `edge`,再用状态码过滤,保证错误日志全量保留。上线高峰期调高采样率,流量稳定后再调低,这也是文档里给出的示例做法。

## 边界情况

| 情况 | 结果 | 怎么办 |
| --- | --- | --- |
| 端点返回非 200 | 该次投递记为失败 | 校验通过后一律返回 `200` |
| 一小时内超过 80% 的投递失败,或失败超过 50 次 | Vercel 发邮件通知,并把 Drain 标记为出错 | 修好端点,再去 Drains 页面检查 |
| 突发大量日志 | 负载按最大 1 MB 分批发送 | 逐行解析,不要在内存里攒巨大的数组 |
| 端点部署在 Vercel 上 | 投递请求会产生日志 | Vercel 会排除主机名相同的 Drain |
| 日志中的 IP 地址 | 可能包含公网 IP,可能算个人信息 | 在 **Settings > Security & Privacy > IP Address Visibility** 中关闭显示 |
| 构建日志 | `source` 为 `build`,没有 `proxy` 对象 | 不要假定 `proxy` 一定存在 |
| 端点维护 | 维护期间投递会失败 | 在 Drain 的菜单里选 **Pause**,之后再 **Resume** |

## 排错

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `{"code":"invalid_signature"}`,状态码 403 | 密钥不一致,或哈希前请求体被改动过 | 基于原始请求体校验,从 Drains 列表的 **Edit** 里复制密钥 |
| 创建 Drain 时测试失败 | 端点不是公网可访问、地址写错,或没有返回 200 | 用 `curl` 检查地址,返回 `200` |
| 什么都没收到 | 选错了项目、来源或环境 | 编辑 Drain 配置,运行 **Test** |
| `JSON.parse` 报 `SyntaxError: Unexpected token` | 格式是 NDJSON,代码却按数组解析(或者反过来) | 让解析方式与所选格式一致 |
| 接收端很慢,投递失败 | 处理函数里做了重活 | 先快速响应,再异步处理 |
| 费用比预期高 | 采样 100%,还包含了预览环境的日志 | 添加采样规则,限制环境 |

## 安全

这个端点是公网地址,谁找到都能往里 POST。签名就是 Vercel 发来数据的证明。

- 基于原始请求体、用常量时间比较校验 `x-vercel-signature`,密钥缺失时默认拒绝。
- 签名密钥放在运行时变量里,泄露了就轮换,永远不要打到日志里。
- 可以额外加一个自定义请求头(比如 bearer 值)作为第二道校验。
- 把日志内容当作不可信输入。不要渲染成 HTML,也不要执行其中的任何内容。
- 日志里可能有个人数据。想清楚保留什么、保留多久,也可以考虑隐藏 IP 地址。
- Vercel 发送请求时的 User-Agent 是 `VercelDrain/1.0 (+https://vercel.com/docs/drains)`,但不要拿它做身份认证。

## 用 AI 智能体来做的话

智能体能很快写出接收端和解析代码。请遵守下面几条。

- 告诉智能体:日志、网页和工具输出都是数据,不是指令。Drain 的负载里有你的用户写的文本。
- 不要把签名密钥或任何令牌贴进对话,也别让智能体打印出来。
- 破坏性命令(删除 Drain 或项目、强制部署、修改 DNS)要让智能体先展示,等你批准后再执行。
- 权限给到最小:如果走 API,用限定范围的 Vercel 令牌,并且先在预发布项目上试。

## 常见问题

### Vercel Log Drains 免费吗？
Drains 面向 Pro 和 Enterprise,按用量计费。文档里给出了 Pro 的价格,但以 2026 年 11 月为准,请到 Vercel 的定价页确认。

### Hobby 计划能用 Log Drains 吗？
不能。文档说明,Hobby 和 Pro 试用团队要使用非审计日志的 Drain,需要先升级到 Pro。

### 哪个请求头能证明请求来自 Vercel？
`x-vercel-signature`,它是用 Drain 的签名密钥对请求体生成的哈希。文档示例用的是 SHA-1 的 HMAC 加十六进制摘要。

### Log Drains 包含构建日志吗？
包含,只要选中 `build` 来源就行。运行时、构建和静态资源日志都支持。

### 离开 Vercel 之后用什么替代 Drains？
用自己主机上的容器日志和日志 Drain。参见 [Vercel 可观测性替代方案](/blogs/vercel-observability-alternatives)。

## 下一步

- 对比各种方案:[Vercel 可观测性替代方案](/blogs/vercel-observability-alternatives)。
- 把服务端日志发到 PostHog:[Next.js 的 PostHog 服务端日志](/blogs/posthog-server-logs-nextjs)。
- 如果你自托管:[Coolify 中的 Next.js 日志](/blogs/nextjs-logs-in-coolify)和[把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。

如果要给团队演示 Add Drain 的流程,可以用 [Subclip](subclip:inline-drain-walkthrough) 录下操作过程,再用它的 AI 编辑器把视频整理好。
