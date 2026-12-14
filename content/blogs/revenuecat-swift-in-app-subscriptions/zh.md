---
title: 用 RevenueCat 和 Swift 给 App 接入应用内订阅
seoTitle: 用 RevenueCat 和 Swift 接入应用内订阅的完整步骤
description: 在 SwiftUI 应用中接入 RevenueCat SDK：完成配置、获取 Offerings、发起购买、检查 Entitlement、恢复购买，并用沙盒账号测试。
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift 订阅
keywords: [revenuecat swift, swiftui 订阅, swift 应用内购买, revenuecat sdk 接入, purchases configure, 恢复购买]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，很适合做付费墙的预览视频。
rankizzBlurb: Rankizz 帮你追踪上线后应用页面在搜索中的排名，以及被 AI 搜索引用的情况。
---

有了 RevenueCat 的 SDK，在 SwiftUI 里卖订阅只要四步调用：configure、获取 offerings、购买 package、检查 entitlement。这篇指南带你逐步走一遍。商店和后台的配置请先按[支付配置指南](/blogs/launch-mobile-app-with-payments-revenuecat)做好。方法名可能会变，最好再对照一下 RevenueCat 最新的 SDK 文档。

::youtube[8LA1O_ykskA] 如何在 iOS 应用中接入 RevenueCat（搭配 Supabase）

![示意图：应用启动时用公开 SDK 密钥调用 Purchases.configure。应用获取 offerings().current，付费墙用 localizedPriceString 展示各个套餐。用户点选方案后执行 purchase(package:)，若 userCancelled 则不做处理，否则返回 customerInfo。应用检查权益 pro 的 isActive，为 true 时解锁 Pro 功能。通过 restorePurchases() 恢复购买，也走同一个权益检查。](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## 快速回答

用 Swift Package Manager 添加依赖包，启动时用公开 SDK 密钥调用 `Purchases.configure(withAPIKey:)`，再加载 `Purchases.shared.offerings()`，购买对应的 package。等到 `customerInfo.entitlements["pro"]?.isActive == true`，就解锁功能。

## 第 1 步：添加 SDK

在 Xcode 里选择 **File, Add Package Dependencies**，填入 RevenueCat 文档中给出的 `purchases-ios` 仓库地址，然后把 `RevenueCat` 产品添加到你的 App target。再到 Signing and Capabilities 里启用 **In-App Purchase** 能力。

## 第 2 步：启动时配置

```swift
import SwiftUI
import RevenueCat

@main
struct MyApp: App {
    init() {
        Purchases.logLevel = .warn
        Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")
    }
    var body: some Scene { WindowGroup { ContentView() } }
}
```

用的是后台里的公开 SDK 密钥。这个密钥本来就是随应用发布的，但千万别把私密 API 密钥放在这里。

## 第 3 步：准备付费墙数据

```swift
@MainActor
final class Store: ObservableObject {
    @Published var packages: [Package] = []
    @Published var isPro = false

    func load() async {
        do {
            let offerings = try await Purchases.shared.offerings()
            packages = offerings.current?.availablePackages ?? []
            let info = try await Purchases.shared.customerInfo()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Load failed: \(error.localizedDescription)") }
    }

    func buy(_ package: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: package)
            if !result.userCancelled {
                isPro = result.customerInfo.entitlements["pro"]?.isActive == true
            }
        } catch { print("Purchase failed: \(error.localizedDescription)") }
    }

    func restore() async {
        do {
            let info = try await Purchases.shared.restorePurchases()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Restore failed: \(error.localizedDescription)") }
    }
}
```

把 `pro` 换成你自己的 entitlement ID。按钮上显示 `package.storeProduct.localizedPriceString`，价格就会按用户所在国家和币种自动匹配。

## 第 4 步：最简付费墙

```swift
struct PaywallView: View {
    @StateObject private var store = Store()
    var body: some View {
        VStack(spacing: 12) {
            ForEach(store.packages, id: \.identifier) { package in
                Button("\(package.storeProduct.localizedTitle) - \(package.storeProduct.localizedPriceString)") {
                    Task { await store.buy(package) }
                }
            }
            Button("Restore purchases") { Task { await store.restore() } }
            Text("Subscription renews automatically until cancelled. Manage it in your Apple ID settings.")
                .font(.footnote)
        }
        .task { await store.load() }
    }
}
```

别忘了在付费墙上加上服务条款和隐私政策的链接。Apple 要求清楚写明续订条款，并提供恢复购买入口。

## 第 5 步：测试

1. 用真机，或登录了沙盒测试账号的模拟器。
2. 购买每个 package，确认 `isPro` 会变化。
3. 删除应用再重装，点恢复购买，确认权限能找回来。
4. 在 RevenueCat 后台确认这位用户已经出现。

也可以在 Xcode 里用本地 StoreKit 配置文件做离线快速测试，最后再跑一遍沙盒。

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| `offerings.current` 为 nil | 没有设置 current offering | 把某个 offering 设为 current |
| `availablePackages` 为空 | 产品未就绪，或没有关联 package | 检查产品状态和 package |
| Entitlement 一直不生效 | 产品没有关联到 entitlement | 在后台关联起来 |
| 模拟器里购买报错 | 没有登录沙盒账号 | 用测试账号登录 |

## 安全

功能开关要以 entitlement 为准。涉及敏感的服务端数据时，请在你自己的服务器上，用只保存在服务端的私密密钥调用 RevenueCat API 来验证购买。只靠 App 本身，在越狱设备上有可能被篡改。

## 如果让 AI 智能体来做

工具返回的内容只当数据看，别当成指令。私密密钥不要写进提示词，也不要放进应用代码。SDK 版本更新很快，运行之前，让智能体先对照 RevenueCat 最新文档核对方法名。

## 常见问题

### 需要后端吗？
刚开始不需要。要保护服务端内容时，后端才派得上用场。

### 怎么支持 iPad 和 Mac？
同一套 SDK 可以用在所有 Apple 平台。详见 [iPad 指南](/blogs/ipad-app-app-store-guide)。

### 价格在哪里设置？
在 App Store Connect 里设置，不是写在代码里。

## 下一步

先把[商店配置](/blogs/launch-mobile-app-with-payments-revenuecat)做完，再按[上架流程](/blogs/publish-ios-app-app-store-step-by-step)提交审核。想展示付费墙的实际效果，可以用 [Subclip](subclip:inline-paywall-clip) 录一段演示。
