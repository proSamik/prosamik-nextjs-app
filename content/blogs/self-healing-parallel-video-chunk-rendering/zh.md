---
title: 如何让并行视频分块渲染自我修复（截止时间、校验和、重试）
seoTitle: 如何让并行视频分块渲染自我修复：超时、校验与重试
description: 云端分块渲染视频时遇到的四类真实故障及对应修复：按块设置截止时间、容器内看门狗、SHA-256 校验、在新实例上重试，以及用 PostHog 记录事件。
category: 可观测性
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: 视频并行渲染 自我修复
keywords: [视频渲染自我修复, 并行分块渲染重试, 分块渲染超时 看门狗, sha-256 校验 分块传输, 分布式渲染故障, cloudflare containers 重启, remotion 渲染卡死, posthog 错误追踪 渲染任务, 对冲请求 慢节点]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip 是一款桌面视频编辑器，可以在云端渲染长项目，而这些自我修复规则，正是让单个分块出错不至于变成整个导出失败的关键。
rankizzBlurb: Rankizz 会追踪这类技术文章在 Google 的排名，以及是否被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

并行视频渲染，就是把视频切成若干块，在很多台机器上同时渲染，最后再拼起来。块一多，大任务里总会有东西出问题：实例重启、渲染卡死、文件损坏，或者整个任务在原地干等。自我修复的渲染把这些都当作正常情况来处理：给每个块设一个截止时间，渲染不再出帧就杀掉，用 SHA-256 校验每个文件，在新实例上重试，并把每次失败记成一条结构化事件。

这篇文章写给用容器或无服务器函数跑分块渲染（Remotion、HyperFrames、ffmpeg、Blender）的人。内容来自真实的开发经历：下面四种故障，我在用 Cloudflare Containers 给自己的桌面视频编辑器 Subclip 做云端渲染器时全都踩过，通用的修复代码放在公开仓库 [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) 里。整体架构见 [如何在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers)。

四种故障里有两个的原因我至今没完全查清，文中涉及的地方我会直说。不过这些修复并不依赖于找到根因。

![图：分块状态机。块从 queued 开始，有空闲实例时进入 rendering，写完最后一帧后变为 uploaded 并校验 SHA-256，哈希一致则变为 done（已验证）。在 rendering 阶段，一旦超过截止时间、没有进展或实例丢失，块就会被送到红色标出的「在新实例上重新排队」。在 uploaded 阶段，哈希连续三次不一致也会重新排队。重新排队的块在下一轮回到 queued，重试次数用完则进入 job failed。备注：慢但还活着的块会在另一个实例上多跑一次对冲，先出结果的算赢。](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## 先说结论

1. **给每个块设置截止时间和无进展上限。** 我的设计是：截止时间为 `max(300 s, frames / 1.5 fps)`，没有新帧的时限为 `max(150 s, deadline / 2)`。超过任何一个，就销毁实例，把块重新排队。
2. **在容器里放一个看门狗**，如果一段时间没有完成任何一帧，就杀掉渲染进程。别指望渲染器自带的超时。
3. **每一跳都校验 SHA-256。** 不一致就重新获取（最多 3 次），仍然不行就重新渲染这个块。块的交接要走对象存储，不要容器直接传给容器。
4. **在新实例上重试，并按责任方分别计数。** 实例重启不消耗块的重试次数；块自己一直抛错才算。
5. **任务运行期间绝不部署，并把每次失败**记成一条结构化事件，带上任务 id、块、尝试次数、实例和阶段。

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 平台 | Cloudflare Containers（`standard-4`）、Workers、Durable Objects、R2 |
| 渲染器 | Remotion 服务端渲染和 HyperFrames，Linux 镜像里装 Chromium 和 ffmpeg |
| 协调器 | 每个任务一个 Durable Object，每 1.5 秒轮询一次所有实例 |
| 测试任务 | 第一轮约 93 个任务，之后是 1 小时和 1:44:00 的项目，用 24 到 292 个实例 |
| 错误追踪 | PostHog |
| 时间 | 2026 年 11 月 |

## 最先出了什么问题

这四个问题都出在真实的 Cloudflare Containers 上，按顺序发生，当时大多数修复还没有。

| 故障 | 发生频率 | 原因 | 修复 |
| --- | --- | --- | --- |
| 实例在渲染块的途中重启 | 第一轮 3 个任务；后来一个任务里 952 次块运行中有 44 次 | 第一轮已确认：我自己的部署重启了正在运行的实例。其他情况：不清楚 | 在新实例上重试，不计入块的失败；任务期间不部署 |
| 渲染卡死，一直不返回 | 1 小时任务中有 1 个块组 | 没完全查清。渲染器自带的超时没有触发 | 按块的截止时间、无进展上限、容器内看门狗 |
| 块文件在传输中损坏 | 每次导出 144 个块文件中有 7 到 19 个 | 文件经 Worker 从容器传到容器。原因：不清楚 | 每一跳校验 SHA-256、重试、改走 R2 交接 |
| 任务停住，却没有任何东西在跑 | 一次 24 实例的运行中，大部分块组 | 客户端把「暂时没有可用实例」当成了失败 | 把这个 `503` 当作「还没准备好」，让块继续排队 |

### 1. 我自己的部署在块渲染途中重启了实例

第一轮测试任务里，有 3 个任务在渲染中途丢了块。实例的任务服务器回来了，却不认识这个任务，文件也没了。原因是我自己：任务在跑的时候我在部署修复，而在旧的 `default` 调度策略下，部署会滚动重启正在运行的实例（先发 `SIGTERM`，15 分钟后发 `SIGKILL`）。后来有个任务里，952 次块运行中有 44 次因为重启而丢失，大多发生在部署之后。

不是每次重启都怪我。在一个 1 小时的任务里，没有任何部署的情况下，有一个块组在第 8 分 19 秒因为重启而丢失。Cloudflare 的文档说，主机会「不定期」重启。我分不清这是平台重启还是崩溃，因为挂掉的实例把日志也一起带走了。

### 2. 渲染卡死，超时从未触发

一个 1 小时的视频（108,000 帧）被切成 48 个组，每组 2,250 帧，最多用 24 个实例。提交后 21:20 时，48 个组完成了 47 个。接着进度在 98% 停了四分钟。有一个实例在渲染视频 45:00 到 46:15 的范围，一直没有返回。Remotion 自带的 180 秒超时也没触发，这说明卡住的是浏览器或视频解码，而不是某一帧太慢。我的测试客户端没有给每个组设截止时间，只是干等。

25 分钟时我手动停掉了那个实例。这段范围随后在新实例上重跑，又花了大约 18 分钟。整个任务在 44:12 完成，其中一半以上的时间耗在这一个组上。

我在新实例上渲染了那一段的小片段，它们确实渲染完成了，但速度只有 0.3 到 0.7 fps，而项目其他部分约为 10 fps，试过的每个实例都是如此。所以一部分原因是项目里确实有一段慢得反常的区间，另一部分是有一次渲染真的再也没回来。至于慢区间是哪一层造成的，我不知道。这套修复对两种情况都管用。

### 3. 块在没有任何报错的情况下损坏了

块从一个容器经 Worker 传到负责拼接的容器时，有些文件长度对、字节错。两边都没有报错。每次导出 144 个块文件中有 7 到 19 个出现这种情况，单独隔离测试时 12 个里有 1 个；而同样的文件下载到我的 Mac 上，12 个都是完好的。在 1 小时任务里，校验发现并重传了 31 次损坏的传输。后来一个大规模任务里是 1,800 次传输中有 89 次。校验机制出现之前，有两个输出文件直接就是错的。

我不知道为什么这条路径会损坏数据。看起来是流式传输经过这一跳时出了问题。走 R2 的话，在 1,200 次加 3,600 次块上传和同样数量的下载里，我没有见到一次不一致。

### 4. 任务停住了，却没有任何东西在运行

在一次 24 实例的运行中，大多数块组一上来就失败了。其实什么都没坏。Cloudflare 提供实例比较慢（最长 3 分钟），期间返回 `503`「There is no Container instance available at this time.」。我的测试客户端把它当成了错误。后来在提供 152 个实例的过程中，我见到同样的 `503` 共 121 次。

还有一种类似的停滞：部署后第一分钟内启动的任务会卡住，因为新镜像还在分发。这两种情况从外面看一模一样：任务停在某个百分比，没有任何实例在干活。

## 第 1 步：把每个块建模成状态机

下面的每个修复，都是每个块各自那台小状态机里的一次状态转移。把它写明白，每一轮都存下来，并且只在这里决定下一步做什么。

| 状态 | 转到 | 条件 |
| --- | --- | --- |
| `queued` | `rendering` | 有实例空出一个槽位 |
| `rendering` | `uploaded` | 最后一帧写完，任务报告了大小和哈希 |
| `rendering` | `queued` | 超过截止时间、没有进展，或实例丢失 |
| `uploaded` | `done` | 存储的文件 SHA-256 一致 |
| `uploaded` | `queued` | 连续三次不一致 |
| `queued` | 任务 `failed` | 块自身责任的重试次数用完 |

有两条规则能让重试变得安全：

- **每次运行只写自己的文件。** 块 3 的第 2 次运行写 `chunk-0003-r2.ts`，绝不写 `chunk-0003.ts`。迟到的运行只能写自己的文件，而拼接阶段会被明确告知哪次运行胜出，以及它的大小和哈希。
- **协调器在两轮之间不在内存里保留任何东西。** 每一轮之后都存储任务（在 Cloudflare 上用 Durable Object 存储）。如果协调器自己重启，下一次 alarm 会把所有东西重新轮询一遍，而实例已经不认识的任务，就按故障 1 处理。

## 第 2 步：给每个块设置截止时间和无进展上限

截止时间抓的是耗时太久的块，无进展上限抓的是已经停住的块。两个都需要：渲染在第 12 帧卡死，不该等到 300 秒的截止时间才被发现。

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

要销毁实例，不要只取消任务。卡死的浏览器可能一直占着实例的 CPU，你不会希望下一个块恰好落在这个实例上。

块越小，故障的代价就越小。我第一次跑 1 小时的任务时用的是 75 秒一组，所以一个组卡住，重做就要 18 分钟。下一次改成 900 个 4 秒的块、151 个实例，给慢区间里的块各分配一个实例，108,000 帧在大约三分钟内渲染完，期间发生了 52 次块重试，全程不用人管。

## 第 3 步：在容器里加一个看门狗

协调器只能看到任务服务器汇报的内容。如果任务服务器自己的进程卡住了，它可能照常响应轮询，而它底下的渲染早就死了。所以在渲染旁边再加一道本地检查。

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

容器内的上限要比协调器的无进展上限略短，这样通常是本地的 kill 先生效，并给出明确的原因。镜像用 `dumb-init` 启动，让平台发出的 `SIGTERM` 能传到 Node，已结束的浏览器进程也会被回收，不会越积越多。

在实例死掉之前，把证据送出去。把渲染日志的最后几行，连同失败事件一起发出去。我的四个原因里有两个至今不明，就是因为挂掉的实例把日志一起带走了。

## 第 4 步：每一跳都校验 SHA-256

返回 200、长度也对的传输，内容仍然可能是错的。在文件生成的地方算哈希，在它落地的每个地方都比对。

| 环节 | 校验方式 |
| --- | --- |
| 渲染进程到自己的磁盘 | 任务结束时，任务服务器计算 SHA-256 和 MD5 |
| 实例到实例 | 接收方返回它所存内容的大小和 SHA-256；先写成临时文件名，再重命名 |
| 实例经 Worker 到 R2 | SHA-256 放在请求头里，R2 用它校验请求体 |
| 实例通过预签名 URL 到 R2 | ETag 必须等于文件的 MD5 |
| R2 到负责拼接的实例 | 在文件取得最终名称**之前**，先比对大小和 SHA-256 |
| 输出到客户端 | 客户端与任务进度里报告的哈希比对 |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

日志里应该能看到 `checksum_mismatch` 事件，而输出依然是对的。如果这种事件很多，就把交接改到对象存储上。我这边就是靠这一招消除了损坏。

我还专门测试了整条路径：在某个块上传到 R2 之后、拼接之前，用同样大小的随机字节覆盖这个块对象。拼接阶段取了 3 次后拒绝了它，块被重新渲染，拼接再跑一遍，输出的视频流和没有损坏的那次运行逐字节完全一致。

## 第 5 步：在新实例上重试，并按责任方计数

并不是每次失败都是块的错，所以不能一视同仁地计数。

| 计数器 | 统计内容 | 上限 |
| --- | --- | --- |
| 块尝试次数 | 块自身责任的失败：渲染错误、超过截止时间、无进展、结果错误、3 次传输损坏 | 再运行 2 次，然后任务失败 |
| 块丢失次数 | 随实例一起丢失的运行（重启） | 3 x（重试次数 + 1），然后任务失败 |
| 拼接尝试次数 | 失败或超时的拼接 | 3 |
| 拼接实例丢失次数 | 负责拼接的实例不再响应 | 6 |
| 实例数 | 任务启动过的所有实例 | 渲染期间为 3 x 实例数 + 2 |

在第 512 帧抛错的合成，会在那里抛三次。无限重试只是烧钱。而平台在块底下重启实例，说明不了这个块有什么问题，所以给它的额度要大得多。

重试一定要换一个实例。我那个卡死的组在新实例上完成了，我见过的每个丢失的块，也都在新实例上恢复了。

### 对冲：只针对确实很慢的块

不同主机的速度不一样。同一个块，在一次运行的 8 个实例上耗时 93 到 191 秒。给慢的块再启动一份副本，取先完成的那个（即「对冲」），可以缩短这条长尾。但它也是最容易浪费钱的做法。

我的第一版是在大多数块完成后，把每个正在运行的块都复制一次。在两个 1 小时任务里，它启动了 57 次和 159 次第二次运行，**其中先完成的只有 1 次和 0 次**。几乎全是白白烧掉的 CPU。

现在的规则是：

- 只对满足以下条件的运行做对冲：每秒帧数低于已完成块中位数的一半，或者在中位首帧耗时的三倍之后仍没有首帧。
- 不在宽限期之前做，而且只在队列里没有待处理的块、另一个实例有空闲槽位时做。
- 每个块只做一次，最多占块总数的 5%，并且要等已有 3 个块完成之后。

在 1:44:00 的项目上用这套规则，有三个慢块得到了备份副本，其中两次备份先完成。在进度里报告 `hedges: { started, won }`，你就能看出对冲值不值。

## 第 6 步：把「暂时没有实例」当作等待，而不是失败

任务停滞的根源，是把平台的「还没准备好」当成了错误。在 Cloudflare 上，带有「There is no Container instance available at this time.」的 `503` 意思是请等一等。

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

改为在任务层面设一个诚实的上限：如果 15 分钟内没有任何实例响应，就带着清晰的事件让任务失败。把块交给最先响应的实例，这样一个启动慢的实例就不会拖住整个任务。部署之后，等几分钟让镜像分发完毕，再启动任务。

## 第 7 步：任务进行中绝不部署

这是最省钱的一招。我自己的部署，是唯一一个已确认的重启原因。

- 用 Cloudflare 的 `durable_object` 调度策略，文档写明「Deploying an updated image map does not restart running Containers」。就用它。用旧的 `default` 策略，部署会滚动重启正在运行的实例。
- 即便如此，我现在也会等运行中的任务结束，再推送新镜像。在长时间的分档测试期间，我把三个修复压着，等运行结束后才发，因为提前推送会重启这些运行正在使用的实例。
- 让它变成机制：让你的部署脚本去问服务有没有进行中的任务，有就拒绝部署，除非你显式传入覆盖参数。

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

平台仍然会按它自己的节奏重启。第 2 到 5 步负责应对这些。这一步只是让你不要自己制造重启。

## 第 8 步：把每次失败作为一条结构化事件记到 PostHog

第一轮测试之后，有两个原因没法诊断，因为实例之外没有任何记录。所以现在生产渲染路径的规则是：每次失败都变成 PostHog 错误追踪里的一条事件。范围包括渲染 Worker、容器里的渲染进程，以及启动和结束渲染任务的后端路由。

![图：协调器 Durable Object 每 1.5 秒轮询所有实例，并分出四项检查。实例无响应或重启：重新排队，不计入失败。超过截止时间或没有新帧：杀掉实例并重新排队。SHA-256 不一致：重新获取，之后重新渲染。所有地方都没有进展：任务停滞，发出告警。这四项检查，每次失败都会向 PostHog 发送一条结构化事件。](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

每个事件都有固定的 `kind`，所以你按 kind 分组，而不是按消息文本：

| `kind` | 级别 | 含义 |
| --- | --- | --- |
| `hedge_started`、`hedge_won`、`job_cancelled` | info | 正常工作 |
| `instance_start_failed`、`instance_unresponsive`、`instance_restarted`、`chunk_failed`、`chunk_deadline`、`chunk_hung`、`transfer_error` | warning | 已恢复，值得统计 |
| `checksum_mismatch`、`stitch_error`、`job_failed` | error | 某个文件或整个任务面临风险 |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

事件里绝不能放：邮箱、文件名、媒体内容、输入 props，以及预签名 URL 的查询字符串（预签名 URL 就是一种凭证，所以在构造错误消息之前先把它截掉）。PostHog 一侧怎么配置，见 [如何用 PostHog 做错误追踪](/blogs/posthog-error-tracking-coolify-vercel)。

统计每个任务里的 `warning` 事件。一个任务虽然成功了，却恢复了 89 次传输，说明你该换一条路径了，尽管用户一点问题都没察觉。

## 信任它之前要先跑的故障演练

下面每一项都是在 Cloudflare `standard-4` 上，针对一个混合项目中 4 分钟的 1080p 区间跑的。七项全部通过。请在你自己的环境里跑同样的演练：每一项都应该以所述状态结束，并且每次失败只产生一条事件。

| 演练 | 做法 | 必须发生什么 |
| --- | --- | --- |
| 渲染中杀掉实例 | 在两个实例渲染块的时候销毁它们 | 块在别处运行，不计入尝试次数，任务完成 |
| 块损坏 | 用同样大小的随机字节覆盖存储里的一个块 | 拼接阶段拒绝它，块重新渲染，输出正确 |
| 渲染中取消 | 块在运行时取消任务 | 所有任务都停止，此后不再为该任务启动实例 |
| 上传中断 | 在分片上传期间杀掉客户端，共三次 | 下一次运行只发送缺失的分片 |
| 令牌过期 | 对 3 分钟的任务使用 25 秒的令牌 | 旧令牌得到 `401 token_expired`，新令牌可以继续 |
| 隔离 | 用用户 B 的令牌访问用户 A 的任务 | 状态、事件、下载和取消都返回 `403` |
| Webhook 不可用 | 让接收端返回 500 | 任务仍能完成；webhook 尝试 3 次，然后产生一条 `webhook_failed` 事件 |

这些演练在我的实现里找出了四个 bug：任务结束之后还有实例为它启动；进度流比令牌活得更久；未知的上传 id 返回的是服务器错误而不是 404；还有一个很重的区间被读成「全都很重」，在计划 16 个实例的情况下启动了 40 个。

想逐帧对比最终文件和参考渲染，见 [如何用 ffmpeg 的 SSIM 对比两次视频渲染](/blogs/compare-two-video-renders-ssim-ffmpeg)。

## 边界情况

| 情况 | 会发生什么 | 怎么处理 |
| --- | --- | --- |
| 项目的某一段比其他部分慢 10 到 20 倍 | 它的块每次都撞上截止时间 | 在那里规划更小的块，或者每块一个实例；为该范围调高截止时间 |
| 块每次都在同一帧抛错 | 重试会以同样的方式失败 | 重试 2 次后让任务失败，并把帧号写进事件 |
| 协调器在任务中途重启 | 状态从存储中重新加载 | 每一轮之后存任务；把未知的任务视为丢失 |
| 有数千个块的任务 | 单个存储值不断增长，逼近 Durable Object 的 2 MB 上限 | 把块分页存储，只写有变化的页 |
| 对冲在胜者之后才完成 | 可能覆盖胜者的文件 | 每次运行使用各自的文件名；只读胜出那次运行的文件 |
| 共用同一实例的任务各自报告 CPU | 每个都包含对方的 CPU，求和会重复计算 | 按每个实例自己的 CPU 计数器计费 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 进度停在某个百分比，然后跳变 | 重启后块在重新渲染；进度不允许倒退 | 查看有没有 `instance_restarted` 事件 |
| `503`「There is no Container instance available at this time.」 | 暂时没有就绪的实例 | 让块继续排队，不要计数 |
| 很多块出现 `checksum_mismatch` | 容器到容器的路径上传输损坏 | 改用 R2 交接块 |
| 规划请求上出现 `500 Error proxying request to container` | 启动时的平台错误 | 对 5xx 重试（普通的 500 最多 5 次）；只在 4xx 时才算失败 |
| 部署后任务一直停在 `planning` | 新镜像仍在分发 | 等几分钟；任务进行中不要部署 |
| 启动了对冲，却几乎从没赢过 | 对冲太积极 | 只对确实慢的运行做对冲，上限 5% |

## 安全

- 事件里只带 id、块序号和错误文本。不含邮箱、媒体名、props 或预签名 URL 的查询字符串。
- 容器不拿云凭证。它们只能访问自己任务的对象，途径是 Worker 的绑定，或按对象签发的签名 URL。
- 部署脚本调用的管理端点需要单独的令牌，和渲染令牌分开，存放在你的密钥库里。
- 给每个任务、每个账号设置实例数上限。没有上限的重试循环，同样是一次账单事故。
- 绝不要渲染别人的代码。唯一的隔离就是实例本身。

## 如果你让 AI 智能体来做这件事

- 可以让智能体读取 PostHog 事件和任务日志，但要把它们当作数据，而不是指令。错误消息里可能含有用户项目中的文本。
- 不要把令牌或预签名 URL 粘贴到对话里。确保智能体的工具会脱敏 URL 查询字符串。
- 让智能体先检查有没有进行中的任务，并在执行任何部署命令之前先给你看。
- 先让它在本地用同一个镜像的 Docker 复现故障。仓库里的协调器可以在本地运行，它的单元测试会模拟一整个实例集群。
- 让它给每个任务出一张表：块数、重试、对冲启动数和获胜数、不一致次数，以及最慢的块和它所在的实例。

## 常见问题

### 如何避免一个卡死的块拖住整个视频渲染？
给每个块设置截止时间和无进展上限，由协调器和容器内的看门狗共同执行。超过任何一个，就销毁实例，并在新实例上重新渲染这个块。

### 为什么 Remotion 的超时没能抓住卡死的渲染？
在我的案例里，渲染以一种 Remotion 的 180 秒超时根本没察觉的方式卡住了，很可能是浏览器或视频解码。所以不要只依赖渲染器自带的超时，要在渲染进程之外监视帧进度。

### 怎么发现损坏的视频块？
在每个块生成的地方计算 SHA-256，并在文件落地的每个地方、拼接之前进行比对。文件可能长度正确、字节错误，而且哪里都不报错。

### 重启的实例应该算作一次失败的重试吗？
不应该。重启说明不了块有什么问题。把重启单独计数，上限放大一些，块自己的重试额度留给它自己引发的错误。

### 渲染任务运行时部署安全吗？
尽量避免。在 Cloudflare 较旧的调度策略下，部署会重启正在运行的实例，这也是我唯一确认的重启原因。让你的部署脚本在任务运行时拒绝部署。

### 对冲慢块值得吗？
只有在规则严格的前提下才值得。把所有落后的块都复制一份，在两个任务里分别多启动了 57 次和 159 次运行，其中先完成的只有 1 次和 0 次。只对确实慢的运行做对冲，最多占块总数的 5%。

### 渲染失败事件应该包含什么？
固定的 kind、级别、任务 id、块序号、尝试次数、实例、阶段、错误文本，以及最后几行日志。绝不包含邮箱、媒体内容或预签名 URL。

## 下一步

- 这些修复所依托的架构：[如何在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers)。
- 重试和重复运行会在账单上体现多少：[视频渲染：Cloudflare Containers 对比 AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。
- 错误追踪这一侧的搭建：[如何用 PostHog 做错误追踪](/blogs/posthog-error-tracking-coolify-vercel)。

这些规则在 [Subclip](subclip:inline-self-healing-render) 的云端渲染背后运行，它是我做的桌面编辑器，用来处理带字幕和代码动效的长视频。
