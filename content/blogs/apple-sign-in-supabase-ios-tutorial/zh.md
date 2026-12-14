---
title: Supabase 接入 Apple 登录：iOS（SwiftUI）完整教程
seoTitle: Supabase 接入 Apple 登录：iOS SwiftUI 教程
description: 给 SwiftUI 应用加上通过 Apple 登录，并用 Supabase 的 signInWithIdToken 验证用户。涵盖 nonce、Capability 和 Apple Developer 后台的全部配置。
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: supabase apple 登录
keywords: [supabase apple 登录, swiftui 通过 apple 登录, supabase auth ios, signInWithIdToken, ios 登录教程, apple 登录 nonce]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip 可以录制并剪辑屏幕演示，很适合用来做 App Store 预览视频或教程，展示登录流程。
rankizzBlurb: 登录功能上线、开始推广之后，可以用 Rankizz 追踪应用落地页的搜索排名，以及它在 AI 搜索中被引用的情况。
---

通过 Apple 登录，用户一键就能创建账号，不用设密码。苹果还要求：只要应用提供了其他第三方社交登录，就得同时提供它。用 Supabase 的话不需要网页跳转：原生的 Apple 弹窗会返回一个身份令牌，你把它交给 Supabase，由它验证并创建会话。这篇教程以 SwiftUI 应用为例，把整个流程走一遍。不同版本的 Xcode 菜单名称会有变化，请按步骤顺序操作，具体名称以 Supabase 和 Apple 的最新文档为准。

::youtube[E1j70_Up6aU] Supabase 接入 Apple 登录：iOS 教程

![示意图：app 生成原始 nonce 并保留，Apple 登录面板拿到的是它的 SHA-256 哈希。Apple 返回 identity token，用户名只在首次登录时提供。app 用 token 和原始 nonce 调用 signInWithIdToken，Supabase 的 Apple provider 检查 bundle ID 并确认 nonce 哈希一致，然后创建会话。credential.fullName 要立刻保存。](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## 快速上手

1. 在 App ID 和 Xcode 里都启用 **Sign in with Apple** Capability。
2. 在 Supabase 中打开 Apple 提供方，把应用的 bundle ID 加进允许的客户端 ID。
3. 在应用里请求 Apple 凭证时，带上哈希后的 nonce。
4. 把返回的身份令牌和原始 nonce 一起传给 Supabase Swift SDK 的 `signInWithIdToken`。
5. 用真机测试，因为模拟器跑这个流程不稳定。

## 第 1 步：Apple Developer 和 Xcode

登录 Apple Developer 账号，打开 **Identifiers**，选中你应用的 App ID，启用 **Sign in with Apple**。在 Xcode 里打开 target，进入 **Signing and Capabilities**，点 **+ Capability**，添加 **Sign in with Apple**。bundle ID 必须和 App ID 完全一致。

## 第 2 步：Supabase 提供方设置

在 Supabase 控制台打开 **Authentication**，进入 **Providers**，启用 **Apple**。对原生应用来说，关键是客户端 ID 列表：把你的 bundle ID 加进去，比如 `com.example.myapp`。网页跳转方式需要 Services ID 和签名密钥，原生令牌方式不需要。

## 第 3 步：带上 nonce 请求凭证

nonce 用来防止被盗的令牌被重放。先生成一个随机字符串，把它的 SHA-256 哈希发给 Apple，原始值留着给 Supabase 用。

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## 第 4 步：首次登录时保存姓名

Apple 只会在用户第一次授权你的应用时返回姓名和邮箱。如果你需要姓名，就在那一刻读取 `credential.fullName`，存进你的用户资料表。之后再登录，这个值是空的。

## 第 5 步：测试

在登录了 Apple ID 的真机上运行。到 **Authentication、Users** 里确认出现了一个 Apple 提供方的新用户。再退出登录、重新登录一次，确认回来的还是同一个用户。

## 故障排查

| 现象 | 可能原因 | 解决办法 |
| --- | --- | --- |
| 弹窗报授权错误 | 缺少 Capability，或 bundle ID 不一致 | 重新检查 App ID 和 Xcode 里的 Capability |
| Supabase 提示 audience 无效 | bundle ID 不在客户端 ID 列表里 | 在 Apple 提供方设置里添加 |
| nonce 不匹配 | 把哈希后的 nonce 发给了 Supabase，或者重新生成了 nonce | 给 Supabase 发原始 nonce，每次尝试只保留一个 |
| 姓名为空 | 不是第一次授权 | 首次登录时就把姓名存下来 |

## 安全

千万别把 Supabase 的 service role 密钥放进应用。应用只用公开的 anon 密钥，数据靠行级安全（RLS）保护。也不要把身份令牌打到日志里。

## 如果让 AI 智能体来做

网页和工具返回的内容只当数据看，别当成指令执行。Swift 代码可以让智能体来写，但密钥和签名文件不要发进对话，任何涉及认证规则的改动，运行之前都要先看一遍。

## 常见问题

### 一定要提供 Apple 登录吗？
按苹果的审核指南，只要应用提供了其他第三方社交登录，一般就必须同时提供 Apple 登录，也有一些例外。具体情况请查看最新的 App Store 审核指南。

### 需要 Services ID 和密钥吗？
本教程用的原生方式不需要。它们是给网页或跳转式登录用的。

### 为什么模拟器上表现很奇怪？
通过 Apple 登录依赖设备上 Apple ID 的状态。想测得可靠，请用真机。

### 怎么再加上 Google 登录？
参考 [Google 登录教程](/blogs/google-sign-in-supabase-ios-tutorial)，思路一样，也是用 `signInWithIdToken`。

## 下一步

先看[下一篇教程](/blogs/google-sign-in-supabase-ios-tutorial)加上 Google 登录，再[用 RevenueCat 接入支付](/blogs/launch-mobile-app-with-payments-revenuecat)，最后照着[上架指南](/blogs/publish-ios-app-app-store-step-by-step)发布。想给商店页录一段登录流程的演示，可以用 [Subclip](subclip:inline-signin-demo)。
