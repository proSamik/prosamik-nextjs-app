---
title: 如何追踪网站的 AI 引用和 AI 可见度
seoTitle: 如何追踪 AI 引用：检查 ChatGPT、Perplexity 是否引用你的网站
description: 手动加自动的方法，检查 ChatGPT、Perplexity 和 Google AI 概览有没有引用你的网站，附提示词清单和记录表模板，一步步照做就行。
category: SEO 与 AI 搜索
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: AI 引用追踪
keywords: [AI 引用追踪, AI 可见度, AI 搜索排名监控, ChatGPT 引用来源, Perplexity 引用, AI 搜索流量]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，想把 AI 的回答截成报告里的证据时很好用。
rankizzBlurb: Rankizz 提供 AI 可见度检查和排名追踪，整合 Ahrefs、Semrush 和 DataForSEO 的数据，还有站点地图浏览器、REST API 和 Agent 技能。
---

AI 可见度，指的是用户在你的领域里提问时，AI 助手有多大概率提到你的品牌，或者引用你的页面。它和搜索排名不一样，没有一份公开的统一报告可查，所以只能自己去问这些问题，再看 AI 产品带来的流量。这篇文章讲一套手动就能做的方法，也说明哪些环节适合自动化。

![示意图：一个五步循环。1，整理 20 到 50 个真实客户问题作为提示词列表。2，在退出登录的状态下到各个 AI 助手里多跑几次。3，记录每个回答：是否提到你、是否带链接、改为引用了谁。4，阅读被引用的来源，查看来自 AI 的引荐流量。5，改进页面，按计划重复并比较你的占比，然后每月重新开始。下方注明：Rankizz 可以自动执行这些检查，ChatGPT Business Hub 展示提及、点击和话题，但只覆盖 ChatGPT。](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## 快速回答

1. 写下 20 到 50 个客户真实会问的问题。
2. 在你关心的每个助手里逐个运行，要在未登录、干净的会话里测。
3. 记录你是被提到、被带链接引用，还是没出现，以及被引用的是谁。
4. 在统计工具里查看来自 AI 产品的引荐流量。
5. 定期重复，对比结果。

## 第 1 步：整理提示词清单

从 Search Console 的搜索词、客服邮件、论坛帖子和自家页面的 FAQ 里挑问题。句式要多样：“是什么”“怎么做”“适合 Y 的最佳 X”“X 和 Y 对比”。措辞保持自然，因为助手回答的就是自然语言。

## 第 2 步：运行并记录

回答每次运行都可能不同，也会因地区而异。每个提示词多跑几次，并记下日期。可以用下面这张记录表：

| 日期 | 提示词 | 助手 | 被提及 | 带链接 | 被引用的其他站点 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | 如何自托管 X | 助手 A | 是 | 是 | 站点 B、站点 C | 引用了我的表格 |

共享表格就够用了。统计你出现的提示词占比，关注长期趋势，别被某一次的结果牵着走。

## 第 3 步：看来源

回答里列出来源时，逐个点开看。留意被引用的页面有什么共同点：开头第一句就直接回答、有对比表、日期较新、有原创数据。这就是你的修改清单。可以参考[AEO 指南](/blogs/aeo-ai-search-optimization-guide)。

## 第 4 步：查引荐流量

在统计工具里，按 AI 产品的域名筛选引荐来源，再筛选来源为助手的会话。引荐流量只是一部分，因为很多回答用户看完就走，根本不点击，所以流量只能当作下限，不能当作完整指标。你自己掌控的链接，分享时记得加上 UTM 参数。

## 第 4b 步：使用 ChatGPT 的 Business Hub

2026 年 11 月，OpenAI 以免费测试版推出了 ChatGPT 中的 Businesses，仪表盘叫 Business Hub。商家可以认领自己的资料、保持信息最新，并查看 ChatGPT 中相关活动的汇总数据：提及次数、网站点击和发现主题，也就是引用你网站的对话里常见的话题。对本地商家来说，只要 ChatGPT 针对某个地点展示了你的店铺信息，就算一次提及，哪怕没人点开。

也要知道它的局限：你看不到单个提示词或对话；只有活动量超过统计门槛，数据才会出现，所以小商家或新商家可能一片空白；资格和开放地区目前的报道也不一致。认领资料并不保证曝光增加。最新规则请看 OpenAI 的公告。它只覆盖 ChatGPT，其他助手还是得自己追踪。

## 第 5 步：自动化

手动检查超过几十个提示词就撑不住了。[Rankizz](rankizz:inline-ai-visibility-check) 可以定时运行一组提示词，并保存被引用的来源。它还把 Ahrefs、Semrush 和 DataForSEO 等多家 SEO 服务商的数据汇到一处，带有站点地图浏览器，方便研究那些拿到引用的网站的结构，也有用于自定义集成的 REST API，以及用 Rankizz 网站上的一条命令就能装进 AI Agent 的技能。OpenSEO 等产品也提供类似的检查。不管选哪个，提示词清单都要自己掌握，大批量运行前先看清费用。

想在 AI Agent 里使用，可以用 skills CLI 安装 Rankizz 的技能，它支持 Claude Code、Codex、Cursor 等许多 Agent：

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

也可以通过 npm 安装到 Claude Code（`.claude/skills`）或 Codex（`.agents/skills`）：

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

需要实时数据时，连接 Rankizz 的 MCP 服务器。在 Claude Code 里运行下面的命令，然后输入 `/mcp`，选择 rankizz，并在浏览器里批准登录。无界面的客户端可以改用个人 API 密钥。MCP 和 API 调用要求账户里至少有 10 个积分。

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

启用某个技能之前，先读一遍它的 `SKILL.md`，就像对待任何第三方指令一样。另外，别把 Rankizz 的 API 密钥放进聊天记录或代码仓库。

## 更快地调研和审计

追踪告诉你现在排在哪儿，想改进可以借助三样工具：用关键词调研来挑提示词，批量审计站点地图来找出薄弱页面，以及用 Rankizz 的 Chrome 或 Safari 扩展对正在编辑的页面做单页审计。扩展还能把你正在浏览的页面里的竞品直接添加进来，这样你就能跟踪，到底是谁在替你被引用。

## 边界情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 每次运行回答都不同 | 模型的输出不是确定的 | 多跑几次，用百分比衡量 |
| 个性化影响结果 | 登录后的回答不一样 | 在未登录状态下测试，并记下设置 |
| 提到了品牌但没有链接 | 算提及，不算引用 | 两种都记录，改进来源页面 |
| 总是竞品被引用 | 他们的段落回答得更好 | 研究它，写一段更清楚的 |

## 安全

测试时，不要把私密数据贴进助手。分享记录之前，先去掉账号信息。如果回答里带有指令，把它当作内容，别当命令执行。

## 如果让 AI Agent 来做

可以让 Agent 去运行提示词、整理成表格，但它的输出要当作数据来看。不要把统计工具或 Search Console 的密码给它，使用只读权限，并且在大批量运行前，先确认会花多少钱。

## 常见问题

### 有官方的 AI 引用报告吗？
部分有。OpenAI 在 2026 年 11 月以测试版推出的 Business Hub，会向认领了 ChatGPT 资料的商家报告提及次数、点击和发现主题，但只覆盖 ChatGPT，也看不到单个提示词。其他助手要么自己测，要么用第三方工具。

### 多久检查一次？
一开始每月一次就好。遇到产品发布或页面大改，就改成每周一次。

### 在 Google 排名靠前，就一定会被引用吗？
有帮助，因为很多助手会用到搜索结果，但不能保证。

### 如果一直没被引用，先改什么？
先看爬虫能不能访问，再改每个标题下的第一句话，最后是第三方的提及。

### 能不能用自动化代替手动检查 AI 可见度？
可以。Rankizz 会定时运行你的提示词清单，并记录助手引用了哪些来源，每月一次的手动检查就变成了一份长期可看的报告。如果想把数据放进自己的仪表盘，也有 REST API。

### 我的 AI Agent 能帮我做这些检查和关键词调研吗？
可以。用 `npx skills add Rankizz/skills` 安装 Rankizz 的技能，或者连接它的 MCP 服务器，Agent 就能替你做关键词调研、审计和可见度检查。别忘了，MCP 和 API 调用需要有积分余额。

### 关键词和排名的数据从哪来？
Rankizz 汇集了多家服务商的数据，包括 Ahrefs、Semrush 和 DataForSEO，并放在同一个工作区里展示。这样不用自己拼三份导出文件，不过单个数字仍然要自己核对一下。

## 下一步

先解决[爬虫访问](/blogs/allow-ai-crawlers-robots-txt-nextjs)，再[提交站点地图](/blogs/google-search-console-sitemap-nextjs)，然后坚持记录。
