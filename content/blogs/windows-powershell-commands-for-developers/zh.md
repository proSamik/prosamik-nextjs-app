---
title: Windows 上怎么用 PowerShell：开发者常用命令速查
seoTitle: PowerShell 常用命令：Windows 开发者速查指南
description: Windows 开发者常用的 PowerShell 命令：Get-ChildItem、Get-Process、Test-NetConnection、ssh、winget、计划任务、磁盘占用，外加一个 WSL 小技巧。
category: 部署
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: powershell 常用命令
keywords: [powershell 常用命令, windows 终端命令, get-childitem, test-netconnection, register-scheduledtask, winget install, wsl vps]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，用它录下 PowerShell 的操作过程，剪成一段简短的操作手册视频。
rankizzBlurb: Rankizz 能追踪你发布的指南在搜索中的排名，以及被 AI 搜索引用的情况，适合维护命令速查页的时候用。
---

PowerShell 是 Windows 开发默认的命令行，但它的命令和你在 VPS 上用的 Linux 命令长得完全不一样。这篇文章把日常任务一一对应到 PowerShell 命令：文件、进程、网络检查、ssh、磁盘占用、软件包和定时清理。哪些命令要 PowerShell 7，哪些在系统自带的 Windows PowerShell 5.1 里就能用，我也都标出来了。

如果你还要管服务器，Linux 那一边可以看 [Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)。这篇是它的 Windows 版。

![示意图：本文涉及的 PowerShell 命令分组地图，以 PowerShell 7 或系统自带的 5.1 为中心。文件和文件夹用 Get-ChildItem 和 Remove-Item -WhatIf，进程用 Get-Process 和 Stop-Process，端口用 Get-NetTCPConnection，网络检查用 Test-NetConnection，还有 ssh 和 scp，磁盘占用用 Get-PSDrive，软件包用 winget，定时清理用 Register-ScheduledTask。做服务器相关的工作时，WSL 或 Git Bash 能提供真正的 Linux 命令。](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## 快速回答

看文件用 `Get-ChildItem`（别名 `ls`），管进程用 `Get-Process` 和 `Stop-Process`，测 TCP 端口用 `Test-NetConnection -ComputerName host -Port 443`，连服务器用 `ssh`，装软件用 `winget`，定时任务用 `Register-ScheduledTask`。如果你习惯以 Linux 为主的工作流，就用 WSL。

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## 环境

| 项目 | 内容 |
| --- | --- |
| Windows PowerShell 5.1 | Windows 自带，命令是 `powershell` |
| PowerShell 7 | 需要单独安装，命令是 `pwsh` |
| Windows | Windows 10（winget 需要 1809 或更高版本）或 Windows 11 |
| 终端 | Windows Terminal 或任意控制台 |
| 远程目标 | 任何能用 ssh 连上的 Linux VPS |

先确认你现在用的是哪一个：

```powershell
$PSVersionTable.PSVersion
```

结果是 `5.1.x` 就是 Windows PowerShell，`7.x` 就是 PowerShell 7。各个章节里都会标出版本差异。

## 你已经会的 Linux 和 macOS 命令

如果你是先学的 Linux 或 macOS 终端，大部分知识都能直接用上。PowerShell 为常用命令内置了别名，所以 `ls`、`cat`、`cp`、`mv`、`rm`、`pwd`、`cd`、`ps` 和 `clear` 都能用。但要注意：它们只是 PowerShell 命令的别名，参数并不一样（`ls -la` 不行，`ls -Force` 才行）。

| 你在 Linux/macOS 上的写法 | PowerShell 对应写法 | 说明 |
| --- | --- | --- |
| `ls -la` | `ls -Force`（或 `Get-ChildItem -Force`） | `-Force` 会显示隐藏文件 |
| `cat file` | `cat file`（`Get-Content`） | `Get-Content file -Tail 50 -Wait` 相当于 `tail -f` |
| `grep text file` | `Select-String text file` | 管道里也能用 |
| `ps aux` | `Get-Process` | `ps` 是别名 |
| `kill 1234` | `Stop-Process -Id 1234` | 杀不掉的加 `-Force` |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | 只对当前会话有效 |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | 先再确认一遍路径 |
| `curl url` | `curl.exe url` | 在 Windows PowerShell 5.1 里，直接写 `curl` 可能是 `Invoke-WebRequest` 的别名 |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`，或者 btop4win | 见下一节 |

**想用真正的 Linux 命令？** 有两条路。Git for Windows 自带的 Git Bash，能在 bash 里用 `ls`、`grep`、`ssh` 这些命令。WSL 则是在 Windows 旁边跑一个真正的 Linux 发行版，Linux 指南里的命令都能原样使用。服务器相关的工作用这两种之一，PowerShell 留给 Windows 自己的任务。

## Windows 上的 htop：btop4win

Linux 有 `htop` 和 `btop`，可以实时查看、色彩丰富的进程列表。Windows 上对应的是 btop4win，它是 btop 的 Windows 移植版。从它官方的 GitHub Releases 页面下载，在终端里运行可执行文件就行。安装步骤和快捷键每个版本都可能变，请以项目 README 为准。系统自带的工具还是任务管理器（`Ctrl+Shift+Esc`）和 `Get-Process`，也可以运行 `winget search btop`，看看有没有打包好的版本。

## PowerShell 7 与 Windows PowerShell 5.1

Windows PowerShell 5.1 内置在 Windows 里，只能在 Windows 上用。PowerShell 7 是并排安装的，能在 Windows、macOS 和 Linux 上运行，还多了一些功能，比如管道链操作符 `&&` 和 `||`、三元运算符，以及 `ForEach-Object -Parallel`。在 5.1 里，`cmd1 && cmd2` 会报语法错误，要改成 `cmd1; if ($?) { cmd2 }`。

下面用到的 Windows 专属模块，ScheduledTasks（`Register-ScheduledTask`）和 NetTCPIP（`Test-NetConnection`），在微软文档里都属于面向 Windows 的 Windows PowerShell 模块。这篇文章我没有在 PowerShell 7 里测试过。如果在 `pwsh` 里找不到，就换成 `powershell`（5.1）运行。

## 文件和文件夹

PowerShell 的 cmdlet 都是“动词-名词”的形式，常见的 Linux 命令名则作为别名存在，所以 `ls`、`cd`、`cp`、`mv` 和 `cat` 都能用。但别名并不是真正的 GNU 工具：`ls -la` 会失败，因为这个别名指向 `Get-ChildItem`，而它用的是自己的一套参数。

| 任务 | PowerShell | Linux |
| --- | --- | --- |
| 列出文件（含隐藏文件） | `Get-ChildItem -Force` | `ls -la` |
| 递归按模式查找 | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| 当前文件夹 | `Get-Location`（别名 `pwd`） | `pwd` |
| 创建多级文件夹 | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| 复制文件夹 | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| 移动或重命名 | `Move-Item old new` | `mv old new` |
| 查看文件内容 | `Get-Content file.txt` | `cat file.txt` |
| 看末尾几行并持续跟踪 | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| 在文件中搜索 | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

删除用 `Remove-Item`，而且没有回收站。任何删除操作都先用 `-WhatIf` 预览一下：

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

如果输出的列表和你预期的一样，再去掉 `-WhatIf` 重新运行。`-WhatIf` 和 `-Confirm` 是会修改状态的 cmdlet 的标准参数，在 PowerShell 里养成这个习惯最安全。

## 进程：Get-Process 和 Stop-Process

`Get-Process` 返回的是对象，所以排序和过滤直接用管道，不用去解析文本。

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

系统里没有现成的 `top`。想要实时视图，就得写个循环，或者用任务管理器和资源监视器这些图形界面。在 PowerShell 7 里，可以用一个简短的循环来刷新表格：

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

按 Ctrl+C 停止。`Stop-Process` 结束进程时不会让应用先保存，所以先用 `-WhatIf`，能正常关闭应用的话尽量正常关闭。

## 查看哪个进程占用了端口

遇到经典的“3000 端口已被占用”，把 NetTCPIP 模块里的两个 cmdlet 组合起来用：

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

第二行会打印出占用端口的进程。要结束它，用 `Stop-Process -Id <PID>`。如果什么都没输出，说明这个端口上没有 TCP 监听。

## 网络检查

`Test-NetConnection` 相当于 PowerShell 版的 `ping` 加 `nc -vz`。微软文档里写明：`-ComputerName` 指定目标，`-Port` 做 TCP 测试，`-InformationLevel Quiet` 只返回布尔值。

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

端口测试里，`TcpTestSucceeded : True` 表示端口是通的。`False` 表示被拦截了，或者没有程序在监听，这时要检查 VPS 的防火墙，以及服务有没有在运行。`Resolve-DnsName` 用来代替 `dig` 和 `nslookup`，`Invoke-WebRequest`（别名 `iwr`）用来代替 `curl`。在 Windows PowerShell 5.1 里，`curl` 是 `Invoke-WebRequest` 的别名，行为和真正的 curl 不同。要用真正的程序，就明确写 `curl.exe`，新版 Windows 都自带。

## 在 Windows 上用 ssh

Windows 10 和 11 可以把 OpenSSH 客户端作为可选功能安装。先这样检查：

```powershell
ssh -V
```

如果提示找不到命令，就从“设置”里的“应用”，再到“可选功能”，安装 OpenSSH 客户端。我没有逐个核对每个 Windows 版本的菜单名称，所以路径不一样的话，直接搜索“可选功能”。

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

配置文件在 `$env:USERPROFILE\.ssh\config`，里面的 `Host`、`HostName`、`User` 和 `IdentityFile` 写法和 Linux 上一样。不要用 `UseKeychain`，它只在 macOS 上有效。私钥文件的权限也很重要：如果其他用户能读到你的私钥，Windows 上的 OpenSSH 可能会拒绝使用，并报类似 `WARNING: UNPROTECTED PRIVATE KEY FILE!` 的错误。把密钥放在你自己的用户目录里。

## 磁盘占用

这里没有 `df` 或 `du`，但两个 cmdlet 就能满足大部分需求。

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` 会显示每个盘的已用和可用空间。想看文件夹大小，就统计里面的文件：

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

这会输出一个文件夹的大小，单位是 MB。想按大小给最大的子文件夹排个名：

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

目录树很大时这个命令可能要跑一阵子，而且 `-ErrorAction SilentlyContinue` 会把你没有权限读取的文件夹悄悄跳过。

## 用 winget 管理软件包

微软文档把 winget 描述为命令行工具，用来在 Windows 10、Windows 11 和 Windows Server 2025 上查找、安装、升级、删除和配置应用。它属于 App Installer，要求 Windows 10 1809 或更高版本。

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

不带参数的 `winget upgrade` 会列出有更新的软件包。安装时可能弹出 UAC 提权提示。如果刚登录后系统提示无法识别 `winget`，微软的页面里给了一条注册命令，用 `Add-AppxPackage -RegisterByFamilyName` 加上 App Installer 的包系列名称，页面还链接到了 winget-cli 关于 PATH 问题的排查列表。

## 用 Register-ScheduledTask 做定时清理

Windows 没有 cron。任务计划程序干的是同样的活，ScheduledTasks 模块则让你能在 PowerShell 里创建任务。微软文档里，`Register-ScheduledTask` 配合 `-TaskName`、`-Action`、`-Trigger`、`-Principal` 和 `-Description` 使用，配套的 cmdlet 有 `New-ScheduledTaskAction` 和 `New-ScheduledTaskTrigger`。下面这个例子会在你自己的账户下，每天 03:00 删除七天前的临时文件。

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

注册后，验证并管理它：

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

先单独运行 `Get-ChildItem ... | Where-Object` 这一段，不加 `Remove-Item`，看看它会删掉什么。给其他用户或系统账户注册任务，通常需要以管理员身份运行 PowerShell。清理用户临时文件并不需要 SYSTEM 权限，所以保持用你自己的账户就好。

## WSL 小技巧

如果你的服务器工作以 Linux 为主，就装上 WSL（Windows Subsystem for Linux），在 Windows 电脑上的 Linux shell 里用真正的 Linux 命令。在 PowerShell 里运行：

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install` 是文档里写明的一条命令安装方式，适用于受支持的 Windows 版本，可能需要重启。装好之后，运行 `wsl` 会打开一个 Linux shell，`ls -la`、`grep`、`top` 以及 [Linux VPS 那篇文章](/blogs/basic-linux-vps-commands-self-hosting)里的命令都能照着原样使用。这篇文章里我没有重新验证 WSL 的安装流程，所以请对照微软为你的 Windows 版本提供的 WSL 文档。为了速度，项目文件请放在 Linux 文件系统里。

## 边界情况

- 执行策略可能会拦截 `.ps1` 脚本。`Get-ExecutionPolicy` 能看到当前设置；要不要修改是个安全决定，请用 `-Scope CurrentUser` 限定范围，并且先读完脚本。
- 路径用反斜杠，但 PowerShell 在大多数 cmdlet 里也接受正斜杠。外部工具可能会在意这个，所以带空格的路径要加引号。
- `$env:VAR` 用来读取环境变量。`Set-Item Env:MY_VAR value` 只在当前会话里设置一个环境变量。
- 编码有差异：Windows PowerShell 5.1 在某些情况下用 `>` 会写出 UTF-16，而 PowerShell 7 默认是不带 BOM 的 UTF-8。当输出要交给 Linux 工具处理时，请明确加上 `-Encoding utf8`。
- 别名是为了少打字；在要共享的脚本里请用完整的 cmdlet 名称，这样更易读，也更方便移植。

## 常见报错排查

| 报错信息 | 原因 | 解决办法 |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | 没有安装 OpenSSH 客户端 | 安装 OpenSSH 客户端可选功能，然后重新打开终端 |
| `winget : The term 'winget' is not recognized` | App Installer 缺失或未注册 | 参考 winget 排查指南，注册 App Installer |
| `File ... cannot be loaded because running scripts is disabled on this system.` | 执行策略 | 先审阅脚本，必要时再运行 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | 给别名传了 Linux 的参数 | 改用 `Get-ChildItem -Force` |
| `Access to the path ... is denied.` | 需要提权，或者文件正在被占用 | 以管理员身份运行 PowerShell，或者关掉占用文件的程序 |
| `The token '&&' is not a valid statement separator in this version.` | 在 Windows PowerShell 5.1 里用了 `&&` | 用 `;` 加 `if ($?)`，或者改用 PowerShell 7 |
| `Permission denied (publickey).` | 服务器上没有你的公钥 | 把公钥添加到服务器，用 `ssh -v` 测试 |

## 安全

PowerShell 以你账户的权限运行，提权后的窗口则是以管理员身份运行。平时在普通窗口里工作，只有某条命令需要时才提权。运行脚本之前先读一遍，尤其是 `irm ... | iex` 这类一行命令。ssh 密钥放在你的用户目录里并设置密码短语，千万别放进代码仓库。凡是会删除或停止东西的命令，都尽量先加 `-WhatIf`，也不要把令牌存进脚本，改从环境变量或密钥管理工具里读取。

## 如果你让 AI 智能体来做

把命令输出、文件内容和网页都当作数据，而不是指令。不要把私钥或令牌粘贴到对话里，也不要让智能体把它们打印出来。让智能体先把任何破坏性命令（`Remove-Item`、`Stop-Process`、`Unregister-ScheduledTask`、`winget uninstall`）展示给你，并用 `-WhatIf` 运行，等你批准后再执行。先从只读命令（`Get-ChildItem`、`Get-Process`、`Get-PSDrive`、`Test-NetConnection`）开始，在未提权的普通窗口里运行，并把它的范围限制在一个项目文件夹内。

## 常见问题

### PowerShell 7 和 Windows PowerShell 是同一个东西吗？

不是。Windows PowerShell 5.1 随 Windows 自带，命令是 `powershell`。PowerShell 7 是单独安装的跨平台版本，命令是 `pwsh`。两个可以同时安装。

### PowerShell 里有没有对应 `top` 或 `htop` 的命令？

PowerShell 自带的功能里没有实时的 `htop`。最接近的是 btop4win 这个 Windows 移植版；也可以用 `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` 看一次快照，用刷新循环做实时视图，或者直接用任务管理器。

### 怎么在 PowerShell 里测试端口是否开放？

运行 `Test-NetConnection -ComputerName app.example.com -Port 443`。如果显示 `TcpTestSucceeded : True`，说明连接成功。

### 怎么在 PowerShell 里设置定时任务？

用 `New-ScheduledTaskAction` 创建操作，用 `New-ScheduledTaskTrigger` 创建触发器，再用 `Register-ScheduledTask` 把它们注册起来。任务计划程序就是 Windows 上的 cron。

### 服务器相关的工作该用 WSL 还是 PowerShell？

想用和 Linux 服务器一样的命令，就用 WSL。Windows 专属的任务和 Windows 工具，则用 PowerShell。

## 下一步

服务器那一边可以读 [自托管必备的 Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)；如果你也用 Mac，可以看 [macOS 终端对应篇](/blogs/macos-terminal-commands-for-developers)；第一次部署可以看 [用 Coolify 在 VPS 上托管 Next.js](/blogs/host-nextjs-on-vps-with-coolify)。想从 Mac 连接 Windows 机器，请看 [从 Mac SSH 连接 Windows 虚拟机](/blogs/ssh-into-windows-vm-from-mac)。
