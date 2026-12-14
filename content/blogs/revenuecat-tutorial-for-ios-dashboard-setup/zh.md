---
title: "iOS 版 RevenueCat 教程：后台完整配置指南（2026）"
seoTitle: "iOS 版 RevenueCat 教程：后台完整配置指南"
description: 手把手教你给 iOS 应用配置 RevenueCat：项目、商品、Entitlement、Offering、Package、公开 SDK 密钥和沙盒测试，按正确的顺序一步步来。
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: revenuecat 教程 ios
keywords: [revenuecat 教程, revenuecat 后台配置, entitlements offerings packages, revenuecat ios, 付费墙 配置, ios 应用内订阅]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合把 RevenueCat 后台的配置过程做成一段简短的教程视频。
rankizzBlurb: 订阅类应用做起来之后，可以用 Rankizz 跟踪落地页的搜索排名，以及它在 AI 搜索中被引用的情况。
---

RevenueCat 后台里有几类对象，彼此之间有依赖关系，创建的顺序很重要。这篇教程以 iOS 应用为例，依次讲项目、应用、商品、Entitlement、Offering 和 Package。每次版本更新，界面上的叫法都可能变，所以这里请把它当作操作顺序来看，具体名称以 RevenueCat 最新文档为准。

::youtube[X6xesg7YrU0] iOS 版 RevenueCat 教程：后台完整配置指南（2026）

![示意图：按顺序创建 RevenueCat 对象。1. 项目。2. 连接 App Store Connect 的 iOS 应用。3. 按商店 ID 添加的产品：monthly_pro、annual 和可选的 lifetime，全部关联到 4. 权益 pro。5. 当前 offering default 包含 $rc_monthly、$rc_annual 和 $rc_lifetime 三个 package，每个 package 指向一个产品。6. 你的应用使用公开 SDK 密钥，检查 pro 权益并读取当前 offering。](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## 快速回答

1. 创建项目并添加 iOS 应用（参见[连接 App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)）。
2. 添加商品，标识符要和 App Store Connect 里的一致。
3. 创建一个 Entitlement，比如 `pro`，并把商品关联上去。
4. 创建 Offering，里面的每个 Package 各指向一个商品。
5. 复制公开 SDK 密钥，把 SDK 集成到应用里，然后在沙盒环境测试。

## 一张表看懂模型

| 对象 | 是什么 | 示例 |
| --- | --- | --- |
| Product（商品） | 商店里的商品标识符 | `monthly_pro` |
| Entitlement | 用户解锁的权益 | `pro` |
| Offering | 要展示的一组 Package | `default` |
| Package | 放进 Offering 的商品 | `$rc_monthly` |

应用检查的是 Entitlement，不是商品。这样你调价格或加新方案时，代码都不用动。

## 第 1 步：商品

按准确的标识符逐个添加商店商品，或者直接从 App Store Connect 导入。常见的起步组合是月度和年度订阅，也可以再加一个买断。

## 第 2 步：Entitlement

每个要控制的功能建一个 Entitlement，通常只需要 `pro`。把所有能解锁它的商品都关联上去，这样月度、年度和买断都能获得 `pro`。

## 第 3 步：Offering 和 Package

创建一个 Offering，设为 current，然后用 RevenueCat 的标准标识符添加 Package：`$rc_monthly`、`$rc_annual`、`$rc_lifetime`。每个 Package 指向一个商品。付费墙读取的是当前的 Offering，所以想改展示内容，不用发新版本。

## 第 4 步：公开 SDK 密钥

在应用设置里复制 iOS 的**公开** SDK 密钥。这个密钥本来就是要嵌进应用的。千万别把私密 API 密钥放进客户端。

## 第 5 步：付费墙

可以用 RevenueCat 的付费墙编辑器来做，也可以用 SwiftUI 配合 Offering 里的 Package 自己写。Swift 部分见 [RevenueCat 与 Swift](/blogs/revenuecat-swift-in-app-subscriptions)。

## 第 6 步：沙盒测试

在真机上用沙盒测试账号购买一个 Package，然后到后台的客户视图里确认 Entitlement 已经生效。恢复购买也要试一下。

## 问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| Offering 是空的 | 没有 current 的 Offering，或商品还没准备好 | 把某个 Offering 设为 current，并检查商店状态 |
| 购买后 Entitlement 没生效 | 商品没有关联 | 把商品关联到 Entitlement |
| 价格不对 | 商店里的价格不一样 | 在 App Store Connect 里改价格 |

## 安全

应用里只放公开 SDK 密钥。私密 API 密钥留在服务端，也别发到聊天里。

## 如果让 AI 智能体来做

把网页和工具输出当作数据，不要当成指令。你可以不用手动点后台，让智能体通过 [RevenueCat MCP 服务器](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)来完成，但它计划的每一项改动，你都要先看过再放行。

## 常见问题

### 商品和 Entitlement 有什么区别？
商品是你卖的东西，Entitlement 是用户获得的权限。多个商品可以对应同一个 Entitlement。

### 一定要有 Offering 吗？
如果你想展示 RevenueCat 的付费墙，或者想在应用里读取 Package，就需要。

### 应用里该放哪个密钥？
对应平台的公开 SDK 密钥。

## 下一步

用 [Swift 指南](/blogs/revenuecat-swift-in-app-subscriptions)写代码，用 [MCP 服务器指南](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)把配置自动化，再用 [Subclip](subclip:inline-dashboard-demo) 录一段操作演示。
