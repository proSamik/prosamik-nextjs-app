---
title: 如何在 Mac 上用 RDP 远程控制 Linux
seoTitle: Mac 远程桌面连接 Linux：用 RDP 控制 Ubuntu 桌面
description: 在 Ubuntu 上配置 xrdp 和 XFCE，用 macOS 的 Windows App 连接，解决黑屏问题，并了解什么时候该选 GNOME Remote Desktop 或 VNC。
category: 远程访问
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: mac 远程桌面连接 linux
keywords: [mac rdp 连接 linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp 黑屏, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip 是一款支持接入 MCP 服务器的 AI 视频编辑器，可以把远程 Linux 桌面的录屏剪成简短的演示视频或 bug 片段。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 追踪关键词排名与 AI 搜索引用，帮你确认远程访问教程有没有被搜到。
---

这篇文章教你在 Mac 上通过 RDP 查看并操作 Ubuntu 桌面：在 Ubuntu 上安装 `xrdp` 和 XFCE，用微软的 Windows App 连接，再解决常见的黑屏问题。如果你想给一台没有显示器的 Ubuntu 机器配一个桌面，让智能体通过 MCP 服务器来操作，这也是最省事的办法。

文中的命令来自 Ubuntu 和 xrdp 的文档以及社区文章，核对日期是 2026-11-17。我自己没有在 Linux 上完整跑过这套配置，没法验证的地方我都会标出来。

![示意图：Mac 上的 Windows App 用 <vm-ip> 添加电脑，通过 TCP 3389 的 RDP 连接 Ubuntu 上的 xrdp 服务。xrdp 读取写有 xfce4-session 的 ~/.xsession，每次登录启动一个新的 X11 XFCE 会话，桌面控制 MCP 服务器可以在其中运行。注意：跨网络时用 ssh -N -L 3390:127.0.0.1:3389 建隧道；遇到黑屏就用 XFCE 而不是 GNOME，并退出本地会话。](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## 快速结论

1. 在 Ubuntu 上执行：`sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. 只有 `ufw` 处于启用状态时才需要开放 3389 端口：`sudo ufw allow 3389/tcp`
5. 在 Mac 上打开 Windows App，选择 Add PC，输入 Ubuntu 的 IP，用 Ubuntu 的用户名和密码登录。
6. 确认该用户没有同时登录在物理屏幕或控制台上。

## 准备工作

你需要一台 Ubuntu 机器，上面有一个设置了密码的用户，还要知道它的 IP 地址（用 `ip -br addr` 查看），以及一台在同一网络里的 Mac。UTM 虚拟机用 Shared Network 时，地址通常是 `192.168.x.x`。如果能先用 SSH 连上去（[在 Mac 上通过 SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)），配置会轻松很多，因为可以直接从 Mac 的终端粘贴命令。

如果你想要接近本地应用的体验，支持剪贴板和动态分辨率，RDP 很合适。如果你想看的是已经在本地运行的那个会话，请看下面的 VNC 部分。

## 第 1 步：安装 xrdp 和轻量桌面

xrdp 是 Linux 上的开源 RDP 服务器。每次登录它都会新建一个 X11 桌面会话，所以 XFCE 这类轻量桌面最稳妥。微软针对 Ubuntu 远程桌面的指引用的也是 XFCE 加 xrdp 的组合。

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

安装程序问你选 `lightdm` 还是 `gdm3` 时，选哪个都行。xrdp 的远程会话不经过登录管理器。

## 第 2 步：让 xrdp 启动 XFCE

```bash
echo "xfce4-session" > ~/.xsession
```

请用将来要远程登录的那个用户来执行，不要用 root。xrdp 默认的 `startwm.sh` 会先找 `~/.xsession`。如果你想用 GNOME，要选基于 Xorg 的会话。不过在 xrdp 下用 GNOME 最容易出现黑屏和各种多余的弹窗，建议等 XFCE 跑通之后再试。

## 第 3 步：修复证书权限并启动服务

xrdp 会读取 `/etc/ssl/private` 下的 TLS 密钥。把 `xrdp` 用户加进 `ssl-cert` 组是标准做法，大多数 Ubuntu 上的 xrdp 教程也是这么写的。

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

看到 `active (running)` 就对了。服务器监听 TCP 3389 端口。

## 第 4 步：如果防火墙开着，放行端口

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

如果 `ufw` 显示 `inactive`，第二条命令可以跳过。条件允许的话，把规则限制成只允许你 Mac 的地址：`sudo ufw allow from <mac-ip> to any port 3389 proto tcp`。在 UTM 的 Shared Network 里，Mac 是虚拟网络的主机一侧，但我没有核实它的地址。用之前先查一下真实地址（比如在 Mac 上运行 `ipconfig getifaddr`）。

## 第 5 步：在 Mac 上用 Windows App 连接

Windows App 是取代 Microsoft Remote Desktop 的 macOS 应用。微软的概览页面写明，macOS 版 Windows App 可以连接远程电脑，而且连接远程电脑时可以不登录账号。微软官方文档针对的是 Windows 设备。用它连接 Linux 上的 xrdp 属于标准的 RDP 用法，但微软没有写进文档，所以请把它当作社区验证过的用法，而不是官方支持的功能。

1. 从 Mac App Store 安装 Windows App。
2. 点击 `+`，然后选择 Add PC。
3. 在 PC name 里填 Ubuntu 的 IP（就是你用 `ip -br addr` 查到的 `<vm-ip>`）。
4. 保存，然后双击这个条目。
5. 第一次连接时接受证书警告。
6. 在 xrdp 登录界面里选择 `Xorg`，然后输入 Ubuntu 的用户名和密码。

看到 XFCE 桌面就成功了。第一次登录可能要等几秒。

## 第 6 步：处理剪贴板和分辨率

剪贴板和动态分辨率都由 RDP 的通道来处理。在 Windows App 的设备设置里，检查剪贴板重定向，以及动态分辨率之类的分辨率选项。微软的概览页面把自定义显示分辨率和动态分辨率列为 Windows App 的功能。如果剪贴板突然不好用了，退出再重新登录，因为剪贴板辅助程序是按会话运行的。

## 改用 GNOME Remote Desktop（Ubuntu 24.04 及更新版本）

新版 Ubuntu 自带 `gnome-remote-desktop`，既可以共享你现有的桌面，也可以提供远程登录。GNOME 46 上游的设置路径是 Settings、System、Remote Desktop。其中 Remote Login 作为系统服务运行，只支持 RDP。

无显示器的远程登录目前还不太稳。Launchpad 上有一个 gnome-remote-desktop 的 bug，说用 Windows 的 `mstsc` 连接无头 RDP 会以黑屏收场（LP #2141992），还有一个报告说 24.04 上是白屏（LP #2089611）。2026 年 1 月的一次包更新 `gnome-remote-desktop 46.3-0ubuntu1.2`，据说回移植了持久的无头会话。这些我都没有测试过。用在服务器上，目前 xrdp 加 XFCE 更可预期。

## 什么时候选 VNC

如果你需要看到物理屏幕上的实际内容，或者目标机器跑的是 Wayland 而且改不了，就选 VNC。xrdp 的 RDP 默认给每个用户一个独立的会话，而 VNC 通常是镜像唯一的那个桌面。我在 [VNC 与 RDP 对比](/blogs/vnc-vs-rdp)里比较过这两者。

## 用智能体测试一下

能登录之后，同一个会话里就可以跑桌面控制的 MCP 服务器。请在 xrdp 会话里的终端启动它，因为显示器就在这个会话里（[Linux MCP 服务器配置](/blogs/linux-mcp-server-ubuntu-desktop-control)）。然后对智能体说：

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

如果想把这次运行录下来用于 bug 报告，可以用 [Subclip](subclip:inline-remote-session-clip)，它是支持接入 MCP 服务器的 AI 视频编辑器，能把屏幕录像剪成一个简短的片段。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 登录后黑屏，然后断开连接 | 会话启动失败，或者桌面是 GNOME | 用 `~/.xsession` 启动 XFCE；检查 `~/.xsession-errors` 和 `/var/log/xrdp-sesman.log` |
| 只有在本地也登录时才黑屏 | 同一个用户已经登录在控制台上 | 退出本地会话，或者换一个用户 |
| 连接失败或超时 | xrdp 没在运行、IP 不对，或者 `ufw` 拦了 3389 | `systemctl status xrdp`；`sudo ufw allow 3389/tcp` |
| 出现登录界面，但凭据反复要求输入 | 密码不对，或者 `~/.xsession` 属于别的用户 | 用正确的用户重新执行 `.xsession` 那一步 |
| `Oh no! Something has gone wrong`（GNOME） | GNOME 会话无法在 xrdp 环境里启动 | 改用 XFCE；这段原文经常有人报告，我没有复现过 |
| 反复弹出 "Authentication required to create a color managed device" | polkit 的 colord 规则 | Ubuntu 上的 xrdp 常见问题；加一条 polkit 规则可以解决，但我没有验证 |
| xrdp 日志里出现证书或密钥权限错误 | `xrdp` 读不了 TLS 密钥 | `sudo adduser xrdp ssl-cert`，然后重启 xrdp |
| 剪贴板不同步 | 会话辅助程序停了 | 退出再登录；检查 Windows App 里的剪贴板设置 |

## 安全

RDP 暴露的是一个完整的交互式登录，里面的桌面控制 MCP 服务器可以点击、输入和读取文件。这两样都要保持私有。

- 在 VM 上用一个一次性的 Ubuntu 用户，并留一份可以恢复的快照。
- 千万不要在路由器上转发 3389 端口，也不要对公网开放。RDP 是常见的攻击目标。
- 如果需要跨网络使用，请走隧道：`ssh -N -L 3390:127.0.0.1:3389 user@IP`，然后让 Windows App 连接 `127.0.0.1:3390`。
- 使用强密码，VM 里不要放 SSH 密钥、浏览器会话或令牌。
- 会话里的任何 MCP 服务器都绑定到 `127.0.0.1`。

## 常见问题

### 怎么在 Mac 上远程桌面连接 Linux？
在 Ubuntu 上安装 `xrdp`，配置 XFCE 会话，然后在 Mac 上用 Windows App 通过 Ubuntu 的 IP 连接，用 Ubuntu 的用户名和密码登录。

### Windows App 能连 xrdp 吗？
Windows App 通过 RDP 连接远程电脑，而 xrdp 讲的就是 RDP。微软的文档针对的是 Windows 目标机，所以连接 Linux 是社区验证过的用法，而不是官方文档里写明的。

### 为什么用 xrdp 会黑屏？
常见原因是桌面在 xrdp 里启动不了（通常是 GNOME），或者同一个用户已经在本地登录了。用 `~/.xsession` 启动 XFCE，并退出控制台会话。

### xrdp 该用 XFCE 还是 GNOME？
先用 XFCE。它更轻，在 xrdp 下也更可预期。GNOME 在有些环境里能用，但很多黑屏案例都出在它身上。

### xrdp 用哪个端口？
TCP 3389。在 `ufw` 里只对可信地址开放，或者通过 SSH 隧道转发。

## 下一步

配合[在 Mac 上通过 SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)来安全访问，再看 [Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)，让智能体来操作桌面。想了解无头测试机，请看[虚拟机指南](/blogs/virtual-machine-mcp-server-linux-test-automation)，协议怎么选则看 [VNC 与 RDP 对比](/blogs/vnc-vs-rdp)。

如果你在写远程访问方面的教程，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它们的排名和 AI 搜索引用。
