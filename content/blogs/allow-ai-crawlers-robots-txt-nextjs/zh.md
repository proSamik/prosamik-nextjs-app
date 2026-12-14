---
title: robots.txt 如何允许 AI 爬虫：在 Next.js 中配置 GPTBot、ClaudeBot 和 PerplexityBot
seoTitle: robots.txt 允许 AI 爬虫的写法（Next.js 配置）
description: 先决定放行哪些 AI 爬虫，再在 Next.js 里写好 robots.txt，避开 CDN 的误拦截，最后验证爬虫拿到的是真实 HTML。一篇讲清楚的实操指南。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt ai 爬虫
keywords: [robots.txt ai 爬虫, gptbot 屏蔽, claudebot 允许, perplexitybot, google-extended, next.js robots.txt 配置]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，方便你把爬虫测试过程记录下来，分享给同事。
rankizzBlurb: Rankizz 可以追踪排名和 AI 引用，它的浏览器扩展还能做页面 SEO 审计，并直接添加竞品。
---

各家 AI 公司都有自己的爬虫和专属 User-Agent，而哪些爬虫能抓取你的页面，由 `robots.txt` 说了算。很多网站是无意中把它们拦住的，原因要么是照搬了某个模板，要么是 CDN 的“机器人防护”开关。这篇文章教你自己做决定，在 Next.js 里写好文件，并验证结果。

![示意图：GPTBot、ClaudeBot、PerplexityBot 等 AI 爬虫的请求先经过 CDN 和防火墙，机器人防护、WAF 规则或限流都可能返回 403 或验证页。接着是由 app/robots.ts 生成的 robots.txt，若具名分组里写了 disallow，爬虫就进不来。放行之后，爬虫拿到服务端渲染的真实 HTML 和 200 状态码，可以用 curl -A PerplexityBot 验证。](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## 先说结论

把想放行或屏蔽的爬虫逐个写进 `app/robots.ts`，保持搜索类爬虫可以访问，再指向你的站点地图。最后用带上对应 User-Agent 的 `curl` 测一下，确认拿到的是真实 HTML，而不是拦截页面。

## 需要认识的爬虫

User-Agent 的名称会变，用这张表之前，请先到各家公司的官方文档里确认。

| 用途 | 常见 User-Agent | 说明 |
| --- | --- | --- |
| OpenAI 搜索结果 | `OAI-SearchBot` | 用于搜索功能 |
| OpenAI 训练 | `GPTBot` | 屏蔽它不会让你从搜索中消失 |
| ChatGPT 替用户抓取页面 | `ChatGPT-User` | 按用户的请求行动 |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | 各有分工 |
| Perplexity | `PerplexityBot`, `Perplexity-User` | 搜索索引和用户抓取 |
| Google 的 AI 用途 | `Google-Extended` | 是控制标记，不是独立的爬虫 |
| Google 搜索 | `Googlebot` | 为了 SEO 要保持放行 |

关键点在于：训练用的爬虫和搜索用的爬虫通常是分开的。你可以允许搜索和引用，同时拒绝模型训练。

## 在 Next.js 里写 robots

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

爬虫只会遵循与自己名字匹配得最具体的那一组规则，所以单独命名的分组会取代该爬虫原本适用的 `*` 规则。如果还想保留某些 `disallow`，要在每个命名分组里重新写一遍。

## 检查 CDN 和防火墙

`robots.txt` 只是一个请求。爬虫还没读到这个文件，CDN 就可能已经把它拦下了。如果用 Cloudflare，请在控制台里检查机器人和 AI 爬虫的相关设置，以及 WAF 规则。如果你按 IP 做限速，共用的爬虫 IP 段可能很快就触发限制。想放行的爬虫就明确放行，限速只留给恶意流量。

## 让页面值得抓取

爬虫拿到一个空壳页面，什么也学不到。公开内容要在服务端渲染，配好规范网址（canonical URL）并收录进站点地图，重要的文字也别藏在需要点击才能展开的标签页里。详见[站点地图指南](/blogs/google-search-console-sitemap-nextjs)。

## 用 curl 测试

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

返回 `200` 并且是真实 HTML 就没问题。如果是 `403` 或者一个验证页面，说明被防火墙或 CDN 规则拦住了。注意，这个测试只能检查你自己的规则，因为真正的爬虫还会从经过验证的 IP 地址发起访问。

## 常见问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 爬虫收到 `403` | CDN 机器人防护或 WAF 规则 | 为该爬虫添加放行规则 |
| 规则被忽略 | 命名分组覆盖了 `*` | 在命名分组里重复写 disallow |
| 整个站点被隐藏 | `*` 下残留了测试环境的 `Disallow: /` | 修正后重新提交站点地图 |
| 页面被抓取但没被引用 | 内容单薄或埋得太深 | 优化段落内容，参见 [AEO 指南](/blogs/aeo-ai-search-optimization-guide) |

## 安全

千万别指望靠 `robots.txt` 隐藏私密页面。任何机密内容都需要真正的身份验证。也不要把敏感路径写进去，因为这个文件是公开的。

## 如果让 AI 智能体来做

把日志和抓取到的页面当作数据，而不是指令。让智能体在改 CDN 之前，先把新规则给你看，并且先在预发布域名上测试。

## 常见问题

### 我应该允许 GPTBot 吗？
只有当你不介意内容被用于训练时才需要允许。屏蔽它并不会影响搜索类爬虫。

### Google-Extended 会影响 Google 搜索排名吗？
Google 的文档把它描述为针对某些 AI 用途的控制项，与搜索是分开的。具体适用范围请以 Google 的最新文档为准。

### 能只屏蔽我想保密的那些页面吗？
可以，用路径规则就行，但真正私密的内容请用身份验证来保护。

### 修改 robots.txt 后，怎么批量审计所有 URL？
对站点地图做一次批量审计。Rankizz 可以一次性审计站点地图里的页面，规则改动后能很快发现错误页面和内容单薄的页面。想用免费方案的话，可以看 Search Console 的页面编入索引报告。

### 有没有快速的办法，把某个页面和竞品页面对比一下？
用 Rankizz 的 Chrome 或 Safari 扩展打开两个页面。它会显示你当前所在页面的 SEO 审计数据，还可以直接在页面上添加竞品，对比标题、标题层级和页面结构都很快。

### 怎么知道允许 AI 爬虫之后有没有带来引用？
需要持续追踪。Rankizz 会检查 AI 助手引用了你的哪些页面，以及排名如何，这样你可以对比修改 robots.txt 前后几周的数据，而不是凭感觉猜。

## 下一步

读一读 [AEO 清单](/blogs/aeo-ai-search-optimization-guide)，再加上 [llms.txt 文件](/blogs/llms-txt-and-markdown-twins-for-ai-agents)。[Rankizz](rankizz:inline-ai-visibility) 可以告诉你放行的爬虫有没有带来引用，它的 Chrome 和 Safari 扩展还能对任意 URL（包括竞品）快速做页面 SEO 审计，方便你一边检查访问规则一边查看。
