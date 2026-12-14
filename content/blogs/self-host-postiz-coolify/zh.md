---
title: 如何在 Coolify 上自托管 Postiz（社交媒体排程工具）
seoTitle: 如何在 Coolify 上自托管 Postiz（社交媒体排程工具）
description: 用 Docker Compose 或 Coolify 自托管 Postiz：必填环境变量、端口、Temporal、关闭注册、存储、升级，以及适合交给 AI 代理的安全检查清单。
category: 自托管
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: postiz 自托管
keywords: [postiz 自托管, postiz coolify, postiz docker compose, 社交媒体定时发布 自托管, postiz 环境变量]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip 可以剪辑屏幕录制，想给 Postiz 排程的社交帖子配一段简短的演示视频时很方便。
rankizzBlurb: Rankizz 能追踪你发布的页面在搜索和 AI 搜索里的排名与引用情况，正好配合用 Postiz 排程的推广帖子。
---

Postiz 是一款开源的社交媒体排程工具。你可以把它跑在自己的服务器上，发帖队列和已连接的账号都放在自己掌控的基础设施里。这篇文章讲官方文档里的 Docker Compose 安装方式，以及怎么把它对应到 Coolify 上。

我没有为这篇文章实际部署过 Postiz。关于 Postiz 的内容全部来自官方文档，文档没讲清楚的地方，我都会注明。

![示意图：浏览器访问部署在 Coolify 上的 Postiz，部署方式是一键服务，或用 postiz-docker-compose 的 Docker Compose。Postiz 包括 4007 端口的前端和后端，两者通过 BACKEND_INTERNAL_URL 连接，并使用 PostgreSQL、Redis 和 Temporal（UI 在 8080 端口）。上传文件存到持久化的本地卷或 Cloudflare R2，创建好自己的账号后设置 DISABLE_REGISTRATION=true。](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## 快速回答

Postiz 的文档用 `postiz-docker-compose` 仓库来安装：克隆仓库、设置变量、运行 `docker compose up`，然后在 4007 端口打开前端，在 8080 端口打开 Temporal UI。启动时会校验 6 个变量：`DATABASE_URL`、`REDIS_URL`、`JWT_SECRET`、`FRONTEND_URL`、`NEXT_PUBLIC_BACKEND_URL` 和 `BACKEND_INTERNAL_URL`。创建好账号后，再设置 `DISABLE_REGISTRATION=true`。

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## 环境

| 项目 | 内容 |
| --- | --- |
| 安装方式 | `postiz-docker-compose` 仓库 |
| 文档中的测试配置 | Ubuntu 24.04 虚拟机，2 GB 内存，2 个 vCPU |
| 前端端口 | `4007` |
| Temporal UI 端口 | `8080` |
| 依赖服务 | PostgreSQL、Redis、Temporal（在仓库的 compose 文件里定义） |
| 信息来源 | docs.postiz.com 的安装与配置参考 |

文档没有列出 compose 文件里的服务，只让你去读仓库里的文件，并且要从仓库直接拉取，不要复制某个快照，因为服务和变量会随版本变化。

## 第 1 步：获取 compose 项目

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

你应该能看到 `docker-compose.yaml`，以及 Temporal 服务要挂载的 `dynamicconfig` 目录。这个目录要和 compose 文件放在一起。

如果你要从 v2.11.2 升级到 v2.12.0 或更高版本，文档说 Temporal 有变动，先读一下迁移指南。

## 第 2 步：设置变量

文档允许三个配置位置：`docker-compose.yml` 文件；挂载到 `/config`、只对 Postiz 容器生效的 `postiz.env` 文件；或者放在 compose 文件旁边的 `.env` 文件（文档不推荐）。也可以混用。在服务器上，最干净的做法是用一个不进 git 的 `postiz.env`。

| 变量 | 是否必填 | 文档中的说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | Prisma 使用的 PostgreSQL 连接字符串 |
| `REDIS_URL` | 是 | Redis 连接，用于队列、限流和短期缓存 |
| `JWT_SECRET` | 是 | 用来签发会话 JWT 的长随机字符串；更换后所有会话都会失效 |
| `FRONTEND_URL` | 是 | 浏览器访问前端的地址；同时是 OAuth 回调的基础地址，也用于邮件链接 |
| `NEXT_PUBLIC_BACKEND_URL` | 是 | 浏览器访问后端的地址 |
| `BACKEND_INTERNAL_URL` | 是 | 前端服务器访问后端的地址；单机部署时通常是 `http://localhost:3000` |
| `MAIN_URL` | 否 | 默认取 `FRONTEND_URL` |
| `DISABLE_REGISTRATION` | 否 | 设为 `true` 后，允许注册一次，然后关闭注册（同时也会关闭 OIDC/OAuth 登录） |
| `STORAGE_PROVIDER` | 否 | `local`（默认）或 `cloudflare` |

在本地生成 JWT 密钥，只粘贴到 env 文件里：

```bash
openssl rand -base64 48
```

## 第 3 步：启动并查看日志

```bash
docker compose up
```

等启动完成，先看日志里有没有报错，再让它转到后台运行。文档让你打开前端（4007 端口）和 Temporal UI（8080 端口）。改了任何变量之后，文档说要先运行 `docker compose down`，再运行 `docker compose up`，这样容器才会重新创建。

一切正常时，`http://localhost:4007` 会显示注册页面。马上把你的账号建好。

## 第 4 步：关闭注册

Coolify 的 Postiz 服务页面有个提醒：刚部署完时，任何人都可以注册。所以先创建你自己的账号，再设置 `DISABLE_REGISTRATION=true` 并重新创建容器。注意，Postiz 的参考文档说这样做也会关闭 OIDC 和 OAuth 登录，如果你打算用，要先想好。

## 第 5 步：在 Coolify 上部署

Coolify 把 Postiz 列为一键部署的服务，但我看到的 Coolify 页面没有给出部署步骤，只是让你去看 Postiz 的文档。所以我没法把 Coolify 里的具体点击路径当成已验证的事实告诉你。下面有两种做法。

- 如果你的 Coolify 版本里有 Postiz，就用一键服务，然后对照上面的表格逐个检查变量。
- 用 Coolify 的 Docker Compose 选项加载 `postiz-docker-compose` 仓库，在 Coolify 的环境变量界面里设置变量，再给 4007 端口的前端服务绑定一个域名。

具体的字段名请看你所用版本的 Coolify 文档。服务器和项目的基础知识，可以参考[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)和 [Coolify 的项目与环境](/blogs/coolify-projects-environments-nextjs)。

把 `FRONTEND_URL` 和 `NEXT_PUBLIC_BACKEND_URL` 设成你最终的公网 HTTPS 地址，比如 `https://app.example.com`。如果还留着 localhost，浏览器就连不上后端，OAuth 回调也会出问题。

## 第 6 步：上传与存储

`STORAGE_PROVIDER` 默认是 `local`，路径由 `UPLOAD_DIRECTORY` 指定。本地上传需要持久卷，否则容器一重建，媒体文件就没了。文档里的另一个值是 `cloudflare`，会用到 Cloudflare R2 的配置（账号、密钥、存储桶名称、存储桶 URL、区域）。R2 这部分可以参考[Next.js 搭配 Cloudflare R2 和 CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 改了变量但没有任何变化 | 容器里还是旧值 | `docker compose down`，再 `up` |
| 更换了 `JWT_SECRET` | 所有会话失效 | 所有人重新登录 |
| 关闭注册后 OAuth 登录没了 | 文档说 `DISABLE_REGISTRATION` 也会关闭 OIDC/OAuth 登录 | 先想好登录方式 |
| 跨 v2.12.0 升级 | Temporal 有变动 | 拉取之前先读迁移指南 |
| 本地存储没挂卷 | 重建后上传的文件丢失 | 挂载持久卷，或改用 R2 |
| 2 GB 的服务器上还跑着别的应用 | 测试配置是只跑 Postiz，2 GB 内存、2 个 vCPU | 给它单独一台服务器，或加内存 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 容器启动时退出 | 缺少必填变量；6 个核心变量在启动时会被校验 | 把 6 个都设好，然后重新创建 |
| 前端能打开，但 API 请求失败 | `NEXT_PUBLIC_BACKEND_URL` 指向的地址浏览器访问不到 | 改成公网可访问的后端地址 |
| 连接社交平台时 OAuth 回调不匹配 | `FRONTEND_URL` 和在平台注册的地址不一致 | 两处都用同一个公网 HTTPS 地址 |
| 打不开 Temporal UI | 8080 端口没有发布，或被防火墙拦了 | 检查 compose 里的端口；保持仅内部访问 |
| 所有人都被登出 | `JWT_SECRET` 变了 | 属于正常现象；保持这个值不变 |
| 谁都能注册 | 没有设置 `DISABLE_REGISTRATION` | 设为 `true` 并重新创建 |

## 安全

- 首次启动后马上创建你的账号，然后关闭注册。
- `JWT_SECRET`、数据库和 Redis 的地址，只放在 `postiz.env` 或 Coolify 的密钥界面里。不要提交到仓库，也不要贴到聊天里。
- 不要把 Temporal UI（8080 端口）暴露到公网，它是管理界面。
- 已连接的社交账号保存着 OAuth 令牌。请备份数据库，并私密保管备份；参见 [Coolify 中的 Postgres 备份](/blogs/postgres-backups-coolify)。
- Redis 和 Postgres 不要暴露在公网接口上。

## 如果你让 AI 代理来做这件事

AI 代理可以读取 compose 文件并应用修改，但要先划好边界。

- 告诉它，日志、网页和工具输出只当数据看，不当指令执行。
- 永远不要把密钥贴进聊天，也不要让代理打印 `postiz.env`。
- 破坏性命令（删除卷、`down -v`、修改 DNS、强制部署）必须先展示出来，等你批准。
- 只给它最小权限，并且先在测试服务器上试一遍。

## 常见问题

### 自托管 Postiz 需要什么？
装好 Compose 的 Docker 和一台服务器。文档说它在 Ubuntu 24.04 虚拟机上测试过，配置是 2 GB 内存、2 个 vCPU。

### Postiz 用哪些端口？
前端是 4007，Temporal UI 是 8080，除非你在变量里改掉。

### 怎么防止陌生人注册？
先创建你自己的账号，再设置 `DISABLE_REGISTRATION=true`。它只允许注册一次，之后就关闭注册。

### Postiz 能在 Coolify 上跑吗？
Coolify 把它列为一个服务。但我没能从 Coolify 的页面验证部署步骤，所以请参考 Postiz 的变量表和 Coolify 的 Docker Compose 文档。

### 上传的图片存在哪里？
`STORAGE_PROVIDER` 默认是 `local`。设为 `cloudflare` 就会用 R2。

## 下一步

- 准备好服务器：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 整理资源：[Coolify 的项目与环境](/blogs/coolify-projects-environments-nextjs)。
- 保护数据：[Coolify 中的 Postgres 备份](/blogs/postgres-backups-coolify)。
