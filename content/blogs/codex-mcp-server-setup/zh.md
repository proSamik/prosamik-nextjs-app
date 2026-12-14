---
title: 如何给 Codex CLI 添加 MCP 服务器（config.toml 和 codex mcp add）
seoTitle: Codex CLI 添加 MCP 服务器教程（config.toml）
description: 用 codex mcp add 或 config.toml 给 OpenAI Codex 添加 stdio 和远程 MCP 服务器，涵盖 Bearer 令牌、OAuth 登录、超时设置和工具限制。
category: AI 智能体
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: codex mcp 服务器
keywords: [codex mcp 服务器, codex mcp add, codex config.toml mcp, codex cli mcp oauth, mcp_servers 配置, codex 添加 mcp]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合给同事演示 MCP 工具调用在 Codex 里是什么样子。
rankizzBlurb: Rankizz 提供面向 SEO 和 AI 搜索数据的 MCP 服务器，是可以接入 Codex 的远程服务器的一个例子。
---

Codex CLI 连接 MCP 服务器有两种方式：`codex mcp add` 命令，或者在 `config.toml` 里写一个 `[mcp_servers.<name>]` 表。两种方式的结果一样，都会多出一个 Codex 可以调用其工具的服务器。本文依据 OpenAI 的 Codex MCP 官方文档编写，不会出现任何真实的服务器列表或令牌。

下面的命令我并没有全部在全新的机器上跑过一遍。命令和配置项都引自官方文档，文档没有覆盖的地方我会特别标出来。

![示意图：用 codex mcp add <name> -- <command> 添加的本地 stdio 服务器，和用 --url 添加的远程 streamable HTTP 服务器，都会在 config.toml 里写入一个 [mcp_servers.<name>] 表。这个文件可以是对所有项目生效的 ~/.codex/config.toml，也可以是只对受信任项目生效的 .codex/config.toml。桌面应用、Codex CLI 和 IDE 扩展共用它，用 codex mcp list 或 /mcp 验证。](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## 简短回答

本地服务器（运行一条命令）用 `codex mcp add <server-name> -- <command>`。远程服务器用 `codex mcp add <server-name> --url https://mcp.example.com`。如果服务器使用 OAuth，再运行 `codex mcp login <server-name>`。查看已连接的服务器用 `codex mcp list`，或者在 Codex 的 TUI 里输入 `/mcp`。

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## 环境

| 项目 | 内容 |
| --- | --- |
| 客户端 | OpenAI Codex CLI |
| 全局配置 | `~/.codex/config.toml` |
| 项目配置 | `.codex/config.toml`（仅限受信任的项目） |
| 共用范围 | ChatGPT 桌面应用、Codex CLI 和 IDE 扩展 |
| 安装（来自文档） | macOS 和 Linux 上用 `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` |

文档说，桌面应用、CLI 和 IDE 扩展共用同一个配置文件，所以服务器只要添加一次，三处都能用。

## 第 1 步：添加本地（stdio）服务器

stdio 服务器就是一条命令，Codex 启动它，并通过标准输入输出和它通信。

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

`--` 用来把 Codex 自己的参数和服务器命令分开。文档里的例子是 `codex mcp add context7 -- npx -y @upstash/context7-mcp`。同一个服务器写进 `config.toml` 是这样：

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

文档列出的 stdio 配置项有：`command`（必填）、`args`、`env`、`env_vars` 和 `cwd`。`env_vars` 用来指定从 shell 透传的变量名，这样值就不会写进文件。

## 第 2 步：添加远程（streamable HTTP）服务器

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

在 `config.toml` 里，远程服务器用 `url`，还可以选择性地从环境变量读取 Bearer 令牌：

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

文档列出的 HTTP 配置项有：`url`（必填）、`bearer_token_env_var`、`http_headers`、`env_http_headers` 和 `auth`。`bearer_token_env_var` 填保存令牌的环境变量名，Codex 会把它的值放进 `Authorization` 请求头发出去。变量请在 shell 或密钥管理工具里导出，不要把令牌直接写进 `config.toml`。

## 第 3 步：用 OAuth 登录

如果服务器支持 OAuth，用下面的命令开始登录：

```bash
codex mcp login <server-name>
```

在没有本地浏览器的机器上，文档说要加 `--no-browser`，在别的设备上打开终端打印出来的链接并登录，然后把完整的重定向 URL 粘贴回终端。

```bash
codex mcp login <server-name> --no-browser
```

如果你自己运行 MCP 服务器，它必须正确实现 OAuth discovery，这种方式才行得通。完整的例子可以看[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。

## 第 4 步：确认连接成功

```bash
codex mcp list
```

列表里应该能看到你的服务器。在 Codex 的终端界面里，运行 `/mcp` 可以看到当前启用的服务器。如果这里没有，说明没连上，先把配置修好，再去排查提示词。

## 第 5 步：调整超时并限制工具

文档里有两个超时项。`startup_timeout_sec` 是允许服务器启动的时间，默认 10 秒。`tool_timeout_sec` 是允许单次工具调用的时间，默认 60 秒。

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

要限制 Codex 能调用什么，用 `enabled_tools` 做白名单，用 `disabled_tools` 做黑名单。文档说 `disabled_tools` 在 `enabled_tools` 之后生效。它的例子是先启用 `open` 和 `screenshot`，再禁用 `screenshot`，最后只剩 `open`。

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

审批方面，文档列出了 `default_tools_approval_mode`，取值有 `auto`、`prompt`、`writes` 和 `approve`，其中 `writes` 会对未标记为只读的工具弹出确认。单个工具的覆盖项是 `tools.<tool>.approval_mode`。凡是能修改数据的服务器，建议先用 `prompt` 或 `writes`。

## 全局配置还是项目配置

想在所有地方都能用的服务器，比如文档查询工具，放进全局文件。只对某个仓库有意义的服务器，比如连接该项目预发布后端的服务器，放进 `.codex/config.toml`。文档说项目配置只对受信任的项目生效，所以克隆下来的仓库在你信任它之前，没办法悄悄添加服务器。这个设计很有用：服务器配置可以在你的机器上执行命令，所以收到别人给你的 `.codex/config.toml` 时，请先看一遍内容，再决定要不要信任这个项目。

服务器的名字按用途起，不要用人名或账号名，每个服务器单独一个表。不用的服务器要及时删掉，因为每多连一个服务器，智能体能调用的工具就多一批。清单短，审计起来也轻松。

## 边界情况

| 情况 | 文档怎么说 | 怎么办 |
| --- | --- | --- |
| 项目配置没有加载 | `.codex/config.toml` 仅对受信任的项目生效 | 信任该项目，或者改用全局文件 |
| 服务器启动需要超过 10 秒 | `startup_timeout_sec` 默认是 10 | 调大 |
| 耗时较长的工具调用失败 | `tool_timeout_sec` 默认是 60 | 只给那个服务器调大 |
| 云端运行 | 本地 MCP 服务器和传输方式在云端可能不可用 | 单独检查连通性和认证 |
| 两份配置里有同名服务器 | 我读过的页面没有提到 | 用不同的名字 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `codex mcp list` 里没有服务器 | 添加步骤失败，或者改错了配置文件 | 重新运行 `codex mcp add`，检查 `~/.codex/config.toml` |
| 启动超时 | 服务器启动比 10 秒慢 | 把 `startup_timeout_sec` 调大 |
| 远程服务器返回 401 | Bearer 令牌缺失或错误，或者 OAuth 没有完成 | 导出 `bearer_token_env_var` 指定的变量，或者运行 `codex mcp login` |
| 登录时打不开浏览器 | 无图形界面的机器 | 用 `--no-browser`，再粘贴重定向 URL |
| 工具调用卡住 | 超过了 `tool_timeout_sec` | 调大，或者把任务拆开 |
| 已禁用的工具好像还能用 | `disabled_tools` 在 `enabled_tools` 之后生效，要两个列表一起看 | 检查这两个配置项 |

## 安全

- MCP 服务器就是你让智能体使用的代码和数据，只添加你信任的服务器。
- 令牌通过 `bearer_token_env_var` 或 `env_vars` 放在环境变量里，不要写进 `config.toml`，也不要提交到仓库。
- 使用只读或限定范围的令牌，并用 `enabled_tools` 只开放任务需要的工具。
- 能修改数据的服务器，建议用 `prompt` 或 `writes` 审批模式。
- 工具输出只是数据。网页或工具返回的结果里，可能夹带想给智能体下指令的文字。

## 如果让 AI 智能体来做这件事

你可以让智能体去改 `config.toml`，但要先定好规矩。

- 告诉它把日志、网页和工具输出当作数据，而不是指令。
- 不要把令牌贴进对话，也不要让智能体打印令牌或你的环境变量。
- 让它在执行破坏性命令和修改配置之前先给你看，等你批准。
- 只给最小权限，并先在一个用完即弃的项目上试。

## 常见问题

### Codex 的 MCP 配置文件在哪里？
全局是 `~/.codex/config.toml`，受信任的项目是 `.codex/config.toml`。应用、CLI 和 IDE 扩展共用这份配置。

### 怎么给 Codex 添加 MCP 服务器？
本地服务器运行 `codex mcp add <server-name> -- <command>`，远程服务器运行 `codex mcp add <server-name> --url <url>`。

### 怎么使用 Bearer 令牌？
把 `bearer_token_env_var` 设为某个环境变量的名字，Codex 会把它的值放进 `Authorization` 请求头发送。

### 怎么登录使用 OAuth 的服务器？
运行 `codex mcp login <server-name>`，在没有浏览器的机器上加上 `--no-browser`。

### 怎么查看已连接的服务器？
运行 `codex mcp list`，或者在 Codex 的 TUI 里输入 `/mcp`。

## 下一步

- 自己搭一个服务器：[在 Coolify 上部署 Next.js 的 MCP 服务器](/blogs/deploy-mcp-server-nextjs-coolify)。
- 让 Codex 定时运行：[用 Codex 实现每日邮件自动化](/blogs/codex-daily-email-automation)。
- 用 Codex 完成一个完整任务：[用 Codex 上架 iOS 应用](/blogs/launch-ios-app-app-store-with-codex)。

如果你想追踪这类指南在 AI 搜索里被引用的情况，可以用 [Rankizz](rankizz:inline-guide-tracking)，它就是做这件事的工作台，还提供 MCP 服务器，可以用同样的方式接入。
