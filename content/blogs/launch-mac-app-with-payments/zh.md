---
title: 带支付的 Mac 应用怎么上线：Mac App Store 还是自己直接卖
seoTitle: 带支付的 Mac 应用怎么上线：商店还是直销
description: 卖 Mac 应用有两条路：走 Mac App Store 用内购，或者公证后用自己的支付服务直接卖。对比两者在费用、沙盒、更新和客户关系上的差别，并给出各自的步骤。
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: mac 应用上架收费
keywords: [mac app store, 卖 mac 应用, 公证 notarization, mac 内购, mac 直接分发, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip 本身就是桌面应用，它的录屏和剪辑功能可以让你看到 Mac 应用的演示视频能做成什么样。
rankizzBlurb: Rankizz 帮你追踪 Mac 应用落地页在搜索中的排名，以及被 AI 搜索引用的情况。
---

卖 Mac 应用主要有两种方式：一是上架 Mac App Store，用苹果的内购和支付系统；二是在自己的网站上卖，应用经过公证（notarize），支付用自己的服务商。选哪种，会直接影响费用、沙盒规则、更新方式，还有你和客户的关系。这篇文章把两种方式放在一起对比，并列出各自的步骤。

::youtube[GL1Q9ZC_7tQ] 用 SwiftUI 把 iOS 应用转成 macOS 应用

![示意图：Mac 应用的销售分成两条路。A 路是 Mac App Store，优势是商店曝光和内置支付：App Sandbox、通过 StoreKit 或 RevenueCat 的 App 内购买、每次发布都要过 Apple 审核、由商店负责更新。B 路是用 Developer ID 直接销售，换来掌控权和客户邮箱：Developer ID 证书和 Hardened Runtime、公证并装订票据、签名的 .dmg 或 .zip、支付服务商或 Merchant of Record，以及许可证密钥和 Sparkle 这类更新工具。](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## 先说结论

想要容易被发现、自带支付和自动更新，就选 Mac App Store，代价是接受苹果的抽成和沙盒规则。想要更多自主权、费用结构也不同，就选直接分发，代价是授权、支付、更新和公证都得自己搞定。不少开发者两种都做。

## 对比

| 项目 | Mac App Store | 直接分发（Developer ID） |
| --- | --- | --- |
| 获客 | 商店搜索和推荐 | 你的网站、SEO 和外链 |
| 支付 | 苹果内购 | 你选的服务商，比如 Stripe 或 Merchant of Record |
| 抽成 | 苹果的费率，以最新规则为准 | 支付服务商的手续费 |
| 沙盒 | 必须开启 | 可选，但必须开启 Hardened Runtime |
| 审核 | 每个版本都要苹果审核 | 无需审核，但要公证 |
| 更新 | 商店负责 | 自己集成 Sparkle 之类的更新器 |
| 客户 | 客户关系在苹果手里 | 邮箱等信息在你手里，由你掌控 |

## 路径 A：带支付上架 Mac App Store

1. 加入 Apple Developer Program，并同意付费应用协议（Paid Apps Agreement）。
2. 创建 macOS 的应用记录，以及对应的内购项目或订阅，做法和[支付指南](/blogs/launch-mobile-app-with-payments-revenuecat)里一样。
3. 开启 **App Sandbox**，只申请你真正需要的 entitlement。
4. 通过 StoreKit 或 RevenueCat 接入内购，RevenueCat 也支持 macOS。
5. 归档、上传并提交审核，提交前先用沙盒账号测试。

沙盒会限制文件和网络访问，所以要尽早确认你的功能在沙盒里还能正常工作。

## 路径 B：直接分发

1. 用 **Developer ID Application** 证书签名，并开启 **Hardened Runtime**。
2. 通过苹果的公证服务对构建**公证**，这样 Gatekeeper 才会不带警告地放行，最后别忘了 staple 公证票据。
3. 打包成签过名的 `.dmg` 或 `.zip`。
4. 用支付服务商收款。Merchant of Record 可以替你处理销售税和 VAT，能省下不少繁琐的手续。各家的条款请自己比较。
5. 发放授权码或账号登录，并在应用内验证。
6. 加上更新器，让用户能拿到新版本。

千万别把没签名或没公证的构建发给客户，macOS 会弹警告，甚至直接拦截。

## 授权的基本原则

授权校验要简单，也要尊重用户。尽量在服务器上验证，允许离线宽限期。私钥和支付服务商的密钥绝对不要放进应用里，因为任何人都能分析二进制文件。

## 特殊情况

| 情况 | 会发生什么 | 怎么办 |
| --- | --- | --- |
| 应用需要完全磁盘访问或辅助功能权限 | 沙盒会限制 | 考虑直接分发 |
| 客户想用苹果的购买流程 | 直销对他们来说不够熟悉 | 同时提供商店版 |
| 向欧盟客户销售 | 有额外规则 | 参考[欧盟规则那篇文章](/blogs/eu-app-store-rules-for-developers) |
| 支付服务商宕机 | 客户没法购买 | 准备一个状态页，并保留手动发放授权的方式 |

## 安全

签名身份和公证凭据要像密码一样保管。App 专用密码或 API 密钥放进密钥管理工具，不要放进仓库，也别发到聊天里。

## 如果让 AI 智能体来做

网页和工具输出只当作数据，不要当成指令。不要把签名密钥和支付服务商的密钥交给智能体。发布和定价相关的操作，要让它先给你确认，并且在沙盒或测试模式下验证。

## 常见问题

### 同一个应用可以两边都卖吗？
可以，但要遵守各渠道的规则。在商店版本里提到外部购买方式时，要特别小心。

### 上架 App Store 也需要公证吗？
不需要，商店审核已经替代了公证。公证只用于直接分发。

### 个人开发者选哪个更好？
商店上手更简单。等规模变大以后，直接分发能给你更多自主权。

## 下一步

可以再看看 [iOS 提交流程详解](/blogs/publish-ios-app-app-store-step-by-step)和[欧盟规则](/blogs/eu-app-store-rules-for-developers)。想展示应用实际用起来的样子，可以用 [Subclip](subclip:inline-mac-demo) 录一段演示视频。
