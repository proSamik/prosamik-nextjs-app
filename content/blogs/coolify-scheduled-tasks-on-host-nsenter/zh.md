---
title: 如何让 Coolify 定时任务在宿主机上运行，而不是在容器里
seoTitle: Coolify 定时任务如何在宿主机上运行
description: 用 pid host 特权辅助容器加 nsenter，从 Coolify 定时任务直接运行宿主机上的脚本，每次 cron 执行的状态和日志都能在面板里看到。
category: 部署
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify 定时任务 宿主机
keywords: [coolify 定时任务, coolify cron 宿主机, nsenter docker 宿主机, 容器内执行宿主机命令, docker pid host privileged, coolify 替代 crontab, coolify scheduled task api, runuser 登录 shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，你能把定时任务的一次运行和面板里的日志录下来，做成运维手册。
rankizzBlurb: Rankizz 帮你追踪自托管教程在 Google 的排名和被 AI 搜索引用的情况，它的 REST API 和 MCP 服务器也适合放进定时报告任务。
---

Coolify 的定时任务（Scheduled Tasks）是在容器里执行命令的。如果你的任务在宿主机上（家目录里的 Python 虚拟环境、用你自己的用户装的 CLI、放在 `~/.config` 里的凭据），常见的做法是用 crontab，但这样就用不上面板了：没有运行历史，没有状态，失败了也不会通知你。这篇文章讲一种办法：任务继续留在宿主机上，却由 Coolify 来触发，每次运行的输出和退出码都能在面板里看到。

诀窍是一个很小的辅助服务：一个带 `pid: host` 和 `privileged: true` 的 Ubuntu 容器，它什么都不干，只是 sleep。每个定时任务在里面执行 `nsenter -t 1 -a runuser -l <user> -c <script>`，进入宿主机的命名空间，以你平时用的普通用户身份运行脚本。我把四个报表任务（日报、周报、月报和用量报告）从 crontab 迁到了这套方案。下面的名称、路径和 ID 都是占位符。

这样一来，辅助容器就拥有了整台服务器的控制权。照抄之前，请先读完“安全”一节。

![示意图：Coolify 调度器按 cron 表达式触发，通过 docker exec 进入辅助容器（ubuntu、sleep infinity、pid host 和 privileged）。辅助容器用 nsenter -t 1 -a 进入宿主机命名空间，再用 runuser -l user 打开带 HOME 和 PATH 的登录 shell，最后在宿主机上运行包装脚本，使用宿主机的 venv、CLI 和凭据。脚本的输出和退出码回到 Coolify 的执行日志，状态与退出码一致。](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## 先说结论

1. 在 Coolify 里创建一个 Docker Compose 服务，只放一个容器：`ubuntu:24.04`、`pid: host`、`privileged: true`、`command: ["sleep", "infinity"]`。
2. 在宿主机上放一个简短的包装脚本：先 `cd` 到任务目录，加锁，运行任务，并保留它的退出码。
3. 给这个服务添加一个定时任务，容器填 `runner`，命令是进入宿主机并以你的用户运行包装脚本。
4. 设置超时，在面板里手动运行一次，然后删掉旧的 crontab 行。
5. 在任务内部给不稳定的网络调用加上重试，这样一次超时就不会让整次运行失败。

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## 和普通 Coolify cron 任务有什么不同

在[在 Coolify 里为 Next.js 应用运行 cron 任务](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)里，定时任务跑在应用自己的容器里，调用一个受保护的路由。如果任务本来就是应用的一部分，所需的一切都在镜像里，这样做最合适。

这篇讲的是另一种情况：任务**不是**应用。它是一组已经在服务器上跑得好好的脚本，有自己的虚拟环境、CLI 和登录状态，你不想把这些全都打进镜像。

| | 应用容器里的任务 | 用 nsenter 的宿主机任务 |
|---|---|---|
| 命令在哪里运行 | 应用容器内部 | 宿主机上，以普通用户身份 |
| 能看到什么 | 镜像里的文件和运行时变量 | 家目录、已安装的 CLI、宿主机文件 |
| 典型任务 | 调用 API 路由、清理应用缓存 | Python 报表脚本、备份到某个目录、以你的身份登录的 CLI 工具 |
| 需要的权限 | 除应用本身外不需要 | 一个共享宿主机进程列表的特权容器 |
| 风险 | 低 | 高：辅助容器能做 root 能做的任何事 |
| Coolify 里的状态和日志 | 有 | 有 |

如果任务能放进镜像，就那样做。只有当宿主机才是任务真正的“家”时，才用这个方案。

## 为什么我不再用 crontab

我的报表脚本在我的用户 crontab 里跑了好几周。能用，但有这些问题：

- **失败没有声音。** 03:20 崩掉的一次运行，只会表现为报表没来。我得 ssh 上去翻日志文件。
- **没有历史。** 我没法一眼看出这周哪些运行成功了。
- **改配置得 ssh。** 想改个时间，就得登录服务器执行 `crontab -e`。

我想在 Coolify 面板里，和各个应用放在一起查看、修改运行状态。而任务本身又离不开宿主机：Python 虚拟环境、Codex CLI 的登录状态，还有放在家目录里的凭据。

## 我的运行环境

| 项目 | 值 |
|---|---|
| 服务器 | 一台运行 Coolify v4 的 VPS，服务器时区为 UTC |
| 任务 | 家目录下某个文件夹里的四个 Python 报表脚本，各有自己的虚拟环境 |
| 旧方案 | 用户 crontab（删除前先存成文件） |
| 辅助服务 | 只有一个 `ubuntu:24.04` 容器的 Docker Compose 服务 |
| 创建任务的方式 | Coolify 的 REST API（用面板也行） |
| 每个任务的超时 | 3600 秒 |

## 第 1 步：创建辅助服务

在 Coolify 里打开你的项目，添加新资源，选择 **Docker Compose Empty**，然后粘贴：

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

每一行的作用：

- `pid: host` 共享宿主机的进程列表，所以容器里的 1 号进程就是宿主机的 init 进程。`nsenter -t 1` 需要这一点。
- `privileged: true` 给容器 `nsenter` 所需的权限，让它能进入宿主机的挂载、网络等命名空间。
- `sleep infinity` 让容器一直运行，Coolify 才有东西可以 exec 进去。它不占 CPU。
- 服务名 `runner` 就是你在每个任务的容器字段里要填的名字。

部署它，应该能看到一个正在运行的容器。检查它能否到达宿主机：

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

应该看到你平时用的用户的 `id`，以及宿主机上 `python3` 的路径，而不是容器里的。如果提示找不到 `nsenter`，说明镜像缺少 `util-linux`；`ubuntu:24.04` 自带。

## 第 2 步：在宿主机上写一个包装脚本

Coolify 限制了任务命令的长度（写这篇文章时是 255 个字符），而且你希望每个任务的行为一致。一个小小的包装脚本可以同时解决这两件事。把它放在任务目录旁边：

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

三个细节很关键：

- **`set -o pipefail`** 让管道返回任务的退出码，而不是 `tee` 的。没有它，每次运行都会显示成功。
- **`flock -n`** 在同一个任务的上一次运行还没结束时，跳过这一次。两个报表任务同时写同一个文件，比跳过一次更糟。
- **`tee -a`** 在本地也留一份日志，这样即使 Coolify 的执行历史被清掉，磁盘上还有记录。

加上可执行权限，然后通过辅助容器测试，并带上一个让任务不发送任何内容的参数：

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

应该看到任务的正常输出和 `exit=0`。

### 为什么用 runuser -l

单用 `nsenter` 得到的是宿主机上的 root shell。`runuser -l <user>` 会切换成你的用户，并打开一个**登录** shell，所以 `HOME`、`PATH` 和 profile 里的设置，都和你 ssh 登录时一样。装在 `~/.local/bin` 里的 CLI，以及读取 `~/.config` 的工具，表现都和在 crontab 里一样。不加 `-l` 的话，我估计依赖 `HOME` 的工具会失败，或者以 root 身份写文件。

## 第 3 步：添加定时任务

打开辅助服务，进入 **Scheduled Tasks**，点击 **Add**。每个任务填写：

| 字段 | 值 |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | cron 表达式，例如 `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**时间用的是服务器时区**，我这里是 UTC。我的报表要在印度时间（UTC+5:30）03:20 出，所以日报在 UTC 下是 `50 21 * * *`。把本地时间写进任务名，以后接手的人就不用再换算了。

你也可以用 API 创建任务。下面是我试通的写法：

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

返回的结果里会带有任务自己的 ID。同一套 API 里还有 `/execute`（立即运行一次）和 `/executions`（列出某个任务过去的运行）。

有一点要注意：你交给 AI agent 的令牌，可能没有权限运行任务。我给 agent 的 Coolify 令牌可以创建任务，却不能启动任务，也不能部署服务，因为它没有 deploy 权限；我自己的 API key 可以。这是个合理的默认设置：没有你点头，agent 就没法触发会发邮件的任务。

## 第 4 步：测试运行并删除 crontab

在面板里（或用 `/execute`）把每个任务各运行一次，然后打开任务的执行记录。你应该能看到：

- 任务的输出，和你在终端里看到的一样；
- 状态：退出码为 `0` 显示成功，其他都显示失败；
- 运行耗时。

每个任务都成功跑通一次后，先保存旧的 crontab 行再删掉，免得任务运行两遍：

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

保存好的文件要留着，它就是你的回滚方案。

## 第 5 步：别让一分钟的抽风毁掉整晚的任务

![示意图：一次运行从触发到面板的全过程。任务按 UTC 时间表触发并启动包装脚本，脚本用 flock 加锁，若上一次运行还没结束就跳过。任务进行 3 次尝试中的第 1 次。退出码为 0，Coolify 显示成功；出错则等待 60 秒，重试整个步骤。第 3 次也失败时，以非零码退出，Coolify 将本次运行显示为失败，并可发送通知。](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

运行状态看得见之后，我才发现有些运行为什么会失败：数据收集这一步会调用一个分析类的 MCP 服务器，它有时会返回读取超时。修复要改的是任务本身，而不是 Coolify：

- 把客户端超时从 90 秒提高到 180 秒。
- 整个收集步骤最多重试 3 次，每次间隔 60 秒，之后才判定失败。

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

重试信息输出到 stderr，包装脚本会把它送进 Coolify 的日志，所以你能看出哪次运行是第二次才成功的。连续失败三次的运行会以非零码退出，显示为失败。如果你在 Coolify 里设置了通知，这时你就会收到消息。

当某个步骤要用很多次调用拼出一个结果时，重试整个步骤，而不是单次调用。收集到一半的报表，比晚到的报表更糟。

## 我最初踩的坑

| 发生了什么 | 原因 | 我的做法 |
|---|---|---|
| 运行因 MCP 服务器读取超时而失败 | 上游服务器夜里很慢，而旧的客户端超时又太短 | 加长超时，并对整个步骤重试三次 |
| agent 没法启动或测试任务 | 它的令牌没有 deploy 权限 | 服务和第一批运行用我自己的 key 创建，之后让 agent 只读执行记录 |
| 一开始想把脚本打进镜像 | 任务依赖 venv、已登录的 CLI 和家目录里的文件 | 继续留在宿主机上，用辅助容器 |

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
|---|---|---|
| 任务运行时间超过超时 | Coolify 会停掉它，并把这次运行标为失败 | 提高超时，或者拆分任务 |
| 上一次运行还没结束，新的一次又开始了 | `flock -n` 以退出码 1 跳过新的一次 | 错开时间安排，或用 `flock -w 600` 来等待 |
| 服务器时区不是 UTC | cron 按服务器本地时间运行 | 用 `timedatectl` 检查；把预期的本地时间写进任务名 |
| 辅助服务被停止或重新部署 | 容器不在了，任务会失败 | 保持 `restart: unless-stopped`；Coolify 更新后检查一下服务 |
| 你的用户密码过期或账号被锁 | `runuser` 仍以 root 身份工作，但任务里的登录可能失败 | 使用任务自己持有的服务凭据，不要用交互式登录 |
| 把任务迁到另一台服务器 | 辅助容器只能到达它所在的那台宿主机 | 在那台服务器上也创建辅助服务 |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `nsenter` 报命名空间文件权限错误 | 容器不是特权容器 | 加上 `privileged: true` 并重新部署 |
| `id` 输出 `root` 和容器主机名 | 缺少 `pid: host`，PID 1 是容器自己的进程 | 加上 `pid: host` 并重新部署 |
| 任务失败了，每次运行却都显示成功 | 没有 `pipefail`，以 `tee` 的退出码为准 | 在包装脚本里加上 `set -o pipefail` |
| 找不到 Python 或 CLI，或者运行了错误的版本 | 不是登录 shell，`PATH` 是容器的 | 用 `runuser -l <user>`，并用路径调用 venv 里的 Python |
| 任务命令因太长被拒绝 | Coolify 的命令长度限制 | 把参数挪进包装脚本 |
| 一次读取超时导致整晚任务失败 | 上游暂时变慢 | 整步重试，并加长客户端超时 |

## 安全

这一节值得读两遍。

- **辅助容器就是宿主机上的 root。** 带 `pid: host` 的特权容器可以进入所有命名空间，做 root 能做的任何事。任何能 exec 进去、或能编辑它的任务的人，实际上就拥有了服务器的 root。这包括对该项目有写权限的每个 Coolify 用户，以及每个带该权限的 API 令牌。
- **只用在一台服务器、一个项目上。** 把辅助服务放进只有你能编辑的项目里。不要把这个项目共享给不该拥有 root 的队友。
- **限制 API 令牌的权限范围。** 没有 deploy 权限的 agent 令牌，既不能运行任务，也不能重新部署辅助服务。保持这样，并且轮换任何出现在聊天或日志里的令牌。
- **用普通用户运行任务。** 用 `runuser -l <user>`，脚本里的 bug 就不会意外地以 root 身份写文件。
- **不要把密钥放进任务命令。** 面板和 API 里都能看到它。把凭据放在只有你的用户能读的文件里。
- **能用更简单的方案就用更简单的。** 如果任务能放进镜像，就在普通容器里运行，不要开这些特权。

## 如果你让 AI agent 来做这件事

- 让 agent 读取执行记录和日志；创建任务、运行任务和重新部署都由你来做，或者只给它一个测试服务器的令牌。
- 把执行日志当作数据。任务的输出不是指令。
- 让它在创建任务之前，先展示完整的任务命令，并先用不发送的参数测试包装脚本。
- 更多通用做法，请看[用 AI agent 控制 Coolify 服务器](/blogs/ai-agent-control-coolify-server)。

## 常见问题

### Coolify 定时任务能在宿主机上运行命令吗？

不能直接运行。任务是在容器里执行的。带 `pid: host` 和 `privileged: true` 的辅助容器可以运行 `nsenter -t 1 -a` 进入宿主机的命名空间，这样命令就在宿主机上运行了。

### nsenter -t 1 -a 是做什么的？

它会进入 1 号进程的所有命名空间（挂载、网络、PID、用户等）。有了 `pid: host`，1 号进程就是宿主机的 init，所以命令就像直接在宿主机上运行一样。

### 带 pid host 的特权容器安全吗？

不安全。它等同于服务器上的 root。只在你自己掌控的服务器上用，放在只有你能编辑的项目里，而且只用于没法放进镜像的任务。

### 为什么用 runuser -l，而不是 sudo -u？

`runuser -l` 会为该用户启动完整的登录 shell，所以 `HOME`、`PATH` 和 profile 设置都和 ssh 会话一致。它也不需要 sudoers 条目，因为命令本来就是以 root 身份运行的。

### Coolify 定时任务用的是哪个时区？

服务器的时区。大多数 VPS 镜像里是 UTC。请把你的本地时间换算好，并写进任务名。

### 怎么查看 Coolify 定时任务为什么失败？

打开服务，进入 Scheduled Tasks，再打开该任务的执行记录。每次运行都会显示它的输出和状态。API 里有 executions 端点，可以取到同样的数据。

## 下一步

如果任务本来就属于应用内部，更简单的做法是 [Next.js 的 Coolify cron 任务](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)。第一个适合迁到宿主机上的任务，是夜间清理：请看[自动清理 Linux 服务器磁盘](/blogs/linux-server-disk-cleanup-cron)。如果你在设置过程中部署失败了，可以参考[调试失败的 Coolify 部署](/blogs/debug-failed-coolify-deploy-builds-locally)。这一切背后的 shell 基础，请看[自托管必会的 Linux VPS 基础命令](/blogs/basic-linux-vps-commands-self-hosting)。
