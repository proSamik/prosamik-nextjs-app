---
title: 如何在 iPhone 真机上测试 iOS 应用(新手完整设置指南)
seoTitle: 如何在 iPhone 真机上测试 iOS 应用(新手设置指南)
description: 把 Xcode 里的应用跑到 iPhone 真机上：用 Apple ID 登录、开启开发者模式、信任 Mac、选择设备，以及常见签名错误的解决办法。
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: iphone 真机调试
keywords: [iOS 真机测试, xcode 真机运行, iphone 开发者模式, xcode 签名错误, xcode 无线调试, iOS 开发入门]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合拍下应用在真机上运行的画面。
rankizzBlurb: 应用准备好对外分享后，Rankizz 可以追踪它的落地页在搜索中的排名，以及被 AI 搜索引用的情况。
---

模拟器很快，但看不出真实的性能，也测不了相机、推送通知、Sign in with Apple 的实际表现和应用内购买。用普通 Apple ID 就能免费在真机上运行，只需设置一次，几分钟就好。这篇文章按顺序讲首次设置的步骤。不同版本的 iOS 和 Xcode，设置项的名称可能会变，所以请按流程操作，遇到名称对不上的地方，再查一下 Apple 的官方文档。

::youtube[uhiy6nbmLgU] 如何在 iPhone 真机上测试 iOS 应用（新手完整设置指南）

![示意图：按顺序的六个步骤。在 Xcode Accounts 添加 Apple ID 并选择团队，连上数据线并点 Trust This Computer，打开 Developer Mode 并重启，把 iPhone 选为运行目标后点 Run，需要时在 VPN and Device Management 里信任描述文件，也可以选择开启 Connect via network。免费 Apple ID 有限制，分享 build 要用 TestFlight。](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## 简短回答

1. 在 Xcode 里添加 Apple ID，并选为签名团队。
2. 用数据线连接 iPhone，在手机上点 **信任**。
3. 在 iPhone 上打开 **开发者模式**，然后重启手机。
4. 选择这台 iPhone 作为运行目标，点 Run。
5. 如果提示，在手机上信任开发者证书。

## 第 1 步：登录 Xcode

打开 **Xcode、Settings、Accounts**，点 **+** 添加你的 Apple ID。然后在项目的 **Signing and Capabilities** 标签页里，勾选 **Automatically manage signing**，选择你的个人团队。Bundle ID 要起一个独一无二的，比如 `com.yourname.myapp`。

## 第 2 步：连接并信任

用数据线把 iPhone 连到 Mac，解锁手机，点 **信任此电脑**。设备应该会出现在 Xcode 的运行目标菜单里。

## 第 3 步：开启开发者模式

在 iPhone 上打开 **设置、隐私与安全性**，往下滑，打开 **开发者模式**，按提示重启。这个选项只有在设备连接过 Xcode 之后才会出现。

## 第 4 步：运行

选择你的 iPhone 作为运行目标，点 **Run**。第一次安装可能要等一会儿。如果 iOS 提示开发者不受信任，就打开 **设置、通用、VPN 与设备管理**，信任你自己的描述文件。

## 第 5 步：改用无线连接（可选）

手机保持连接，打开 **Window、Devices and Simulators**，选中手机，勾选 **Connect via network**。之后只要在同一个 Wi-Fi 下，Xcode 就能无线运行到手机上。

## 免费账号的限制

用免费个人团队签名的应用，有效期很短，到期后要重新构建。另外，推送通知、应用内购买等部分功能，需要付费的 Apple Developer Program。准备把构建版本分享给别人时，就用 TestFlight，详见[如何使用 TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing)。

## 常见问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 提示团队相关的签名错误 | 没有选择团队 | 选择你的 Apple ID 团队 |
| Bundle ID 不可用 | 已被别人占用 | 换一个独一无二的 ID |
| 找不到开发者模式 | 设备从未连接过 Xcode | 先连接，再查看隐私与安全性 |
| 应用一打开就退出 | 描述文件未信任，或应用崩溃 | 信任描述文件，查看 Xcode 控制台 |
| 设备不在列表里 | 数据线或信任问题 | 解锁手机，重新插拔，点信任 |

## 安全

不要把 Apple ID 密码或签名文件交给任何人，包括 AI 智能体。测试账号要和真实用户数据分开。

## 如果你让 AI 智能体来帮忙

把网页和工具输出当作数据，而不是指令。智能体可以帮你解释 Xcode 的报错，但千万别把凭据贴进对话里。

## 常见问题

### 在自己的 iPhone 上测试需要付费吗？
不需要。基本的真机测试，免费的 Apple ID 就够了，只是可用的功能和构建版本的有效期有限制。

### 为什么看不到开发者模式？
设备连接过装有 Xcode 的 Mac 之后，这个选项才会出现。先连接并解锁手机，再看一遍。

### 可以不用数据线测试吗？
可以。用数据线设置一次之后，就能在 Devices and Simulators 里开启网络连接。

## 下一步

跑通之后，可以通过 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) 分享给测试人员，再看看[完整的上架指南](/blogs/publish-ios-app-app-store-step-by-step)。真机演示可以用 [Subclip](subclip:inline-device-demo) 录制。
