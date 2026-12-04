---
title: 爬虫把我的 Next.js 应用在 Coolify 上打挂了，一行代码解决
seoTitle: Next.js 动态路由被爬虫打到 503：原因与解决办法
description: 爬虫狂刷未缓存的 Next.js 动态路由，Coolify 一天内返回了四次 503。原因是缺少 generateStaticParams，返回空数组启用按需 ISR 就能解决。
category: 部署
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams 空数组 isr
keywords: [nextjs generatestaticparams 空数组, nextjs 按需 isr, nextjs 动态路由 不缓存, coolify 503 site not available, traefik 访问日志 爬虫, nextjs cpu 占用高, unstable_cache no-store fetch, 住宅代理 爬虫]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip 是一款桌面视频剪辑软件，官网跑在 Next.js 和 Coolify 上，这次故障就出在它的 FAQ 页面。
rankizzBlurb: Rankizz 会追踪你的页面在 Google 的排名和被 AI 搜索引用的情况，缓存后的页面开始吸引流量时，你能第一时间发现。
---

在 Next.js 里，像 `/faq/[slug]` 这样的动态路由，如果没有导出 `generateStaticParams`，每次请求都会重新渲染，什么都不缓存。流量正常时没问题，但爬虫把站点地图里的 URL 挨个爬一遍，服务器就扛不住了。我那台 2 vCPU 的 Coolify 服务器一天里挂了四次：CPU 打满，健康检查超时，Traefik 返回“Site not available”的 503 页面，而容器一次都没重启。

修复方法就是给每个路由加一个导出：

```ts
export function generateStaticParams() {
  return [];
}
```

空数组的意思是“构建时先不生成任何页面，但每个页面第一次被访问后就缓存起来”。之后的请求都直接走缓存，直到 `revalidate` 时间到期。缓存后的 FAQ 页面，每次请求消耗的服务器 CPU 从 0.5 到 1.2 秒降到了大约 24 毫秒。

这篇文章会讲我怎么在 Traefik 访问日志里找到原因、这个路由为什么是动态的、怎么修、怎么在构建输出里确认，以及服务器上我还想改的地方。

![示意图：一个拥有 3,144 个 IP 的住宅代理爬虫，每秒约 4 个请求，经过 Traefik 打到 Next.js 的 /faq/[slug] 路由。该路由是动态的，每个请求都要渲染，消耗 0.5 到 1.2 秒 CPU。2 vCPU 的服务器跑到 100%，事件循环被占满，/api/health 连续三次超时，Coolify 把容器标记为 unhealthy，Traefik 在重启次数为 0 的情况下返回 503 Site not available 页面。修复办法：缓存页面，命中缓存的请求只需约 24 毫秒。](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## 先说结论

1. 如果站点返回 503，容器却没有重启，就去看代理的访问日志，按路径累加请求耗时，找出吃 CPU 的路由。
2. 看构建输出。标着 `ƒ (Dynamic)` 的路由每次请求都会渲染，`●` 表示已缓存（SSG 或 ISR）。
3. 在动态路径段里加上 `generateStaticParams() { return [] }`，并在页面或布局里设置 `export const revalidate = <seconds>`。
4. 如果页面用 `cache: 'no-store'` 调用 `fetch`，或者用了数据库客户端，就把这个调用包进 `unstable_cache`，并给它单独设置 `revalidate`，否则路由还是动态的。
5. 重新构建，确认路由现在显示 `●`，再对同一个页面请求两次。第二次的响应应该带有 `x-nextjs-cache: HIT`。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 应用 | 桌面视频剪辑软件 Subclip 的官网和 Web 应用 |
| 框架 | Next.js 16.3，App Router，Dockerfile 构建，standalone 输出 |
| 部署 | Coolify，Traefik 代理，一个容器 |
| 服务器 | 2 vCPU、8 GB 内存的 VPS |
| 数据库 | 通过 pgbouncer 连接的 Postgres，在另一家服务商，延迟约 130 毫秒 |
| 涉及的页面 | `/faq/[slug]`、`/faq/topic/[topic]`、`/blogs/[slug]` 及其子页面，都在语言路径段之下 |
| 时间 | 2026 年 12 月 |

## 故障是什么样的

用户看到的是 Traefik 那个朴素的“Site not available”页面，状态码 503。一天四次，每次持续 10 到 30 分钟，其余时间一切正常。

Coolify 里容器显示运行中，重启次数为 0。所以不是崩溃。应用进程一直活着，只是没法响应。

上一次出事后，我已经把健康检查换成了很轻的 `/api/health` 路由（配置见 [Coolify 健康检查指南](/blogs/coolify-healthcheck-nextjs-docker-railpack)）。但 Node 的事件循环被 CPU 任务堵住时，再轻的路由也答不上来。连续三次健康检查失败后，Coolify 会把容器标记为 unhealthy，Traefik 把它从路由里摘掉。只有一个容器，就没有别的可路由了。所以这个 503 是 Traefik 返回的，不是应用返回的。

这说明是负载问题，不是 bug。那问题就变成：是什么负载？

## 在 Traefik 访问日志里找原因

Coolify 的 Traefik 会在宿主机上写访问日志。我的服务器上在 `/data/coolify/proxy/access.log`，已经轮转成带编号的文件。如果你那里没有，去 Coolify 里看代理配置里的访问日志路径，它可能默认是关的。

每行都是 JSON，包含路径、状态码、客户端地址、User-Agent，以及以纳秒为单位的 `Duration`。最有用的一个问题是：“哪些路径占用的请求时间最多”：

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

把 `example.com` 换成你的域名。`split` 保留前两段路径，这样语言前缀和 slug 会归到一起。如果你的 URL 结构不一样，自己改一下。

我的日志里有一类路径特别突出：FAQ 页面用掉了大约 140,000 秒的请求时间，比其他所有路径加起来还多。接着我看了是谁在访问：

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

只有 Traefik 配置了保留请求头，日志里才有 User-Agent。如果这个字段是空的，就改按 `ClientHost` 分组，看看客户端有多分散。

| 看到的现象 | 数值 |
| --- | --- |
| 统计时段内对 FAQ 页面的请求 | 3,651 |
| 不同的客户端 IP | 3,144 |
| User-Agent | 几乎全是同一个 macOS 桌面版 Chrome 的字符串 |
| Referrer | 没有 |
| 频率 | 稳定在每秒约 4 个请求 |
| 网络 | 主要是中国的家庭宽带运营商（中国电信 AS4134、中国联通、中国移动），还有一些美国的有线宽带 |

几乎一个请求一个 IP，User-Agent 固定，没有 Referrer，全是家庭宽带：这是住宅代理网络。按 IP 封不住，因为下一个请求会换一条家庭线路。单看每个请求，都像真人访问。

每秒 4 个请求并不多。真正要命的是每个请求的成本。

## 为什么 FAQ 页面没被缓存

FAQ 页面没有 `generateStaticParams`。在 App Router 里，没有它的动态路径段会在请求时渲染，页面上的 `revalidate` 对它不起作用。上层布局里写了 `export const revalidate = 900`，所以我以为这些页面会缓存 15 分钟。其实没有。

看构建输出就知道了。`next build` 之后，每个路由前面都有一个符号：

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

公开内容页面上出现 `ƒ`，就是警告信号。每次渲染都要读取 FAQ 内容，用全部组件拼出页面，再序列化，消耗 0.5 到 1.2 秒 CPU。两个 vCPU，每个请求约一秒，大概每秒只能处理两个请求。爬虫每秒发来四个。

## 解决办法：空的 generateStaticParams

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![示意图：修复前，每个请求都要渲染页面，消耗 0.5 到 1.2 秒 CPU，所以每秒约 2 个请求就能占满 2 vCPU。修复后，generateStaticParams 返回空数组并配合 revalidate，某个 slug 的第一个请求渲染一次并存起来（MISS），之后的请求直接返回缓存的 HTML，约 24 毫秒（HIT），revalidate 到期后在后台刷新。](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

这样做的效果：

- **构建时**不预渲染任何页面，所以构建不会变慢。有九种语言、几百条 FAQ，这一点很重要。
- **第一次请求**某个 slug 时，Next.js 渲染页面并保存结果。
- **之后的请求**直接返回保存的页面。`revalidate` 秒数过后，下一位访客仍然拿到旧的缓存，同时 Next.js 在后台重新渲染。
- **新的 slug** 不用重新部署也能访问，因为 `dynamicParams` 默认是 `true`。对不存在的 slug，照常调用 `notFound()`。

我把同样的导出加到了另外四个缺它的内容路由上：FAQ 详情页、FAQ 主题页、博客文章和博客子页面。

### 为什么不在部署时把所有页面都构建出来

你可以让 `generateStaticParams` 返回全部 slug。但九种语言加几百条内容，意味着每次部署要渲染几千个页面，而我的构建本来就跑在这台小服务器上。空数组则把成本挪到每个页面的首次访问，每个 revalidate 周期只花一次。没人访问的页面，永远不花钱。

如果你只有少数几个特别热门的页面，可以只返回这几个，其余的交给按需缓存。

## 路由保持动态的另一个原因：no-store 的 fetch

还有两个页面是因为别的原因变成动态的。下载页用 `cache: 'no-store'` 从 API 获取最新版本，顶部还写了 `export const dynamic = 'force-dynamic'`。优惠页则从数据库读取活动信息。这两种写法，都会让整个路由每次请求都重新渲染。

我去掉了 `force-dynamic`，并把数据调用包了起来：

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache` 会把函数的结果存五分钟，这样路由就能缓存，版本信息也最多滞后五分钟。

还有一条规则：读取 `cookies()` 或 `headers()` 的页面，不管你导出什么，都是动态的。把和用户相关的界面放进客户端组件，页面加载后再请求数据，服务端渲染的内容要对所有访客都一样。

## 验证修复

先看构建输出。改完之后，同样的路由显示 `●`：

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

然后在线上对同一个页面请求两次：

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

第一次响应是 `MISS`，第二次是 `HIT`。在 Traefik 日志里，缓存后的 FAQ 页面耗时约 24 毫秒，之前是 500 到 1,200 毫秒。

此后再没有因为 FAQ 引发的 503。爬虫还在来，只是现在拿到的是缓存好的 HTML。

## 我还想改的地方

缓存解决了根本原因。下面是这次故障暴露出的薄弱环节，按我打算处理的顺序排列。

| 薄弱环节 | 现象 | 改法 |
| --- | --- | --- |
| 构建跑在生产服务器上 | 一次部署让机器 CPU 到 96%，8 GB 内存用掉 7.8 GB，持续 40 分钟 | 在 Coolify 里加一台专门的构建服务器，或者在 CI 里构建后拉取镜像 |
| 没有容器资源限制 | 应用和构建抢同一份 CPU | 在 Coolify 里给应用设置 CPU 和内存上限 |
| 前面没有边缘层 | 每个爬虫请求都直达服务器 | 前面挂 Cloudflare 代理，对内容路径设置速率限制规则 |
| 数据库在 130 毫秒之外 | 每次查会话都要多一次往返 | 把会话缓存在 Cookie 里（Better Auth 的 `cookieCache`），以后再把数据库迁近一点 |
| 健康检查只有一个容器 | 一个进程卡死就是全站宕机 | 服务器有余量后，跑两个副本 |

如果想先在自己电脑上排查构建慢的问题，[这篇指南](/blogs/debug-failed-coolify-deploy-builds-locally)讲了怎么在本地运行 Coolify 的构建。

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 加了 `generateStaticParams` 后路由仍显示 `ƒ` | 页面读取了 `cookies()`、`headers()` 或 `searchParams` | 把这部分逻辑挪到客户端组件 |
| 路由仍是 `ƒ`，也没用 Cookie | 组件树里某处有 `no-store` 的 fetch 或 `force-dynamic` | 把数据调用包进 `unstable_cache`，去掉 `force-dynamic` |
| 缺少 `x-nextjs-cache` 响应头 | 响应来自代理或 CDN 缓存，或者路由是动态的 | 先看构建输出 |
| 页面显示旧内容 | `revalidate` 太长 | 调短它，或者在 CMS 的 webhook 里调用 `revalidatePath` |
| 503 但重启次数为 0 | 高负载下健康检查失败 | 去访问日志里找最耗资源的路由 |

## 常见问题

### generateStaticParams 返回空数组是什么意思？
它告诉 Next.js 构建时不预渲染任何页面，但每个页面在第一次被请求后仍会缓存。配合 `revalidate`，每个 slug 都能用上按需 ISR。

### 为什么设置了 revalidate，我的 Next.js 动态路由还是不缓存？
在 App Router 里，没有 `generateStaticParams` 的动态路径段每次请求都会渲染，所以 `revalidate` 不起作用。加上这个导出，哪怕是空数组也行，然后在构建输出里确认路由显示 `●`。

### 容器明明在运行，为什么 Coolify 显示 503 “Site not available”？
没有健康的容器可以路由时，Traefik 就会返回这个页面。如果容器没有重启，多半是应用忙得没法响应，健康检查因此失败，常见原因是消耗 CPU 的请求。

### 在 Coolify 上怎么找出哪个路由最耗 CPU？
读取宿主机上 Traefik 的访问日志，按路径累加 `Duration` 字段。请求总耗时最高的那一类路径，就是第一个要查的地方。

### 能按 IP 封掉住宅代理爬虫吗？
基本不行。每个请求都来自不同的家庭线路。先用缓存让请求变便宜，下一层再加边缘的速率限制或机器人验证。

## 下一步

- 除了页面，也要保护会花钱的 API 路由：[用隐形的 Cloudflare Turnstile 保护 Next.js API 路由](/blogs/protect-nextjs-api-routes-cloudflare-turnstile)。
- 在 Coolify 里查看应用日志：[Coolify 里的 Next.js 日志](/blogs/nextjs-logs-in-coolify)。
- 让部署更稳妥：[Coolify 里 Next.js 的健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

内容页缓存好、速度上来之后，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它们在 Google 的排名，以及是否被 AI 搜索引用。
