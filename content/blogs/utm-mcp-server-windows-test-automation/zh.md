---
title: 如何用 UTM MCP 服务器实现 Windows 应用测试自动化
seoTitle: 用 UTM MCP 服务器实现 Windows 测试自动化的方法
description: 把 UTM 变成供智能体使用的 Windows MCP 服务器测试环境：选网络模式、查虚拟机 IP、用快照重置状态，以及在 Mac 上用脚本控制 UTM。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: utm mcp 服务器
keywords: [utm mcp 服务器, utm windows 测试自动化, utmctl, utm 快照, utm 共享网络, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip 是支持连接 MCP 服务器的 AI 视频编辑器，想把一次 UTM 测试过程剪成一小段视频，而不是甩出一堆截图时很好用。
rankizzBlurb: Rankizz 可以通过网页应用、REST API 和 MCP 服务器，追踪你发布的指南在搜索中的排名以及被 AI 搜索引用的情况。
---

这篇文章教你把 UTM 里的 Windows 虚拟机变成可重复使用的智能体测试环境：选对网络模式，稳定地查到客户机 IP，每次运行前把虚拟机重置到干净状态，还能在 Mac 命令行里控制 UTM 本身。前提是虚拟机里已经跑着 Windows MCP 服务器。如果还没有，先看[安装教程](/blogs/windows-mcp-server-for-mac-utm-vm)。这里只讲 UTM，不讲服务器。

Windows 11 ARM 客户机、共享网络和 MCP 服务器这几部分，我都亲手跑过。下面的 `utmctl` 和 AppleScript 部分来自 UTM 文档，我没有运行过这些具体命令。重要的地方我会特别说明。

![示意图：每次 Windows 测试前都跑一个六步循环。utmctl 停止虚拟机，恢复 clean-with-mcp 快照，再重新启动。然后用 utmctl ip-address 或 arp -a 找到客户机 IP，用 curl 轮询 8000 端口直到返回 400，再让智能体执行测试提示词。快照只拍一次，那时 Windows 已登录、MCP 服务器在运行、应用还没动过。](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## 先说结论

1. 没有特殊原因就用共享网络（Shared Network）。Mac 通过 `192.168.x.x` 这样的地址访问客户机。
2. 给干净的、已登录且 Windows MCP 服务器已在运行的虚拟机拍一个快照。
3. 每次测试前，先恢复这个快照，启动虚拟机，查到 IP，再确认 `curl http://<ip>:8000/mcp` 返回 `400 Bad Request: Missing session ID`。
4. 让智能体连接 `http://<ip>:8000/mcp`，然后运行测试提示词。
5. 在 Apple Silicon 上用 Windows 11 ARM。模拟 x86 的 Windows 慢得多。
6. 让 UTM 随 Mac 登录自动启动，Windows 也自动登录，这样虚拟机不用你操心就能就绪。

## 测试环境

| 项目 | 值 |
|---|---|
| 主机 | MacBook（macOS），Apple Silicon |
| 虚拟化软件 | UTM，共享网络 |
| 客户机 | Windows 11 ARM64，共享网络（`192.168.x.x` 地址） |
| MCP 服务器 | windows-mcp 0.8.9，端口 8000 上的 streamable HTTP |

## 选择 UTM 的网络模式

默认选共享网络最合适，因为 Mac 和客户机可以直接互通。UTM 文档介绍了四种模式：

| 模式 | 作用 | 适用场景 |
|---|---|---|
| Shared Network | 由主机转发流量，客户机和主机无需配置就能互相访问。UTM 建议新虚拟机使用它。 | 智能体在 Mac 上，服务器在虚拟机里。我用的就是这种。 |
| Host Only | 和 Shared 类似，但客户机无法访问互联网。 | 你要最严格的隔离，而且应用不需要联网。 |
| Bridged | 与所选网卡做二层桥接，客户机会在你的局域网里拿到地址。 | 你想让其他机器访问这台虚拟机。文档提示 Wi-Fi 下还需要额外操作。 |
| Emulated VLAN | 每台虚拟机一个私有的用户态网络，流量看起来像来自 UTM 进程。 | 你不需要从 Mac 访问进来。不适合这个场景。 |

对没有认证的 MCP 服务器来说，Shared 或 Host Only 能让端口不暴露在局域网里，Bridged 则会暴露。Host Only 有个问题：Windows 没法下载应用和更新，而且文档说 Host Only 在单独的主机网络里没有 DHCP，可能需要你自己设置 IP。我没试过 Host Only。

## 不打开虚拟机窗口，查到客户机 IP

IP 可能在两次启动之间变化，所以每次运行都要重新查。在 Windows 里用 `ipconfig` 就能看到。在 Mac 上，根据 UTM 文档，`utmctl ip-address` 会列出虚拟机的地址：

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

这两条我没有运行过。文档说 `exec` 需要客户机代理，Windows 指南说 SPICE 客户机工具自带网络驱动，所以请先安装客户机工具。如果你的环境里 `ip-address` 什么都不返回，可以退一步，在 Mac 上运行 `arp -a`，找 `192.168.x.x` 的条目，或者给虚拟机设一个固定地址。

接着，在智能体启动前确认服务器已经就绪。这是一道必过的关，不是可有可无的步骤，因为连不上服务器的测试，对你的应用什么也说明不了：

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

在我的环境里，普通 GET 请求返回 `400`。这里的 `400` 表示能连通。返回其他状态码或者超时，就先停下来修好环境。

## 用快照重置测试状态

快照能让每次运行都从同一个 Windows 开始。只需拍一次，时机是：Windows 已登录，MCP 服务器在运行，你的应用已安装但没动过。UTM 可以从虚拟机菜单里拍快照。文档还列出了 `utmctl` 的 `snapshot` 命令，包含 `create`、`list`、`restore`、`overwrite`、`rename`、`delete` 和 `scan`，并以名为 "Ubuntu" 的虚拟机给出了这些示例：

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

把虚拟机名称换成你自己的。我没在 Windows 上运行过这些命令，而且 snapshot 子命令取决于你的 UTM 版本，所以先运行 `utmctl help snapshot`。文档提醒，`delete` 没有确认提示。

每次运行的循环大概是这样：

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

在虚拟机运行时拍的快照，恢复后可能会回到运行状态，这时服务器已经起来了。你这边是恢复运行状态还是冷启动，取决于拍快照的方式，建议先测一次。因为安装教程里的计划任务是在登录时启动的，所以冷启动只有在 Windows 自动登录时才行得通。

## 在主机上控制 UTM

根据文档，`utmctl` 是对 UTM 的 AppleScript 接口的命令行封装。我在文档里看到的命令有 `list`、`status`、`start`（加 `--disposable` 会丢弃改动）、`suspend`、`stop`、`ip-address`、`exec` 和 `snapshot`。虚拟机用名称或 UUID 指定。文档还说，并非所有功能都能通过自动化使用。

`start --disposable` 值得了解一下。它运行虚拟机时不保存改动，也是获得干净状态的另一种办法。我没在 Windows 上测过。

## 在 Apple Silicon 上选 ARM64 还是 x86

用 ARM64 的 Windows 11 镜像。UTM 的 Windows 指南说，arm64 用于 Apple Silicon，amd64 用于 Intel。在 Apple Silicon 上模拟 x86 也能跑，但指南提到默认只有一个核心，因为多个模拟核心跑在同一个真实核心上，强行加核心可能导致奇怪的崩溃。这篇文章里的所有内容，包括服务器安装，都是在 ARM64 上完成的。

限制在于你的应用。原生 ARM64 构建的应用跑得最好。Windows 11 ARM 可以通过自带的模拟运行很多 x86 应用，但具体哪些能跑我没测过，所以尽早测一下你的应用。如果它依赖只有 x86 的驱动，ARM 虚拟机就不适合当测试环境。

## 让虚拟机在登录后即可测试

有两样东西要能自己启动：虚拟机，以及里面的服务器。

- 在 Windows 里，安装教程中的 `windows-mcp-server` 计划任务会在登录时启动服务器。这要求 Windows 能自动登录。我还没设置自动登录。这是 Windows 的设置，会保存凭据，所以请用一个一次性账号。
- 在 Mac 上，把 UTM 加入登录项，再通过启动代理（launch agent）或登录脚本运行 `utmctl start "Windows 11"` 来启动虚拟机。我还没搭过这个。用上面的命令不难，但一定要测试。

别在随身带的笔记本上这么用，因为虚拟机会一整天占着内存。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 恢复后 `curl` 客户机 IP 一直卡住 | 客户机还在启动，或服务器任务还没运行 | 用带超时的 `until` 循环轮询。 |
| `curl` 卡住，但虚拟机已经启动 | 端口 8000 被拦截 | 添加安装教程里的入站防火墙规则。 |
| 今天客户机 IP 变了 | DHCP 租约变了 | 每次运行都重新查（`ipconfig`、`utmctl ip-address`）。 |
| `utmctl ip-address` 或 `exec` 什么都不返回 | 缺少客户机代理或 SPICE 工具 | 在 Windows 里安装 SPICE 客户机工具。 |
| 首次运行服务器时出现 `Microsoft Visual C++ 14.0 or greater is required` | 没有预编译的 ARM64 包 | 使用 `--python 3.12 --no-build-package cryptography`，见安装教程。 |
| 局域网里的其他设备能访问端口 8000 | Bridged 模式 | 改用 Shared 或 Host Only。 |

## 安全

共享网络下，没有认证的 MCP 端口只有你的 Mac 和客户机能访问，这是用它的主要原因。Bridged 模式会把端口暴露给整个局域网，而用 `--allow-insecure-remote` 启动的服务器没有任何认证。凡是安装或改动过东西的测试，跑完都要恢复快照。使用一次性的 Windows 用户，别把机密信息放进虚拟机。永远不要对端口 8000 做端口转发。要停止服务，可以在 Windows 里运行 `Stop-ScheduledTask -TaskName "windows-mcp-server"`，或者在 Mac 上用 `utmctl stop`。

## 用智能体测一下

跑完重置循环后，在服务器以 `windows-vm` 连接的情况下运行这段提示词：

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

如果要把一次失败给别人看，一小段录屏比十张截图管用。[Subclip](subclip:inline-test-recording) 可以在它的 AI 视频编辑器里连接 MCP 服务器，很快就能把录屏剪到出错的那一步。

## 常见问题

### UTM 有 MCP 服务器吗？

据我所知没有。在这套方案里，MCP 服务器跑在 Windows 里面，UTM 只是虚拟机的宿主，你用 `utmctl` 或 AppleScript 来控制它。这里说的“UTM MCP 服务器”，指的是跑在 UTM 虚拟机里的 Windows MCP 服务器。

### 用 MCP 时该选 UTM 的哪种网络模式？

共享网络。Mac 和客户机无需配置就能互通，端口也不会暴露到局域网。只有其他机器必须访问这台虚拟机时，才用 Bridged。

### 两次测试之间可以重置虚拟机吗？

可以，用快照。在虚拟机干净、服务器在运行时拍一个，每次运行前恢复它。UTM 文档列出了 `utmctl snapshot restore`，不过我没在 Windows 上运行过。

### 在 Apple Silicon 上，Windows 11 用 ARM 还是 x86 更好？

ARM64。UTM 自己的指南说 arm64 用于 Apple Silicon，而且 x86 模拟默认只有一个核心。我的安装和测试用的都是 ARM64。

### UTM 能自动启动虚拟机吗？

我还没设置过。文档里有 `utmctl start`，所以用登录脚本或启动代理来运行它应该就行。另外，Windows 也要自动登录，服务器的登录任务才会运行。

## 关于这个系列

我在 Mac 上开发，但我发布的应用也得能在 Windows 和 Linux 上运行。手动测试意味着启动虚拟机，把同一套流程再点一遍，还得祈祷自己没漏掉哪一步。在 UTM 虚拟机里运行一个 MCP 服务器，就能让 Mac 上的 AI 智能体拿到屏幕、鼠标和键盘：智能体可以打开应用，按测试脚本操作，再报告它看到了什么。这个系列记录了我是怎么搭起来的，包括确切的命令和我遇到的错误。

我从 Windows 开始，因为那是我自己测试里的缺口，现在它已经完整跑通：我 Mac 上的 Windows 11 虚拟机在登录时启动 MCP 服务器，Mac 通过局域网就能连上。这可不是一条命令的事。默认的 Python 在 Windows ARM 上试图从源码编译软件包，失败了，接着第二个软件包又因为缺少 C++ 链接器而失败。把 Python 固定在 3.12 解决了问题，但在那之前我花了大约一个小时反复编译失败。OpenSSH Server 一直装不完的时候，我怪的是命令；其实应该先确认 Windows 能不能连上 Windows Update。

这些指南来自两条教训。把服务器做成登录时启动的计划任务，才让它从演示变成可以依赖的东西。还有，能控制桌面的智能体正如听起来那样强大：服务器没有任何认证，所以要把虚拟机放在共享网络里，每次运行前先拍快照，使用一次性账户，永远不要做端口转发。Linux 和 macOS 的指南是根据官方文档整理的，这些环境我还没有亲自跑过。

按顺序阅读这个系列：

1. Windows：就是这篇，先完成 [Windows MCP 服务器的安装](/blogs/windows-mcp-server-for-mac-utm-vm)。
2. Linux：[UTM 里的 Linux](/blogs/utm-mcp-server-linux-test-automation)，配合 [Linux MCP 服务器的搭建](/blogs/linux-mcp-server-ubuntu-desktop-control)。
3. macOS：[UTM 里的 macOS](/blogs/utm-mcp-server-macos-test-automation)，配合 [macOS MCP 服务器的搭建](/blogs/macos-mcp-server-computer-use)。

## 下一步

如果你用不止一种虚拟化软件，或者想把它放进 CI，请看[如何搭建用于 Windows 测试自动化的虚拟机 MCP 服务器](/blogs/virtual-machine-mcp-server-windows-test-automation)。这套环境的 Linux 版和 macOS 版是 [UTM 里的 Linux](/blogs/utm-mcp-server-linux-test-automation)和 [UTM 里的 macOS](/blogs/utm-mcp-server-macos-test-automation)。Windows 的安装步骤在[主指南](/blogs/windows-mcp-server-for-mac-utm-vm)里。
