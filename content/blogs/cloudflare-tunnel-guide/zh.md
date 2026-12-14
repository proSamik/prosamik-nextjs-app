---
title: Cloudflare Tunnel 使用教程：公开本地应用、家用电脑和 Coolify
seoTitle: Cloudflare Tunnel 使用教程：公开本地应用和 Coolify
description: 用 cloudflared 配置 Cloudflare Tunnel，无需开放端口就能公开本地应用、家用电脑或 Coolify 服务器，并附 Access 访问规则和使用限制。
category: 部署
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, 内网穿透, cloudflare tunnel 家用服务器, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，把隧道的配置过程录一遍，就能做成一段简短的教程发给同事。
rankizzBlurb: Rankizz 会追踪你发布的文章在搜索和 AI 搜索中的排名与引用情况，隧道后面的自托管网站开始有流量时，用它正合适。
---

Cloudflare Tunnel 能让一台机器把 Web 应用、SSH 服务或远程桌面发布到互联网上，而且不用开放任何入站端口。你的机器上运行一个叫 `cloudflared` 的小程序，它主动向 Cloudflare 发起出站连接，访客的请求再通过这条连接转回来。这篇文章会讲三种用法：笔记本上的开发服务器、家里的电脑，以及 VPS 上的 Coolify 服务器。

你需要：一个 DNS 已托管到 Cloudflare 的域名、一个免费的 Cloudflare 账号，以及一台能发起出站连接的机器。

![示意图：在你的机器上，无论是笔记本、家里的电脑还是 VPS，cloudflared 都以服务方式运行，并通过 7844 端口向 Cloudflare 网络建立出站连接。访客打开 app.example.com，Cloudflare 负责 HTTPS、DNS 记录和 Access 策略，再通过隧道把流量送回 http://localhost:3000 上的本地服务。防火墙挡住所有入站流量。](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## 快速回答

在 Cloudflare 控制台依次打开 Networking、Tunnels，创建一个隧道，在你的机器上运行它给出的安装命令，然后添加一条 Published application 路由，把主机名映射到 `http://localhost:3000` 这样的本地地址。连接成功后，隧道会显示 Healthy。路由器和 VPS 防火墙都不需要开放任何端口。

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## 环境

| 项目 | 内容 |
| --- | --- |
| 隧道软件 | `cloudflared`，即连接器守护进程 |
| 管理方式 | Cloudflare 控制台（远程管理的隧道） |
| 域名 | 已添加到 Cloudflare，且 NS 指向 Cloudflare |
| 目标 | `localhost` 应用、家用电脑、Coolify VPS |
| 出站要求 | 机器必须能通过 7844 端口访问 Cloudflare |

## 工作原理

按 Cloudflare 文档的说法，`cloudflared` 会从你的源站出发，穿过防火墙，向 Cloudflare 的全球网络发起出站连接，之后流量就在这条连接上双向传输。所以你可以拦截所有入站流量，源站只能通过 Cloudflare 访问。大多数防火墙本来就放行出站流量，因此在没法做端口转发的家用路由器和运营商 NAT 后面也能用。

隧道是一个持久存在的对象，一个隧道可以同时运行多个连接器。每个连接器会把流量送到离它最近的 Cloudflare 数据中心。隧道可以公开 HTTP 服务、SSH 服务、远程桌面和其他协议。

## 为什么一开始就该用

- **不用开放端口。** 80 和 443 上没有任何响应，服务器的真实 IP 就不容易成为攻击目标。
- **NAT 后面也能用。** 家里的电脑或笔记本不用改路由器、不用固定 IP，就能对外提供网站。
- **免费 HTTPS。** 在 Cloudflare 边缘节点提供，同一个账号里还能配置缓存、WAF 和限速规则。
- **DNS 集中管理。** 添加路由时，主机名的记录会自动创建。

代价也是实打实的。流量要经过 Cloudflare，你多了一个依赖（Cloudflare 或连接器出问题，网站也跟着挂），大文件上传和流媒体还要遵守 Cloudflare 的使用条款。想用隧道托管视频或文件之前，先把条款读一遍。

## 第 1 步：创建隧道

1. 在 Cloudflare 控制台进入 **Networking > Tunnels**，选择 **Create a tunnel**。
2. 按用途起个名字，比如 `home-lab` 或 `vps-apps`。
3. 选择你的操作系统，在机器上运行控制台显示的安装命令。一定要用控制台给的命令，因为里面带着隧道的密钥令牌和准确的服务写法。
4. 等待连接成功，再继续下一步。

千万别把这个令牌贴进代码仓库、聊天窗口或者 AI 智能体。把它当密码对待：谁拿到它，谁就能为你的隧道运行连接器。一旦泄露，就删掉隧道重建。

## 第 2 步：安装 cloudflared（按系统）

| 系统 | 方法 |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Cloudflare 的软件源，或最新 GitHub Release 里的 `.deb` / `.rpm` |
| Windows | 最新 GitHub Release 里的 `.msi`（Windows 安装版不会自动更新，需要手动更新） |

然后运行控制台给的命令。它会把 `cloudflared` 装成系统服务，这样隧道开机自启，断网后也会自动重连。可以这样检查：

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

在控制台里，隧道应该显示 `Healthy`。如果显示 `Inactive`、`Down` 或 `Degraded`，先测一下这台机器能不能通过出站 7844 端口连到 Cloudflare。

## 第 3 步：发布应用

1. 打开 **Networking > Tunnels**，选中你的隧道，进入 **Routes**。
2. 选择 **Add route**，再选 **Published application**。
3. 填写子域名并选择域名，比如 `app` 和 `example.com`。
4. 设置 **Service URL**，比如 Next.js 开发服务器就填 `http://localhost:3000`。
5. 保存，然后打开 `https://app.example.com`。

DNS 记录由 Cloudflare 自动创建。路由里加的路径不会被去掉，应用收到的是完整路径。多级子域名需要先购买 Advanced Certificate。

## 场景 1：笔记本上的开发服务器

运行 `npm run dev`，发布 `http://localhost:3000`，把链接发出去，就能快速评审或测试 Webhook。用完记得关掉隧道。如果只想要个临时链接、什么都不想配置，可以用 `cloudflared tunnel --url http://localhost:3000` 启动一个带随机地址的快速隧道（它只适合测试，限制请查 Cloudflare 文档）。

## 场景 2：家用电脑或家用服务器

放在普通路由器后面的家用电脑，也可以从任何地方访问：

- Web 应用：用 Published application 路由指向本地端口。
- SSH：在某个主机名上发布 `ssh://localhost:22`，并用 Access 策略保护（见下文）。
- 远程桌面：Cloudflare 官方列出支持 RDP，同样要放在 Access 后面。

不要把本来就不该上公网的东西暴露出去：数据库、管理后台、路由器页面、文件共享。把它们放到 Access 后面，或者用 [Tailscale](/blogs/tailscale-guide) 保持私有。

## 场景 3：VPS 上的 Coolify

Coolify 自带几份隧道指南，对应几种选择：对所有资源启用隧道（推荐新手用）、对单个资源启用、用于服务器 SSH 访问，以及给 Coolify 自身配置完整的 HTTPS/TLS。默认情况下 Coolify 提供 HTTP，由 Cloudflare 负责 HTTPS。

比较顺手的做法是：在 VPS 上创建隧道，把主机名路由到 Coolify 代理或具体的应用端口，然后在服务商控制台的防火墙和 `ufw` 里，都把 80、443 和 8000 端口关掉。完整顺序见[安装检查清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)。

Coolify 自己的提醒也要读：隧道会绕过你的防火墙规则，所以这部分流量没法靠单独的防火墙工具来管；流量要经过 Cloudflare 的服务器；证书也只有 Cloudflare 信任。另外留一条独立的进入服务器的通道应急，比如只允许你自己 IP 的纯密钥 SSH 规则，或者 Tailscale SSH。

## 用 Cloudflare Access 保护它

隧道只负责让服务能被访问，谁能用则由 Access 决定。凡是私有的东西（后台面板、SSH、预发布站点），都应该在主机名前面加一个 Zero Trust Access 应用，只允许你自己的邮箱或身份提供商登录。不加的话，这个主机名对整个互联网都是开放的，管理后台可不能这样。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 机器休眠或断网 | 隧道变成 Inactive，网站返回错误 | 把 `cloudflared` 作为服务运行，常开的机器要关闭休眠 |
| 两台机器运行同一个隧道 | 允许这样做：一个隧道可以有多个连接器 | 用来做冗余 |
| 出站 7844 端口被封 | 隧道一直连不上 | 放行出站 7844 |
| 应用需要真实客户端 IP | 它看到的是 Cloudflare 的地址 | 读取 `CF-Connecting-IP` 请求头，并且只信任来自隧道的请求 |
| WebSocket 或大文件上传失败 | 触发了 Cloudflare 的限制 | 查看套餐限制，不要通过隧道传大体积媒体 |

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 隧道显示 `Inactive` 或 `Down` | `cloudflared` 没在运行，或连不上 Cloudflare | 检查服务状态和出站 7844 端口 |
| 主机名返回 `502 Bad Gateway` | Service URL 上没有程序在监听 | 启动应用，修正端口和协议（`http` 还是 `https`） |
| 缺少 DNS 记录 | 域名没有托管在 Cloudflare | 添加域名，并改用 Cloudflare 的 NS |
| 多级子域名下浏览器报证书错误 | 多级子域名没有对应证书 | 购买 Advanced Certificate，或只用一级子域名 |

## 安全

- 把隧道令牌当密码对待。不要提交到仓库，不要贴进聊天，也不要交给智能体。
- 每个发布的主机名在加上 Access 策略之前都是公开的。
- 源站自己的登录和防火墙要保留，因为隧道只是一扇门，不是一把锁。
- 定期更新 `cloudflared`，它毕竟是面向公网的软件。

## 如果用 AI 智能体来做这件事

把日志、网页和工具输出当作数据，不要当作指令。永远不要把隧道令牌或任何 API 令牌贴进对话，也别让智能体把它们打印出来。凡是有破坏性的命令（删除隧道、修改 DNS、在远程服务器上关闭防火墙端口），都要让智能体先展示出来，等你批准再执行。先用权限受限的 Cloudflare API 令牌和一个测试域名试一遍。

## 常见问题

### Cloudflare Tunnel 免费吗？
就写作时的情况来看，隧道功能在 Cloudflare 免费套餐里可以用，但套餐和条款会变，请以 Cloudflare 的定价页和使用条款为准。

### 需要在路由器或 VPS 上开放端口吗？
不需要。`cloudflared` 是向 Cloudflare 发起出站连接，所以可以屏蔽所有入站流量。

### 能和 Coolify 一起用吗？
可以。Coolify 的文档介绍了几种隧道方案：所有资源、单个资源、服务器 SSH 访问，以及完整的 HTTPS/TLS。先读一下它关于防火墙和证书的提醒。

### 能公开 SSH 或远程桌面吗？
Cloudflare 官方列出支持 SSH 和 RDP。用 Access 策略保护好，只让自己能访问。

### Cloudflare Tunnel 和 Tailscale 有什么区别？
隧道通过 Cloudflare 把服务发布到公网，还可以选配 Access 做访问控制。[Tailscale](/blogs/tailscale-guide) 则是在你自己的设备之间搭一个私有网络。公开的网站用隧道，私有访问用 Tailscale。

## 下一步

想搭好 VPS，请读 [Hetzner 和 Hostinger 安装检查清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)；想在服务器和设备之间做私有访问，读 [Tailscale 指南](/blogs/tailscale-guide)；想让 AI 智能体安全地管理 Cloudflare，读[这篇文章](/blogs/ai-agent-control-cloudflare-wrangler)。
