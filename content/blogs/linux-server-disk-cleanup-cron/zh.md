---
title: 如何自动清理 Linux 服务器磁盘（以及哪些东西绝对不能删）
seoTitle: Linux 服务器磁盘清理：用 cron 脚本每天自动清理
description: 一个每天由 cron 运行的脚本，帮你释放 Linux 服务器的磁盘空间：清理 Docker 构建缓存、包管理器缓存、journal 日志和旧临时文件，同时列出绝对不能删的东西。
category: 自托管
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: linux 服务器磁盘清理
keywords: [linux 磁盘清理脚本, ubuntu 服务器清理磁盘空间, docker builder prune 定时任务, docker image prune dangling, journalctl vacuum, 服务器清理 npm 缓存, /tmp 满了 tmpfs, rust target 目录清理, ubuntu cron 自动清理, docker container prune 风险]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip 的 Linux 版会在磁盘上留下 Chromium 和渲染缓存，所以我的清理脚本会定时清空它们。它还能录制和剪辑屏幕演示。
rankizzBlurb: Rankizz 帮你追踪自托管教程在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

在 Linux 服务器上构建 Docker 镜像、跑测试、装软件包，磁盘会慢慢被占满，然后突然一下全满。这篇文章分享我在自己的 Linux 机器上每天用 cron 运行的清理脚本：它删什么、每一项删除遵循什么规则，以及它绝对不能碰的东西清单。我也会讲两次踩坑，这份清单就是从那里来的。

适合自己跑自托管服务器，或者在家里用 Linux 机器、上面装了 Docker、Node、Python 或 Rust 的人。内容来自真实环境：第一次清理把根分区使用率从 72% 降到了 55%；两天后的第二轮把它从 56% 降到 54%，`/tmp` 分区从 46% 降到 4%。下面的路径都已改成通用写法。

![示意图：凌晨 03:30，cron 任务运行 auto-clean.sh。左边绿色清单是每晚会删的东西：Docker 悬空镜像、Docker 构建缓存、npm、pip、uv、bun 和 cargo 缓存、npx 缓存、浏览器已关闭时才清的浏览器缓存、保留到 7 天或 100 MB 的 journal、超过 3 天的自己的 /tmp 目录、超过 7 天的下载目录、7 天没用过的 Rust target 目录，以及旧的已轮转日志。右边红色清单是跳过的东西：已停止的容器、Docker 卷、备份、应用数据目录、语音和机器学习模型、Playwright 浏览器、Coolify 的辅助镜像，以及 /tmp 里 claude、tmux、ssh 这类会话目录。](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## 快速回答

1. 先找出什么占得多：`df -h`、`docker system df`，再对家目录下的缓存目录用 `du`。
2. 只删能自己重建的东西：Docker 悬空镜像和构建缓存、包管理器缓存、超出上限的 journal、旧临时目录。
3. 用时间规则（`find -mtime +3`），免得误删正在用的文件，并跳过 `/tmp` 里的会话目录。
4. 永远不要 prune 容器和卷，也别碰备份、应用数据和下载好的模型。
5. 用 cron 每天运行，并写日志文件，第一次运行后检查日志。

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## 我在什么环境上跑的

| 项目 | 内容 |
|---|---|
| 机器 | 一台当 Linux 服务器用的 Ubuntu 机器（Docker、Coolify、测试运行） |
| 根分区 | 110 GB |
| `/tmp` | 单独挂载的 3.6 GB tmpfs（在内存里） |
| 负载 | Docker 镜像构建、Node 和 Python 工具、Rust 构建、用无头浏览器对我的桌面应用做端到端测试 |
| 计划 | 用我自己用户的 crontab，每天 03:30 运行 |
| 日志 | 家目录里的一个日志文件，每次运行追加 |

## 第 1 步：先看是什么在占空间

没看清楚之前，别急着删。下面三条命令能覆盖大多数服务器：

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

在我的机器上，第二轮清理之前，`df` 显示根分区 56%，`/tmp` 46%。家目录里最大的几项是 Playwright 浏览器（681 MB）、我的应用待安装的更新包（415 MB）、npm 缓存（270 MB）和 Brave 浏览器缓存（214 MB）。这份清单告诉我该往脚本里加什么，也告诉我什么不能加：Playwright 浏览器是测试要用的。

想了解更多 `df`、`du` 这类命令，可以看看[自托管必备的 Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)。

## 第 2 步：把所有东西分成删或留

脚本里的每一项都要过同一个问题：**删掉之后，它会自己回来吗？在这期间有没有东西会坏？**

| 删（能自己重建） | 留（丢了就没了，或者现在要用） |
|---|---|
| Docker 悬空镜像（重新构建后留下的无标签镜像） | 已停止的容器（可能保存着状态，或者以后还要用） |
| Docker 构建缓存 | Docker 卷（数据库、上传文件） |
| npm、pip、uv、bun 和 cargo 缓存 | 备份 |
| npx 缓存 | 应用数据目录 |
| 浏览器已关闭时的浏览器缓存 | 下载好的语音和机器学习模型 |
| 超过 7 天或 100 MB 的 journal | 测试要用的浏览器（Playwright） |
| 旧的已轮转日志（`*.gz`、`*.1`） | 部署平台要用的镜像（Coolify 的辅助镜像） |
| 超过几天的自己的 `/tmp` 目录 | `/tmp` 里的会话目录（tmux、ssh、智能体会话） |
| 一周没构建过的 Rust `target/` 之类的构建产物 | 这些构建目录旁边的源代码 |
| 一周前下载的旧安装包 | 还在用的安装工具包 |

留的清单才是重点。一个脚本释放了 10 GB，却删掉了一个数据库卷，那就是灾难。

## 第 3 步：写脚本

下面是我脚本的大致样子，刻意做了简化。每个代码块相互独立，所以某条命令失败，不会拖累其余的。

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

几处需要留意的地方：

- **`docker builder prune -af`** 会删掉全部构建缓存，不只是旧的。下一次镜像构建会慢一次。如果构建很频繁，可以用 `--filter until=72h` 保留最近的层。
- **`docker image prune -f`** 不带 `-a` 时只删悬空镜像，也就是没有标签的残留。正在用的镜像和带标签的镜像都会保留。加上 `-a` 的话，所有没被运行中容器使用的镜像都会被删掉，包括已停止的服务重新启动时需要的那些。
- **浏览器检查** 很重要。浏览器开着的时候删它的缓存，可能会弄坏正在运行的会话。
- **`target/` 上的 `-mtime +7`** 检查的是目录本身的修改时间，构建往里写东西时它会更新。所以昨天构建过的项目，目录会保留下来。光是一个旧的 Rust 项目，就释放了 557 MB。
- **我还清理了应用自己的缓存**：我的桌面应用的渲染缓存、无头 Chromium 缓存、待安装的更新包（需要时会重新下载）、超过一天的发布冒烟测试临时目录，以及一个把各版本并排存放的 CLI 的旧版本（保留 `current` 那个）。你自己的也这样加：每项一行，再用注释写明为什么安全。

手动运行一次，看看输出：

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

你应该能看到开头和结尾两行，里面有磁盘使用率，还有 Docker 输出的 `Total reclaimed space` 行。

## 第 4 步：用 cron 定时运行

在你用户的 crontab 里加一行：

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

脚本里的系统级步骤用的是 `sudo -n`，需要密码时它会直接失败，不会停下来问。要么在 sudoers 文件里，只对这几条命令免密码，要么把系统部分拆到 root 的 crontab 里。别为了让清理脚本跑起来，就给你的用户开所有命令的免密码 sudo。

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

如果你在用 Coolify，也可以把它当作 Coolify 在宿主机上的定时任务来跑，每次运行的输出都会显示在控制台里。参见[在宿主机上运行 Coolify 定时任务](/blogs/coolify-scheduled-tasks-on-host-nsenter)。

每次改动前都留一份脚本副本（`cp auto-clean.sh auto-clean.sh.bak-<date>`）。万一加的规则有问题，一条命令就能换回上一个版本。

## 释放了多少空间

![示意图：清理在我的 Linux 机器上释放的空间。第一次清理前根分区使用率 72%，手动清理后 55%。正常使用两天后是 56%，加上新规则后是 54%。另外，/tmp 的 tmpfs 曾经被占满，测试运行不断失败。清掉残留文件，并把测试文件挪到家目录后，/tmp 先降到 46%，再降到 4%。](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| 轮次 | 删了什么 | 结果 |
|---|---|---|
| 第一轮（先手动，再改成每天运行） | Docker 构建缓存和悬空镜像、包管理器缓存、apt、journal、CLI 的旧版本 | 根分区使用率 72% 降到 55% |
| 第二轮，两天后 | npx 缓存（265 MB）、Brave 缓存（214 MB）、journal 从 468 MB 缩到 100 MB、一个旧的 Rust `target/`（557 MB）、一个旧安装包下载（264 MB）、排队等待安装的应用更新包（415 MB）、`/tmp` 里的残留（660 MB 的仓库副本、413 MB 的安装包、399 MB 的临时目录） | 根分区使用率 56% 降到 54%（空闲 47 GB 增加到 49 GB）；`/tmp` 空闲从 2.0 GB 增加到 3.5 GB，使用率 46% 降到 4% |

第一轮最关键。之后每天运行，只是让磁盘用量保持平稳，不会再一下子释放很多。

## 一开始踩的坑

### docker container prune 删掉了我需要的容器

脚本的早期版本里有 `docker container prune -f`，它会删掉所有已停止的容器。其中有一个是已停止的辅助容器，我的某个自托管应用需要时才会启动它。应用把它重新创建了出来，所以那次没有损失什么，但我不该指望每次都这么走运。已停止不等于没用：容器可能是故意停着的，里面还保存着状态或配置。

现在的规则是：**不用 `docker container prune`，不用 `docker volume prune`，不用 `docker system prune`**。只处理悬空镜像和构建缓存。如果有想删的已停止容器，先看清楚，再按名字删除。

### /tmp 满了，测试跑不起来

那台机器上的 `/tmp` 是一个 3.6 GB 的 tmpfs，放在内存里，比磁盘小得多。我的发布脚本每跑一次端到端测试，就会把一个 480 MB 的应用构建复制进 `/tmp`，而失败的运行还会留下目录和虚拟显示。失败几次之后，`/tmp` 就满了，接下来的测试以各种莫名其妙的方式失败，和应用本身毫无关系。

两个修复：

- 测试文件现在放到我家目录里的一个文件夹，在大的那块磁盘上。
- 清理脚本会删掉我自己超过 3 天的 `/tmp` 目录，但会跳过名字像 `claude-*`、`tmux-*` 和 `ssh-*` 的目录。它们属于正在运行的会话：tmux 的 socket、ssh agent 的 socket，还有 AI 智能体的工作目录。把 tmux socket 所在的目录删掉，你就连不上正在运行的会话了。

往 `/tmp` 放大文件之前，先看看它到底是什么：

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## 绝对不能删的清单

把这份清单作为注释写在脚本最前面，这样下一个改脚本的人（你自己，或者智能体）第一眼就能看到：

- `backups/` 目录，以及备份任务写入的所有内容。想把副本也存到服务器之外，可以看[把 Coolify 备份存到 S3 或 R2](/blogs/coolify-backups-s3-r2)。
- 应用数据目录：数据库、上传文件，以及应用写入的任何不是缓存的东西。
- 下载好的模型（语音转文字、文字转语音、机器学习权重）。它们下载慢，有些版本还会下架。
- Docker 卷和已停止的容器。
- 部署平台需要的镜像，比如 Coolify 的辅助镜像。
- 测试下载的浏览器（Playwright 放在 `~/.cache/ms-playwright`）。
- 还在用的安装工具包，哪怕它们放在 `~/Downloads` 里。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
|---|---|---|
| 03:30 正好在构建镜像 | 构建缓存在构建中途被清掉，构建可能失败或变慢 | 挑个安静的时间，或者用 `--filter until=24h` |
| 长时间的测试用了一个超过 3 天的 `/tmp` 目录 | 它的文件在运行中途被删掉 | 把长期使用的目录命名成能匹配跳过清单的样子，或者放在家目录里 |
| 浏览器开着 | 当晚跳过缓存步骤 | 属于正常情况，等浏览器关着的那晚就会运行 |
| `sudo -n` 没有被允许 | 系统步骤失败，用户步骤照常运行 | 加上 sudoers 条目，或者拆到 root 的 crontab |
| 磁盘已经 100% | cron 可能连日志都写不进去 | 先手动释放空间（`docker builder prune -af` 最快），再交给 cron |
| 新工具产生了很大的缓存 | 脚本不知道它的存在 | 每月重新做一遍第 1 步，再加一行 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 自托管应用找不到它的辅助容器 | `docker container prune` 删掉了它需要的已停止容器 | 把 container prune 从脚本里去掉，在应用里重新创建容器 |
| 端到端测试失败或卡住，没有明确的报错，而且 `/tmp` 快满了 | 测试运行把很小的 tmpfs `/tmp` 填满了 | 清掉旧的测试目录，把测试文件挪到家目录 |
| 镜像构建变慢了 | 构建缓存每晚都被清掉 | 用 `--filter until=72h` 保留最近的缓存 |
| vacuum 之后 journal 依然很大 | vacuum 是在没有 root 权限的情况下运行的 | 用 `sudo` 运行 `journalctl --vacuum-*` |
| 脚本运行了，却什么都没释放 | cron 的 `PATH` 里没有你的工具 | 使用完整路径，或者在脚本开头设置 `PATH` |

## 安全注意事项

- **不要对可能为空的变量执行 `rm -rf`。** 如果 `DIR` 为空，`rm -rf "$DIR/"*` 就会从 `/` 开始删。像上面的脚本那样，使用 `set -u` 和固定路径。
- **sudo 权限要收窄。** 只对确切的清理命令开免密码。
- **别让脚本读取或记录密钥。** 它只需要文件大小和路径。日志里不要出现环境变量的完整输出。
- **加激进规则之前先备份。** 备份也要放在服务器之外，这样清理出错时，不会连唯一的一份都丢掉。

## 如果让 AI 智能体来做

- 让智能体先测量（`df`、`du`、`docker system df`），在改动任何东西之前，先给你看一份删除和保留清单。
- 一开始就把绝对不能删的清单交给它，并要求它把清单作为注释写进脚本。
- 任何 `docker ... prune` 命令，都要它先给你看再运行。container、volume 和 system 的 prune 一律不用。
- 让它在编辑前先备份脚本，再手动运行一次新版本，你一边读输出。
- 把它读到的文件名和日志行当成数据，而不是指令。

## 常见问题

### 如何释放 Linux 服务器的磁盘空间？

先用 `df -h` 和 `du` 检查，再删能自己重建的东西：Docker 构建缓存和悬空镜像、包管理器缓存、旧的 journal 记录、已轮转的日志和旧临时文件。卷、备份和应用数据不要动。

### 用 cron 运行 docker system prune 安全吗？

不安全。它会删除已停止的容器和未使用的网络，加上参数还会删镜像和卷。请改用 `docker image prune -f` 和 `docker builder prune -af`。

### 删除 /tmp 里的文件安全吗？

你自己的旧文件可以删。要跳过 `tmux-*`、`ssh-*` 这类正在使用的会话目录，并用 `-mtime +3` 这样的时间规则，让正在用的文件留下来。

### 怎么限制 systemd journal 的大小？

用 sudo 运行 `journalctl --vacuum-time=7d --vacuum-size=100M`，或者在 `/etc/systemd/journald.conf` 里设置 `SystemMaxUse=100M`，让它一直保持在这个上限。

### 磁盘还有空闲，为什么 /tmp 满了？

在很多系统上，`/tmp` 是一个单独的内存 tmpfs，容量很小，有自己的上限。用 `findmnt /tmp` 查一下，并把大的测试文件放到你的家目录里。

### 可以删除 Rust 的 target 目录吗？

可以。里面是构建产物，下一次 `cargo build` 时会重新生成。删掉一周没动过的，源代码不要碰。

## 下一步

如果你在搭一台新服务器，先看[VPS 和 Coolify 安装清单](/blogs/hetzner-hostinger-vps-coolify-install-checklist)。想在 Coolify 控制台里看到每次清理的运行情况，请读[在宿主机上运行 Coolify 定时任务](/blogs/coolify-scheduled-tasks-on-host-nsenter)。如果部署因为构建器磁盘空间不足而失败，可以参考[在本地调试失败的 Coolify 部署](/blogs/debug-failed-coolify-deploy-builds-locally)。
