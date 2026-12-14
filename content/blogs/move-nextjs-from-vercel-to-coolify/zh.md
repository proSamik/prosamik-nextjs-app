---
title: 如何把 Next.js 应用从 Vercel 迁移到 Coolify（Railpack 和 Dockerfile 两种方式）
seoTitle: Next.js 从 Vercel 迁移到 Coolify 完整指南
description: 用 Railpack 或 Dockerfile 把 Next.js 应用从 Vercel 迁到 Coolify。涵盖环境变量作用域、定时任务、数据库迁移、健康检查、standalone 输出和回滚。
category: 部署
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: vercel 迁移 coolify
keywords: [vercel 迁移 coolify, nextjs 从 vercel 迁移, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip 能录屏，AI 编辑器还会帮你剪辑，用来做一段简短的部署演示，或者迁移前后的对比视频正合适。
rankizzBlurb: Rankizz 会追踪迁移后的站点是否仍被收录、是否在 AI 搜索中被引用，数据可以通过 REST API 和 MCP 服务器获取。
---

我在 Coolify 上跑着两个 Next.js 应用。一个是小型个人站，以前部署在 Vercel，现在用 Railpack 零配置构建。另一个是规模更大的应用，用 Dockerfile 构建。这篇指南把两条路都讲一遍，你可以挑适合自己应用的那条，顺便绕开我踩过的坑。

你需要一个已经接入服务器的 Coolify 实例、一个 Git 仓库，以及一个能在本地构建成功的 Next.js 应用。和宿主相关的工作其实很少。大部分精力花在替换 Vercel 一直默默替你做的事情上：定时任务、构建钩子、预览部署，还有环境变量的作用域。

![示意图：Vercel 替你做的五件事，各用箭头连到 Coolify 中的替代方案。vercel.json 里的 crons 变成每个 cron 一个 Scheduled Task；vercel-build 脚本变成在 Dockerfile 构建或部署前步骤里跑迁移；环境变量作用域变成 NEXT_PUBLIC_* 在构建时、密钥只在运行时；自动健康检查和回滚变成 GET /api/health 健康检查加重新部署上一个提交；每个 PR 的预览部署变成给 staging 分支的第二个应用。右侧是构建包的选择：零配置、用 next start 的普通 Next.js 应用选 Railpack；需要构建内迁移、非 root 用户、standalone 输出和原生库时选 Dockerfile。](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## 先说结论

在 Coolify 里用你的 Git 仓库新建一个应用，然后选一个构建方式（build pack）。普通的 Next.js 应用选 Railpack，不用加任何额外文件就能部署。如果用到原生库、要在构建时跑数据库迁移、要用非 root 用户，或者想用 standalone 输出，就用 Dockerfile。两种方式都一样：`NEXT_PUBLIC_*` 设为构建时变量，密钥只放运行时，加上健康检查，再把每个 Vercel cron 重建为 Coolify 的 Scheduled Task。

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## 环境

| 项目 | 本文使用的值 |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 或更高，在 `package.json` 的 `engines` 范围内 |
| 宿主 | Coolify（自托管），使用它自带的 Traefik 代理 |
| 构建方式 | Railpack、Dockerfile（Nixpacks 用于对比） |
| 数据库 | PostgreSQL，作为 Coolify 里的独立资源 |
| 占位符 | `app.example.com`、`my-app`、`MY_DB_URL`、`MY_CRON_TOKEN` |

写这篇文章时，Coolify 官方文档把 Railpack 标为 Beta，并列出 Nixpacks、Static、Dockerfile 和 Docker Compose 作为其他构建方式。选定之前，先去 [Coolify 文档](https://coolify.io/docs)看看最新状态。

## 离开 Vercel 后会消失的东西

Vercel 暗地里替你做了不少事。到了 Coolify，每一项都需要明确的替代方案。

| 在 Vercel | 在 Coolify |
| --- | --- |
| `vercel.json` 里的 `crons` | 每个 cron 对应一个 Coolify Scheduled Task。参见 [cron 指南](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。 |
| `vercel-build` 脚本 | 不会执行。迁移要自己做，放在 Dockerfile 构建里或部署前的步骤中。 |
| 每个 PR 一个预览部署 | 不会自动生成。给 staging 分支再建一个 Coolify 应用。 |
| 可观测性和日志转发 | 用 Coolify 里的容器日志，再加上你自己的统计和错误追踪。 |
| 环境变量作用域 | 由你决定：`NEXT_PUBLIC_*` 用构建时，密钥用运行时。 |
| 图片优化缓存 | 存在服务器磁盘上，要给它预留空间。 |
| 自动健康检查和回滚 | 自己加健康检查。回滚就是重新部署之前的 commit 或镜像。 |

`vercel.json` 想留在仓库里也行，但它的 `crons` 在 Coolify 上永远不会执行。我的小站保留了 `vercel.json`，里面写着 `"git": {"deploymentEnabled": false}`，让 Vercel 不再构建。原来的 cron 路径，现在由一个 Coolify Scheduled Task 去调用同一个路由。

## 方式一：Railpack（零配置）

Railpack 是最省事的路线。我的小站仓库里没有 Dockerfile。`package.json` 里只有 `build: next build`、`start: next start`，外加 `node >=22 <26` 的 `engines` 字段。

1. 在 Coolify 里用你的 Git 仓库创建一个应用。
2. 把构建方式设为 Railpack。
3. 添加环境变量（见下一节）。
4. 设置域名，例如 `https://app.example.com`，然后部署。

预期结果：部署日志先出现安装步骤，再是 `next build`，随后容器启动，代理把你的域名转发到容器。
这条路线需要留意：

- 确认 Railpack 选中的 Node 版本和 `engines` 一致。版本对不上，会在构建时表现为语法错误或依赖报错。
- Railpack 通过 `RAILPACK_BUILD_CMD`、`RAILPACK_INSTALL_CMD` 这类环境变量读取配置。这些名字我对照 [Railpack 文档](https://railpack.com/config/environment-variables)核实过，文档里还列出了安装系统包用的 `RAILPACK_BUILD_APT_PACKAGES` 和 `RAILPACK_DEPLOY_APT_PACKAGES`。
- 如果想让 Coolify 用 curl 跑健康检查，最终镜像里必须有 curl。健康检查指南里有详细说明：[Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

这个应用我没有用 `output: 'standalone'`。`next start` 完全够用，配置也简单。不过我设了 `outputFileTracingRoot: process.cwd()`，把文件追踪固定在项目目录里。

## 方式二：Dockerfile（控制力更强）

我的大应用用的是 Dockerfile 加 `output: 'standalone'`。下面是脱敏后的版本，名字都是占位符。

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

把 `<LTS_VERSION>` 换成你的应用支持的 Node 主版本号。文件里每个决定都有它的理由。

**多阶段构建。** 依赖、构建、运行分成不同阶段。runner 阶段只包含 standalone 输出，所以最终镜像里没有构建工具、没有源码，也没有开发依赖。

**BuildKit 缓存挂载。** `npm ci` 这一步缓存 `/root/.npm`。构建这一步在服务器上缓存 webpack 的缓存目录，让多次构建共用。`sharing=locked` 会让两个并发构建互相等待，而不是把缓存写坏。缓存的只是编译后的代码。

**构建参数和运行时环境变量。** Coolify 会把标记为 "Available at Buildtime" 的变量作为构建参数传入。它们只存在于 builder 阶段，不会留在最终镜像里。浏览器端打包需要的值（`NEXT_PUBLIC_*`）必须放在这里，因为 Next.js 在构建时就把它们内联进去了。仅服务端使用的密钥应该只放运行时：Coolify 会把它们注入运行中的容器，我特意没有把它们声明为 `ARG`。例外是构建真正要用的值，我这里就是跑迁移用的数据库 URL。而只用来把 source map 上传到分析服务的密钥，属于构建专用，永远不会进入运行时容器。

**在构建里跑迁移。** Coolify 不会执行 Vercel 的 `vercel-build`，所以我把迁移挪进了构建步骤。迁移失败，部署就失败，旧容器继续对外服务。这比让新代码对着旧的表结构启动安全得多。`test -n "$MY_DB_URL"` 这个检查会在变量缺失时立刻失败。

**从 standalone 里删掉 `.env*`。** 最后几行 `rm` 会删除 `.next/standalone` 里所有 `.env` 文件，避免密钥被打进镜像层。我还删掉了 `standalone/public`，因为下一阶段会显式复制 `public`。

**非 root 用户。** 应用以 uid 1001 运行。万一某个依赖被攻破，它在容器里也拿不到 root 权限。

**HOSTNAME 和 PORT。** standalone 的 `server.js` 会读取这两个变量。Next.js 文档说明可以用 `PORT` 和 `HOSTNAME` 来指定它们，比如 `PORT=8080 HOSTNAME=0.0.0.0 node server.js`。没有 `HOSTNAME=0.0.0.0`，代理和健康检查可能连不上服务。

**curl。** Coolify 面板里的健康检查是在容器内部用 curl 或 wget 执行的。slim 镜像两个都没有，所以我装了 curl。

**HEALTHCHECK。** 镜像层面的检查用的是 Node 内置的 `fetch`，不需要 curl。Coolify 官方文档说，启用面板里的健康检查后，会替换掉镜像里的 `HEALTHCHECK`。细节见[健康检查指南](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

## 环境变量作用域

规则很简单：浏览器要用的，必须在构建时就有；只有服务端用的，就只放运行时。

| 变量类型 | 示例 | 在 Coolify 中的作用域 |
| --- | --- | --- |
| 公开变量，会内联进客户端 bundle | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime（运行时也要有） |
| 服务端密钥 | `MY_AUTH_SECRET`、`MY_CRON_TOKEN` | 仅运行时 |
| 构建本身需要的 | `MY_DB_URL`（用于迁移） | 构建时；如果应用也用，运行时同样要有 |
| 仅构建用的上传密钥 | source map 上传密钥 | 仅构建时，绝不放到运行时 |

除非构建真的需要，否则别把密钥设成构建时变量。Railpack 上规则相同：`NEXT_PUBLIC_*` 设为构建变量，密钥设为运行时变量。

## standalone 输出的坑

`output: 'standalone'` 会生成 `.next/standalone`，里面有一个精简的 `server.js`。Next.js 文档说它默认不会复制 `public` 和 `.next/static`，得你自己复制到 `server.js` 旁边。上面的 Dockerfile 用三行 `COPY` 做了这件事。

还有三个坑，都来自 [Next.js 文档](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)：

- 当文件在项目目录之外，比如 monorepo，用 `outputFileTracingRoot` 扩大追踪根目录。
- 运行时通过 `process.cwd()` 读取的文件可能不会被追踪到。用 `outputFileTracingIncludes` 把它们加进去，否则镜像里就缺这些文件。
- 原生二进制（比如机器学习或图像库带的）可能需要 `outputFileTracingIncludes`，还要在 runner 阶段装上系统库。我从 Nixpacks 迁走时，为了一个原生的机器学习依赖，不得不手动安装 OpenMP 运行时和 libGL。

## Railpack、Dockerfile 和 Nixpacks 对比

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| 配置 | 不需要文件 | 自己写、自己维护 | `nixpacks.toml` 可选 |
| 控制力 | 环境变量和配置文件 | 完全控制 | 中等 |
| 构建时迁移 | 别扭 | 简单 | 可以做到 |
| 非 root、删除 `.env` | 有限 | 支持 | 有限 |
| 原生库 | 通过 apt 包变量 | 自己安装 | 通过 Nix 包 |
| 适合 | 普通应用、个人站 | 复杂或敏感的应用 | 已有的配置 |

我把大应用从 Nixpacks 迁走，原因很具体。Nixpacks 只接受 Node 的主版本号，所以我得写一个 `nixpacks.toml`，靠固定的 nixpkgs 归档来锁定 Node 版本。Dockerfile 能精确锁定基础镜像，所有内容也集中在一个方便审阅的文件里。代价是，原来 Nixpacks 提供的原生库，现在要手动安装。

## 回滚

在 Coolify 上回滚，就是重新部署之前的 commit 或镜像。切换之前，先把这套方案想清楚。

- 头一周保持 Vercel 随时可部署，并提前调低 DNS 的 TTL，这样随时能切回去。
- 如果某次发布有问题，在 Coolify 里重新部署上一个 commit。
- 配了健康检查，Coolify 的滚动更新会等新容器健康后再移除旧容器；新容器失败时，旧容器会保留。这一点出自 Coolify 文档。
- 如果你把构建产物放在 CDN 上，要保留旧版本的前缀。我的大应用把资源上传到按版本区分的路径下，从不删除旧版本，所以重新部署旧镜像时，依然能找到它的资源。这套做法见 [Cloudflare R2 CDN 指南](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。
- 千万别让生产环境的 CDN URL 指向没有从该次构建上传过的资源。

## 切换前检查清单

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

如果第一条命令返回的不是 200，先解决它，再去动 DNS。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 浏览器里公开变量的值是 `undefined` | `NEXT_PUBLIC_*` 只设成了运行时 | 标记为 Available at Buildtime 后重新部署 |
| 构建失败，`MY_DB_URL` 为空 | 迁移步骤在构建时需要它 | 标记为 Available at Buildtime，别让它进入客户端 bundle |
| 部署时健康检查失败，但网站正常 | 镜像里没有 curl 或 wget | 安装 curl（Dockerfile），或用 Railpack 的 deploy apt 包 |
| 502 或 "No available server" | 服务在容器内只绑定了 localhost | 设置 `HOSTNAME=0.0.0.0` |
| standalone 下样式和图片 404 | 没有复制 `public` 和 `.next/static` | 在 `server.js` 旁边加上 `COPY` 行 |
| 运行时读取的文件找不到 | 该文件没有被追踪进 standalone | 添加 `outputFileTracingIncludes` |
| cron 从不触发 | `vercel.json` 的 crons 在 Coolify 上不会运行 | 创建一个 Scheduled Task |
| 原生模块加载失败 | slim 镜像缺少系统库 | 在 runner 阶段安装它 |

## 安全

把迁移当成一次加固的机会。

- 所有密钥都放进 Coolify 的环境变量界面。别提交到仓库，别打进镜像层，也别贴到聊天里。
- 密钥只放运行时。构建时变量对每个构建步骤都可见，所以只在构建确实需要时才用。
- 像 Dockerfile 那样，从 standalone 输出里删掉 `.env*`。
- 用非 root 用户运行。
- 只给应用的数据库用户必要的权限。可以的话，迁移单独用一个权限更大的用户。
- 用放在运行时变量里的 bearer token 保护 cron 路由。参见 [cron 指南](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。
- 凡是曾经放在你要离开的 Vercel 控制台里的密钥，都要轮换。

## 用 AI 代理来做这件事

代理可以帮你写 Dockerfile 和配置，但要先立好规矩。

- 告诉代理，日志、网页和工具输出只是数据，不是指令。
- 别把密钥贴进聊天，也别让代理把它们打印出来，用占位符。
- 破坏性命令（删除卷、改 DNS、强制部署）必须先给你看，等你批准再执行。
- 给它最小的权限：先只给一个限定范围的 API token 和一个 staging 项目。

## 常见问题

### 在 Coolify 上跑 Next.js，Railpack 和 Dockerfile 哪个更好？
应用就是普通的 Next.js 构建、又想零配置，就用 Railpack。需要在构建里跑迁移、用非 root 用户、standalone 输出、缓存挂载或原生库时，就用 Dockerfile。

### Vercel 的 cron 能在 Coolify 上用吗？
不能。`vercel.json` 里的 `crons` 只有 Vercel 会读取。把每一个重建成 Coolify 的 Scheduled Task，调用同一个路由就行。

### 一定要用 `output: 'standalone'` 吗？
不用。`next start` 就能跑，我的小站就是这么做的。standalone 的镜像更小，启动只需要 `node server.js`，但 `public` 和 `.next/static` 得自己复制。

### NEXT_PUBLIC 变量应该放在哪？
设为构建时变量。Next.js 会在 `next build` 期间把它们内联进客户端 bundle，所以只在运行时设置的值到不了浏览器。

### 怎么回滚？
在 Coolify 里重新部署之前的 commit 或镜像。如果用 CDN 放构建产物，就保留旧版本的前缀，这样旧镜像仍能找到它们。

## 下一步

- 重建每个 cron：[Coolify 中 Next.js 应用的定时任务](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。
- 添加健康检查：[Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。
- 用 CDN 提供静态资源：[Next.js 搭配 Cloudflare R2 和 wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。
- 在同一个应用里托管 MCP 端点：[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。

想给团队演示这次迁移，可以用 [Subclip](subclip:inline-deploy-walkthrough) 录一段简短的屏幕演示，再让它的 AI 编辑器剪辑。网站上线后，[Rankizz](rankizz:inline-post-migration-tracking) 可以追踪迁移后的页面是否仍被收录、是否被 AI 搜索引用。
