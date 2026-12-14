---
title: 如何搭建 macOS MCP 服务器，让 AI 操作你的 Mac
seoTitle: macOS MCP 服务器搭建教程：让 AI 操作 Mac 电脑
description: 安装 macOS MCP 服务器，授予辅助功能和屏幕录制权限，接入 Claude Code 或 Cursor，并看看能不能把它打包进 Electron 应用。
category: MCP 服务器
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: macos mcp
keywords: [mac mcp 服务器, macos computer use mcp, mac 上的 mcp server, macos 辅助功能 api mcp, peekaboo mcp, electron mcp 服务器]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频剪辑工具，还有 macOS 版应用，能把智能体运行时的录屏剪成干净的演示或 bug 复现片段。
rankizzBlurb: Rankizz 可以追踪关键词排名，看这类指南能不能排上去、有没有被 AI 搜索引用，支持网页应用、REST API 和 MCP。
---

读完这篇指南，你的 Mac 上会跑起一个 macOS MCP 服务器，隐私权限都配好了，还接入了 Claude Code 或 Cursor。智能体就能读取屏幕、点击、输入，并检查应用界面。我还会讲清楚这类服务器在哪些地方会失灵，以及能不能把它打包进 Electron 应用。

先说明一下信息来源：这套配置我还没有完整跑过一遍。下面的命令都来自各个项目上游的 README，查证日期是 2026-11-17。上游文档没写的地方，我都会注明。

![示意图：Claude Code 或 Cursor 通过 stdio 用 MCP 与 uvx macos-mcp serve 启动的 macos-mcp 服务器通信。在 TCC 框内，权限授予启动它的应用，例如 Terminal 或 Cursor，服务器用 Accessibility 点击、输入、读取 UI 树，用 Screen Recording 截图，从而操作 TextEdit、Finder 等 Mac 应用。标有 blocked 的箭头指向它无法操作的密码输入框和认证对话框。请在一次性用户或虚拟机上测试。](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## 先说结论

macOS MCP 服务器是一个本地进程，通过 Model Context Protocol 给 AI 智能体提供桌面工具（截图、点击、输入、读取辅助功能树）。最短的路径是：

1. 安装 `uv` 和 Python 3.11 或更高版本。
2. 注册服务器：`claude mcp add macos-mcp -- uvx macos-mcp serve`。
3. 打开“系统设置 > 隐私与安全性”，给启动服务器的应用（终端、Cursor 或 VS Code）开启 **辅助功能** 和 **屏幕录制**。
4. 重启那个应用，然后让智能体截一张图，并列出打开的窗口。
5. 除了第一次试跑，其他情况都建议用一个临时的 macOS 用户或虚拟机。

第 2 步是根据上游的 stdio 命令（`uvx macos-mcp serve`）拼出来的。README 里给的是 Claude Desktop 的 JSON 配置，没有 Claude Code 的写法。

## macOS MCP 服务器是做什么的

它向智能体暴露一小组桌面工具。大部分工具做的是三件事：看（截图和辅助功能树）、做（鼠标、键盘、应用和窗口控制）、跑脚本（Shell 或 AppleScript）。

底层有两套 API。**辅助功能 API** 让进程可以读取界面元素并发送输入，macOS 用辅助功能权限来管控它。**屏幕捕获** 则由屏幕录制权限管控。这两项都由 TCC（Apple 的“透明度、同意与控制”机制）强制执行，所以工具第一次运行时，macOS 会弹窗让你批准。

基于辅助功能的服务器比只靠截图的更可靠。智能体可以直接点名为“Save”的按钮，不用靠猜像素坐标。

## 怎么选 macOS MCP 服务器

目前没有统一标准。下面这些是我在上游仓库里确认过确实存在的选项，各自的定位不一样。

| 服务器 | 方式 | 安装（来自上游） | 备注 |
|---|---|---|---|
| Microsoft Hybrid Computer Use（`microsoft/Hybrid-Computer-Use`） | 跨平台；macOS 上用 AXUIElement 和 ScreenCaptureKit | 服务器名 `computer-use`，用 `computer-use mcp` 启动 | MIT 许可。提供 `AX` 和 `GUI` 两个工具。安装指南是 `docs/MCP.md`，但我没能从中确认 macOS 的权限步骤 |
| CursorTouch `MacOS-MCP` | 辅助功能 API | `uvx macos-mcp serve` | 需要 Python 3.11+ 和 uv。工具包括 Snapshot、Click、Type、Scroll、Shortcut、App、Shell。支持 stdio、SSE 和 streamable HTTP |
| `macos-computer-use-mcp`（PyPI） | 截图、输入、辅助功能树、OCR，以及针对特定应用的工具 | `pip install macos-computer-use-mcp` | Python 3.12+。v0.2.0 有 146 个工具。缺少权限不会阻止启动，只是工具会返回错误 |
| Peekaboo（`steipete/Peekaboo`） | 屏幕捕获加辅助功能；也有 CLI 和 Mac 应用 | `brew install openclaw/tap/peekaboo` 或 npm 包 `@steipete/peekaboo`（Node 22+） | MIT 许可。MCP 提供的工具和 CLI 一致。安装说明在 `docs/MCP.md` |
| AppleScript / osascript 类服务器 | 通过应用的 Automation 权限执行脚本 | 各不相同 | 适合备忘录、访达这类支持脚本的应用。对没有脚本字典的应用就不太行 |

Apple 官方提供的是底层能力，而不是现成的服务器：辅助功能 API、ScreenCaptureKit、AppleScript 和权限体系。我没有找到值得推荐的 Apple 官方 MCP 服务器。

做应用测试的话，先从以辅助功能为主的服务器入手（`macos-mcp` 或 Hybrid Computer Use）。只有应用的辅助功能数据太差时，才用以截图为主的那类。

## 安装服务器

如果还没装 uv，先装上，然后运行一次服务器，确认它能启动。

```bash
brew install uv
uvx macos-mcp serve
```

你会看到进程启动，然后停在那里等待标准输入。上游 README 说，从 v0.3.10 起，启动服务器时 macOS 会弹出辅助功能授权提示。按 Ctrl+C 停止它。

如果想让它登录后在后台自动运行，上游文档给出的命令是：

```bash
macos-mcp install
macos-mcp uninstall
```

如果想改用 localhost 上的 HTTP，而不是 stdio：

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

`--host localhost` 不要改，千万别绑定到局域网。

## 授予辅助功能和屏幕录制权限

打开“系统设置 > 隐私与安全性”，给启动服务器的应用开启两项权限。

- **辅助功能**：鼠标、键盘和界面检查。
- **屏幕录制**：截图。

macOS 把权限授予的是启动进程的那个应用，而不是 Python 脚本。如果 Claude Code 跑在“终端”里，就给终端授权；跑在 Cursor 里，就给 Cursor 授权。上游 README 还把 Python 和 uv 列在了辅助功能里。授权之后，先退出再重新打开那个应用；新权限常常要重启进程才会生效。

如果搞不清发生了什么，可以用重置命令 `tccutil reset ScreenCapture`（以及 `tccutil reset Accessibility`）。它只是清除记录，让 macOS 再弹一次窗，并不能授予权限。

## 接入 Claude Code 或 Cursor

Claude Code 一行命令就行。加上 `--scope user`，所有项目都能用。

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor 和 Claude Desktop 用的是 JSON。上游 README 给了 Claude Desktop（`~/Library/Application Support/Claude/claude_desktop_config.json`）的这段配置；Cursor 在它的 MCP 设置文件里读取的是同样的 `mcpServers` 结构。

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

改完配置后重启客户端，你应该能看到 `macos-mcp` 显示为已连接。

如果你还要操作 Windows 虚拟机，建议按目标给每个条目命名，比如 `macos-local` 和 `windows-vm`，这样智能体不会选错。Windows 部分见[如何在 UTM 虚拟机里运行 Windows-MCP](/blogs/windows-mcp-server-for-mac-utm-vm)，Linux 部分见[用 MCP 控制 Linux 桌面](/blogs/linux-mcp-server-ubuntu-desktop-control)。

## 用智能体测试一下

先发只读的请求，再做一个无害的操作。把下面这段贴过去：

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

正常情况下，你会得到屏幕截图的描述、窗口列表，以及显示着你输入内容的“文本编辑”。如果截图是空白的，或者工具报错，请看“故障排查”。

如果你想回看或分享这次运行，[Subclip](subclip:inline-test-recording) 是一款可以连接 MCP 服务器的 AI 视频剪辑工具，还有 macOS 版应用，很适合把录屏剪成一小段视频。

## 了解智能体能做什么、不能做什么

菜单、按钮、文本框、窗口管理、剪贴板和支持脚本的应用，智能体基本都能操作。但在一些特定场景下它会吃力。

- **安全输入框。** 密码框会启用安全事件输入，macOS 会拦截合成的键盘输入。`macos-mcp` 的 README 说得很直白：“Some specialized input fields may not properly receive keystrokes.”（部分特殊输入框可能无法正常接收按键）。
- **系统认证对话框。** 同一份 README 写着“Cannot interact with system authentication dialogs.”（无法与系统认证对话框交互）。这类对话框运行在受保护的环境里，只能由人来点。
- **辅助功能支持差的应用。** 自绘界面的应用几乎不向辅助功能 API 暴露任何信息，智能体只能退回到截图加坐标的做法。
- **其他权限。** `macos-computer-use-mcp` 还列出了 Automation（通过 AppleScript 控制日历、备忘录、邮件等）和给文件类工具用的“完全磁盘访问权限”。只授予你需要的。

## 把 macOS MCP 服务器打包进 Electron 应用

可以。你能把 MCP 服务器放进 Electron 应用，随应用一起安装到用户的桌面上，但最好是为自己的应用做一个功能收窄的服务器，别把什么都能控制的服务器打包进去。大致的做法如下。

1. Electron 主进程把打包好的 MCP 服务器作为子进程启动。服务器通过 stdio 通信，或者只监听 `127.0.0.1` 的 HTTP。
2. 用户的 MCP 客户端（Claude、Cursor、VS Code）来连接它。stdio 方式由客户端启动这个二进制文件；HTTP 方式则由用户添加本地 URL。
3. 你暴露的工具应该是针对应用自身的，比如 `myapp.get_ui_tree`、`myapp.click_element` 和 `myapp.get_logs`，而不是“点击屏幕上的任意位置”。

麻烦的地方在权限。TCC 把授权绑定在应用的代码签名、Bundle ID 和路径上。应用如果没签名，或者身份变了，macOS 就把它当成新应用，重新询问。我查到的资料说，子进程通常会继承“责任进程”的权限，但这条链也可能断掉，而且 Electron 默认的 helper bundle ID 很通用。这些都来自论坛和 issue 跟踪器的反馈，所以请自己实测。

实际落地时可以这样做：

- 用固定的 Developer ID 身份签名，并对应用做 **公证（notarize）**。更新时保持 Bundle ID 不变。
- 在 macOS 弹窗之前，先加一个首次运行页面，解释为什么需要辅助功能和屏幕录制。
- 如果你的工具只检查自己应用的界面，可能两项权限都用不上。优先用应用内的钩子（自己的渲染进程、DevTools 协议或 IPC 桥），而不是系统级控制。
- 千万别悄悄打包通用的 computer-use 服务器。那等于把用户整台 Mac 都交给了每一个连上来的智能体。

## 故障排查

| 报错或现象 | 原因 | 解决办法 |
|---|---|---|
| 截图是空白的，或工具报错 | 启动它的应用没有获得屏幕录制权限 | 在“隐私与安全性”里开启，退出并重新打开应用 |
| 点击和输入都没反应 | 没有授予辅助功能权限 | 给终端或编辑器开启辅助功能，并按 README 给 Python/uv 也开启，然后重启 |
| `permission_denied`（Hybrid Computer Use） | 缺少系统权限 | 上游的说法是：“Restore the operating-system permission and restart the provider.”（恢复系统权限并重启 provider） |
| 父进程已有权限，权限检查却失败 | `macos-mcp` 的误检 | 设置 `MACOS_MCP_SKIP_PERMISSION_CHECK=1`（会降级为警告） |
| 输入看似成功，但输入框里什么都没有 | 安全输入框或特殊输入框 | 自己手动输入，或测试时换一个非安全的输入框 |
| 点不了认证提示 | “Cannot interact with system authentication dialogs” | 手动批准 |
| 服务器无法启动 | Python 或 uv 版本太旧 | `macos-mcp` 需要 Python 3.11+，`macos-computer-use-mcp` 需要 3.12+ |
| 更新后又弹出权限提示 | 授权绑定的二进制路径或签名变了 | 使用签名稳定的应用，或重新授权 |

## 安全

macOS MCP 服务器相当于完整的桌面控制权。智能体看得见的东西，它都能点，所以就当是把键盘交给了别人。

- 智能体的运行请用单独的 macOS 用户，最好是虚拟机。参见[用 UTM 做 macOS 测试自动化](/blogs/utm-mcp-server-macos-test-automation)。
- 开始之前，关掉密码管理器、网银标签页和聊天应用。
- 权限给最小。除非某个工具确实需要，否则不要开“完全磁盘访问权限”和 Automation。
- 如果只需要界面操作，就禁用任意 Shell 或 AppleScript 工具。
- HTTP 传输要绑定到 `localhost`，端口绝对不要暴露出去。
- 用完就停掉服务器；如果装过 launchd 服务，也一并卸载。
- 批准有破坏性的步骤之前，先看清智能体打算做什么。

## 常见问题

### 什么是 macOS MCP 服务器？
它是一个本地程序，通过 Model Context Protocol 把 Mac 桌面上的操作（截图、点击、输入、辅助功能树、AppleScript）开放给 AI 智能体。这些工具由智能体来调用，不用你亲自动手。

### macOS MCP 服务器需要哪些权限？
输入和界面检查需要辅助功能，截图需要屏幕录制。有些服务器还会用到 Automation（AppleScript）和文件类工具所需的“完全磁盘访问权限”。这些权限要授予启动服务器的那个应用。

### 智能体能在密码框里输入吗？
一般不能。安全输入框会拦截合成的键盘输入，系统认证对话框也无法通过这类服务器操作，只能由人来完成。

### 能把 macOS MCP 服务器打包进 Electron 应用吗？
可以。把它作为子进程启动，走 stdio 或 localhost 的 HTTP，对应用签名并公证，并且只暴露针对你自己应用的工具。权限弹窗绑定的是你签名后的应用身份，所以这个身份要保持稳定。

### 在我日常用的 Mac 上跑 macOS MCP 服务器安全吗？
有风险。智能体能以你的身份操作任何已打开的应用。测试时请用临时用户或虚拟机。

## 下一步

让同一个智能体去操作一个用完即弃的客户机，这样更安全：[用 UTM 做 macOS 测试自动化](/blogs/utm-mcp-server-macos-test-automation)，以及面向 CI 的做法：[macOS 的虚拟机 MCP 服务器](/blogs/virtual-machine-mcp-server-macos-test-automation)。

如果你也发布这类指南，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它能不能在“macos mcp”这类词上排上去，有没有被 AI 搜索引用。
