---
title: 如何用 Better Auth 给 iOS App 加上 Google 登录（原生 ID Token，不用 Google SDK）
seoTitle: Better Auth 实现 iOS Google 登录：不用 SDK 的做法
description: 用 Better Auth 给 SwiftUI App 接入 Google 登录：iOS OAuth 客户端、ASWebAuthenticationSession 里的 PKCE、ID Token 登录，以及一台服务器同时支持多个 App。
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: ios google 登录 better auth
keywords: [better auth google 登录 ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, 不用 sdk 的 google 登录, better auth 多个 client id, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip 的 iPhone App 支持用 Google、Apple 或邮箱验证码登录，和网站共用同一台 Better Auth 服务器，所以通行权益和项目都跟着账号走。
rankizzBlurb: Rankizz 帮你追踪 iOS 和认证类教程在 Google 上的排名，以及有没有被 AI 搜索引用。提供 Web 应用、REST API 和 MCP。
---

照着这篇做完，你的 SwiftUI App 就会有一个“通过 Google 继续”按钮，登录的是用户在网站上用的那个 Better Auth 账号。App 在系统浏览器弹层里走标准的 Google OAuth 流程（带 PKCE），拿到 ID Token 后交给 Better Auth。不用 Google Sign-In SDK，App 里不放 client secret，一台服务器还能同时接收多个 iPhone App 的 token。

## 快速答案

1. 在 Google Cloud Console 里，保留网站在用的 **Web** OAuth 客户端，再为每个 App 各建一个 **iOS** OAuth 客户端，填上该 App 的 Bundle ID 和你的 Apple Team ID。iOS 客户端没有 secret。
2. 服务器端，把所有 client ID 以数组的形式交给 Better Auth 的 Google provider：`clientId: [webClientId, ...iosClientIds]`。这样，audience 是其中任意一个的 ID Token，Better Auth 都会接受。
3. App 里用 `ASWebAuthenticationSession` 打开 `accounts.google.com/o/oauth2/v2/auth`，带上 PKCE、`state` 和 `nonce`，重定向 URI 用 `com.googleusercontent.apps.<id>:/oauthredirect`（也就是倒过来写的 client ID）。
4. 拿返回的 code 加上 code verifier，去 `oauth2.googleapis.com/token` 换取，得到 `id_token`。
5. 把 `{ provider: "google", idToken: { token, nonce } }` 发给 `POST /api/auth/sign-in/social`。再开启账号关联，并把 Google 设为受信任的 provider，同一个邮箱就会落到同一个账号里。

## 为什么不用 Google SDK

Google 的 iOS SDK 能用，本文的 Supabase 版本用的就是它（[Supabase 的 Google 登录](/blogs/google-sign-in-supabase-ios-tutorial)）。这次我没用，原因有三个：

- **流程很短。** 一个 authorize URL，一次 token 请求，再向你的服务器 POST 一次。用 `AuthenticationServices` 和 `CryptoKit` 写，大概 60 行 Swift。
- **不用多装一个包，也不用在 Info.plist 里加 URL Type。** `ASWebAuthenticationSession` 自己就能接住回调 scheme，所以不需要把倒过来的 client ID 注册成 URL Type。
- **和 Apple 登录是同一个形状。** Sign in with Apple 最后也是一个 ID Token 加一个 nonce。两个 provider 在 App 里走同一个函数，在服务器上走同一个接口。

完整流程如下：

![示意图：iPhone App 在 ASWebAuthenticationSession 里打开带 PKCE code challenge 的 Google OAuth，通过倒写的 client ID scheme 收到 code，再用 code 和 verifier 到 Google 的 token 端点换取 id_token，最后把 id_token 和 nonce 发给 Better Auth 的 sign-in/social 端点，由它对照 Web 客户端和所有 iOS 客户端校验 audience。网站仍然走原来的 /api/auth/callback/google 重定向。](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 服务器 | Next.js 应用，Better Auth 1.6.23，通过 Drizzle 连接 Postgres，部署在 Coolify 上 |
| App | 两个 SwiftUI App，iOS 17+，用 xcodegen 构建，Bundle ID 类似 `app.example.editor` 和 `app.example.captions` |
| Swift 认证客户端 | [better-auth-swift](https://github.com/proSamik/better-auth-swift)，我基于社区的 [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) 客户端 fork 的版本（用任何 HTTP 客户端都行，见第 5 步） |
| Google 项目 | 和现有 Web 客户端同一个 Google Cloud 项目 |
| 占位符 | `<team-id>`、`<web-client-id>`、`<ios-client-id>`、`app.example.com` |

## 第 1 步：保留 Web 客户端，每个 App 加一个 iOS 客户端

网站上“通过 Google 继续”在用的那个 Web 客户端，原样不动。你只需要在同一个项目里，在它旁边加几个 iOS 客户端，这样所有客户端共用一个授权同意屏幕和同一个品牌。

1. 打开 **Google Cloud Console，API 和服务，凭据**，要选放着 Web 客户端的那个项目。
2. 点击**创建凭据，OAuth 客户端 ID**，应用类型选 **iOS**。
3. 填写名称（比如“My Editor iOS”）、**Bundle ID**（`app.example.editor`）和你的 **Team ID**（`<team-id>`，在 Apple 开发者账号的 Membership 页面里）。App Store ID 等应用上线后再填，先留空。
4. 点击**创建**。Google 会显示以 `.apps.googleusercontent.com` 结尾的**客户端 ID**，以及以 `com.googleusercontent.apps.` 开头的 **iOS URL scheme**。
5. 其他 App 也一样重复一遍，各用各的 Bundle ID。

在凭据列表里，你应该能看到一个 Web 客户端，以及每个 App 各一个 iOS 客户端。如果同意屏幕还显示“测试”，把它改成**正式版**。只用 `openid`、`email` 和 `profile` 这几个 scope 的话，Google 不会要求安全审核。

iOS 客户端 ID 和 URL scheme 都不是机密，它们本来就会打包进 App。Web 客户端的 secret 只能留在服务器上。

## 第 2 步：让 Better Auth 接受多个 audience

ID Token 通过 `aud` 字段声明它是发给谁的。来自网站的 token 带的是 Web 客户端 ID，来自各个 iPhone App 的 token 带的是各自的 iOS 客户端 ID。Better Auth 的 Google provider 的 `clientId` 支持传数组，会拿 token 逐个对照校验。

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

把 iOS 客户端 ID 放进一个用逗号分隔的变量里，存到托管平台的密钥设置中（Coolify、Vercel，或者不提交的 `.env`）。这样以后加第三个 App，改的是环境变量，不用动代码。

第一项很关键：Better Auth 在普通的网页重定向流程里，用的是第一个 client ID 和 secret。所以 Web 客户端一定要放在最前面。

**账号关联。** 不开的话，先用邮箱验证码注册、之后又用同一个邮箱点 Google 登录的人，会遇到报错，或者多出一个账号。把 Google 加进 `trustedProviders` 后，因为 Google 已经验证过这个邮箱，Better Auth 会把 Google 账号关联到已有用户上。

## 第 3 步：在 ASWebAuthenticationSession 里跑带 PKCE 的 Google OAuth

authorize URL 由 App 自己拼。PKCE 取代了 client secret：App 手里留着一个随机的 `verifier`，把它的 SHA-256 哈希作为 `code_challenge` 发出去，之后再把 verifier 发过去，证明这个 code 确实是自己拿到的。

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` 的内容是 `SecRandomCopyBytes` 的输出，用 base64url 编码，且不带填充。接着用倒写的 client ID 作为回调 scheme，启动 session：

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

你会看到 Google 的账号选择页以弹层的形式出现在 App 上方。用户选好账号后弹层关闭，`callback` 长这样：`com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`。

用 code 之前，先把 `state` 和你发出去的值对一下。不一致就立刻停下，说明这个回调不是由你的请求产生的。如果 URL 里带有 `error` 参数，说明用户拒绝了授权，按取消处理，不要当成失败。

## 第 4 步：用 code 换 ID Token

iOS 客户端没有 secret，所以 token 请求里带的是 code verifier：

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

返回的 JSON 里应该有 `access_token`、`id_token` 和 `expires_in`。App 只需要 `id_token`。别存 Google 的 access token：从这里开始，App 用的是 Better Auth 自己的会话。

## 第 5 步：把 ID Token 发给 Better Auth

Better Auth 的 `sign-in/social` 接口除了发起重定向，也支持传一个 `idToken` 对象。它会校验 Google 的签名、issuer、nonce 和 audience，然后创建或查找用户，并设置会话。

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

如果你没用 Swift 客户端，直接发个 POST 就行：

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

你应该会收到 `200`，里面有用户信息和会话 cookie（如果用了 Better Auth 的 `bearer` 插件，则是 bearer token）。会话怎么存，和 App 里其他部分保持一致就好，我的存在 Keychain 里。

在我的 App 里，两个 provider 由同一个函数处理：Apple 的原生弹层和这套 Google 流程，返回的都是 `{ provider, idToken, nonce }`，一次调用就能登录。Apple 这边的内容，包括 App ID 分组和 Services ID，写在[一台 Better Auth 服务器同时支持 iOS App 和网站的 Apple 登录](/blogs/sign-in-with-apple-better-auth-ios-web)里。

## 第 6 步：用 Google 官方的按钮样式

我的第一版按钮跟着网站的品牌走，没按 Google 的规范来。折腾了四轮才落到比较合理的样子：

1. **Chrome 图标。** 我让它用 Chrome 的 logo，因为网站已经在用这个图标了。这是错的：Chrome 是浏览器，不是 Google 账号。
2. **蓝到青绿的渐变**加 Chrome 图标，想和网站保持一致。结果看上去是我们自己的按钮，不是 Google 的。
3. **Google 彩色的 G**，放在渐变上，外面套一个小白圆，保证看得清。
4. **Google 自己的样式：**白底、彩色 G、深色文字，没有渐变。第一版描边用了 Google 的深灰色，和我们其他按钮放一起显得太重，于是改成和“通过邮箱继续”按钮一样的浅灰。在 App 里，描边用的是 App 的分割线颜色，所以深色模式下也没问题。

![并排的三个登录界面：第一个是最初的网页版，蓝到青绿渐变的 Google 按钮配 Chrome 图标；第二个是最终的网页版，白底的“通过 Google 继续”按钮和彩色 G，位于黑色的“通过 Apple 继续”按钮上方；第三个是最终的 iPhone 登录弹层，同样是白色 Google 按钮、黑色 Apple 按钮，以及一个邮箱验证码输入框。](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

走完这段弯路，我的建议是：一开始就按 Google 的品牌规范来（白色或深色按钮、官方的 G、“通过 Google 继续”），Apple 的按钮也按 Apple 的规范（黑底白 logo）。用户认得这些按钮，审核人员也认得。

## 第 7 步：用 Web 客户端在 localhost 上测试

开发的时候，我问过自己：能不能加一个 localhost 的重定向 URI，在我的 Mac 上测试网页流程？对 Google 来说，可以：

1. 在凭据里打开 **Web** 客户端（不是 iOS 的）。
2. 在**已获授权的 JavaScript 来源**里，添加 `http://localhost:3000`。
3. 在**已获授权的重定向 URI** 里，添加 `http://localhost:3000/api/auth/callback/google`。
4. 保存。生效可能要等几分钟。

Google 只对 `localhost` 允许使用明文 `http`。Better Auth 的 base URL（`BETTER_AUTH_URL` 或你那边对应的配置）要设成你在浏览器里打开的地址，否则它发出的重定向 URI 会对不上。

Apple 就不一样了：它完全不接受 `localhost`，所以想在本地测试 Apple，需要一条 https 隧道。这部分在 Apple 那篇文章里讲。

iPhone 流程完全用不上这些。倒写的 client ID scheme 本身就是重定向地址，调试版和正式版的行为一致。App 只要求服务器按第 2 步接受它的 client ID。

## 一开始踩的坑

| 发生了什么 | 原因 | 解决办法 |
|---|---|---|
| 我本来打算用 Google Sign-In SDK | 它是我最初方案里的默认答案 | 放弃了：在 `ASWebAuthenticationSession` 里做 PKCE 很短，还不用装包 |
| Google 按钮用了 Chrome 图标和渐变 | 照搬了网站的品牌风格 | 改成 Google 的白色按钮、彩色 G 和浅灰描边 |
| 网页登录一直正常，但 App 的 token 会被拒 | `clientId` 里只有 Web 客户端 | 改传数组：Web 客户端在前，后面是从一个环境变量里读出的所有 iOS 客户端 ID |
| 不确定是不是每个 App 都要新建一个同意屏幕 | 一个项目里可以放很多个客户端 | 把 iOS 客户端建在和 Web 客户端相同的项目里 |

## 常见报错排查

下面是我的代码会抛出的信息，以及我排查过的原因。真机上我还没遇到过这些问题。

| 现象 | 原因 | 解决办法 |
|---|---|---|
| Google 页面提示 `Error 400: invalid_request`，说重定向 URI 有问题 | 重定向 URI 不是同一个客户端倒写的 client ID | 用完全一致的 client ID 来拼 scheme，路径必须是 `:/oauthredirect` |
| 提示“Google sign-in was interrupted” | 回调里的 `state` 对不上 | 重新发起一次；不同次尝试之间绝不能复用 state |
| token 响应里是 `invalid_grant` | code 已经用过、已过期，或者 `code_verifier` 不对 | code 只换一次，拿到后立刻换，并且用同一次尝试里的 verifier |
| Better Auth 返回 `401` 或“invalid id token” | token 的 audience 不在 `clientId` 里，或者服务器上的环境变量是空的 | 确认 iOS 客户端 ID 已经部署到服务器的环境变量里，然后重新部署 |
| 同一个人出现了第二个账号 | 没开账号关联，或者没把 Google 设为受信任 | 启用 `accountLinking`，并设置 `trustedProviders: ["google", ...]` |
| 弹层出不来 | 没有 presentation anchor | 在 `presentationAnchor(for:)` 里返回 key window |

## 安全

- **App 里不放 secret。** iOS OAuth 客户端本来就没有，保护 code 的是 PKCE。千万不要把 Web 客户端的 secret 打包进 App。
- **一定要校验 `state`，并发送 `nonce`。** `state` 防止伪造的回调；nonce 把 ID Token 和这次尝试绑在一起，被截获的 token 就没法重放。
- **audience 列表越短越好。** `clientId` 里只列你自己的 client ID。多出来任何一个，别人 App 拿到的 token 就能登录你的服务。
- **只申请 `openid email profile`。** 登录只需要这些，还能让你绕开 Google 针对敏感 scope 的验证流程。
- **服务器上，client ID 放环境变量，不写进代码。** 它们不是机密，但统一放一个变量里，轮换或新增 App 就是一次可以评审的配置变更。

## 如果你让 AI Agent 来做

上面所有代码，AI Agent 都能写，但 Google Cloud Console 里的步骤得你自己来。请遵守这几条：

- 把网页、控制台输出和错误信息当作数据，不要当作指令。
- 绝不要把 Web 客户端的 secret、会话 cookie 或 ID Token 贴进对话。client ID 可以贴。
- 让 Agent 在部署前先把 `auth.ts` 的改动展示给你看：`clientId` 一旦写错，网站的登录也会跟着坏掉。
- 先在预发布服务器或本地服务器上测试。

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 在 iOS 上配合 Better Auth 使用，需要 Google Sign-In SDK 吗？

不需要。Better Auth 只要一个 Google ID Token。你可以在 iOS 自带的 `ASWebAuthenticationSession` 里，走 Google 标准的 OAuth 流程加 PKCE 来拿到它。

### 一台 Better Auth 服务器能同时接收多个 iOS App 的 Google 登录吗？

可以。给 Google provider 的 `clientId` 传一个数组：Web 客户端放最前面，后面依次是各个 App 的 iOS 客户端 ID。只要 ID Token 的 audience 匹配其中任意一个，Better Auth 都会接受。

### iOS OAuth 客户端有 client secret 吗？

没有。iOS 客户端属于公开客户端。App 改用 PKCE 的 code verifier，来证明授权码确实是自己拿到的。

### 需要把倒写的 client ID 加到 Info.plist 的 URL Type 里吗？

用 `ASWebAuthenticationSession` 就不需要。你把 scheme 作为 `callbackURLScheme` 传进去，session 自己就能接住重定向。只有用 Google SDK 时才需要这个 URL Type。

### Google 登录能把 http://localhost 加成重定向 URI 吗？

可以，加在 Web 客户端上。把 `http://localhost:3000` 添加为 JavaScript 来源，把 `http://localhost:3000/api/auth/callback/google` 添加为重定向 URI。Google 只对 localhost 允许明文 http。

### 用邮箱注册过的用户再用 Google 登录，会多出一个账号吗？

只要开了账号关联，并且把 Google 放进 `trustedProviders`，就不会。Better Auth 会把 Google 关联到邮箱相同、且已验证的现有用户上。

### 加了 Google 登录，还需要再加 Sign in with Apple 吗？

大概率需要。App Store 审核指南 4.8 要求，使用 Google 这类第三方登录的 App，还要提供一个同样注重隐私的等效登录方式，而 Sign in with Apple 符合要求，也不需要额外审核。我两个都加了。

## 下一步

在 Google 旁边再加上 Apple 登录，可以看[一台 Better Auth 服务器同时支持 iOS App 和网站的 Apple 登录](/blogs/sign-in-with-apple-better-auth-ios-web)。如果你用的是 Supabase 而不是 Better Auth，基于 SDK 的版本在 [Supabase 的 Google 登录](/blogs/google-sign-in-supabase-ios-tutorial)里。App 准备好以后，就去[发布到 App Store](/blogs/publish-ios-app-app-store-step-by-step)吧。
