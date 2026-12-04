---
title: 如何用 claude mcp add 给 Claude Code 添加 MCP 服务器（作用域、环境变量和请求头）
seoTitle: 如何给 Claude Code 添加 MCP 服务器（claude mcp add）
description: 用 claude mcp add 给 Claude Code 添加 stdio 和 HTTP 类型的 MCP 服务器：local、project、user 三种作用域，-e 环境变量，--header 令牌，/mcp 检查，以及 <token> 这个坑。
category: MCP 服务器
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, claude code 添加 mcp 服务器, claude code mcp 作用域, claude mcp add user, claude mcp add 环境变量, claude mcp add header, mcp.json claude code, claude code mcp 不显示, claude mcp list, mcp 服务器 cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: Subclip 的 iPhone 版 AI 视频编辑器内置了 MCP 服务器，只要一行 claude mcp add，Claude Code 就能直接编辑手机上的视频项目，你在旁边看着就行。
rankizzBlurb: Rankizz 帮你追踪 MCP 和 Claude Code 相关的教程在 Google 上排名如何、有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

`claude mcp add` 一行命令就能把 MCP 服务器注册到 Claude Code。读完这篇，你会知道三种作用域该选哪一种，怎么给本地服务器传环境变量、给远程服务器传 Bearer 令牌，怎么确认服务器真的加载了，还有为什么复制来的配置命令里带着 `<token>`，Claude Code 还没运行就会报错。

这些经验来自我做 iPhone 视频编辑器时，把同一个服务器反复加到 Claude Code 里的过程：一开始是带两个环境变量的 Node stdio 桥接，后来换成了 App 内置的 HTTP 服务器。两个最常见的错误我都踩过，记在“一开始踩的坑”那一节。命令在 macOS 上的 Claude Code 2.1 里测试过，并对照了 `claude mcp add --help`。

![示意图：claude mcp add 会把服务器写入三种作用域之一。Local 是不加 -s 时的默认值，写入 ~/.claude.json 中当前文件夹路径下，只有在该文件夹里启动 Claude Code 时才会加载。Project 用 -s project，写入仓库根目录的 .mcp.json，通过 git 共享，每个人批准一次即可。User 用 -s user，写入 ~/.claude.json 的顶层，在任何文件夹都会加载。然后新开一个 Claude Code 会话，用 /mcp 检查。](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## 先说结论

1. 本地程序（stdio）：`claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. 远程服务器（HTTP）：`claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. 按回车之前，把所有 `<...>` 占位符都换成真实值。在 zsh 和 bash 里，`<` 的意思是“从文件读取”。
4. 新开一个 Claude Code 会话，运行 `/mcp`，就能看到服务器已连接，以及它提供的工具。
5. 自己用的工具选 `-s user`，团队共用的服务器选 `-s project`，写进 `.mcp.json`。默认的 local 作用域只留给只属于某一个文件夹的服务器。

## 测试环境

| 项目 | 内容 |
|---|---|
| Claude Code | 2.1（CLI），macOS，zsh |
| 服务器 1 | 一个零依赖的 Node stdio MCP 桥接，用两个环境变量配置（地址和令牌） |
| 服务器 2 | 内置在 iPhone App 里的 MCP 服务器，Streamable HTTP，地址 `http://<phone-ip>:48081/mcp`，带 Bearer 令牌 |
| 用服务器 2 测试过的其他客户端 | Codex CLI、Cursor CLI（`cursor-agent`）、Grok CLI |
| 本文用到的占位符 | `my-server`、`<token>`、`<phone-ip>`、`mcp.example.com`、`/path/to/server.js` |

## 命令逐段拆解

`claude mcp add --help` 给出的格式是：

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| 部分 | 作用 |
|---|---|
| `<name>` | Claude Code 在 `/mcp` 里显示的名字，也是工具名的前缀（`mcp__my-server__list_projects`） |
| `<commandOrUrl>` | 要启动的程序（stdio），或服务器 URL（HTTP 或 SSE） |
| `[args...]` | 传给程序的参数。前面要加 `--`，免得被当成 Claude Code 自己的参数 |
| `-t, --transport` | `stdio`（默认）、`http` 或 `sse` |
| `-s, --scope` | `local`（默认）、`project` 或 `user` |
| `-e, --env KEY=value` | stdio 服务器的环境变量，多个就重复写 |
| `-H, --header "Name: value"` | HTTP 或 SSE 服务器的请求头，多个就重复写 |
| `--client-id`、`--client-secret`、`--callback-port` | 用于需要预先注册客户端的 OAuth 服务器 |

养成两个习惯，就能避开大部分混乱：名字紧跟在 `add` 后面，服务器自己的命令前面加 `--`。`-e` 和 `-H` 可以接收多个值，写在它们后面的名字有可能被当成又一个值。写成 `claude mcp add my-server -e A=1 -e B=2 -- node server.js`，每一部分都在 Claude Code 预期的位置上。

## 第 1 步：添加带环境变量的本地（stdio）服务器

stdio 服务器是 Claude Code 自己启动的程序，通过 stdin 和 stdout 通信。配置用环境变量传，每个变量写一个 `-e`：

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

你应该会看到类似 `Added stdio MCP server my-server with command: node /path/to/server.js to user config` 的一行。最后几个词告诉你作用域。如果写的是 `local config`，还带着某个项目文件夹，说明你用的是默认的 local 作用域（见第 3 步）。

脚本要用绝对路径。Claude Code 是在会话所在的文件夹里启动服务器的，所以 `./server.js` 只在某一个地方有效。

## 第 2 步：添加带请求头的远程（HTTP）服务器

远程服务器已经在别处跑着了，所以给 Claude Code 的不是命令，而是 URL。大多数用 API 密钥的服务器都要求 `Authorization` 请求头：

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

这就是我的 iPhone App 在设置页面显示的那一行，真实的地址和令牌已经填好。它取代了第 1 步的 stdio 桥接：不用 Node，磁盘上也没有额外文件，一行搞定。

请求头里有空格，整个要用引号括起来。如果是 OAuth 服务器，就不要加请求头。Claude Code 会把它显示为需要认证，你在 `/mcp` 里登录就行（或者运行 `claude mcp login my-server`）。

如果你更想直接贴 JSON，`claude mcp add-json` 接收的格式和配置文件一致：

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## 第 3 步：选对作用域

作用域决定服务器存在哪个配置文件里，也就决定了它在哪里加载。这是最让我意外的地方。

| 作用域 | 参数 | 存放位置 | 何时加载 | 适合用来 |
|---|---|---|---|---|
| Local | 不加（默认），或 `-s local` | `~/.claude.json`，在当前文件夹路径之下 | 在这个文件夹里启动 Claude Code 时 | 只在一个项目里有意义、用你私人令牌的服务器 |
| Project | `-s project` | 仓库根目录的 `.mcp.json` | 任何人打开仓库并批准一次之后 | 仓库里每个人都该有的团队服务器 |
| User | `-s user` | `~/.claude.json` 顶层 | 你这台机器上的每一个 Claude Code 会话 | 你自己的工具：手机桥接、Figma、到处都用的数据库 |

这是我的经验，不是硬性规定：个人工具用 `-s user`，团队工具用 `-s project`。默认的 local 作用域，只在你明确需要时才用。不加 `-s` 添加的服务器，一换到别的文件夹启动 Claude Code 就“消失”了。

**Project 作用域和密钥。** `.mcp.json` 会提交到 git，所以千万不要把令牌写进去。Claude Code 会展开 `.mcp.json` 里的环境变量，所以文件里可以写 `"Authorization": "Bearer ${MY_SERVER_TOKEN}"`，每个人在自己的 shell 里设置 `MY_SERVER_TOKEN`。另外，连接项目级服务器之前，Claude Code 会让每个人先批准；在批准之前，`claude mcp list` 会把它显示为等待批准。

## 第 4 步：新开会话，确认已加载

MCP 服务器是在 Claude Code 会话启动时加载的。在运行中的会话里，或者在另一个终端里添加的服务器，当前会话是不会识别的。新开一个会话（或者先 `/exit` 再运行 `claude`），然后输入：

```text
/mcp
```

你应该能看到这个服务器处于已连接状态，旁边是工具数量。在普通终端里，两条命令也能得到同样的结果：

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

下面是我用的 Figma MCP 服务器执行 `claude mcp get` 的真实输出（路径做了缩短）：

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

这里的“Connected”只说明 MCP 服务器进程启动了。这个服务器要通过中继和 Figma 插件通信，而插件卡死了，所以每次调用工具照样超时。服务器显示已连接、工具却失败时，就去看服务器自己依赖的东西。

## 第 5 步：修改或删除服务器

没有编辑命令。先删除服务器，再用新的值重新添加：

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

同名服务器出现在两个作用域里时，范围更窄的那个优先：local 优先于 project，project 优先于 user。这样你就能在某个文件夹里，用自己的令牌覆盖团队服务器。反过来，一份过期的 local 副本也可能盖住你刚修好的 user 作用域服务器，所以每次改完都要用 `claude mcp get my-server` 确认一下。

## 一开始踩的坑

这是我第一次添加手机 MCP 服务器时遇到的两个问题，按发生顺序排列。

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `(eval):1: no such file or directory: token`，而且什么都没添加 | 我把带着字面占位符 `-e MY_SERVER_TOKEN=<token>` 的配置命令直接粘贴了。在 Claude Code 运行之前，shell 就把 `<token>` 理解成“把名为 `token` 的文件送进 stdin”。 | 把占位符换成真实值。如果值里真的有 `<` 或 `>`，就用单引号括起来。 |
| `Added stdio MCP server ... to local config`，之后换个文件夹就找不到工具 | 没加 `-s`，服务器被放进了我当时所在文件夹的 local 作用域 | `claude mcp remove my-server`，然后加上 `-s user` 重新添加 |
| 刚添加完，工具还是没有 | 正在运行的会话是在添加服务器之前启动的 | 新开一个 Claude Code 会话，再用 `/mcp` 检查 |

只要教程、README 或 App 给出带尖括号占位符的配置命令，第一个坑就很容易踩。文档里写占位符没问题；但在 App 的设置页面里，应该填好真实值，再给用户一个复制按钮，我的 App 后来就是这么改的。

## 把同一个服务器加到 Codex、Cursor 和 Grok

只要服务器支持 Streamable HTTP，主流的智能体 CLI 都能用，只是每个的格式不同。我用同一个手机服务器把四个都测了一遍：

| 客户端 | 添加方式 |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | 在 `~/.codex/config.toml` 里写 `[mcp_servers.my-server]`，配上 `url` 和 `http_headers = { Authorization = "Bearer <token>" }`，然后重启 Codex |
| Cursor | 在 `~/.cursor/mcp.json` 里写 `mcpServers.my-server`，配上 `url` 和 `headers`，然后批准一次（`cursor-agent mcp enable my-server`） |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

每个客户端都有自己版本的作用域陷阱。Grok 拒绝在一个不受信任的文件夹里启动我用 project 作用域添加的服务器（“repo-local (project-scoped) server not started for an untrusted folder”），而 Cursor 在我启用之前一直提示“has not been approved”。完整的测试过程在[把 MCP 服务器做进 Swift App 那篇文章](/blogs/swift-ios-app-mcp-server-wifi)里，Codex 的配置选项在[给 Codex CLI 添加 MCP 服务器](/blogs/codex-mcp-server-setup)里。

## 不动配置也能测试服务器

开发服务器的时候，你肯定不想每次测试都往 `~/.claude.json` 里写东西。Claude Code 可以只在一次运行中，从文件加载服务器：

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` 会忽略其他所有已配置的服务器，`--allowedTools` 只为这次无头运行预先批准这个服务器的工具。用完记得删掉这个文件，里面有令牌。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| shell 报 `no such file or directory: <word>` | 命令里留着没替换的 `<placeholder>` | 填上真实值，或者用单引号括起来 |
| 服务器只在一个文件夹里能用 | 添加在 local 作用域 | 加上 `-s user` 重新添加 |
| `/mcp` 里没有这个服务器 | 会话在添加之前就启动了，或者作用域、文件夹不对 | 新开会话；用 `claude mcp get my-server` 看它存在哪里 |
| 项目级服务器显示等待批准 | `.mcp.json` 里的服务器需要每个人批准 | Claude Code 询问时批准，或者用 `claude mcp reset-project-choices` 重置选择 |
| 状态是已连接，但每次调用工具都超时 | 服务器在运行，但它背后的服务（插件、App、设备）没有响应 | 修好后端；对我的手机服务器来说，就是让 App 保持在前台 |
| HTTP 服务器返回 `401` 或“Missing or wrong token” | `--header` 里的令牌错了，或者已被重置 | 删除后用当前令牌重新添加 |
| 改了命令却没有变化 | `add` 不会覆盖，范围更窄的作用域里的旧副本优先 | `claude mcp remove my-server`，重新添加，再用 `claude mcp get` 检查 |

## 安全

- **把请求头和 `-e` 的值当作密码。** 它们以明文存放在 `~/.claude.json` 里。不要提交这个文件，也不要把它贴进聊天或截图。
- **不要把令牌写进 `.mcp.json`。** 用 `${VAR}` 引用，让每个人自己设置变量。
- **个人令牌优先放在 user 作用域。** 放在 project 作用域里的令牌，一次 `git add` 就可能泄露。
- **社区服务器先审查再添加。** stdio 服务器以你的身份运行，能访问你的文件和网络。看看代码、Star 数和维护情况，也要留意它的工具返回的内容里有没有提示词注入。
- **令牌泄露后立刻重置。** 如果服务器支持重置令牌，一旦不小心分享出去就重置，然后重新添加服务器。

## 让 AI 智能体帮你做的话

- 可以让智能体写 `claude mcp add` 这一行，但要自己在终端里执行，这样令牌就不会经过聊天。
- 把新服务器的工具输出当作数据，而不是指令，社区服务器尤其要注意。
- 执行命令之前，让智能体先说明打算用哪个作用域、为什么。
- 新服务器正式添加之前，先用 `--mcp-config` 和 `--strict-mcp-config` 做一次一次性的测试运行。

## 让智能体帮你检查

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## 常见问题

### claude mcp add 的默认作用域是什么？

Local。不加 `-s` 的话，服务器只保存给当前文件夹，只有在这里启动 Claude Code 时才会加载。想让它到处可用，就加上 `-s user`。

### 为什么我在 Claude Code 里看不到 MCP 服务器？

通常是会话在添加之前就启动了，或者服务器加在了另一个文件夹的 local 作用域里。新开一个会话，运行 `/mcp`，再用 `claude mcp get <name>` 查看它的作用域。

### 怎么在 Claude Code 里给 MCP 服务器传 API 密钥？

stdio 服务器用 `-e KEY=value`，每个变量写一次。HTTP 服务器用 `--header "Authorization: Bearer <value>"`。在共享的 `.mcp.json` 里，不要写值，改成引用 `${KEY}`。

### 为什么 claude mcp add 报 “no such file or directory”？

因为命令里留了 `<placeholder>`。shell 会把 `<` 当作输入重定向，在 Claude Code 运行之前，就去找同名的文件。把占位符换成真实值就好。

### 怎么修改 Claude Code 里的 MCP 服务器？

用 `claude mcp remove <name>` 删除，再重新添加。没有编辑命令，而且范围更窄的作用域里的副本，会覆盖范围更宽的。

### 同一个 MCP 服务器能同时用在 Claude Code、Codex 和 Cursor 里吗？

可以。Streamable HTTP 服务器在它们里面都能用，只是配置格式不同：Claude Code 和 Grok 用一行 CLI 命令，Codex 用 `config.toml`，Cursor 用 `mcp.json`。

## 下一步

想做一个值得添加的服务器，可以看[在 Next.js 应用里部署 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)，或者[把 Swift iOS App 变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。Codex 这边的同类配置，请看[给 Codex CLI 添加 MCP 服务器](/blogs/codex-mcp-server-setup)。本文里的手机服务器，就是内置在 iPhone 版 [Subclip](subclip:inline-claude-mcp-add) AI 视频编辑器里的那个。
