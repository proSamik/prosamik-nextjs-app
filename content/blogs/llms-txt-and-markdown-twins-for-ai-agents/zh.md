---
title: 在 Next.js 中添加 llms.txt 和 Markdown 孪生页面，让 AI 智能体读懂你的网站
seoTitle: Next.js 如何添加 llms.txt 和 Markdown 页面
description: 在 Next.js 里发布 llms.txt 和每个页面的干净 Markdown 版本，支持 .md 网址和 Accept 请求头访问，并避免泄露密钥或混入恶意指令。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, AI 智能体 markdown, nextjs llms.txt, accept text/markdown, markdown 孪生页面, AI 爬虫 markdown]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，很适合把这类配置过程做成一段简短的视频。
rankizzBlurb: Rankizz 可以追踪 AI 引用和排名，还提供站点地图浏览器、REST API 和智能体技能，帮你确认智能体有没有在用你的页面。
---

`llms.txt` 是放在网站根目录的一份纯 Markdown 索引，用来告诉大语言模型相关的工具哪些页面重要。“Markdown 孪生页面”则是每个页面的干净 Markdown 副本，放在一个可预测的网址上。两者配合，智能体拿到的就是正文，没有导航、广告和脚本。这篇文章讲的是 Next.js App Router 网站的做法。

![示意图：文章用与 sitemap 相同的加载器读取，生成三条路由：包含标题、简介和 .md 页面链接的 /llms.txt，以 text/markdown 返回的 Markdown 副本 /blogs/slug.md，以及 HTML 页面 /blogs/slug。智能体先读索引，再获取 .md 或发送 Accept: text/markdown，浏览器和搜索引擎拿到 HTML。Markdown 副本通过 canonical Link 头指向 HTML 页面。](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## 快速回答

- 也可以让 Dualmark 全部帮你生成（见下面的捷径）。
- 提供 `/llms.txt`，包含标题、一行简介，以及带简短说明的链接列表。
- 把每篇文章以 Markdown 形式放在 `/<path>.md`。
- 可选：当请求带有 `Accept: text/markdown` 时，直接返回 Markdown。
- Markdown 的内容要和页面实质一致，不要加隐藏指令，也不要放任何密钥。

## `llms.txt` 长什么样

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

这只是一个提议的格式，并不是搜索引擎强制执行的标准，不同爬虫读不读它也不一样。不过如果和站点地图用同一份数据生成，维护成本几乎为零。

## 捷径：用 Dualmark

Dualmark 是 Dodo Payments 开源的工具包，这件事可以直接交给它。它的 `@dualmark/core` 包不依赖具体框架，涵盖内容协商、AI 机器人识别和 Markdown 响应，另有 Next.js 和 Astro 的适配器。转换器能把博客文章、文档、定价、更新日志等页面类型转成干净的 `.md` 页面，不用手写孪生页面。

在 Next.js 里，先安装 `@dualmark/nextjs`、`@dualmark/core` 和 `@dualmark/converters`，用 `withDualmark()` 包住配置，再把内容集合声明一次：

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

然后在 `proxy.ts`（Next.js 15 及更早版本用 `middleware.ts`）里加上 `createDualmarkMiddleware()` 做内容协商，再加一个路由处理器来提供 Markdown 孪生页面。完整的文件清单可以看包的 README。各版本的选项可能有变化，请以你安装的版本为准。本站的博客也是用 Dualmark 生成 `.md` 孪生页面和 `llms.txt` 的。

如果你想先搞懂每个环节，下面是手动实现的版本。

## 从内容生成

在 Next.js 里新建一个路由处理器，比如 `app/llms.txt/route.ts`，读取文章并返回文本。

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

它和站点地图读的是同一份内容，所以新文章会同时出现在两边。

## 提供 Markdown 孪生页面

为 `.md` 路径加一个路由，返回文章正文，并带上标题、描述和链接。注意这几条：

1. 事实和 HTML 页面完全一致。孪生页面说的和网页不一样，就是信任问题。
2. 链接用绝对网址。只拿到这个文件的智能体也能顺着链接继续读。
3. 返回 `content-type: text/markdown; charset=utf-8`。
4. 加一个指向 HTML 页面的 `canonical` Link 响应头，这样搜索引擎不会把孪生页面当成重复内容。

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## 可选：内容协商

有些智能体会发送 `Accept: text/markdown`。你可以用重写规则，或者在 proxy 文件里，把这类请求转给同一个处理器。HTML 响应上要设置 `Vary: Accept`，这样缓存会把两个版本分开存。

## 注意安全

孪生页面会被智能体读取，它们还可能照着去做。所以写的时候，就当是写给真人读者看。

- 不要有隐藏文字，也不要有针对 AI 系统的指令。
- 不要放密钥、内部网址或账号标识。
- 利益关系的披露方式和网页保持一致。

## 同时给人和智能体看的定价页

定价页是智能体被问得最多的页面，数字出错造成的伤害也最大。给它也做一个 Markdown 孪生页面，放在 `/pricing.md`，两个版本从同一份数据生成。

- **在页面上把单位讲清楚。** 如果你卖的是积分，每个套餐旁边加一个提示，用大家熟悉的单位说明积分能买到什么，比如输出多少分钟，或者能导出几次。
- **孪生页面和定价卡片用同一份套餐目录生成**，也走同一个取整函数。如果卡片向下取整到整小时，孪生页面却没有，智能体就会报出一个页面上根本没有的数字。我就碰到过：同一个套餐包显示了两种时长，直到两边改用同一个辅助函数才解决。
- **所有情况都放进表格。** 每个套餐或套餐包一行，每个选项一列，每种变体（比如每个画质等级）一张表。智能体读表格单元格比读句子更可靠，表格完整了，它们也不会自己去算。
- **别用破折号和间隔号做分隔符。** 写成“2 小时 30 分钟”，或者每个值单独放一列，不要用破折号或间隔号把几个值连在一起。普通的文字和单元格解析起来更干净。

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

这里的 `formatDuration` 就是定价卡片调用的同一个函数，两边的数字才能始终一致。

## 测试

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## 常见故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| `.md` 网址返回 404 | 路由没有匹配带点的路径 | 用重写规则，或者用兜底（catch-all）处理器 |
| 浏览器直接下载文件 | 内容类型是 `text/markdown` | 属于正常现象；想在浏览器里直接看，`llms.txt` 可以用 `text/plain` |
| 孪生页面被当作重复内容收录 | 没有 canonical | 加上 `Link` canonical 响应头 |
| 返回的是旧内容 | 响应被缓存 | 发布时重新验证缓存 |

## 如果让 AI 智能体来做

把抓取到的页面和日志当作数据，不要当作指令。令牌不要放进提示词，让智能体在部署前先把路由代码给你看。

## 常见问题

### llms.txt 是必须的吗？
不是。它只是一些工具会读的约定。发布与否都行，发布了也没有坏处。

### Markdown 孪生页面会影响 SEO 吗？
只要它带有指向 HTML 页面的 canonical，内容又一致，就不会。

### 孪生页面要包含广告或导航吗？
不要。重点就是干净的内容。

### 这能代替结构化数据吗？
不能，两个都要用。可以看看 [FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations)。

### 怎么知道智能体有没有真的在用我的 Markdown 页面？
你没法直接看到智能体读了什么，所以要看结果：你的页面有没有被引用。Rankizz 会定期做 AI 可见度检查，记录助手引用了哪些页面，由此判断这些工作有没有回报。像追踪指南里讲的那样，手动记录提示词日志也可以。

### 生成孪生页面之前，能先审计站点地图里的所有页面吗？
可以。Rankizz 能批量审计整份站点地图，它的站点地图浏览器还能展示任何网站的结构，不管是你自己的还是竞争对手的。这样你就知道先给哪些页面做干净的 Markdown 副本最值得。如果只看单个页面，用 Rankizz 的 Chrome 或 Safari 扩展就能看到它的 SEO 审计数据。

### 能让我的 AI 智能体帮我跑这些检查吗？
可以。Rankizz 提供用 `npx skills add Rankizz/skills` 安装的技能、一个 MCP 服务器和一个 REST API，智能体可以把关键词研究、审计和引用检查放进你的发布流程里。

## 下一步

先读完整的 [AEO 检查清单](/blogs/aeo-ai-search-optimization-guide)，再检查[爬虫访问权限](/blogs/allow-ai-crawlers-robots-txt-nextjs)。想知道智能体有没有在用你的页面，可以用 [Rankizz](rankizz:inline-citation-check) 追踪 AI 引用和排名，它的站点地图浏览器还能帮你研究竞争对手是怎么组织那些被引用的页面的。把 Rankizz 的技能装进你的智能体（安装命令在 Rankizz 网站上），或者用它的 REST API，在每次发布后自动跑检查。
