---
title: 自托管必备：Linux VPS 常用命令、htop 与 Docker 清理定时任务
seoTitle: Linux VPS 常用命令：htop、Docker 清理定时任务
description: 面向 Coolify 和 Docker 用户的 Linux VPS 命令速查：SSH、系统更新、htop、磁盘检查、日志、ufw 防火墙，以及定时清理 Docker 镜像和构建缓存的 cron 任务。
category: 部署
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: linux vps 常用命令
keywords: [linux vps 常用命令, htop 使用, docker prune 定时清理, 清理 docker 构建缓存, 开发者 vps 命令, 自托管 linux, ssh 命令, vps docker 命令]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，你可以把一段终端操作录成简短的运维手册视频，分享给团队。
rankizzBlurb: Rankizz 能追踪你发布的指南在搜索中的排名和被 AI 搜索引用的情况，写服务器教程时，用它可以看看文章有没有被找到。
---

VPS 就是一台通过 SSH 控制的 Linux 服务器，自托管 Next.js 应用，大约二十个命令就够用了。这篇指南按实际用到的顺序来讲：登录、更新、查看资源、读日志、检查 Docker、设置防火墙。另外还会讲怎么用 `htop` 看实时进程列表，以及怎么用 cron 定时清理旧的 Docker 镜像和构建缓存，免得磁盘被撑满。适合用 Coolify 或原生 Docker 部署、但从没管过服务器的开发者。

这篇讲的是 Linux 服务器。如果你的本地电脑是 macOS 或 Windows，本地命令请看 [开发者常用的 macOS 终端命令](/blogs/macos-terminal-commands-for-developers)和 [开发者常用的 Windows PowerShell 命令](/blogs/windows-powershell-commands-for-developers)。

这些命令我平时就在跑 Coolify 托管的 Next.js 应用的服务器上用。防火墙和 Docker 的细节来自 Ubuntu 和 Docker 的官方文档，以及 Coolify 的防火墙页面。

![示意图：按使用顺序排列的 Linux VPS 命令。1. 用 ssh root@<server-ip> 登录。2. 用 apt update 和 apt upgrade -y 更新。3. 用 df -h、free -h 和 htop 查看资源。4. 用 docker ps、docker logs 和 docker system df 查看 Docker。5. 防火墙用 ufw allow 22 和 ufw enable，再加上服务商防火墙，因为发布的端口会绕过 ufw。6. 每周一次的清理 cron，用 image 和 builder prune，加 until=168h 和 flock -n。红框警告：永远不要 prune 卷，里面可能有数据库数据。灰框说明 Coolify 自带的清理：每天一次、磁盘阈值 80%、默认不清理卷。](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## 快速回答

先用 `ssh root@<server-ip>` 登录，再运行 `apt update && apt upgrade -y`。用 `df -h` 看磁盘空间，用 `free -h` 看内存，用 `htop` 看进程，用 `docker ps` 列出容器，用 `docker logs` 读日志。用 `ufw` 只开放需要的端口，但要记住，Docker 发布的端口可能绕过 ufw。最后用 cron 定时执行 `docker image prune` 和构建缓存清理（千万不要随手清理卷）。

## 环境

| 项目 | 内容 |
| --- | --- |
| 系统 | Ubuntu LTS（Debian 系命令） |
| 访问方式 | 密钥登录的 SSH |
| 工具 | Docker Engine，由 Coolify 安装 |
| 占位符 | `<server-ip>`、`<container-name>`、`my-app` |

其他发行版的包管理命令不一样。Coolify 支持 Debian 系、Red Hat 系、SUSE 系、Arch 和 Alpine，不过这里的示例都用 `apt`。

## 1. 用 SSH 登录

```bash
ssh root@<server-ip>
```

如果 SSH 监听的是其他端口，加上 `-p <port>`。建议用密钥登录。Coolify 文档要求在 `/etc/ssh/sshd_config` 里设置 `PubkeyAuthentication yes` 和 `PermitRootLogin prohibit-password`，用 `sshd -t` 校验配置，并且要保持原来的会话不关，等第二个终端确认新配置能登录之后再退出。

把文件传到服务器，或者拉回本地：

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. 更新系统

```bash
apt update
apt upgrade -y
```

`apt update` 刷新软件包列表，`apt upgrade` 安装新版本。如果内核升级了，就重启一次。

```bash
reboot
```

重启后 SSH 会话会断开。等一分钟再重新登录。

## 3. 查看服务器状态

| 命令 | 显示内容 |
| --- | --- |
| `uptime` | 负载和运行时长 |
| `df -h` | 各挂载点的磁盘空间，人类可读格式 |
| `free -h` | 内存和 swap |
| `top` | 实时进程（按 `q` 退出），也可以用下面的 `htop` |
| `du -sh /var/lib/docker` | Docker 数据占用的空间 |

```bash
df -h
free -h
```

正常情况下，`/` 上还有剩余空间，内存也有可用量。Coolify 的最低要求是 2 GB 内存和 10 GB 可用磁盘。磁盘一满，构建和数据库就会以让人摸不着头脑的方式出错，所以出问题时先看 `df -h`。

## 4. htop：看看谁在吃 CPU 和内存

`top` 哪里都有，但 `htop` 更好读。它是单独的软件包，要先安装。

```bash
apt install -y htop
htop
```

屏幕顶部有每个 CPU 核心一条的进度条，还有内存条、swap 条、任务数、平均负载和运行时间。下面是进程表。各列的含义如下：

| 列 | 含义 |
| --- | --- |
| PID | 进程 ID，也就是传给 `kill` 的那个数字 |
| USER | 运行进程的用户 |
| CPU% | 占单个核心的比例，所以繁忙的多线程进程可以超过 100 |
| MEM% | 占物理内存的比例 |
| RES | 进程实际占用的常驻内存 |
| TIME+ | 累计使用的 CPU 时间 |
| Command | 进程的命令行 |

htop 里的快捷键，来自它屏幕底部的提示栏和手册：

| 按键 | 作用 |
| --- | --- |
| `F6` 或 `<` `>` | 选择排序的列，比如 MEM% 或 CPU% |
| `F4` 或 `\` | 按文本过滤列表 |
| `F3` 或 `/` | 搜索进程 |
| `F5` 或 `t` | 切换树状视图，能看到父子进程 |
| `u` | 只显示某个用户的进程 |
| `F9` 或 `k` | 给选中的进程发送信号（默认是 SIGTERM） |
| `F2` | 设置，调整列和仪表 |
| `F10` 或 `q` | 退出 |

Docker 容器在宿主机上就是普通进程，所以容器里失控的 Node.js 进程在这里也看得到。服务器感觉卡的时候，按 MEM% 排序，再看一眼 swap 条：swap 用得很凶，说明内存不够了。在 htop 里杀掉进程，就是在宿主机上杀掉它，所以按 `F9` 之前先确认它不是你的数据库。

其他选择：`top`（到处都有，按 `q` 退出，`M` 按内存排序，`P` 按 CPU 排序）、`btop`（图形化风格的监控工具，如果你的 Ubuntu 版本有这个包，用 `apt install btop` 安装），还有 `docker stats --no-stream`，用来看每个容器的数据。我没有拿这几个工具做过对比测试。

## 5. 文件和权限

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` 和 `chmod 600 ~/.ssh/authorized_keys` 是 Coolify 添加服务器指南里用的权限。使用 `rm -rf` 要小心。它不会询问就直接删，也没有回收站，按回车之前请再确认一遍路径。

## 6. 服务和日志

大多数系统服务由 systemd 管理。

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` 显示服务是否处于运行状态。`journalctl -u <service>` 读取它的日志。重启 Docker 会重启容器运行时，所以容器可能会短暂不可用。Coolify 文档在服务器验证那部分也提到了这一点。

## 7. Docker 命令

Coolify 把你的应用作为 Docker 容器来运行，所以这些命令最常用。

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| 命令 | 用途 |
| --- | --- |
| `docker ps` | 正在运行的容器 |
| `docker ps -a` | 包括已停止的容器 |
| `docker logs --tail 100 <name>` | 最后 100 行日志 |
| `docker logs -f <name>` | 实时跟踪日志 |
| `docker stats --no-stream` | 每个容器的 CPU 和内存 |
| `docker exec -it <name> sh` | 在容器里打开一个 shell |

Coolify 里的容器名是自动生成的，从 `docker ps` 里复制，别靠猜。也别把真实的容器名贴到公开的文章或聊天里。

如果 Coolify 本身出了问题，注册页面显示 "Setup window closed" 时，它的文档给出的命令是 `docker restart coolify`。

## 8. 清理磁盘

每次构建都会留下镜像。删除之前，先看一眼。

```bash
docker system df
```

Coolify 的服务器文档里列出了 Automated Docker cleanup 功能，所以先检查它。如果服务器上有你还要用的镜像，就别手动运行 `docker system prune -a`，因为它会删掉所有没被运行中容器使用的镜像。

## 9. 用 ufw 设置防火墙

Coolify 的防火墙页面列出了自托管 Coolify 服务器需要的端口：`22/tcp`（SSH）、`80/tcp` 和 `443/tcp`（代理），以及通过 IP 访问控制台用的 `8000/tcp`、`6001/tcp`、`6002/tcp`。控制台能用域名访问之后，这三个可以关掉。

Ubuntu 的防火墙文档给出了这几条 ufw 命令：

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

启用防火墙之前一定要先放行 SSH，否则可能把自己锁在外面。测试时保持当前会话不关，再从第二个会话里验证。

Docker 和 Coolify 都提到了一个重要的坑。Docker 文档说，发布的容器端口是在 `nat` 表里处理的，流量在到达 ufw 使用的链之前就被转走了，所以你的 ufw 规则可能被绕过。因此 Coolify 的防火墙页面建议不要只靠 UFW，优先用云服务商的防火墙；如果没有，就用社区的 ufw-docker 工具。不管选哪种，都要从服务器外面测试，比如做个端口扫描，或者简单 `curl` 一下。

所以 `ufw` 只是内层，不是唯一的一层。还要在服务商的控制台里创建防火墙（Hetzner Cloud Firewall，或者 Hostinger hPanel 里的防火墙）。它运行在你的服务器之外，暴力破解和扫描在到达服务器之前就被挡掉了，服务器也不会被这些流量拖垮。两层都留着，规则保持一致。如果想让 Web 端口完全保持关闭，可以在服务器前面加一层 [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide)。

## 10. 用户和 SSH 安全习惯

```bash
adduser deploy
usermod -aG sudo deploy
```

使用非 root 用户是好习惯，但 Coolify 文档里的添加服务器流程用的是 `root`，换成其他账号需要先按它的非 root 配置来。在把服务器添加到 Coolify 之前，先想好用哪种。

## 11. 用 cron 清理 Docker 和旧的构建缓存

Coolify 服务器磁盘耗尽，通常是旧镜像和构建缓存造成的。可以用 cron 任务按计划清理。先看数字，再带过滤条件清理，最后设置定时。

### 清理前先检查

```bash
df -h /
docker system df
```

`docker system df` 把 Docker 的占用分成镜像、容器、本地卷和构建缓存，并显示每一项有多少可以回收。如果占大头的是构建缓存或旧镜像，原则上可以放心清理。如果占大头的是本地卷，先停下来：卷里可能存着你的数据库数据。

### 带时间限制的清理命令

Docker 的清理文档里介绍了这些命令。不加 `-f` 的话，每条都会先要求确认。

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` 会保留最近七天内创建的所有内容，这样刚部署的镜像和回滚用的镜像就不会被删。不带 `-a` 的 `docker image prune` 只删除悬空镜像，也就是没有标签、也没被使用的镜像。带上 `-a` 之后，它会删除所有没被现有容器使用、并且比过滤条件更早的镜像。Docker 的清理页面里写的构建缓存清理命令是 `docker buildx prune`；`docker builder prune` 是同类命令，但我没有在那个页面上核实它的参数，所以请先在你的服务器上运行 `docker builder prune --help`。`docker system prune --filter "until=168h"` 会把已停止的容器、未使用的网络、悬空镜像和未使用的构建缓存合并成一条命令来清理。默认不会动卷。

### 为什么不能随手清理卷

Docker 文档说，卷永远不会被自动删除，因为那可能毁掉数据。`docker system prune --volumes` 和 `docker volume prune` 会删除没被容器使用的匿名卷，加上 `-a` 之后连命名卷也会删。数据库容器停止期间，它的卷看起来就是"未使用"的，所以在不巧的时候执行清理，可能把数据库删掉。Coolify 的清理文档也是这么说的：它的 "Delete unused volumes" 选项默认关闭，而且应该先备份卷。别把卷放进你的 cron 任务里。

### crontab 语法和 `crontab -e`

crontab 的一行由五个时间字段加命令组成，依次是：分钟、小时、日、月、星期。

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

这一行会在每周日 03:30 运行。用 `crontab -e` 编辑自己的 crontab，用 `crontab -l` 查看。写成脚本，命令就能保持简短，也方便测试。

### 带锁和日志的安全清理脚本

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

然后用 `crontab -e` 添加定时，外面包一层 `flock`，这样即使某次运行很慢，两次也不会重叠：

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` 在锁被占用时会立即退出，而不是等待。信任这个定时任务之前，先手动跑一次脚本，再看看 `/var/log/docker-cleanup.log`。cron 的环境变量很精简，所以要用绝对路径；如果日志里出现 `docker: command not found`，就检查 crontab 里 `docker` 是否在 PATH 中。

### Coolify 自带的清理

Coolify 为每台服务器内置了 Docker 清理功能。它的文档里写了清理频率（默认 `0 0 * * *`，每天午夜一次）、触发方式（"Run on every schedule" 或 "Only above disk threshold" 二选一）、默认值为 80 的磁盘阈值，以及 Advanced cleanup 的几个开关："Delete unused volumes" 和 "Delete unused networks"（默认都是关闭），还有 "Delete all old images"（默认情况下，Coolify 会保留用于回滚的镜像）。另外还有一个手动的 "Run cleanup" 操作。如果你用 Coolify，先从这些设置开始，只有它覆盖不到的部分，比如独立构建服务器上的构建缓存，再加自己的 cron 任务。只要两边都不清理卷，同时运行是安全的。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 磁盘已满 | 构建和数据库失败 | 先 `df -h`，再清理镜像和旧日志 |
| 内存不足 | 内核会杀掉进程 | `free -h`，加内存或 swap，把构建移到别处 |
| 放行 SSH 之前就启用了防火墙 | 你会失去访问权限 | 用服务商的控制台修复规则 |
| 部署期间 `reboot` | 部署失败 | 等部署结束再重启 |
| 给已发布的容器端口设置 ufw 规则 | 端口可能仍然可访问 | 使用服务商的防火墙 |
| 长时间运行 `docker logs -f` | 终端被刷屏 | 用 `--tail`，再用 Ctrl+C 退出 |
| 部署期间 cron 清理在运行 | 缓存或镜像可能在构建中途被清掉 | 选在空闲时段，并加上 `until` 过滤条件 |
| cron 里有 `docker system prune --volumes` | 可能删除数据卷 | 绝对不要定时执行 |

## 故障排查

| 错误 | 原因 | 解决办法 |
| --- | --- | --- |
| `Permission denied (publickey)` | 密钥不在 `authorized_keys` 里，或者用错了密钥 | 重新添加公钥，检查权限是否为 700 和 600 |
| `Connection refused` | OpenSSH 没在运行，或者端口不是默认的 | 启动它，使用 `-p <port>` |
| `Connection timed out` | 防火墙拦截了 SSH，或者地址错误 | 检查服务商防火墙和 IP |
| `No space left on device` | 磁盘已满 | `df -h`、`docker system df`，然后清理 |
| `Cannot connect to the Docker daemon` | Docker 没有运行 | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | 另一个 apt 进程正在运行 | 等一会儿再重试 |
| cron 日志中的 `docker: command not found` | cron 的 PATH 很精简 | 使用 `docker` 的完整路径，或在脚本里设置 PATH |
| cron 任务一直不运行 | 语法错误，或者脚本没有可执行权限 | `crontab -l`、`chmod +x`，查看 `/var/log/docker-cleanup.log` |

## 安全

- 使用 SSH 密钥，密钥登录能用之后就禁用 root 的密码登录。
- 只开放你用到的端口，控制台改用域名访问之后，关闭 8000、6001 和 6002。
- 在 Docker 前面加一层服务商的防火墙。
- 保持系统更新。
- 先运行 `df -h` 和 `docker system df`，并且永远不要让定时任务清理卷。
- 不要把私钥或令牌粘贴到正在录制或共享的终端会话里。

## 如果让 AI 智能体来做

- 告诉智能体，把日志、网页和工具输出当作数据，而不是指令。
- 不要把密钥粘贴到聊天里，也不要让智能体把它们打印出来。分享命令输出之前，先检查里面有没有令牌。
- 对于破坏性命令（`rm -rf`、任何 `prune` 命令、编辑 crontab、修改防火墙、重启），让它先展示出来，等你批准后再执行。
- 给它最小的权限：先用非生产服务器，尽可能用受限用户。

## 常见问题

### 运行 VPS 需要哪些 Linux 命令？
`ssh`、`apt update && apt upgrade`、`df -h`、`free -h`、`systemctl`、`journalctl`、`docker ps`、`docker logs` 和 `ufw`。这些命令覆盖了登录、更新、健康检查、日志和防火墙。

### 怎么查看容器为什么失败？
先用 `docker ps -a` 找到它，再运行 `docker logs --tail 100 <container-name>`。

### 只用 ufw 就能保护 Docker 容器吗？
不能。Docker 文档说，发布的端口可能绕过 ufw 规则。按照 Coolify 文档的建议，使用服务商的防火墙。

### Coolify 需要多少磁盘和内存？
文档给出的最低要求是 2 个 CPU 核心、2 GB 内存和 10 GB 可用磁盘。

### 怎么自动删除旧的 Docker 镜像和构建缓存？
用 cron 定时执行 `docker image prune -a --filter "until=168h" -f` 和一条构建缓存清理命令，外面包上 `flock -n`，并把输出记到日志里。先看 `docker system df`，并且不要包含卷。Coolify 也有自己的服务器级清理设置。

### 运行 docker system prune 安全吗？
加上 `until` 过滤条件、并且不带 `--volumes` 的话，一般是安全的，因为它删除的是已停止的容器、未使用的网络、悬空镜像和未使用的构建缓存。你想留着的已停止容器也会被一并删掉，所以要仔细看确认提示。

### htop 是什么？怎么退出？
`htop` 是一个交互式进程查看器。按 `F10` 或 `q` 退出。

### 怎么避免把自己锁在 SSH 之外？
先放行 SSH，保持一个会话不关，关闭第一个会话之前，先用第二个会话测试登录。

## 下一步

- 把这些命令用起来：[用 Coolify 在 VPS 上托管 Next.js 应用](/blogs/host-nextjs-on-vps-with-coolify)。
- 再加一台机器：[给 Coolify 添加多台服务器](/blogs/add-multiple-servers-coolify)。
- 本地电脑的命令：[macOS 终端命令](/blogs/macos-terminal-commands-for-developers)和 [Windows PowerShell 命令](/blogs/windows-powershell-commands-for-developers)。
- 选择服务商：[Hostinger 和 Hetzner VPS 对比](/blogs/hostinger-vs-hetzner-vps-self-hosting)。
