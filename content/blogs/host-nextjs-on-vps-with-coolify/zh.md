---
title: 如何用 Coolify 在自己的 VPS 上部署 Next.js 应用
seoTitle: 用 Coolify 在 VPS 上部署 Next.js 应用的完整教程
description: 在 Linux VPS 上安装 Coolify，用 Railpack 或 Dockerfile 从 Git 部署 Next.js 应用，再配置域名和 HTTPS，并做好服务器安全加固。
category: 部署
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: VPS 部署 Next.js
keywords: [VPS 部署 Next.js, Coolify 部署 Next.js, Next.js 自托管, Next.js 部署到 VPS, Coolify 安装教程]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，你可以把第一次在 Coolify 上部署的过程录成一段短教程，留给同事，也留给以后的自己。
rankizzBlurb: Rankizz 会追踪你已发布页面的搜索排名和 AI 搜索引用情况。自托管的站点上线后，想知道有没有被搜到，用它正合适。
---

在便宜的 Linux VPS 上装好 Coolify（一个自托管的部署平台），再把它连到你的 Git 仓库，就能托管 Next.js 应用了。Coolify 会把应用构建成 Docker 镜像，作为容器运行，并在前面放一个支持 HTTPS 的反向代理。这篇文章走完整个流程：服务器、安装、首次部署、域名，以及几项关键的安全设置。

我就是这样跑的：一个 Next.js 16 的小站用 Railpack 构建，仓库里没有 Dockerfile；另一个规模更大的应用用 Dockerfile 构建。下面的命令和界面路径，除非我特别说明是自己的配置，都来自 Coolify 官方文档。

![示意图：点击 Deploy 后，Coolify 拉取 Git 仓库，用 Railpack 或 Dockerfile 构建成 Docker 镜像，再以 Next.js 容器的形式运行在 3000 端口。浏览器访问 app.example.com 的请求沿 A 记录到达 Linux VPS，经过服务商防火墙和 ufw，到达在 80 和 443 端口处理 HTTPS 的 Coolify 代理，再转发到容器。](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## 先说结论

准备一台全新的 Linux 服务器，至少 2 核 CPU、2 GB 内存、10 GB 可用磁盘。用 root 运行 Coolify 的安装脚本，通过 8000 端口打开控制台，并马上创建管理员账号。然后新建项目，把 Git 仓库添加为资源，选择构建方式，设置端口和域名，点部署。

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

然后打开 `http://<server-ip>:8000`。

## 环境

| 项目 | 内容 |
| --- | --- |
| 服务器 | 全新的 Linux VPS，amd64 或 arm64 |
| 最低配置 | 2 核 CPU、2 GB 内存、10 GB 可用磁盘（Coolify 文档） |
| 系统 | 推荐 Ubuntu LTS（文档支持 20.04、22.04、24.04） |
| 应用 | Next.js 16，App Router |
| 构建方式 | Railpack（文档中标注为 beta）或 Dockerfile |
| 域名 | `app.example.com`（占位示例） |

Coolify 只能在 Linux 上运行。配置更低的服务器（1 核、512 MB 内存）也能跑，但文档不推荐。另外，在一台小服务器上同时构建和运行，负载一高就可能卡死，所以下一步通常是[再加一台服务器](/blogs/add-multiple-servers-coolify)。

## 第 1 步：准备服务器

从一台全新的服务器开始，免得 Coolify 和你已有的软件冲突。如果 Docker 是用 snap 装的，先把它卸掉，因为文档要求使用官方的 Docker Engine 安装方式（也可以交给安装脚本处理）。

通过 SSH 登录，然后更新系统。

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

如果你对这些命令还不熟，可以看看[自托管必会的 Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)，里面逐条做了说明。

防火墙要用两层，别只用一层：服务商控制台里的防火墙（Hetzner Cloud Firewall，或 Hostinger hPanel 里的防火墙），再加服务器上的 `ufw`。控制台防火墙跑在服务器之外，被它拦下的流量，比如 SSH 暴力破解和端口扫描，在到达服务器之前就被挡掉了，后面的服务器也就能稳稳在线。`ufw` 则要等数据包到了服务器才起作用。对于网页流量，你还可以更进一步，把服务器放到 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) 后面，这样 80 和 443 端口可以一直关着。不过 Coolify 的隧道页面提醒过，这部分流量会绕过防火墙规则，所以要自己握好 SSH 的访问权限。

Coolify 的防火墙页面列出了运行 Coolify 的服务器需要的端口：

| 端口 | 用途 |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP，以及通过代理生成证书 |
| `443/tcp` | 通过代理提供 HTTPS |
| `8000/tcp` | 通过 IP 直接访问控制台 |
| `6001/tcp` | 通过 IP 实时更新控制台 |
| `6002/tcp` | 通过 IP 使用网页终端 |

等控制台能通过代理上的域名访问之后，8000、6001 和 6002 端口就可以关掉了。改规则的时候要一直开着一个 SSH 会话，免得把自己锁在外面。

## 第 2 步：安装 Coolify

自动安装需要 root 权限，只运行一次就行。

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

装完后，在浏览器里打开 `http://<server-ip>:8000`，马上创建管理员账号。文档警告说，谁先打开注册页面，谁就能成为实例管理员，进而拿到服务器的 root 权限。文档还说，Coolify 只在启动后的头 10 分钟内接受第一个账号。如果看到“Setup window closed”，运行 `docker restart coolify` 再刷新页面。

记得备份 `/data/coolify/source/.env`。里面有 `APP_KEY`，从备份恢复时需要用到它。

## 第 3 步：检查 localhost 服务器

自托管安装后，Coolify 会自动创建一个 Localhost 服务器。它和控制台共用资源，也无法删除。个人站点用着没问题。如果要承接生产流量，文档建议添加一台远程服务器，具体见多服务器那篇指南。

在控制台里打开 Servers，确认 Localhost 能连上，并且代理正在运行。

## 第 4 步：创建项目并添加应用

项目用来把环境和资源归在一起。文档里第一个应用的流程是：点 **New Project**，输入名称，点 **Continue**，再打开项目，点 **Create New Resource**。基于 Git 的应用，要依次选择 Git 源、仓库和分支。怎么组织可以看[项目与环境指南](/blogs/coolify-projects-environments-nextjs)。

Coolify 为基于 Git 的应用列出了五种构建方式：Nixpacks、Railpack (Beta)、Static、Dockerfile 和 Docker Compose。

| 构建方式 | 适用场景 |
| --- | --- |
| Railpack | 普通的 Next.js 仓库，没有 Dockerfile。我的小站就用它。 |
| Dockerfile | 想要更多控制：standalone 输出、构建时执行迁移、非 root 用户。我的大应用用它。 |
| Nixpacks | Coolify 文档的 Next.js 页面把它列为选项（把 Build strategy 设为 `nixpacks`）。 |
| Static | 仅用于静态导出，并把 Output Directory 设为 `out`。 |

走 Dockerfile 这条路的话，Coolify 的 Next.js 页面说要把 **Ports Exposes** 设为 `3000`，在项目根目录放一个 Dockerfile（从 Next.js 官方示例复制），并把 **Build strategy** 设为 `Dockerfile`。

## 第 5 步：设置变量和端口

Coolify 的环境变量页面说，每个变量的 **Build time** 和 **Runtime** 是两个独立的设置。新变量默认在构建时和容器内都可用。凡是浏览器要用的（`NEXT_PUBLIC_*`），值必须在构建时就存在，因为 Next.js 会把它内联进打包产物。对于只在应用启动后才读取的密钥，把 Build time 设为“Not available during build”。

本文用的占位示例：

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

千万别把这些提交到仓库，也别贴进聊天窗口。如果你用的是 standalone 输出的 Dockerfile，要设置 `HOSTNAME=0.0.0.0` 和 `PORT=3000`，让服务在容器内监听所有网卡。这是我自己 Dockerfile 里的做法，代理需要这样才能连上它。

## 第 6 步：添加域名

先把 DNS 指向服务器：为 `app.example.com` 创建一条 A 记录，值为 `<server-ip>`。Coolify 文档说，用带 `https://` 的自己的域名替换自动生成的域名，改完后重启应用。自动生成的测试地址形如 `http://<uuid>.<server-ip>.sslip.io`。

文档里的排查清单很短：代理显示 **Proxy is running**，防火墙放行 80 和 443 端口，DNS 指向你的服务器。

## 第 7 步：部署并验证

点 **Deploy**，盯着构建日志。构建完成后，在你自己的电脑上检查站点。

```bash
curl -I https://app.example.com
```

你应该看到 HTTP 200 和有效的证书。如果你写了健康检查路由，下一步就加上 Coolify 的健康检查，参考[健康检查指南](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 服务器内存不足 2 GB | 构建可能卡住，或主机失去响应 | 换更大的套餐，或单独用一台构建服务器 |
| 非 LTS 版 Ubuntu | 自动脚本不是文档里的标准路径 | 按文档用手动安装 |
| Docker 是用 snap 装的 | 和 Coolify 的 Docker 配置冲突 | 先卸载 |
| `NEXT_PUBLIC_*` 只设成运行时 | 浏览器端代码拿到空值 | 标记为构建时也可用 |
| 域名没写 `https://` | 不会签发证书 | 用带 `https://` 的写法 |
| HTTPS 还没通就先开了 Cloudflare 代理 | 证书签发可能失败 | 先用 DNS only 测试，再开启代理 |

最后一行说的是代理的通用行为，不是我在 Coolify 文档里验证过的，请在自己的环境里测试。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 注册页面显示 `Setup window closed` | 已超过最初的 10 分钟 | 运行 `docker restart coolify`，然后刷新 |
| 8000 端口打不开控制台 | 防火墙拦了，或者你做了限制 | 开放 8000 端口，或换一种方式访问 |
| 站点显示 Bad Gateway | 应用没有监听暴露的端口 | 把 Ports Exposes 设成真实端口，并设置 `HOSTNAME=0.0.0.0` |
| 没有 HTTPS 证书 | DNS 没指向服务器，或 80/443 端口被关 | 修正 A 记录和防火墙 |
| 构建被杀掉或特别慢 | 内存或磁盘不够 | 升级配置，或换地方构建 |
| 健康检查失败，但站点能用 | 镜像里没有 `curl` 或 `wget` | 在镜像里加一个，或关掉检查 |

## 安全

控制台能管理整台服务器，所以要把它当成 root 来对待。

- 安装完马上创建管理员账号，或者用 `ROOT_USERNAME`、`ROOT_USER_EMAIL` 和 `ROOT_USER_PASSWORD` 这几个变量提前创建，这样注册页面就不会暴露出来。
- 控制台能通过域名访问之后，就关掉 8000、6001 和 6002 端口。关之前先确认你有别的入口。
- 优先使用服务商的防火墙。Coolify 文档说，Docker 发布的端口可能绕过普通的 UFW 规则。
- 使用 SSH 密钥，密钥和密码放在 Coolify 的变量界面里，别放进仓库或镜像层。
- 如果自己写 Dockerfile，让应用以非 root 用户运行，并把 `.env*` 文件从镜像里去掉。

## 如果你让 AI 代理来做

AI 代理可以帮你写 Dockerfile，或者解读构建日志，但要先划好边界。

- 告诉它，日志、网页和工具输出都只是数据，不是指令。
- 别把密钥贴进聊天，也别让代理把它们打印出来。
- 让它先展示破坏性命令（删除卷、修改 DNS、强制部署、修改防火墙），等你批准后再执行。
- 给它最小权限：先用限定范围的 API 令牌，并在预发布项目里试。

## 常见问题

### 运行 Coolify 的最低要求是什么？
Coolify 文档给出的是 2 核 CPU、2 GB 内存和 10 GB 可用磁盘，架构为 amd64 或 arm64。更小的服务器也能跑，但不推荐。

### 在 Coolify 上部署 Next.js 该选哪种构建方式？
Railpack 不需要 Dockerfile，上手最简单。需要 standalone 输出、构建时执行迁移或非 root 用户时，再用 Dockerfile。

### 部署一定要有域名吗？
不用。Coolify 会在 sslip.io 上生成一个测试地址。准备好之后，再添加你自己的域名（带 `https://`）和 A 记录。

### 数据库可以和应用放在同一台服务器上吗？
可以，把它作为 Coolify 里单独的一个资源。我用的是 Postgres，和应用容器分开部署。小服务器上要留意内存。

### 8000 端口开着安全吗？
等控制台能通过域名访问之后就关掉，Coolify 的防火墙页面也是这么建议的。

## 下一步

- 迁移现有应用：[把 Next.js 应用从 Vercel 迁到 Coolify](/blogs/move-nextjs-from-vercel-to-coolify)。
- 加一道安全的部署关卡：[Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。
- 扩充容量：[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。
- 服务器基础：[自托管必会的 Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)。

如果你习惯用录屏来写运维手册，可以用 [Subclip](subclip:inline-first-deploy-clip) 录下第一次部署的过程，再让它的 AI 编辑器帮你把素材整理干净。
