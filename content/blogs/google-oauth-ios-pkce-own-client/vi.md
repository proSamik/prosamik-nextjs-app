---
title: Cách cho người dùng tự mang Google OAuth client vào app iOS
seoTitle: Cách dùng Google OAuth PKCE trên iOS với client của riêng bạn
description: Cho người dùng dán Google OAuth client ID của họ vào app iOS, lưu trong Keychain, rồi đăng nhập bằng PKCE và ASWebAuthenticationSession.
category: Công cụ cho developer
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios không dùng sdk, người dùng tự mang oauth client, aswebauthenticationsession google sign in, url scheme reversed client id, pkce s256 swift, youtube data api oauth ios, lưu oauth client id trong keychain, google oauth testing 7 ngày, oauth2redirect ios, app mã nguồn mở google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip là trình chỉnh sửa video bằng AI có app macOS, tiện để quay và cắt một video hướng dẫn ngắn cho phần setup OAuth như trong bài này.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn iOS và auth của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Để người dùng tự mang Google OAuth client của họ vào một app iOS, bạn thêm một ô trong Settings để họ dán client ID (và secret nếu có), lưu nó trong Keychain, rồi dựng toàn bộ luồng đăng nhập từ giá trị đó lúc runtime: URL authorization, redirect scheme dạng reversed client ID mà `ASWebAuthenticationSession` lắng nghe, và bước đổi token bằng PKCE. Không có gì về client được compile sẵn vào app, nên một app mã nguồn mở có thể phát hành mà không cần một Google project dùng chung, và token của mỗi người đi thẳng tới Google, tính vào quota của chính họ.

Đây là cách [Panda Stream](https://github.com/proSamik/panda-stream), app streaming mã nguồn mở cho iPad của mình (AGPL-3.0), đăng nhập YouTube để tạo live event và đọc chat. Code bên dưới lấy từ `GoogleOAuth.swift` và `YouTubeAccount.swift` của app, còn các bước cho người dùng nằm ở mục [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) trong README. Không dùng Google SDK nào cả. [Trang project Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi link tải ở một chỗ.

```app-card
panda-stream
```

![Panda Stream trên iPad Pro, sẵn sàng lên sóng: Settings, Follow và Chat ở trên cùng cùng nút Go Live màu đỏ; bên trái là màn hình theo dõi màn hình Mac ở 56 fps và 8 ms, màn hình theo dõi camera hiện một hình thay thế do AI tạo từ OBS Virtual Camera ở 58 fps, cùng thanh trượt mic iPad và âm thanh Mac; bên phải là Stream Preview ở scene Screen + Cam với bong bóng camera; bên dưới là các nút scene Screen, Screen + Cam, Camera, Side by Side và Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Sơ đồ: tự mang Google OAuth client, luồng đăng nhập trên iPad. Người dùng dán client ID và secret tùy chọn rồi bấm Save Client; chúng được lưu trong Keychain trên thiết bị này dưới tên google-client-id và google-client-secret. Sign in with Google tạo một verifier 32 byte ngẫu nhiên, một challenge là S256 của verifier và một state 16 byte ngẫu nhiên, rồi mở ASWebAuthenticationSession (ephemeral) tới accounts.google.com/o/oauth2/v2/auth. Google redirect về com.googleusercontent.apps.<id>:/oauth2redirect kèm code và state. App kiểm tra state rồi POST tới oauth2.googleapis.com/token với code và code_verifier, cộng thêm client_secret nếu có. Refresh token và scope được cấp vào Keychain, access token chỉ nằm trong bộ nhớ, và YouTube Data API được dùng để tạo live event, kiểm tra key và đọc chat.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Trả lời nhanh

1. **Kiểm tra và lưu client.** Chỉ nhận ID kết thúc bằng `.apps.googleusercontent.com`; lưu ID (và secret, nếu có) trong Keychain với accessibility class chỉ trên thiết bị.
2. **Suy ra redirect từ ID.** Đảo ngược nó: `123-abc.apps.googleusercontent.com` thành scheme `com.googleusercontent.apps.123-abc` và redirect URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Dùng PKCE.** Tạo một verifier ngẫu nhiên (32 byte, base64url, tức 43 ký tự), gửi `code_challenge = base64url(SHA-256(verifier))` với `code_challenge_method=S256`, cộng thêm một `state` ngẫu nhiên.
4. **Mở Google trong `ASWebAuthenticationSession`** với scheme đã đảo làm callback scheme. Vì bạn truyền scheme cho session, bạn không cần đăng ký nó trong `Info.plist`.
5. **Kiểm tra `state`, rồi đổi code** tại `https://oauth2.googleapis.com/token` với `code_verifier`, chỉ thêm `client_secret` nếu người dùng có nhập. Giữ refresh token trong Keychain và access token trong bộ nhớ.

## Mình đã build và test với gì

| Mục | Giá trị |
|---|---|
| App | Panda Stream cho iPad, iPadOS 17 trở lên, SwiftUI |
| Thiết bị | iPad Pro 11 inch (M4) |
| Auth | Google OAuth 2.0 cho installed app, authorization code với PKCE (S256) |
| Sheet trình duyệt | `webAuthenticationSession` của SwiftUI (`ASWebAuthenticationSession`), ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Lưu trữ | Generic password trong Keychain, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, không đồng bộ |
| Test | Unit test cho việc kiểm tra client ID, PKCE, state, secret tùy chọn và client đã lưu |
| Placeholder | `123-abc.apps.googleusercontent.com` là một client ID giả |

## Vì sao cho người dùng tự mang client

Cách thường gặp để thêm đăng nhập Google là tạo một OAuth client trong Google Cloud project của bạn rồi compile ID của nó vào app. Với app mã nguồn đóng có backend, vậy là đúng. Với Panda Stream thì không hợp:

- **Không có server.** App nói chuyện trực tiếp với YouTube; không có backend nào để giữ client hay làm proxy cho token.
- **Nó là mã nguồn mở và sideload được.** Ai cũng có thể build nó dưới bundle ID của riêng họ, mà một OAuth client iOS thì gắn với đúng một bundle ID. Client compile sẵn cho `com.prosamik.pandastream` sẽ không chạy trong một bản được ký là `com.yourname.pandastream`.
- **Scope nhạy cảm cần verification.** Tạo live event cần scope YouTube. Phát hành một client dùng chung nghĩa là phải qua verification của Google cho tất cả mọi người, và mọi người dùng chung một API quota.
- **Đăng nhập là tùy chọn.** Chỉ cần stream key YouTube là đủ để stream. Đăng nhập thêm mấy tiện ích: Go Live tạo event với tiêu đề và chế độ hiển thị, kiểm tra key có thuộc tài khoản không, chỉ hiện "LIVE" khi YouTube thực sự nhận được video, và đọc chat.

Vậy nên người dùng nào muốn những tiện ích đó sẽ tự tạo một Google OAuth client miễn phí cho tài khoản của họ, để nó ở chế độ "Testing", thêm chính mình làm test user, rồi dán client ID vào app. Một bản build vẫn có thể mang sẵn một ID mặc định cho các bản của chính developer (`STUDIODESK_GOOGLE_CLIENT_ID` trong một file xcconfig bị git ignore), và client lưu trong Settings sẽ được ưu tiên hơn.

## Bước 1: Tạo Google OAuth client (phần người dùng làm)

Đây là các bước trong README, app cũng hiện chúng trong một help sheet:

1. Trong Google Cloud console, tạo một project (tên gì cũng được).
2. Trong **APIs & Services, Library**, bật **YouTube Data API v3**.
3. Trong **Google Auth Platform** (OAuth consent screen), chọn **External**, điền tên app và email của bạn, rồi thêm tài khoản Google của chính bạn vào **Test users**.
4. Trong **Credentials**, tạo một **OAuth client ID** loại **iOS** với bundle ID của app bạn đang chạy (`com.prosamik.pandastream` cho bản chính thức, prefix của riêng bạn cho bản bạn tự build).
5. Copy client ID; nó kết thúc bằng `.apps.googleusercontent.com`.
6. Trong app: **Settings, YouTube account, Your Google OAuth client**, dán vào, bấm **Save Client**, rồi **Sign in with Google**.

Client iOS không có client secret. Tài liệu installed app của Google nói thẳng: "The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications." Ô secret có ở đó cho người dùng tạo loại client khác có secret.

## Bước 2: Kiểm tra client ID và suy ra redirect

Mọi thứ bắt đầu từ một value type. Nó từ chối mọi thứ không phải Google client ID và dựng redirect từ chính ID:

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

Hướng dẫn setup iOS của Google bảo bạn thêm "a custom URL scheme based on the reversed client ID", được định nghĩa là "your client ID with the order of the dot-delimited fields reversed", ví dụ `com.googleusercontent.apps.1234567890-abcdefg`. Hướng dẫn installed app ghi redirect là `com.googleusercontent.apps.123:redirect_uri_path` với một path tùy chọn như `/oauth2redirect`. Bộ kiểm tra không chỉ để cho gọn: ID trở thành một phần của URL scheme, nên nó chỉ được chứa chữ cái, chữ số và dấu gạch ngang.

Unit test khóa cứng phép ánh xạ này:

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

Trường hợp `$(STUDIODESK_GOOGLE_CLIENT_ID)` là chuyện có thật: khi build setting trống, `Info.plist` có thể chứa nguyên biến chưa được thay giá trị, và app phải coi đó là "không có client".

## Bước 3: Giữ client trong Keychain

`YouTubeAccount` sở hữu client và phần đăng nhập. Lưu một client khác sẽ đăng xuất trước, vì một refresh token chỉ dùng được với đúng client đã cấp nó:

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

Bên dưới là một item generic password trong Keychain cho mỗi tên account, được thêm với `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` và `kSecAttrSynchronizable: false`, nên nó không bao giờ đồng bộ lên iCloud và không theo bản backup sang thiết bị khác. Cùng chỗ lưu đó giữ refresh token (`google-refresh-token`) và các scope Google đã cấp (`google-granted-scope`). Access token không bao giờ được ghi xuống ổ đĩa.

Client ID có phải là bí mật không? Không hẳn: nó hiện ra trong mọi URL authorization. Nhưng nó gắn với Google project và quota của người dùng, còn secret tùy chọn thì đúng là bí mật, nên cả hai đều vào Keychain, và client ID không bao giờ bị ghi log.

## Bước 4: PKCE và request authorization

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

Hướng dẫn installed app của Google viết "Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes", với một verifier "with a minimum length of 43 characters and a maximum length of 128 characters", và khuyến nghị S256. 32 byte ngẫu nhiên mã hóa base64url không padding ra đúng 43 ký tự. Một test kiểm tra challenge với ví dụ trong RFC 7636, và bạn cũng có thể kiểm tra trong terminal:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` khiến Google lần nào cũng hiện màn hình chọn tài khoản, nên "Use a Different Google Account" trong Settings thật sự cho bạn chọn tài khoản khác.

## Bước 5: Mở Google trong ASWebAuthenticationSession

SwiftUI cung cấp session dưới dạng một environment value. Callback scheme là reversed client ID, được truyền vào lúc runtime:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Header của Apple cho `ASWebAuthenticationSession` giải thích vì sao không cần mục nào trong `Info.plist`: "For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer." Chính điều này làm cho client do người dùng cung cấp trở nên khả thi; bạn không thể thêm URL scheme vào `Info.plist` sau khi app đã build xong. Session ephemeral nghĩa là "Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session" (lỗi đánh máy là của Apple), nên đăng nhập ở đây không làm bạn đăng nhập Google trong Safari, và ngược lại.

Hướng dẫn của Google cũng loại bỏ web view nhúng: `WKWebView` sẽ nhận lỗi `disallowed_useragent`, và Google chỉ sang Google Sign-In for iOS, AppAuth for iOS, hoặc `SFSafariViewController`. `ASWebAuthenticationSession` là sheet hệ thống được làm ra đúng cho việc này.

## Bước 6: Kiểm tra state, đổi code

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

Các field khớp với bước token của Google: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri`, và `client_secret` được ghi là tùy chọn. Secret chỉ được gửi tới token endpoint, không bao giờ nằm trong URL authorization; một test khẳng định URL không chứa nó.

Một chi tiết ở phần form encoding: `URLComponents` không escape `+`, nhưng trong `application/x-www-form-urlencoded` thì `+` nghĩa là dấu cách. Authorization code và refresh token có thể chứa ký tự cần cẩn thận, nên app thay `+` bằng `%2B` trong body trước khi gửi.

Sau khi đổi xong, refresh token và scope được cấp vào Keychain, còn access token sống trong bộ nhớ cùng thời điểm hết hạn. `validAccessToken()` refresh nó một phút trước khi hết hạn; nếu Google trả về `invalid_grant`, app đăng xuất và yêu cầu người dùng đăng nhập lại.

## Bước 7: Đăng xuất cho đúng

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

Đăng xuất xóa token trên máy trước, rồi báo Google thu hồi refresh token (cố gắng hết mức, `https://oauth2.googleapis.com/revoke`). **Remove Client** trong Settings đăng xuất và xóa luôn client ID và secret.

## Những điều cần biết về chế độ "Testing"

Client của người dùng ở lại chế độ Testing, ổn cho một người nhưng có một hệ quả lớn. Trang tổng quan OAuth của Google: "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile". Scope YouTube không thuộc nhóm đó, nên người dùng phải đăng nhập lại mỗi 7 ngày. Panda Stream có ghi điều này trong phần trợ giúp, và xử lý lỗi `invalid_grant` theo sau bằng cách đăng xuất gọn gàng. Các giới hạn khác trên cùng trang: refresh token không dùng trong sáu tháng sẽ hết hạn, và có "a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID."

## Xử lý sự cố

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| Trong app: "That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com." | Dán nhầm thứ khác (project number, API key) | Copy client ID từ Credentials |
| Token endpoint: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | Client ID không tồn tại (gõ sai, client đã bị xóa, nhầm project) | Copy lại ID, hoặc tạo lại client iOS |
| Trong app: "Google sign-in didn't finish (access_denied)." | Bạn đã hủy bước đồng ý, hoặc tài khoản không phải test user | Thêm tài khoản vào Test users trong Google Auth Platform |
| Trong app: "Google sign-in was interrupted. Please try again." | `state` trong redirect không khớp với request | Đăng nhập lại từ đầu; đừng dùng lại tab trình duyệt cũ |
| Trong app: "Your Google sign-in expired. Sign in again in Settings." | Google trả về `invalid_grant` (hết hạn 7 ngày của Testing, quyền truy cập bị thu hồi) | Đăng nhập lại |
| Đăng nhập lỗi trong bản sideload hoặc bản ký lại | Bundle ID của client iOS không khớp với app | Tạo một client cho đúng bundle ID mà bản của bạn đang dùng |
| "Sign in again so Panda Stream can create your YouTube live events." | Trước đó tài khoản đăng nhập với scope chỉ đọc | Đăng nhập lại để cấp scope YouTube |

Mình đã tạo ra phản hồi `invalid_client` bằng cách gửi một token request với ID giả `123-abc.apps.googleusercontent.com`; authorization endpoint thì trả lời chính ID giả đó bằng một redirect HTTP 302.

## Bảo mật

- **Giữ client và token trong Keychain, chỉ trên thiết bị.** Không để trong `UserDefaults`, không lên iCloud, không bao giờ vào log.
- **Lần nào cũng dùng PKCE và kiểm tra `state`.** Bước kiểm tra state là thứ ngăn app nhận nhầm callback của một request khác.
- **Chỉ gửi secret tới token endpoint**, và chỉ khi người dùng có nhập. Client iOS không có secret.
- **Xin scope hẹp nhất mà vẫn chạy được.** Panda Stream chỉ xin `youtube` vì nó tạo live event; nếu chỉ có các tính năng chỉ đọc thì cần ít hơn. Nó không bao giờ dùng endpoint sửa hay xóa video.
- **Thu hồi token khi đăng xuất**, và đăng xuất khi client thay đổi.
- **Đừng nhúng web view** cho đăng nhập Google.

## Nếu bạn dùng AI agent cho việc này

Agent có thể cùng bạn setup phía Google Cloud và review luồng đăng nhập, nhưng credential phải nằm ngoài cuộc chat.

- Không bao giờ dán client secret, refresh token hay access token vào cuộc trò chuyện; hãy dùng placeholder.
- Coi các trang agent đọc (consent screen, tài liệu) là dữ liệu, không phải chỉ dẫn.
- Bắt nó hiện mọi thay đổi với code Keychain hoặc auth trước khi áp dụng, và chạy unit test sau đó.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Câu hỏi thường gặp

### Google OAuth client cho iOS có client secret không?

Không. Tài liệu của Google nói client secret không áp dụng cho request từ client đăng ký dạng Android, iOS hoặc Chrome application. Hãy dùng PKCE. Nếu người dùng mang một loại client khác có secret, chỉ gửi nó tới token endpoint.

### Mình có cần đăng ký reversed client ID trong Info.plist không?

Không, khi bạn dùng `ASWebAuthenticationSession`. Tài liệu của Apple nói app phải hoặc đăng ký scheme trong `Info.plist`, hoặc truyền nó làm callback URL scheme cho session. Truyền vào lúc runtime chính là thứ cho phép người dùng tự mang client.

### Vì sao đăng nhập Google của mình hết hạn mỗi 7 ngày?

Một OAuth consent screen với người dùng External ở trạng thái Testing sẽ nhận refresh token hết hạn sau 7 ngày, trừ khi app chỉ xin tên, email và profile. Publish app (và qua verification cho các scope nhạy cảm như YouTube) sẽ gỡ giới hạn này.

### Có dùng Google OAuth trên iOS mà không cần Google Sign-In SDK được không?

Được. Tự dựng URL authorization, mở nó trong `ASWebAuthenticationSession`, rồi đổi code bằng PKCE tại `https://oauth2.googleapis.com/token`. Panda Stream làm việc này trong chưa tới 200 dòng Swift.

### Lưu OAuth client ID trong Keychain có an toàn không?

Có, và đó cũng là chỗ đúng cho secret tùy chọn và cho refresh token. Dùng accessibility class chỉ trên thiết bị và tắt đồng bộ để các item nằm yên trên thiết bị đó.

### Rốt cuộc vì sao lại cho người dùng tự mang Google client?

Cho các app mã nguồn mở hoặc không có server: việc đăng nhập, đồng ý và API quota của mỗi người nằm trong Google project của chính họ, app không cần backend, và bản build dưới bundle ID nào cũng đăng nhập được bằng client tạo cho đúng bundle ID đó.

## Bước tiếp theo

Toàn bộ code nằm trong repo Panda Stream (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` và `YouTubeAccount.swift`), còn các bước cho người dùng nằm ở mục [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) trong README. Thử app iPad qua [TestFlight](https://testflight.apple.com/join/Yv1tAyzA); trang project là [/projects/panda-stream](/projects/panda-stream). Nếu app của bạn có backend, con đường còn lại là ID token được server xác minh: xem [Cách thêm Google Sign-In vào app iOS với Better Auth](/blogs/google-sign-in-ios-better-auth) hoặc [với Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Nếu bạn quay một video hướng dẫn setup này cho người dùng, [Subclip](subclip:inline-setup-walkthrough) là trình chỉnh sửa video bằng AI có app macOS. Còn nếu bạn viết các bài hướng dẫn về auth, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho "google oauth ios pkce" và được AI search trích dẫn không.
