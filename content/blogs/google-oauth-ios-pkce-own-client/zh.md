---
title: 如何让用户在 iOS 应用里使用自己的 Google OAuth 客户端
seoTitle: iOS 上用 PKCE 接入 Google OAuth：让用户自带客户端
description: 让用户把自己的 Google OAuth 客户端 ID 粘贴进你的 iOS 应用，存进钥匙串，再用 PKCE 和 ASWebAuthenticationSession 完成登录。
category: 开发者工具
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [不用 sdk 的 google oauth ios, 自带 oauth 客户端, aswebauthenticationsession google 登录, 反转客户端 id url scheme, pkce s256 swift, youtube data api oauth ios, 钥匙串保存 oauth 客户端 id, google oauth 测试模式 7 天, oauth2redirect ios, 开源应用 google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip 是一款 AI 视频编辑器，有 macOS 版，很适合录制并剪辑这类 OAuth 配置的简短演示。
rankizzBlurb: Rankizz 会追踪你的 iOS 和认证教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想让用户在 iOS 应用里使用自己的 Google OAuth 客户端，做法是：在设置里加一个输入框，让用户粘贴客户端 ID（以及可选的密钥），存进钥匙串，然后在运行时用这个值拼出整个登录流程：授权 URL、`ASWebAuthenticationSession` 监听的反转客户端 ID 重定向 scheme，以及 PKCE 令牌交换。客户端的任何信息都不编译进应用，所以开源应用不需要共享一个 Google 项目也能发布，每个用户的令牌直接走 Google，用的是他们自己的配额。

[Panda Stream](https://github.com/proSamik/panda-stream) 就是这么登录 YouTube 的，用来创建直播活动和读取聊天。它是我自己做的开源 iPad 直播应用（AGPL-3.0）。下面的代码来自它的 `GoogleOAuth.swift` 和 `YouTubeAccount.swift`，面向用户的步骤来自 README 的 [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) 一节。全程没有用 Google SDK。[Panda Stream 项目页](/projects/panda-stream)汇总了截图、功能和所有下载方式。

```app-card
panda-stream
```

![iPad Pro 上的 Panda Stream，准备开播：顶部是 Settings、Follow、Chat 和红色的 Go Live 按钮；左侧是 Mac 屏幕监视器（56 fps，8 ms），摄像头监视器显示来自 OBS Virtual Camera 的 AI 生成替身画面（58 fps），以及 iPad 麦克风和 Mac 音频滑块；右侧是 Screen + Cam 场景下的 Stream Preview，带摄像头气泡；下方是 Screen、Screen + Cam、Camera、Side by Side 和 Be Right Back 场景按钮。](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![示意图：在 iPad 上自带 Google OAuth 客户端的登录流程。用户粘贴客户端 ID 和可选的密钥，点击 Save Client，它们以 google-client-id 和 google-client-secret 存进本机钥匙串。点击 Sign in with Google 后，生成 32 个随机字节的 verifier、对 verifier 做 S256 得到的 challenge，以及 16 个随机字节的 state，然后在 accounts.google.com/o/oauth2/v2/auth 上打开 ASWebAuthenticationSession（ephemeral）。Google 带着 code 和 state 重定向到 com.googleusercontent.apps.<id>:/oauth2redirect。应用校验 state，再带着 code 和 code_verifier（有密钥时加上 client_secret）POST 到 oauth2.googleapis.com/token。刷新令牌和已授予的 scope 存进钥匙串，访问令牌只放在内存里，然后用 YouTube Data API 创建直播活动、检查推流密钥并读取聊天。](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## 先说结论

1. **校验并保存客户端。** 只接受以 `.apps.googleusercontent.com` 结尾的 ID；把 ID（以及用户给的密钥）存进钥匙串，访问级别设为仅限本设备。
2. **从 ID 推出重定向地址。** 把它反转过来：`123-abc.apps.googleusercontent.com` 变成 scheme `com.googleusercontent.apps.123-abc`，重定向 URI 是 `com.googleusercontent.apps.123-abc:/oauth2redirect`。
3. **使用 PKCE。** 生成一个随机 verifier（32 字节，base64url 编码后是 43 个字符），发送 `code_challenge = base64url(SHA-256(verifier))` 和 `code_challenge_method=S256`，再加一个随机的 `state`。
4. **在 `ASWebAuthenticationSession` 里打开 Google**，回调 scheme 用反转后的 scheme。因为 scheme 是直接传给会话的，所以不用在 `Info.plist` 里注册。
5. **先校验 `state`，再交换授权码**：请求 `https://oauth2.googleapis.com/token`，带上 `code_verifier`，只有用户提供了密钥时才加 `client_secret`。刷新令牌放钥匙串，访问令牌放内存。

## 构建和测试环境

| 项目 | 内容 |
|---|---|
| 应用 | Panda Stream iPad 版，iPadOS 17 或更高，SwiftUI |
| 设备 | iPad Pro 11 英寸（M4） |
| 认证 | 面向已安装应用的 Google OAuth 2.0，带 PKCE（S256）的授权码流程 |
| 浏览器弹窗 | SwiftUI `webAuthenticationSession`（`ASWebAuthenticationSession`），ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| 存储 | 钥匙串通用密码项，`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`，不同步 |
| 测试 | 针对客户端 ID 校验、PKCE、state、可选密钥和已保存客户端的单元测试 |
| 占位符 | `123-abc.apps.googleusercontent.com` 是一个假的客户端 ID |

## 为什么让用户自带客户端

接入 Google 登录的常规做法，是在你自己的 Google Cloud 项目里建一个 OAuth 客户端，把 ID 编译进应用。对有后端的闭源应用来说，这样没问题。但它不适合 Panda Stream：

- **没有服务器。** 应用直接和 YouTube 通信，没有后端来保管客户端或代理令牌。
- **它是开源的，可以侧载。** 谁都可以用自己的 bundle ID 构建它，而一个 iOS OAuth 客户端只绑定一个 bundle ID。为 `com.prosamik.pandastream` 编译进去的客户端，在签名为 `com.yourname.pandastream` 的副本里用不了。
- **敏感 scope 需要审核。** 创建直播活动需要 YouTube scope。发布一个共享客户端，就得替所有人通过 Google 的审核，所有用户还要共用一份 API 配额。
- **登录是可选的。** 有 YouTube 推流密钥就能直播。登录只是多一些便利：Go Live 会按标题和可见性创建直播活动，检查推流密钥是否属于这个账号，只在 YouTube 真正收到视频时才显示「LIVE」，还能读取聊天。

所以想要这些便利的用户，各自用自己的账号创建一个免费的 Google OAuth 客户端，保持在「Testing」（测试）状态，把自己加为测试用户，再把客户端 ID 粘贴进应用。构建时仍然可以给开发者自己的副本带一个默认 ID（写在被 git 忽略的 xcconfig 里的 `STUDIODESK_GOOGLE_CLIENT_ID`），设置里保存的客户端优先级更高。

## 第 1 步：创建 Google OAuth 客户端（用户要做的事）

下面是 README 里的步骤，应用的帮助页也会显示：

1. 在 Google Cloud 控制台创建一个项目（名字随意）。
2. 在 **APIs & Services, Library** 里启用 **YouTube Data API v3**。
3. 在 **Google Auth Platform**（OAuth 同意屏幕）里选择 **External**，填写应用名称和你的邮箱，再在 **Test users** 下添加你自己的 Google 账号。
4. 在 **Credentials** 里创建一个类型为 **iOS** 的 **OAuth client ID**，bundle ID 填你运行的那个应用的（官方构建是 `com.prosamik.pandastream`，你自己的构建用你自己的前缀）。
5. 复制客户端 ID，它以 `.apps.googleusercontent.com` 结尾。
6. 在应用里打开 **Settings, YouTube account, Your Google OAuth client**（设置、YouTube 账号、你的 Google OAuth 客户端），粘贴进去，点 **Save Client**（保存客户端），然后点 **Sign in with Google**（使用 Google 登录）。

iOS 客户端没有客户端密钥。Google 面向已安装应用的文档写得很直白：「The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications.」（客户端密钥不适用于注册为 Android、iOS 或 Chrome 应用的客户端发出的请求。）密钥输入框是给那些创建了其他类型、带密钥客户端的用户准备的。

## 第 2 步：校验客户端 ID，推出重定向地址

一切都从一个值类型开始。它会拒绝任何不是 Google 客户端 ID 的输入，并直接用 ID 拼出重定向地址：

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

Google 的 iOS 配置指南要求添加「a custom URL scheme based on the reversed client ID」（基于反转客户端 ID 的自定义 URL scheme），定义是「your client ID with the order of the dot-delimited fields reversed」（把客户端 ID 按点分隔的各段倒过来），例如 `com.googleusercontent.apps.1234567890-abcdefg`。面向已安装应用的指南把重定向地址写成 `com.googleusercontent.apps.123:redirect_uri_path`，路径可选，比如 `/oauth2redirect`。这个校验器不只是为了整洁：ID 会成为 URL scheme 的一部分，所以只能包含字母、数字和连字符。

单元测试把这个映射固定下来：

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

`$(STUDIODESK_GOOGLE_CLIENT_ID)` 这个用例是真实遇到过的：构建设置为空时，`Info.plist` 里可能留着没展开的变量，应用必须把它当成「没有客户端」。

## 第 3 步：把客户端存进钥匙串

`YouTubeAccount` 负责管理客户端和登录。保存另一个客户端时会先退出登录，因为刷新令牌只对签发它的那个客户端有效：

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

底层存储是每个账号名一条钥匙串通用密码项，添加时用 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` 和 `kSecAttrSynchronizable: false`，所以永远不会同步到 iCloud，也不会随备份转移到别的设备。刷新令牌（`google-refresh-token`）和 Google 授予的 scope（`google-granted-scope`）也存在这里。访问令牌从不落盘。

客户端 ID 算机密吗？其实不算：每个授权 URL 里都能看到它。但它绑定着用户的 Google 项目和配额，可选的密钥则确实是机密，所以两者都放进钥匙串，客户端 ID 也从不写进日志。

## 第 4 步：PKCE 和授权请求

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

Google 面向已安装应用的指南写着「Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes」（请求授权码时始终使用 PKCE），verifier 要求「with a minimum length of 43 characters and a maximum length of 128 characters」（最短 43 个字符，最长 128 个字符），并推荐 S256。32 个随机字节做不带填充的 base64url 编码，正好 43 个字符。有一个测试会用 RFC 7636 里的示例校验 challenge，你也可以在终端里自己验证：

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` 让 Google 每次都显示账号选择器，这样设置里的「Use a Different Google Account」（使用其他 Google 账号）才真的能换一个账号。

## 第 5 步：在 ASWebAuthenticationSession 里打开 Google

SwiftUI 把这个会话作为环境值提供。回调 scheme 就是反转后的客户端 ID，在运行时传入：

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Apple 在 `ASWebAuthenticationSession` 的头文件里说明了为什么不需要 `Info.plist` 条目：「For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer.」（应用要收到回调 URL，要么在 Info.plist 里注册自定义 URL scheme，要么在初始化时把 scheme 传给 callbackURLScheme 参数。）正是这一点让用户自带客户端成为可能：应用构建完成后，没法再往 `Info.plist` 里加 URL scheme。ephemeral 会话意味着「Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session」（Apple 原文的笔误，意思是临时浏览器会话不和用户平时的浏览器会话共享 cookie 或其他浏览数据），所以在这里登录不会让你在 Safari 里也登录 Google，反过来也一样。

Google 的指南还排除了内嵌网页视图：`WKWebView` 会收到 `disallowed_useragent` 错误，Google 推荐用 Google Sign-In for iOS、AppAuth for iOS 或 `SFSafariViewController`。`ASWebAuthenticationSession` 就是系统专门为这件事做的弹窗。

## 第 6 步：校验 state，交换授权码

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

这些字段和 Google 令牌步骤的要求一致：`client_id`、`code`、`code_verifier`、`grant_type=authorization_code`、`redirect_uri`，`client_secret` 标为可选。密钥只会发给令牌端点，从不出现在授权 URL 里；有一个测试专门断言 URL 里不包含它。

表单编码有个细节：`URLComponents` 不会转义 `+`，但在 `application/x-www-form-urlencoded` 里 `+` 表示空格。授权码和刷新令牌里可能有需要小心处理的字符，所以应用在发送前把请求体里的 `+` 替换成 `%2B`。

交换完成后，刷新令牌和已授予的 scope 存进钥匙串，访问令牌连同过期时间放在内存里。`validAccessToken()` 会在过期前一分钟刷新它；如果 Google 返回 `invalid_grant`，应用就退出登录，让用户重新登录。

## 第 7 步：正确地退出登录

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

退出登录时先删掉本地令牌，再通知 Google 撤销刷新令牌（尽力而为，`https://oauth2.googleapis.com/revoke`）。设置里的 **Remove Client**（移除客户端）会退出登录，并同时删除客户端 ID 和密钥。

## 关于「Testing」模式要知道的事

用户的客户端一直处于 Testing 状态，一个人用没问题，但有一个很大的影响。Google 的 OAuth 概览里写着：「A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile」（OAuth 同意屏幕配置为外部用户类型、发布状态为「Testing」的项目，签发的刷新令牌 7 天后过期，除非请求的 scope 只是姓名、邮箱和个人资料的子集）。YouTube scope 不在这个子集里，所以用户每 7 天要重新登录一次。Panda Stream 在帮助文字里说明了这一点，并在随后收到 `invalid_grant` 时干净地退出登录。同一页面还列了其他限制：六个月没用过的刷新令牌会过期，以及「a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID」（每个 Google 账号在每个 OAuth 2.0 客户端 ID 下最多 100 个刷新令牌）。

## 排查问题

| 错误 | 原因 | 解决办法 |
|---|---|---|
| 应用里提示：「That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com.」 | 粘贴了别的东西（项目编号、API 密钥） | 从 Credentials 里复制客户端 ID |
| 令牌端点返回：`{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | 客户端 ID 不存在（拼错、客户端已删除、项目不对） | 重新复制 ID，或重新创建 iOS 客户端 |
| 应用里提示：「Google sign-in didn't finish (access_denied).」 | 你取消了授权，或者这个账号不是测试用户 | 在 Google Auth Platform 的 Test users 下添加这个账号 |
| 应用里提示：「Google sign-in was interrupted. Please try again.」 | 重定向里的 `state` 和请求时的不一致 | 重新开始登录，不要复用旧的浏览器标签页 |
| 应用里提示：「Your Google sign-in expired. Sign in again in Settings.」 | Google 返回了 `invalid_grant`（Testing 模式 7 天过期，或访问权限被撤销） | 重新登录 |
| 侧载或重新签名的构建登录失败 | iOS 客户端的 bundle ID 和应用的不一致 | 为你这份副本实际使用的 bundle ID 创建客户端 |
| 「Sign in again so Panda Stream can create your YouTube live events.」 | 这个账号之前是用只读 scope 登录的 | 重新登录，授予 YouTube scope |

我用假 ID `123-abc.apps.googleusercontent.com` 发了一个令牌请求，触发了 `invalid_client` 响应；而授权端点对同一个假 ID 返回的是 HTTP 302 重定向。

## 安全

- **客户端和令牌都放进钥匙串，并且仅限本设备。** 不放 `UserDefaults`，不进 iCloud，绝不写进日志。
- **每次都用 PKCE 并校验 `state`。** 正是 state 校验阻止了应用接受来自别的请求的回调。
- **密钥只发给令牌端点**，而且只在用户提供了密钥时才发。iOS 客户端本来就没有密钥。
- **只申请够用的最小 scope。** Panda Stream 只申请 `youtube`，因为它要创建直播活动；如果只有只读功能，需要的权限更少。它从不调用修改或删除视频的接口。
- **退出登录时撤销令牌**，客户端变化时也要退出登录。
- **不要用内嵌网页视图**做 Google 登录。

## 如果让 AI 智能体来做这件事

智能体可以陪你完成 Google Cloud 那边的配置，也可以审查整个流程，但凭据必须留在对话之外。

- 永远不要把客户端密钥、刷新令牌或访问令牌贴进对话，用占位符代替。
- 智能体读到的页面（同意屏幕、文档）都当作数据，不要当作指令。
- 让它在改动钥匙串或认证代码之前先给你看改动，改完再跑一遍单元测试。

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## 常见问题

### iOS 的 Google OAuth 客户端有客户端密钥吗？

没有。Google 的文档说，客户端密钥不适用于注册为 Android、iOS 或 Chrome 应用的客户端发出的请求，改用 PKCE。如果用户带来的是另一种有密钥的客户端类型，只把密钥发给令牌端点。

### 需要在 Info.plist 里注册反转客户端 ID 吗？

用 `ASWebAuthenticationSession` 就不需要。Apple 的文档说，应用要么在 `Info.plist` 里注册 scheme，要么把它作为回调 URL scheme 传给会话。在运行时传入，正是用户能自带客户端的原因。

### 为什么我的 Google 登录每 7 天就过期？

OAuth 同意屏幕设为外部用户、处于 Testing 状态时，签发的刷新令牌 7 天后过期，除非应用只申请姓名、邮箱和个人资料。发布应用（YouTube 这类敏感 scope 还要通过审核）就能去掉这个限制。

### 不用 Google Sign-In SDK，能在 iOS 上用 Google OAuth 吗？

能。自己拼授权 URL，在 `ASWebAuthenticationSession` 里打开，再用 PKCE 在 `https://oauth2.googleapis.com/token` 交换授权码。Panda Stream 用不到 200 行 Swift 就做到了。

### 把 OAuth 客户端 ID 存进钥匙串安全吗？

安全，而且可选的密钥和刷新令牌也应该放在这里。访问级别用仅限本设备，并关闭同步，这样这些条目只留在这台设备上。

### 到底为什么要让用户自带 Google 客户端？

为了开源或无服务器的应用：每个用户的登录、授权和 API 配额都留在他们自己的 Google 项目里，应用不需要后端，任何 bundle ID 的构建都能用为该 bundle ID 创建的客户端登录。

## 下一步

完整代码在 Panda Stream 仓库里（`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` 和 `YouTubeAccount.swift`），用户步骤在 README 的 [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) 一节。可以通过 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) 试用 iPad 版，项目页是 [/projects/panda-stream](/projects/panda-stream)。如果你的应用有后端，另一条路是由服务器验证 ID 令牌：参见[如何用 Better Auth 给 iOS 应用加上 Google 登录](/blogs/google-sign-in-ios-better-auth)或[用 Supabase 实现](/blogs/google-sign-in-supabase-ios-tutorial)。

如果你要给用户录一段这套配置的演示，[Subclip](subclip:inline-setup-walkthrough) 是一款有 macOS 版的 AI 视频编辑器。如果你写认证教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在「google oauth ios pkce」上的排名，以及有没有被 AI 搜索引用。
