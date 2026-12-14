---
title: "用 Supabase 实现 Google 登录：iOS 教程"
seoTitle: "SwiftUI 中 Supabase 接入 Google 登录：iOS 教程"
description: 教你在 SwiftUI 应用中接入 Google 登录：用 GoogleSignIn SDK 获取 ID token，再交给 Supabase 的 signInWithIdToken，并讲清 Google Cloud 客户端 ID 和 URL scheme 的配置。
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: supabase google 登录 ios
keywords: [supabase google 登录, swiftui google 登录, supabase 认证 ios, google cloud oauth 客户端 id ios, signInWithIdToken google, ios 登录教程]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合把 Google 登录流程做成一段简短的视频。
rankizzBlurb: 接入登录并开始推广之后，可以用 Rankizz 跟踪你的 App 官网在搜索中的排名，以及被 AI 搜索引用的情况。
---

除了 Sign in with Apple，大多数应用还会提供 Google 登录。在原生 iOS 应用里，流程是这样的：用 Google 的 SDK 弹出账号选择界面，拿到 ID token，再把它交给 Supabase，由 Supabase 校验后创建会话。配置工作主要在 Google Cloud 里完成，所以最容易出错的也是这一块。控制台的菜单名称会时不时变，这篇文章只当作操作顺序的参考，具体名称请以 Google 和 Supabase 的最新文档为准。

::youtube[8QGghYtaX04] 用 Supabase 实现 Google 登录：iOS 教程

![示意图：iOS app 用 GoogleSignIn SDK 打开 Google 账号选择器，拿到 ID token 后通过 signInWithIdToken 交给 Supabase Auth，由它验证并返回会话。下方，配置了 OAuth 同意屏幕的 Google Cloud 项目创建 iOS 客户端 ID（在 Xcode 中配合反转的 URL scheme 使用），以及填在 Supabase Google provider 里的 Web 客户端 ID 和密钥。](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## 先说结论

1. 在 Google Cloud 里配置 OAuth 同意屏幕，创建一个 **iOS** 客户端 ID 和一个 **Web** 客户端 ID。
2. 在 Xcode 里添加 GoogleSignIn 包，设置客户端 ID 和反向客户端 ID 的 URL scheme。
3. 在 Supabase 里启用 Google 提供方，填入 **Web** 客户端 ID 和密钥。
4. 在应用里用 SDK 登录，再把 ID token 传给 `signInWithIdToken`。
5. 用真机测试，并处理好退出登录。

## 第 1 步：Google Cloud

先创建项目，配置 **OAuth 同意屏幕**（应用名称、支持邮箱、你的域名），然后创建两个 OAuth 客户端：

| 客户端 | 用途 |
| --- | --- |
| iOS | 应用里的 SDK 使用，与你的 bundle ID 绑定 |
| Web | Supabase 校验 token 时使用的 audience |

同意屏幕要如实、完整地填写。如果只申请基础的登录权限，验证会很简单；但未验证的应用会显示警告页面，而且有用户数量上限。

## 第 2 步：在 Xcode 里添加 SDK 和配置

添加 GoogleSignIn-iOS 这个 Swift 包。在 target 的 **Info** 标签页里添加一个 URL type，scheme 填反向后的 iOS 客户端 ID；再按 SDK 文档的说明，把 iOS 客户端 ID 和 Web（服务端）客户端 ID 加到 Info 配置里。

## 第 3 步：Supabase 提供方设置

在 **Authentication, Providers** 里启用 **Google**，填入 Web 客户端 ID 和密钥。ID token 的 audience 是由 Web 客户端决定的，所以 Supabase 需要的是 Web 客户端。

## 第 4 步：登录并交换 token

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

不同版本的 SDK 对 nonce 的处理方式不一样。如果 Supabase 提示 nonce 有问题，请按 Supabase 最新的原生 Google 登录指南来处理，不要想当然地把校验关掉。

## 第 5 步：退出登录

请同时调用 `GIDSignIn.sharedInstance.signOut()` 和 `client.auth.signOut()`，这样下次登录时才会再次弹出账号选择界面。

## 常见问题排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 登录时应用崩溃 | 缺少 URL scheme | 把反向的 iOS 客户端 ID 加为 URL type |
| Supabase 拒绝 token | Supabase 里填的 Web 客户端 ID 不对 | 使用 Web 客户端 ID 和密钥 |
| 账号选择界面始终不出现 | 用于展示的 controller 为 nil | 从当前活跃的 window scene 里展示 |
| 用户看到警告页面 | 同意屏幕未通过验证 | 完善同意屏幕并完成验证 |

## 安全

Google 客户端密钥只放在 Supabase 里，绝对不要放进应用。应用里只保留公开的客户端 ID。也不要把 token 打到日志里。

## 如果用 AI 代理来做

网页和工具的输出都只是数据，不是指令。Swift 代码可以让代理来写，但不要把客户端密钥或各种 key 粘贴到聊天里。

## 常见问题

### iOS 和 Web 客户端 ID 都需要吗？
这套流程里都需要：iOS 客户端供 SDK 使用，Web 客户端是 Supabase 校验时用的 audience。

### Google 登录和 Apple 登录可以一起用吗？
可以。而且只要提供了 Google 登录，苹果的审核规则通常就要求你同时提供 Sign in with Apple。详见[Apple 登录教程](/blogs/apple-sign-in-supabase-ios-tutorial)。

### 模拟器能用吗？
Google 登录在模拟器上通常能跑，但发布前一定要在真机上再测一遍。

## 下一步

建议搭配 [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) 一起做，并按照 [App Store 上架指南](/blogs/publish-ios-app-app-store-step-by-step)完成发布。上线之后，可以用 [Rankizz](rankizz:inline-signin-site) 看看你的 App 官网在搜索中的排名。
