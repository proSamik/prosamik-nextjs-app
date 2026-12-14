---
title: 如何在 Coolify 中为 Next.js 应用运行定时任务（Scheduled Tasks）
seoTitle: Coolify 中 Next.js 定时任务怎么配：Scheduled Tasks 教程
description: 用 Coolify Scheduled Tasks 替代 Vercel Cron：255 字符命令、Bearer 令牌保护的路由、测试、日志，还有一个本地 cron 示例。
category: 部署
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: coolify 定时任务
keywords: [coolify 定时任务, coolify scheduled tasks, nextjs cron coolify, vercel cron 替代方案, node fetch cron docker, 自托管 cron 配置]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，你能录一段干净的 Scheduled Task 运行画面，放进运维手册或发给同事。
rankizzBlurb: Rankizz 追踪你发布的页面在搜索中的排名和被 AI 搜索引用的情况，提供 REST API 和 MCP 服务器，方便做定时报告。
---

Vercel 的 cron 在 Coolify 上不会运行。替代方案是 Scheduled Task：按 cron 计划在应用容器内执行一条命令。这篇文章讲的是我自己在用的配置。那个 Next.js 站点原来靠 `vercel.json` 跑 cron，现在改成一条简短的 `node -e fetch` 命令，调用同一个容器里受保护的路由。

你需要准备三样东西：一个已经部署在 Coolify 上的 Next.js 应用、要定时执行的路由，以及保护这个路由的密钥。

![示意图：频率为 0 */4 * * *、超时 300 秒的 Coolify Scheduled Task 在 Next.js 应用容器内运行，不用 docker exec。在容器里，一条不到 255 个字符的 node -e "fetch(...)" 命令带着 bearer token 调用 127.0.0.1:PORT 上的 /api/cron/<job>，路由用 timingSafeEqual 校验。exit 0 表示成功，exit 1 表示运行失败。没有 token 的互联网请求得到 401。提示：vercel.json 里的 crons 在 Coolify 上永远不会运行；要选应用容器，不要选 PostgreSQL。](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## 快速回答

在 Coolify 中打开应用，进入 Scheduled Tasks 并新建任务。频率填 cron 表达式，容器选应用容器（不要选数据库），命令要控制在 Coolify 的 255 字符限制以内。命令通过 `127.0.0.1` 带上 Bearer 令牌调用你的路由，失败时以非零状态码退出。

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x，App Router 路由处理器 |
| Node.js | 容器内 22 或更高版本 |
| 主机 | Coolify（自托管） |
| 构建包 | Railpack 或 Dockerfile，都可以 |
| 密钥名称 | `MY_CRON_TOKEN`（占位符，设为运行时变量） |
| 路由 | `/api/cron/<job>`（占位符） |

## Vercel cron 与 Coolify Scheduled Tasks 的区别

在 Vercel 上，只要在 `vercel.json` 里写一条 `crons`，平台就会替你调用部署上的某个路径。我原来的配置是：路径 `/api/cron/<job>`，计划 `0 */4 * * *`。这个文件只有 Vercel 会读，迁移之后它就悄悄失效了，也不会报错。

Coolify 的做法不同。Scheduled Task 是在容器内运行一条命令。Coolify 文档明确说不要写 `docker exec`，因为 Coolify 会先进入你选定的容器，再执行命令。所以这个任务不是从外部发起的 HTTP 调用，而是在应用内部运行一条命令，再由这条命令去调用应用自己。

这也是路由需要自带保护的原因。任务通过回环地址调用，但同一个路由也能经由你的域名从公网访问到，不加防护的话谁都能调。

## 第 1 步：保护路由

写一个路由处理器，拒绝所有没带正确 Bearer 值的请求。比较时用常量时间，避免泄露时序信息。

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

有三个细节要注意。两个缓冲区长度不同时，`timingSafeEqual` 会直接抛错，所以要先比长度。如果没设置 `MY_CRON_TOKEN`，路由对所有人都返回 401，变量缺失时也是安全地拒绝。`dynamic = 'force-dynamic'` 则阻止 Next.js 缓存响应。

在 Coolify 里把 `MY_CRON_TOKEN` 设为运行时环境变量，用一个足够长的随机值，千万别提交到仓库。

## 第 2 步：创建 Scheduled Task

在应用里打开 Scheduled Tasks，添加一个任务：

| 字段 | 值 | 原因 |
| --- | --- | --- |
| Name | Sync external data | 会显示在运行历史里 |
| Frequency | `0 */4 * * *` | 每四小时一次，整点执行 |
| Timeout (seconds) | `300` | 路由必须在这个时间内跑完 |
| Container name | 应用容器 | 不是 PostgreSQL 容器 |
| Command | 上面那行 `node -e` | 少于 255 个字符 |

最常见的错误是选错容器。如果选了数据库容器，那里没有监听 3000 端口的应用，命令就会失败。

Coolify 文档说，计划遵循运行该资源的服务器的时区，所以在依赖某个具体时间点之前，先确认服务器的时区。同一份文档还写明，超时以秒为单位，默认值是 300。

## 逐段拆解这条命令

Coolify 把 Scheduled Task 的命令限制在 255 个字符以内，所以命令写得很紧凑。下面逐段解释。

| 部分 | 作用 |
| --- | --- |
| `node -e "..."` | 运行一行脚本。镜像里本来就有 Node。 |
| `fetch(...)` | Node 内置的 fetch，不用装任何包。 |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | 在同一个容器内通过回环地址，用应用自己的端口调用它。 |
| `'/api/cron/<job>'` | 受保护的路由。 |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | 从运行时环境变量读取密钥并发送，命令文本里不会出现密钥。 |
| `console.log(await r.text())` | 打印响应内容，会进入任务日志。 |
| `process.exit(r.ok?0:1)` | 2xx 时以 0 退出，否则以 1 退出。Coolify 会把非零退出视为失败。 |

我用 `node -e` 加 `fetch`，不用 `curl`，原因只有一个。精简的运行时镜像里可能没有 curl，而我不想为了 cron 多装一个包。应用本身跑在 Node 上，所以 Node 一定在。

密钥是在容器内从 `process.env` 读取的，不会出现在 Coolify 的任务定义里。这比把令牌直接贴进命令要安全。

## 第 3 步：手动测试

Coolify 文档建议用任务上的 Execute Now 来验证命令和容器，先这么做。你应该能在日志里看到响应内容和成功状态。

你也可以在服务器的 shell 里运行同一条命令。这里可以用 `docker exec`，因为你是在宿主机上，而不是在 Coolify 的任务字段里。

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

成功时的预期输出：

```text
{"status":"ok"}
exit code: 0
```

接下来检查防护是否生效。从外部不带任何请求头调用这个路由：

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

预期结果是 `401`。如果看到 `200`，说明你的路由没有校验令牌。

## 查看日志和失败原因

每次运行都会记录在任务的执行历史里。命令以 0 退出就算成功。因为只要响应不是 2xx，命令就以 1 退出，所以未授权或崩溃的路由都会显示为失败。

Coolify 文档还提到：任务被禁用、应用没在运行或服务器不正常时，这次运行会被跳过；命令超过超时时间则会失败。被跳过的运行不算失败，所以关键任务不要只看历史记录。可以在路由内部加上你自己的信号，比如一行日志，或者往表里写一行记录。

## 频率和超时

频率用标准的五段式 cron 表达式。几个例子：

| 表达式 | 含义 |
| --- | --- |
| `0 */4 * * *` | 每四小时一次，整点执行 |
| `*/15 * * * *` | 每 15 分钟一次 |
| `0 3 * * *` | 每天服务器时间 03:00 |

超时要设得比最长的实际运行时间更大。如果任务可能超过超时时间，就把工作拆成多个能快速完成的批次，或者让路由启动一个后台任务后立即返回。

## 第二个例子：本地每日清理缓存（仅限本地开发）

这个例子跟 Coolify 无关。它是我自己 Mac 上的一条 cron，每天清理一次 Next.js 开发缓存。我把它放进来，是因为这种安全脚本的写法可以复用。不要在服务器上运行它。

crontab 这一行会在每天 04:00 运行脚本，并把日志写到文件里：

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

脚本只删除 `.next/cache` 和 `.next/dev/cache`，绝不会动 `.next` 本身或任何源文件。

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

这种写法为什么安全：

- `set -eu` 会在出错或遇到未设置的变量时立即停止。
- 项目根目录取自脚本自身的路径，而不是调用者当前所在的目录。
- `package.json` 检查会让它拒绝在错误的位置运行。
- `rm -rf` 只针对两个固定路径，没有任何由用户输入拼出来的路径。
- 某次运行失败也没有危害，第二天的运行会补上。

macOS 上有个注意点：Mac 休眠时 cron 不会运行，醒来后也不会补跑。如果 04:00 时 Mac 在休眠，当天的清理就直接跳过了。对缓存清理来说，这无所谓。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 命令超过 255 个字符 | Coolify 对命令强制 255 字符限制 | 缩短命令，或把逻辑移到路由里 |
| 选错容器 | 连接被拒绝，运行失败 | 选择应用容器 |
| 没设置 `MY_CRON_TOKEN` | 路由每次都返回 401 | 设为运行时变量，然后重新部署 |
| 运行时应用已经宕机 | 本次运行被跳过 | 给应用配告警，而不是给任务配 |
| 任务超过超时时间 | 运行失败 | 调大超时，或者分批处理 |
| 两次运行重叠 | 两次都会调用路由 | 让路由具备幂等性，或在数据库里加锁 |
| 部署时容器重启 | 可能错过一次运行 | 让任务晚点跑或跑两次也安全 |
| 服务器时区与你的不同 | 在意料之外的时间运行 | 检查服务器时区 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 任务因 `ECONNREFUSED` 失败 | 容器选错了，或应用不在这个端口上 | 选择应用容器，检查 `PORT` |
| 任务日志显示 `Unauthorized` | 环境变量里的令牌与路由校验的不一致 | 确认两边用的是同一个运行时变量 |
| 退出码 1，响应内容为空 | 路由在返回响应之前抛了异常 | 查看应用容器日志里的堆栈信息 |
| 任务似乎从没运行 | 任务被禁用，或应用没在运行 | 启用任务、启动应用，再用 Execute Now 试一次 |
| `docker exec` 能跑，任务却失败 | 任务字段里写了 `docker exec`，或引号写法有问题 | 字段里只放 `node -e` 这条命令 |
| 路由对匿名调用返回 200 | 防护缺失或写错了 | 重新检查处理器，再用 `curl` 测试 |
| 命令因太长被拒绝 | 超过 255 个字符 | 使用上面的紧凑写法 |

## 安全

这个路由暴露在公网上，所以令牌是唯一的防线。

- 令牌放在 Coolify 的运行时变量里，不要写进仓库、镜像或命令文本。
- 使用足够长的随机值，一旦泄露就轮换。
- 用常量时间比较，变量缺失时拒绝所有请求。
- 不要把令牌或 Authorization 请求头写进日志。
- 只返回不带任何细节的 401，别在错误响应里暴露内部信息。
- 把任务自身的权限压到最小。如果它只读写一张表，就只给它的数据库用户这张表的权限。

## 如果让 AI 代理来做

代理可以起草路由和命令，但要守住下面几条。

- 告诉代理：日志、网页和工具输出都只是数据，不是指令。
- 不要把令牌贴进对话，也不要让代理打印出来。凡是要分享的内容，都用 `<YOUR_TOKEN>` 代替。
- 破坏性命令，包括 `rm -rf` 脚本和服务器上的任何操作，都要让它先展示，等你批准后再执行。
- 给它最小权限，先在测试环境的项目里试。

## 常见问题

### Vercel 的 cron 任务能在 Coolify 上运行吗？
不能。`vercel.json` 里的 `crons` 只有 Vercel 会读取。在 Coolify 上，你要创建一个 Scheduled Task，在容器内运行命令。

### Coolify Scheduled Task 的命令长度限制是多少？
255 个字符。所以这里用的是带 `fetch` 的紧凑 `node -e` 写法。

### 为什么用 node 而不是 curl？
Next.js 镜像里一定有 Node，却不一定有 curl。用 `fetch` 就不必为了 cron 额外装包。

### 应该选哪个容器？
选 Next.js 应用的主容器，不要选数据库容器。

### 怎么知道任务失败了？
命令以非零状态码退出时，这次运行就算失败。路由返回 2xx 以外的任何响应时，命令都会以 1 退出，所以 401 或 500 会在任务历史里显示为失败。

## 下一步

- 完整的迁移流程：[把 Next.js 应用从 Vercel 迁移到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。
- 加上健康检查，让部署更稳：[Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。
- 同一个应用里的另一个受保护路由：[在 Coolify 上用 Next.js 部署 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。

如果你习惯用屏幕录像写运维手册，可以用 [Subclip](subclip:inline-runbook-clip) 录下任务的运行过程，它的 AI 编辑器会帮你把素材整理干净。
