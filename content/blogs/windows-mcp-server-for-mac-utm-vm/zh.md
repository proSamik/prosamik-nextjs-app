---
title: 如何在 Mac 上搭建 Windows MCP 服务器(UTM 里的 Windows 11 虚拟机)
seoTitle: Mac 上搭建 Windows MCP 服务器教程(UTM 虚拟机)
description: 把 UTM 里的 Windows 11 ARM 虚拟机变成 Windows MCP 服务器，让 Mac 上的智能体通过 HTTP 控制它。附完整命令、我踩过的构建报错和解决办法。
category: MCP 服务器
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, windows mcp 服务器, windows mcp server, utm windows 虚拟机, mac windows mcp, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip 是一款支持接入 MCP 服务器的 AI 视频编辑器，可以把 Windows 虚拟机里智能体测试的录屏，剪成只含失败步骤的短视频。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 服务器，追踪你发布的指南能否在搜索中排上名，以及是否被 AI 搜索引用。
---

照着这篇指南做完，你 Mac 上的智能体（我用的是 Claude Code）就能对 UTM 里的 Windows 11 虚拟机截图、点击、输入、启动应用，而且每次 Windows 登录后服务器都会自动启动。你需要一台 Mac、装好 Windows 11 的 UTM，再加大约二十分钟。下面就是我实际走过的路径，包括耗掉我大部分时间的两个构建报错。

Windows MCP 服务器是运行在 Windows 里的程序，它把桌面操作暴露成 MCP 工具。智能体并不直接操作 Windows，而是通过网络调用 `Screenshot`、`Click`、`Type` 这类工具，由服务器去执行。我用的是开源项目 [Windows-MCP](https://github.com/CursorTouch/Windows-MCP)。

![示意图：Mac 上 Claude Code 里的 windows-vm 条目通过 HTTP 访问 8000 端口的 /mcp。在 UTM 中的 Windows 11 ARM 虚拟机里，请求经过放行 TCP 8000 的 Windows Firewall 规则，到达 windows-mcp serve，由它操作 Windows 桌面。计划任务 windows-mcp-server 在登录时启动服务器。curl 返回 400 Missing session ID，就说明 Mac 已经连上了。](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## 快速回答

在 Windows 虚拟机里，按这个顺序操作：

1. 把 UTM 的网络模式设为共享网络，然后启动 Windows。
2. 安装 uv：运行 `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`，然后重新打开一个 PowerShell。
3. 启动服务器：`uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. 在防火墙里放行 8000 端口（管理员权限的 PowerShell）。
5. 用 `ipconfig` 查出虚拟机的 IP，然后在 Mac 上运行 `curl -v http://<ip>:8000/mcp`。返回 `400 Bad Request: Missing session ID` 就说明通了。
6. 把 `http://<ip>:8000/mcp` 作为 HTTP 类型的 MCP 服务器添加到 Mac 上的智能体。
7. 运行 `windows-mcp install`，让它在登录时自动启动。

第 3 步之前请先看“安全”一节。这个服务器没有任何认证。

## 我的运行环境

| 项目 | 取值 |
|---|---|
| 宿主机 | MacBook，macOS |
| 虚拟化软件 | UTM，网络模式为共享网络 |
| 客户机 | Windows 11 ARM64 |
| 客户机 IP | `192.168.x.x` 网段内的地址（用 `ipconfig` 查你自己的） |
| uv | 0.13.9，用官方 PowerShell 安装脚本装的 |
| windows-mcp | 0.8.9（依赖 fastmcp） |
| Mac 上的智能体 | Claude Code，服务器条目名为 `windows-vm` |

上游说 Windows-MCP 需要 Python 3.14 或更高版本。我通过 uv 用 Python 3.12 跑起来了，所以在 ARM64 上这更像默认值，而不是硬性下限。x86 的 Windows 上结果可能不同。

## 第 1 步：把 UTM 设为共享网络

用共享网络就对了。UTM 文档说，宿主机负责转发流量，客户机和 Mac 共用一个网络，双方不用额外配置就能互相访问。打开虚拟机设置，进入“网络”，选择共享网络，然后启动 Windows。我的本来就是这个模式，所以什么都没改。其他模式以及各自的适用场景，见 [UTM 测试自动化那篇文章](/blogs/utm-mcp-server-windows-test-automation)。

## 第 2 步：在 Windows 上安装 uv

我的虚拟机里没装 `pip`，所以 `pip install uv` 报错 `The term 'pip' is not recognized`。其实根本用不着它。在 PowerShell 里运行官方安装脚本：

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

我看到的输出是这样的：

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

装完后请重新打开一个 PowerShell 窗口。如果不方便重开，就在当前窗口里把 uv 加进 PATH：

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## 第 3 步：启动服务器（绕开 ARM64 构建报错）

README 里那条最简单的命令 `uvx windows-mcp serve` 在我的虚拟机上跑不通。uv 选了 Python 3.15，找不到 `pyyaml` 的 Windows ARM64 预编译包，于是尝试自己编译：

```text
Microsoft Visual C++ 14.0 or greater is required
```

把 Python 固定到 3.12 后，`pyyaml` 没问题了，但 `cryptography` 50.0.2 又失败了。它需要 Rust 和 MSVC 链接器，而刚装好的 Windows 两样都没有（缺少 `link.exe`）。我试过用 winget 装 Visual Studio Build Tools，结果只装上了启动器，没有 C++ 工作负载，链接器还是缺。到这里我就放弃了。最后管用的办法，是让 uv 完全不要构建 `cryptography`，直接用预编译包：

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

这个窗口别关。`--host 0.0.0.0` 让服务器监听所有网卡，Mac 才连得上。`--allow-insecure-remote` 是我这个版本在无认证的情况下绑定非本地地址所必需的参数。上游 README 里没写它，README 记录的是 `--auth-key`。见“安全”一节。

## 第 4 步：在 Windows 防火墙里放行 8000 端口

如果 Mac 连不上，就放行这个端口。在管理员权限的 PowerShell 里运行：

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## 第 5 步：在 Mac 上验证

在 Windows 里用 `ipconfig` 查看客户机 IP（IPv4 那一行）。在 UTM 共享网络下，我的在 `192.168.x.x` 网段。然后在 Mac 上运行：

```bash
curl -v http://<vm-ip>:8000/mcp
```

预期输出（有删减）：

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

这个报错其实是好消息。普通的 GET 不是合法的 MCP 请求，服务器会拒绝它，这恰好证明 Mac 已经连上了服务器。如果 `curl` 一直卡住，说明服务器没在运行，或者被防火墙拦住了。见“故障排查”。

## 第 6 步：连接 Mac 上的智能体

把虚拟机作为 HTTP 类型的 MCP 服务器添加进去。在 Claude Code 里，按 Claude Code 文档这样写：

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

或者写进 `.mcp.json`：

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

其他客户端用来指定传输方式的键名不一样，但关键是那个 URL。在 Claude Code 里运行 `/mcp`，可以看到服务器是否已连接。

### 智能体能用到哪些工具

上游 README 列出了 21 个工具，包括 `Click`、`Type`、`Scroll`、`Shortcut`、`Screenshot`、`Snapshot`、`App`、`PowerShell`、`FileSystem`、`Clipboard`、`Process` 和 `Registry`。`Snapshot` 会返回一份智能体可以操作的界面描述。最危险的是 `PowerShell` 和 `Registry`。README 说可以用 `--exclude-tools` 限制工具列表，这个参数我自己没试过。

## 第 7 步：开机登录后自动启动

我不想让一个 PowerShell 窗口永远开着。Windows-MCP 有个 `install` 命令，会创建一个按用户生效的计划任务，名叫 `windows-mcp-server`。我运行的是：

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

我第一次带上了 `--allow-insecure-remote`，结果 `install` 拒绝了这个参数，所以别加。不加也能跑，用 curl 检查返回的还是同样的 400。它创建了：

- 计划任务 `windows-mcp-server`
- 位于 `C:\Users\<user>\.windows-mcp\start-server.cmd` 的包装脚本
- 同一文件夹里的日志 `server.log` 和 `server.error.log`

检查和管理的命令：

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

要移除它，运行同一条 `uvx ... windows-mcp uninstall`。登录时启动的任务，只有在有人登录之后才会运行。所以如果是无人值守的测试虚拟机，还得让 Windows 自动登录。这一步我还没设置。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `pip : The term 'pip' is not recognized` | 没装 Python 和 pip | 别用 pip，改用 uv 的 PowerShell 安装脚本。 |
| 刚装完 `uv` 就提示找不到 | 安装脚本改了 PATH，但已打开的终端没有重新加载 | 重新打开 PowerShell，或者按上面的方法设置 `$env:Path`。 |
| 构建 `pyyaml` 时报 `Microsoft Visual C++ 14.0 or greater is required` | uv 选了 Python 3.15，没有 ARM64 预编译包 | 加上 `--python 3.12`。 |
| 构建 `cryptography` 50.0.2 失败，提到 maturin、缺少 `link.exe` | Windows 上没有 Rust 和 MSVC 工具链 | 加上 `--no-build-package cryptography`。 |
| Mac 上的 `curl` 一直卡住 | 服务器没运行，或者 8000 端口被拦 | 检查服务器窗口，再添加防火墙规则。 |
| `400 Bad Request: Missing session ID` | 不是错误。普通 GET 不是合法的 MCP 调用 | 改用 MCP 客户端去连接。 |
| `install` 拒绝 `--allow-insecure-remote` | 在我的版本里这个参数只对 `serve` 有效 | 从 `install` 命令里去掉它。 |

## 安全

`--allow-insecure-remote` 的意思是：任何能访问 8000 端口的人，不需要密码就能控制这台虚拟机。点击、输入、读取屏幕，只要工具开着，甚至能运行 PowerShell。就当它是一个一直敞开的远程桌面。

我自己的做法，也是我的建议：

- 虚拟机保持在 UTM 共享网络里。不要通过路由器或隧道转发 8000 端口。
- 用一个一次性的 Windows 用户，里面不要有个人账号、浏览器登录状态或任何机密。
- 每次运行智能体前先拍一个 UTM 快照，出问题可以回滚。
- 上游文档里有 `--auth-key`（Bearer 令牌）、`--ip-allowlist`、`--tools` 和 `--exclude-tools`。这些来自 README，我没有实际运行过，依赖它们之前请先自己测试。另外，README 没有给 `install` 提供任何认证参数。
- 要停掉它：运行 `Stop-ScheduledTask -TaskName "windows-mcp-server"` 或 `windows-mcp uninstall`，再用 `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"` 关掉防火墙规则。

## 用智能体测一下

服务器连上后，把下面这段贴给 Mac 上的智能体。请换成真实的应用名，并确保有可回滚的快照。

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

如果某次运行失败了，一段失败步骤的录屏能省下很多解释。[Subclip](subclip:inline-test-recording) 是一款支持接入 MCP 服务器的 AI 视频编辑器，不用离开智能体工作流就能把那段录屏剪短。

## 常见问题

### 什么是 Windows MCP 服务器？

它是运行在 Windows 上的程序，把截图、点击、输入、启动应用这类桌面操作暴露成 MCP 工具。另一台机器上的智能体通过 stdio 或 HTTP 来调用这些工具。

### 没有虚拟机，能直接在 Mac 上运行吗？

不能。它控制的是自己所在的 Windows 桌面，所以必须有 Windows。在 Apple 芯片的 Mac 上，这意味着要用 UTM 这样的虚拟机，或者另找一台 Windows 电脑。

### 需要安装 Python 吗？

我没装。传入 `--python 3.12` 后，uv 会按需下载 Python 3.12。我自己从头到尾没装过 Python 或 pip。

### 为什么服务器在我的 ARM64 虚拟机上构建失败？

有些依赖（我这里是 `pyyaml` 和 `cryptography`）没有对应 uv 所选 Python 版本的 Windows ARM64 预编译包，uv 只好在没有 C++ 工具链的情况下尝试编译。把 Python 固定为 3.12，并加上 `--no-build-package cryptography` 就行。

### `--allow-insecure-remote` 安全吗？

只有在隔离的网络里、配合一次性虚拟机才算安全，因为它去掉了认证。需要更多保护的话，用 `--auth-key`，并且先验证它确实有效。

## 下一步

跑定时测试之后，UTM 的网络模式、快照和命令行控制就派上用场了，详见 [如何用 UTM MCP 服务器做 Windows 测试自动化](/blogs/utm-mcp-server-windows-test-automation)。想不打开虚拟机窗口就重启服务器或查看日志，可以设置 [从 Mac SSH 登录 Windows 虚拟机](/blogs/ssh-into-windows-vm-from-mac)。其他客户机系统也能照此办理：[macOS](/blogs/macos-mcp-server-computer-use) 和 [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)。
