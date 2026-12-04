---
title: "如何解决 Next.js 在 Coolify 上的 JavaScript heap out of memory（并让网站保持在线）"
seoTitle: 如何解决 Next.js 在 Coolify 上的 heap out of memory
description: 内存泄漏让 Coolify 上的 Next.js 应用一直返回 503，还不会自动重启。这篇讲我怎么读崩溃日志、Docker 为什么没重启容器，以及我加的看门狗 cron。
category: 部署
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node 内存泄漏 docker, coolify 容器 unhealthy 重启, docker 重启 unhealthy 容器, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip 是一款桌面视频编辑器，官网跑在 Next.js 和 Coolify 上，这次的内存泄漏就出在它的网页应用里。
rankizzBlurb: Rankizz 会追踪你的页面在 Google 上的排名，以及有没有被 AI 搜索引用，所以哪怕只有几分钟的 503，你也能从流量变化里发现。
---

我在 Coolify 上的 Next.js 应用在 UTC 凌晨 2 点挂了，打开就是 Traefik 的 “Site not available” 503 页面。前一天症状一模一样，原因却不同：有爬虫在狂刷没有缓存的页面（[那件事在这里](/blogs/nextjs-dynamic-routes-503-scraper-coolify)）。这次流量完全正常，问题出在 Node 进程本身的内存泄漏。堆内存快到上限后，垃圾回收一直在跑，每个请求要 10 到 30 秒，健康检查也超时了。

最糟的是：没有任何东西来重启它。Docker 只会在进程退出时重启容器，而卡在垃圾回收里的进程并没有退出，它只是没法响应。

这篇文章讲我怎么从日志里读出崩溃原因、容器为什么一直坏着、现在让网站保持在线的看门狗 cron，以及我怎么去找泄漏本身。

![示意图：容器启动时约 950 MB，内存每小时增长约 2 GB，V8 堆接近 2.2 GB 的上限，垃圾回收以 155% 的 CPU 持续运行，请求要 10 到 30 秒。如果内存刚好停在上限以下，/api/health 连续 3 次超时，Coolify 把容器标为 unhealthy，Traefik 返回 503 页面，而进程还活着，所以没人重启它。如果越过上限，V8 会以 “JavaScript heap out of memory” 退出，Docker 随后重启它。解决办法：每 5 分钟运行一次看门狗 cron，在容器 unhealthy 或内存超过 3 GB 时重启容器。](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## 快速答案

1. 在容器日志里搜索 `heap out of memory`。搜到了，说明是 Node 进程的堆内存用完了，不是服务器出了问题。
2. 在代理的访问日志里看流量。每分钟请求数正常的话，是泄漏，不是流量暴增。
3. Docker 不会因为容器 `unhealthy` 就重启它。在宿主机上加一个 cron 任务，在容器 unhealthy 或内存超限时重启它。
4. 让 cron 任务足够安全：部署期间、滚动部署期间，以及容器启动后的前 10 分钟都不要动。
5. 用堆快照找泄漏：用 `--heapsnapshot-near-heap-limit=1` 启动 Node，再在 Chrome DevTools 里对比快照。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 应用 | 桌面视频编辑器 Subclip 的营销网站和网页应用 |
| 框架 | Next.js 16.3，App Router，standalone 输出，Dockerfile 构建 |
| 运行时 | Node.js 24，New Relic 代理 14.3.4（用 `node -r` 预加载） |
| 托管 | Coolify，Traefik 代理，一个应用容器 |
| 服务器 | 2 vCPU、8 GB 内存的 VPS |
| 健康检查 | `/api/health`，每 30 秒一次，超时 10 秒，重试 3 次 |
| 时间 | 2026 年 12 月 |

## 故障时是什么样

访客看到了大约 6 分钟的纯文字 503 页面。服务器上的情况是：

- 容器处于 `unhealthy` 状态。
- CPU 占用 155%（几乎占满两个核），内存 3.6 GB。
- `/api/health` 这个只返回几个字节的路由，响应花了 10 秒以上。
- `docker inspect` 显示 `RestartCount: 1` 和 `OOMKilled: false`。

重启过一次，说明当晚早些时候已经崩过一次。`OOMKilled: false` 说明不是 Linux 内核杀的。

## “JavaScript heap out of memory” 是什么意思

你的 JavaScript 创建的每个对象（字符串、数组、从数据库取来的 JSON、渲染好的 HTML、缓存条目）都放在一块叫**堆**的内存里。Node 用 V8 运行 JavaScript，和 Chrome 是同一个引擎，堆由 V8 管理。你不需要自己释放内存，**垃圾回收器**（GC）会定期找出已经没有任何引用指向的对象并释放掉。

V8 把堆分成两部分：

| 区域 | 存放什么 | 怎么清理 |
| --- | --- | --- |
| 新生代 | 新建的短命对象，比如一个请求用到的数据 | **Scavenge**：小而快，运行得很频繁 |
| 老生代 | 熬过几次 Scavenge 的对象，比如缓存、模块和长连接 | **Mark-Compact**：遍历每个存活对象，很慢，会暂停 JavaScript |

大部分内存靠便宜的 Scavenge 就能释放：请求结束，对象不可达，就被清走了。只有当对象不断被**晋升**到老生代而且一直不死时，内存才会出问题。

老生代有大小上限。堆接近上限时，V8 会越来越频繁地运行 Mark-Compact 来腾空间。对象仍在使用，所以每次释放的越来越少。这就是变慢的阶段：

- **GC 工作时 JavaScript 会停下。** Node 用一个线程运行你的代码，GC 运行期间，没有任何请求能被处理，健康检查也一样。
- **CPU 超过 100%。** V8 会把一部分 GC 放到辅助线程上做，所以一个 Node 进程能用到不止一个核。我的在 2 核服务器上显示 155%。
- **原本 50 ms 的请求变成 10 到 30 秒，** 因为它们都在排队等 GC 暂停结束。

最后某次分配要内存，连一次完整的 Mark-Compact 也腾不出足够空间，V8 就会用 `FATAL ERROR: ... JavaScript heap out of memory` 终止进程。这个错误在代码里捕获不了，进程直接没了。

所以 “heap out of memory” 不是说服务器内存不够，而是**JavaScript 堆达到了 V8 的上限**。通常有两种原因：

| 原因 | 发生了什么 | 表现 |
| --- | --- | --- |
| **泄漏** | 某处一直持有不再需要的对象的引用：只增不减的缓存、每个请求都新增的事件监听器、抓着请求数据不放的定时器或闭包 | 内存稳步上涨，每次崩溃都发生在差不多的时间点 |
| **突增** | 某个请求一次加载了海量数据，比如整张表，或把一个大文件整个读进内存 | 内存突然跳高，通常紧跟在某个特定请求之后 |

我碰到的是第一种。

## 从日志里读崩溃信息

容器日志里有上一次崩溃的答案：

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

怎么读 GC 这一行：`2015.0 (2042.0) -> 1978.2 (1998.5) MB` 是这次回收前后，正在使用的堆（以及已预留的堆）大小。`mu` 是**mutator utilization**（赋值器利用率）：你的 JavaScript 拿到的运行时间占比，剩下的是 GC 占的。`current mu = 0.269` 表示崩溃前 GC 占了大约 73% 的时间。

这里有四点：

- **“Ineffective mark-compacts near heap limit”** 的意思是垃圾回收器做了一次完整回收，几乎什么也没释放：2015 MB 只降到 1978 MB，而上限大约是 2.2 GB。这些内存仍被什么东西引用着，所以释放不了。泄漏就是这个样子。
- **连 Scavenge 都跟不上了。** 这里的 “allocation failure” 表示新对象放不下，V8 只能先回收。几乎所有对象都还在用，所以基本回收不到什么。
- **崩溃发生在进程启动后 2,800,390 ms，也就是大约 47 分钟。** 这个数字在每一行 GC 日志的开头。进程按这样的时间表死掉，说明它在稳定地泄漏，而不是被某个坏请求触发的。
- **是 V8 自己放弃了，不是内核。** V8 有自己的堆上限，到了就中止进程。这就是 `OOMKilled` 为 false 的原因：容器本身没有内存限制，服务器也还有空闲内存。

可以在容器里查看你的堆上限：

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

在我的 8 GB 服务器上输出 `2240`，大约 2.2 GB。Node 根据机器内存选默认值，你可以用 `--max-old-space-size` 修改。容器总内存（3.6 GB）比堆大，是因为缓冲区、原生代码和代码本身都在堆之外。

## 排除流量突增

前一天爬虫造成过同样的 503，所以我先查了流量。宿主机上 Traefik 的 JSON 访问日志，每个请求占一行。故障前这个应用每分钟的请求数：

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

它一直保持在每分钟 50 到 100 个请求，是平时的水平。变的是每个请求花的时间。把每分钟的 `Duration`（单位是纳秒）加起来，跳变一目了然：

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

请求数一样，总耗时却是十倍。应用是自己变慢的。如果是流量暴增，这两个数字会一起涨。

## 容器为什么一直没重启

这种情况有两种结局，只有一种能自己恢复：

| 发生了什么 | 结果 |
| --- | --- |
| 堆越过上限 | V8 中止，进程退出，Docker 重启容器。短暂的故障。 |
| 堆一直停在上限以下 | 垃圾回收不停地跑。进程还活着，所以 Docker 什么也不做。健康检查失败，Traefik 把容器从路由中摘掉，503 会一直持续到有人手动重启。 |

凌晨 2 点我碰上的是第二种。原生 Docker 从来不会因为容器 `unhealthy` 就重启它。健康检查只改状态，Traefik 根据这个状态不再把流量路由给它。只有一个容器的话，就没有地方可路由了。

## 看门狗 cron

重启容器就能释放内存。从外面清不了，因为这些内存属于 Node 进程。

最简单的办法是每小时重启一次。我没这么做：只有一个容器，每次重启都意味着大约 20 秒的 503，哪怕内存根本没问题。我的做法是每 5 分钟跑一次脚本，只在出问题时才重启。

![示意图：cron 每 5 分钟运行一次看门狗。如果 Coolify 正在部署（存在 coolify-helper 容器），什么都不做。如果应用容器不是恰好一个，说明正在滚动部署，什么都不做。如果容器运行不到 10 分钟，什么都不做。如果它是 unhealthy，或内存超过 3 GB，就用 docker restart 重启容器并记录原因；否则什么都不做。](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

把它保存到宿主机的 `~/bin/app-watchdog.sh`：

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

然后加上可执行权限，并加入一个能运行 `docker` 的用户的 crontab：

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

每项检查为什么要有：

- **用 Coolify 应用的 UUID，而不是完整容器名。** Coolify 会在名字后加部署时间戳，所以每次部署名字都会变，UUID 前缀不会。
- **`coolify-helper` 运行期间跳过。** 这个容器在构建和部署期间存在。在部署中途重启应用，可能让 Coolify 搞不清哪个容器才是当前的。
- **有两个应用容器时跳过。** 滚动部署期间新旧容器并行运行，而新的那个往往还在启动。
- **前 10 分钟跳过。** Next.js 预热时会多用 CPU 和内存，健康检查也有启动等待期。
- **在 `numfmt` 之前用 `sed 's/B$//'`。** `docker stats` 输出 `849.2MiB`，而 `numfmt` 只认 `849.2Mi`。
- **3 GB 的上限。** 堆上限约 2.2 GB，容器比堆多用约 1 GB。超过 3 GB，就已经逼近变慢的阶段了。具体数值按你自己服务器上的情况来定。

它在第一个小时内就真的触发了：

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

应用在一小时内从约 950 MB 涨到了 3.1 GB。`docker restart` 花了 11 秒，网站大约 20 秒后恢复。没有看门狗的话，又会是一段 503，一直持续到有人发现为止。

## 其他保持在线的办法

| 方案 | 做什么 | 为什么我没停在这里 |
| --- | --- | --- |
| 调低 `--max-old-space-size` | V8 更早崩溃，Docker 随后重启 | 崩溃前的变慢阶段照样会出现，只是更早 |
| 在 Coolify 里设置容器内存限制 | 到限制时内核杀掉容器，Docker 重启 | 同样只会在变慢阶段之后才触发。而且限制设太低，构建大页面时会把应用杀掉 |
| 两个副本 | 重启一个的时候，另一个继续处理流量 | 除了滚动部署，Coolify 在单台服务器上每个应用只跑一个容器 |
| 每小时重启 | 定时释放内存 | 每小时约 20 秒的 503，哪怕内存根本没问题 |

看门狗加堆上限足够让网站保持在线，但它修不好泄漏本身。

## 在下次故障之前设好内存限制

泄漏不是 Next.js 应用吃光小服务器的唯一原因。构建和按需渲染也会，而这两样都可以提前设上限：

1. **限制构建 worker 数量**：在 `next.config.ts` 里加 `experimental: { cpus: 2 }`。每个静态生成 worker 大约要占 1 GB，而 Coolify 就在应用所在的服务器上构建。
2. **限制堆内存**：把 `NODE_OPTIONS=--max-old-space-size=<MB>` 设成仅运行时可用的变量。在 Coolify 里要取消勾选 “Available at Buildtime”，否则 `next build` 也会用同样小的堆，然后失败。
3. **设置容器内存限制**：比堆上限高约 400 MB，这样内核会在应用拖垮数据库之前先重启它。
4. **能预渲染的都预渲染**，包括 `opengraph-image` 路由，数据库读取用 `unstable_cache` 缓存。

这几项我都在一次 4,800 页的构建上实测过，前后的数据都在 [如何给 VPS 上的 Next.js 应用设置内存限制](/blogs/nextjs-memory-limits-vps-coolify)里。

## 找出泄漏

每小时重启一次不算修复。要找出是什么占着内存，需要一份堆快照：一个列出堆里每个对象以及是什么让它存活的文件。

**自动获取快照。** 在 Coolify 里把下面这行加到应用的环境变量，然后重新部署：

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

堆接近上限时，Node 会在进程的工作目录里写一个 `.heapsnapshot` 文件。`docker restart` 会保留容器里的文件，所以之后可以复制出来。重新部署会替换容器，所以在下次部署之前先把文件复制出来：

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

文件名里带有日期、时间和进程 ID，比如 `Heap.20261204.030412.1.0.001.heapsnapshot`。`/app` 是常见的 Next.js standalone Dockerfile 里的工作目录。

写快照需要的空闲内存和堆本身差不多，而且会让应用暂停一阵子。把看门狗的上限设得高一些，让快照在重启之前写完。

**或者手动抓两份快照。** 在 `NODE_OPTIONS` 里加上 `--heapsnapshot-signal=SIGUSR2`，然后在内存约 1.2 GB 时发一次信号，约 2 GB 时再发一次。在常见的 Next.js 镜像里，Node 是容器里的 1 号进程，所以 Docker 可以直接发信号：

```bash
docker kill --signal=SIGUSR2 <container>
```

**对比它们。** 打开 Chrome DevTools，进入 Memory 标签页，加载两个文件。选择 “Comparison” 视图，按 “Size Delta” 排序。两份快照之间增长的东西，就是泄漏。点一个对象，看 “Retainers” 面板：它显示让该对象存活的引用链，通常最后落在某个模块级变量上。

### 我的头号嫌疑：APM 代理

日志里还有一条线索。崩溃前的几分钟里，New Relic 代理（14.3.4 版，用 `node -r` 加载）把同一条警告写了几百遍：

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

从容器启动算起，按小时统计数量：

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

大约四个小时里有 1,112 条，数量随流量起伏。Next.js 16 会创建自己的 OpenTelemetry span，而我的代理配置成了读取它们（`newrelic.js` 里的 `opentelemetry: { enabled: true }`）。一条“操作已结束的 span”的警告，说明代理可能仍然持有已经完成的请求的数据。这正是容易泄漏的那类东西。

目前还没有定论。验证起来很便宜：把 `NEW_RELIC_ENABLED=false` 设上几个小时，看内存是不是还在以每小时约 2 GB 的速度往上涨。我在 [Next.js 在 Coolify 上的 New Relic 与 Sentry 对比](/blogs/new-relic-vs-sentry-nextjs-coolify)里比较过这个代理和 Sentry。

### 为什么到现在才出现

这个代理已经跑了好几个月。我的猜测是：我经常往 main 分支推代码，每次推送都会重新部署应用，启动一个全新的容器。一个活不过一小时的容器，永远碰不到堆上限。出事那晚是第一次长时间没有部署，泄漏才有时间把堆填满。

### 其他常见原因

- **没有大小限制的模块级 `Map` 或数组缓存。** Node 里最经典的泄漏：一个只增不减的缓存。
- **把整个文件缓冲进内存的路由。** 用 `arrayBuffer()` 把视频读进内存的下载路由，会一直占着它，直到请求结束。这属于突增，不是泄漏，但一个永远不结束的请求会把它变成泄漏。

等测试和快照确认了原因，我会更新这篇文章。

## 故障排查

| 症状 | 可能的原因 | 检查什么 |
| --- | --- | --- |
| 503 页面，容器 `unhealthy`，重启 0 次，CPU 很高 | 应用忙得没法响应：泄漏进入变慢阶段，或者没缓存的请求太多 | `docker stats`，然后看访问日志里的流量 |
| `RestartCount` 增加了，`OOMKilled: false` | V8 达到自己的堆上限并中止了 | 用 `docker logs` 搜 `heap out of memory` |
| `RestartCount` 增加了，`OOMKilled: true` | 容器达到内存限制，被内核杀掉 | Coolify 里该应用的资源限制 |
| 看门狗从来不重启任何东西 | `APP_PREFIX` 不对，或者 cron 的用户不能运行 `docker` | 用 `bash -x` 手动运行脚本 |
| `numfmt: invalid suffix in input` | `docker stats` 输出 `MiB`，`numfmt` 期望 `Mi` | 在 `numfmt` 之前去掉结尾的 `B` |
| 看门狗在部署期间重启了容器 | 部署检查和你的环境不匹配 | 部署期间运行 `docker ps`，找一下 helper 容器 |

## 常见问题

### “Ineffective mark-compacts near heap limit” 是什么意思？
V8 在接近堆上限时做了一次完整的垃圾回收，几乎什么也没释放，所以中止了进程。你的代码里有东西还握着这些内存的引用：要么是泄漏，要么是某个请求一次加载了太多数据。

### Docker 会重启 unhealthy 的容器吗？
不会。在原生 Docker 和 Docker Compose 里，健康检查失败只会把状态改成 `unhealthy`。只有进程退出时，重启策略才会起作用。像 Traefik 这样的代理会根据这个状态停止把流量路由给容器。要重启它，需要别的东西，比如 cron 任务。

### 我是不是直接调大 --max-old-space-size 就行？
只有当应用正常工作确实需要更多内存时才行。有泄漏的话，堆调大只是推迟崩溃，而且崩溃前变慢的阶段会更长，因为每次垃圾回收要处理的内存更多了。

### 为什么容器内存比 Node 堆上限大？
堆里只放 JavaScript 对象。缓冲区、原生模块、编译后的代码和线程栈都在堆之外。对 Next.js 服务器来说，总量通常比堆大约多 1 GB。

### 用 cron 重启 Coolify 容器安全吗？
安全，前提是任务会跳过部署和滚动部署，也不碰刚启动的容器。`docker restart` 重启的是同一个容器，所以 Coolify 仍然认得它。应用启动期间，会有几秒钟的 503。

## 下一步

- 在下次故障之前限制构建和运行时的内存：[如何给 VPS 上的 Next.js 应用设置内存限制](/blogs/nextjs-memory-limits-vps-coolify)。
- 确认你的健康检查足够轻量、配置正确：[Coolify 中 Next.js 的健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。
- 在 Coolify 里查看应用日志：[Coolify 中的 Next.js 日志](/blogs/nextjs-logs-in-coolify)。
- 排除同样会造成这种 503 的另一个原因：[爬虫是怎么让我在 Coolify 上的 Next.js 应用挂掉的](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。

网站恢复后，可以用 [Rankizz](rankizz:inline-guide-tracking) 看看停机有没有让你在 Google 的排名或 AI 搜索的引用上吃亏。
