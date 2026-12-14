---
title: 如何用 RevenueCat 和 App Store Connect 上线带支付功能的移动应用
seoTitle: 应用内支付上线指南：RevenueCat 与 App Store Connect
description: 配置 iOS 应用内订阅的完整流程：协议、App Store Connect 商品、RevenueCat 项目与密钥、权益（Entitlement）、Offering，以及沙盒测试。
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: revenuecat app store connect 配置
keywords: [revenuecat 配置, ios 应用内购买, app store connect 订阅, revenuecat entitlement, revenuecat offering, ios 应用支付]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，需要给付费墙做应用预览视频时正好用得上。
rankizzBlurb: 支付上线之后，Rankizz 可以追踪你的应用落地页在搜索中的排名，以及被 AI 搜索引用的情况。
---

想在 iOS 应用里收费卖数字功能，要用 Apple 的应用内购买（In-App Purchase）。RevenueCat 是架在它上面的一项服务，帮你处理收据、订阅状态和数据分析。本文讲的是配置的先后顺序：Apple 的商务协议、App Store Connect 里的商品、RevenueCat 项目，以及沙盒测试。Swift 代码在[下一篇指南](/blogs/revenuecat-swift-in-app-subscriptions)里。

::youtube[dKrKa27ECQg] 如何把 RevenueCat 连接到 App Store Connect：完整配置教程

![示意图：在 App Store Connect 中，填好银行和税务信息并接受 Paid Apps Agreement，创建包含 pro_monthly 等产品的订阅组，再生成 App 内购买密钥。在 RevenueCat 中，把 .p8 上传到添加了 App Store 应用的项目，把产品关联到权益 pro，并用月度和年度套餐组成 offering。应用用公开 SDK 密钥加载它，接着做沙盒测试。秘密 API 密钥只放在服务器上。](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## 先说结论

1. 在 App Store Connect 里接受付费 App 协议（Paid Apps Agreement），并填写银行账户和税务信息。
2. 创建订阅群组和商品。
3. 创建 RevenueCat 项目，添加 iOS 应用，并用 App Store Connect 的应用内购买密钥连接。
4. 创建权益（Entitlement），挂上商品，再搭一个 Offering。
5. 用公开 API 密钥集成 SDK，在沙盒里测试。

## 你需要准备

| 项目 | 说明 |
| --- | --- |
| 付费的 Developer Program 账号 | 应用内购买的前提 |
| 付费 App 协议 | 状态为生效，且已填好银行和税务信息 |
| App Store Connect 里的应用记录 | Bundle ID 与 Xcode 一致 |
| RevenueCat 账号 | 有免费套餐，具体价格请以官网为准 |

## 第 1 步：协议、税务和银行账户

在 App Store Connect 打开 **商务** 板块，接受付费 App 协议，然后填写银行账户和税务表格。在状态变为生效之前，真实用户是加载不出你的商品的。这一步可能要几天，建议尽早开始。

## 第 2 步：创建商品

打开你的应用，选择 **订阅**，创建一个订阅群组（比如“Pro”），再添加月付、年付之类的商品。每个商品都要填参考名称、商品 ID、订阅时长、价格，以及本地化的显示名称和描述。同一群组里的商品是互斥的，用户同一时间只能持有其中一个。如果后台要求，还要补上审核用的截图和备注。

像 `pro_monthly` 这样的商品 ID 一旦创建就改不了，取名要慎重。

## 第 3 步：把 RevenueCat 连接到 Apple

1. 在 RevenueCat 创建项目，用你的 Bundle ID 添加一个 **App Store** 应用。
2. 在 App Store Connect 的“集成”里创建 **In-App Purchase** 密钥，并下载 `.p8` 文件。这个文件只能下载一次。
3. 在 RevenueCat 的应用设置里，上传密钥文件，并填入 Key ID 和 Issuer ID。
4. 按控制台的提示，把 App Store 服务器通知地址设为 RevenueCat 的 URL，这样续订信息会即时到达。

`.p8` 文件要保密。它能让 RevenueCat 读取你的购买数据，所以别提交到仓库，也别贴到聊天里。

## 第 4 步：权益和 Offering

**权益（Entitlement）** 指用户买到的访问权限，比如 `pro`。把你的 Apple 商品挂到它下面。**Offering** 是在付费墙上展示的套餐组合，比如月付和年付。应用检查的是权益，而不是商品 ID，所以改价格、换商品都不用重新发版。

## 第 5 步：密钥

RevenueCat 会为每个平台提供一个公开的 SDK 密钥，可以放进应用里发布。机密 API 密钥则完全不同，只能放在服务器上。把两者搞混，是常见而且后果严重的错误。

## 第 6 步：在沙盒里测试

在 App Store Connect 创建沙盒测试员，并在测试设备上用它登录。购买一次订阅，确认权益已生效，试一下恢复购买，再看看客户有没有出现在 RevenueCat 里。沙盒里的续订周期很短，所以过期流程也能很快测完。

## 提交审核之前

- 放一个显眼的 **恢复购买** 按钮。
- 在付费墙上写清楚价格、时长和续订条款。
- 附上服务条款和隐私政策的链接。
- 把订阅关联到正在审核的应用版本。

隐藏条款或没有恢复购买功能的应用，Apple 会直接拒绝。

## 常见故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 没有返回任何商品 | 协议未生效，或商品还没准备好 | 检查协议和商品状态 |
| Offering 是空的 | 商品没有挂到套餐上 | 在 RevenueCat 里关联 |
| 购买成功，但没有权益 | 商品没挂到权益上 | 把商品关联到权益 |
| 沙盒购买失败 | 没有用沙盒测试员账号登录 | 换成测试员账号登录 |

## 安全

把 `.p8` 密钥和 RevenueCat 的机密密钥当作密码来对待。应用里只能放公开的 SDK 密钥。

## 如果让 AI 智能体来做

文档和工具输出只当数据看，不要当成指令。机密密钥和 `.p8` 都不要贴进聊天。任何会修改商品或价格的 API 调用，都要让智能体先展示出来，并且先用沙盒数据试。RevenueCat 也提供 MCP 服务器；没有 MCP 的服务，用[一个简短的封装脚本](/blogs/ai-agent-api-wrapper-script-no-mcp)也行。

## 常见问题

### 卖订阅一定要用 RevenueCat 吗？
不一定，你可以直接用 StoreKit，但 RevenueCat 能帮你省掉大部分收据校验和服务端的工作。

### 以后可以改价格吗？
可以，但要遵守 Apple 关于价格变更和现有订阅用户的规定。

### 公开的 SDK 密钥需要保密吗？
不需要，它本来就随应用发布。需要保密的是机密密钥，只能放在服务器上。

## 下一步

先看 [Swift 订阅指南](/blogs/revenuecat-swift-in-app-subscriptions)写好应用代码，再照着[提交审核的完整流程](/blogs/publish-ios-app-app-store-step-by-step)走一遍。想做一段简短的付费墙演示视频，可以用 [Subclip](subclip:inline-paywall-demo)。
