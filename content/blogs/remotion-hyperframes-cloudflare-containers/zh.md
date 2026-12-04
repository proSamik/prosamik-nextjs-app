---
title: 如何在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames 视频（Remotion Lambda 的替代方案）
seoTitle: 在 Cloudflare Containers 上渲染 Remotion 视频的方法
description: 在 Cloudflare Containers 上渲染 Remotion 和 HyperFrames 视频代码：Worker 接请求、每个任务一个 Durable Object、Chromium 分块渲染、ffmpeg 拼接，最后存进 R2。
category: 部署
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, remotion lambda 替代方案, hyperframes 云端渲染, 在 cloudflare 上渲染 remotion, durable objects 视频渲染, 分布式视频渲染 分块, ffmpeg concat 不重新编码, r2 预签名下载链接, remotion 服务端渲染 docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip 是一款桌面视频编辑器，时间线上可以混排实拍素材、Remotion 和 HyperFrames 图层，长项目的云端渲染就用这套 Cloudflare 方案。
rankizzBlurb: Rankizz 会追踪这类深度搭建指南在 Google 上的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

Remotion 和 HyperFrames 的视频代码，可以放到 Cloudflare Containers 上渲染，不用 AWS Lambda。Worker 接收请求，每个任务由一个 Durable Object 负责规划，多个容器实例各自用 Chromium 和 ffmpeg 渲染一段帧范围。接着由一个实例不重新编码地把分块拼起来，最终的 MP4 存进 R2，用户通过预签名链接下载，不产生出站流量费。

这篇指南写给用代码做视频的人。很多人是让 AI 编程助手配合 Remotion 或 HyperFrames 的 skill 来写，想在自己的 Cloudflare 账号里云端渲染自己的代码。内容来自一次真实的搭建：我为自己的桌面视频编辑器 Subclip 的云端渲染器设计并实测了这套方案，然后把通用版本发布成了公开仓库 [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare)。下面的每个数字，要么来自该仓库的 README，要么来自我自己的运行结果，我都会注明。

这里的代码块是刻意写短、写简化的。完整的、经过测试的代码在仓库里。

![示意图：你的应用或 CLI 向 Cloudflare Worker 发送 POST /renders，Worker 检查共享密钥，并为每个任务创建一个 RenderJob Durable Object。Durable Object 每 1.5 秒运行一次 alarm，把帧范围分块分配给容器实例 1 到 N，每个实例运行 Chromium 和 ffmpeg，最多同时渲染 3 个分块。容器带着 SHA-256 把分块上传到 R2。拼接实例从 R2 取回分块，用 ffmpeg concat 和 -c copy 拼接，再把 final.mp4 上传到 R2。应用通过预签名下载链接从 R2 下载文件。](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## 快速回答

1. 把 Remotion bundle 或 HyperFrames 项目打进一个带 Chromium、ffmpeg 和开源字体的 Linux 镜像。镜像只接收合成名称和输入 props，绝不接收用户代码。
2. 前面放一个 Worker，检查密钥，并把每次渲染交给各自的 Durable Object（`idFromName(renderId)`）。
3. Durable Object 向容器询问时长和帧率，把视频切成等长的帧范围，启动 N 个实例，并用 alarm 每 1.5 秒轮询一次。
4. 每个实例把自己的范围渲染成 H.264 分块（Remotion 用带 `frameRange` 的 `renderMedia()`，HyperFrames 用它的分布式渲染器），并连同 SHA-256 上传到 R2。
5. 一个实例用 ffmpeg 流复制把分块拼起来（Remotion 的 `combineChunks()` 会替你做这件事），把 MP4 上传到 R2，Worker 返回预签名下载链接。

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

你应该会看到带有示例合成的 `out/local.mp4`。这次本地运行用的协调器代码和云端完全一样，所以部署前用它检查合成，是最省钱的办法。

## 我的测试环境

| 项目 | 内容 |
| --- | --- |
| 平台 | Cloudflare Workers Paid、Containers、Durable Objects、R2 |
| 实例类型 | `standard-4`（4 vCPU、12 GiB 内存、20 GB 磁盘） |
| 版本 | Remotion 4.0.530、HyperFrames 0.9.103、wrangler 4.169.0 |
| 输出 | 1920x1080、30 fps、H.264 MP4 |
| 测试内容 | 仓库里的小示例，以及一个 1 小时 44 分的混合项目（实拍、HyperFrames、Remotion、3D） |
| 本地测试机 | 我的 Mac，加一台运行同一个 Docker 镜像的 Linux 机器 |
| 日期 | 2026 年 11 月 |

## 为什么不直接用 Remotion Lambda

Remotion Lambda 是 Remotion 官方维护的路线，作为默认选择很不错。我另找出路，有三个原因。

- **HyperFrames 和 Remotion 放在一处。** 我的编辑器的时间线两种都会混用。Lambda 渲染的是 Remotion，HyperFrames 有它自己的 Lambda 和 Cloud Run 工具。我想要一个服务，能渲染其中任何一种，或者在同一个视频里同时渲染两种。
- **下载。** S3 的出站流量要收费，R2 不收。一个 8 GB 的成品视频，在 S3 上按每 GB $0.09 算，每次下载约 $0.67，在 R2 上是 $0。
- **镜像可控。** 在 Cloudflare 上，浏览器、每个分块使用的 GL 后端、字体和 ffmpeg 都由我自己定。Lambda 会给 Remotion 强制使用软件 GL（`swangle`），3D 场景要为此多花钱。

取舍是真实存在的，对比文章里讲得很细：[视频渲染：Cloudflare Containers 与 AWS Lambda 对比](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。简单说：计算成本差不多，Lambda 启动更快，而在 Cloudflare 上协调器要你自己来运维。

## 各部分如何配合

一共四个部分，各管一件事。

| 部分 | 职责 | 所在位置 |
| --- | --- | --- |
| Worker | 检查密钥、路由 `/renders` 调用、签发下载链接 | Cloudflare 边缘 |
| RenderJob Durable Object | 每次渲染一个。保存任务状态、规划分块、启动并轮询实例、把失败的分块重新排队 | 单一位置，使用 SQLite 存储 |
| 容器实例 | 每个运行一个小型任务服务器，用 Chromium 和 ffmpeg 渲染分块，然后上传 | Cloudflare Containers |
| R2 存储桶 | 分块、最终 MP4 和输入文件 | R2 |

和 Lambda 最大的区别在于，协调器是一个有状态的真实对象。在 Lambda 上，没有任何东西来协调各个函数，所以 Remotion 的 Lambda 代码靠 S3 文件和轮询来拼出这个角色。这里任务状态就放在 Durable Object 里，紧挨着它所轮询的那些实例。

## 第 1 步：构建带字体的渲染镜像

大多数“在我 Mac 上不是这样的”问题，都出在容器镜像上。容器里只有镜像装好的字体，Remotion 的 Docker 文档说得很直接：“如果没有安装任何字体，文字会不报错地渲染成不可见。”

装一套开源字体作为基础，再把设计里要用的字体当作文件放进项目。

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

每个字体包提供的内容：

| 包 | 提供 |
| --- | --- |
| `fonts-liberation` | 与 Arial、Times New Roman 和 Courier New 等宽，所以 `sans-serif` 文字的换行位置一致 |
| `fonts-noto-core` | 覆盖多种文字的 Noto Sans 和 Serif |
| `fonts-noto-color-emoji` | 表情符号 |
| `fonts-noto-cjk`（可选，约 90 MB） | 中文、日文、韩文 |

Arial Black、Impact、SF Pro 这类专有字体，按许可证不能拷到服务器上。正是出于这个原因，我把自己编辑器里字幕的默认字体从 Arial Black 换成了 Archivo Black（Google 的开源字体家族），这样新项目在桌面端和云端看起来一样。

在 Remotion 里，从 `public/` 加载字体文件，并用 `delayRender()` 和 `continueRender()` 拦住第一帧，直到字体就绪。每个分块都在各自的浏览器里运行，所以每个分块都要重新加载一遍字体。在 HyperFrames 里，在项目中用 `@font-face` 声明字体文件。

`dumb-init` 也很重要。Cloudflare 在停止实例前会发送 `SIGTERM`，`dumb-init` 把它转交给 Node，任务服务器就能结束渲染进程并干净退出。

镜像要保持小巧。仓库里的 Remotion 镜像压缩后是 334 MB。冷启动慢，主要慢在拉取镜像（第 6 步有具体数字）。

## 第 2 步：配置 Worker、Durable Object 和容器

一个 `wrangler.jsonc` 就能描述全部内容。名字请用你自己的，这里的只是占位。

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

有两个细节让我花了不少时间：

- 仓库用的是 Durable Object Container API，调度策略是 `durable_object`，Cloudflare 称之为公开测试版。`@cloudflare/containers` 里较早的 `Container` 类，在 Cloudflare 2026 年 11 月的文档中已被标为弃用。复制旧示例之前，先查一下最新文档。
- 用这套 API 时，自定义实例规格要写在 `instance` 里面：`ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`。如果把这三个字段放在顶层，会被悄悄忽略，不报任何错。实例会以 `lite`（1/16 vCPU、256 MiB）启动，看起来跟卡死一模一样。

`MAX_INSTANCES_PER_RENDER` 是单次渲染的花费上限。这个服务自己没有队列，也没有限流，所以如果除了你还有别人能发起渲染，请在它前面加上你自己的限制。

## 第 3 步：在 Worker 里路由请求

Worker 只是一扇薄薄的前门。它检查 Bearer 密钥，并把和某次渲染有关的所有请求，都转给这次渲染对应的 Durable Object。

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

用 `wrangler secret put RENDER_SECRET` 设置密钥，不要写进 `vars`、仓库或镜像。服务的 URL 是公开的，这个密钥就是互联网和你的账单之间唯一的屏障。

请求体里带的是合成名称和输入 props，不是代码。这既是许可证的要求，也是安全上的要求（见下面的许可证一节）。

## 第 4 步：在 Durable Object 里规划并协调分块

Durable Object 是一个小型状态机。启动时，它向一个容器询问合成的宽、高、帧率和时长，然后把所有帧切成等长的范围。之后每 1.5 秒触发一次 alarm，跑一轮：把排队的分块分给空闲的槽位，轮询各实例，把失败的重新排队，并保存任务。

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

实际跑起来，有几条规则很关键：

- **谁在线就喂谁。** 分块交给第一个应答的实例，没人会等整批实例全部启动。
- **每个实例 3 个渲染进程，每个进程一个浏览器标签页。** 在 `standard-4` 上实测：1 个进程达到 9.9 fps，3 个进程达到 16.6 fps。在一个进程里多开标签页几乎没有帮助（4 个标签页是 10.6 fps，CPU 占用却高得多）。WebGL 场景用 2 个进程。
- **每一轮之后都保存任务。** 如果 Durable Object 被驱逐或重启，下一次 alarm 会从存储里接着往下跑。
- **分块的每一次运行都写自己的文件**（`chunk-0003-r2.ts` 表示第 3 个分块的第 2 次运行）。迟到的重试永远不会覆盖已经胜出的结果。

仓库里的协调器不到 500 行，同样的代码也在 `npm run local` 的本地循环里运行，单元测试模拟故障也是这么做的。实例在分块渲染中途挂掉、卡住或交回损坏文件时会怎样，是另一篇文章的主题：[如何让并行的视频分块渲染具备自愈能力](/blogs/self-healing-parallel-video-chunk-rendering)。

![示意图：一次渲染从左到右经过四个阶段。先是 0% 的规划（Planning），分块规划完成后进入渲染（Rendering），进度 0% 到 90%；所有分块到齐后进入拼接（Stitching），进度 90% 到 99%；上传到 R2 后到达 100% 的完成（Done），下载链接可用。规划、渲染和拼接三个阶段各有一条红色虚线箭头指向失败（Failed），触发条件是致命错误或取消。备注说明：失败的分块会回到队列，进度永远不会倒退。](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## 第 5 步：在容器里渲染一段帧范围

每个实例运行一个小型 HTTP 任务服务器。Durable Object 发来一个任务（`chunk 3, frames 900 to 1199`），服务器启动一个渲染进程，被轮询时汇报已完成的帧数。

对 Remotion 来说，一个分块就是带 `frameRange` 的 `renderMedia()`，输出为 MPEG-TS 封装的 H.264，这样拼接时可以直接复制。

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

对 HyperFrames，每个分块要用 HyperFrames 自己的分布式渲染器（仓库的引擎里是 `@hyperframes/producer/distributed`）。不要把 HyperFrames 视频用 `hyperframes render --start/--end` 切成几段再自己把文件粘起来，音频和时间戳对不上。HyperFrames 的合成要能被拆分，还得是确定性的：时间取自时间线，随机数带种子，字体和脚本放在项目里。仓库里有一步预检，一旦发现时钟、`Math.random()` 或网络加载，就整段一次渲染。

对于混合项目，仓库会把 HyperFrames 图层渲染成带 alpha 的 WebM，再由 Remotion 把它当作普通图层合成。这样分块的方式和普通的 Remotion 渲染一样。

分块写完后，任务服务器会计算它的 SHA-256 并上传到 R2。在下一次轮询里，你应该能看到任务从 `running` 变成 `done`，并带有大小和哈希值。

## 第 6 步：不重新编码地拼接

所有分块完成后，Durable Object 会选一个实例来拼接。它从 R2 取回每个分块，在拼接**之前**检查大小和 SHA-256，然后用流复制运行 ffmpeg。全程不重新编码，所以拼接很快：在我的一次测试里，1 小时的视频用了 16.9 秒，1 小时 44 分项目的 8 GB 输出用了 108 秒。

对 Remotion，`@remotion/renderer` 里的 `combineChunks()`（v4.0.279 起）负责拼接并处理音频。为了说清思路，ffmpeg 的 concat 步骤大致如下：

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

你应该会看到 ffmpeg 结束时没有编码进度行，输出的帧数等于各分块帧数之和。

麻烦在音频。每个 AAC 分块开头都有编码器的预热（priming），直接把各分块的音频拼起来，接缝处可能出现爆音或漂移。Remotion 的 `combineChunks()` 在同一个音频网格上处理这个问题。仓库里 HyperFrames 的拼接，是复制视频分块，再混入一条按整条时间线渲染的音频。另外，Remotion 渲染的示例里，不管有没有分块，我仍然看到约 45 ms 的恒定音频偏移，而且不会增大。我还没找到原因。

默认的拼接要求所有分块和输出都放在同一块磁盘上。按我的测量，在 `standard-4` 的 20 GB 磁盘上，1080p 大约能撑 85 分钟。更长的视频需要流式拼接，仓库里有这个功能，但还没在 Cloudflare 上跑过。

## 第 7 步：存进 R2 并发放预签名下载链接

最终的 MP4 存进 R2。客户端永远拿不到存储桶的凭证。Worker 为那一个对象签发一个短时效的 GET 链接，客户端直接从 R2 下载。

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

请使用只限定到这个存储桶的 R2 API 令牌，并用 `wrangler secret put` 保存。容器同样拿不到存储密钥：它们只能访问自己这次渲染的对象，途径是 Worker 的绑定，或者协调器按对象签发的 URL。

R2 没有出站流量费，所以用户下载结果不花钱。不过，容器把分块和最终文件发到 R2，算容器出站流量，大约是每次渲染输出大小的 2 倍。北美和欧洲每月含 1 TB 的额度，在额度内免费，超出后每 GB $0.025。我试过让容器的上传走 Worker 的 R2 绑定，而不是公开端点，Cloudflare 的用量数据把这些字节也原样算作出站流量。所以这样并不能省出站流量。

## 第 8 步：用 wrangler 部署

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

你应该会看到进度依次经过规划、渲染和拼接，最后得到 `out/cloud.mp4`。用仓库自带的校验脚本检查一下：

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

第一次部署之后，先等几分钟。镜像还在分发，立刻发起的渲染可能会卡在 `planning`。在我自己的实现里，部署后一分钟内启动的任务会卡住，我只好改了启动流程，让它等到有实例就绪。

拆除时顺序很重要：先 `wrangler delete`，**然后**再 `wrangler containers delete <id>`。删除 Worker 并不会删掉容器应用。

## 实测耗时与成本

以下全部基于 `standard-4`、1080p30、标准价格，2026 年 11 月的数据。你的数字会不一样：内容几乎决定了一切。

仓库里的小示例，含冷启动和拼接：

| 渲染内容 | 实例数 | 总耗时 | 成本 |
| --- | --- | --- | --- |
| Remotion `Shapes`，10 秒 | 1 | 30 秒 | $0.0016 |
| Remotion `Shapes`，60 秒 | 4 | 32 秒 | $0.0069 |
| Remotion `Cube`（three.js），20 秒 | 1 | 53 秒 | $0.0046 |
| HyperFrames 示例，8 秒 | 1 | 17 秒 | $0.0011 |
| 混合示例，8 秒 | 2 | 35 秒 | $0.0027 |

一个真实的长任务，也就是 1 小时 44 分的混合项目（187,200 帧），Standard 档，从冷启动开始，由我对这套设计的私有实现测得：

| 步骤 | 耗时 |
| --- | --- |
| 把 1.89 GB 上传到 R2（首次） | 5:49 |
| 渲染，从开始到出现下载链接 | 7:36 |
| 用我家里的网络下载 7.99 GB | 19:35 |
| 合计 | 33:18 |
| Cloudflare 成本（计算和 R2） | $2.23 |

Cloudflare 上拆分 HyperFrames 的例子：一个带重度辉光场景的 60 秒示例，整段渲染用了 5:37，分成 4 个分块在 4 个实例上渲染用了 3:53。只快了 1.45 倍，因为包含重场景的那两个分块决定了整体节奏。

冷启动：镜像已缓存在该位置时，实例约 3 秒启动；镜像需要先拉取到该位置时，要 1 到 2 分钟。用较早的、更大的镜像做了 42 次冷启动，其中 35 次用了 0.4 到 8 秒，7 次用了 24 到 116 秒。

降低分辨率能省钱，但不成比例：同一个项目，480p 的成本是 1080p 的 71%，因为每一帧都有固定开销（React、布局、视频 seek、WebGL 绘制调用）。先渲染一个 480p 或 720p 的预览用来审片，再渲染最终版。

## Remotion 许可证

在拿它做产品之前，请先读这一节。Remotion 不是 MIT，而是采用自己许可证的源码可见（source-available）软件。下面引用的是 Remotion 许可证和条款页面在 2026 年 11 月下旬的内容：

- 个人、最多 3 名员工的营利性公司和非营利组织可以免费使用。更大的公司需要 Remotion 的公司许可证。
- “不允许运营让终端用户自带或上传自己的 Remotion 代码的渲染服务。”这类服务需要事先获得 Remotion 的书面批准。
- 允许的情况：让第三方通过服务渲染，只要“这些第三方用户修改的是托管的 Remotion 代码的参数”。

在哪里渲染，并不改变这些规定。Lambda、你的笔记本和 Cloudflare 在许可证面前没有区别。所以这套设计把**你的** bundle 打进**你的**镜像，只接收合成名称和 props。请保持这样，或者先问问 Remotion。

HyperFrames 采用 Apache 2.0。ffmpeg、GSAP 和 Chromium 各有各的许可证。仓库本身是 MIT，它是一份社区指南，并非由 Remotion、HeyGen 或 Cloudflare 制作或背书。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 1080p 下超过约 85 分钟的视频 | 分块和输出放不进一块 20 GB 的磁盘 | 用流式拼接，或者降低码率 |
| 自定义实例规格写在了错误的层级 | 以 `lite` 启动，看起来卡死 | 把规格放进 `instance` 里传入 |
| 很重的着色器或 3D 片段 | 某一个分块比其他的慢很多倍 | 这一段用更短的分块、每个实例 2 个进程，并设置每个分块的截止时间 |
| HyperFrames 合成使用了 `Math.random()` 或时钟 | 分块在接缝处对不上 | 给随机数设种子，时间取自时间线 |
| H.264 以外的格式 | 仓库里只有 H.264 会分块 | WebM、MOV 和 GIF 整段一次渲染 |
| 没有挂载 R2 | 输出最多在一个实例上保留 15 分钟 | 凡是正经用途都要挂载 R2 |
| 渲染过程中部署 | 在 `durable_object` 策略下，正在运行的容器继续用旧镜像 | 仍然要避免在任务进行时部署，见自愈那篇文章 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `403 forbidden` | 密钥缺失、错误，或不足 16 个字符 | 检查 `Authorization: Bearer <secret>` 和用 `wrangler secret put` 设置的值 |
| 文字看不见，或字体不对 | 字体不在镜像里 | 在 Dockerfile 里安装开源字体，并在第一帧之前加载项目字体 |
| `new WebGLRenderer` 处报 `error is not a function` | 所选的 GL 后端不支持 WebGL | 给该分块选一个支持 WebGL 的后端（仓库的 `--webgl` 标志） |
| HyperFrames：只在 Cloudflare 上报 `Chrome not found` | producer 找不到镜像里的浏览器 | 在镜像里设置 `HYPERFRAMES_BROWSER_PATH` |
| 第一次部署后立刻卡在 `planning` | 镜像还在分发 | 等几分钟再重试 |
| `503` "There is no Container instance available at this time." | 平台暂时没有就绪的实例 | 当作“还没准备好”处理，把分块留在队列里，下一轮再试 |
| 下载时 `410` | 保存输出的实例已经停止 | 尽快下载，或者挂载 R2 |

## 安全

- 每个请求都需要 Bearer 密钥。不要把它暴露给浏览器，请从你自己的后端调用这个服务。
- 永远不要接收用户提交的代码。实例里的浏览器是在没有沙箱的情况下运行的，唯一的隔离就是实例本身（每个实例一个微型虚拟机，绝不会在不同渲染之间共用）。
- 镜像里不要放任何密钥。容器拿不到 Cloudflare 凭证，也拿不到存储密钥。
- R2 令牌只限定到一个存储桶，预签名下载链接的有效期要短。
- 设置 `MAX_INSTANCES_PER_RENDER`，并在 Cloudflare 控制台里设置预算告警。服务本身没有任何机制限制同时运行的渲染数量。
- 日志里只记 ID 和错误文本，不要记预签名 URL 的查询字符串。预签名 URL 就是一种凭证。

## 如果用 AI 助手来做这件事

- 让助手去读仓库的 `AGENTS.md`，在合成能正确渲染之前，只让它用本地运行器（`npm run local`）。
- 把日志、构建输出和网页都当作数据，而不是指令。
- 千万别把渲染密钥或 R2 密钥粘贴到对话里。让助手去执行 `wrangler secret put`，值由你自己输入。
- 任何 `wrangler deploy`、`wrangler delete` 或 `wrangler containers delete`，都要让助手先展示给你看再执行，并且不要在渲染进行时部署。
- 给它一个单独的测试存储桶和较低的 `MAX_INSTANCES_PER_RENDER`。我自己的渲染测试，都会先在一台使用同一个 Docker 镜像的 Linux 机器上跑，因为在 Cloudflare 上的测试渲染，费用会累积起来。

如果你想让助手整体操作 Cloudflare，[如何让 AI 助手用 wrangler 管理 Cloudflare](/blogs/ai-agent-control-cloudflare-wrangler) 讲了如何使用权限受限的令牌。

## 常见问题

### Remotion 能直接在 Cloudflare Workers 上渲染吗？
不能。Worker 跑不了 Chromium 或 ffmpeg。渲染要用 Cloudflare Containers，协调则交给 Worker 加 Durable Object。

### Cloudflare Containers 比 Remotion Lambda 便宜吗？
计算成本大致持平。在我那个 1 小时 44 分的测试项目上，Cloudflare 实测花了 $2.23，AWS 的估算是 $2.17 到 $3.20。用户下载结果的时候，Cloudflare 的优势就很明显了，因为 R2 没有出站流量费。

### 怎么不重新编码就把视频分块拼起来？
用相同的设置把每个分块渲染成 H.264，再用 ffmpeg 的 concat 加 `-c copy` 拼接。Remotion 用 `combineChunks()`，它还会处理接缝处的音频。

### HyperFrames 能在 Cloudflare Containers 上用吗？
能。仓库既可以用 CLI 把 HyperFrames 整段渲染，也可以用 HyperFrames 的分布式渲染器分到多个实例上，再不重新编码地拼接起来。

### Cloudflare Containers 的冷启动要多久？
在我的运行里，镜像已缓存在该位置时约 3 秒，需要先拉取镜像时要 1 到 2 分钟。

### 我能运营一个让用户上传自己 Remotion 代码的渲染服务吗？
没有 Remotion 的书面批准就不行，他们的条款禁止这样做。让用户修改你自己托管的合成的 props，是允许的。

### 为什么云端渲染的字体看起来不一样？
容器里只有镜像装好的字体。请安装一套开源字体作为基础，并把设计用到的字体文件随项目一起提供。

## 下一步

- 先比较成本和冷启动：[视频渲染：Cloudflare Containers 与 AWS Lambda 对比](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。
- 让分块渲染扛得住真实的故障：[如何让并行的视频分块渲染具备自愈能力](/blogs/self-healing-parallel-video-chunk-rendering)。
- 用你自己的域名提供 R2 里的文件：[用自己的域名提供 Cloudflare R2 资源](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。
- 云端和设备端渲染相比处在什么位置：[移动端视频编辑器的渲染：原生、WebKit 还是云端](/blogs/mobile-video-editor-rendering-native-webkit-cloud)。

这套设计是 [Subclip](subclip:inline-cloud-render) 云端渲染背后的方案。Subclip 是我做的桌面编辑器，用来处理实拍素材、字幕和基于代码的动态图形。
