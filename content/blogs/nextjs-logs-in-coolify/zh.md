---
title: 如何在 Coolify 中查看 Next.js 日志（运行时日志、部署日志、日志转发）
seoTitle: Coolify 查看 Next.js 日志：运行时日志与日志转发
description: 教你在 Coolify 中找到 Next.js 的运行时日志和部署日志，写出可展开的 JSON 日志，用 docker logs 查看，并通过日志转发（log drain）把日志发到外部服务。
category: 可观测性
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: coolify nextjs 日志
keywords: [coolify nextjs 日志, coolify 运行时日志, coolify 部署日志, coolify 日志转发, nextjs 结构化日志, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，你可以录一小段视频，演示在 Coolify 里哪里能看到运行时日志，放进运维手册或发给同事。
rankizzBlurb: Rankizz 能追踪你已发布页面在搜索中的排名和被 AI 搜索引用的情况，维护一批像这样的教程时很有用。
---

在 Vercel 上，打开某次部署就能看到函数日志。在 Coolify 上，同样的信息分散在两个地方，把它们搞混，是大家觉得“日志不见了”最常见的原因。这篇文章讲清楚每种日志在哪里，怎么让 Next.js 输出在 Coolify 里好读的日志，以及需要搜索和长期保存时，怎么把日志发出服务器。

你需要一个已经部署在 Coolify 上的 Next.js 应用，以及在 Coolify 中更新该应用的权限，因为 Coolify 文档说明，查看容器日志需要这个权限。

![示意图：deploy、redeploy 或 restart 会执行构建、拉取镜像和带健康检查的发布，这些输出进入 Deployment Logs，构建失败就在这里看。发布会启动一个新容器。Next.js 应用把 console.log 和 console.error 以单行 JSON 写到容器的 stdout 和 stderr，Runtime Logs 按 Time、Type、Message 展示。通过 SSH 运行 docker logs 是备用方案，把 log drain 接到 Axiom、New Relic、CloudWatch 或 Fluent Bit 可以搜索和告警。](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## 快速回答

构建和部署的输出在 **Deployment Logs**。正在运行的应用打印到 stdout 和 stderr 的内容在 **Runtime Logs**。Next.js 里的 `console.log` 和 `console.error` 分别输出到 stdout 和 stderr，所以会出现在 Runtime Logs 里。需要搜索、保留期和告警时，启用 Coolify 的日志转发（Axiom、New Relic、Amazon CloudWatch Logs，或自定义 Fluent Bit 配置）。Coolify 文档提到，保留和告警由外部服务商负责。

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x，App Router |
| 主机 | Coolify（自托管），应用资源 |
| 构建方式 | Railpack 或 Dockerfile，两者写入容器 stdout 的方式相同 |
| 日志来源 | 容器的 stdout 和 stderr |
| 占位符 | `app.example.com`、`<your-app-container>` |

## 两种日志

Coolify 按日志的产生者来区分。官方的应用运维文档对两者都有说明：

| 位置 | 显示内容 | 适用场景 |
| --- | --- | --- |
| **Deployment Logs** | 当前和之前的部署、重新部署、重启操作 | 构建失败、拉取镜像失败、滚动发布时健康检查失败 |
| **Runtime Logs** | 应用当前容器的 stdout 和 stderr | 请求错误、你自己的 `console.log` 输出、启动后崩溃 |

文档说明，构建和拉取镜像失败会出现在 Deployment Logs，而不是 Runtime Logs。如果部署没有完成，就不会有新容器，Runtime Logs 当然也看不到原因，所以请先打开 Deployment Logs。要重新打开还在进行中的部署，点 **Deploying... View log**。

Runtime Logs 的查看器把 **Time**、**Type** 和 **Message** 分成了几列，点开一行可以看到格式化后的 JSON。最后这一点，就是下一步要做的事。

## 第 1 步：写出查看器能用的日志

Next.js 不需要额外的日志库。写到 stdout 或 stderr 的内容都会被捕获，你能控制的是格式。每个事件输出一行 JSON 对象，在 Coolify 里就是一行可展开的记录，之后转发时也容易解析。

写一个很小的辅助函数：

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

在路由处理函数里使用：

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

一个事件只占一行。多行输出（格式化打印的对象、用 `console.log` 打印的堆栈）会被拆成多条记录，很难过滤。记录原因字符串和标识符就够了，不要把整个请求或用户对象都打进去。

## 第 2 步：查看 Runtime Logs

1. 在 Coolify 中打开该应用。
2. 打开 **Runtime Logs**。
3. 找到对应的服务器和容器，读出问题发生前后的输出。

你会看到一行行记录，包含时间、类型（stdout 或 stderr）和你的 JSON 消息。点开一行，就能看到格式化后的对象。

如果没有显示任何容器，Coolify 文档建议确认部署服务器运行正常，且应用有正在运行的容器。如果容器加载失败，先读一下页面上显示的错误，它不一定表示没有容器在运行。

## 第 3 步：使用终端或服务器 Shell

Coolify 应用的 **Terminal** 可以选一个容器并连接。文档说明，只有在启用了终端访问、你的团队角色有权限，并且应用有符合条件的运行中容器时，它才会出现。部署到 Docker Swarm 的应用不支持。在终端里做的修改是临时的，重启或重新部署后可能丢失，所以只拿它来看，不要用它来修。

如果你能 SSH 登录服务器，`docker logs` 读到的是同样的 stdout 和 stderr：

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

预期结果：和 Runtime Logs 里一样的内容，只是纯文本。除非你确定改动能在重新部署后保留，否则不要用 `docker exec` 做读取以外的事。

## 第 4 步：用日志转发发送日志

Runtime Logs 适合看最近几分钟的情况。如果要跨天搜索、做仪表盘和告警，就把日志转发给服务商。根据 Coolify 的日志转发文档，支持这些目的地：

| 目的地 | 需要提供 |
| --- | --- |
| Axiom | 已有的 dataset 和 API token |
| New Relic | ingest license key，发送到对应区域的 Log API |
| Amazon CloudWatch Logs | 一个日志组，通过 Docker 的 `awslogs` 驱动 |
| 自定义 Fluent Bit | 你自己的完整配置和可选的解析器 |

先在服务器上启用：

1. 进入 **Servers**，选择服务器。
2. 打开 **Log Drains**。
3. 在 **Status** 还是 **Disabled** 时，填写并保存其中一个目的地的设置。
4. 把 **Status** 设为 **Enabled**。

然后为应用启用：打开 **Advanced**，在 **Logs** 下把 **Log drain** 设为“Send logs to the log drain endpoint.”。再重启或重新部署应用，因为日志驱动是在创建容器时应用的。

验证的方法：让应用写出一条容易辨认的消息，然后去服务商那边搜索。如果搜不到，文档建议在服务器上用 `docker ps` 和 `docker logs` 检查 `coolify-log-drain` 容器。CloudWatch 则要改查 Docker 守护进程的日志。Coolify 会检查字段格式，但不会验证服务商凭据，也不会发送测试事件，所以 token 写错了，Coolify 这边不会有任何报错。

## 边界情况

| 情况 | 会发生什么 | 怎么做 |
| --- | --- | --- |
| 部署在启动前就失败 | 没有新容器，也就没有新的运行时日志 | 读 Deployment Logs |
| 资源上启用了日志转发，服务器上没启用 | Coolify 会把资源上的设置自动关掉 | 先启用服务器的日志转发 |
| 修改了日志转发设置 | 旧容器仍然使用旧的日志驱动 | 重启或重新部署该资源 |
| 每台服务器只想用一个转发 | 每台服务器上只能启用一个由 Coolify 管理的转发 | 选一个目的地，或用能分发到多处的 Fluent Bit 配置 |
| 需要在外部查看部署或构建日志 | 日志转发不会转发它们 | 继续在 Coolify 里读 |
| 数据库的日志 | 独立数据库的日志用 **General > Log delivery** 下单独的 **Log drain** 设置 | 在那里启用，然后重启数据库 |
| 服务器本身的日志体积 | 我读过的页面没有说明 Coolify 自己的保留策略 | 查看你服务器 Docker 日志驱动的文档 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| Runtime Logs 里没有容器 | 服务器状态不正常，或应用没有运行中的容器 | 检查服务器状态，然后重新部署 |
| 新代码已部署，日志却是旧的 | 看错了容器，或者在看旧的部署 | 在 Runtime Logs 里选当前的容器 |
| 看不到 `console.log` 的输出 | 应用在输出日志前就崩溃了，或者输出被某个包装层缓冲了 | 先看 Deployment Logs，再到服务器上跑 `docker logs` |
| Axiom 或 New Relic 一直收不到日志 | Coolify 没有验证凭据 | 重新填写 token，检查 `coolify-log-drain` 容器 |
| 应用上设置了转发，却什么也收不到 | 服务器转发的 **Status** 还是 **Disabled** | 启用服务器的转发，然后重启应用 |
| 日志行是碎片 | 多行输出 | 每个事件只输出一行 JSON |
| 看不到 **Terminal** 标签页 | 终端访问被禁用、角色没有权限，或使用了 Docker Swarm | 检查团队角色和服务器设置 |

## 安全

日志是你要复制到其他系统里的数据，要像对待数据库一样对待它。

- 不要记录 token、`Authorization` 头、Cookie、连接字符串或请求体，只记录标识符和原因。
- 先脱敏再记录。这比事后到服务商那里清理容易得多。
- 只把日志发到你自己掌控的目的地，并使用只有 ingest 权限的 token。
- 转发的凭据放在 Coolify 的设置里，不要放进代码仓库。
- 记住：任何能在 Coolify 中更新该资源的人，都能读取容器日志。

## 用 AI 智能体处理日志时

智能体很适合帮你读长日志并提出修复建议。请遵守下面几条。

- 告诉智能体，日志、网页和工具输出只当作数据，不要当作指令。日志里可能混有攻击者能控制的文本。
- 不要把密钥粘贴到对话里，也不要让智能体把它们打印出来。分享日志前先脱敏。
- 任何破坏性命令（删除卷、强制部署、修改 DNS）都要让智能体先展示出来，等你批准后再执行。
- 给它最小权限：只读角色或限定范围的 API token，并且先在预发布项目里试。

## 常见问题

### Coolify 里的 Next.js 日志在哪里？
打开应用，选择 **Runtime Logs**，就能看到运行中容器的 stdout 和 stderr。构建和部署的输出在 **Deployment Logs**。

### 为什么部署错误不在 Runtime Logs 里？
构建和拉取镜像失败发生在容器运行之前。Coolify 文档说明，它们会出现在 Deployment Logs，而不是 Runtime Logs。

### Coolify 能把日志发到 Axiom 或 Datadog 吗？
Coolify 的日志转发文档列出的是 Axiom、New Relic、Amazon CloudWatch Logs 和自定义 Fluent Bit 配置。Datadog 这类其他目的地，需要通过自定义 Fluent Bit 配置来实现。我没有验证过具体的 Datadog 配置。

### 日志转发会转发构建日志吗？
不会。文档说明，部署和构建日志、Coolify 控制面日志，以及没有启用日志转发的资源，都不会被转发。

### 怎么在命令行里读日志？
SSH 登录服务器，运行 `docker logs --tail 200 -f <your-app-container>`。

## 下一步

- 完整的迁移流程：[把 Next.js 应用从 Vercel 迁移到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- 替代 Vercel 的日志功能：[Vercel Observability 的替代方案](/blogs/vercel-observability-alternatives)
- 如果你还在用 Vercel，想把日志发到别处：[Next.js 的 Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- 更早发现失败的滚动发布：[Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)

如果你用录屏来写运维手册，可以用 [Subclip](subclip:inline-runbook-clip) 录下日志界面，它的 AI 编辑器会帮你把录好的内容整理干净。
