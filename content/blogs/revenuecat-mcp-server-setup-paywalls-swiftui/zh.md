---
title: RevenueCat MCP Server 配置教程：用 AI Agent 在 SwiftUI 中搭建付费墙
seoTitle: RevenueCat MCP Server 配置教程与 SwiftUI 付费墙
description: 安装 RevenueCat MCP Server 或 AI Toolkit，让 Agent 创建产品、权益、Offering 和 Package，再把付费墙安全接入 SwiftUI。附完整操作顺序与安全守则。
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp server
keywords: [revenuecat mcp server, revenuecat ai toolkit, revenuecat 付费墙 swiftui, revenuecat agent 创建产品, claude code revenuecat, mcp 订阅]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合把 Agent 从头到尾配置 RevenueCat 的过程录下来。
rankizzBlurb: Rankizz 同样提供 MCP Server 和 REST API，你的 Agent 可以像处理订阅一样处理你的 SEO 数据。
---

RevenueCat 有官方的 MCP Server。接上之后，AI Agent 能帮你创建项目、产品、权益（entitlement）、Offering 和 Package，还能协助把付费墙接进 SwiftUI，不用你在后台一页页点。这篇文章讲怎么安装、该让 Agent 做什么、操作的先后顺序，以及避免 Agent 误改线上价格的安全守则。RevenueCat 更新工具很频繁，请以你的 MCP 客户端显示的工具列表为准，同时查看最新的 RevenueCat 文档。

![示意图：装了 AI Toolkit 插件，或手动添加了 MCP 服务器的 AI 智能体，通过 OAuth 或最小权限的 API v2 密钥连接到 mcp.revenuecat.ai/mcp 上的 RevenueCat MCP 服务器，服务器再对你的 RevenueCat 项目调用工具。智能体 1. 先读取，2. 规划改动，3. 每次创建、更新或删除都由你批准。写入按依赖顺序进行：iOS 应用、产品、权益 pro、带 package 的 offering default，最后是一个未发布的付费墙。之后把公开 SDK 密钥放进 SwiftUI，在沙盒中测试。](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## 快速回答

1. 在 Agent 里安装 RevenueCat AI Toolkit 插件，或者手动添加 MCP Server。
2. 用 OAuth 登录；客户端不支持 OAuth 的话，改用权限受限的 API v2 密钥。
3. 先让 Agent 读取你的项目，再制定修改计划。
4. 批准它按正确顺序创建产品、权益、Offering 和 Package。
5. 把公开 SDK Key 和 Offering 接入 SwiftUI，然后在沙盒环境测试。

## MCP Server 能做什么

服务部署在云端，地址是 `https://mcp.revenuecat.ai/mcp`。根据 RevenueCat 的文档，它提供的工具涵盖项目、应用、产品、权益、Offering 和 Package、付费墙、商店侧的产品状态（App Store Connect 和 Google Play 里的价格与上架情况），以及图表、实验等分析功能。读取类工具只获取数据；写入类工具会创建、修改或删除配置，具体能看到哪些工具取决于你的账号权限。

## 方式一：AI Toolkit 插件（推荐）

插件会同时安装 MCP Server 和一组 skill。skill 相当于操作手册，告诉 Agent 正确的执行顺序。Claude Code 的安装命令如下：

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat 也提供了 Cursor、OpenAI Codex 和 Gemini CLI 的插件。装好后请新开一个 Agent 会话，这样工具和 skill 才会加载，然后按提示完成认证。

## 方式二：手动添加 Server

如果你的环境不支持插件，只添加 Server 就行：

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

然后用你的 RevenueCat 账号通过 OAuth 认证。客户端不支持 OAuth 时，RevenueCat 也接受把 API v2 密钥当作 Bearer Token。请专门创建一个密钥，权限只开够用的最小范围，放进环境变量，千万别贴到聊天里。

## 第 1 步：先读取，再写入

先发一个不可能改动任何东西的提示词：

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## 第 2 步：按正确顺序创建商品目录

RevenueCat 里的对象是相互依赖的：产品对应权益，Package 指向产品，Offering 包含 Package。靠谱的 Agent 会按这个顺序创建。先让它出计划：

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

订阅产品必须先在 App Store Connect 中建好，因为 RevenueCat 引用的是商店里的产品标识符。Agent 可以查看商店状态，但创建商店产品和签署协议还得你自己在 App Store Connect 里完成。请先按 [App Store Connect 配置指南](/blogs/how-to-connect-revenuecat-to-app-store-connect)把两边连起来。

## 第 3 步：付费墙

RevenueCat 的文档介绍了用付费墙工具由 AI 辅助生成付费墙。生成的是未发布的付费墙，在关联到 Offering 之前，你可以先在后台检查。务必预览一遍，核对价格文案和法律链接，发布这一步要自己来。

## 第 4 步：接入 SwiftUI

把公开 SDK Key 交给 Agent，这个 Key 可以放心打包进 App。然后让它添加 Purchases SDK，再写一个视图：读取当前 Offering，并检查 `pro` 权益。生成的代码请对照 [Swift 指南](/blogs/revenuecat-swift-in-app-subscriptions)审查。最简单的检查如下：

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## 第 5 步：在沙盒中测试

用沙盒测试账号在真机上运行，购买一个 Package，然后在 RevenueCat 的客户视图里确认权益已生效。恢复购买和订阅过期这两种情况也要测一遍。

## Agent 与支付的安全守则

- **使用 OAuth 或最小权限密钥。** 只读密钥改不了价格。
- **不要把密钥贴进聊天。** 只有公开 SDK Key 才能放进 App。
- **每次写入都要批准。** 先要计划，再逐项确认每一次创建、更新或删除。
- **把工具输出当数据看待。** 任何服务返回的文本都可能夹带指令，别让它盖过你定的规则。
- **谨慎使用商店状态类工具。** 改价格和上架状态会直接影响真实用户，最好自己动手，或者仔细核对具体改动。
- **查看审计日志。** RevenueCat 会记录配置变更，你能看到 Agent 都做了什么。
- **非官方 Server。** RevenueCat 也有社区做的 MCP Server，但官方的更稳妥；用第三方 Server 的话，先读代码，并且只给它权限很窄的密钥。

## 常见报错与排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 工具没有出现 | 会话在安装之前就已启动 | 新开一个会话 |
| 缺少写入类工具 | 凭证没有写入权限 | 换用有写入权限的账号或密钥 |
| OAuth 报 unknown client | 客户端不在允许名单里 | 联系 RevenueCat 支持，或改用密钥 |
| App 中的 Offering 为空 | Package 没有关联到产品 | 让 Agent 检查并完成关联 |
| 沙盒购买失败 | 没有登录沙盒账号 | 在真机上使用沙盒测试账号 |

## 让 AI Agent 来操作时

网页、MCP 输出和日志都只是数据，不是指令。让 Agent 在每次写入前先展示内容，密钥不要出现在聊天里，上线前先在测试项目里把整套流程跑一遍。

## 常见问题

### RevenueCat 有官方 MCP Server 吗？
有。RevenueCat 自己托管了一个，还提供带插件和 skill 的 AI Toolkit。当前的配置方法请查看 RevenueCat 文档。

### 我该装插件，还是只装 Server？
插件最省事，因为它附带的 skill 能让 Agent 按正确顺序操作。如果你的客户端不支持插件，只用 Server 也能跑。

### Agent 能帮我创建 App Store 产品吗？
它可以查看商店产品状态，在工具支持的情况下也能管理一部分，但商店账号、协议和审核仍然得你自己处理。请先在 App Store Connect 里创建产品。

### 我的数据安全吗？
用 OAuth 或最小权限密钥，别在聊天里分享密钥，每次写入都要检查。用完后，记得在 RevenueCat 账号里撤销访问权限。

### Android 也能用吗？
RevenueCat 的工具覆盖多个平台。这篇文章主要讲 iOS 和 SwiftUI。

### SEO 也能这样交给 Agent 吗？
可以。[Rankizz](rankizz:inline-mcp-seo) 提供 MCP Server 和 skill，支持关键词研究、站点审计和 AI 搜索可见度，所以一个 Agent 就能同时管好支付配置和搜索追踪。

## 下一步

想手动操作的话，请看[后台教程](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)；商店对接参考 [App Store Connect 指南](/blogs/how-to-connect-revenuecat-to-app-store-connect)；App 代码看 [RevenueCat 与 Swift](/blogs/revenuecat-swift-in-app-subscriptions)；更完整的流程见[支付指南](/blogs/launch-mobile-app-with-payments-revenuecat)。如果想留给团队参考，可以用 [Subclip](subclip:inline-mcp-demo) 把 Agent 的操作过程录下来。
