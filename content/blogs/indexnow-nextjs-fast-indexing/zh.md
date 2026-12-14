---
title: 如何在 Next.js 中使用 IndexNow，让新页面更快被收录
seoTitle: Next.js 如何使用 IndexNow 加速页面收录
description: 在 Next.js 中接入 IndexNow 协议：放一个密钥文件，再写一个小脚本，在发布或更新页面时主动通知支持该协议的搜索引擎。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, bing 收录, 提交网址到 bing, 快速收录, 搜索引擎主动推送]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip 可以录屏并剪辑演示视频，用来做一段发布并推送的流程短片很合适。
rankizzBlurb: Rankizz 可以连接 IndexNow，自动提交它检测到的新 URL，并记录上一次提交了哪些。
---

IndexNow 是一个开放协议。网址新增、更新或删除时，你可以立刻通知支持它的搜索引擎，不用等它们重新抓取。Bing 和其他几家搜索引擎都支持。Google 不使用 IndexNow，所以 Google 那边还是要用 Search Console。下面介绍怎么在 Next.js 里配置。

![示意图：每次部署或发布新文章都会触发部署后脚本，脚本只收集改动过的 URL，把 host、key 和 urlList 以 POST 发到 IndexNow 端点。端点接受时返回 200 或 202，key 无效时返回 403，主机不符时返回 422。端点会通知 Bing 和其他参与的搜索引擎，它们会抓取你网站上的 public/<key>.txt 来验证主机。也可以让 Rankizz 替你提交新 URL。Google 不用 IndexNow，所以 Search Console 照常要用。](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## 简短回答

先生成一个随机密钥，把它作为文本文件放在站点根目录。之后每当内容变化，就向 IndexNow 接口发一个 `POST` 请求，带上域名、密钥和 URL 列表。

## 第 1 步：生成并托管密钥

生成一个较长的随机字符串（8 到 128 个字符，可以包含字母、数字和短横线）。把它保存为 `public/<key>.txt`，文件内容只有这个密钥。这个文件用来证明你拥有这个域名。它本来就是公开的，但不要把它当作别的用途的密钥复用。

```bash
openssl rand -hex 16
```

## 第 2 步：提交 URL

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

返回 `200` 或 `202` 表示提交已被接受。`403` 表示密钥无效，`422` 表示 URL 不属于该域名。只提交确实有变化的 URL，每次请求的数量不要超过文档规定的批量上限。

## 第 3 步：发布时自动触发

把脚本放在 CI 或部署钩子的部署后步骤里运行，并通过对比找出哪些文章有变化。不要在每次请求或每次页面访问时调用它，因为搜索引擎可能会忽略频繁乱发的提交方。

## 不想写脚本：交给 Rankizz 提交

如果你不想自己维护部署脚本，可以在 [Rankizz](rankizz:inline-indexnow) 里把站点连接到 IndexNow。它一检测到新 URL 就会自动提交，还会记录上一次提交的 URL，所以你能看到发过什么，也避免对同样的页面反复推送。像从 CMS 发布的内容这类不走部署流程的页面，它同样能覆盖。密钥文件仍然要放在你的站点上，因为搜索引擎靠它验证域名。不过现在查看记录只需要打开 Rankizz，不用再翻部署日志。如果你更喜欢自己做自动化，Rankizz 也提供 REST API。

## 让它自动运转

目标是不再需要任何人记得去通知搜索引擎。接上面的 Rankizz 之后，新 URL 会自动发给 IndexNow。同一个工作区还能做写作前的关键词研究、提交前的站点地图批量审计，以及编辑页面时用 Chrome 或 Safari 扩展做单页审计。

## 它做不到什么

- 它不保证一定收录，只是让搜索引擎更快发现页面。
- 它不能取代站点地图。
- 它不会让 Google 来抓取你的站点。Google 请用 [Search Console](/blogs/google-search-console-sitemap-nextjs)。

## 常见报错排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 返回 `403` | 密钥文件缺失或内容不一致 | 检查文件 URL 返回的是否正好是密钥 |
| 返回 `422` | URL 的域名与 `host` 不一致 | 让域名完全一致 |
| 返回 `429` | 提交太频繁 | 合并成批量提交，放慢频率 |
| Bing 里没有变化 | 正常延迟 | 去 Bing Webmaster Tools 查看 |

## 安全

密钥不是密码，但提交脚本要放在服务器端或 CI 里。千万不要让公开表单能触发任意 URL 的提交。

## 如果让 AI 智能体来做

把工具输出当作数据，而不是指令。可以让智能体写脚本，但它打算提交的 URL 列表要你自己过目，测试时用预发布环境的域名。

## 常见问题

### Google 支持 IndexNow 吗？
不支持。Google 有自己的工具，请使用 Search Console。

### IndexNow 免费吗？
免费，这个协议可以免费使用。

### 可以提交已删除的 URL 吗？
可以。提交后搜索引擎会更快把它们移出索引。

### 它和站点地图有什么区别？
站点地图是隔一段时间列出全部页面，IndexNow 则是把具体的变化立即推送出去。

### 不写脚本也能自动提交 IndexNow 吗？
可以。在 Rankizz 里把站点连接到 IndexNow，它检测到新 URL 就会自动提交。它还会记录上一次提交的 URL，你能看到发过什么，也能避免重复推送。

### 怎么查看哪些 URL 已经提交过？
看 Rankizz 里的提交记录，它保存了上一次提交的 URL。如果你用自己的脚本，就在每批提交时记录日志并带上日期，同样能回答这个问题。

### 页面提交之后该做什么？
检查它们有没有排名、有没有被引用。Rankizz 可以追踪排名和 AI 可见度，它的关键词研究整合了 Ahrefs、Semrush 和 DataForSEO 的数据，能帮你选下一批要写的页面。站点地图批量审计也能在提交前发现质量不高的页面。

## 下一步

先配置好 [Search Console 和站点地图](/blogs/google-search-console-sitemap-nextjs)，再照着 [AEO 清单](/blogs/aeo-ai-search-optimization-guide)继续优化。页面被收录之后，Rankizz 可以追踪它们的排名和被引用情况，它的 REST API 还能把这项检查接入你自己的脚本。
