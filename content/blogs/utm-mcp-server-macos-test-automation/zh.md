---
title: 如何用 UTM MCP 服务器自动化测试 macOS 应用
seoTitle: 用 UTM MCP 服务器自动化测试 macOS 应用的方法
description: 在 UTM 里运行 macOS 虚拟机，开启 SSH，装好 macOS MCP 服务器，手动授权一次权限，就能让主机上的智能体驱动应用测试。附完整步骤与常见坑。
category: 虚拟机测试自动化
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp 服务器
keywords: [utm macos 虚拟机, mac 上运行 macos 虚拟机, utm macos 客户机, 虚拟机里的 macos mcp, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，也有 macOS 应用。想把智能体的测试过程录下来，剪成一段只展示失败步骤的短视频时很好用。
rankizzBlurb: Rankizz 帮你追踪技术指南在“utm macos vm”这类关键词下的排名，也能看到 AI 搜索如何引用它，支持网页应用、REST API 和 MCP。
---

这篇文章教你在 Apple Silicon 的 Mac 上用 UTM 运行 macOS，在这台虚拟机里装好 macOS MCP 服务器，再让主机上的智能体去测试里面的应用。智能体点击的是一台用完即弃的 macOS，不会碰你真正的桌面。

这套方案我还没有完整跑过。UTM、Apple 和 MCP 服务器的细节来自上游文档，核对于 2026-11-17。不过我实际测试过 Windows 版的流程（macOS 主机、UTM、Windows 11 ARM64 客户机），主机和虚拟机之间的连接思路是一样的。详见 [UTM MCP server for Windows test automation](/blogs/utm-mcp-server-windows-test-automation)。

![示意图：六步把 UTM 里的 macOS 客户机变成智能体可用的虚拟机。用 Virtualization 创建 macOS 12+ 虚拟机，加一个临时用户并打开远程登录（Remote Login），再通过 SSH 在 localhost 上启动 macos-mcp。辅助功能（Accessibility）和录屏（Screen Recording）没法通过 SSH 授权，要在客户机图形界面里手动授权一次。把虚拟机拍快照或克隆成黄金副本，然后从主机建隧道到 8000 端口，在 Claude Code 里添加 macos-vm。](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## 快速回答

1. 在 UTM 里创建 macOS 虚拟机（Virtualization，macOS 12+），让它自动下载最新的 IPSW。
2. 完成初始设置，创建一个临时用户，然后在 System Settings > General > Sharing 里开启 **Remote Login**。
3. 查出客户机 IP（Shared Network，通常是 `192.168.x.x`），从主机 SSH 登录。
4. 在客户机里安装 `uv`，运行 `uvx macos-mcp serve`。
5. 在客户机自己的图形界面里，给启动服务器的应用授予 **Accessibility** 和 **Screen Recording** 权限。这一步跳不过去，也没法通过 SSH 完成。
6. 给虚拟机做快照，在主机的智能体里注册这个服务器，然后跑一个测试提示词。

## 准备工作

| 项目 | 要求 |
|---|---|
| 主机 | Apple Silicon 的 Mac。UTM 文档说明：macOS 客户机需要运行 macOS 12 或更高版本的 Apple Silicon 主机 |
| 虚拟化软件 | UTM，使用 Apple Virtualization 后端（macOS 客户机不是模拟出来的） |
| 客户机 | macOS，由 UTM 以 IPSW 形式下载 |
| 磁盘 | 预留几十 GB。可以参考一下：Tart 的 macOS 基础镜像约 25 GB |
| 客户机里的 MCP 服务器 | `macos-mcp`（CursorTouch）。需要 Python 3.11+ 和 uv |
| 主机端客户端 | Claude Code 或 Cursor |

动手之前，先确认这些限制：

- **最多同时跑两台。** Apple 的许可允许每台 Mac 为开发和测试额外运行最多两份 macOS。一位 Apple DTS 工程师在开发者论坛上说，Virtualization framework 硬性限制最多两台 macOS 虚拟机，第三台会启动失败。最新的许可条款我自己没有核对过。
- **UTM 的功能门槛。** 按 UTM 的 macOS 客户机文档：剪贴板共享需要 macOS 15+，动态显示分辨率需要 14+，保存状态需要 14+，快照和一次性模式需要 macOS 27+。主机系统较旧的话，就用克隆来代替。
- **未验证的部分。** GPU 直通（按没有来算，客户机用的是 Apple 的半虚拟化图形）以及客户机里 iCloud 登录的表现。建议用本地账户测试，跳过 Apple ID。

## 在 UTM 里创建 macOS 虚拟机

创建时选 Virtualization，不要选 Emulate。在 UTM 里点 Create a New Virtual Machine，依次选 Virtualization 和 macOS 12+。如果这两个选项都没有，UTM 会提示你的系统不支持 macOS 客户机。

如果不指定 IPSW，UTM 会自动下载最新的兼容版 macOS，官方文档也推荐这样做。你也可以用第三方网站提供的 IPSW，但 UTM 不会为这些文件担保。

设置好内存和 CPU，启动虚拟机，走完 macOS 的初始设置，直到进入桌面。创建一个临时用户（比如 `testuser`），跳过 Apple ID。

## 开启 Remote Login 并查找 IP

Remote Login 就是 macOS 的 SSH 服务器。先在客户机里打开它，再从主机 SSH 登录，这样不用点鼠标就能运行命令。

在客户机里：System Settings > General > Sharing > Remote Login，打开开关，并允许你的测试用户登录。

在客户机的终端里查看地址：

```bash
ipconfig getifaddr en0
```

在 UTM 使用的 Shared Network 里，客户机的地址一般在 `192.168.x.x`。然后在主机上执行：

```bash
ssh testuser@<vm-ip>
```

确认主机密钥后，应该会出现 shell 提示符。再把公钥拷过去，这样智能体就不用输密码了：

```bash
ssh-copy-id testuser@<vm-ip>
```

Windows 和 Linux 的对应做法见 [SSH into a Windows VM from Mac](/blogs/ssh-into-windows-vm-from-mac) 和 [SSH into a Linux VM from Mac](/blogs/ssh-into-linux-vm-from-mac)。

## 在客户机里安装 macOS MCP 服务器

先装 uv，再用 stdio 方式启动服务器，确认它能跑起来。下面的命令来自 `macos-mcp` 的 README。

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

你应该会看到进程启动并开始等待。想让主机能连上，就在客户机的回环地址上用 streamable HTTP 方式启动：

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

让它只监听 `localhost`，再从主机通过 SSH 隧道访问，不要把 8000 端口暴露到网络上：

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

然后在主机上检查这个端点。用 Windows-MCP 时，`curl -v http://<ip>:8000/mcp` 返回了 `400 Bad Request: Missing session ID`，说明端点是通的。我预计 streamable HTTP 的 MCP 端点都会返回类似的 4xx，不过 `macos-mcp` 的确切响应我还没见过。

```bash
curl -v http://localhost:8000/mcp
```

## 在图形界面里一次性授予 Accessibility 和 Screen Recording

这才是真正的坑。macOS 不允许脚本授予这两个权限，所以只能在客户机的图形桌面里手动授权一次。

打开 UTM 的虚拟机窗口（或者用屏幕共享连进去），进入 System Settings > Privacy & Security，启用：

- 给启动服务器的应用授予 **Accessibility**（从终端启动就授给 Terminal，另外按上游 README 的说法，Python 和 uv 也要授）。
- 给同一个应用授予 **Screen Recording**。

授权后重启终端。按上游的说法，启动 `macos-mcp` v0.3.10 及以上版本时会弹出 Accessibility 授权提示，而这个提示出现在客户机的图形界面里，不在你的 SSH 会话中。

无头场景下为什么麻烦：TCC 的授权记录存在受保护的数据库里。企业工具可以通过管理描述文件预先批准一部分权限，但我查到的资料说，Screen Recording 通常没法这样静默授权，必须由用户确认。没有设备管理的普通虚拟机更没有这样的途径。我没找到受支持的命令行授权方式，所以每个虚拟机镜像都要手动操作一遍。`tccutil reset` 只能清除授权，不能添加。

授权完成后，给虚拟机做快照或克隆，以后就不用再来一遍了。下一篇文章会讲[跨虚拟化软件的黄金镜像](/blogs/virtual-machine-mcp-server-macos-test-automation)。

## 给虚拟机做快照或克隆

权限授予之后、客户机处于空闲时做快照。UTM 的 macOS 客户机文档说，快照和一次性模式要到 macOS 27 才支持，所以主机系统更早的话，请在 UTM 的 VM 菜单里克隆虚拟机。运行测试用克隆出来的，原版留作黄金副本。

## 从主机智能体驱动 macOS 应用测试

在主机的客户端里注册这个隧道端点，名字就取它控制的对象。我的 Windows 虚拟机叫 `windows-vm`，这里就用 `macos-vm`。

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

`--transport http` 是 Claude Code 添加 HTTP MCP 服务器的标准参数，URL 就是上面建好的隧道。然后给智能体布置一个范围明确的测试：

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

你会看到应用在虚拟机窗口里打开，而主机完全不受影响。想把整个过程录成视频的话，可以用 [Subclip](subclip:inline-test-recording)。它是能连接 MCP 服务器的 AI 视频编辑器，还有 macOS 应用，把 UTM 窗口的录屏剪成一小段，就能只展示失败的那一步。

## 常见故障排查

| 错误或现象 | 原因 | 解决办法 |
|---|---|---|
| UTM 里没有“Virtualization”或“macOS 12+”选项 | 主机不是 Apple Silicon，或系统太旧 | 按 UTM 文档，使用运行 macOS 12+ 的 Apple Silicon Mac |
| 第三台 macOS 虚拟机启动不了 | Virtualization framework 的两台上限 | 先停掉另一台 macOS 虚拟机 |
| `ssh: connect to host ... port 22: Connection refused` | Remote Login 没开 | 在客户机的 Sharing 里开启 |
| `Permission denied (publickey,...)` | 用户未被允许，或没拷贝密钥 | 在 Remote Login 里允许该用户，运行 `ssh-copy-id` |
| 截图是空白的 | 客户机里没授予 Screen Recording | 在客户机图形界面里授权，重启终端 |
| 点击没反应 | 没授予 Accessibility | 给 Terminal、Python 和 uv 授权 |
| 权限检查误报失败 | 父进程已经有权限 | `MACOS_MCP_SKIP_PERMISSION_CHECK=1`（README） |
| `curl: (7) Failed to connect to localhost port 8000` | 隧道或服务器没运行 | 先启动服务器，再建立 `ssh -L` 隧道 |
| 找不到快照功能 | UTM 只在 macOS 27 起支持快照 | 改用克隆虚拟机 |

## 安全

虚拟机就是安全边界，别把它破坏了。拥有 Accessibility 和 Screen Recording 权限的智能体，可以控制那台客户机里的一切。

- 每次运行前都做快照或克隆，运行后丢弃。
- 使用临时的本地用户。不要登录你的 Apple ID，也不要添加真实账户。
- 绝不要暴露 MCP 端口。在客户机里绑定 `localhost`，用 SSH 隧道访问。
- 测试用不到的话，不要挂载主机文件夹，也不要共享剪贴板。
- Remote Login 只开放给测试用户，并使用密钥认证。
- 告诉智能体遇到密码或认证对话框就停下来。反正这些服务器也操作不了它们。

## 常见问题

### 能在 Apple Silicon 上用 UTM 运行 macOS 虚拟机吗？
可以。在新建虚拟机向导里选 Virtualization 和 macOS 12+，UTM 会帮你下载最新的 IPSW。主机必须是 Apple Silicon。

### 同时能运行几台 macOS 虚拟机？
两台。Apple 的许可允许每台 Mac 为开发和测试额外运行两份，而且据一位 Apple DTS 工程师在开发者论坛上的说法，Virtualization framework 也硬性限制为两台。

### 能通过 SSH 授予 Accessibility 和 Screen Recording 吗？
我没找到受支持的方式。请在客户机图形界面的 Privacy & Security 里授权一次，然后给虚拟机做快照或克隆，授权就能保留下来。

### UTM 支持 macOS 客户机的快照吗？
按 UTM 的文档，macOS 客户机的快照和一次性模式需要 macOS 27 或更高版本。更早的版本可以改用克隆虚拟机。

### 应该把 MCP 端口暴露到虚拟机的网络里吗？
不要。在客户机里监听 `localhost`，再用 `ssh -L` 做隧道。能访问到这个端口的人，都可以控制这台虚拟机。

## 下一步

其他系统的客户机也可以走同样的流程：[Windows](/blogs/utm-mcp-server-windows-test-automation) 和 [Linux](/blogs/utm-mcp-server-linux-test-automation)。主机这一侧，请看[如何搭建 macOS MCP 服务器](/blogs/macos-mcp-server-computer-use)。等你发布了自己的文章，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它在“utm macos vm”下的排名，以及有没有被 AI 搜索引用。
