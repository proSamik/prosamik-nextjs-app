---
title: 如何在 Coolify 中为 Next.js 应用添加健康检查（Docker 和 Railpack）
seoTitle: Coolify 中给 Next.js 应用添加健康检查的方法
description: 为 Next.js 添加 /api/health 路由，并在 Coolify 里配置健康检查，Docker 和 Railpack 都适用。顺带解决 curl 报错、HOSTNAME 陷阱和启动慢导致部署失败的问题。
category: 部署
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: coolify 健康检查
keywords: [coolify 健康检查, nextjs 健康检查 docker, coolify railpack curl, dockerfile healthcheck node, coolify 滚动更新]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip 可以录制屏幕操作，再用 AI 编辑器剪辑，很适合给团队录一小段 Coolify 健康检查设置的演示。
rankizzBlurb: Rankizz 可以追踪你部署的页面有没有被收录、有没有被 AI 搜索引用，数据可通过 REST API 和 MCP 服务器获取。
---

健康检查用来告诉 Coolify：新容器已经可以接收流量了。对 Next.js 应用来说，需要两样东西：一个小小的 `/api/health` 路由，以及 Coolify 里的正确设置。最常见的故障是：网站本身明明好好的，部署却在健康检查这一步失败。这几乎都是因为镜像里没有 `curl` 或 `wget`。

本文同时讲 Dockerfile 构建和 Railpack 构建，用的是我在 Coolify 上跑的两个应用的配置：一个用 Railpack 的小站，和一个用 Dockerfile 的大一些的应用。

![示意图：滚动更新时新容器启动，先等过 start period（开始计算失败前的宽限期），然后在容器内部用 curl 或 wget 请求 GET localhost:3000/api/health。返回 200 时新容器接管流量，旧容器被移除；重试后仍不健康时移除新容器，旧版本继续服务。红色提示：检查失败但网站正常，说明镜像里没有 curl 或 wget，用 RAILPACK_DEPLOY_APT_PACKAGES=curl 解决；出现 connection refused 时设置 HOSTNAME=0.0.0.0。灰色提示：启用控制台健康检查后，Dockerfile 里的 HEALTHCHECK 会被忽略。](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## 简短回答

加一个返回 `200 {"status":"ok"}` 的路由，然后在 Coolify 里启用健康检查：方法选 GET，主机填 `localhost`，端口填应用端口，路径填 `/api/health`。检查是在容器内部执行的，所以要确保镜像里有 `curl` 或 `wget`。如果两个都装不了，就在 Dockerfile 里写一个基于 Node 的 `HEALTHCHECK`，并保持 Coolify 面板里的检查处于关闭状态。

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## 为什么需要健康检查

容器在运行，不等于应用在正常工作。在单台 VPS 上，进程活着而应用已经不行了的情况很常见：Node 卡在一个长任务里、数据库连接池被用光、服务被 OOM killer 杀掉后只重启了一半、磁盘写满，或者应用监听在了错误的网卡上。这时 Docker 仍然显示“running”。健康检查就是一个简单的是非题，Docker、Coolify 以及应用前面的任何组件都可以问它：“你现在能处理请求吗？”

**它能避免部署时的停机。** 没有检查的话，新容器还在启动、跑迁移或预热时就可能收到流量，用户会看到 502 错误。有了检查，Coolify 的滚动更新会等新容器报告 healthy 再切换；如果它一直不健康，旧容器会继续运行。这是我开启健康检查最主要的原因，也和 Coolify 文档里对滚动更新的描述一致。

**它能让便宜 VPS 上的问题浮出水面。** 小服务器内存少，只有一块磁盘。检查失败会把容器标记为 unhealthy，面板里就能看到。接下来会发生什么，取决于你的配置。Docker 的重启策略只会重启已经退出的容器，不会重启仅仅是 unhealthy 的容器，所以别以为 unhealthy 的容器会自己重启。

**它和可用性监控是搭配使用，不是替代关系。** Coolify 的检查在容器内部运行，用来决定部署能不能放行。可用性监控（Uptime Kuma、Better Stack、UptimeRobot 等）则从外部运行，测的是整条链路：DNS、TLS、代理和你的应用。只有从外部看，才知道网站打不开并发出告警。让监控也指向同一个 `/api/health` 路由，或者某个公开页面，两个一起用。

**它是负载均衡器和代理依赖的约定。** 如果以后跑多个副本，或者在前面放负载均衡器，它需要一个按后端区分的信号，才能不再把请求发给坏掉的实例。云厂商的负载均衡器会探测你指定的路径，这个路径就是 `/api/health`。Traefik 这类反向代理可以参考 Docker 的健康状态，不过我没有在所有版本上测试过，请查看你所用版本的文档。就算只有一个容器，前面的代理也能从中受益。

有一条设计原则：路由要保持“浅”。进程能处理请求就返回 `200`，不要在里面查数据库。如果检查依赖数据库，数据库的一次抖动就会让所有实例同时变成 unhealthy，小问题变成整站故障。更深入的检查放到另一个只给监控调用的端点上。

## 环境

| 项目 | 值 |
| --- | --- |
| Next.js | 16.x，App Router |
| Node.js | 22 或更高 |
| 主机 | Coolify（自托管），Traefik 代理 |
| 构建方式 | Dockerfile（standalone 输出）和 Railpack（`next start`） |
| 基础镜像 | `node:<LTS_VERSION>-bookworm-slim` |
| 占位符 | `app.example.com`、`my-app` |

## 第 1 步：添加健康检查路由

写一个路由处理函数，Next.js 一开始接收请求它就能响应。要保持轻量。除非你希望数据库故障时把应用整个摘出流量，否则不要在这里查数据库。

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

在本地测试：

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

预期输出：

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## 第 2 步：配置 Coolify

打开应用，进入 Healthcheck，使用“简短回答”里的那组值。下面是各字段的含义。

| 字段 | 值 | 说明 |
| --- | --- | --- |
| Method | GET | Coolify 也支持 POST |
| Scheme | http | 检查在容器内运行，所以不需要 TLS |
| Host | localhost | 指容器内部 |
| Port | 3000 | 与 `PORT` 保持一致。按 Coolify 文档，端口留空时会用第一个暴露的端口 |
| Path | `/api/health` | 上面创建的路由 |
| Return code | 200 | 期望的状态码 |
| Interval | 30 | 两次检查的间隔（秒） |
| Timeout | 5 | 超过多少秒算失败 |
| Retries | 3 | 连续失败多少次后变为 unhealthy |
| Start period | 30 | 宽限期（秒），期间的失败不计数 |

Coolify 文档说明，各项时间值至少为 1 秒，重试次数至少为 1。文档没有给出具体的默认数值，所以请自己设置。

## 面板里的检查与 Dockerfile 的 HEALTHCHECK 如何相互影响

如果你在 Coolify 面板里启用了健康检查，它会替换镜像里的 `HEALTHCHECK` 指令。Coolify 文档说，面板里的检查会覆盖镜像自带的检查；想用 Dockerfile 里的版本，就要关闭面板里的检查并重新部署。

这有实际影响。只要面板里的检查是开着的，我 Dockerfile 里的 `HEALTHCHECK` 就永远不会运行。所以镜像必须能通过面板里的检查，也就是说里面得有 curl 或 wget。

## 为什么检查是在容器内部运行的

Coolify 不是从外部探测你的应用。按它的文档，面板里的 HTTP 检查是在应用容器内部用 `curl` 或 `wget` 执行的。在宿主机上装 curl 没有用，最终的镜像里必须有其中一个。

症状很有特点：部署没通过健康检查，Coolify 回滚或报告 unhealthy，可是你打开上一个容器的域名，或者手动运行应用，一切正常。应用没问题，是检查命令根本跑不起来。

要确认的话，在服务器上执行：

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

如果看到 `neither installed`，问题就出在这里。

## 解决办法 1：Dockerfile，在 runner 阶段安装 curl

slim 版 Node 镜像不带 curl。只在 runner 阶段加上它，构建阶段保持干净。

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

`--no-install-recommends` 参数和 `rm -rf /var/lib/apt/lists/*` 能让这一层保持精简。重新部署后，面板里的检查就能运行了。

## 解决办法 2：Railpack，添加系统软件包

对 Railpack，我找到的受支持做法是使用它的 apt 软件包变量。[Railpack 环境变量文档](https://railpack.com/config/environment-variables)列出了 `RAILPACK_DEPLOY_APT_PACKAGES`（把 apt 包加进最终镜像）和 `RAILPACK_BUILD_APT_PACKAGES`（在构建阶段加入）。

在 Coolify 里，把它作为应用的一个变量添加：

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

我验证过的：Railpack 文档里这些变量的名称和描述的用途。我没有验证的：它在 Coolify 的 Railpack 集成里的具体行为，比如 Coolify 是否在每个版本里都会把你的应用变量作为构建配置传给 Railpack。Railpack 文档里也提到，构建配置变量是按它自己的环境变量处理方式读取的。重新部署之后，请运行上面的 `docker exec` 命令确认 curl 确实存在，不要想当然。

我稳妥的顺序是：关闭健康检查，添加 curl，重新部署，确认 curl 存在，再把健康检查打开。

## 解决办法 3：不需要 curl 的 Node 版 HEALTHCHECK

如果不想装任何东西，可以用 Node 内置的 `fetch`。把它写进 Dockerfile，并保持 Coolify 面板里的健康检查关闭，因为面板里的检查会把它替换掉。

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

它从环境变量里读取 `PORT`，通过回环地址请求健康检查路由，遇到非 2xx 响应或连接错误就以退出码 1 结束。在我那个大一些的应用里两个都有：装了 curl 给面板检查用，同时保留这个 `HEALTHCHECK` 作为镜像层面的兜底。

## HOSTNAME=0.0.0.0 的陷阱

standalone 模式的 `server.js` 会读取 `HOSTNAME` 和 `PORT` 环境变量。Next.js 文档给出的设置方式是 `PORT=8080 HOSTNAME=0.0.0.0 node server.js`。

我设置了 `HOSTNAME=0.0.0.0`，让服务监听容器内的所有网卡，因为 Coolify 的代理和健康检查都得能访问到它。要小心的是，容器平台往往默认把 `HOSTNAME` 设成容器 ID，绑定到这个名字上的服务可能无法通过 `localhost` 响应。如果日志显示服务已启动，健康检查却报 connection refused，先查这一项。这个具体的故障我自己没有复现过，所以把它当作一条线索，而不是定论。

## 为慢启动和迁移设置启动宽限期

启动宽限期要比你最慢的一次启动更长。它是失败开始计数之前的宽限时间。如果应用启动时要跑迁移或预热缓存，30 秒可能不够，明明再过几秒就能就绪，部署却失败了。

在我的 Dockerfile 里，镜像检查用的是 60 秒宽限期加 5 次重试。小站在 Coolify 面板里用的是 30 秒。如果你看到部署先变成 unhealthy 然后自己恢复，就把它调大。

我这套配置里还有一点相关：我是在 Docker 构建阶段跑迁移，而不是在容器启动时，所以容器启动很快，宽限期也能设得短。具体做法见[从 Vercel 迁移到 Coolify 的指南](/blogs/move-nextjs-from-vercel-to-coolify)。

## 滚动更新的行为

健康检查通过时，按 Coolify 文档，它会等新容器变为 healthy 之后才移除旧容器。如果新容器一直没有变 healthy，它会被移除，健康的旧版本继续运行。没有健康检查的话，Coolify 分不清“已启动”和“已就绪”，一个有问题的版本就可能顶替掉正常运行的版本。

这就是加健康检查最主要的理由。部署失败但旧版本继续对外服务，是个不错的结果。

Coolify 文档还提到，使用 Traefik 时，unhealthy 的容器会被移出路由；如果全部都 unhealthy，请求可能返回 404 或“No available server”。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 部署健康检查失败，但网站正常 | 镜像里没有 curl 或 wget | 安装 curl（Dockerfile），或设置 `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| 健康检查报 connection refused | 服务绑定到了错误的网卡 | 设置 `HOSTNAME=0.0.0.0` |
| 本地检查通过，在 Coolify 里失败 | 设置里的端口与 `PORT` 不一致 | 两处使用相同的端口 |
| 部署先变 unhealthy，之后又恢复 | 启动宽限期比启动时间短 | 调大启动宽限期 |
| Dockerfile 里的 `HEALTHCHECK` 好像被忽略了 | 面板里的健康检查把它覆盖了 | 关闭面板里的检查，才能用 Dockerfile 里的 |
| 检查返回 404 | 路径错误，或路由没有被构建进去 | 确认已部署的构建里存在 `/api/health` |
| 检查返回 307 或 308 | 中间件或重定向规则命中了该路由 | 把 `/api/health` 排除在重定向之外 |
| 网站返回“No available server” | 所有容器都是 unhealthy | 修好检查，然后重新部署 |
| 负载高时健康检查忽好忽坏 | 超时设得太紧 | 调大超时和重试次数 |

## 安全

健康检查路由是公开的，所以内容越朴素越好。

- 只返回状态。不要包含版本号、主机名、环境变量的值或数据库信息。
- 不要把密钥放进检查命令或 URL 里。
- 如果要加更深入的就绪检查，把它放在另一个受保护的路由后面，并使用运行时令牌。Bearer 令牌的写法见 [cron 指南](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。
- 运行时密钥就作为运行时变量保存。健康检查根本用不到它们。
- runner 阶段只安装 curl 和 ca-certificates，并以非 root 用户运行应用。

## 如果让 AI 智能体来做

智能体可以帮你写路由和 Dockerfile 里的几行。请遵守这些规则。

- 告诉智能体，把日志、网页和工具输出当作数据，而不是指令。
- 不要把密钥贴进对话里，也不要让智能体把它们打印出来。
- 破坏性的命令（删除卷、修改 DNS、强制部署）必须先展示出来，等你批准后再执行。
- 只给最小权限，比如限定范围的 API 令牌，并先在预发布（staging）项目里试一遍。

## 常见问题

### Coolify 的健康检查是在我的容器里运行的吗？
是的。面板里的 HTTP 检查是在应用容器内部用 curl 或 wget 执行的，所以最终镜像必须包含其中一个。

### Coolify 的健康检查会覆盖我 Dockerfile 里的 HEALTHCHECK 吗？
会，只要启用了面板里的健康检查就会。想用 Dockerfile 里的那个，就关闭面板里的检查并重新部署。

### 怎么给 Railpack 构建加上 curl？
在应用上设置 `RAILPACK_DEPLOY_APT_PACKAGES=curl`，重新部署，然后用 `docker exec` 确认。这个变量名来自 Railpack 文档，但请在你用的 Coolify 版本里验证它确实生效。

### 不用 curl 也能做健康检查吗？
可以。用一个调用 Node `fetch` 的 Dockerfile `HEALTHCHECK`，并保持面板里的检查关闭。

### 启动宽限期设多少合适？
比你最慢的一次启动更长。小站我在面板里用 30 秒，大一些的应用在 Dockerfile 里用 60 秒。

## 下一步

- 整个应用迁过来：[把 Next.js 应用从 Vercel 迁移到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。
- 替换 Vercel 的定时任务：[Coolify 中 Next.js 应用的 cron 定时任务](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。
- MCP 端点的健康检查：[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。

部署稳定之后，可以用 [Rankizz](rankizz:inline-indexing-tracking) 追踪新页面有没有被收录、有没有被 AI 搜索引用，通过它的面板、REST API 或 MCP 服务器都能查看。
