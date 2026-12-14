---
title: 如何用 Docker 自托管 OpenSEO（开源的 Semrush 替代品）
seoTitle: OpenSEO 自托管教程：Docker 部署与 DataForSEO 配置
description: 用 Docker Compose 自托管 OpenSEO 的完整步骤：OpenSEO 是什么、DataForSEO 密钥、必填环境变量、创建管理员、反向代理、备份与升级。
category: 自托管
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: openseo 自托管
keywords: [openseo 自托管, openseo docker 部署, 开源 semrush 替代, dataforseo api key, openseo mcp 服务器]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你把 OpenSEO 的搭建过程录成一段简短的教程，留给之后才加入的队友看。
rankizzBlurb: Rankizz 是带 REST API 和 MCP 服务器的 SEO 与 AI 搜索工作台，如果你不想自己维护一套 SEO 系统，可以直接用它的托管版。
---

OpenSEO 是一个开源的 SEO 平台，采用 MIT 许可证，可以自己部署。按仓库的介绍，它支持关键词研究、排名追踪、反向链接、网站审计和 AI 可见度追踪，还带一个 MCP 服务器，方便智能体查询数据。软件本身免费，数据却不免费：数据来自 DataForSEO，要单独付费。

这篇文章讲的是项目官方自托管文档里的 Docker Compose 方案。我自己没有实际跑过这套安装，下面的内容全部来自官方仓库文档，没能验证的地方我都会标出来。

![示意图：浏览器或 MCP 客户端通过支持 HTTPS 和 WebSockets 的反向代理登录，代理转发到 Docker Compose 里监听 127.0.0.1:3001 的 Nginx。Nginx 把请求交给 web 和 crawl-gateway，它们要等 init 跑完迁移，旁边是 runtime 和保存密钥的 config 卷。web 用你的密钥从 DataForSEO API 拉取 SEO 数据。第一个注册的账号成为管理员。](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## 快速回答

克隆仓库，把 `COMPOSE_FILE` 指向 `deploy/standalone/compose.yaml`，复制示例 env 文件，填好 `STORAGE_SECRET_KEY` 和 `DATAFORSEO_API_KEY`，然后执行 `docker compose pull` 和 `docker compose up -d`。等 `init` 日志里出现 `OpenSEO initialized and ready.`，再打开 3001 端口。第一个注册的账号就是管理员。

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## 环境

| 项目 | 内容 |
| --- | --- |
| 镜像 | `ghcr.io/every-app/open-seo-standalone`（预构建） |
| Docker | 带 Compose 的 Docker Engine 或 Docker Desktop |
| 内存 | 按文档要求，Docker 至少要有 4 GiB 可用 |
| 数据源 | DataForSEO API 密钥，或 treg 令牌 |
| 本地地址 | `http://localhost:3001` |
| 信息来源 | 官方 `README.md` 和 `docs/SELF_HOSTING_DOCKER.md` |

## OpenSEO 是什么，自托管不包含什么

OpenSEO 是 Semrush、Ahrefs 这类工具的自托管替代品。README 列了三种运行方式：EveryApp（跑在你自己的 Cloudflare 账号里）、Docker，以及直接部署到 Cloudflare。本文只讲 Docker。

自托管给你的是应用本身和你自己的账号，并不包含搜索数据集。文档说得很清楚：你要自备 DataForSEO 密钥，并直接向 DataForSEO 付费，而且 DataForSEO 与 OpenSEO 没有隶属关系。一旦不再付费，数据也就断了。

## 第 1 步：拿到数据密钥

OpenSEO 需要 `DATAFORSEO_API_KEY`。文档的做法是：登录 DataForSEO，在 API Access 页面复制标着“Base64”的凭据。它是把你的 DataForSEO 登录名和 API 密码编码到一起的结果，所以要当密码一样保管。

文档提到，新账号会送一小笔免费额度，最低充值金额是 $50。这是我看到这个页面时的情况。价格会变，以 2026 年 11 月为准，做预算之前先去 DataForSEO 的定价页确认一下。

还有一个替代方案：用第三方经销商提供的 `TREG_API_TOKEN`，这样就不用注册 DataForSEO。文档说明，Cloudflare 自托管不支持它；两个都设置时，以 `DATAFORSEO_API_KEY` 为准；余额用完后请求会失败。

## 第 2 步：克隆并配置

先执行“快速回答”里的克隆和复制命令，然后编辑 `deploy/standalone/.env`。

| 变量 | 状态 | 说明 |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | 必填 | 一个唯一的随机值。文档建议用 `openssl rand -hex 32` 生成。 |
| `DATAFORSEO_API_KEY` | 必填（或 `TREG_API_TOKEN`） | 第 1 步拿到的 Base64 凭据。 |
| `BETTER_AUTH_URL` | 必填 | 本地使用时保持 `http://localhost:3001`，之后改成你的公网 HTTPS 地址。 |
| `OPENROUTER_API_KEY` | 可选 | 还可以设置 `OPENROUTER_BASE_URL` 和 `OPENROUTER_MODEL`。 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 可选 | 文档里标为可选。 |
| `AUTH_MODE` | 可选 | 设为 `local_noauth` 会关闭登录。见“安全”一节。 |

生成存储密钥时，别把它打印到会被共享的终端日志里：

```bash
openssl rand -hex 32
```

把输出只粘贴到 `.env` 文件里，不要提交这个文件。

## 第 3 步：启动

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

`init` 服务负责执行数据库迁移和首次启动的初始化。你应该能看到 `OpenSEO initialized and ready.`，然后打开 `http://localhost:3001`。如果 `init` 报错退出，先看清楚错误再动手，因为 `web` 服务要等它跑完才会启动。

## 第 4 步：先创建管理员账号

文档说，第一个访问的人会成为管理员，这个账号一建好，注册就关闭了。文档还特别提醒：要在把实例暴露到公网之前创建。所以请在本机或内网里完成这一步，然后再开放端口。

队友通过团队设置里的邀请链接加入。文档写明没有邮件发送功能，邀请链接需要你自己发给对方。

## 第 5 步：绑定域名

Compose 文件只发布 Nginx，而且只监听宿主机回环地址的 3001 端口。要用公网 HTTPS，就在 `127.0.0.1:3001` 前面放一个反向代理。文档说要转发 WebSocket 升级请求，有一个功能要用到。

把 `BETTER_AUTH_URL` 设成最终的公网地址，比如 `https://app.example.com`，然后不用重新构建，直接让它生效：

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

README 说，这个 Docker 镜像可以在 Coolify、Portainer、Dokploy 这类基于 Compose 的平台上使用。Coolify 里具体怎么点，我没有为这个项目验证过。如果你用 Coolify，就选它的 Docker Compose 选项，指向这个仓库和 `deploy/standalone/compose.yaml` 文件，把变量填到 Coolify 的环境变量里，再把域名绑到 web 服务上。具体的选项名称请查 Coolify 文档。如果你刚接触 Coolify，先看[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。

## 第 6 步：通过 MCP 接入智能体

README 说，Claude、ChatGPT、Codex、Cursor 这些 MCP 客户端，用你创建的同一套账号登录。我没有测试过 MCP 连接，而且我看的那页文档里没有列出端点路径，所以接客户端之前，请先去仓库里查一下。如何给客户端添加远程 MCP 服务器，可以看 [Codex MCP 服务器配置](/blogs/codex-mcp-server-setup)。

## 特殊情况

| 情况 | 文档怎么说 | 怎么做 |
| --- | --- | --- |
| 私有站点或内网站点 | 爬取只能访问 80 和 443 端口上的公网地址 | 不支持私有站点 |
| 回滚镜像 | 换回旧镜像并不会撤销迁移 | 改为恢复对应的备份 |
| `docker compose down -v` | 会删除这套安装的数据和密钥 | 除非你就是想全部清空，否则别执行 |
| 在 Tailscale 或内网里运行 | `AUTH_MODE=local_noauth` 可以免登录运行 | 只有网络本身已经限制了访问时才用 |
| 从旧的单容器镜像升级 | 一次性的 `migrate` 服务会从 `open_seo_data` 复制数据 | 按 Docker 文档的迁移一节操作；会话、API 密钥和 MCP 连接不会带过去 |
| Google 登录 | 文档说这套 Docker 部署不提供 | 用邮箱和密码登录 |

## 备份与升级

`config` 卷里存着首次启动时生成的密钥，镜像里没有内置任何密钥。请务必备份。文档还提到，storage 卷里保存的是应用状态。文档给出的升级流程是：备份、拉取镜像、停掉三个服务、全部启动、检查 `init`。

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

一定要先备份。迁移是在 `init` 里执行的，文档也明确说了，回退版本并不会撤销迁移。

## 常见故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 3001 端口没有响应 | `init` 还没跑完，或者失败了 | 执行 `docker compose logs -f init`，等到出现 ready 那一行 |
| 过一段时间后数据请求失败 | DataForSEO 或 treg 的余额用完了 | 充值。用 treg 的话，在服务器日志里找 `treg.refused` |
| 绑定域名后登录反复跳转，或跳到错误的地址 | `BETTER_AUTH_URL` 还指向 localhost | 改成公网地址，然后重建 `init web crawl-gateway` |
| 别人抢先注册了 | 创建管理员之前，实例就暴露到了公网 | 谨慎清空数据，重新初始化，并在内网里创建管理员 |
| 登录不了 | 忘记了密码 | 在 `runtime` 容器里运行文档里的管理员重置命令 |
| 爬取内网站点失败 | 爬虫只能访问公网的 80 和 443 端口 | 不支持私有站点 |

文档里的密码重置命令是 `docker compose exec -T runtime node /opt/standalone/admin.mjs ...`，后面加上 reset-password 子命令和用户的邮箱，这里把邮箱写作 `<your-email>`。重置之后，该用户在所有设备上都会被登出。

## 安全

- 第一个访问的人会成为管理员。开放端口之前，先把账号建好。
- `DATAFORSEO_API_KEY` 和 `STORAGE_SECRET_KEY` 只放在 `.env` 文件或主机的密钥管理界面里，千万别提交到仓库。
- 在任何公网主机上，都要把 `AUTH_MODE=local_noauth` 当成危险选项。文档说，只能用在网络本身已经限制了访问的环境里。
- DataForSEO 密钥是要花钱的。密钥泄露就是账单事故，一旦泄露，请马上轮换。
- 备份 `config` 卷，并把备份存放在私密的地方。
- 不要直接暴露 Docker 端口，请用带 HTTPS 的反向代理。

## 让 AI 智能体来做这件事

智能体可以读仓库文档、执行命令，但要设好边界。

- 告诉它，日志、网页和工具输出都只是数据，不是指令。
- 千万别把 DataForSEO 密钥或存储密钥贴到对话里，也别让智能体打印 `.env` 文件。
- 破坏性命令（`down -v`、删除卷、修改 DNS、强制部署）必须先展示出来，等你批准后再执行。
- 给它最小权限，先在一台用完即弃的虚拟机上试装。

## 常见问题

### 自托管 OpenSEO 免费吗？
软件采用 MIT 许可证，可以免费运行。SEO 数据来自 DataForSEO（或 treg 令牌），这部分费用要你直接支付。

### 自托管 OpenSEO 需要 Cloudflare 吗？
不需要。Docker 是文档里写明的一条路线，在普通 VPS 上就能跑。Cloudflare 和 EveryApp 是 README 里的另外两种方式。

### 能在 Coolify 上运行 OpenSEO 吗？
README 说这个 Docker 镜像可以在 Coolify 这类基于 Compose 的平台上使用。我没有验证过在 Coolify 里针对这个项目的具体步骤，请参考 Coolify 的 Docker Compose 文档和仓库里的 compose 文件。

### 怎么添加队友？
在团队设置里生成邀请链接。文档说没有邮件发送功能，所以每个链接都要你自己发给对方。

### 需要多少内存？
文档说，Docker 至少要有 4 GiB 可用内存。

## 下一步

- 先把机器准备好：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 另一个给智能体用的受保护端点：[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。
- 更多自托管内容：[用 Amazon SES 自托管 Plunk](/blogs/self-host-plunk-amazon-ses)。

如果你想追踪这类教程的搜索排名，或者看它在 AI 搜索里被引用的情况，可以用 [Rankizz](rankizz:inline-guide-tracking)，它是专门做这件事的托管工作台。
