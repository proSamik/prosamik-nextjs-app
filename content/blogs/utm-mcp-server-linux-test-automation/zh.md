---
title: 如何用 UTM MCP 服务器自动化测试 Linux 应用
seoTitle: 用 UTM MCP 服务器自动化测试 Linux 应用的方法
description: 在 Apple Silicon 的 Mac 上用 UTM 跑 Ubuntu ARM64 虚拟机，在里面装好桌面控制的 MCP 服务器，让 Mac 上的智能体去测试 Linux 图形界面应用。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp 服务器
keywords: [utm mcp, utm ubuntu 虚拟机, utm linux 客户机, apple silicon 装 ubuntu, utmctl 快照, mac linux 虚拟机自动化测试]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip 是一款能接入 MCP 服务器的 AI 视频编辑器，UTM 测试失败时的屏幕录制可以剪成一小段，直接附在 bug 报告里。
rankizzBlurb: Rankizz 追踪你的 UTM 和 MCP 教程在搜索中的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP。
---

读完这篇指南，你就能在 Apple Silicon 的 Mac 上用 UTM 启动一台 Ubuntu 虚拟机，在里面运行桌面控制的 MCP 服务器，再让 Mac 上的智能体打开你的 Linux 图形界面应用，把流程点一遍，并报告通过还是失败。本文只讲 UTM。服务器的通用安装方法和 Linux 上的 MCP 方案，请先看 [Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)。其他虚拟化软件见[虚拟机指南](/blogs/virtual-machine-mcp-server-linux-test-automation)。

这是一篇查资料整理出来的指南，不是踩坑实录。命令来自 UTM 官方文档和 `computer-use-linux` 的 README，核对日期是 2026-11-17。这套 Linux 方案我还没实际跑过。我跑过的是 Windows 版：UTM 里的 Windows 11 ARM64 虚拟机，用 Shared Network（得到 `192.168.x.x` 的地址），`windows-mcp` 跑在 8000 端口。下面的 Linux 流程照着这个思路来。

![示意图：在 Mac 上，Claude Code 里带 bearer token 的 linux-vm 条目经过 5200 端口的 ssh -N -L 隧道。在 UTM（QEMU 后端、Shared Network）里，它到达监听 127.0.0.1:5200 的 computer-use-linux。这个服务器在 Ubuntu on Xorg 会话中操作 MyApp，下面是客户机工具和 Ubuntu 24.04 ARM64。每次跑完，utmctl 恢复 clean-mcp-ready 快照。](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## 简短回答

1. 在 UTM 里创建 Ubuntu 24.04 ARM64 虚拟机，网络选 Shared Network。
2. 安装 `spice-vdagent`、`openssh-server`、`xdotool`、`wmctrl` 和 `x11-utils`。
3. 登录时选 "Ubuntu on Xorg"。
4. 安装 `@agent-sh/computer-use-linux`，带上令牌启动 `computer-use-linux mcp --listen 127.0.0.1:5200`。
5. 用 `utmctl` 给虚拟机打快照。
6. 在 Mac 上用 `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` 建隧道，客户端连 `http://127.0.0.1:5200/mcp`。

## 创建虚拟机之前要想清楚的事

在 Apple Silicon 上，用 ARM64 的 Ubuntu 镜像做虚拟化，别去模拟 x86。UTM 里模拟也能跑，但慢得多，而图形界面测试本来就够慢了。如果你的应用只有 x86 版本，先测它的 ARM64 构建。

UTM 有两种后端。下面是根据 UTM 文档和社区反馈整理的对比：

| 后端 | 适合做什么 | 注意事项 |
|---|---|---|
| QEMU | 显示选项、SPICE 工具、USB，功能最全 | 配置稍多一点 |
| Apple Virtualization | 配置简单，速度接近原生 | UTM 标注为实验性功能；QEMU 专属的设备设置不适用 |

我会从 QEMU 开始。UTM 的 Linux 客户机页面写道，SPICE 代理在 QEMU 上支持动态分辨率，剪贴板共享则两种后端都支持。我找到的一份基准测试显示，两种后端的 Ubuntu 启动和 CPU 性能相近，但只来自一个实验室，当参考就好。

Ubuntu Desktop 的 ARM64 ISO 随版本不同，有的有、有的没有。如果你要的版本找不到，常见做法是用 ARM64 Server ISO，再执行 `sudo apt install xfce4`。各版本目前有没有 Desktop ARM64 ISO，我没有逐一核实。

## 第 1 步：创建 Ubuntu 虚拟机

在 UTM 里创建虚拟机，挂载 ARM64 ISO，至少分配 4 GB 内存和 40 GB 磁盘，然后装完系统。用户名用一次性的，比如 `testuser`。网络保持 Shared Network 模式。

UTM 的网络页面写道，Shared Network 让宿主机直接转发流量，客户机和宿主机上的服务能互相访问，并推荐新虚拟机使用它。文档没写 IP 段。实际上客户机会拿到 `192.168.x.x`，和我的 Windows 虚拟机一样。

## 第 2 步：安装客户机工具

在客户机里安装 SPICE 代理和 SSH 服务器：

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` 是 UTM 文档里用于剪贴板共享的组件。`qemu-guest-agent` 提供时间同步和脚本支持，而 `utmctl exec` 需要客户机代理。装完重启一次。在 Mac 上复制一段文字，到客户机里粘贴，测试剪贴板是否正常。

## 第 3 步：登录时选 Ubuntu on Xorg

退出登录，点你的用户名，点齿轮图标，选 "Ubuntu on Xorg"。然后确认：

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10 及之后的版本移除了 GNOME 的 Xorg 会话，齿轮菜单里不会出现这个选项。请用 Ubuntu 24.04 LTS，或者装上 XFCE 并选择它的会话。

## 第 4 步：查虚拟机的 IP

在客户机里，或者在 Mac 上用 `utmctl`：

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

你应该看到类似 `192.168.x.x/24` 的地址。UTM 文档列出了 `ip-address`，但没给输出示例，所以请和 `ip -br addr` 的结果对照一下。重启后地址可能会变，要么固定下来，要么每次重新确认。

## 第 5 步：安装并启动 MCP 服务器

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

在桌面会话里的终端中启动，并指定令牌文件：

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

按 README 的说明，端点是 `/mcp`，不带 Bearer 令牌的客户端会收到 401。这个端口是明文 HTTP，所以我绑定到回环地址再走隧道，不绑定 `0.0.0.0`。如果你要绑定到虚拟机的地址，README 要求为每个客户端名称都加上 `--allowed-host`。

## 第 6 步：测试前先打快照

UTM 的脚本文档里有下面这些 `utmctl` 命令：

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

在服务器能正常工作之后、智能体动手之前打快照，每次运行完都恢复一次。如果你的 UTM 版本没有 `utmctl snapshot`，就用 UTM 窗口里的快照功能，或者克隆虚拟机。不同后端对快照的支持不一样，这点我没有核实，所以依赖它之前先试一次恢复。

## 第 7 步：从 Mac 连接

在 Mac 上打开隧道。SSH 的设置见[从 Mac SSH 登录 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)。

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

你应该看到 `401`。在我的 Windows 环境里，同样的验证结果是 `400 Bad Request: Missing session ID`。然后添加客户端配置，名字叫 `linux-vm`：

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## 第 8 步：驱动 Linux 图形界面应用测试

先在客户机里装好你的应用，然后粘贴下面这段提示词：

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

跑三遍，每遍之间恢复快照。如果结果不一样，说明是测试不稳定，不是智能体的问题。

想留证据的话，[Subclip](subclip:inline-test-run-clip) 能在它的 AI 编辑器里接入 MCP 服务器，用 AI 视频编辑器把失败的那次运行剪成一小段，是个不错的办法。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `ssh` 服务没装或没启动 | `sudo apt install openssh-server`，然后 `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | IP 不对，或虚拟机处于挂起状态 | 在客户机里重新执行 `ip -br addr` |
| 剪贴板不同步 | 缺少 `spice-vdagent`，或没在运行 | 安装后重启 |
| 分辨率一直很小 | QEMU 上的动态分辨率需要 SPICE 代理 | 安装 `spice-vdagent`；也可以试试支持 GPU 加速的显卡类型 |
| 齿轮菜单里没有 "Ubuntu on Xorg" | Ubuntu 25.10+ 去掉了 GNOME 的 Xorg 会话 | 用 24.04 LTS 或 XFCE |
| `utmctl exec` 失败 | 没有客户机代理 | 安装 `qemu-guest-agent` |
| curl 返回 `401` | 没带 Bearer 令牌 | 属于正常现象，客户端必须发送令牌 |
| 桌面渲染异常 | UTM 里 Linux 桌面不支持 Vulkan | 按 UTM 文档使用 VirGL 驱动 |

## 安全

智能体可以在客户机桌面上点击、输入，也能读取屏幕上的任何内容。虚拟机就是沙箱，别破坏这一点。

- 先打快照，每次运行后都恢复。
- 用一次性用户。客户机里不要放 SSH 密钥、浏览器登录状态或令牌。
- 不要启用 `COMPUTER_USE_LINUX_ENABLE_SHELL`。它以服务器用户的全部权限运行，开着它时 HTTP 模式会拒绝启动。
- 服务器在客户机内只监听回环地址，通过隧道进去。永远不要把这个端口转发到路由器或局域网。
- 共享文件夹和剪贴板同步会模糊边界。用不到的共享目录就关掉。

## 常见问题

### UTM 有 MCP 服务器吗？
UTM 本身不带。你要在 Linux 客户机里运行 `computer-use-linux` 这类桌面控制的 MCP 服务器，再从 Mac 连过去。启动、停止和快照可以在宿主机上用 `utmctl` 完成。

### Ubuntu 该用 QEMU 还是 Apple Virtualization？
建议先用 QEMU，它有 SPICE 工具和更多显示选项。Apple Virtualization 更简单也很快，但 UTM 把它标为实验性功能，QEMU 专属的设置不适用。

### Ubuntu 虚拟机会拿到什么 IP？
用 Shared Network 的话，一般是 `192.168.x.x`。在客户机里执行 `ip -br addr`，或者用 `utmctl ip-address` 确认。

### 能在 Apple Silicon 的 Mac 上运行 x86 的 Linux 应用吗？
UTM 可以模拟 x86，但会慢很多。建议用 ARM64 客户机，并测试应用的 ARM64 构建。

### 两次测试之间怎么重置虚拟机？
先创建快照或克隆，再用 `utmctl snapshot restore` 恢复。依赖它之前，先试一次恢复。

## 下一步

服务器方案请看 [Linux MCP 服务器指南](/blogs/linux-mcp-server-ubuntu-desktop-control)，测试设计请看[虚拟机指南](/blogs/virtual-machine-mcp-server-linux-test-automation)。同样流程的 Windows 版是 [用 UTM MCP 服务器自动化测试 Windows](/blogs/utm-mcp-server-windows-test-automation)，macOS 版是 [用 UTM MCP 服务器自动化测试 macOS](/blogs/utm-mcp-server-macos-test-automation)。

想知道这样的指南能不能在搜索中排上名、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索的引用情况。
