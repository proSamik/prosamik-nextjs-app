---
title: 如何搭建虚拟机 MCP 服务器，实现 Linux 测试自动化
seoTitle: 用虚拟机 MCP 服务器跑 Linux 自动化测试
description: 选好虚拟机或专用 Ubuntu 主机，装上桌面，再设计由智能体驱动的 Linux 图形界面测试。内容涵盖留存证据、黄金镜像和应对测试不稳定的办法。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: 虚拟机 mcp 服务器
keywords: [vm mcp server, linux 自动化测试 智能体, xvfb mcp, 无头 ubuntu 桌面, 黄金镜像 虚拟机测试, 专用 ubuntu 主机 mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip 是支持接入 MCP 服务器的 AI 视频编辑器，可以把测试运行的录屏剪成短视频，附在失败的 CI 记录里。
rankizzBlurb: Rankizz 提供网页应用、REST API 和 MCP 三种方式，用来调研关键词、追踪排名和 AI 搜索引用，方便你看看自己的测试自动化教程有没有被搜到。
---

这篇文章教你搭一台 Linux 机器（虚拟机或物理机都行），让 AI 智能体通过桌面控制类 MCP 服务器来做测试，并教你怎么设计测试，让同一个测试跑两次得到同样的结果。内容与虚拟化软件无关。想看 UTM 的具体步骤，请读 [UTM 指南](/blogs/utm-mcp-server-linux-test-automation)；想看服务器本身怎么安装，请读 [Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)。

这是一篇调研型指南，已在 2026-11-17 对照上游文档核实过。Linux 这套方案我还没有实际跑过。我实际跑过的是 Windows 版本：UTM 里的 Windows 11 ARM64 虚拟机，网络用 Shared Network（`192.168.x.x` 地址），`windows-mcp` 监听 8000 端口。下面的架构和它是一样的。

![示意图：不管目标是虚拟机、独立的 Ubuntu 机器还是云实例，先检查 $DISPLAY 有没有设置。有的话，直接用现有的 X11 会话。没有的话，装 XFCE 加 xrdp，或者试试 Xvfb 加窗口管理器和 dbus-run-session。computer-use-linux 在这个会话里带 token 运行在 127.0.0.1:5200，Mac 上的智能体通过 SSH 隧道连过去。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## 先说结论

1. 选定目标：Mac 上的虚拟机，或者一台专用的 Ubuntu 主机。
2. 确认它有 X11 桌面会话。如果是无头主机，就加装 XFCE 配 xrdp，或者用虚拟显示。
3. 安装桌面控制类 MCP 服务器（`computer-use-linux`），只绑定回环地址，并设置令牌。
4. 从 Mac 通过 SSH 隧道连过去。
5. 给干净状态打快照或做镜像，跑智能体测试，收集截图，然后还原。

## 各部分如何配合

智能体留在 Mac 上。MCP 服务器运行在 Linux 机器里，就在它要控制的图形会话中。智能体通过 HTTP 与它通信，通常要经过隧道。

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

这种布局不关心目标是什么，所以一套方案可以同时覆盖虚拟机、闲置的台式机和云实例。

## 选择目标

决定重置方式的是目标，而不是智能体。各个选项的快照和网络能力，我尽量对照它们的文档查过。下表里 Parallels、VMware Fusion 和 VirtualBox 的内容属于通用常识，我没有测试过。

| 目标 | 重置方式 | 与 Mac 的网络 | 备注 |
|---|---|---|---|
| UTM（免费） | `utmctl snapshot`、克隆 | Shared Network，`192.168.x.x` | 见 [UTM 指南](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels、VMware Fusion | 内置快照 | NAT 或仅主机 | 付费；请确认你的版本是否支持 ARM64 Ubuntu |
| VirtualBox | 快照 | NAT、仅主机 | 对 ARM64 Mac 主机的支持相对较新，建议先核实 |
| 专用 Ubuntu 主机 | 磁盘镜像或重装系统 | 同一局域网，普通 SSH | 真实硬件、真实内核，没有快照 |
| 云上的 Ubuntu 实例 | 镜像或快照 | 公网 IP，所以只能走 SSH 隧道 | 千万别开放 MCP 端口 |

除了 Mac，我还有一台跑 Linux 内核的专用 Ubuntu 机器。拿它做真机测试很合适，但重置成本更高，所以破坏性测试最好用虚拟机。

## 第 1 步：给机器装上桌面

桌面控制类服务器需要一个正在运行的图形会话。先检查一下：

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

如果两个都是空的，说明这是一台无头服务器。你有两个选择。

**方案 A：XFCE 加 xrdp。** 你会得到一个真实的桌面，还能用 RDP 看着它。XFCE 是轻量的 X11 桌面，微软自己的 Ubuntu 远程桌面指南用的也是这种做法。

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

先按 [RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux) 里的步骤从 Mac 连一次，再在该会话里的终端启动 MCP 服务器。xrdp 创建的会话有自己独立的 X 显示，所以服务器必须在这个会话里运行，不能在 SSH 里启动。

**方案 B：虚拟显示。** 对没人盯着的 CI，可以用 `Xvfb` 或 `Xvnc` 创建一个没有显示器的显示。例如先执行 `Xvfb :99 -screen 0 1280x800x24 &`，再执行 `export DISPLAY=:99`。裸 Xvfb 没有窗口管理器、D-Bus 会话和 AT-SPI，而 `computer-use-linux` 依赖的无障碍树需要它们，所以还得启动窗口管理器和会话总线（`dbus-run-session`）。这个组合我没有测试过，也没能确认上游是否支持，所以只当作实验。

## 第 2 步：安装服务器并安全绑定

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

按上游 README 的说明，端点是 `/mcp`，请求需要带 `Authorization: Bearer <token>`，绑定到非回环地址则需要 `--allowed-host`。先运行 `computer-use-linux doctor | jq .readiness`，把阻塞项都修好。

如果你用的是只支持 stdio 的服务器，比如微软的 Hybrid Computer Use，就需要多一步启动或桥接。`supergateway` 的文档给出的命令是 `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`。我没有拿桌面类服务器试过。

## 第 3 步：从 Mac 连过去

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

然后用一个能说明用途的名字注册它，比如 `linux-vm`。SSH 的基础用法见 [SSH into a Linux VM from a Mac](/blogs/ssh-into-linux-vm-from-mac)。Windows 上的同类做法见 [SSH into a Windows VM from a Mac](/blogs/ssh-into-windows-vm-from-mac)。

## 第 4 步：制作黄金镜像

黄金镜像就是一台干净的机器：只装了系统、桌面会话、MCP 服务器和你的应用，别的什么都没有。每次测试都从它开始。

- 装好应用和依赖，然后在 X11 会话里登录一次。
- 关掉锁屏、屏保和通知。智能体丢失桌面，最常见的原因就是锁屏。
- 固定分辨率、主题和语言。布局一变，按坐标点击就会失效。
- 打快照；如果是专用主机，就保存一份磁盘镜像。
- 应用或系统更新后重新制作镜像，并记下日期。

## 第 5 步：设计智能体能跑的测试

智能体不擅长模糊的目标，却很擅长短小、可检查的步骤。测试就按这个思路来写。

- 一个测试只验证一个行为。“新建项目并保存”是测试，“试用一下应用”不是。
- 每一步都写明预期的证据：窗口标题、磁盘上的文件、对话框文字。
- 应用支持的话，优先用无障碍树操作（`perform_action`、`set_value`），少用像素点击。服务器两种都提供。
- 每一轮开始时都先调用 `get_app_state`，并把它返回的 `snapshot_id` 用于元素操作。过期的 ID 会被拒绝。
- 每一步都要有通过或失败的结论，并让智能体在第一次失败时就停下。

## 第 6 步：收集证据，控制不稳定

让智能体每一步之后都截一张图。服务器通过 HTTP 以内联方式返回截图，因为 HTTP 模式会拒绝 `screenshot_file_path`，所以保存截图要由智能体客户端来做。

要控制不稳定，就在每次运行前还原黄金镜像，等待窗口或文件出现而不是 sleep，并且每个测试跑三遍再相信结果。如果一个测试只是偶尔通过，要改的是测试本身：加等待、用更精确的选择器，或者固定分辨率。别让智能体一直重试到通过为止。

想留住一次失败的运行，可以用 [Subclip](subclip:inline-failing-run-clip)。它是支持接入 MCP 服务器的 AI 视频编辑器，能把屏幕录像剪成短视频，附到 issue 里。

## 让智能体来测一遍

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `Cannot open display` | `DISPLAY` 未设置，或会话不对 | 在桌面会话里的终端启动服务器 |
| xrdp 登录后黑屏 | 会话启动脚本出错 | 见 [RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` 报告没有 AT-SPI | 裸 Xvfb，或没有会话总线 | 运行窗口管理器和 `dbus-run-session`，或者改用 XFCE |
| `404 Session not found` | 会话空闲超过一小时 | 重新初始化 MCP 会话 |
| 服务器返回 `403` | 缺少 `--allowed-host`，或带了 `Origin` 头 | 添加主机名，或保持回环地址并使用隧道 |
| 运行中智能体丢失桌面 | 锁屏或屏保 | 在黄金镜像里把两者都关掉 |
| 每次结果都不一样 | 两次运行之间没有重置 | 先还原黄金镜像 |

## 安全

这个服务器能点击、输入、读取屏幕，开启后还能执行 shell 命令。要假定机器上的一切对智能体都是可见的。

- 在虚拟机或可以随时清空的机器上，用一个一次性用户跑测试。先打快照或做镜像。
- 目标机上不要放 SSH 密钥、浏览器会话、云凭据或令牌。
- 不要设置 `COMPUTER_USE_LINUX_ENABLE_SHELL`。
- 绑定到 `127.0.0.1`，要求带上 Bearer 令牌，并通过 SSH 建隧道访问。绝不要把 5200 端口或任何 MCP 端口暴露到互联网上，云实例的公网地址更不行。
- 微软 Hybrid Computer Use 的 README 建议，不可信的任务要放在专用桌面或一次性虚拟机上运行。

## 常见问题

### Linux MCP 服务器一定要用虚拟机吗？
不用。只要有图形会话，专用的 Ubuntu 机器也行。虚拟机的主要好处是有快照，方便重置。

### 能用无头的 Ubuntu 服务器吗？
得先装上桌面才行。装 XFCE 和 xrdp，或者用带窗口管理器和会话总线的虚拟显示，这样才有东西可控制。

### 哪个虚拟化软件最合适？
只要能打快照，并且和 Mac 之间有私有网络，都可以。UTM 免费，本文也有对应说明，不过 MCP 的配置在 Parallels、VMware Fusion 和 VirtualBox 上是一样的。

### 怎样让智能体测试可重复？
每次都从黄金镜像开始，固定分辨率和主题，等待条件成立而不是定时，并且每个测试多跑几遍。

### 能在 CI 里跑吗？
理论上可以，需要虚拟显示和一个你能控制的 runner。我没有测试过，Xvfb 这条路也还没验证。

## 下一步

先在 UTM 指南的基础上手动跑一遍，再做自动化。可以看 [UTM 指南](/blogs/utm-mcp-server-linux-test-automation)、[Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)，以及 Windows 和 macOS 的对应文章：[Windows 版虚拟机 MCP 服务器](/blogs/virtual-machine-mcp-server-windows-test-automation)和 [macOS 版](/blogs/virtual-machine-mcp-server-macos-test-automation)。

如果你也在发布自己的测试自动化文章，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它们的排名和 AI 搜索引用情况。
