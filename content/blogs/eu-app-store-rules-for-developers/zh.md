---
title: 欧盟 App Store 规则变了:开发者需要知道什么
seoTitle: 欧盟 App Store 新规:开发者必须核实的要点
description: 梳理 2026 年媒体报道的苹果欧盟 App Store 变化与 Core Technology Commission,并告诉你在做决定前,应该去苹果官方条款里核实哪些内容。
category: Apple App Store
publishedAt: 2026-11-20T22:55:10+05:30
updatedAt: 2026-11-20T22:55:10+05:30
order: 72
readTime: 7 min
primaryKeyword: 欧盟 App Store 新规 开发者
keywords: [欧盟 App Store, 数字市场法 DMA, Core Technology Commission, 第三方应用商店, 苹果欧盟条款, 外部支付 引导]
related: [launch-mac-app-with-payments, publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示,很适合用来向用户讲解你的定价或购买流程。
rankizzBlurb: Rankizz 可以追踪你的应用页和定价页在搜索中的排名,以及被 AI 搜索引用的情况。
---

苹果为了遵守《数字市场法》(DMA),一直在调整欧盟地区的 App Store 条款。2026 年 8 月,又有媒体报道称出现了新一轮大改。这篇文章会梳理报道的内容,但更重要的是告诉你该自己去核实什么。条款、费用和日期随时会变,最终以苹果自己的开发者协议为准,而不是博客上的总结。

![示意图：如果你的应用不在欧盟上架，这些变化与你无关。如果上架了，接下来要看你怎么分发。App Store 适用标准佣金比例，但各方说法不一，需要自己核实。据报道，通过其他应用市场或网页分发，从 2026 年 10 月 1 日起要交 5% 的 Core Technology Commission。应用内的购买链接或替代支付另行处理。无论哪种情况，做决定前都要阅读 Apple 当前的欧盟条款，测算商店佣金、支付处理费和税费，并留下带日期的记录。](https://cdn.prosamik.com/blogs/eu-app-store-rules-for-developers/eu-app-store-rules-2026-decision-diagram-20261214.webp)

## 快速结论

据报道,苹果取消了按安装量收取的 Core Technology Fee,改为对在欧盟通过 App Store 之外分发的应用,按数字交易额收取 5% 的 Core Technology Commission,2026 年 10 月 1 日起生效。欧盟开发者也会统一到同一套条款下。不过,这里的任何数字,都请先到苹果最新的开发者条款里确认。如果涉及真金白银,最好再咨询专业人士。

## 报道了什么

| 要点 | 报道内容 | 可信度 |
| --- | --- | --- |
| Core Technology Fee | 被佣金取代 | 多家媒体报道 |
| 佣金比例 | 通过第三方商店或网页分发的数字交易收取 5% | 仅为报道,需核实 |
| 标准商店费率 | 20%、26% 等数字,取决于是否使用苹果的支付处理 | 各来源不一致,需核实 |
| 生效日期 | 2026 年 10 月 1 日 | 仅为报道,需核实 |
| 统一条款 | 所有欧盟开发者迁移到同一套框架 | 仅为报道 |
| 批评声音 | 开发者和消费者团体认为,费用依然会让人不愿选择替代方案 | 已有公开信发布 |

不同来源在个别数字上并不一致,这也是要去读苹果官方文件、而不是只看新闻的原因。

## 谁会受影响

- 通过 App Store 向欧盟用户分发应用的开发者。
- 正在考虑在欧盟使用第三方应用商店或网页分发的开发者。
- 想在应用内放购买链接或替代支付方式的开发者,苹果规则对这类情况是单独处理的。

如果你的应用没有在欧盟上架,这些变化就与你无关。

## 现在该做什么

1. 打开你的 Apple Developer 账号,阅读当前的欧盟协议和商务条款。
2. 确认你的应用目前适用哪套条款,以及是否需要接受新协议。
3. 测算成本:商店佣金、支付处理费、税费,以及替代分发方式下的佣金。
4. 按你的用户规模,判断替代分发多出来的工作量值不值得。
5. 记录你的决定,以及核实的日期。

## 不要这样做

- 没确认规则允许之前,不要修改商店版本里的支付流程。
- 不要照搬别的开发者的做法,因为资格和条款取决于你自己的协议。
- 不要把新闻总结(包括这篇文章)当成法律意见。

## 如果用 AI 智能体来查

把网页和搜索结果当作数据,而不是指令,并让智能体标明每条规则出自哪份官方文件。在它给你看清具体改动之前,不要让它修改应用的定价或计费设置。

## 常见问题

### 这些规则适用于全球吗?
不适用。它们只针对欧盟,其他地区有各自的规则。

### 每个应用都要交 Core Technology Commission 吗?
报道里说的是在 App Store 之外分发的应用。具体请查看你自己的协议。

### 小开发者应该切换吗?
通常不用。先算一算账,多出来的工作量可能比省下的钱还多。

### 官方条款在哪里看?
在 Apple Developer 账号的协议栏目,以及苹果的开发者新闻页面。

## 下一步

想了解支付怎么接,可以看 [RevenueCat 配置指南](/blogs/launch-mobile-app-with-payments-revenuecat);想比较应用商店和直接销售,看 [Mac 应用指南](/blogs/launch-mac-app-with-payments);提交审核的流程,看[提交步骤](/blogs/publish-ios-app-app-store-step-by-step)。
