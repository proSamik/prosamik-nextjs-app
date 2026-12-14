---
title: 如何从 Mac 通过 SSH 连接 Linux 虚拟机
seoTitle: Mac SSH 连接 Linux 虚拟机：密钥登录与隧道教程
description: 在 Ubuntu 上安装 OpenSSH，查到虚拟机 IP，用 ed25519 密钥从 macOS 登录，加固 sshd，再通过隧道访问只监听 localhost 的 MCP 服务器。
category: 远程访问
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: mac ssh 连接 linux
keywords: [mac ssh 连接 linux 虚拟机, ubuntu 安装 openssh-server, ssh-copy-id mac, ssh 隧道 mcp, utm ubuntu ssh, mac ssh config]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，适合把远程 Linux 操作的终端加桌面录屏剪成简短的演示视频。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 追踪关键词排名与 AI 搜索引用，帮你看看这类教程有没有被搜到。
---

这篇教程带你从一台全新的 Ubuntu 出发，做到在 Mac 上直接运行 `ssh linux-vm`：用密钥登录、不用密码，还能通过 SSH 隧道访问只监听 localhost 的 MCP 服务器。UTM 虚拟机、其他虚拟机或者一台专用的 Ubuntu 机器都适用。

命令来自 Ubuntu 的 OpenSSH 文档和标准的 OpenSSH 工具，我在 2026-11-17 核对过。我自己没有在 Linux 虚拟机上跑过这套流程，实际操作过的是用 SSH 连接 Windows 11 的 UTM 虚拟机，详见 [如何从 Mac 通过 SSH 连接 Windows 虚拟机](/blogs/ssh-into-windows-vm-from-mac)。

![示意图：在 Mac 上，MCP 客户端或 curl 访问 http://127.0.0.1:5200/mcp。ssh -N -L 把 Mac 的 5200 端口通过 22 端口的 SSH 转发到 Ubuntu 虚拟机的 ssh.service，在 drop-in 文件里设好 PasswordAuthentication no 之后它只接受密钥。隧道的终点是虚拟机回环地址 127.0.0.1:5200，computer-use-linux 在那里带着 bearer token 监听。网络上只能访问到 22 端口。](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## 快速回答

1. 在 Ubuntu 上：`sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. 查 IP：`ip -br addr`
3. 在 Mac 上：先 `ssh-keygen -t ed25519`，再 `ssh-copy-id user@IP`
4. 用 `ssh user@IP` 登录
5. 在 `/etc/ssh/sshd_config.d/` 下放一个文件，关闭密码登录
6. 给 MCP 服务器建隧道：`ssh -N -L 5200:127.0.0.1:5200 user@IP`

## 第 1 步：在 Ubuntu 上安装 SSH 服务器

Ubuntu 桌面版不一定自带 SSH 服务器。装好之后设为开机启动。注意 Ubuntu 上的服务名是 `ssh`，不是 `sshd`。

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

看到 `active (running)` 就对了。如果之后登录提示 `Connection refused`，多半是这一步没做好。

## 第 2 步：查看虚拟机的 IP 地址

```bash
ip -br addr
```

找到状态为 `UP`、地址形如 `192.168.x.x/24` 的那一行。UTM 使用 Shared Network 时，虚拟机通常在 `192.168.x.x` 网段，我的 Windows 虚拟机也是私有的 `192.168.x.x` 地址。你也可以在 Mac 上运行 `utmctl ip-address "Ubuntu"`，UTM 的文档里有这条命令，不过我没能核实它的输出格式。UTM 的网络页面说明，Shared Network 下宿主机和虚拟机可以直接互通；Host Only 网络无法上网，Bridged 则会让虚拟机直接接入你的局域网。

## 第 3 步：从 Mac 用 SSH 登录

macOS 自带 `ssh`。用户名填你在 Ubuntu 里创建的那个。

```bash
ssh <user>@<vm-ip>
```

第一次连接会出现指纹确认提示：`Are you sure you want to continue connecting (yes/no/[fingerprint])?`，输入 `yes`，然后输入密码，就会进入 Ubuntu 的 shell 提示符。

## 第 4 步：改用密钥认证

密钥比密码更安全，各种工具也能免提示连接。Ubuntu 的文档推荐 ed25519。

在 Mac 上执行：

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

最后一条命令应该不会再要求输入账户密码。如果你给密钥设了口令，它可能会让你输入口令。如果仍然要密码，检查虚拟机上的 `~/.ssh/authorized_keys` 是否对其他用户可写，可以用 `chmod go-w ~/.ssh/authorized_keys` 去掉写权限。

## 第 5 步：在 `~/.ssh/config` 里设置简短别名

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

现在直接 `ssh linux-vm` 就能连上。UTM 虚拟机重启后 IP 可能会变，如果连接超时，记得更新 `HostName`。

## 第 6 步：用 scp 和 rsync 拷贝文件

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` 只传有变化的文件，反复同步测试数据时更合适。两者用的是同一把 SSH 密钥。

## 第 7 步：只在需要时才开放防火墙

Ubuntu 上的 `ufw` 通常是未启用状态。先检查一下：

```bash
sudo ufw status
```

如果显示 `active`，先放行 SSH 再做别的，否则可能把自己锁在外面：

```bash
sudo ufw allow OpenSSH
```

用 SSH 隧道的话，根本不需要开放任何 MCP 端口。

## 第 8 步：密钥登录成功后关闭密码登录

一定要先在另一个终端确认密钥登录没问题再做这一步。Ubuntu 的文档用的是 drop-in 文件，它的优先级高于 `sshd_config`，因为 Ubuntu 在文件开头就引入了 `sshd_config.d/*.conf`，而 OpenSSH 取第一个读到的值。

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

配置没问题的话，`sshd -t` 不会输出任何内容。在新的登录成功之前，别关掉当前会话。还可以按需加上 `PermitRootLogin no` 和一行 `AllowUsers <user>`。

## 第 9 步：用隧道访问 localhost 上的 MCP 服务器

桌面控制类的 MCP 服务器应该只监听虚拟机内的 `127.0.0.1`。用本地端口转发，Mac 就能访问它，网络上不用开放任何端口。比如 `computer-use-linux` 以 `--listen 127.0.0.1:5200` 运行时（[安装方法见这里](/blogs/linux-mcp-server-ubuntu-desktop-control)），在 Mac 上执行：

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` 表示不执行远程命令，`-L` 把 Mac 的 5200 端口转发到虚拟机回环地址上的 5200 端口。让它一直运行，然后在 Mac 的另一个终端里执行：

```bash
curl -i http://127.0.0.1:5200/mcp
```

按上游的说明，没带 Bearer 令牌的请求会返回 `401`，这说明隧道已经连到了服务器。接着把 MCP 客户端指向 `http://127.0.0.1:5200/mcp`，并带上 Bearer 请求头。想省事的话，可以在 `linux-vm` 的主机配置里加一行 `LocalForward 5200 127.0.0.1:5200`，之后用 `ssh -N linux-vm` 就行。

理论上也可以把 `ssh user@host computer-use-linux mcp` 当作 stdio 启动方式。但我没法确认它对桌面控制服务器是否可行，因为这类服务器需要桌面会话里的 `DISPLAY` 和 D-Bus 环境变量。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | 没装 `openssh-server`，或服务已停止 | `sudo apt install openssh-server`，`sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | IP 不对、虚拟机没开机，或被 `ufw` 拦截 | 重新查 `ip -br addr`；`sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | 没有安装 `openssh-server` | `sudo apt install openssh-server`（Ubuntu 上的服务单元叫 `ssh`） |
| `Permission denied (publickey)` | 密钥没装好，或权限不对 | `ssh-copy-id`；`chmod 700 ~/.ssh`；`chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | 虚拟机重建过，或 IP 被复用 | 执行 `ssh-keygen -R <vm-ip>`，然后重新连接 |
| `bind [127.0.0.1]:5200: Address already in use` | 本地端口被占用 | 换一个本地端口，例如 `-L 5201:127.0.0.1:5200` |
| 隧道正常但 `curl` 卡住 | MCP 服务器没在运行 | 在桌面会话里启动它 |
| 加固后被锁在外面 | 密码认证已关闭，又没有可用的密钥 | 用 UTM 的虚拟机控制台修改 drop-in 文件 |

## 安全

SSH 意味着完整的 shell 权限，所以要锁紧。如果后面挂着桌面控制的 MCP，它还能点击、输入和读取文件。

- 使用一次性用户，并准备好可以回滚的快照或克隆。
- 不要在虚拟机里放真实的 SSH 密钥、云凭证或浏览器会话。
- 密钥登录可用后就关闭密码登录，并给密钥加上口令。
- 绝不要通过路由器或向互联网转发 22 端口或 MCP 端口。
- 让 MCP 服务器绑定在 `127.0.0.1`，只通过 `-L` 访问。
- 不要用 `-L 0.0.0.0:...` 或 `-g`，它们会把转发的端口暴露给你所在的网络。

## 常见问题

### 如何从 Mac 通过 SSH 连接 Linux 虚拟机？
在虚拟机里安装 `openssh-server`，用 `ip -br addr` 查到 IP，然后在 macOS 终端里运行 `ssh user@IP`。用 `ssh-copy-id` 可以改成密钥登录。

### Ubuntu 上的 SSH 服务叫什么？
叫 `ssh`（`ssh.service`），所以用 `sudo systemctl enable --now ssh`，Ubuntu 官方文档也是这么写的。

### 为什么我的 UTM 虚拟机是 192.168.x.x 地址？
UTM 的 Shared Network 模式会把虚拟机放进由宿主机直接路由的网络，这个网段很典型。UTM 的文档介绍了这个模式，但没有写明具体网段。

### 能从 Mac 访问 localhost 上的 MCP 服务器吗？
可以，运行 `ssh -N -L 5200:127.0.0.1:5200 user@IP`，Mac 上的客户端就能用 `http://127.0.0.1:5200/mcp` 连接。

### 应该保留密码登录吗？
密钥登录能用之后就关掉。重启 `ssh` 之前，先开一个新会话确认能登录。

## 下一步

服务器的搭建见 [Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)，也可以看 [UTM 指南](/blogs/utm-mcp-server-linux-test-automation)。想亲眼看到桌面画面，可以用 [从 Mac 通过 RDP 连接 Linux](/blogs/rdp-from-mac-to-linux)。

如果你也在写这类教程，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它们的排名和被 AI 搜索引用的情况。
