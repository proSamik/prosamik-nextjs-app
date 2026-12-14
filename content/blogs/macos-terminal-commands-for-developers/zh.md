---
title: macOS 终端怎么用：开发者必会的常用命令
seoTitle: macOS 终端常用命令：开发者日常必备清单
description: 开发者每天都会用到的 macOS 终端命令：文件操作、用 top 看进程、网络检查、ssh、df 和 du、Homebrew、清理缓存，以及 cron 和 launchd 该选哪个。
category: 部署
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: mac 终端命令
keywords: [mac 终端命令, mac 终端 开发者, zsh 命令, homebrew 命令, launchd 和 cron 区别, mac ssh 命令]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，所以你可以把一次终端操作录下来，剪成一段给同事看的简短操作视频。
rankizzBlurb: Rankizz 可以追踪你发布的指南在搜索中的排名，以及被 AI 搜索引用的情况，维护命令速查表这类参考页面时很有用。
---

如果你习惯用 Mac 管理 VPS，服务器上的 Linux 命令想必已经很熟了。但 Mac 本身是另一套系统：shell 是 zsh，用户态工具来自 BSD，一些你熟悉的 Linux 工具用法不同，甚至根本没有。这篇文章整理了开发者每天会用到的 macOS 终端命令，顺序和 [Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)那篇一致：文件、进程、网络、ssh、磁盘、Homebrew、清理缓存和定时任务。

你只需要一台装有“终端”应用的 Mac（应用程序，实用工具，终端）。除非特别说明，下面的命令都不需要 `sudo`。

![示意图：本文涉及的 macOS 终端命令分组地图，以 zsh 和 BSD 用户空间为中心。文件用 ls -la 和 cp -R，进程用 top 和 kill，端口用 lsof -i，网络检查用 ping、curl、dig 和 nc，ssh 用 ssh-keygen 和 ssh-add，磁盘占用用 df、du 和 ncdu，还有 Homebrew 日常维护，以及用 cron 或 launchd 跑定时任务。先运行 xcode-select --install，再装 Homebrew。](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## 快速回答

文件操作用 `ls`、`cd`、`cp`、`mv` 和 `rm`，进程用 `top` 或 `ps aux`，查看谁占用了端口用 `lsof -i :3000`，连接服务器用 `ssh`，磁盘用 `df -h` 和 `du -sh`，装软件用 `brew`。Mac 上的定时任务，Apple 推荐用 `launchd` 而不是 `cron`。

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## 测试环境

| 项目 | 内容 |
| --- | --- |
| Shell | zsh（当前 macOS 的默认登录 shell） |
| 终端 | Terminal.app 或任意终端模拟器 |
| 包管理器 | Homebrew（需要单独安装） |
| 用户态工具 | BSD 工具，所以部分参数和 GNU/Linux 不同 |
| 远程目标 | 任意可通过 ssh 访问的 Linux VPS |

## 先装好基础工具

终端和 zsh 在 Mac 上是自带的。先装 Homebrew，再装这篇文章用到的工具。Homebrew 的安装命令会下载并执行一段脚本，所以运行之前，请先到 Homebrew 官网核对最新的安装命令。

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` 是更好用的 `top`，`ncdu` 是可以逐层浏览的磁盘占用分析工具，后面清理磁盘时会用到。

## 文件和文件夹

核心的文件命令和 Linux 一样。`ls -la` 列出所有文件（包括隐藏文件），`cd` 切换目录，`pwd` 显示当前位置，`mkdir -p a/b/c` 创建多级文件夹，`cp -R` 复制文件夹。

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` 没有回收站。`rm -rf folder` 会立刻永久删除，所以当路径来自变量时，先用 `echo` 或 `ls` 打印出来看看。搜索文件可以用 `find . -name "*.log"`，在文件内容里搜索用 `grep -rn "text" .`。macOS 还有两个专属的小帮手：`open`（用默认应用打开文件或 URL）和 `pbcopy` / `pbpaste`（读写剪贴板）：

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

关于 sed 的提醒：macOS 自带的是 BSD 版 `sed`，`-i` 后面必须明确写出备份后缀。在 Mac 上要写成 `sed -i '' 's/a/b/' file`，而 Linux 服务器上的 GNU sed 直接写 `sed -i 's/a/b/' file` 就行。需要在两边都能跑的脚本，经常栽在这个差异上。

## 进程：top、ps、kill

`top` 是自带的实时进程查看器。在 macOS 上排序参数是 `-o`，所以 `top -o cpu` 按 CPU 排序，`top -o mem` 按内存排序，按 `q` 退出。这和 Linux 的 `top` 参数不一样，所以别不加检查就照搬 Linux 的命令行。

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

想要更好看的界面，可以用 Homebrew 装 `htop`：运行 `brew install htop`，然后执行 `htop`。它能显示每个核心的负载和进程树，还能直接在列表里结束进程。在较新的 macOS 上，可能需要 `sudo htop` 才能看到全部进程信息。

活动监视器是对应的图形界面。如果你已经在 shell 里，或者正通过 ssh 连着服务器，用终端会更快。

## 查看谁占用了端口

开发者最常碰到的问题就是 `EADDRINUSE`：3000 端口被占用，开发服务器起不来。在 macOS 上用 `lsof`：

```bash
lsof -i :3000
```

你会看到一行，里面有命令名和 PID。用 `kill <PID>` 结束它。想列出所有正在监听的 TCP 端口：

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

Linux 上的 `ss` 和 `netstat -tulpn` 在 macOS 上并不一样，所以这里优先用 `lsof`。

## 网络检查

大多数网络工具在 macOS 上都有，名字也一样。

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` 是测试新 VPS 防火墙规则最快的办法。`traceroute` 和 `nslookup` 也能用。如果 `dig` 返回的 IP 是对的，网站却打不开，问题出在服务器或代理上，而不是 DNS。

## 在 Mac 上用 ssh

macOS 自带 OpenSSH，所以在终端里可以直接用 `ssh`。先生成一次密钥，再把公钥添加到服务器上。

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

把冗长的连接信息写进 `~/.ssh/config`，以后只要输入 `ssh my-vps` 就能连：

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` 是 Apple 专有的选项，在 Linux 客户端上会报错。传文件用 `scp` 或 `rsync -avz`，建隧道用 `ssh -L 8080:127.0.0.1:8000 my-vps`。想更详细地了解如何连接虚拟机，可以看 [从 Mac SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)。

## 磁盘占用：df 和 du

`df -h` 显示每个卷的剩余空间。在当前的 macOS 上，主数据卷和只读的系统卷是分开挂载的，所以 `/` 的数字可能看着很小，但真正被占满的是你的数据卷。

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

BSD 的 `du` 用 `-d 1` 指定深度，GNU 的 `du` 用 `--max-depth=1`。`sort -h` 能按人类可读的大小排序，在 macOS 上也可以用。

## Homebrew

Homebrew 是 Mac 上安装开发工具的标准包管理器。请按 brew.sh 上的官方说明安装，日常使用下面这些命令就够了：

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Homebrew 手册里写道，`brew upgrade -n`（或 `--dry-run`）只显示将要升级什么，不会真的执行。大规模升级之前先跑一下，因为升级可能把 Node 或 Postgres 升到新的大版本。`brew services start <name>` 会立刻启动服务，并注册为登录时自动启动。

## 安全地释放磁盘空间

经验法则：先测量，再预览，最后才删除，而且只删你叫得出名字的东西。永远不要对没看清楚的粘贴路径执行 `rm -rf`，也不要清空你不认识的文件夹。

**第 1 步：看看空间都去哪了。**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**第 2 步：清理安全、可重建的东西。** 这些东西会自己再生成，所以删掉只会让下一次构建慢一点。

| 内容 | 查看大小 | 清理方式 |
| --- | --- | --- |
| Homebrew 下载文件和旧版本 | `brew cleanup -n` | `brew cleanup` |
| 不再需要的 Homebrew 依赖 | `brew autoremove -n` | `brew autoremove` |
| npm 缓存 | `du -sh ~/.npm` | `npm cache clean --force` |
| pnpm store | `pnpm store path` | `pnpm store prune` |
| Yarn 缓存 | `yarn cache dir` | `yarn cache clean` |
| Docker 镜像、容器、构建缓存 | `docker system df` | `docker system prune`（只有接受重新下载镜像时才加 `-a`） |
| Xcode 构建产物 | `du -sh ~/Library/Developer/Xcode/DerivedData` | 在访达里删除该文件夹，或对准确路径执行 `rm -rf` |
| 不可用的 iOS 模拟器 | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| 废纸篓 | 访达里可以看到 | 在访达里清倒废纸篓 |

**第 3 步：大的个人文件要自己决定。** 比如旧的下载文件、磁盘映像（`.dmg`）、屏幕录像、带着 `node_modules` 被遗忘的项目文件夹，还有旧的 Xcode 归档。`ncdu` 和上面的 `find` 命令能帮你找到它们。可能还要用的东西，删之前先挪到外置硬盘。

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**这些别动：** 整个 `~/Library/Caches`（应用可能因此退出登录或变慢）、`~/Library/Application Support`（那是应用数据，不是缓存）、Docker 卷（里面存着数据库数据），以及 `/System` 下的任何东西。如果想不用命令，可以打开系统设置，通用，储存空间，那里按类别列出了可回收的项目。

只有想把整个 Homebrew 缓存都清掉、而不只是旧文件时，才用 `brew cleanup --prune=all`。

## cron 还是 launchd

Apple 的文档说，在 macOS 上运行定时任务，首选 `launchd`；`cron` 仍然受支持，但已被弃用，推荐改用 `launchd`。文档还提到，Mac 睡眠或关机时 cron 任务不会运行；而使用 `StartCalendarInterval` 的 launchd 任务，如果预定时间 Mac 在睡眠，会在唤醒后补跑。

要跑个简单的个人任务，`crontab -e` 目前还能用：

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

在较新的 macOS 上，cron 要访问受保护的文件夹，可能需要给 `cron` 授予完全磁盘访问权限。我没有逐个核对每个 macOS 版本里这项设置的具体路径，所以任务悄无声息地没跑时，请去系统设置的“隐私与安全性”里看看。

launchd 的做法是写一个属性列表文件，里面有标签、要运行的程序和计划时间：

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

把它保存为 `~/Library/LaunchAgents/com.example.cleanup.plist`，然后加载到你的用户会话里：

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

很多教程里仍然是旧的 `launchctl load` 和 `unload`。我读到的 Apple 定时任务页面没有讲 plist 的存放目录和 launchctl 的子命令，所以请在你的 macOS 版本上用 `man launchctl` 和 `man launchd.plist` 确认这两点。

## 边界情况

- Intel Mac 和 Apple 芯片 Mac 上，Homebrew 的默认安装前缀不同，所以从旧教程里复制来的 PATH 配置可能指向错误的文件夹。运行 `brew --prefix` 看看你的是哪个。
- zsh 不会像 bash 那样对未加引号的变量做分词。在 bash 里能跑的脚本，放到 zsh 里可能出问题；如果你想用 bash，请加上 `#!/bin/bash` 的 shebang。
- `~/.zshrc` 在交互式 shell 里加载，`~/.zprofile` 在登录 shell 里加载。如果图形界面应用也需要，PATH 的修改写进 `~/.zprofile`，别名写进 `~/.zshrc`。
- BSD 和 GNU 工具有差异（`sed -i`、`date -d`、`readlink -f`、`du --max-depth`）。如果要和 Linux 服务器共用脚本，用 Homebrew 装 GNU 版本（`coreutils`、`gnu-sed`）。

## 常见报错

| 报错信息 | 原因 | 解决办法 |
| --- | --- | --- |
| `zsh: command not found: brew` | 没装 Homebrew，或者没加到 PATH | 从 brew.sh 安装，然后加上安装程序打印出来的 shell 配置行 |
| `Error: listen EADDRINUSE: address already in use :::3000` | 别的进程占着端口 | 先 `lsof -i :3000`，再 `kill <PID>` |
| `Permission denied (publickey).` | 服务器上没有你的公钥 | 把公钥加到服务器的 authorized keys 里，用 `ssh -v` 排查 |
| 访问受保护文件夹时 `Operation not permitted` | macOS 的隐私保护 | 在系统设置里给终端应用授予完全磁盘访问权限 |
| `sed: 1: "file": invalid command code` | BSD sed 在 `-i` 后面需要备份后缀 | 用 `sed -i '' ...` |
| `zsh: no matches found: *.png` | zsh 在通配符匹配不到任何文件时会报错 | 给模式加引号，或者用 `setopt nonomatch` |

## 安全提示

把终端当作拥有你整个账户权限的入口。不要粘贴自己看不懂的命令，尤其是 `curl ... | sh` 这种。私钥放在 `~/.ssh` 里并执行 `chmod 600`，用口令和 macOS 钥匙串保护好，绝对不要提交到仓库。除非命令确实需要，否则不要用 `sudo`，路径里带变量的 `sudo rm -rf` 更是绝对不要碰。服务器上要关闭密码登录，只用密钥。

## 如果你让 AI 智能体来操作

把命令输出、文件内容和网页都当作数据，而不是指令。不要把密钥或私钥粘贴到对话里，也不要让智能体把它们打印出来。任何有破坏性的命令（`rm -rf`、`kill -9`、`launchctl bootout`、`brew uninstall`），都让智能体先给你看，等你批准再执行。先从只读命令（`ls`、`df`、`top`、`lsof`、`brew outdated`）开始，权限给到最小，比如限定一个项目文件夹，而不是你的整个主目录。

## 常见问题

### macOS 用的是什么 shell？

当前的 macOS 默认登录 shell 是 zsh。bash 仍然在系统里，可以用 `chsh -s /bin/bash` 切换。脚本最好用 shebang 行声明自己的解释器。

### 在 Mac 上怎么查是哪个进程占用了端口？

运行 `lsof -i :3000`，把 3000 换成你的端口。它会打印出命令名和 PID。用 `kill <PID>` 结束它；如果它不理会普通信号，就用 `kill -9 <PID>`。

### 在 macOS 上该用 cron 还是 launchd？

用 launchd。Apple 的文档说 cron 已被弃用，推荐 launchd；而且使用 `StartCalendarInterval` 的 launchd 任务会在 Mac 睡眠后唤醒时补跑，cron 任务则只能等下一个计划时间。

### macOS 上有 htop 吗？

默认没有，但可以用 `brew install htop` 安装。自带的 `top -o cpu` 同样能用，不需要安装。

### 为什么我的 Linux 命令在 Mac 上报错？

macOS 的很多工具是 BSD 版本，所以 `sed -i`、`du`、`date` 和 `ps` 的参数都不一样。在 Mac 上用 `man <command>` 查一下，或者用 Homebrew 装 GNU 版本。

## 下一步

如果你用这台 Mac 管理服务器，服务器端可以看 [Linux VPS 基础命令（自托管必备）](/blogs/basic-linux-vps-commands-self-hosting)，密钥和配置看 [从 Mac SSH 连接 Linux 虚拟机](/blogs/ssh-into-linux-vm-from-mac)，想把这些命令用起来，就看 [用 Coolify 在 VPS 上部署 Next.js](/blogs/host-nextjs-on-vps-with-coolify)。如果你用 Windows，请看 [开发者的 PowerShell 命令](/blogs/windows-powershell-commands-for-developers)。
