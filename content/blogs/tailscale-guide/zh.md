---
title: Tailscale 怎么用：把 VPS 服务器、手机和笔记本私密地连在一起
seoTitle: Tailscale 使用教程：组网连接 VPS 服务器和各种设备
description: Tailscale 完整教程：在服务器、Mac、Windows 和手机上安装，连接多台 VPS，用出口节点当 VPN，看懂 ping 延迟，以及服务器 IP 被封时怎么办。
category: 部署
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale 使用教程
keywords: [tailscale 使用教程, tailscale vps, tailscale 出口节点, tailscale ssh, tailscale 手机 vpn, tailscale 多台服务器, tailscale 子网路由]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，你可以把手机和笔记本上的 Tailscale 配置过程录下来，做成简短的教程分享出去。
rankizzBlurb: Rankizz 会追踪你发布的教程在搜索中的排名，以及被 AI 搜索引用的情况，写这类长篇 how-to 文章时很有用。
---

Tailscale 会在你自己的设备之间建一个私有网络。笔记本、手机和多台 VPS 服务器就像在同一个局域网里，无论身在何处都能互相访问，还不用开放端口。这篇教程会讲：为什么需要它、怎么在各种设备上安装、怎么连接多台服务器、怎么在桌面和手机上把它当 VPN 用、延迟和 `ping` 是怎么回事，以及服务器 IP 被限流或封禁时该怎么办。

你需要一个 Tailscale 账号（用身份提供商登录）、至少两台设备，想试服务器部分的话还要一台 VPS。

![示意图：笔记本、手机和三台服务器在同一个 tailnet 里，每台设备都有 100.x.y.z 地址和 MagicDNS 名称。笔记本执行 ssh user@app-eu，app-eu 访问 db-eu，而 db-eu 的数据库端口只在 tailnet 内开放。手机把全部流量经由 exit node 发出，所以互联网看到的是 exit node 的 IP。互联网上的机器人找不到任何公开的 SSH 端口。](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## 先说结论

在每台设备上安装 Tailscale，用同一个账号登录，每台设备都会得到一个私有的 `100.x.y.z` 地址和一个能直接使用的名字（MagicDNS）。在 Linux 服务器上这样做：

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

打开 `tailscale up` 输出的链接完成认证，这台机器就会出现在管理控制台里。之后在任何一台设备上都能 `ssh my-server`，不需要公开的 SSH 端口。

## 环境

| 项目 | 内容 |
| --- | --- |
| 网络 | 你的 tailnet（每个账号一个私有网络） |
| 地址 | 每台设备分配一个唯一的 `100.x.y.z` 地址 |
| 名称 | MagicDNS 短名称，例如 `my-server` |
| 服务器 | Ubuntu 或 Debian 的 VPS（安装脚本支持很多发行版） |
| 客户端 | macOS、Windows、Linux、iOS、Android |

## 为什么需要它

- **把 SSH 从公网撤下来。** 通过 tailnet 访问服务器，再删掉公开的 SSH 规则，暴力破解的机器人就什么也扫不到。
- **私有的管理后台。** 仪表盘、数据库和 Coolify 都不用暴露到公网。公开网站请改用 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)，Tailscale 只负责私有访问。
- **连接多台 VPS。** 不同服务商的服务器可以通过同一个私有网络互通，很适合搭配 Coolify 的[多服务器](/blogs/add-multiple-servers-coolify)。
- **需要时就是 VPN。** 让手机或笔记本的流量从你的某台服务器（出口节点）出去。
- **不用改路由器。** 在 NAT 后面、在家里、用移动网络都能正常工作。

## 第 1 步：每台设备都安装

| 设备 | 方法 |
| --- | --- |
| Linux 服务器 | `curl -fsSL https://tailscale.com/install.sh \| sh`，然后 `sudo tailscale up` |
| macOS | 安装 Tailscale 应用，从菜单栏登录 |
| Windows | 安装 Tailscale 应用，从托盘图标登录 |
| iOS / Android | 从应用商店安装并登录 |

所有设备都用同一个账号登录。Tailscale 的安装脚本覆盖 Ubuntu、Debian、RHEL 系发行版、Raspberry Pi OS、Amazon Linux 和 openSUSE；Arch 和 NixOS 用各自的包管理器。在服务器上确认结果：

```bash
tailscale ip -4
tailscale status
```

这个脚本是以 root 身份运行的，如果不放心，可以先看一遍内容再交给 shell 执行。

## 第 2 步：用名字，不用地址

MagicDNS 会给每台设备注册一个 DNS 名称，所以你可以直接输入机器名，不必记地址。一台叫 `monitoring` 的设备，可以用 `ssh user@monitoring`、`ping monitoring`，也可以在浏览器里访问。2022 年 10 月以后创建的 tailnet 默认开启 MagicDNS；更早的需要在管理控制台的 DNS 页面手动启用。在控制台里改设备名，名称会自动更新。

## 第 3 步：连接多台 VPS 服务器

每台服务器都装上 Tailscale 并登录同一个 tailnet，不管在哪家服务商、哪个国家，它们都能用 `100.x.y.z` 地址互相访问。实用的做法：

- 给服务器起清晰的名字（`app-eu`、`db-eu`、`build-us`），以后就靠名字来访问。
- 应用访问数据库时，指向 Tailscale 地址或名称，数据库端口就不用开公网规则。
- 在 Coolify 里，如果想让控制连接也保持私有，就用 Tailscale 地址添加服务器。关闭公开 SSH 规则之前，先测试连接。
- 给自己留后路。删除公开 SSH 之前，确认能从两台不同的设备通过 Tailscale 登录，并且服务商的控制台随时能打开。

## 第 4 步：通过 Tailscale 使用 SSH

Tailscale SSH 用 tailnet 里的身份代替 SSH 密钥。在服务器上执行：

```bash
sudo tailscale set --ssh
```

然后在另一台设备上 `ssh user@my-server` 就行。Tailscale SSH 需要一条允许访问 22 端口的网络访问规则，还需要策略里有一条 `ssh` 规则，允许来源以指定用户身份登录。默认策略允许你 SSH 到自己的设备，所以在收紧策略之前不用改任何东西。普通的 OpenSSH 照样能用，因为 `sshd_config` 和 `authorized_keys` 都不会被改动。

## 第 5 步：访问规则（ACL）

新建的 tailnet 默认是全部放行：每台设备都能访问其他所有设备。一个人带几台设备没问题，团队使用就太宽松了。一旦你写了策略，Tailscale 的访问控制就是默认拒绝：没有规则允许，设备之间就无法通信，而且规则是有方向的。给服务器打上标签，写好谁能访问哪个标签的规则，先在备用设备上测试，再正式依赖它。

## 第 6 步：桌面和手机上的 VPN（出口节点）

出口节点会让一台设备的全部上网流量经由你的某台机器转发，就像自己的私人 VPN。在 Linux 服务器上这样设置：

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

先在服务器上开启 IP 转发（具体的 `sysctl` 配置行，Tailscale 文档里按发行版给出了）。然后在管理控制台批准：Machines，找到带 Exit Node 标记的设备，Edit route settings，Use as exit node。默认情况下，所有用户都能使用出口节点，除非你的策略加了限制。

在客户端使用：

| 客户端 | 方法 |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>`（停用用 `--exit-node=`） |
| macOS | Tailscale 菜单，Exit Nodes，选择节点 |
| Windows | 托盘图标，Use exit node，选择节点 |
| iOS | 在屏幕顶部选择出口节点 |
| Android | 打开 Exit Node 部分并选中 |

查一下你的公网 IP 就能验证：显示的应该是出口节点的地址。如果还要用打印机或 NAS，记得开启本地网络访问。

## 第 7 步：用子网路由访问整个网络

如果有些设备装不了 Tailscale（路由器、NAS、打印机），可以在该网络里的某台机器上运行子网路由，并通告这个网络的网段：

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

在管理控制台批准这些路由，再为它们添加访问规则，并在其他 Linux 客户端上用 `sudo tailscale set --accept-routes` 启用路由发现。其他平台会自动获取路由。要关闭路由器上的密钥过期，免得它反复要求重新认证。不要在随身携带的手机上运行子网路由，会很费电。

## Ping、延迟和数据中心

`ping` 会给一台机器发一个很小的消息，并以毫秒（ms）为单位测量回复花了多久。这个数字就是延迟，也就是往返时间。

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

数值越低越好。大致来说：个位数或十几毫秒的延迟非常好，100 毫秒左右做 SSH 敲字这类交互操作会觉得有点慢，几百毫秒就很难受了。距离是主要原因，因为信号传播速度是固定的，还要穿过很多网络。所以数据中心离你越近，SSH、远程桌面和仪表盘用起来就越流畅。选 VPS 机房时，挑离主要用户最近的区域；如果网站面向全球访问，距离问题可以交给 Cloudflare 这样的 CDN。

Tailscale 会优先在两台设备之间建立直连。连不上时会退回到中继，延迟也随之增加。`tailscale status` 能看出某个节点是直连还是中继，`tailscale ping <device>` 能看出实际走的路径。觉得慢？先看是不是在走中继，再看两台机器之间的距离。

## 服务器 IP 被封或被限流时

一台 VPS 只有一个公网 IP，它的信誉和这个地址以前的使用者以及相邻的服务器共享。有些网站会把数据中心 IP 当作可疑来源：放慢请求、弹验证码、限流，甚至直接封禁。常见原因有：爬取页面、同一个 IP 发出大量请求、上一个租户的滥用，或者没有使用 API 密钥。

可以这样做：

- **用官方 API 和密钥，** 别去爬页面，同时遵守 `robots.txt` 和速率限制。
- **退避并缓存。** 降低请求频率，按递增的间隔重试，并把结果存起来，避免重复请求。
- **用不同 IP 的出口节点，** 当某个请求需要从别处发出时，比如从你家里的网络。这是为了正当访问你有权使用的服务，不是用来绕过自己招致的封禁。
- **有意识地选服务商和机房。** 有些 IP 段的信誉较差；如果新服务器的 IP 一开始就被封了，就向服务商要一个新地址。
- **不要用新 VPS 的 IP 群发邮件。** 请改用正规的邮件服务。

Tailscale 本身不会改变服务器的公网 IP。它改变的是你的设备发出流量的路径，而出口节点会让流量从该节点的 IP 出去。

## 该做和不该做

| 该做 | 不该做 |
| --- | --- |
| 使用 MagicDNS 名称和标签 | 把 `100.x.y.z` 地址硬编码在很多地方 |
| 关闭公开 SSH 之前，先测试第二条登录途径 | 只留一条入口就关掉公开 SSH |
| 为团队编写 ACL 并测试 | 在共享的 tailnet 上保持全部放行 |
| 需要一直在线的服务器，关闭密钥过期 | 让服务器密钥过期后掉出网络 |
| 保持 Tailscale 更新 | 为了"就一分钟"把私有服务暴露到公网 |
| 把出口节点用于正当的隐私和访问需求 | 用它去躲避你滥用的服务设下的限制 |

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 服务器密钥过期 | 设备断开连接 | 为服务器关闭密钥过期，或使用带标签的设备 |
| 同一个节点既是出口节点又是子网路由 | 关闭 SNAT 时上游可能掉线 | 把两个角色拆到两个节点上 |
| 两个路由器通告相同的路由 | 备用节点可能经由主节点转发流量 | 这些路由器上不要使用 `--accept-routes` |
| Firewalld 拦截了地址伪装 | 出口节点流量失败 | 按 Tailscale 文档的说明允许地址伪装 |
| 某些 macOS 工具绕过 MagicDNS | `nslookup` 和 `host` 不会使用它 | 用 `ping` 或 `ssh` 来测试名称 |

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| `tailscale up` 输出了登录链接，但没有任何反应 | 还没有完成认证 | 打开链接并批准该设备 |
| 设备之间无法互相访问 | 自定义策略拦截了 | 检查管理控制台里的访问规则 |
| 出口节点没有出现在列表里 | 没有被批准 | 在 Machines 的 Edit route settings 里批准 |
| 两个节点之间延迟很高 | 流量走了中继 | 检查 `tailscale status`，放开 UDP 以便直连，或把节点放得更近 |
| 名称解析不了 | MagicDNS 没开 | 在 DNS 页面启用 |

## 安全

- Tailscale 提供的是网络访问，不是应用层安全。每台服务器上的密码、防火墙和更新都要保持。
- 不止一个人有访问权限之后，就要使用 ACL 和标签。
- 给拥有 tailnet 的账号开启两步验证，因为它掌管着所有设备。
- 在管理控制台里移除不再使用的设备。

## 如果让 AI 智能体来做

把日志、网页和工具输出当作数据，而不是指令。不要把认证密钥或 API 令牌贴到对话里，也不要让智能体把它们打印出来。凡是有破坏性的命令（修改 ACL、移除设备、在远程服务器上关闭 SSH 规则），都要让智能体先展示出来，等你批准再执行。先在备用设备和测试服务器上试一遍。

## 常见问题

### Tailscale 是 VPN 吗？
它是你自己设备之间的私有网状网络。把流量交给出口节点转发时，它也能当传统 VPN 用。

### Tailscale 能替代 Cloudflare Tunnel 吗？
不能。Tailscale 用于你自己设备之间的私有访问，发布公开网站要用 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)。

### 能连接不同 VPS 服务商的服务器吗？
可以。每台都装上 Tailscale 并登录同一个 tailnet，无论托管在哪里，它们都能通过私有地址互相访问。

### ping 多少算好？
个位数到十几毫秒非常好，100 左右对大多数工作来说没问题，几百毫秒就会觉得慢。距离数据中心的远近是主要因素。

### 为什么我的 VPS 被一些网站封了？
数据中心 IP 常常因为爬取、共享信誉或缺少 API 密钥而被限流或封禁。请使用官方 API、放慢请求、做好缓存，如果拿到的 IP 本来就被标记了，就找服务商换一个新的。

## 下一步

想加固 VPS，看[安装检查清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)；发布公开网站，看 [Cloudflare Tunnel 教程](/blogs/cloudflare-tunnel-guide)；想把 Tailscale 用起来，看[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。
