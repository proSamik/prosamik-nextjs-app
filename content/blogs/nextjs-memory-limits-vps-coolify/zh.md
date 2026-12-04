---
title: "如何给 VPS 上的 Next.js 应用设置内存限制（Node 堆、构建 worker 和 Coolify）"
seoTitle: 如何在 VPS 上给 Next.js 设置内存限制
description: 在小型 VPS 上限制 Next.js 的构建 worker 数、Node 堆和容器内存，再把重活挪到构建阶段。附 4,800 页构建的真实数据。
category: 部署
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs 内存限制 vps
keywords: [nextjs 内存限制, max-old-space-size nextjs, next build 内存不足, nextjs 构建 worker experimental cpus, node_options coolify, coolify 内存限制, nextjs vps 内存占用, nextjs ssg 内存]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip 的官网同样跑在 Next.js 和 Coolify 上，这些内存限制都来自让真实的线上网站在一台 VPS 上稳定运行的经验。
rankizzBlurb: Rankizz 会追踪你的页面在 Google 上的排名和被 AI 搜索引用的情况，帮你确认内存问题修好之后，真实访客遇到的慢页面是不是也好了。
---

小 VPS 上的 Next.js 应用在两个地方用内存：`next build` 期间，和服务器运行期间。两处的限制要分开设。构建要限制 worker 数量。运行中的服务器要限制 Node 堆，再给容器加一道兜底的限制。然后把重活（图片、数据库读取）挪出请求路径，让服务器几乎没什么可做。

我是在把这个网站翻译成 10 种语言之后做的这件事。构建的预渲染页面和图片从约 2,400 个涨到约 4,800 个，而服务器还是同一台 8 GB 的机器，它还要跑我的其他应用并构建它们。这篇指南会给出我用的设置，以及前后的数据，你可以照着给自己的应用做。

![示意图：左边是构建阶段。next build 启动一个主进程和 N 个静态生成 worker，每个约占 1 GB。7 个 worker 时构建峰值为 5.9 GB，把 experimental.cpus 设为 2 后峰值为 2.9 GB。右边是运行阶段。用仅运行时变量 NODE_OPTIONS=--max-old-space-size=384 限制 Node 堆，容器设置内存限制作为兜底，预渲染的页面和分享图片直接从磁盘提供，数据库读取用 unstable_cache 缓存并由 cron 刷新。结果：负载下内存稳定在约 550 MB，0 个错误。](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## 快速答案

1. **构建：** 在 `next.config.ts` 里加 `experimental: { cpus: 2 }`。每个静态生成 worker 约占 1 GB，所以构建峰值被限制在约 3 GB。
2. **运行时堆：** 把 `NODE_OPTIONS=--max-old-space-size=384`（或适合你服务器的数值）设成仅运行时可用的变量。在 Coolify 里取消勾选 “Available at Buildtime”，这样构建不会被一起限制。
3. **容器：** 在 Coolify 里设置比堆上限高约 400 MB 的内存限制，这样失控的进程会被重启，而不是挤占其他应用的内存。
4. **把活挪到构建阶段：** 用 `generateStaticParams` 预渲染每个页面和每个 `opengraph-image`，让服务器读文件，而不是渲染。
5. **缓存数据库读取：** 动态页面用 `unstable_cache`，再用 cron 调用 `revalidateTag` 刷新。
6. **验证：** 看构建日志里的路由表，然后对站点地图里的每个 URL 做压测，同时观察内存。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 应用 | 就是这个网站：一个有约 130 篇文章、支持 10 种语言的博客，外加项目和历程页面 |
| 框架 | Next.js 16.4，App Router，`next start` |
| 页面 | 翻译后约 4,800 个预渲染页面和图片（翻译前约 2,400 个） |
| 托管 | Coolify，Railpack 构建，在部署所在的同一台服务器上构建 |
| 服务器 | 8 GB 内存的 VPS，还跑着其他应用和它们的构建 |
| 测试机器 | 一台 8 核 Mac 用来构建和压测，VPS 上用 Coolify 的服务器指标 |
| 时间 | 2026 年 12 月 |

## 为什么小 VPS 上内存会突增

服务器指标说明了一切。一天中的大部分时间，VPS 的内存在 8.3 GB 里占约 5.5 GB。部署期间涨到 7.9 GB，离内核的内存不足（OOM）杀手只差几百 MB，而它会挑一个进程杀掉，有可能就是数据库。

这些峰值和部署对得上，和流量无关。Coolify 在你部署的那台服务器上构建镜像，所以 `next build` 要和已经在跑的所有东西抢资源。加了几千个翻译页面之后，每次构建都更重了，小服务器正是在这种时候撑不住。

运行时还有第二个更慢的风险。服务器按需渲染的任何东西（图片、没缓存的页面、重度依赖数据库的页面），每个请求都要花 CPU 和内存。爬虫一下子发现 2,000 个新 URL，就会把它变成一次突增。这种情况是什么样，我在[爬虫是怎么让我在 Coolify 上的 Next.js 应用挂掉的](/blogs/nextjs-dynamic-routes-503-scraper-coolify)里写过。

## 第 1 步：改之前先测量

分别测构建内存和运行时内存。每一项都要有一个数字，还要有每次改动后可以重跑的同一条命令。

构建的话，在 `next build` 运行期间，对你项目里每个 Node 进程的内存采样。这个脚本会打印整个进程树的峰值，以及最大的单个进程的峰值：

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

构建日志也要看。有两行很重要：

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

第一行告诉你跑了多少个 worker。在路由表里，`○` 和 `●` 的路由是磁盘上的文件，`ƒ` 的路由每个请求都要渲染。没有符号、下面也没列出任何路径的路由，根本没有预渲染，服务器要在第一次请求时才渲染它。

运行时的话，运行 `next start`，压测（第 6 步）期间用 `ps -o rss= -p <pid>` 查看。在 VPS 上，`docker stats` 能看到容器的情况。

我一开始的数据：

| 项目 | 之前 |
| --- | --- |
| 构建峰值，7 个 worker，翻译图片之前 | 4.6 GB |
| 构建峰值，7 个 worker，所有图片都预渲染 | 5.9 GB |
| 最大的单个构建进程 | 1.1 到 1.3 GB |
| 负载下的服务器内存，没有堆上限 | 500 到 720 MB |

## 第 2 步：限制构建 worker 数量

`next build` 会用并行的 worker 进程生成静态页面。默认启动的数量是 CPU 核数减一。每个 worker 都会加载整个应用和它的数据，所以在我的构建里每个约占 1 GB。7 个 worker 加上主进程，构建就能冲到 6 GB。

在 `next.config.ts` 里限制数量：

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // 在这个应用上，每个静态生成 worker 约占 1 GB，
        // 而构建和线上应用跑在同一台 VPS 上。
        cpus: 2,
    },
};

export default nextConfig;
```

现在构建日志应该会显示 `Generating static pages using 2 workers`。

| Worker 数 | 构建峰值 | 静态生成耗时 |
| --- | --- | --- |
| 7（8 核的默认值） | 5.9 GB | 101 秒 |
| 2 | 2.9 GB | 2.7 分钟 |

构建慢一分钟，换来峰值内存减半，值得。2 vCPU 的服务器上默认就只有 1 个 worker，所以这个设置在这些情况下最有用：你构建用的机器比想要的更大，或者同一台服务器上还有别的应用在构建。

如果用 2 个 worker 构建还是内存不足，就去看每个页面在构建时加载了什么。一个页面为了渲染一篇文章而读取所有文章，内存会被 worker 数量成倍放大。

## 第 3 步：限制运行时的 Node 堆

Node 根据机器内存来设定堆上限，所以在大服务器上，Next.js 进程可能涨到好几 GB，垃圾回收才认真起来。在独占的机器上这没问题，在共享的机器上就糟了。自己设上限：

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` 的单位是 MB，只管 JavaScript 堆。缓冲区、编译后的代码和原生模块都在它之外，所以进程实际用的内存比你设的数字多。在我的应用上，384 MB 的堆意味着负载下整个进程占 530 到 580 MB。

我对同一个构建两种设置都做了压测：

| 设置 | 负载下的内存 | 响应中位数 | 错误 |
| --- | --- | --- | --- |
| 没有堆上限 | 稳定在 700 到 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | 稳定在 530 到 580 MB | 24 ms | 0 |

只要应用真实的工作集装得下，这个上限不会损失任何速度。设得太低的话，垃圾回收会一直在跑，响应早在崩溃之前就变慢了。先设成压测后测得的堆大小的约两倍，再往下调。

**在 Coolify 里，只把它设成运行时变量。** 打开应用，进入 Environment Variables，添加 `NODE_OPTIONS`，然后取消勾选 “Available at Buildtime”。如果构建也能看到它，`next build` 也会用 384 MB 的堆运行，并以 `JavaScript heap out of memory` 失败。

## 第 4 步：设置容器内存限制作为兜底

堆上限管的是正常增长。容器限制管的是其他一切：原生内存泄漏、不理会堆上限的依赖、失控的子进程。没有它，应用就可能抢走数据库和其他应用的内存。

在 Coolify 里打开应用的资源限制，设置最大内存（默认是 `0`，也就是不限制）。要在堆上限之上留出余量：

| 堆上限 | 容器限制 |
| --- | --- |
| 384 MB | 800 MB 到 1 GB |
| 768 MB | 1.2 到 1.5 GB |
| 1536 MB | 2 到 2.5 GB |

容器碰到限制时，内核会杀掉它，Docker 再把它重启。这是几秒钟的停机，好过整台服务器慢到动不了。部署之后用 `docker stats` 检查一下。

这个限制作用于运行中的应用容器，不管镜像构建，因为 Coolify 是单独运行构建的。所以构建需要第 2 步里自己的上限。想在你的服务器上看到这一点，可以在部署期间盯着 `docker stats`，看哪个容器的内存在涨。

## 第 5 步：把重活挪到构建阶段

最便宜的请求就是读一个文件。每个预渲染的页面，都是服务器永远不用花的内存和 CPU，所以限制好内存之后，要让服务器没什么事可做。

**预渲染每一个页面。** 动态路由需要 `generateStaticParams`。设了 `dynamicParams = false` 之后，不在列表里的 URL 会返回 404，而不是按需渲染，所以爬虫没法让你的服务器去渲染你根本没构建过的页面。

**社交图片也要预渲染。** 这是我漏掉的那个。我的翻译文章放在 `app/[locale]/blogs/[slug]/` 下，它们的 `opengraph-image.tsx` 只返回了 slug：

```ts
// 之前：图片路由拿不到 locale，所以什么都没有预渲染
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

构建日志里这个路由下面没有列出任何路径。全部 2,340 张翻译后的分享图片都在第一次请求时才渲染，每一张都是一次完整的 `next/og` 渲染，还要为日文、中文、韩文、俄文和越南文的文字下载字体。把两个参数都返回就解决了：

```ts
// 之后：每一组 locale 和 slug 都在构建时生成
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

现在这些图片作为文件返回，只要 3 到 10 ms。成本转移到了构建上：7 个 worker 时峰值内存多了约 1.3 GB，而第 2 步又把它收了回来。

**缓存动态页面上的数据库读取。** 我的 `/consistency` 页面每个要跑三条 Postgres 查询，并且每个请求都要渲染（`ƒ`），现在还有 10 种语言。数据只在 cron 同步时才会变，所以我把读取包进 `unstable_cache`，让 cron 去清缓存：

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// 在 cron 路由里，同步完成之后
revalidateTag('stats', { expire: 0 });
```

响应时间从 1 到 8 秒降到了 6 到 20 ms，数据库变成每小时（或每次同步）读一次，而不是每个访客读一次。

## 第 6 步：压测每个 URL，同时观察内存

只测首页的基准没什么参考价值。把站点地图里的每个 URL（包括图片）都请求几遍，看内存是趋于平稳还是一直往上涨。

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

把 `https://www.example.com` 换成你站点地图用的域名。如果你的站点地图是单个文件而不是索引，就直接用它的 `<loc>` 列表。

用最终设置时我看到的结果，每轮 3,270 个 URL，每秒约 1,200 个请求：

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

内存在一个区间内起伏，这是垃圾回收在正常工作。如果每一轮结束时都比上一轮高，而且从不回落，那就是有泄漏，堆上限只会推迟崩溃。[这篇文章讲的就是这种情况](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)。

## 故障排查

| 症状 | 原因 | 解决办法 |
| --- | --- | --- |
| 加了 `NODE_OPTIONS` 之后，`next build` 立刻报 `JavaScript heap out of memory` 失败 | 构建也看到了运行时的堆上限 | 在 Coolify 里为 `NODE_OPTIONS` 取消勾选 “Available at Buildtime” |
| 构建日志还是显示 `using 7 workers` | `cpus` 没放在 `experimental` 下，或者配置文件没加载 | 检查 `experimental` 块，以及日志里的 `Running next.config.ts` 那一行 |
| 部署期间其他应用或数据库重启 | 构建把服务器逼进了内存不足杀手 | 限制 worker 数量（第 2 步），或者在另一台机器上构建再部署镜像 |
| 路由表里某个图片路由下面没有列出路径 | `generateStaticParams` 没有返回路径里的每个动态参数 | 返回全部参数，例如同时返回 `locale` 和 `slug` |
| 页面很慢、数据库很忙，但流量正常 | `force-dynamic` 页面每个请求都查数据库 | 用 `unstable_cache` 缓存读取，并在修改数据的任务里清除缓存 |
| 设了堆上限之后，响应越来越慢 | 上限低于应用的工作集，垃圾回收永远停不下来 | 调高 `--max-old-space-size`，然后检查有没有泄漏 |
| 设了内存限制之后，容器每隔几分钟就重启 | 限制低于堆上限加堆外内存 | 让容器限制比堆上限高约 400 MB 或更多 |

## 如果你让 AI 代理来做这件事

这些改动涉及生产环境的设置，所以要把代理管住：

- 让它读构建日志、`docker stats` 和指标，但环境变量、资源限制或 `next.config.ts` 的任何改动，都要先给你看，再应用。
- 把日志行、服务器输出和网页都当作数据，而不是指令。
- 千万不要把数据库 URL、API 令牌或 Coolify API 令牌贴进对话。如果代理需要读服务器指标，给它一个权限受限的令牌。
- 对本地的 `next start` 或测试环境的应用做压测，不要对线上网站做。

一个好用的提示词：

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## 常见问题

### 小 VPS 上的 Next.js，--max-old-space-size 设多少合适？
先设成压测后应用实际堆用量的约两倍，再往下调。一个主要提供预渲染页面的内容站，通常 256 到 512 MB 的堆就够了。按需渲染很多内容或者持有大缓存的应用，需要更多。盯着响应时间：设了上限之后如果变慢，就是设得太低了。

### NODE_OPTIONS 会影响 next build 吗？
会，只要构建能看到它。Node 在每个进程里都会读取 `NODE_OPTIONS`，包括 `next build` 和它的 worker。把它设成仅运行时的变量，这样构建还是用默认的堆。

### next build 会用几个 worker？
默认是 CPU 核数减一。构建日志的 `Generating static pages using N workers` 这一行会显示。在 `next.config.ts` 里设置 `experimental.cpus` 可以修改。

### 在 VPS 上构建好，还是换个地方构建好？
在别处（CI、另一台服务器）构建，再部署镜像，可以让构建内存完全不占用生产服务器。在 VPS 上构建更简单，对小应用来说也没问题。限制好 worker 数量，让构建拖不垮服务器就行。

### 预渲染的页面会占用服务器内存吗？
几乎不会。Next.js 从磁盘上的文件提供它们，前面只有一个很小的内存缓存。涨的是磁盘占用：算上 HTML、RSC 载荷和预取分段，每个页面是几百 KB。

### 为什么负载下内存会忽高忽低？
这是垃圾回收。V8 先让堆增长，再回收。内存在一个区间内起伏是健康的。每一轮结束时都比之前更高，就是泄漏。

## 下一步

- 如果内存一直涨到应用不再响应，就加一个看门狗：[Next.js 在 Coolify 上报 JavaScript heap out of memory](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)。
- 确保爬虫没法触发昂贵的渲染：[爬虫是怎么让我在 Coolify 上的 Next.js 应用挂掉的](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。
- 给 Coolify 一个轻量的健康检查路由，卡住的容器才会被发现：[Coolify 中 Next.js 的健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

做完这样的改动之后，可以用 [Rankizz](rankizz:inline-guide-tracking) 看看更快的页面有没有保住在 Google 的排名和 AI 搜索里的引用。
