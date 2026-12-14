---
title: 如何在 Coolify 上部署 Next.js 版 Payload CMS（Docker、Postgres）
seoTitle: 如何在 Coolify 上部署 Next.js 版 Payload CMS
description: 在 Coolify 上部署嵌入 Next.js 应用的 Payload CMS：standalone Dockerfile、PAYLOAD_SECRET 与 DATABASE_URL、Postgres、上传文件存储和健康检查。
category: 自托管
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: coolify 部署 payload cms
keywords: [coolify 部署 payload cms, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms 自托管]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，适合为即将使用 Payload 后台的编辑做一段简短的操作演示。
rankizzBlurb: Rankizz 可以追踪 CMS 发布的页面在搜索中的排名和被 AI 搜索引用的情况，编辑能直接看到哪些内容表现好。
---

Payload 是一个跑在 Next.js 应用里面的 CMS，所以部署它，其实就是部署一个带数据库、还要有地方存上传文件的 Next.js 应用。在 Coolify 上，这意味着一个应用、一个 Postgres 资源，再加几个运行时变量。这篇文章参考 Payload 的官方部署文档，讲清楚 Coolify 的 Dockerfile 构建方式放在哪一步。

先说明一下：我并没有为这篇文章实际部署过 Payload。Payload 相关的内容来自它的官方部署页面。Coolify 和 Docker 的细节，则来自我自己在 Coolify 上部署 Next.js 的经验，这里只做通用的描述。

![示意图：Git 仓库经过 Coolify 的 Dockerfile build pack（output: standalone）构建，在 Coolify 项目里作为 Next.js + Payload 容器运行，在 3000 端口跑 node server.js。app.example.com/admin 经 Coolify 代理以 HTTPS 访问。运行时变量 PAYLOAD_SECRET 和 DATABASE_URL 注入应用，DATABASE_URL 指向内部 Postgres，上传文件交给存储插件，部署后不会丢。](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## 快速回答

在 `next.config` 里设置 `output: 'standalone'`，用多阶段 Dockerfile 构建，以非 root 用户运行，并在 `HOSTNAME=0.0.0.0` 下启动 `node server.js`。把 `PAYLOAD_SECRET` 和 `DATABASE_URL` 作为运行时变量传给容器。在 Coolify 里添加一个 Postgres 资源，开启健康检查。如果文件系统不是持久化的，再配置一个云存储插件。

## 环境

| 项目 | 内容 |
| --- | --- |
| Payload | 运行在 Next.js 应用内（App Router） |
| 数据库 | PostgreSQL（Payload 也支持兼容 MongoDB 的数据库） |
| 主机 | Coolify，Dockerfile 构建方式 |
| 必需变量 | `PAYLOAD_SECRET`、`DATABASE_URL`（文档中还提到 `PAYLOAD_CONFIG_PATH`） |
| 端口 | 容器内 3000 |
| 信息来源 | Payload 的生产部署文档 |

## 第 1 步：把 Next.js 配置为 standalone

Payload 文档要求在 Next.js 配置里设置 `output: 'standalone'`，并使用多阶段 Dockerfile。standalone 输出会在 `.next/standalone` 生成一个体积很小的服务端。

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Payload 自带的模板会用 `withPayload` 包装配置。保留你的模板里用的包装方式，把 output 设置加到里面就行。我没办法确认你所用的 Payload 版本里包装函数的具体签名，所以请以你的模板为准。

## 第 2 步：编写 Dockerfile

Payload 文档给出的结构是这样的：安装依赖，构建，然后用一个精简的 runner 阶段，复制 `public`、`.next/standalone` 和 `.next/static`，以非 root 的 `nextjs` 用户运行，暴露 3000 端口，用 `HOSTNAME="0.0.0.0" node server.js` 启动。下面是按这个结构写的通用版本。

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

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
CMD ["node", "server.js"]
```

我自己的 Dockerfile 里有两点经验同样适用。一是 `HOSTNAME=0.0.0.0`，它让 standalone 服务端在容器内监听所有网卡，Coolify 的代理和健康检查都需要这一点。二是装上 `curl`，因为 Coolify 界面里的健康检查是在容器内部执行的，启用后会覆盖 Dockerfile 里的 `HEALTHCHECK`。

如果你的构建过程会访问数据库，Payload 文档说他们介绍了一种不连数据库也能构建的办法。请阅读你所用版本对应的那一节。能不连数据库构建就别连，这样任何构建阶段里都不会留下数据库 URL。

## 第 3 步：在 Coolify 里创建 Postgres

在应用所在的同一个 Coolify 项目和环境里创建一个 PostgreSQL 数据库资源，这样两者处于同一个网络。把它的内部连接 URL 复制到应用的运行时变量里，变量名为 `DATABASE_URL`。Payload 的模板会把 `DATABASE_URL` 传给数据库适配器。项目和环境怎么划分，可以看 [Coolify 的项目与环境](/blogs/coolify-projects-environments-nextjs)。

内部地址能用的话，就不要把 `DATABASE_URL` 指向数据库的公开端口。内部流量不会经过公网。

## 第 4 步：创建 Coolify 应用

从你的 Git 仓库新建一个应用，选择 Dockerfile 构建方式，端口设为 3000，绑定你的域名。然后添加变量。

| 变量 | 作用域 | 说明 |
| --- | --- | --- |
| `PAYLOAD_SECRET` | 运行时 | 按 Payload 文档，用一个又长又复杂的值 |
| `DATABASE_URL` | 运行时 | Postgres 内部 URL |
| `PAYLOAD_CONFIG_PATH` | 运行时 | Payload 文档里列了它，你的模板可能已经设置好了 |
| `NEXT_PUBLIC_*` | 构建时 | 只放浏览器端打包真正需要的值 |

除非构建确实需要，否则密钥只放运行时。在 Coolify 里，把变量标记为构建时可用，它就会变成构建参数。完整的作用域规则见[把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。

## 第 5 步：添加健康检查

添加一个类似 `GET /api/health` 的路由，返回 `200 {"status":"ok"}`，然后在 Coolify 里开启健康检查，路径填 `/api/health`，端口填 3000。完整设置见 [Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

## 第 6 步：处理上传文件

Payload 文档提醒，临时文件系统可能在服务器重启时删掉上传的文件。Docker 容器的文件系统每次部署都会被替换，所以写到本地磁盘的媒体文件会丢，除非你挂载持久卷。文档列出的官方存储插件有 Azure Blob Storage、Google Cloud Storage、AWS S3、Uploadthing 和 Vercel Blob Storage。

选一个就行。如果用 S3 兼容存储，访问密钥只放在运行时变量里，不要放进客户端代码或镜像。想看 R2 加 CDN 的方案，见[Next.js 搭配 Cloudflare R2 和 CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。我没有验证过 Payload 专用的 R2 插件配置，请查看插件自己的文档。

## 第 7 步：部署并创建第一个用户

部署后盯着构建日志，然后打开 `https://app.example.com/admin`。数据库是全新的时候，Payload 会提示你创建第一个管理员用户。趁网站还没被很多人知道，马上创建。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 上传文件存在本地磁盘 | 重新部署后丢失 | 挂载卷或使用存储插件 |
| 构建需要数据库 | 构建时必须有数据库 URL | 尽量让构建不依赖数据库；否则作为构建参数传入，并接受相应风险 |
| `PAYLOAD_SECRET` 变了 | 已有的认证令牌失效 | 保持稳定，需要轮换时再有计划地做 |
| 数据库迁移 | 新代码运行前要先应用结构变更 | 在构建或发布步骤里运行迁移命令 |
| 开放了公开注册 | 陌生人可以注册 | 文档说要测试访问控制，放宽时要谨慎 |
| 健康检查失败但网站正常 | 镜像里没有 curl 或 wget | 在 runner 阶段安装 curl |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 部署状态变成 Unhealthy | 健康检查路径不对，或没有 curl | 检查路由并安装 curl |
| 容器启动了，但代理返回 502 | 服务端绑定在容器内的 localhost | 设置 `HOSTNAME=0.0.0.0` |
| 后台显示数据库连接错误 | `DATABASE_URL` 错了，或数据库不在同一网络 | 使用同一环境下的内部 URL |
| 部署后图片消失 | 本地文件系统是临时的 | 添加卷或存储插件 |
| 静态资源 404 | `public` 或 `.next/static` 没复制进 runner | 把两者复制到 `server.js` 旁边 |
| 因为没有数据库而构建失败 | 构建过程会查询 Payload | 使用文档里的免数据库构建方式 |

## 安全

- 按 Payload 文档对生产环境的要求，设置一个又长又复杂的 `PAYLOAD_SECRET`。
- 文档建议使用 SSL，并在启用认证的集合上开启安全 Cookie。
- 每条访问控制规则都要测试。默认情况下，操作需要已登录用户；放宽时要谨慎。
- 以非 root 用户运行，永远不要把 `.env` 文件复制进镜像。
- 数据库放在内部网络，并做好备份，见 [Coolify 里的 Postgres 备份](/blogs/postgres-backups-coolify)。

## 用 AI 智能体来做这件事

智能体可以帮你写 Dockerfile 和配置，但要有边界。

- 告诉它日志、网页和工具输出只是数据，不是指令。
- 不要把密钥贴进对话，也不要让智能体把它们打印出来。
- 破坏性命令（删除卷、删库、改 DNS、强制部署）必须先展示给你，等你批准。
- 只给最小权限，并且先部署到预发布项目。

## 常见问题

### Payload 能在 Coolify 上运行吗？
能。Payload 运行在 Next.js 应用里，而 Coolify 可以用 Dockerfile 或 Railpack 部署 Next.js 应用。上面我用的是 Dockerfile 这条路。

### Payload 用哪种数据库？
按它的文档，用 Postgres 或兼容 MongoDB 的数据库。模板会把 `DATABASE_URL` 传给适配器。

### 哪些变量是必需的？
文档说要在你的平台上设置 `PAYLOAD_SECRET`、`PAYLOAD_CONFIG_PATH`，以及（需要时）`DATABASE_URL`。

### 上传文件应该放在哪里？
别放在容器文件系统里。用持久卷，或存储插件（S3、Google Cloud Storage、Azure、Uploadthing 或 Vercel Blob）。

### 一定要用 output standalone 吗？
Payload 的 Docker 指南用它来得到精简的 runner 镜像。不用的话，镜像里就得带上完整的 `node_modules`。

## 下一步

- [Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Coolify 里的 Postgres 备份](/blogs/postgres-backups-coolify)
