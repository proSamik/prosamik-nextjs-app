---
title: 如何给 Claude Code、Codex、Cursor 和 VS Code 做一个一键连接按钮
seoTitle: 如何一键把 MCP 服务器添加到 Cursor、Codex 和 VS Code
description: Claude Code、Codex、Cursor、VS Code 和 Claude Desktop 分别把 MCP 服务器配置存在哪里，以及怎么做一个能安全合并、移除和测试的连接按钮。
category: MCP 服务器
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: cursor 添加 mcp 服务器
keywords: [cursor 添加 mcp 服务器, cursor mcp.json, vscode mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, claude desktop mcp-remote header, mcp 一键安装, mac mcp 配置文件位置, mcp 服务器连接按钮, 合并 mcp 配置]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip 是一款带 macOS 应用和 MCP 服务器的 AI 视频编辑器，它自己的工具也是靠这样的一键连接流程接入 Claude Code 和 Cursor。
rankizzBlurb: Rankizz 会追踪你的 MCP 配置教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

要在 Cursor 里添加 MCP 服务器，就在 `~/.cursor/mcp.json`（所有项目）或 `.cursor/mcp.json`（单个项目）的 `"mcpServers"` 下面加一项。远程服务器需要 `"url"`，如果要用令牌，再加上 `"headers"`。Claude Code、Codex、VS Code 和 Claude Desktop 也是同一个思路，只是文件和格式各不相同。所以在你的应用里做一个“Connect”按钮很值得：点一下，用户的 AI 工具就能用上你的服务器。

这篇指南先讲每个工具的配置文件和格式（已对照各自的文档核实），再讲连接按钮怎么写入这些文件而不搞坏任何东西：合并而不是覆盖、先备份、解析不了的文件就拒绝写、干净地移除，以及用真实的 MCP 握手来测试。代码来自 [Mirror Howl](https://github.com/proSamik/mirror-howl)，这是我自己的开源 Mac 应用（AGPL-3.0），它的 Settings 里的 Agent 面板就是这样为内置 MCP 服务器做连接的。相关文件是 `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`、`ConfigJSON.swift` 和 `Apps/MirrorHowlMac/AgentClientsView.swift`。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Mac 上 Mirror Howl 的设备列表：一台已配对、正在共享屏幕的 iPhone，一台已连接的 iPad，还有两台 realme narzo N53 安卓手机，一台未连接，另一台正在共享并显示屏幕。每台设备都有 Webcam 开关、Start 或 Stop Sharing 和 Open 按钮，顶部是 Pair New Device 和设置齿轮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![示意图：一键连接。Settings 里的 Agent 面板有 Connect、Test、Remove 和 New Token，连到五个工具。Claude Code：运行 claude mcp add --transport http --scope user。Codex：~/.codex/config.toml 里的 [mcp_servers.mirror-howl] 表，包含 url 和 http_headers。Cursor：~/.cursor/mcp.json 里的 mcpServers，包含 url 和 headers。VS Code：User/mcp.json 里的 servers，包含 type http、url 和 headers。Claude Desktop：claude_desktop_config.json 里通过 stdio 运行的 npx mcp-remote 桥接。每次写入都是安全的：其他服务器和键都保留，保存一份 .mirror-howl-backup，以原子方式替换文件并设为 600 权限，带注释的 JSON 永远不写。Test 用保存下来的 URL 和令牌执行 initialize 和 tools/list。](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## 先说结论

按下面的方式，把一个带 Bearer 令牌的远程（HTTP）MCP 服务器添加到各个工具里。把 `my-server`、URL 和 `<token>` 换成你自己的。

**Cursor**，`~/.cursor/mcp.json`：

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**，用户级 `mcp.json`（命令面板里的 **MCP: Open User Configuration**）：

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**，`~/.codex/config.toml`：

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**，通过它的 CLI（user 作用域 = 所有项目）：

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**，`~/Library/Application Support/Claude/claude_desktop_config.json`，通过 `mcp-remote` 桥接：

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

然后重启或重新加载对应的工具（每个工具的具体做法见下文）。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（Mac14,2），macOS 27.2.1 |
| 应用 | Mirror Howl 0.4.0，MCP 服务器在 `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346（通过 Connect 按钮连接） |
| 其他工具 | Codex、Claude Desktop、Cursor 和 VS Code 在这台 Mac 上显示为 Not connected；它们的格式来自代码、单元测试和各工具的文档 |
| 占位符 | `<token>`、`my-server`、`MY_SERVER_AUTH` |

我没有在这台 Mac 上为 Cursor、VS Code、Codex 或 Claude Desktop 点 Connect，因为那会改动用户自己的配置文件。下面关于它们的行为，来自源码和 `AgentClientsTests.swift` 里的单元测试，这些测试在一个临时的主目录里运行。

## 各个工具把 MCP 服务器存在哪里

| 工具 | 文件（macOS） | 顶层键 | 远程服务器条目 | 重新加载 |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json`（全局），`.cursor/mcp.json`（项目） | `mcpServers` | `url`，可选 `headers` | Settings 里的 MCP；如果是关闭状态就在那里打开 |
| VS Code | 用户级 `mcp.json`（MCP: Open User Configuration），`.vscode/mcp.json`（工作区） | `servers` | `type: "http"`、`url`，可选 `headers` | MCP: List Servers，启动它 |
| Codex | `~/.codex/config.toml`（或 `$CODEX_HOME/config.toml`） | `[mcp_servers.<name>]` 表 | `url`，再加 `http_headers` 或 `bearer_token_env_var` | 新开会话；`/mcp` 会列出它 |
| Claude Code | `~/.claude.json`（local 和 user 作用域），`.mcp.json`（project 作用域） | 由 `claude mcp` 管理 | `--transport http <name> <url> --header` | 新开会话；`/mcp` 会列出它 |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | 一条命令（stdio）；远程服务器要通过 `mcp-remote` 这类桥接 | 退出后重新打开 |

下面是各工具文档里的要点，你的按钮要和它们保持一致：

- **Cursor**：文档说，想在所有地方都能用，就在主目录创建 `~/.cursor/mcp.json`；只给一个项目用，就在项目里创建 `.cursor/mcp.json`。远程服务器用 `url`，`headers` 对象可选。
- **VS Code**：编辑器管理的格式用 `"servers"`，配合 `"type": "http"`、`"url"` 和可选的 `"headers"`。**MCP: Open User Configuration** 会打开当前配置文件对应的 `mcp.json`；在 Mac 上用默认配置文件时，就是 `~/Library/Application Support/Code/User/mcp.json`，Mirror Howl 也写在这里。VS Code 的 MCP 文档变化很快：最新的参考文档还提到了更新的 Copilot 配置文件（`~/.copilot/mcp-config.json` 和 `.mcp.json`，用的是 `mcpServers`），并说读取 `.vscode/mcp.json` 的本地 harness 对新的 Copilot 配置来说已经弃用。发布之前先查一下最新的参考文档。
- **Codex**：每个服务器是一张 `[mcp_servers.<server-name>]` 表。Streamable HTTP 服务器需要 `url`；`bearer_token_env_var` 指定一个环境变量，用来存放 `Authorization` 的 Bearer 令牌，`http_headers` 存放固定的请求头值。`CODEX_HOME` 可以把整个目录挪走。用 `codex mcp add <name> --url <url>` 可以在命令行里添加。
- **Claude Code**：`claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`。local 作用域（默认）和 user 作用域都存在 `~/.claude.json` 里；project 作用域写到项目里的 `.mcp.json`。作用域的细节我在 [claude mcp add 及其作用域](/blogs/claude-mcp-add-claude-code-scopes)里讲过。
- **Claude Desktop**：配置文件是 `~/Library/Application Support/Claude/claude_desktop_config.json`（Settings、Developer、Edit Config），`mcpServers` 里的条目用来启动本地命令。要连远程服务器，可以用 `mcp-remote` 包把 stdio 桥接到 HTTP。它的 README 把请求头放进环境变量，冒号两边不留空格（`"Authorization:${AUTH_HEADER}"`），因为有些客户端在启动 `npx` 时不会转义 `args` 里的空格。

Codex 的更多细节，见 [Codex MCP 服务器设置](/blogs/codex-mcp-server-setup)。

## 连接按钮长什么样

Mirror Howl 的 Settings 里的 Agent 面板列出了五个工具，每个都显示状态和一个按钮：未连接时是 **Connect**，已连接时是 **Test** 和 **Remove**，保存的令牌过期时是 **Update**。

![Mirror Howl 的 Settings 里的 Agent 面板：MCP 服务器在 http://127.0.0.1:48300/mcp 上 Running；Connect AI tools 下，Claude Code 显示 Connected，带 Test 和 Remove 按钮，Codex、Claude Desktop、Cursor 和 VS Code 显示 Not connected，带 Connect 按钮；底部说明写着：Connect 会把这个服务器和它的令牌写进工具自己的设置，保留其他所有内容，并在文件旁边保存一份备份（.mirror-howl-backup），New Token 会更新所有已连接的工具。](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

每一行的状态来自对每个工具的一次状态检查：

| 状态 | 含义 | 按钮 |
|---|---|---|
| Connected | 存在这个服务器的条目，并且令牌是最新的 | Test、Remove |
| Connected, needs the new token | 存在条目，但令牌是旧的 | Update、Remove |
| Not connected | 工具已安装，但没有条目 | Connect |
| Not installed | 找不到应用、CLI 或配置目录 | Connect（Claude Code 没有 CLI 时禁用） |
| Config not readable | 文件有注释，或者不是合法的 JSON | 没有按钮，并显示错误 |

“已安装”是按工具分别检测的：Claude Code 看 `claude` CLI；Codex 看 `codex`、`Codex.app` 或 `~/.codex`；Claude Desktop 看 `Claude.app` 或它的 Application Support 目录；Cursor 看 `Cursor.app` 或 `~/.cursor`；VS Code 看 `Visual Studio Code.app` 或 `~/Library/Application Support/Code`。

## 规则 1：按名称或按地址找到“自己的”条目

用户手动添加服务器时会用自己起的名字。如果你的按钮只找 `my-server`，就会在用户那条指向同一个 URL 的 `phone` 旁边再加一条。Mirror Howl 判断一个条目属于自己的标准是：名称是它已知的名称之一，或者条目内容指向它的本地地址，回环地址的任何写法都算：

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

点 Connect 时，第一个匹配的条目保留原名，换上新的 URL 和令牌；重复的条目都会删掉。单元测试 `anEntryUnderAnotherNameIsUpdatedNotDuplicated` 一开始有两个条目，`phone`（localhost，旧令牌）和 `mirror_howl`，最后只剩一个 `phone`，带着当前的令牌。

“Connected, needs the new token”也是靠同一个检查：只有条目内容里包含当前令牌，才算最新。

## 规则 2：合并，保持顺序，数字原样保留

配置文件是用户的。你的按钮应该只改一个条目，其他字节能不动就不动。Mirror Howl 的 `ConfigJSON` 就是为此写的一个小 JSON 类型：

- 对象保持键的顺序（用键值对数组，而不是字典）。
- 数字保留原始文本，所以 `1.50` 还是 `1.50`，`1e3` 还是 `1e3`。
- 严格按 JSON 解析：带注释的文件（JSONC）不读，因此也永远不会被改写。
- 输出用两个空格缩进，末尾带换行，和这些工具自己写出来的一样。

单元测试 `cursorKeepsOtherServersAndSettingsInOrder` 从这样一个 `~/.cursor/mcp.json` 开始：

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

点 Connect 之后，顶层键依然按 `theme`、`mcpServers`、`zeta` 的顺序排列，服务器先是 `other` 再是 `mirror-howl`，`"timeout": 1.50` 和 `"zeta": 1e3` 都没变，文件也依然能被 Apple 自己的 `JSONSerialization` 解析。点 Remove 之后，`mcpServers` 里又只剩 `other`。

Codex 的 TOML 也是同样的思路。Mirror Howl 不解析整个文件，而是把 `[mcp_servers.NAME]` 表（以及 `[mcp_servers.NAME.env]` 这样的子表）当作行范围找出来，只动这些部分。测试 `codexTomlKeepsEverythingElse` 用的是这个文件：

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect 会在末尾追加下面这段，上面的内容一个字都不动（测试会检查新文件是否以原文开头）：

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

换了新令牌时，会替换这一段，而不是再加一段；Remove 会还原成原文件，末尾多一个换行。

## 规则 3：先备份，原子写入，保留权限

所有写入都走同一个函数：

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

每一步防的是什么：

- **符号链接的配置**（dotfiles 仓库）：写到链接指向的地方，链接本身不受影响。
- **文件旁边的备份**（`mcp.json.mirror-howl-backup`）：用户可以手动撤销。
- **原子替换**：就算崩溃，也不会留下写了一半的文件。
- **权限：** 已有文件保留原来的权限；新文件是 `0600`，只有所有者能读，因为里面有令牌。测试 `vsCodeUsesServersWithTypeHTTP` 会检查新文件的权限是不是 `0o600`。

## 规则 4：读不懂的文件就拒绝写

VS Code 用户经常在 `mcp.json` 里写注释，Cursor 的设置也可能被手动改过。如果你的解析器会丢掉注释，那你就把用户的笔记删了。Mirror Howl 的做法是拒绝：

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

这一行会显示“Config not readable”，Set up by hand（手动设置）区域里有可以直接粘贴的 JSON。测试 `aFileWithCommentsIsNeverWritten` 会检查文件前后逐字节相同，而且没有生成备份。

## 规则 5：工具自己的文件交给它自己的 CLI

Claude Code 在 `~/.claude.json` 里存的远不止 MCP 服务器，而且运行时会改写这个文件。所以 Mirror Howl 从不直接写它。Connect 会先用 `claude mcp remove <name> --scope user` 删掉 user 作用域里所有属于自己的条目，然后运行：

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove 运行的是 `claude mcp remove mirror-howl --scope user`。状态显示仍然读取 `~/.claude.json`。CLI 通过登录 shell 的 `PATH` 查找（从 Finder 打开的应用拿不到它），再加上常见的安装目录，比如 `~/.local/bin`、`~/.claude/local`、`/opt/homebrew/bin` 和 `/usr/local/bin`。如果没有 `claude`，这一行显示 Not installed，Connect 按钮禁用。在我的 Mac 上点 Connect 之后：

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## 规则 6：Claude Desktop 需要桥接

Claude Desktop 以命令的方式启动本地服务器，所以 HTTP 服务器需要一个 stdio 桥接。Mirror Howl 会写一条 `mcp-remote` 条目，带上它找到的 `npx` 完整路径，请求头放在环境变量里，冒号后面不留空格，和 `mcp-remote` 文档写的一样：

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

如果找不到 `npx`，这一行会提示“Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first.”（Claude Desktop 要用 Node.js 的 npx 建立连接，但没找到，请先安装 Node.js。）点完 Connect，用户需要退出并重新打开 Claude Desktop。

## 规则 7：用保存下来的配置做一次真实握手测试

绿色的“Connected”只能证明文件写进去了。**Test** 会从工具自己的配置里读回 URL 和 `Authorization` 请求头（Codex 读 TOML 表，Claude Desktop 读 `mcp-remote` 的 args 和 env，其余读 `url` 和 `headers`），然后做工具实际会做的事：

1. 用协议版本 `2025-06-18` 和客户端名 `mirror-howl-connection-test` 发送 `initialize`。
2. 发送 `tools/list`，数一数有多少工具。

它能给出的提示都很具体：

- “Works: Claude Code can use 29 Mirror Howl tools.”（可用：Claude Code 能使用 29 个 Mirror Howl 工具。）
- “The saved token is old. Click Update to save the current one.”（保存的令牌过期了，点 Update 保存当前令牌。）（HTTP 401 或 403）
- “Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update.”（Mirror Howl 在这个地址没有响应，如果端口变了，点 Update。）
- “Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again.”（缺少 Node.js，Claude Desktop 无法建立连接，装好后再测一次。）
- “Not connected yet. Click Connect first.”（还没连接，请先点 Connect。）

下面是 Test 在我 Mac 上的结果。服务器自己的状态行也注意到了这个测试客户端：“mirror-howl-connection-test connected, last tool: launch_app”：

![点击 Claude Code 的 Test 之后，Mirror Howl 的 Settings 里的 Agent 面板：服务器那一行显示 mirror-howl-connection-test connected，last tool launch_app；Claude Code 下面显示 Connected 和提示 Works: Claude Code can use 29 Mirror Howl tools.](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

你也可以用 `curl` 手动做同样的检查。不带令牌时，服务器返回 401，并告诉用户去哪里找令牌：

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## 规则 8：令牌轮换要更新所有地方

用户点 **New Token**（或者端口变了）时，所有用旧值连接过的工具都会用新值重新连接，对应的行显示“Updated with the new token.”（已用新令牌更新）。如果不这么做，轮换一个泄露的令牌会悄无声息地让所有智能体都断掉。测试 `codexTomlKeepsEverythingElse` 会检查轮换后的令牌是替换 Codex 那一段，而不是再加一段。

## 规则 9：始终提供“手动设置”

不是每个用户都用这五个工具之一，也有人把配置放在仓库里。按钮下面的 Set up by hand 区域有一个选择器（五个工具加上“Other (stdio)”），以及可以直接粘贴的文本。令牌在屏幕上显示为 `<token>`，点了 **Show Token** 才会显示出来，而 **Copy** 复制的永远是真实的值。对于只支持 stdio 的客户端，它提供仓库里那个零依赖的 Node 代理：

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

这些内容在 README 的 [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent) 一节里都有。

## 自己动手做：检查清单

1. 每个工具一个函数，返回配置文件路径，并支持 `CODEX_HOME` 这类覆盖设置。
2. 一个状态检查：是否已安装、是否已连接（按名称或按地址）、是否最新（令牌匹配）、是否可读。
3. Connect：读取、严格解析、更新第一个匹配的条目或新增一条、删除重复项、写入时带备份、原子替换、权限安全。
4. 工具自己管理的文件交给它的 CLI（Claude Code）。
5. Remove：删掉所有属于你的条目，别的都不动。
6. Test：读回保存的内容，执行 `initialize` 和 `tools/list`。
7. 令牌或端口变化时，重新连接所有工具。
8. 针对每种格式，在临时主目录里写单元测试，包括带注释的文件、符号链接和重复条目。
9. 为其他情况准备一份手动设置文本。

## 故障排查

| 报错或现象 | 原因 | 解决办法 |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | 配置是 JSONC，或有语法错误 | 从 Set up by hand 粘贴条目，或删掉注释 |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | 登录 `PATH` 和常见目录里都没有 `claude` | 安装 Claude Code，然后点 Refresh |
| `Claude Code could not add the server: ...` | CLI 返回了错误 | 在终端里运行同样的 `claude mcp add`，看完整报错 |
| `The saved token is old. Click Update to save the current one.` | 令牌已被替换 | 点 Update |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | 没有 `npx` | 安装 Node.js |
| 显示 Connected，但工具里没有列出这个服务器 | 工具还没重新加载 | 新开 Claude Code 或 Codex 会话；重新打开 Claude Desktop；Cursor 里打开 Settings 的 MCP；VS Code 里运行 MCP: List Servers |
| `curl` 返回 `{"error":"Missing or wrong token. ..."}` | 没有 `Authorization` 请求头，或者填错了 | 从 Settings 的 Agent 面板复制令牌 |

## 安全

- **配置里有令牌。** 新文件是 `0600`。不要把带令牌的 `mcp.json`、`.mcp.json` 或 `config.toml` 提交到仓库；项目级文件尽量用环境变量（Codex 用 `bearer_token_env_var`，工具支持的话用 `${input:...}` 或环境变量引用）。
- **只监听回环地址。** Mirror Howl 的服务器监听在 `127.0.0.1`。如果是连接局域网上服务器的按钮，应该用 HTTPS 和限定权限的令牌。
- **备份，并告诉用户。** 列表下面的说明写清楚了 Connect 会写什么、备份在哪里。
- **泄露就轮换。** New Token 一键更新所有已连接的工具。

## 如果让 AI 智能体来做这件事

智能体很擅长改这些文件，也很擅长把它们改坏。要明确要求安全的做法：

- “写入 `~/.cursor/mcp.json` 之前先给我看 diff；保留其他所有服务器和键。”
- “如果文件里有注释，就停下来，把要粘贴的条目给我。”
- “令牌放进环境变量，不要写进项目文件。”
- 永远不要把令牌本身贴进对话，让应用或 CLI 去写。

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## 常见问题

### 怎么在 Cursor 里添加 MCP 服务器？

在 `~/.cursor/mcp.json`（所有项目）或项目里的 `.cursor/mcp.json`（单个项目）的 `"mcpServers"` 下面加一项。远程服务器需要 `"url"`，要用令牌的话再加 `"headers": {"Authorization": "Bearer <token>"}`。然后在 Cursor 的 MCP 设置里确认一下。

### Mac 上 VS Code 的 mcp.json 在哪里？

在命令面板里运行 MCP: Open User Configuration 打开它。用默认配置文件时，它在 `~/Library/Application Support/Code/User/mcp.json`。工作区级的服务器放在 `.vscode/mcp.json`。VS Code 用的键是 `servers`，远程服务器要写 `"type": "http"`。

### 怎么给 Codex 添加 HTTP MCP 服务器？

在 `~/.codex/config.toml` 里加一张 `[mcp_servers.<name>]` 表，写上 `url`，令牌用 `bearer_token_env_var` 或 `http_headers`。也可以运行 `codex mcp add <name> --url <url>`。

### 为什么不直接写 ~/.claude.json？

这个文件归 Claude Code 管，里面存的远不止 MCP 服务器。用 `claude mcp add --scope user` 和 `claude mcp remove`，读这个文件只用来显示状态。

### Claude Desktop 的配置文件支持远程 MCP 服务器吗？

这个配置文件用来启动本地命令。要从这里连 HTTP 服务器，就用 `npx` 启动 `mcp-remote` 这类桥接，请求头通过环境变量传进去。

### 怎么避免把用户的配置搞坏？

严格解析，拒绝带注释的文件，只改你自己的条目，保持键的顺序和数字的原始文本，备份旧文件，原子替换并保留权限。然后用真实的 `initialize` 和 `tools/list` 测试一遍。

## 下一步

完整的 Mirror Howl MCP 服务器介绍见[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)，应用可以从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)或[项目页](/projects/mirror-howl)下载。想深入了解具体工具，读 [claude mcp add 及其作用域](/blogs/claude-mcp-add-claude-code-scopes)和 [Codex MCP 服务器设置](/blogs/codex-mcp-server-setup)。

如果你给自己的连接按钮录个简短演示，[Subclip](subclip:inline-demo-recording) 是一款带 macOS 应用的 AI 视频编辑器，能把屏幕录像剪成短片。如果你在写 MCP 服务器的设置文档，[Rankizz](rankizz:inline-guide-tracking) 可以追踪这篇指南在“add mcp server to cursor”这类关键词上的排名，以及有没有被 AI 搜索引用。
