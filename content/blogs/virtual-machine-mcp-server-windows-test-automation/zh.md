---
title: 如何搭建虚拟机 MCP 服务器，实现 Windows 测试自动化
seoTitle: 用虚拟机 MCP 服务器跑 Windows 自动化测试
description: 一套不依赖具体虚拟化软件的方案，让 AI 代理测试 Windows 应用：架构设计、测试用例写法、黄金镜像、各部分跑在哪里，以及 GUI 代理的局限。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: 虚拟机 MCP 服务器
keywords: [虚拟机 MCP 服务器, Windows 虚拟机自动化测试, AI 代理 GUI 测试, 黄金镜像, Parallels UTM VMware Fusion 对比, Hyper-V MCP]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，代理测试失败时，可以把过程剪成一小段视频，附在 bug 报告里。
rankizzBlurb: Rankizz 通过网页应用、REST API 和 MCP 服务器，追踪你发布的指南能否在搜索中获得排名、被 AI 搜索引用。
---

这篇文章讲的是怎么设计测试环境，而不是怎么安装某一个工具。读完你会得到一套在任何虚拟化软件上都能用的布局：代理跑在宿主机上，通过 HTTP 用 MCP 连接 Windows 虚拟机里的服务器；每次运行前先还原到已知良好的镜像；最后输出一份带截图作为证据的通过/失败报告。我实际跑通的只有一种：在 Mac 上用 UTM 装 Windows-MCP。具体步骤见[安装指南](/blogs/windows-mcp-server-for-mac-utm-vm)，UTM 的专属操作见 [UTM 那篇文章](/blogs/utm-mcp-server-windows-test-automation)。这里只讲通用的部分，Parallels、VMware Fusion、Hyper-V 和云虚拟机都适用。

![示意图：智能体主机（Mac 或 CI runner）上放着智能体和模型凭据、测试提示词和预期结果、报告，以及虚拟机管理程序的控制。它通过 HTTP 上的 MCP 与 Windows 虚拟机里的 Windows-MCP 服务器通信，服务器操作被测应用和输入文件，并把截图传回。每次运行前，主机都会恢复黄金镜像：自动登录、登录时启动服务器、暂停更新、不放任何密钥。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## 先说结论

1. 选一个能用命令行启动、停止、做快照，并且宿主机能访问其网络的虚拟化软件。
2. 做一个黄金 Windows 镜像：系统、待测应用、登录后自动启动的 MCP 服务器、一个一次性用户，然后拍快照。
3. 代理跑在宿主机上，不要放进虚拟机。它连接 `http://<vm-ip>:<port>/mcp`。
4. 每次运行：还原黄金镜像，开机，等服务器能响应，运行固定的提示词，保存报告和截图，关机。
5. 失败只是一个需要人来看的结果，不是最终结论。相信之前先重跑一次。

## 整体架构

代理所在的宿主机通过流式 HTTP 调用 MCP，虚拟机里的服务器负责实际点击。

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

代理留在宿主机上，是因为你的凭据、代码仓库和模型访问权限都在那里，虚拟机里不该有这些。虚拟机里只有应用和一个桌面。代理除了 MCP 工具之外，不需要登录虚拟机。

我实际跑的就是这套：MacBook 作宿主机，UTM 作虚拟化软件，Windows 11 ARM 作客户机，网络用 UTM 的共享网络（一个 `192.168.x.x` 地址）。服务器是端口 8000 上的 `windows-mcp 0.8.9`，对 `/mcp` 发 GET 请求会返回 `400 Bad Request: Missing session ID`，这说明从宿主机到虚拟机的链路是通的。下面讲到其他虚拟化软件的内容，来自常识和厂商文档，不是我自己跑出来的。

## 选虚拟化软件

按你要自动化什么、宿主机是什么来选，不要看品牌。

| 选项 | 适合 | 注意 |
|---|---|---|
| UTM（Mac） | 免费，Apple Silicon 上可跑 Windows 11 ARM，`utmctl` 可写脚本 | x86 版 Windows 靠模拟，很慢。我用的就是 UTM。 |
| Parallels Desktop（Mac） | 体验成熟，Windows 支持好，带命令行工具 | 收费。我没有用它做过这件事。 |
| VMware Fusion（Mac） | 熟悉的虚拟机工作流，有命令行工具 | 授权问题。我没有用它做过这件事。 |
| Hyper-V（Windows 宿主机） | Windows 宿主机或 CI 运行器，支持检查点 | 需要 Windows 宿主机。我没测过。 |
| 云上的 Windows 虚拟机 | 可重复，不占本地资源，能在 CI 里跑 | 运行期间要花钱，网络也得认真收紧。我没测过。 |

不管选哪个，定下来之前先在文档里确认四件事：能不能用脚本启动和停止，能不能用脚本做快照和还原，宿主机能不能访问客户机里的某个端口，能不能运行你的应用需要的 Windows 架构。只要有一项是“只能在图形界面里操作”，这套环境就没法无人值守地跑。

## 设计黄金镜像

黄金镜像是一份永远不在里面做测试的快照。每次运行都从它的副本开始，所以要认真做，并且保持精简。

- 一个全新的 Windows，装好待测应用，但从没启动过；除非你要测的就是首次启动。
- Windows MCP 服务器设置为登录后自动启动。我的虚拟机是用 `windows-mcp install` 做的，它会创建一个名为 `windows-mcp-server` 的计划任务。
- 给一次性本地用户设置自动登录，否则冷启动后登录触发的任务不会运行。
- 暂停系统更新，免得测试到一半 Windows 开始更新。
- 不放任何个人账号、浏览器登录状态和密钥。

然后做快照或导出，名字里带上日期。应用或服务器版本变了，就重新做一个新镜像，别在旧镜像上打补丁。

## 哪些放虚拟机，哪些放宿主机

只有必须看到 Windows 桌面的东西，才放进虚拟机。

| 虚拟机里 | 宿主机上 |
|---|---|
| 待测应用 | 代理和模型凭据 |
| MCP 服务器 | 测试提示词和预期结果 |
| 应用要打开的测试输入文件 | 报告、截图和日志 |
| 其他一律不放 | 虚拟化控制（启动、停止、还原） |

这个服务器还能在虚拟机里运行 PowerShell、修改注册表。Windows-MCP 列出了 `PowerShell`、`FileSystem`、`Registry` 这类工具。UI 测试基本用不上，上游文档提供了 `--exclude-tools` 来关闭工具。这个参数我没有跑过，依赖它之前请先自己测一下。工具越少，代理“跑偏”的机会也越少。

## 写代理能执行的测试用例

好的代理测试是带检查点的脚本，而不是一个目标。目标写得含糊，每次跑出来的结果都不一样。

- 给出编号的步骤。“点击 Save”比“保存文件”好。
- 每一步都写出预期结果，并且是屏幕上能确认的：标题栏文字、提示信息、文件名。
- 每个关键步骤之后都要求截图，最终状态也要截一张。
- 明确告诉它不能做什么：不用 PowerShell，不装软件，不点应用以外的地方。
- 要求输出结构化结果：一张包含步骤、预期、实际、PASS 或 FAIL 的表。
- 让它遇到第一个失败就停下，并报告错误文字。

截图就是证据。代理说 PASS 却没有截图，只是一句声明；附上成功提示的截图，人五秒钟就能核实。

## 运行流程

不管用哪种虚拟化软件，流程都一样，变的只是和虚拟化软件相关的三行。

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

`400` 检查是就绪判断。我的服务器正常时，对普通 GET 请求就是返回这个。如果你的服务器版本响应不同，就以你那个版本实际返回的为准。和虚拟化软件相关的几行要你自己补上。Parallels、VMware Fusion 和 Hyper-V 都自带做快照的命令行工具或 cmdlet，但我没有跑过，具体命令请看它们的文档。UTM 的文档里有 `utmctl snapshot restore`，详见 [UTM 那篇文章](/blogs/utm-mcp-server-windows-test-automation)。

## 局限与不稳定

代理操作 GUI，比单元测试慢，也没那么确定，这一点要提前留出余量。

- 它可能看错屏幕或点错地方，所以重要的检查要跑两次，再决定信不信这个失败。
- 模态对话框、弹出提示或更新提示都可能让一次运行跑偏。黄金镜像里应尽量把能关的都关掉。
- 屏幕分辨率和缩放会改变代理看到的画面，虚拟机的显示设置要固定。
- 时序有波动。用“等待某个状态”（比如“等到 Save 对话框出现”），别用固定的 sleep。Windows-MCP 提供了 `Wait` 和 `WaitFor` 工具。
- 没告诉它去找的 bug，它不会发现。这不是探索式测试。
- 每多一张截图，成本和耗时就多一点，所以每个用例要短。

在任何应用上，这套东西到底有多不稳定，我都没有测过，也不想编一个数字。请自己测：同一个用例跑十次，数一数失败几次。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 就绪检查的循环一直等不到 `400` | 虚拟机还在启动，服务器任务没启动，或端口被拦了 | 检查 `windows-mcp-server` 任务、防火墙规则和自动登录。 |
| 构建 `pyyaml` 时报 `Microsoft Visual C++ 14.0 or greater is required` | ARM64 的 Windows 没有预编译包 | 用 `uvx --python 3.12 --no-build-package cryptography ...`。 |
| 同一个测试时过时不过 | UI 时序不稳，或有弹窗 | 改成等待状态的步骤，重跑一次，再改进镜像。 |
| 代理改了不该改的文件 | 开放的工具太多 | 排除 `PowerShell` 和 `Registry`，并还原黄金镜像。 |
| 运行后应用停在异常状态 | 漏了还原 | 一定要在运行前还原，不能只在运行后还原。 |

## 安全

MCP 端口相当于整台虚拟机的遥控器。我启动服务器时加了 `--allow-insecure-remote`，意思是不做认证，只靠网络隔离来保护。在 CI 或云上的环境里，别把这个端口暴露到公网。把虚拟机放在只有代理宿主机能访问的私有网络里，用一次性用户，每次运行后还原黄金镜像，也别在里面放密钥。上游文档提供了 `--auth-key`、IP 白名单和 TLS 选项，我没有跑过。只要是多人共用的环境，请先读 Windows-MCP 的 README，自己测过再信任。要停掉服务器，停止那个计划任务，或者运行 `windows-mcp uninstall`。

## 用代理测一遍

把下面的内容保存为 `tests/save-file.md`，再按你的应用改一下名字。它是针对已还原的黄金镜像写的。

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

用例失败时，证据也可以是一段录屏。[Subclip](subclip:inline-failing-step-clip) 是一款可以连接 MCP 服务器的 AI 视频编辑器，你可以把录下来的整次运行裁剪成只剩失败的那一步。

## 常见问题

### 什么是虚拟机 MCP 服务器？

就是跑在虚拟机里的 MCP 服务器，这样虚拟机外的代理就能通过工具控制客户机系统的桌面。虚拟机里放应用，代理留在宿主机上。

### 哪种虚拟化软件最合适？

能用脚本启动、停止、还原，并且能访问客户机端口的那种。我在 Mac 上用的是 UTM。Parallels、VMware Fusion、Hyper-V 和云虚拟机也适用同样的设计，但我没有测过。

### 代理应该跑在虚拟机里吗？

不应该。代理留在宿主机上，凭据就不会进虚拟机，再通过 HTTP 连接虚拟机里的 MCP 服务器。

### 能在 CI 里跑吗？

设计上可以：还原镜像、开机、等待、运行、出报告。但我只在 Mac 上手动跑过。CI 运行器需要一台它能控制的虚拟机，以及通往这台虚拟机的私有网络。

### 代理做 GUI 测试有多可靠？

比脚本化测试差一些。把失败当成需要确认的结果，重要的用例多跑几次，并保留证据。我手上没有数据，请在你自己的应用上测一测。

## 下一步

先在一种虚拟化软件上把这套环境搭一遍。Windows 的安装见[如何在 Mac 上搭建 Windows MCP 服务器](/blogs/windows-mcp-server-for-mac-utm-vm)，UTM 的细节见 [UTM 那篇文章](/blogs/utm-mcp-server-windows-test-automation)。如果你的应用还要发布到其他平台，同样的设计也适用于 [Linux 虚拟机](/blogs/virtual-machine-mcp-server-linux-test-automation)和 [macOS 虚拟机](/blogs/virtual-machine-mcp-server-macos-test-automation)。
