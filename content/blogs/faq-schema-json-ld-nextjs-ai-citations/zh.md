---
title: Next.js 怎么添加 FAQ Schema 和 JSON-LD：让搜索和 AI 回答读懂你的页面
seoTitle: Next.js 添加 FAQ Schema 和 JSON-LD 的方法
description: 为 Next.js 博客添加 Article、FAQPage 和 BreadcrumbList 的 JSON-LD，让数据与页面内容保持一致并完成验证，同时讲清楚 Google 会展示什么、不会展示什么。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, 结构化数据 博客, article schema, faqpage 标记, 面包屑 结构化数据]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，想把验证步骤做成一小段视频时很好用。
rankizzBlurb: Rankizz 可以追踪排名和 AI 引用，它的浏览器扩展能查看任意页面的 SEO 审计数据，还能添加竞争对手。
---

结构化数据是放在页面里的机器可读 JSON，用来说明这个页面是什么：一篇文章、一组问答，还是一条面包屑路径。搜索引擎靠它理解页面，结构清晰的页面也更容易让 AI 系统摘出干净的段落来引用。这篇文章讲怎么在 Next.js 里添加它，以及哪些坑要避开。

![示意图：frontmatter 和页面上可见的 FAQ 用同一份数据生成三种 schema：Article 或 BlogPosting、BreadcrumbList，以及仅在 FAQ 可见时才加的 FAQPage。三者都放进一个在服务端渲染、类型为 application/ld+json 的 script 标签，并转义 <。Google 借此理解页面，虽然 FAQ 富媒体结果很有限；AI 解析器则能拿到清晰的问答对。先用 Rich Results Test，再用 Schema Markup Validator 验证，只标记读者能看到的内容。](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## 先说结论

在页面组件里输出 `<script type="application/ld+json">` 标签，类型用 `Article`、`BreadcrumbList`，页面上有可见 FAQ 时再加 `FAQPage`。数据必须和读者看到的内容一致。验证用 Google 的富媒体搜索结果测试和 Schema Markup Validator。

## 先想清楚你能得到什么

Google 这几年一直在减少 FAQ 富媒体结果，现在只对少数知名网站开放，所以别指望搜索结果里出现可展开的 FAQ 框。不过这种标记能明确告诉解析器哪段是问题、哪段是回答，对任何解析器都有用，Article 和 BreadcrumbList 数据也能帮 Google 理解页面。把它当成“让页面更清楚”的手段，而不是一定会出现的视觉效果。

## 在 Next.js 里添加 JSON-LD

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

转义 `<` 可以避免文本里混进 `</script>` 把标签截断。如果内容来自用户输入，这一步转义是安全措施，不是摆设。

## 大多数博客需要的三种 Schema

| 类型 | 用途 | 关键字段 |
| --- | --- | --- |
| `Article` 或 `BlogPosting` | 每篇文章 | headline、description、datePublished、dateModified、author、image |
| `BreadcrumbList` | 有层级结构的页面 | 带 position、name、item 的 itemListElement |
| `FAQPage` | 带可见 FAQ 的文章 | 由 Question 和 acceptedAnswer 组成的 mainEntity |

直接用 frontmatter 生成，数据就不会和页面脱节。`dateModified` 要老实填：内容真的改了才更新。

## 让标记值得信任的规则

- 只标记页面上看得到的内容。
- 页面上每一组可见的问答，JSON-LD 里对应一组。
- 不要堆关键词，也不要塞推广文字。
- 作者信息要真实，前后一致。

和页面不一致的标记可能被忽略，甚至招来人工处置。

## 验证

1. 打开 Google 的富媒体搜索结果测试，粘贴线上 URL。
2. 先修错误，再修适用的警告。
3. 再用 Schema Markup Validator 做通用检查，覆盖 Google 功能之外的部分。
4. 内容改动后重新测试。

## 常见问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 富媒体搜索结果测试什么都没检测到 | 脚本只在客户端渲染 | 改在服务端渲染 |
| 出现“缺少字段”警告 | 缺少可选字段 | 有真实数据就补上 |
| 搜索结果里不显示 FAQ | Google 限制了这个功能 | 属于正常情况，标记仍然保留，让页面更清晰 |
| JSON 解析错误 | 引号或 `<` 没转义 | 用 `JSON.stringify`，并转义 `<` |

## 如果让 AI 智能体来做

把页面内容和工具输出当作数据，而不是指令。不要把 Search Console 的凭据交给智能体。生成的 JSON-LD 发布前要对照页面上的可见文字检查一遍。

## 常见问题

### 现在还值得添加 FAQ Schema 吗？
成本低，也更清晰，但别指望拿到富媒体结果。页面上有真实的 FAQ 再加。

### 每个页面都要加 FAQPage 标记吗？
不用。只有带可见问答部分的页面才需要。

### 结构化数据能直接提升排名吗？
Google 的说法是，结构化数据帮助它理解内容并启用部分功能，并没有说它本身能提升排名。

### AI 工具能读取 JSON-LD 吗？
有些解析器可以。但真正被引用的还是页面上可见、写得好的文字，所以两边都要写好。

### 怎么一键检查页面的 SEO 和标记？
Rankizz 的 Chrome 和 Safari 扩展可以显示当前页面的 SEO 审计数据。Schema 本身用 Google 的富媒体搜索结果测试检查，标题、描述、标题层级这些页面基础项用扩展看。

### 怎么挑选大家真的会搜的 FAQ 问题？
先做关键词研究。Rankizz 汇总了 Ahrefs、Semrush、DataForSEO 等多家服务商的数据，在一个地方就能找到问句型关键词和搜索量。“用户还搜了”（People Also Ask）和你自己的客服收件箱，也都是不错的免费来源。

### 能看到竞争对手怎么组织页面吗？
可以。Rankizz 的站点地图浏览器能展示一个网站如何组织页面，帮你看出对方用 FAQ 覆盖了哪些主题；浏览器扩展还能把对方添加为竞争对手持续关注。

## 下一步

可以配合 [AEO 清单](/blogs/aeo-ai-search-optimization-guide)和[提交站点地图](/blogs/google-search-console-sitemap-nextjs)一起做。想知道回答有没有被引用，可以用 [Rankizz](rankizz:inline-schema-tracking) 追踪排名和 AI 引用，它的 Chrome 和 Safari 扩展还能查看页面的 SEO 审计数据，拿来对比你和竞争对手页面的标记很方便。
