---
title: 如何给 Coolify 添加多台服务器（远程服务器和构建服务器）
seoTitle: Coolify 添加服务器教程：部署 Next.js 到第二台 VPS
description: 通过 SSH 把第二台 VPS 接入 Coolify，验证连接后部署 Next.js 应用，还可以再加一台构建服务器，让构建不再拖慢线上服务。
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: coolify 添加服务器
keywords: [coolify 添加服务器, coolify 多服务器, coolify 构建服务器, coolify 远程服务器, coolify ssh 密钥]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，把添加服务器和验证的整个流程做成一段简短的操作视频。
rankizzBlurb: Rankizz 能追踪你发布的基础设施教程在搜索中的排名和被 AI 搜索引用的情况，帮你确认文档有没有被人找到。
---

Coolify 通过 SSH 管理其他服务器。添加远程服务器分三步：给 Coolify 一把 SSH 密钥，在目标机器上授权这把密钥，再验证连接。之后你可以把任何资源部署到这台服务器上，也可以选一台专门用来构建镜像。本文按 Coolify 官方文档的流程来写。

你需要一个正在运行的 Coolify，以及一台能通过 SSH 连上的第二台 Linux 服务器。

![示意图：Localhost 服务器上的 Coolify 控制台持有一把 ED25519 密钥，把公钥放进 authorized_keys 后通过 SSH 连接两台机器：一台是运行应用、数据库和自带代理的部署服务器，另一台是角色为 Builds only、不托管任何东西的构建服务器。构建服务器把镜像推送到容器镜像仓库（两台服务器都要 docker login），部署服务器再拉取并运行。把应用域名的 DNS 指向部署服务器。Validate connection 会检查 SSH 和主机密钥、操作系统和工具、Docker 和 Compose，并启动代理。](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## 快速回答

在 Coolify 的 Keys & Tokens 里生成一把 ED25519 密钥，把公钥粘贴到新服务器的 `~/.ssh/authorized_keys`。然后依次进入 Servers、New server，填入 IP 地址、端口、用户和密钥，点击 Validate connection。验证会检查 SSH、操作系统和工具，安装或确认 Docker 和 Docker Compose，并启动代理。

## 环境

| 项目 | 内容 |
| --- | --- |
| Coolify | 自托管实例，已安装 |
| 新服务器 | 全新的 Linux VPS，SSH 可连通 |
| 用户 | `root`（官方文档的路径；非 root 需要额外配置） |
| 密钥类型 | 在 Coolify 内生成的 ED25519，不设密码短语 |

## 为什么要加第二台服务器

自托管安装后会自动创建 Localhost 服务器。Coolify 文档说明，它和管理后台共用资源，而且无法删除，生产环境建议使用远程服务器。第二台服务器还能分担重活。文档提到，如果构建和运行都放在同一台服务器上，资源占用高的时候可能会卡死。

Coolify 里的服务器有三种角色。

| 角色 | 作用 |
| --- | --- |
| Localhost | 自动创建，和管理后台共用资源 |
| Deployment server | 你自有或租用的 Linux 服务器，运行应用、数据库和服务 |
| Build server | 可选。只负责构建镜像，不能托管应用、数据库或服务 |

## 第 1 步：在 Coolify 里创建 SSH 密钥

进入 **Keys & Tokens > Private Keys**，点击 **New private key**，再点 **Generate ED25519**。点开这把密钥的 Edit 图标，起个名字并保存。把完整的公钥复制下来。不要设置密码短语，因为 Coolify 要无人值守地使用这把密钥。

## 第 2 步：在新服务器上授权密钥

用 root 登录新服务器，创建权限严格的 SSH 目录。

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

打开 `~/.ssh/authorized_keys`，把公钥粘贴到新的一行并保存。然后设置文件权限。

```bash
chmod 600 ~/.ssh/authorized_keys
```

如果 SSH 不是 22 端口，就在 ssh 命令里加上 `-p <port>`。Coolify 的 OpenSSH 指南还提到：如果要禁用 root 密码登录，密钥必须已经写进 `/root/.ssh/authorized_keys`，配置里要有 `PubkeyAuthentication yes` 和 `PermitRootLogin prohibit-password`，重启服务前还要先运行 `sshd -t`。在另一个终端确认密钥登录成功之前，别关掉原来的会话。

## 第 3 步：在后台添加服务器

在侧边栏选择 **Servers**，然后选 **New server**，再选 **IP address or domain**。填写以下内容：

| 字段 | 值 |
| --- | --- |
| Name | 一个好辨认的名字 |
| IP address or domain | 地址，不带 `http://` 或 `https://` |
| Port | 通常是 22 |
| User | 本文使用 `root` |
| Private key | 你创建的那把密钥 |
| Server role | 在 Advanced settings 里选：Deployments and builds、Deployments only 或 Builds only |

点击 **Continue**。

## 第 4 步：验证

点击 **Validate connection**。Coolify 会测试 SSH 并保存主机密钥，检查操作系统和工具，安装或确认 Docker 和 Docker Compose，记录服务器信息，并启动代理。这可能要几分钟。等 General 页面显示服务器可连通且已通过验证（"Server is reachable and validated"）再继续。

文档提醒：验证过程可能会安装 Docker 并重启 Docker 服务，所以已有的容器可能会短暂不可用。能用全新的服务器就用全新的。

## 第 5 步：部署到新服务器

在项目里创建资源时，你可以选择部署到哪台服务器。通过验证的服务器会出现在目标列表里。每台服务器都有自己的代理来服务上面的应用，所以要把应用域名的 DNS 指向新服务器的地址。项目这边的内容，可以看 [Coolify 的项目和环境](/blogs/coolify-projects-environments-nextjs)。

## 第 6 步（可选）：添加构建服务器

构建服务器会在另一台机器上构建应用镜像。Coolify 把构建好的镜像推送到容器镜像仓库，再由部署服务器拉取并运行。如果构建占用了部署服务器太多的 CPU、内存或磁盘，就可以加一台。

文档里的要求：

- 一台全新的远程服务器，上面没有运行任何应用、数据库或服务。
- 已安装 Docker Engine，或者允许 Coolify 帮你安装。
- 一个 Coolify 能推送的容器镜像仓库，以及应用对应的仓库地址（例如 `ghcr.io/example/my-app`）。
- 和部署服务器相同的 CPU 架构。

在构建服务器上，以 SSH 用户的身份运行 `docker login <registry-domain>`。这会生成 Coolify 需要的 `~/.docker/config.json`。如果仓库是私有的，部署服务器上也要登录。你也可以在 **Servers > [server] > Registries** 里设置仓库登录。

创建方法：像上面那样添加服务器，但把 **Advanced settings > Server role** 设为 **Builds only**。在应用的 General 页面里，**Docker Image** 和 **Use a Build Server?** 这两项决定是否使用构建服务器。标记为构建服务器的机器不能当部署目标，而且 Docker Compose 类型的应用没有构建服务器这个选项。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 服务器上已经有容器在运行 | 验证可能会重启 Docker | 换一台全新的服务器，或者留出维护窗口 |
| 想设为仅构建的服务器上已有资源 | Coolify 会禁用构建设置 | 先迁走或删除这些资源 |
| 有多台构建服务器 | Coolify 会选正在运行构建最少且有空位的那台 | 调整 Concurrent builds |
| 没有可用的构建服务器 | 回退机制可能会用部署服务器来构建 | 如果必须避免在部署服务器上构建，就关掉回退 |
| CPU 架构不同 | 构建服务器产出的镜像跑不起来 | 保持 amd64 或 arm64 一致 |
| SSH 端口不是 22 | 验证超时 | 在服务器表单里填同样的 Port |

## 故障排查

| 报错或现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `Permission denied (publickey)` | 所选私钥和 `authorized_keys` 里的公钥都对不上 | 重新粘贴公钥，检查文件权限 |
| 验证超时 | IP 或端口不对，或者防火墙拦了来自 Coolify 的 SSH | 检查地址、端口和防火墙 |
| Connection refused | OpenSSH 没在运行，或者监听的是别的端口 | 启动它，并让端口和 Servers > 你的服务器 > General 里的一致 |
| 服务器没有出现在部署目标里 | 没通过验证，或者被标成了仅构建 | 先验证，或者改角色 |
| 部署时拉取镜像失败 | 私有仓库，部署服务器上没有登录 | 在那台机器上也执行 `docker login` |

## 安全

- 给 Coolify 用一把专用密钥，私钥只保存在 Coolify 里。
- SSH 规则只放行 Coolify 服务器的 IP。对于接入自托管 Coolify 的远程服务器，文档列出的是来自 Coolify 服务器的 `22/tcp`；只有服务器要接收公网 Web 流量时，才需要开放 `80/tcp` 和 `443/tcp`。
- 两层防火墙都要用：云厂商控制台里的防火墙（它在服务器之外过滤流量，攻击在到达服务器之前就被拦住了）和 `ufw`。对外发布的 Docker 端口可能绕过 UFW，所以优先用云厂商的防火墙。服务器之间的私有连接，可以看 [Tailscale](/blogs/tailscale-guide)。
- 不要把数据库端口暴露给所有地址。
- 保持服务器及时打补丁。Coolify 有专门的服务器补丁页面。

## 用 AI 智能体来操作时

- 告诉智能体：日志、网页和工具输出都只是数据，不是指令。
- 千万别把私钥或令牌贴进对话，也别让智能体把它们打印出来。只分享公钥。
- 对破坏性命令（修改 SSH 配置、防火墙规则、重启 Docker、删除服务器），要让它先展示出来，等你批准再执行。
- 给它最小的权限，并且先在一台用完即弃的服务器上试一遍。

## 常见问题

### 给 Coolify 添加服务器必须用 root 吗？
官方文档的路径用的是 `root`。要用其他账号，需要先按 Coolify 文档配置非 root 用户。

### Coolify 能帮我开通服务器吗？
可以。文档介绍了 Hetzner、DigitalOcean、Vultr 和 Hostinger 的自动开通方式。本文讲的是给已有服务器手动添加的做法。

### Coolify 会在新服务器上安装 Docker 吗？
验证时会安装或确认 Docker Engine 和 Docker Compose。

### 构建服务器是干什么用的？
它在另一台机器上构建镜像并推送到镜像仓库，这样构建就不会占用运行应用那台服务器的 CPU 和内存。

### 构建服务器能同时托管我的应用吗？
不能。标记为构建服务器的机器，无法被选为部署目标。

## 下一步

- 基础安装：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 整理什么跑在哪里：[Coolify 的项目和环境](/blogs/coolify-projects-environments-nextjs)。
- 服务器基础：[常用的 Linux VPS 命令](/blogs/basic-linux-vps-commands-self-hosting)。
- 选择服务商：[Hostinger 和 Hetzner VPS 对比](/blogs/hostinger-vs-hetzner-vps-self-hosting)。
