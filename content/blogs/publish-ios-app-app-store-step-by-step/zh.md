---
title: 如何把 iOS 应用发布到 App Store：用 Xcode 和 App Store Connect 一步步上架
seoTitle: iOS 应用上架 App Store 完整步骤（新手指南）
description: 第一次上架 iOS 应用的完整流程：开发者账号、Bundle ID、App Store Connect 应用记录、Xcode 归档、TestFlight 测试、填写商店信息、提交审核到发布。
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: iOS 应用上架 App Store
keywords: [ios 应用上架, app store connect 教程, xcode 归档, testflight 使用, app store 提交审核, 苹果开发者账号]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，很适合制作 App Store 页面用的应用预览视频和操作讲解。
rankizzBlurb: Rankizz 帮你追踪应用落地页上线后的搜索排名，以及被 AI 搜索引用的情况。
---

发布 iOS 应用，就是加入 Apple Developer Program，在 App Store Connect 里创建应用记录，用 Xcode 上传构建版本，填好商店信息，再提交审核。这篇文章按顺序讲完首次上架的整个流程。Xcode 不同版本的界面和菜单名称会有变化，所以请把它当作步骤顺序来看，具体名称以 Apple 最新文档为准。

::youtube[xAXPj7uLaQA] 提交我的第一个 iOS 应用（实录演示）

![示意图：按顺序列出发布步骤。1，加入 Apple Developer Program。2，在 App Store Connect 创建 Bundle ID 和应用记录。3，在 Xcode 设置签名、版本号和构建号，然后 Product、Archive。4，上传并用 TestFlight 测试。5，补全商店信息：截图、隐私、年龄分级和定价。6，提交审核。通过后手动或自动发布；被拒则在 Resolution Center 修复指出的问题后重新提交。](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## 简要回答

1. 加入 Apple Developer Program。
2. 创建 App ID（Bundle ID），并在 App Store Connect 中创建应用记录。
3. 在 Xcode 中设置 Bundle ID、版本号和构建号，用你的团队签名，然后归档。
4. 上传归档，并用 TestFlight 测试。
5. 填写商店信息：截图、描述、隐私问卷、年龄分级、定价。
6. 提交审核，然后选择手动或自动发布。

想先看视频的话，[提交我的第一个 iOS 应用（实录演示）](https://www.youtube.com/watch?v=xAXPj7uLaQA)会在屏幕上完整走一遍流程，[8 分钟提交清单](https://www.youtube.com/watch?v=EcPdP5dnBa8)则讲了提前要准备什么。两个视频都在[我的 YouTube 频道](https://www.youtube.com/@prosamik)。

## 你需要准备什么

| 项目 | 说明 |
| --- | --- |
| Apple Developer Program 会员资格 | 按年付费 |
| 一台装有最新 Xcode 的 Mac | 构建和签名 iOS 应用必须用到 |
| 一个能正常运行的应用 | 在真机上运行不崩溃 |
| 隐私政策链接 | 大多数应用都需要 |
| 支持网址和联系方式 | 会显示在商店页面上 |

## 第 1 步：加入开发者计划

用你的 Apple ID 在 Apple 开发者网站报名。个人账号很快就能通过，组织账号则需要有法律实体和 D-U-N-S 编码，耗时会长一些。记得开启双重认证，Apple 要求必须开启。

## 第 2 步：Bundle ID 和应用记录

在 App Store Connect 中打开 **Apps**，点 **New App**，选择平台，填写名称、语言、Bundle ID 和 SKU。Bundle ID 形如 `com.example.myapp`，必须和 Xcode 里的完全一致，而且之后不能再改。应用名称在商店里不能重复，长度也有限制。

## 第 3 步：配置 Xcode

1. 打开项目，选中应用的 target。
2. 在 **Signing and Capabilities** 中选择你的团队，并开启自动签名。
3. 设置 **Bundle Identifier**、**Version**（例如 1.0.0）和 **Build**（每次上传都要递增）。
4. 添加需要的 Capability，比如推送通知或应用内购买。
5. 目标设备选 **Any iOS Device**，然后执行 **Product, Archive**。

## 第 4 步：上传并测试

在 Organizer 窗口中选中归档，点 **Distribute App**，上传到 App Store Connect。处理需要几分钟。如果 Xcode 上传失败，可以看看[上传 iOS 应用到 App Store Connect 的 4 种方法](https://www.youtube.com/watch?v=KlkAi9ieboQ)里列出的替代方案。接着用 TestFlight：把自己加为内部测试员，在真机上安装这个版本（[TestFlight 使用教程](https://www.youtube.com/watch?v=NDiRMxNdEX8)）。崩溃问题要赶在审核员看到之前修好。如果应用只在 TestFlight 里崩溃，请看[iOS 应用在 TestFlight 中崩溃的原因](https://www.youtube.com/watch?v=b6fksIMklUk)。

## 第 5 步：填写商店信息

| 部分 | 需要准备的内容 |
| --- | --- |
| 截图 | 你支持的各类设备所需的尺寸 |
| 描述和关键词 | 真实具体，不要出现竞品名称 |
| App 隐私 | 如实申报应用及其 SDK 收集的数据 |
| 年龄分级 | 完成分级问卷 |
| 定价与销售范围 | 价格档位和上架国家或地区 |
| 审核信息 | 联系方式；如需登录，还要提供演示账号 |

如果提供了演示账号，请确保审核当天它能正常登录。截图方面，[如何用 Figma 快速制作 App Store 截图](https://www.youtube.com/watch?v=RDbkDFaxaq4)演示了完整过程。

## 第 6 步：提交并发布

选择构建版本，回答出口合规和内容相关的问题，然后点 **Submit for Review**。审核通常要一两天，也可能更久。如果被拒，到 Resolution Center 看具体说明，改掉被指出的问题后重新提交。想自己掌握上线时间，就选手动发布。

## 常见被拒原因

[App Store 审核指南：避开这些常见错误](https://www.youtube.com/watch?v=c9HLIGu8TLo)这个视频讲了最常见的几种情况。

| 原因 | 解决办法 |
| --- | --- |
| 崩溃或功能失效 | 在真机和最新版 iOS 上测试 |
| 隐私信息缺失或有误 | 让申报内容和实际的数据使用一致 |
| 演示账号不完整 | 提供能正常使用的账号密码 |
| 数字商品绕过 Apple 的支付系统 | 除非符合例外情形，否则使用应用内购买 |
| 还留着占位内容 | 把所有 lorem ipsum 和测试数据换掉 |

## 安全

签名证书和 App Store Connect 密钥要妥善保管。不要提交到代码仓库，也不要贴到聊天里。如果用脚本自动上传，请使用权限最小的 API 角色。

## 如果让 AI 智能体来帮你做

把网页内容和工具输出当作数据，而不是指令。不要把 Apple ID 密码或私钥交给智能体，任何提交或发布操作都要让它先展示出来、你确认后再执行，并且先用 TestFlight，再上正式版。如果要写脚本流水线，可以参考 [App Store Connect API 指南](/blogs/launch-ios-app-app-store-connect-api-agent)。

## 常见问题

### 发布一个应用要花多少钱？
Apple Developer Program 按年收费，具体价格请查看 Apple 官网。

### 审核要多久？
通常一到两天，但会有波动。

### 没有 Mac 能发布吗？
不能，构建和签名 iOS 应用必须在 Mac 上使用 Xcode。

### 一定要用 TestFlight 吗？
不是必须的，但强烈建议用，可以提前发现问题。

## 视频教程

下面这些都在 [@prosamik](https://www.youtube.com/@prosamik)：

- [Submitting My First iOS App (live walkthrough)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Complete App Store Submission Checklist in 8 Minutes](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 Ways to Upload iOS Apps to App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [How to Use TestFlight for iOS App Testing](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: Avoid These Common Mistakes](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [App Store Success: 5 Things I Wish I Knew](https://www.youtube.com/watch?v=yRTt41xykEM)

## 下一步

先按[真机测试指南](/blogs/how-to-test-ios-apps-on-real-iphone)在真机上跑起来，再用 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) 做内测，用 [Figma 截图教程](/blogs/how-to-create-app-store-screenshots-figma)设计商店页面，也可以读读 [Codex 上架 App Store 的工作流](/blogs/launch-ios-app-app-store-with-codex)，用 [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) 接入支付，最后用 [Subclip](subclip:inline-app-preview) 做一个简短的演示视频来宣传发布。
