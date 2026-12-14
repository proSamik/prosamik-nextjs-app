---
title: 如何从 Mac SSH 连接 Windows 虚拟机（Windows 11 的 OpenSSH Server）
seoTitle: Mac SSH 连接 Windows 虚拟机：OpenSSH Server 配置
description: 在 Windows 11 虚拟机里安装 OpenSSH Server，解决安装卡住和管理员密钥的坑，再用 Mac 通过 SSH 重启 MCP 服务器、查看日志。
category: 远程访问
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: mac ssh 连接 windows
keywords: [mac ssh 连接 windows, windows 11 openssh server, administrators_authorized_keys, windows 虚拟机 ssh, mac scp windows, 找不到 sshd 服务]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，想把远程调试的录屏剪成一段简短的演示视频时很好用。
rankizzBlurb: Rankizz 可以追踪你发布的指南在搜索中的排名，以及在 AI 搜索中被引用的情况，支持网页端、REST API 和 MCP 服务器。
---

这篇指南带你从 Mac 终端通过 SSH 登录 Windows 11 虚拟机，并配置密钥登录。这样不用打开虚拟机窗口，就能重启 Windows MCP 服务器、查看它的日志。你需要一台 Mac 能访问到的 Windows 11 虚拟机（我用的是 UTM 虚拟机，走默认共享网络，地址是 `192.168.x.x`），以及虚拟机里的管理员 PowerShell。先说实话：在我的虚拟机上，OpenSSH Server 的安装卡住了，我的笔记里也没有记录它最后装完。所以安装部分给出的是官方文档里的步骤，后面再单独写一节，专门排查这个卡住的问题。命令都来自微软的 OpenSSH 文档。

![示意图：在 Mac 上，用 ed25519 密钥和 ~/.ssh/config 里名为 winvm 的条目，ssh winvm 就能连到 22 端口。在 Windows 11 虚拟机里，连接经过 OpenSSH-Server-In-TCP 防火墙规则到达 sshd 服务，再以 PowerShell 作为默认 shell，重启 windows-mcp-server 任务、读取 server.log。管理员账户的公钥放在 administrators_authorized_keys，其他账户放在用户自己的 authorized_keys。](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## 快速回答

1. 在 Windows 的管理员 PowerShell 中运行：`Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`
2. 运行 `Start-Service sshd`，再运行 `Set-Service -Name sshd -StartupType 'Automatic'`
3. 确认防火墙规则 `OpenSSH-Server-In-TCP` 存在（安装时通常会自动创建）。
4. 在 Mac 上运行 `ssh <windows-user>@<vm-ip>`，接受主机密钥，输入密码。
5. 改用密钥登录。管理员账户要把公钥放到 `C:\ProgramData\ssh\administrators_authorized_keys`，并用 `icacls` 收紧它的权限。
6. 在 `~/.ssh/config` 里加一条配置，以后直接输入 `ssh winvm` 就行。

## 环境

| 项目 | 值 |
|---|---|
| 主机 | MacBook，macOS，自带 OpenSSH 客户端 |
| 客户机 | UTM 中的 Windows 11 ARM64，共享网络（`192.168.x.x` 地址） |
| Windows OpenSSH | 按需功能 `OpenSSH.Server~~~~0.0.1.0` |
| MCP 服务器 | windows-mcp，计划任务 `windows-mcp-server` |

## 第 1 步：检查已安装的组件

先看看 OpenSSH Server 是不是已经装好了。在管理员权限的 PowerShell 中运行：

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

我的虚拟机显示的是：客户端已安装，服务器未安装。

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## 第 2 步：安装 OpenSSH Server

服务器是作为 Windows 功能来安装的。微软文档给的命令是：

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

文档里的预期输出：

```text
Path          :
Online        : True
RestartNeeded : False
```

在我的虚拟机上，这条命令在进度条上停了很久。这个功能是通过 Windows 更新下载的，所以可能会卡住。图形界面的路径是 **设置，然后系统，然后可选功能，然后查看功能，然后 OpenSSH Server，然后添加**（微软文档里，Windows 11 的搜索词是“可选功能”）。如果你这边也卡住了，请看“故障排查”。在第 1 步的检查结果显示 `Installed` 之前，不要继续往下做。

## 第 3 步：启动 sshd 并开放防火墙

功能没装好就启动服务会失败。我太早运行了 `Start-Service sshd`，得到下面的报错，这只说明安装还没完成：

```text
Cannot find any service with service name 'sshd'
```

装好之后，运行微软文档里的命令：

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

文档说，安装服务器时会自动创建 22 端口的这条规则。`if` 代码块只是为规则缺失的情况兜底。

## 第 4 步：在 Mac 上用密码连接

先用密码测试，确认服务能正常工作。用你的 Windows 账户名和虚拟机 IP（在 Windows 里运行 `ipconfig` 可以查到）：

```bash
ssh <windows-user>@<vm-ip>
```

系统会让你信任主机密钥，然后输入密码。按文档的说法，默认 shell 是 Windows 命令提示符，所以你会看到类似 `<user>@<pc-name> C:\Users\<user>>` 的提示符。如果你用的是微软账户，用户名可能和邮箱不一样，请在 Windows 里运行 `whoami` 确认。

## 第 5 步：把 PowerShell 设为默认 shell

如果想直接使用 `Get-Content` 这类命令，就把 SSH 的默认 shell 设成 PowerShell。文档的做法是在 `HKLM:\SOFTWARE\OpenSSH` 下设置字符串值 `DefaultShell`，在管理员 PowerShell 中运行：

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

这只对服务器端生效，新建的会话才会用上。

## 第 6 步：配置密钥登录

用密钥就不用每次输密码，脚本也能连上。在 Mac 上，如果还没有密钥，先生成一个：

```bash
ssh-keygen -t ed25519
```

公钥放在哪里，取决于账户类型。标准用户用 `C:\Users\<user>\.ssh\authorized_keys`，而 Administrators 组的成员不是这样。微软文档说，管理员用的文件是 `C:\ProgramData\ssh\administrators_authorized_keys`，放在用户目录文件里的密钥对管理员会被忽略。密钥登录悄悄退回到密码登录，通常就是这个原因。

在 Mac 上把密钥复制过去：

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

然后在 Windows 的管理员 PowerShell 里追加密钥并修正权限。这些是文档里的命令，我改成了适用于本地文件的版本：

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

文档说，这个文件只能保留 `SYSTEM` 和 `Administrators` 两项，并且 `SYSTEM` 要有完全控制权限。在非英文版 Windows 上，组名不一样，文档建议对 Administrators 使用 SID 写法 `*S-1-5-32-544`。要说明的是，我的安装没有完成，所以这套密钥配置我并没有在自己的虚拟机上跑过。

## 第 7 步：添加 SSH 配置条目

加一条配置，之后的命令都能变短。在 Mac 上编辑 `~/.ssh/config`：

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

现在 `ssh winvm` 就能用了，`scp file.txt winvm:C:/Users/<windows-user>/` 也一样。如果虚拟机每次开机 IP 都会变，记得更新这里的 `HostName`。

## 第 8 步：用 SSH 管理 MCP 服务器

这就是我想用 SSH 的原因：在 Mac 上重启 Windows MCP 服务器并查看日志。默认 shell 是 PowerShell 的话，下面的命令可以直接运行。任务名和日志路径，是 `windows-mcp install` 命令在我的虚拟机上创建的。

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

然后在 Mac 上确认：`curl -v http://<vm-ip>:8000/mcp` 应该返回 `400 Bad Request: Missing session ID`。完整的服务器配置见 [Windows MCP 服务器指南](/blogs/windows-mcp-server-for-mac-utm-vm)。文档里有一点要注意：用密钥认证打开的会话没有用户凭据，所以无法以你的身份向外部再做认证。对上面这些命令来说没有影响。计划任务的行为可能和交互式会话不同，所以请用 `curl` 验证结果。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `Add-WindowsCapability` 一直停在进度条上 | 这个按需功能通过 Windows 更新下载，可能卡住或很慢 | 多等几分钟。改用“可选功能”界面安装。用 `Test-NetConnection windowsupdate.microsoft.com -Port 443` 检查网络连通性。如果一直失败，就重置更新服务，或者用下面的便携版。 |
| `Cannot find any service with service name 'sshd'` | 服务器功能还没安装 | 重新运行第 1 步的检查，显示 `Installed` 之后再启动服务。 |
| Mac 上提示 `Connection refused` | `sshd` 没有运行 | 在 Windows 上运行 `Start-Service sshd`。 |
| `ssh` 卡住直到超时 | 防火墙规则缺失，或者 IP 不对 | 检查 `OpenSSH-Server-In-TCP` 规则，并用 `ipconfig` 核对 IP。 |
| 已经配了密钥却仍要求输入密码（管理员账户） | 密钥放在了用户目录文件里，或者 `icacls` 权限不对 | 使用 `C:\ProgramData\ssh\administrators_authorized_keys`，并运行 `icacls` 命令。 |
| 命令提示 `'Get-Content' is not recognized` | 默认 shell 还是 `cmd.exe` | 按第 5 步设置 `DefaultShell`。 |

最后四行来自微软文档和一般经验，不是我自己会话里出现过的错误。

如果按需功能怎么都装不上，还有另一条路：微软维护着 OpenSSH 的便携版 [Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases)。发布页提供 `OpenSSH-ARM64.zip` 和 `OpenSSH-Win64.zip`，还有 MSI 安装包。我没有装过。使用前，请先查看项目 wiki，了解怎么注册服务。

## 安全

SSH 能拿到虚拟机的完整 shell 权限，比 MCP 服务器给出的权限大得多。请让 22 端口只留在 UTM 共享网络内，不要通过路由器转发出去。使用密钥登录；密钥能用之后，可以考虑在 `C:\ProgramData\ssh\sshd_config` 里关掉密码登录（改完要重启 `sshd`）。用一个用完即弃的 Windows 用户，不要用日常账户。改动之前先做个快照。要关闭的话，运行 `Stop-Service sshd` 和 `Set-Service -Name sshd -StartupType 'Disabled'`，再用 `Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'` 禁用防火墙规则。另外要记住，另一篇指南里的 MCP 服务器用的是单独的 8000 端口，如果你启动时加了 `--allow-insecure-remote`，它就完全没有认证。

## 用智能体测试一下

如果你的智能体能在 Mac 上执行 shell 命令，就可以把 SSH 配置条目交给它。粘贴下面这段：

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## 常见问题

### 如何在 Windows 11 上启用 SSH？

安装 OpenSSH Server 可选功能，然后启动 `sshd` 服务并设为自动启动。在 PowerShell 里就是先运行 `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0`，再运行 `Start-Service sshd`。

### 为什么在 Windows 上配了密钥还是要输密码？

如果你的账户是管理员，Windows 读取的是 `C:\ProgramData\ssh\administrators_authorized_keys`，而不是用户目录里的文件。这个文件的权限还必须只留给 `Administrators` 和 `SYSTEM`，用 `icacls` 来设置。

### 为什么找不到 sshd 服务？

说明 OpenSSH Server 功能没有安装。用 `Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'` 检查，服务器那一项必须显示 `Installed`。

### 可以用 scp 从 Mac 往 Windows 拷文件吗？

可以。SSH 通了之后，`scp file.txt winvm:C:/Users/<user>/` 就能拷贝文件。Windows 路径要用正斜杠。

### 应该把 Windows 的 SSH 暴露到公网吗？

不要。把它限制在仅主机或共享的虚拟机网络里。即使是用完即弃的测试虚拟机，也不要转发 22 端口。

## 下一步

SSH 通了之后，就可以在 Mac 上重启和调试 MCP 服务器了。服务器的配置见 [如何在 Mac 上搭建 Windows MCP 服务器](/blogs/windows-mcp-server-for-mac-utm-vm)，测试流程见 [UTM 测试自动化指南](/blogs/utm-mcp-server-windows-test-automation)。如果客户机是 Linux，可以看 [如何从 Mac SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac) 和 [从 Mac 用 RDP 连接 Linux](/blogs/rdp-from-mac-to-linux)。
