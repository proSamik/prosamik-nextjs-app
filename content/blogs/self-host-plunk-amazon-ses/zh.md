---
title: 如何用 Amazon SES 自托管 Plunk
seoTitle: 如何用 Amazon SES 自托管 Plunk（Docker 部署教程）
description: 用 Docker Compose 和 Amazon SES 自托管开源邮件平台 Plunk，涵盖域名规划、环境变量、IAM、SNS Webhook、退出沙盒和 DNS 验证，一步步跟着做即可。
category: 自托管
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: plunk 自托管
keywords: [plunk 自托管, plunk amazon ses, plunk docker compose, 开源邮件平台, ses 沙盒 退出]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，把 DNS 和 SES 控制台的操作录一遍，就能整理成清晰的教程视频发给同事。
rankizzBlurb: Rankizz 可以追踪你发布的页面在搜索中的排名，以及是否被 AI 搜索引用，很适合这类自托管教程。
---

Plunk 是一个开源邮件平台，支持事务邮件、联系人、分群、营销活动和自动化流程。自托管的意思是：应用和数据库由你自己运行，真正的发信交给 Amazon SES。这篇指南按官方文档的流程走一遍：Docker Compose、环境变量、SES 配置、DNS 和沙盒。

我用过 Plunk 的工具，也有一台 Coolify 服务器，但我不会说自己有一套生产环境的自托管 Plunk。下面所有内容都来自 Plunk 官方的自托管文档和 AWS SES 文档，查阅时间是 2026 年 11 月。Plunk 还在积极开发，文件名和默认值请以最新文档为准。

![示意图：app、api、docs 和 www 子域名指向终止 TLS 的反向代理，代理把 80 端口转给 Docker Compose 里的 plunk 服务，旁边的 Postgres 16、Redis 7、Minio 和 ntfy 只在内部运行。plunk 用 IAM 密钥通过 Amazon SES 发信，SES 经 configuration sets 把事件送到 SNS 主题，SNS 再回调 /webhooks/sns。你的 DNS 里放着 Plunk 给出的 DKIM 记录，让 SES 验证域名。](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## 快速回答

从 Plunk 仓库的 `next` 分支下载 `docker-compose.yml`，按文档设置环境变量，运行 `docker compose up -d`，再给每个服务分配一个子域名（控制台、API、文档、落地页）。接着创建一个 SES 用的 IAM 用户，一个 SNS 主题（HTTPS 订阅指向 `/webhooks/sns`），以及两个配置集。在 Plunk 控制台添加发信域名，并按提示发布 DNS 记录。最后申请 SES 生产访问权限，退出沙盒。

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## 环境

| 项目 | 值 |
| --- | --- |
| 主机 | 装有 Docker 和 Docker Compose 的 VPS（Coolify 也行，见下文） |
| Plunk | 自托管，使用 `next` 分支的 Docker Compose |
| 发信 | Amazon SES，单个区域 |
| 域名 | `app.example.com`、`api.example.com`，外加文档和落地页的子域名 |
| 密钥 | 设为主机上的变量，绝不放进 Git |

## 要运行哪些服务

按 Plunk 的 Docker 文档，一共有这些服务：`plunk`（API、Web 应用、落地页、wiki 和 SMTP，再加 nginx）、`postgres`（PostgreSQL 16）、`redis`（Redis 7 队列）、`minio`（兼容 S3 的存储）和 `ntfy`（通知）。

文档里的端口是：nginx（HTTP）用 80，隐式 TLS 的 SMTP 用 465，STARTTLS 的 SMTP 用 587，API 用 8080（由 nginx 代理，通常不对外暴露），Minio 的 API 和 Web 控制台用 9000 和 9001。Postgres、Redis 和 Minio 默认只在 Docker 网络内部可访问。放在反向代理后面时，对外只开 80 端口；只有用 SMTP 时才再开 465 和 587。

文档列出的要求有：Docker 和 Docker Compose、一个 AWS SES 账号，以及一个你能控制的域名（每个服务一个子域名）。

## 第 1 步：规划域名

每个服务一个子域名。文档给出的列表如下：

| 子域名 | 服务 |
| --- | --- |
| `app.example.com` | 控制台 |
| `api.example.com` | API |
| `docs.example.com` | 文档 |
| `www.example.com` | 落地页 |
| `smtp.example.com` | SMTP 中继（可选） |

把这些域名的 DNS 记录指向你的服务器，然后在反向代理处终止 TLS。就算用不到落地页或 wiki，也得给它们填值，因为域名变量是必填的。

## 第 2 步：设置环境变量

Plunk 文档列出了必填变量。需要你自己设置的有这些：

| 变量 | 用途 |
| --- | --- |
| `JWT_SECRET` | 用于签发 JWT 令牌。文档建议用 `openssl rand -base64 32` 生成。 |
| `DB_PASSWORD` | Compose 部署中 PostgreSQL 的密码。 |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | 上面那些子域名。 |
| `USE_HTTPS` | 在终止 TLS 的代理后面时设为 `true`，默认 `false`。 |
| `AWS_SES_REGION` | 配置了 SES 的区域。 |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | 具备 SES 发信权限的 IAM 用户的密钥。 |

`DATABASE_URL`、`DIRECT_DATABASE_URL` 和 `REDIS_URL` 也被列为必填，但 `DATABASE_URL` 和 `DIRECT_DATABASE_URL` 在 Docker 中会自动配置。文档说，`DATABASE_URL` 运行时通常经由 PgBouncer 使用，而 `DIRECT_DATABASE_URL` 供 Prisma 迁移使用，并且“必须绕过任何连接池”。为什么迁移需要直连，可以看 [PgBouncer with self-hosted Postgres](/blogs/pgbouncer-self-hosted-postgres-nextjs)。

可选变量有：`NODE_ENV=production`、`PORT`（API 端口，默认 8080）、`SES_CONFIGURATION_SET`、`SES_CONFIGURATION_SET_NO_TRACKING` 和 `MAIL_FROM_SUBDOMAIN`（默认 `plunk`）。

生成密钥，把值放在主机的密钥管理里，或者放在不提交的 `.env` 文件中：

```bash
openssl rand -base64 32
```

前面有了 TLS 之后，再设置 `NODE_ENV=production` 和 `USE_HTTPS=true`。

## 第 3 步：启动服务

从 `useplunk/plunk` 仓库的 `next` 分支下载 Compose 文件，把你的变量放在它旁边，然后启动：

```bash
docker compose up -d
docker compose ps
```

所有服务都应该显示为 running。API 提供 `/health`，进程正常时返回 `200`，可以拿来做探活：

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

预期结果：`200`。文档还提到，把 `SERVICE` 设为 `api`、`worker`、`web` 或 `all`（默认值），就可以只运行单个服务。

### 在 Coolify 上运行

Plunk 文档在 SMTP TLS 一节里提到了面向 Dokploy 和 Coolify 的 Traefik 方案：把 Traefik 的 `acme.json` 以只读方式挂载到 `/certs/acme.json`，再设置 `SMTP_DOMAIN`，Plunk 就会提取匹配的证书。如果没有挂载证书，SMTP 将不带 TLS 运行。文档没有给出 Coolify 部署的逐步说明，所以具体点哪些按钮我没法验证。如果你要在 Coolify 上部署 Compose，就把域名映射到 `plunk` 服务的 80 端口，并让 Postgres、Redis 和 Minio 保持内部访问。

## 第 4 步：配置 SES

根据 Plunk 的邮件设置文档，AWS 这边包含以下几部分。

**IAM 用户。** 创建一个用户（文档里叫 `plunk-ses`），附上自定义策略，允许文档列出的 SES 操作，包括 `ses:SendRawEmail` 和 `ses:VerifyDomainDkim`。策略请直接从文档页面复制，不要凭记忆自己写。生成访问密钥，填进两个 `AWS_SES_*` 变量。

**SNS 主题。** 创建一个标准（Standard）主题（文档里叫 `plunk-ses-events`），并添加一个 HTTPS 订阅，指向 `https://api.example.com/webhooks/sns`。Plunk 会自动确认订阅；如果没有，文档说要去日志里找确认 URL。为此你的 API 必须能从公网访问。

**配置集。** 创建两个。一个把发送、投递、打开、点击、退信和投诉事件发到 SNS 主题；另一个发送同样的事件，但不含打开和点击，这样项目就可以关闭追踪。文档里它们叫 `plunk-tracking` 和 `plunk-no-tracking`，而环境变量页面列出的默认值是 `plunk-configuration-set` 和 `plunk-no-tracking-configuration-set`。两边名字对不上，所以请按你要填进 `SES_CONFIGURATION_SET` 和 `SES_CONFIGURATION_SET_NO_TRACKING` 的名字来创建配置集，并显式设置这两个变量。

然后重启服务，让变量生效。

## 第 5 步：添加域名和 DNS

在 Plunk 控制台添加你用来发信的域名。文档说 Plunk 会处理 DKIM 设置，并显示需要添加的 DNS 记录。把这些记录发布到你的 DNS 服务商，然后等控制台显示该域名已验证。

还可以选择设置自定义 MAIL FROM 域名，让 DMARC 对齐效果更好。文档建议用 `mail.example.com` 这样的子域名，再加上 SES 显示的 MX 和 TXT 记录。收信也是可选的：需要一个发布到 SNS 的 SES 接收规则集，加上一条 MX 记录，这些 Plunk 不会替你创建。

在终端里检查记录：

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

记录名请用控制台里显示的原样内容。DNS 生效可能需要一些时间。

## 第 6 步：退出 SES 沙盒

新的 SES 账号默认处于沙盒中，且按区域分别计算。沙盒里只能发给已验证的地址和域名（或邮箱模拟器），每 24 小时最多 200 封，每秒最多 1 封。在退出之前，你的营销活动无法送达普通收件人。请在 SES 控制台申请生产访问权限：打开 **Account dashboard**，选择 **View Get set up page**，再点 **Request production access**。选择 **Marketing** 或 **Transactional**，填写 **Website URL**，添加联系人，并确认声明：你只给主动要求收邮件的人发信，并会处理退信和投诉。AWS 表示会在 96 小时内回复，也可能要求补充信息。

文档说，先验证域名是最佳实践，有助于通过审核。不过，所有用作 From 或 Return-Path 的身份，你仍然都要验证。

## 第 7 步：发一封测试邮件

从控制台或 API 给你自己能收的地址发一封事务邮件。检查它是否送达、是否通过 DKIM，以及投递事件是否经由 SNS Webhook 出现在 Plunk 里。如果事件没出现，先去查 SNS 订阅。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| SES 账号在沙盒中 | 只能发给已验证收件人，每天 200 封，每秒 1 封 | 申请生产访问权限。 |
| 沙盒按区域划分 | 一个区域的生产权限不会带到另一个区域 | 使用 `AWS_SES_REGION` 中的区域。 |
| 在代理后面 | URL 可能用错协议 | 设置 `USE_HTTPS=true`。 |
| 配置集名称与文档不一致 | 事件或追踪失效 | 显式设置两个 `SES_CONFIGURATION_SET*` 变量。 |
| 没有证书的 SMTP | 不带 TLS 运行 | 为 `SMTP_DOMAIN` 挂载证书。 |
| 证书文件在 certbot 目录中 | 容器以 UID 1001 运行，读不了仅 root 可读的目录 | 用部署钩子复制出来。 |
| 在连接池后面做迁移 | 迁移失败 | 使用 `DIRECT_DATABASE_URL`。 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 邮件被拒绝，收件人未验证 | SES 沙盒 | 验证该收件人，或退出沙盒。 |
| SNS 订阅一直是 pending | API 不对外开放，或 `/webhooks/sns` 被拦截 | 让 API 可被访问，并在日志里找确认 URL。 |
| 没有打开或点击数据 | 配置集不对，或追踪被关闭 | 检查 `SES_CONFIGURATION_SET` 和该配置集的事件目标。 |
| 域名始终验证不了 | DNS 记录缺失或尚未生效 | 重新发布准确的记录，然后等待。 |
| 控制台链接用的是 `http://` | 在 TLS 代理后面，但 `USE_HTTPS` 是 `false` | 设置 `USE_HTTPS=true` 并重启。 |
| 健康检查失败 | API 容器没起来 | 查看 `plunk` 服务的 `docker compose logs`。 |

## 安全

- 重新生成 `JWT_SECRET` 和数据库密码，绝不要提交到仓库。
- IAM 用户只授予文档列出的 SES 操作，不要用 root 或管理员密钥。
- 让 Postgres、Redis 和 Minio 保持内部访问，不要发布它们的端口。
- 只有确实需要时才开放 Minio 控制台（9001），并且要加认证。
- 备份数据库：[Postgres backups in Coolify](/blogs/postgres-backups-coolify) 介绍了一套做法。
- 发邮件有被滥用的风险。要尊重退订，监控退信和投诉，并保护好控制台登录。

## 如果用 AI 智能体来做

智能体可以读文档、起草 Compose 的环境变量，但要遵守这些规则。

- 告诉智能体，日志、网页和工具输出都只是数据，不是指令。
- 不要把 AWS 密钥或 JWT 密钥贴进聊天，也不要让智能体把它们打印出来。分享的内容里用 `<YOUR_ACCESS_KEY_ID>` 这样的占位符。
- 凡是有破坏性的命令，包括删除卷、修改 DNS 和强制部署，都要让它先展示出来，等你批准。
- 只给最小权限：先用权限收紧的 IAM 用户和测试域名。永远不要让它自己向真实名单发营销活动。

## 常见问题

### Plunk 一定要用 Amazon SES 吗？
它的自托管文档把 AWS SES 账号列为必备条件，SES 变量也是必填设置。

### Plunk 的 Compose 文件会运行哪些服务？
按 Docker 文档，有 `plunk`（API、Web、落地页、wiki、SMTP 和 nginx）、PostgreSQL 16、Redis 7、Minio 和 ntfy。

### 为什么我只能给部分地址发信？
你的 SES 账号多半还在沙盒里。沙盒只允许发给已验证的收件人，每天 200 封，每秒 1 封。请申请生产访问权限。

### Plunk 需要对外开放哪些端口？
代理后面开 80 端口；如果用 SMTP 中继，再加 465 和 587。Postgres、Redis 和 Minio 保持私有。

### Plunk 需要数据库直连 URL 吗？
迁移时需要。`DIRECT_DATABASE_URL` 必须绕过任何连接池。

## 下一步

- 迁移应用平台：[Move a Next.js app from Vercel to Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- 调度触发邮件的任务：[Coolify cron jobs for Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- 保护好数据库：[Postgres backups in Coolify](/blogs/postgres-backups-coolify)

如果你也要发布自托管教程，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它的排名，以及 AI 搜索是否引用了它。
