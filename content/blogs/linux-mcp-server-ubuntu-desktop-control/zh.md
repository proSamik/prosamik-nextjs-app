---
title: 如何搭建 Linux MCP 服务器来控制 Ubuntu 桌面
seoTitle: Linux MCP 服务器搭建指南：控制 Ubuntu 桌面
description: 在 Ubuntu 上安装桌面控制型 Linux MCP 服务器，对比几个真实可用的方案，优先选 X11 而不是 Wayland，再通过 SSH 隧道让 Mac 上的智能体连接过来。
category: MCP 服务器
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp 服务器
keywords: [linux mcp, ubuntu mcp 服务器, linux 桌面 mcp 服务器, linux computer use, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip 是支持连接 MCP 服务器的 AI 视频编辑器，可以把智能体操作 Linux 桌面的过程剪成清晰的短片，用来提交 bug 或做演示。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 追踪关键词排名与 AI 搜索引用，用它就能知道这类指南有没有被搜到。
---

读完这篇指南，你会在 Ubuntu 桌面上跑起一个 MCP 服务器，让 AI 智能体可以截图、读取无障碍树、点击、输入和切换窗口。你还会知道怎样从 Mac 安全地连过去。如果你已经在用智能体操控 Windows 或 macOS，想要 Linux 版本，这篇就是为你写的。

先说句实话。这是一篇查资料写出来的搭建指南，命令来自上游的 README 和文档，核对日期是 2026-11-17。我还没有完整跑过这套 Linux 配置。我实际跑过的是 Windows 版（UTM 里的 Windows 11 ARM64 虚拟机，`windows-mcp` 通过 HTTP 暴露在 8000 端口），Linux 的结构一样：智能体在 Mac 上，MCP 服务器在你要控制的机器里。上游里没法确认的地方，我都会直接说明。

![示意图：Mac 上的 Claude Code 有一个 linux-vm 条目，指向 http://127.0.0.1:5200/mcp 并带 bearer token。ssh -N -L 5200 隧道连到在 Ubuntu on Xorg 桌面会话里启动的 computer-use-linux mcp --listen 127.0.0.1:5200。服务器读取 AT-SPI 无障碍树，用 xdotool、wmctrl 和 xprop 处理输入和窗口，在桌面应用里截图、点击、输入。不带 token 的请求返回 401，说明隧道已通。Wayland 需要更多配置，所以先从 X11 开始。](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## 简短结论

文档里最短的路径是：在 Ubuntu 的 X11 会话里运行 `computer-use-linux`，监听 localhost，再通过 SSH 隧道访问。

1. 用 "Ubuntu on Xorg" 登录 Ubuntu 24.04（用 XFCE 也行）。
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. 创建令牌文件，在桌面会话里运行 `computer-use-linux mcp --listen 127.0.0.1:5200`。
5. 在 Mac 上执行 `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`。
6. 在 MCP 客户端里添加 `http://127.0.0.1:5200/mcp`，并带上 Bearer 令牌。

## Linux 桌面控制型 MCP 服务器是什么

桌面控制型 MCP 服务器给智能体的输入方式和真人一样：屏幕、鼠标、键盘和窗口。它和 shell 或 SSH 类的 MCP 服务器不同，后者能执行命令，却看不到也点不了 GUI 应用。要测试 Linux 的 GUI 程序，需要前一种。只是装软件包、看日志的话，后一种就够了，两种也可以一起用。

大多数 Linux 服务器由三层组成。AT-SPI 提供按钮和输入框的结构化树，`xdotool`、`wmctrl` 这类 X11 工具负责注入输入和管理窗口，截图通道负责抓取像素。

## 真实可用的方案

下面每一个我都对照了上游页面。传输方式这一列很关键，因为你的智能体在另一台机器上。

| 服务器 | Linux 支持 | 传输方式 | 备注 |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME、KDE、Hyprland、niri、COSMIC、i3、Sway、通用 X11 | 默认 stdio；加 `--listen` 用 HTTP | Rust 编写，MIT 协议，发布在 npm 和 crates.io。X11 可用，但不是主要目标 |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | 通过 AT-SPI2、X11、XTest 支持 Linux X11；也支持 macOS 和 Windows | 仅 stdio（文档所述） | MIT 协议。Linux 二进制要从 Go 源码自己构建。README 提醒要用一次性虚拟机 |
| gui-user (Yaskawa-Global) | 通过 AT-SPI2 和 xdotool 支持 X11 | 未核对 | 在 Glama 上有收录，我没验证过 |
| desktop-mcp | 同名的 PyPI 包看起来只支持 Windows | 无 | 我没能确认有 Linux 版本，所以没有收进来 |

如果你在别的汇总文章里看到 `desktop-mcp` 或 `linux-computer-use`，请当作未验证的。我没找到能确认是面向 Linux 桌面的上游页面。

## 先选 X11，不要先碰 Wayland

X11 是更容易上手的第一步，因为 `xdotool`、`wmctrl` 和 XTest 点击、输入都不用征求许可。Wayland 默认不允许应用向其他窗口注入输入。`computer-use-linux` 靠 `/dev/uinput`、RemoteDesktop portal 或 GNOME Shell 扩展来解决，配置更多，还得注销重新登录。

有个坑。Ubuntu 25.10 及之后移除了 GNOME 的 Xorg 会话，登录界面里没有 "Ubuntu on Xorg" 这一项。Ubuntu 22.04 和 24.04 不受影响。如果你用的是更新的版本，就装 Xubuntu，或者加装 XFCE（`sudo apt install xfce4`）再选这个会话。

## 第 1 步：准备一个 X11 桌面会话

你需要的是已经登录的图形会话，而不只是一个 shell。在 Ubuntu 24.04 上，先注销，点你的用户名，再点齿轮图标，选 "Ubuntu on Xorg"。用下面的命令确认：

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

应该看到 `x11` 和类似 `:0` 的值。如果显示 `wayland`，说明会话选错了。

无头服务器上还没有会话。XFCE 配 xrdp 或虚拟显示的做法，见[虚拟机 MCP 服务器指南](/blogs/virtual-machine-mcp-server-linux-test-automation)。

## 第 2 步：安装服务器和 X11 辅助工具

安装上游 README 为 X11 列出的辅助工具：`xdotool` 负责输入，`wmctrl` 和 `xprop` 负责窗口。`xprop` 包含在 `x11-utils` 里。

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

你应该能看到子命令列表，里面有 `mcp`、`doctor` 和 `setup`。预编译二进制要求 glibc 2.28 或更高，Ubuntu 22.04 和 24.04 都满足。每个版本是否都有预编译的 ARM64 二进制，我没有核实。如果 npm 安装找不到，可以用 `cargo install computer-use-linux` 从源码构建。

之前有个聊天回答还建议装 `scrot`、`imagemagick` 和 `zenity`。我读到的 README 没有把它们列为必需，所以基础安装里我没加。

## 第 3 步：运行就绪检查

在桌面会话里，用已登录的同一个用户运行：

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

上游说明，`can_register_mcp_tools`、`can_build_accessibility_tree`、`can_send_development_input` 和 `can_query_windows` 应为 `true`，`blockers` 应为空。`doctor` 命令不会截图，所以在智能体第一次截图之前，截图通道可能显示为 `unverified`。

## 第 4 步：启动服务器，让 Mac 能访问

`computer-use-linux` 默认是 stdio。要给远程智能体用，就在回环地址上启动它的 HTTP 模式，并加上令牌：

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

按 README 所述，端点是 `/mcp`，客户端发送 `Authorization: Bearer <token>`，令牌缺失或错误会返回 401。如果绑定到 `0.0.0.0` 这类非回环地址，还要为每个客户端主机名加上 `--allowed-host NAME`。如果设置了 `COMPUTER_USE_LINUX_ENABLE_SHELL=1`，HTTP 模式会拒绝启动。这个端口是明文 HTTP，所以请保持在回环地址上，用隧道转发。

请在桌面会话里的终端启动它。服务器需要该会话的 D-Bus 和 AT-SPI，而单纯的 SSH 登录没有这些。

## 第 5 步：从 Mac 连过去

有三条路，按我会尝试的顺序列出。

1. **SSH 隧道连 HTTP 服务器（只用文档里写明的部分）。** 绑定保持在 `127.0.0.1`，转发端口即可。见[从 Mac SSH 登录 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)。
2. **私有网络里直接走 HTTP。** 绑定到虚拟机地址，配合 `--allowed-host` 和令牌。这和我的 Windows 配置一样，Mac 直接访问 `http://<vm-ip>:8000/mcp`。
3. **通过 SSH 跑 stdio，或者用桥接工具。** 对 Hybrid Computer Use 这类只支持 stdio 的服务器，可以用 `ssh user@host computer-use-linux mcp` 这样的方式启动，也可以用 `supergateway` 或 `mcp-proxy` 之类的桥接。`supergateway` 的上游文档给出的是 `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`，端点在 `/mcp`。`mcp-proxy` 的写法是 `mcp-proxy --port=8080 -- <cmd>`，默认绑定 `127.0.0.1`。这两个能否配合桌面控制型服务器使用，我没有验证。通过 SSH 启动 stdio 也没验证过，而且还得带上 `DISPLAY`、`DBUS_SESSION_BUS_ADDRESS` 和 `XDG_RUNTIME_DIR`。

走第 1 条路的话，在 Mac 上打开隧道：

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

然后测试一下。不带令牌的原始请求应该会被拒绝：

```bash
curl -i http://127.0.0.1:5200/mcp
```

按 README 应该看到 `401`。在 Windows 上做同样的检查，返回的是 `400 Bad Request: Missing session ID`。不管哪种，只要很快返回 HTTP 错误，就说明 Mac 已经连上了服务器。

## 第 6 步：连接 Mac 上的智能体

用 Claude Code 的话，通过 HTTP 加上令牌请求头来添加服务器：

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

其他客户端也只要这两个值：一个 URL，一个 Bearer 请求头。我把这个条目命名为 `linux-vm`，和我的 `windows-vm` 对应。

## 让智能体试一试

把下面这段贴给智能体。只在一台一次性机器的快照上运行。

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

服务器还提供 `list_windows`、`click`、`type_text`、`press_key` 和 `perform_action`。注意，正如服务器自己的说明所写，每一轮都应该先调用 `get_app_state`。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| curl 返回 `401` | 没带 Bearer 令牌 | 正常现象。让客户端发送 `Authorization: Bearer <token>` |
| 服务器返回 `403` | 主机不在允许列表，或请求里带了 `Origin` 头 | 加上 `--allowed-host NAME`；不支持浏览器客户端 |
| `404 Session not found` | 空闲会话一小时后过期 | 重新初始化 MCP 会话 |
| `doctor` 显示 blockers | 没有 AT-SPI 或 D-Bus，或会话不对 | 运行 `computer-use-linux setup`，并从桌面会话启动 |
| HTTP 模式下服务器拒绝启动 | 设置了 `COMPUTER_USE_LINUX_ENABLE_SHELL=1` | 取消这个设置，或改用 stdio |
| GNOME Wayland 下 `can_query_windows` 为 false | 缺少 Shell 扩展 | 运行 `computer-use-linux setup-window-targeting`，注销后重新登录，或者切换到 Xorg |
| 点击元素被拒绝 | `snapshot_id` 已过期 | 重新调用 `get_app_state`，使用新的 ID |

## 安全

桌面控制型服务器能点击、输入、读取屏幕上可见的文件，开启后还能执行 shell 命令。请把这台机器当成一次性的。

- 使用临时的 Ubuntu 用户，以及可以回滚的快照或克隆。
- 机器上不要放 SSH 密钥、浏览器登录态或 API 令牌。
- 保持 `run_shell` 关闭。它以服务器用户的全部权限运行。
- 绑定 `127.0.0.1`，使用 Bearer 令牌，并通过隧道访问。绝不要把端口暴露到互联网或路由器上。
- Microsoft 的 Hybrid Computer Use README 也说，不可信的任务应放在专用桌面或一次性虚拟机里。

想为 bug 报告录一段运行过程，可以用 [Subclip](subclip:inline-agent-run-clip)。它是支持连接 MCP 服务器的 AI 视频编辑器，很适合把智能体的屏幕录像剪成一段短片。

## 常见问题

### 有适用于 Linux 的 MCP 服务器吗？
有。`computer-use-linux` 和 Microsoft 的 Hybrid Computer Use 都能控制 Linux 桌面。也有 shell 和 SSH 类的 MCP 服务器，但它们看不到也点不了 GUI。

### Linux MCP 服务器能在 Wayland 上用吗？
`computer-use-linux` 支持几种 Wayland 桌面，但输入要经过 `/dev/uinput`、portal 或 GNOME Shell 扩展。X11 需要的配置更少，建议先从 X11 开始。

### Mac 上的智能体能用只支持 stdio 的 MCP 服务器吗？
原则上可以，通过 SSH 启动，或者用 stdio 转 HTTP 的桥接工具包一层。我没有在桌面控制型服务器上验证过这条路。`computer-use-linux` 自带 `--listen` HTTP 模式，绕开了这个问题。

### computer-use-linux 和 Hybrid Computer Use 该选哪个？
想要直接装包、还要远程 HTTP 模式，就选 `computer-use-linux`。想用一个 MCP 服务器同时覆盖 Linux、macOS 和 Windows，并且不介意为本地 stdio 从源码构建，就选 Hybrid Computer Use。

### 一定要用虚拟机吗？
不用。只要有图形会话，一台专用的 Ubuntu 机器也行。虚拟机只是让快照更方便。

## 下一步

如果你的 Linux 机器是 UTM 里的虚拟机，请看 [UTM 指南](/blogs/utm-mcp-server-linux-test-automation)。想要不依赖具体虚拟化软件的测试环境，请读[虚拟机指南](/blogs/virtual-machine-mcp-server-linux-test-automation)。Windows 版见 [Mac 上的 Windows MCP 服务器](/blogs/windows-mcp-server-for-mac-utm-vm)，macOS 版见 [macOS MCP 服务器与 computer use](/blogs/macos-mcp-server-computer-use)。

如果你也发布这类指南，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它的排名，以及有没有被 AI 搜索引用。
