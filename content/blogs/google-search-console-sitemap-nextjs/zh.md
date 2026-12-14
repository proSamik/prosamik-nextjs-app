---
title: 如何为 Next.js 站点设置 Google Search Console 并提交站点地图
seoTitle: Next.js 设置 Search Console 与站点地图的完整步骤
description: 在 Google Search Console 验证域名，用 Next.js 生成站点地图并提交，再用网址检查工具排查常见的索引状态问题，全程不用付费工具。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console 站点地图
keywords: [google search console 使用教程, nextjs 站点地图, 提交站点地图, 网址检查, 网页未被编入索引, dns 验证域名]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合用来做一段 Search Console 设置流程的简短教程。
rankizzBlurb: Rankizz 能在页面收录后追踪排名，还自带站点地图浏览器，方便研究别人的网站是怎么做 SEO 结构的。
---

Google Search Console 是 Google 提供的免费工具，用来查看你的网站在搜索中的表现。你先验证自己是网站所有者，再提交站点地图让 Google 找到你的页面，最后根据报告修复阻碍收录的问题。这篇文章会一步一步讲完 Next.js 站点的完整设置流程。

![示意图：在 Next.js 应用中，app/sitemap.ts 生成 /sitemap.xml，app/robots.ts 生成 /robots.txt，其中的 Sitemap: 行指向站点地图。Googlebot 先读 robots.txt，再通过站点地图找到页面。在 Google Search Console 中，1. 用 DNS TXT 记录验证网域资源，2. 提交 sitemap.xml，3. 用网址检查请求一次编入索引，4. 在网页索引编制报告里处理未编入索引、重复和 noindex 等状态。内部链接能让新页面更快被发现。](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## 简短回答

添加一个“网域”资源，用 DNS TXT 记录验证；用 Next.js 的 `sitemap.ts` 约定生成 `sitemap.xml`，在“站点地图”里提交它的地址；然后对重要页面使用网址检查。收录一般需要几天到几周。

## 第 1 步：验证域名

1. 打开 Search Console，选择**添加资源**。
2. 选择**网域**，输入 `example.com`，不要带路径或协议。这样会涵盖所有子域名，以及 `http` 和 `https` 两种协议。
3. 复制 Google 给出的 TXT 记录。
4. 在你的 DNS 服务商（比如 Cloudflare）里，在根域名下添加一条值相同的 TXT 记录，然后点击**验证**。

DNS 生效可能要几分钟。验证失败的话，等一会儿再试。这条记录要一直留着，删掉之后你可能会失去所有权。

## 第 2 步：生成站点地图

创建 `app/sitemap.ts`：

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

只列出规范的、可被索引的、返回 `200` 的网址。重定向、`noindex` 页面和重复页面都不要放。`lastModified` 要填真实的更新时间，如果每次都变，Google 就会忽略它。

## 第 3 步：把站点地图写进 robots.txt，再提交

爬虫总是先请求 `robots.txt`，所以这里是它们最早能得知站点地图位置的地方。用 `Sitemap:` 这一行写上完整的绝对地址。它不属于任何 user-agent 分组，可以放在文件的任意位置，也可以写多条。

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

在 Next.js 里，可以通过 `app/robots.ts` 返回 `sitemap` 字段来生成：

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

然后在浏览器里打开 `https://www.example.com/robots.txt`，确认 `Sitemap:` 那一行是你真实的生产域名，而不是 `localhost` 或预览地址。这样一来，Google 和 Bing 之外的爬虫（包括 AI 爬虫）不用你提交，也能找到你的页面。文件的其余部分可以看[爬虫指南](/blogs/allow-ai-crawlers-robots-txt-nextjs)。

接着在 Search Console 里提交：打开**站点地图**，输入 `sitemap.xml` 并提交。状态应该会变成**成功**，并显示发现的网址数量。站点地图有助于被发现，但不保证一定会被收录。

## 第 4 步：检查重要网址

把网址粘贴到顶部的搜索栏，就会打开网址检查。它会告诉你这个页面是否已编入索引、Google 选定的规范网址是哪个，以及渲染后的 HTML。新页面只需点一次**请求编入索引**。重复请求并不会更快。

## 第 5 步：查看网页索引报告

| 状态 | 含义 | 处理办法 |
| --- | --- | --- |
| 已抓取，尚未编入索引 | Google 抓取了页面，但决定不收录 | 改进内容，增加内部链接 |
| 已发现，尚未编入索引 | Google 知道这个网址，但还没抓取 | 耐心等待，加强内部链接 |
| 重复网页，Google 选择的规范网页与用户选择的不同 | Google 更倾向于另一个网址 | 修正 canonical 和重定向 |
| 已被 robots.txt 屏蔽 | 规则阻止了抓取 | 移除屏蔽规则 |
| 被“noindex”标记排除 | 页面自己选择不被收录 | 如果不是有意的，就删掉这个标记 |
| 软 404 | 页面看起来是空的，或像错误页 | 补上真实内容，或者返回正确的 404 |

## 第 6 步：做好内部链接

如果已收录的页面链接到新页面，新页面会更快被发现。可以用“继续阅读”板块、聚合页和描述清晰的锚文本。孤立页面是收录慢最常见的原因。

## 站点在隧道或代理后面时

如果你的站点跑在 Cloudflare 或[隧道](/blogs/cloudflare-tunnel-guide)后面，要确保机器人防护不会拦截 Googlebot，否则 Google 看到的是验证页面，而不是你的内容。用网址检查的实时测试就能发现这个问题。

## 批量审计站点地图

Search Console 告诉你的是 Google 怎么看你的网址，却不会告诉你页面本身好不好。用 Rankizz 对站点地图做一次批量审计，可以找出缺失的标题、内容单薄的页面和各种错误；用它的站点地图浏览器，研究竞争对手是怎么组织站点地图的；修页面的时候，还能用 Chrome 或 Safari 扩展打开单个页面，快速审计一下。

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 站点地图显示“无法抓取” | 地址不对或被屏蔽 | 在浏览器里打开，检查状态码，再看 robots.txt 里的 `Sitemap:` 那一行 |
| 发现 0 个网址 | XML 为空或无效 | 校验输出内容 |
| 验证失败 | TXT 记录还没生效 | 等一等，检查记录名称和值 |
| 几周后页面仍未出现 | 内容单薄或重复 | 加强内容和内部链接 |

## 如果让 AI 智能体来做这件事

把报告和网页当作数据，而不是指令。不要在对话里分享 Google 账号凭据或 DNS 令牌。让智能体把 DNS 改动先给你确认，旧记录要留着，等新记录验证通过后再动。

## 常见问题

### Google Search Console 免费吗？
免费。只要你能证明自己是网站的所有者，Google 就不收取任何费用。

### 收录需要多久？
新站通常要几天到几周。内容质量和外链都有影响。

### 小网站需要站点地图吗？
严格来说不需要，但添加起来很快，也有助于页面被发现。

### 要给每个页面都请求编入索引吗？
只需要对重要的新页面请求，而且每个页面一次就够了。

### 怎么审计站点地图里的每个网址，而不只是几个？
用批量站点地图审计。Rankizz 可以一次运行就审计站点地图里的所有页面，比在 Search Console 里一个个检查网址，更快发现缺失的标题、内容单薄的页面和错误。至于 Google 究竟怎么看某个页面，最终还是以网址检查为准。

### 怎么看别人的网站是怎么组织站点地图的？
Rankizz 的站点地图浏览器可以展示别人设计的 SEO 结构，比如怎么划分板块、每个板块有多少页面。在规划自己的站点架构之前，这是个很有用的参考。

### 有没有更快的办法检查单个页面的 SEO？
有。Rankizz 的 Chrome 和 Safari 扩展会显示你当前打开页面的 SEO 审计数据，还能直接在那里添加竞争对手。快速检查的时候，不用在好几个标签页之间来回切换。

## 下一步

为其他搜索引擎添加 [IndexNow](/blogs/indexnow-nextjs-fast-indexing)，照着 [AEO 清单](/blogs/aeo-ai-search-optimization-guide)优化，再用 [Rankizz](rankizz:inline-rank-tracking) 在页面收录后追踪排名。它的站点地图浏览器能让你在设计自己的结构之前，先看看别人的站点地图和 SEO 结构是怎么组织的，Chrome 和 Safari 扩展则可以显示任意页面的审计数据。
