---
title: 用 Coolify 自托管：Hetzner 或 Hostinger VPS 安装清单
seoTitle: 在 Hetzner 或 Hostinger VPS 上安装 Coolify 的完整清单
description: 一份分步清单，带你配置 Hetzner 或 Hostinger VPS 并装好 Coolify：SSH 密钥、防火墙、官方安装脚本、域名、HTTPS、第一个应用和备份。
category: 部署
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: coolify 安装教程
keywords: [coolify 安装教程, hetzner 安装 coolify, hostinger 安装 coolify, coolify vps 配置, nextjs 自托管 vps, coolify 首次登录]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，你把自己的 Coolify 配置过程录一遍，就能留成一段简短的操作手册视频。
rankizzBlurb: Rankizz 会追踪你发布的指南在搜索里的排名和被 AI 搜索引用的情况，想让安装清单被人搜到时很有用。
---

这是一份清单，带你从零开始，在 Hetzner 或 Hostinger 的全新 VPS 上装好能用的 Coolify。每一步都是可以打勾的任务项，并附上关键的命令或设置，最后以部署第一个应用和配置备份收尾。

完整的操作细节这里不再重复。装完之后想部署 Next.js 应用，请看[用 Coolify 在 VPS 上托管 Next.js](/blogs/host-nextjs-on-vps-with-coolify)；想对比两家服务商，请看 [Hostinger 与 Hetzner 自托管对比](/blogs/hostinger-vs-hetzner-vps-self-hosting)。

![示意图：把 14 步清单画成一条路线。选择 Hetzner 或 Hostinger，创建 SSH 密钥，创建 Ubuntu LTS 服务器，登录，更新系统，添加非 root 用户，配置两层防火墙，接入 Cloudflare Tunnel，以 root 安装 Coolify，马上创建管理员账号，然后是 DNS、HTTPS、第一个小应用和存到服务器之外的备份。之后 Coolify 可以通过 SSH 添加更多服务器。](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## 先说结论

用你的 SSH 密钥创建一台 Ubuntu VPS，更新系统，新建一个非 root 用户，同时配置服务商控制台的防火墙和 `ufw`，前面再套一层 Cloudflare Tunnel，然后以 root 身份运行 Coolify 的官方安装脚本。在 8000 端口打开控制台，马上创建管理员账号，再用 A 记录绑定域名、开启 HTTPS，部署一个应用，最后配好备份。Coolify 文档里的官方安装命令如下：

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Coolify 在一台服务器上跑起来之后，再加更多 VPS 就很简单，因为 Coolify 会在同一个控制台里通过 SSH 管理它们。

## 环境

| 项目 | 说明 |
| --- | --- |
| 服务商 | Hetzner Cloud 或 Hostinger VPS |
| 操作系统 | 受支持的 Linux 发行版；本清单使用 Ubuntu LTS |
| 最低配置 | 2 核 CPU、2 GB 内存、10 GB 磁盘（Coolify 文档要求） |
| 架构 | amd64 或 arm64 |
| 你的电脑 | 任何装有 `ssh` 的终端（Mac、Linux、Windows） |
| 占位符 | `<server-ip>`、`<user>`、`app.example.com` |

Coolify 文档给出的最低配置是 2 核 CPU、2 GB 内存和 10 GB 磁盘。如果还要在同一台服务器上构建应用，内存需要更多；要在上面构建 Next.js 镜像的话，建议选大一点的配置。价格和套餐会变，以 2026 年 11 月为准，请去各家的定价页面确认。

## 清单 1：选择服务商

- [ ] 选 Hetzner Cloud 或 Hostinger VPS。
- [ ] 选一个离用户近的机房。
- [ ] 确认配置达到最低要求：2 核 CPU、2 GB 内存、10 GB 磁盘。

如果你是新手，或者第一次用 VPS，我建议先从 Hetzner 开始：用起来，分析它，从踩的坑里学东西。以后觉得确实需要长期使用的 VPS，再考虑 Hostinger。这只是我自己的经验之谈，不是跑分结论。完整对比见 [Hostinger 与 Hetzner 对比文章](/blogs/hostinger-vs-hetzner-vps-self-hosting)。

## 清单 2：创建 SSH 密钥

先在自己的电脑上生成密钥，这样创建服务器时就能把公钥加进去。

- [ ] 生成一对密钥。
- [ ] 给私钥设置口令（passphrase）。
- [ ] 只复制公钥（`.pub`）。

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

在 Windows 上，装了 OpenSSH 客户端的话，PowerShell 里同样可以用 `ssh-keygen` 命令，参见[开发者常用的 PowerShell 命令](/blogs/windows-powershell-commands-for-developers)。Mac 用户请看 [macOS 终端命令](/blogs/macos-terminal-commands-for-developers)。私钥千万不要分享，也不要粘贴到任何地方。

## 清单 3：创建服务器

- [ ] 创建服务器时附上你的 SSH 公钥。
- [ ] 选择 Ubuntu LTS 镜像。
- [ ] 记下服务器的公网 IPv4 地址。

在 Hetzner 上，按 Hetzner 文档的说法，先在 Hetzner Console 里打开 Servers 并选择 Add server，再依次选择 Location、Image、Type、Networking、SSH key、Firewalls、Backups 和 Name，最后点击 CREATE & BUY NOW。同一页还提醒：Console 不支持创建后再添加 SSH 密钥，所以现在就加上。文档还说，开启每日备份后，每台服务器有 7 个备份位。

在 Hostinger 上，请走 hPanel 里的 VPS 购买和设置流程，并在设置时选择操作系统和 SSH 密钥。本文没有核实 Hostinger 当前的设置界面，请以页面上的实际标签和官方文档为准。

## 清单 4：首次登录

- [ ] 用 root 通过 SSH 登录一次。
- [ ] 确认操作系统和磁盘。

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

你应该能看到发行版信息，以及一块还有剩余空间的磁盘。如果出现 `Permission denied (publickey).`，说明创建时没有附上密钥。趁服务器上还没放东西，去服务商面板里补上，或者重装服务器。第一次连接时还会让你确认主机指纹；如果服务商面板里能看到指纹，就对照一下。

## 清单 5：更新系统

- [ ] 更新软件包。
- [ ] 如果内核有更新，就重启。

```bash
apt update && apt upgrade -y
reboot
```

重启后重新连接。如果这些命令你不熟，可以看看 [VPS 基础 Linux 命令](/blogs/basic-linux-vps-commands-self-hosting)。

## 清单 6：创建非 root 用户

- [ ] 创建一个有 sudo 权限的用户。
- [ ] 把你的密钥复制给这个用户。
- [ ] 改其他设置之前，先确认能用这个用户登录。

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

另开一个终端，测试 `ssh <user>@<server-ip>`，再执行 `sudo whoami`。确认没问题后，再考虑在 `/etc/ssh/sshd_config` 里设置 `PasswordAuthentication no` 来禁用密码登录和 root 登录，并用 `systemctl reload ssh` 重新加载 ssh。第二个会话没成功之前，别关掉正在用的会话。

有一点要注意：Coolify 文档说自动安装“需要 root 用户权限”，并让你以 root 或有 sudo 权限的用户 SSH 登录，但这一页自己也没把这点完全讲清楚。为了少踩坑，安装脚本请用 root 运行，日常管理则用非 root 用户。Coolify 连接服务器时默认也是通过 SSH 使用 root，所以在 Coolify 正常工作之前，不要禁用 root 的密钥登录。

## 清单 7：防火墙（双层）

- [ ] 在服务商控制台创建防火墙，并绑定到服务器。
- [ ] 先放行 SSH，再只放行你要用的端口。
- [ ] 同时在服务器上启用 `ufw`，作为第二层。
- [ ] 不用的端口一律不开。

只靠服务器内部的防火墙（`ufw`）是不够的，还要同时使用服务商控制台的防火墙：Hetzner 有 Cloud Firewall，Hostinger 在 hPanel 里有 VPS 防火墙（Hostinger 的界面我没有核实）。原因在于规则运行的位置。控制台防火墙在服务器之外管理，被它拦下的流量，在到达你的服务器之前就已经被挡住了。这样，针对 SSH 的暴力破解和随机端口扫描在服务商那一层就被切断，你的服务器不用为了应付攻击而消耗 CPU 和日志。`ufw` 只有在数据包已经到达机器之后才会生效。所以两层都要上：控制台防火墙是外墙，`ufw` 是内墙。

Hetzner 的文档说，Cloud Firewall 可以限制服务器的入站和出站流量，没有被规则覆盖的流量一律拦截；没有任何规则时，入站被拦截、出站放行；Cloud Firewall 是免费的。文档列出的限制包括：每台服务器最多 5 个防火墙，每个防火墙最多 500 条规则。

Coolify 的防火墙文档列出了这些 TCP 端口：22 用于 SSH，80 用于 HTTP 以及通过 Coolify 代理生成证书，443 用于通过代理访问 HTTPS，8000 用于直接访问控制台。6001 和 6002 用于直接用 IP 访问时的实时更新和网页终端；文档说，域名能正常访问之后，8000、6001 和 6002 都可以关闭。它还说，服务器用不到的端口不要开。

在 `ufw` 里也做同样的规则：

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

一定要在 `ufw enable` 之前放行 22，否则你会把自己锁在外面。再提醒一点，这是 Docker 的通用行为，我这里没有测试：Docker 发布容器端口时会自己写入 iptables 规则，所以 `ufw` 的规则可能拦不住已发布的容器端口。这也是服务商那一层防火墙很重要的另一个原因。用上隧道（下一节）之后，两层防火墙里的 80、443 和 8000 都可以去掉。

## 清单 8：从第一天就用 Cloudflare Tunnel

- [ ] 部署任何东西之前，先把域名托管到 Cloudflare（修改 nameserver）。
- [ ] 创建隧道，并在服务器上运行 `cloudflared`。
- [ ] 通过隧道发布 Coolify 控制台和你的应用。
- [ ] 在两层防火墙里都关闭 80、443 和 8000 端口。

Cloudflare Tunnel 要从第一天就用，别等出了事故再补。反正你的网站本来就在 Cloudflare 代理后面，而隧道是让服务器主动向外连接 Cloudflare，所以可以把所有入站 Web 流量都拦掉。Cloudflare 文档是这样描述的：`cloudflared` 会从你的源站向 Cloudflare 网络发起一条出站连接，因此你可以拦截所有入站流量，源站只能通过 Cloudflare 访问。服务器的真实 IP 上没有任何东西响应，也就不会成为直接攻击的目标。

在 Cloudflare 控制台里依次进入 Networking、Tunnels，创建一条隧道，在服务器上运行它给出的安装命令，然后添加一条 Published application 路由，让服务 URL 指向本地服务（比如应用容器或 Coolify 代理）。服务器必须能通过出站的 7844 端口访问 Cloudflare。Coolify 自己也有隧道指南（全部资源、单个资源、服务器 SSH 访问、完整 HTTPS/TLS），并推荐新手选择“全部资源”的方案。完整步骤见 [Cloudflare Tunnel 指南](/blogs/cloudflare-tunnel-guide)。

也要了解其中的取舍。Coolify 的隧道页面提醒：隧道会绕过你的防火墙规则，所以这部分流量没法再靠其他防火墙工具来管；流量会经过 Cloudflare 的服务器；证书也只有 Cloudflare 信任。SSH 要保留一条你自己能控制的通道（比如在控制台防火墙里只允许你自己的 IP、且只支持密钥登录的 SSH 规则，或者用 [Tailscale](/blogs/tailscale-guide)），这样隧道出问题时，你也不会被锁在服务器外面。

## 清单 9：安装 Coolify

- [ ] 以 root 身份运行官方安装脚本。
- [ ] 等安装程序打印出控制台地址。

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

这是 Coolify 安装文档里给出的命令。把脚本直接管道给 shell 之前，先看看它做了什么，而且只运行从官方文档页面复制的版本。安装完成后，控制台地址是 `http://<server-ip>:8000`。只有想用 preview 或 nightly 通道时，才在 `bash -s --` 后面加 `--preview` 或 `--nightly`；文档警告说，nightly 构建可能包含破坏性变更。

## 清单 10：首次登录的安全设置

- [ ] 马上创建管理员账号。
- [ ] 使用强且唯一的密码，如果支持就启用两步验证。
- [ ] 备份 `/data/coolify/source/.env`。

文档说，安装一结束就要创建管理员账号，因为谁先打开注册页面，谁就能成为实例管理员。文档还说，Coolify 只在启动后的前 10 分钟内接受第一个账号。如果页面显示“Setup window closed”，运行 `docker restart coolify` 然后刷新页面。如果不想暴露注册页面，文档介绍了用 `ROOT_USERNAME`、`ROOT_USER_EMAIL` 和 `ROOT_USER_PASSWORD` 预先创建管理员的办法；这些值只能通过安全的渠道设置，不要留在会被分享出去的 shell 历史里。

文档还让你备份 `/data/coolify/source/.env`，里面有 `APP_KEY` 等密钥，恢复 Coolify 时需要。把它复制到私密的地方，别放进代码仓库。

## 清单 11：域名和 DNS

- [ ] 给控制台或应用的主机名创建 A 记录。
- [ ] 验证它能解析到服务器。

按 Coolify 的 DNS 文档，对于 `app.example.com`，创建一条 `A` 记录，名称填 `app`，值填服务器的公网 IPv4。有些服务商要求在名称栏里填完整主机名。根域名用 `@`，或者把名称留空。通配符 `*` 的 A 记录能覆盖子域名，但覆盖不了根域名。只有服务器真的支持 IPv6 时，才添加 `AAAA` 记录，因为 IPv6 链路有问题的话，可能导致证书申请失败。

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

输出应该是你的服务器 IP。在我自己的环境里，DNS 放在 Cloudflare 管理最合适：不管在哪个注册商买了域名，都可以把 nameserver 指向 Cloudflare，免费管理 DNS，而且你反正要用 Cloudflare 才能用 R2 存储桶。如果要通过 Cloudflare 代理，开启代理之前，请先看 Coolify 文档里需要的 TLS 模式。

## 清单 12：HTTPS

- [ ] 在 Coolify 里用 `https://` 开头的 URL 设置域名。
- [ ] 确认 80 和 443 端口是开放的。
- [ ] 重新部署，并检查证书。

Coolify 的 DNS 页面说，如果 DNS 解析正常但 HTTPS 失败，就检查 80 和 443 端口是否开放、Coolify 代理是否在运行，以及应用是否监听在 Coolify 里设置的容器端口。更多内容它指向了自己的 Let's Encrypt 排错指南。Coolify 在 Settings、Advanced 里的 DNS 验证会把 A 记录和服务器 IP 做比对，默认是开启的。

设置控制台域名的具体界面路径我没有核实，因为 DNS 页面链接到了另一篇 Domains 指南。请照着 Coolify 文档里的“Set the Coolify dashboard domain”操作，域名能用之后，再关闭 8000、6001 和 6002 端口。

## 清单 13：部署第一个应用

- [ ] 创建一个项目和一个环境。
- [ ] 从 Git 仓库添加一个小应用。
- [ ] 设置域名、端口和健康检查。
- [ ] 部署，然后打开 URL。

先拿一个很小的应用试手，别上来就用主力应用。加一个返回 200 的健康检查路由，做法见 [Next.js 的 Coolify 健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。部署成功、网站能通过 HTTPS 打开，基础配置就算完成了。

## 清单 14：备份

- [ ] 如果想要整机恢复，就启用服务商的服务器备份或快照。
- [ ] 备份 Coolify 自己的配置（`/data/coolify/source/.env`）。
- [ ] 为数据库安排定时备份，并把备份传到服务器之外。
- [ ] 测试一次恢复。

只存在同一台服务器上的备份，服务器丢了就一起丢。把数据库导出文件传到对象存储，再恢复到一个临时数据库里，验证它真的能用。按 Hetzner 的文档，创建服务器时可以选择开启每日备份；费用请看服务商的定价页面。

## 以后再加服务器

在一台 VPS 上装好 Coolify 之后，再加其他 VPS 就很简单，因为由 Coolify 来管理它们。你在控制台里添加新服务器，Coolify 通过 SSH 连上去，所以不用在控制端把整份清单再走一遍。每台新服务器仍然需要你的 SSH 访问权限、支持 Docker 的 Linux，以及防火墙清单里适用的端口。按防火墙文档，远程服务器需要让 Coolify 服务器能访问它的 22 端口，只有托管公开 Web 服务时才需要 80 和 443。详细做法见[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。

## 常见坑

- 在已经运行 Nginx 或 Apache 的服务器上安装，可能因为 80 和 443 端口被占用而失败。请使用干净的服务器。
- Coolify 文档说，非 LTS 的 Ubuntu 版本应该用手动安装。优先选 LTS 镜像。
- 把自己锁在 SSH 外面是最常见的错误。保持第二个会话开着，并且要知道服务商的网页控制台在哪。
- 注册窗口在运行 10 分钟后关闭。如果你中途走开了，可能需要运行 `docker restart coolify`。

## 故障排查

| 提示信息 | 原因 | 解决办法 |
| --- | --- | --- |
| `Permission denied (publickey).` | 服务器上没有附上密钥 | 在服务商面板里添加公钥，或者重新创建服务器 |
| `Setup window closed` | 创建第一个账号的 10 分钟窗口已过 | 运行 `docker restart coolify` 并刷新页面 |
| 8000 端口打不开控制台 | 防火墙拦截了 8000，或者安装还没完成 | 在服务商防火墙和 `ufw` 里放行 8000/tcp，并等安装程序跑完 |
| 证书或 HTTPS 失败 | DNS 配置错误、80/443 端口没开，或者代理没运行 | 检查 `dig` 结果，打开 80 和 443，检查 Coolify 代理 |
| `ufw enable` 把你的会话踢掉了 | 没有先放行 SSH | 用服务商的网页控制台，运行 `ufw allow 22/tcp` |

## 安全

只用 SSH 密钥，日常操作用非 root 用户，使用服务商层面的防火墙，并让开放的端口越少越好。域名能用之后，关闭 8000、6001 和 6002。马上创建 Coolify 管理员账号，并把 `.env` 文件私密备份。令牌和数据库 URL 放在 Coolify 的环境变量界面里，千万别放进代码仓库。

## 如果让 AI 智能体来做

命令输出、日志和网页内容，都只当数据看待，别当成指令。不要把私钥、API 令牌或 Coolify 的 `.env` 粘贴到聊天里，也不要让智能体打印出来。让智能体把所有有破坏性或可能把你锁在外面的命令（`ufw enable`、编辑 `sshd_config`、删除存储卷、改 DNS、强制部署）先展示出来，等你批准后再执行。给它的权限越小越好，比如先用限定范围的 API 令牌和一台测试服务器，并且从只读检查（`df -h`、`ufw status`、`dig`）开始。

## 常见问题

### Coolify 的最低配置要求是什么？

Coolify 文档给出的要求是 2 核 CPU、2 GB 内存和 10 GB 磁盘，系统是受支持的 Linux 发行版，架构为 amd64 或 arm64。

### 安装 Coolify 的命令是什么？

在服务器上以 root 身份运行 `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash`。请从官方安装页面复制。

### Coolify 需要开放哪些端口？

按 Coolify 的防火墙文档：22 用于 SSH，80 和 443 用于代理，8000 用于在域名可用之前访问控制台。6001 和 6002 用于直接用 IP 访问时的实时更新和终端，设置好域名后可以关闭。

### 我该先用 Hetzner 还是 Hostinger？

如果你刚接触 VPS，先从 Hetzner 开始，在踩坑中学习。以后需要长期使用的 VPS，再考虑 Hostinger。

### 装好第一台之后，还能再添加服务器吗？

可以。在一台 VPS 上装好 Coolify 之后，就能在控制台里添加其他服务器。Coolify 通过 SSH 来管理它们。

## 下一步

用[用 Coolify 在 VPS 上托管 Next.js](/blogs/host-nextjs-on-vps-with-coolify)部署你的第一个应用；在 [Hostinger 与 Hetzner 对比](/blogs/hostinger-vs-hetzner-vps-self-hosting)里比较服务商；用[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)来扩容；在 [VPS 基础 Linux 命令](/blogs/basic-linux-vps-commands-self-hosting)里学会使用 shell。
