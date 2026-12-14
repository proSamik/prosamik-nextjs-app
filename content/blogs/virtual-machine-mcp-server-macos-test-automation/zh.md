---
title: 如何搭建虚拟机 MCP 服务器，实现 macOS 自动化测试
seoTitle: 虚拟机 MCP 服务器：macOS 自动化测试搭建指南
description: 对比 UTM、Tart、Parallels、VMware Fusion 和 Lume 的 macOS 客户机支持，再用 MCP 服务器为智能体搭一套可重复的黄金镜像和测试流程。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: 虚拟机 mcp 服务器
keywords: [tart macos 虚拟机, macos 虚拟机黄金镜像, lume macos 虚拟机, parallels macos vm mcp, macos ci 虚拟机, ai 智能体 macos 自动化测试]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，有 macOS 客户端，测试失败时，可以把录下来的智能体运行过程剪成证据片段。
rankizzBlurb: Rankizz 可以追踪这类教程的关键词排名和 AI 搜索引用情况，提供网页应用、REST API 和 MCP 服务器。
---

这篇文章教你为 AI 智能体搭一套可重复的 macOS 测试环境：选好虚拟化工具，装好 macOS MCP 服务器，做成黄金镜像，每次运行克隆一台全新的虚拟机，最后收集证据。上一篇 [UTM 实操教程](/blogs/utm-mcp-server-macos-test-automation)讲的是一台虚拟机、一个人手动操作，这篇是它面向 CI 的续篇。

这套方案我还没有亲自跑过。命令和产品信息都来自上游文档，核对日期是 2026-11-17。资料没提到或者说法有冲突的地方，我都会注明。

![示意图：黄金虚拟机里有 macOS、一个临时用户、远程登录、macos-mcp，辅助功能和录屏权限也已授权过一次。每次运行用 tart clone 复制一份，tart run 启动，tart ip 取 IP，建好到 8000 端口的 SSH 隧道，通过 macos-vm 服务器跑智能体测试，最后用 tart stop 和 tart delete 删掉克隆。黄金虚拟机始终不动。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## 先说结论

1. 选一个在 Apple Silicon 上支持 macOS 客户机的虚拟化工具。Tart 最适合写脚本，UTM 的图形界面最容易上手。
2. 做一台黄金虚拟机：装好 macOS、一个用完即弃的用户、开启 SSH，再装一个 macOS MCP 服务器。
3. 在客户机的图形界面里一次性授予“辅助功能”和“屏幕录制”权限，然后把这台虚拟机保存为黄金镜像。
4. 每次运行都克隆黄金镜像、启动、查出它的 IP，再通过 SSH 隧道连接智能体。
5. 运行一个范围明确的测试提示词，把截图存下来当证据，最后删掉克隆体。

## 先了解所有 macOS 客户机的限制

不管选哪个虚拟化工具，这些限制都一样，因为它们来自 Apple，不是工具本身的问题。

- **主机必须是 Apple Silicon。** UTM 文档写明，macOS 客户机需要 Apple Silicon 主机。Tart 的要求里也有 Apple Silicon（macOS 13 或更高版本）。
- **每台 Mac 最多同时运行两台 macOS 虚拟机。** 一位 Apple DTS 工程师在开发者论坛上说，Virtualization 框架有硬性上限，只能两台，第三台客户机会启动失败。这意味着每台机器最多并行两个智能体运行。如果要扩大规模，请对照最新的许可协议再确认。
- **许可协议的用途限制。** macOS 许可协议允许为软件开发、开发期间的测试、macOS Server 和个人使用创建虚拟副本。我没有亲自读过最新条款，而且有资料提到商业用途属于灰色地带。请阅读你所用 macOS 版本的 Apple 许可协议。
- **权限需要手动授予。** 详见下面关于黄金镜像的部分。

## 选择虚拟化工具

macOS 客户机实际能选的有四个，另外还有一个建议避开。以下是我能确认的信息。

| 工具 | Apple Silicon 上的 macOS 客户机 | 自动化方式 | 费用和许可说明 |
|---|---|---|---|
| UTM | 支持，基于 Apple Virtualization（需要 Apple Silicon 主机和 macOS 12+） | 以图形界面为主。macOS 客户机的快照和一次性模式需要 macOS 27+ | 这里没有核实，请查看 UTM 官网 |
| Tart (cirruslabs/tart) | 支持。可以用镜像仓库里的 OCI 镜像 | `tart clone`、`tart run`、`tart ip`；安装用 `brew install openai/tools/tart` | 许可证有变动。旧的 Fair Source 条款有 100 核限制；据说有了新许可证，但我无法确认。请阅读仓库里的 LICENSE |
| Parallels Desktop | 支持 | 命令行工具 `prlctl` 需要 Pro 或 Business 版 | 付费订阅 |
| VMware Fusion | 较弱。Broadcom 的知识库说，VMware 不承诺支持新版 macOS 作为客户机 | 不推荐用于 macOS 客户机 | 据报道个人使用免费，未核实 |
| Lume (trycua/cua) | 支持，基于 Apple 的 Virtualization.Framework | 用 CLI 创建、运行 macOS 虚拟机并通过 SSH 连接 | 按仓库 README，Lume 使用 MIT 许可 |

按使用场景来选：

- **本地偶尔用，想要图形界面：** UTM。
- **要可重复、脚本化、接近 CI 的用法：** Tart 或 Lume。
- **已经在付费用 Parallels，想用 `prlctl`：** Parallels Pro。
- **Fusion：** 只有需要其他类型的客户机时才用，别指望它跑 macOS 客户机。

## 设计整体架构

智能体留在主机上，macOS MCP 服务器跑在客户机里，两者通过 SSH 隧道通信。

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

服务器在客户机内部只绑定 `localhost`，隧道是唯一的入口。这和 [Windows 版虚拟机 MCP 服务器](/blogs/virtual-machine-mcp-server-windows-test-automation)是同一个思路，只不过 Windows 那边服务器可以通过虚拟机的地址直接访问，所以更需要加固。

## 制作黄金镜像

黄金镜像就是一台装好所有东西、权限也已授予的 macOS 虚拟机，这样每次运行都从已知状态开始。

用 Tart 的话，文档里的步骤是：

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

README 里示例镜像大约 25 GB。Tart 文档说，它所有镜像的图形界面和 SSH 登录都用用户 `admin`、密码 `admin`。这组凭据是公开的，所以凡是要长期保留的镜像，都要改掉。

进入客户机后，先开启“远程登录”（系统设置 > 通用 > 共享），再安装服务器：

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

虚拟机运行并接受 SSH 连接时，`tart ip` 会返回客户机的地址，`ssh admin@$(tart ip tahoe-base)` 是 Tart 快速入门里的写法。

### 哪些权限能预先授予，哪些不能

“辅助功能”和“屏幕录制”必须在客户机的图形界面里手动批准一次。在虚拟机窗口或屏幕共享里操作：打开系统设置 > 隐私与安全性，给启动 MCP 服务器的那个应用开启这两项。

我能确认的情况如下：

- macOS 把这些授权存在 TCC 里，并与应用的签名和身份绑定。
- MDM 隐私配置文件（PPPC）可以预先批准辅助功能等部分服务。屏幕录制据我查到的资料只允许“标准用户批准”，所以没法静默授予。
- 这两项权限，我都没找到受支持的命令行授权方式。`tccutil` 只能重置。
- 通过脚本直接改 TCC 数据库，有报道说适用于摄像头和麦克风，没有提到屏幕录制，我不建议把方案建立在这上面。

所以比较靠谱的做法是：手动授权一次，然后保存虚拟机，之后每个克隆体都会继承这些授权。如果你换了启动服务器的应用（换一个终端，或者重新签名的二进制文件），授权可能就不再适用，需要重新做黄金镜像。

Tart 的 FAQ 里还有个无头模式的坑：从 macOS 15 开始，没有解锁的登录钥匙串，虚拟机就无法启动。官方给了两种办法：通过图形界面（用屏幕共享）登录一次，或者在终端里用 `security` 命令创建并解锁钥匙串。

## 每个测试克隆一台

克隆、启动、建隧道、测试、删除，这就是要写成脚本的循环。

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

然后在客户机里启动服务器，并把它注册到你的智能体：

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

我抓取到的页面里，Tart 文档没有介绍无头模式的参数，所以在没有显示器的服务器上运行之前，先用 `tart run --help` 看看图形相关的选项。固定的 `sleep` 只是占位，实际应该轮询 `tart ip`。

运行结束后：

```bash
tart stop run-001
tart delete run-001
```

这时克隆体应该已经消失，黄金镜像则原封不动。我读过的页面里，Tart 文档没有讲 `stop` 和 `delete`，请用 `tart --help` 确认一下。

## 设计智能体能跑的测试

好的智能体测试短小、范围明确，通过条件也没有歧义。又长又开放的测试最容易出现不稳定。

- 一个测试只有一个目标：写“新建项目，看到成功提示条”，别写“随便探索一下应用”。
- 在提示词里点名要用哪个服务器，免得智能体碰到主机。
- 用界面上会出现的文字描述通过标志（比如“一条写着 Project saved 的提示条”）。
- 每个断言处都要求截图，别只在最后截一张。
- 告诉智能体遇到密码或认证对话框就停下，这些 MCP 服务器没法操作它们。

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## 留存证据

截图和智能体的步骤日志就是你的测试产物，删除虚拟机之前要先存到虚拟机外面。可以用 `scp` 把文件拷出来，或者写到智能体能操作的主机目录里。

如果想要视频，就在主机上录制虚拟机窗口。[Subclip](subclip:inline-test-recording) 是一款可以连接 MCP 服务器的 AI 视频编辑器，有 macOS 客户端，录下来的运行过程可以直接剪到只剩失败的那一步。

## 减少不稳定

智能体测试不稳定，多半是时序和状态的问题，而不是模型的问题。

- 始终从全新的克隆体开始，不要复用旧的。
- 等文字出现，别用固定延时。让智能体先确认元素存在再操作。
- 在黄金镜像里固定 macOS 版本和应用构建。
- 固定显示分辨率，因为基于坐标的点击依赖分辨率。
- 在客户机里关闭屏保和睡眠。
- 失败后，先在新的克隆体上重跑一次，再判断是不是回归。

## 常见报错与排查

| 报错或现象 | 原因 | 解决办法 |
|---|---|---|
| 第三台 macOS 虚拟机启动失败 | Virtualization 框架的两台虚拟机上限 | 同时最多运行两个克隆体 |
| `tart ip` 没有返回 | 虚拟机没启动完，或者远程登录没开 | 等它启动完，在客户机里开启远程登录 |
| SSH 报 `Permission denied` | 用户或密码不对 | Tart 镜像用 `admin` / `admin`；自己的镜像请用密钥 |
| macOS 15+ 上虚拟机无法无头启动 | 没有解锁的登录钥匙串 | 通过图形界面登录一次，或者用 `security` 解锁钥匙串（见 Tart FAQ） |
| 克隆体里截图是空白，或者点击没反应 | 保存镜像前没有授予权限 | 在客户机图形界面里授权，然后重新保存黄金镜像 |
| 更新服务器后权限没了 | 启动它的应用或签名变了 | 重新授权，并重做镜像 |
| 服务器返回 `permission_denied` | 缺少系统权限 | 恢复权限，然后重启服务器 |
| Fusion 客户机不支持新版 macOS | Broadcom 不承诺支持新版 macOS 客户机 | 改用 UTM、Tart、Parallels 或 Lume |

## 安全

克隆体是一次性的，但黄金镜像和主机不是，要好好保护。

- 不要把你的 Apple ID、真实账号或任何密钥放进黄金镜像。
- 凡是要长期保留的镜像，都要改掉默认的 `admin` 密码。
- 在客户机里把 MCP 服务器绑定到 `localhost`，用 SSH 隧道访问，千万不要暴露端口。
- 除非测试确实需要，否则不要共享主机文件夹或剪贴板。
- 远程登录只开放给一个用户，并使用密钥认证。
- 每次运行结束后删除克隆体，别让测试数据留下来。
- 给智能体配置的服务器列表要尽量精简，避免提示词触达你的主机。

## 常见问题

### macOS 自动化测试该用哪个虚拟化工具？
想要脚本化、可重复的运行，选 Tart 或 Lume；想用图形界面，选 UTM；如果已经有 Pro 版，想用 `prlctl`，可以选 Parallels。VMware Fusion 不适合跑 macOS 客户机。

### 能在黄金镜像里预先授予辅助功能和屏幕录制权限吗？
可以在客户机图形界面里手动授予一次，再保存镜像，克隆体就会继承。我没找到受支持的命令行授权方式，MDM 配置文件也没法静默授予屏幕录制权限。

### 一台 Mac 上最多能并行运行几台 macOS 虚拟机？
两台。据开发者论坛上一位 Apple DTS 工程师所说，Virtualization 框架不允许启动第三台。

### 每个 macOS 版本都需要单独做一个黄金镜像吗？
需要。针对你要测试的每个 macOS 版本和应用构建，各做一个，并分别重新授权。

### 同样的方案能测试 Windows 和 Linux 应用吗？
结构是一样的，只是每种客户机要用不同的 MCP 服务器。可以看 [Windows 版](/blogs/virtual-machine-mcp-server-windows-test-automation)和 [Linux 版](/blogs/virtual-machine-mcp-server-linux-test-automation)。

## 下一步

先在 [UTM](/blogs/utm-mcp-server-macos-test-automation) 里跑通一台虚拟机，再把它升级成黄金镜像。服务器本身怎么装，可以看[如何搭建 macOS MCP 服务器](/blogs/macos-mcp-server-computer-use)。等你自己的文章上线后，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它的排名，以及有没有被 AI 搜索引用。
