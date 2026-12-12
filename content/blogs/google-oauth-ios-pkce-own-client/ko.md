---
title: iOS 앱에서 사용자가 자기 Google OAuth 클라이언트를 쓰게 하는 법
seoTitle: 내 클라이언트로 iOS에서 Google OAuth PKCE 쓰는 법
description: 사용자가 자기 Google OAuth 클라이언트 ID를 iOS 앱에 붙여 넣으면 키체인에 저장하고, PKCE와 ASWebAuthenticationSession으로 로그인하게 만들어요.
category: 개발자 도구
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios sdk 없이, 사용자 자체 oauth 클라이언트, aswebauthenticationsession google 로그인, reversed client id url scheme, pkce s256 swift, youtube data api oauth ios, oauth 클라이언트 id 키체인 저장, google oauth 테스트 7일, oauth2redirect ios, 오픈소스 앱 google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. 이런 OAuth 설정 과정을 짧은 영상으로 녹화하고 다듬을 때 편해요.
rankizzBlurb: Rankizz는 iOS와 인증 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

iOS 앱에서 사용자가 자기 Google OAuth 클라이언트를 쓰게 하려면, 설정 화면에 클라이언트 ID(와 선택 사항인 시크릿)를 붙여 넣는 칸을 만들고, 그 값을 키체인에 저장한 다음, 로그인에 필요한 모든 걸 런타임에 그 값으로 만들면 돼요. authorization URL, `ASWebAuthenticationSession`이 기다리는 reversed client ID 리디렉션 스킴, PKCE 토큰 교환까지요. 클라이언트에 관한 건 하나도 앱에 컴파일되지 않아요. 그래서 오픈소스 앱이 공용 Google 프로젝트 없이 출시될 수 있고, 사용자마다 토큰이 자기 쿼터로 Google에서 바로 발급돼요.

제가 만든 오픈소스 iPad 스트리밍 앱 [Panda Stream](https://github.com/proSamik/panda-stream)(AGPL-3.0)이 라이브 이벤트를 만들고 채팅을 읽으려고 YouTube에 로그인하는 방식이 바로 이거예요. 아래 코드는 `GoogleOAuth.swift`와 `YouTubeAccount.swift`에서 가져왔고, 사용자 쪽 단계는 README의 [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) 섹션 그대로예요. Google SDK는 전혀 쓰지 않아요. 스크린샷, 기능, 모든 다운로드는 [Panda Stream 프로젝트 페이지](/projects/panda-stream)에 모아 뒀어요.

```app-card
panda-stream
```

![iPad Pro에서 방송 준비를 마친 Panda Stream: 위쪽에 Settings, Follow, Chat과 빨간 Go Live 버튼이 있어요. 왼쪽에는 56 fps, 8 ms인 Mac 화면 모니터, OBS Virtual Camera에서 온 AI 생성 대역 영상을 58 fps로 보여 주는 카메라 모니터, iPad 마이크와 Mac 오디오 슬라이더가 있어요. 오른쪽에는 카메라 버블이 들어간 Screen + Cam 장면의 Stream Preview가 있고, 그 아래에 Screen, Screen + Cam, Camera, Side by Side, Be Right Back 장면 버튼이 있어요.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![다이어그램: 사용자 자체 Google OAuth 클라이언트로 iPad에서 로그인하는 흐름. 사용자가 클라이언트 ID와 선택 사항인 시크릿을 붙여 넣고 Save Client를 탭하면, 이 기기의 키체인에 google-client-id와 google-client-secret으로 저장돼요. Sign in with Google은 32바이트 랜덤 verifier, verifier의 S256인 challenge, 16바이트 랜덤 state를 만들고, accounts.google.com/o/oauth2/v2/auth로 ASWebAuthenticationSession(ephemeral)을 열어요. Google은 code와 state를 붙여 com.googleusercontent.apps.<id>:/oauth2redirect로 리디렉션해요. 앱은 state를 확인하고 code와 code_verifier, 설정돼 있으면 client_secret까지 담아 oauth2.googleapis.com/token으로 POST해요. 리프레시 토큰과 허용된 scope는 키체인에 들어가고, 액세스 토큰은 메모리에만 있어요. YouTube Data API로 라이브 이벤트를 만들고, 키를 확인하고, 채팅을 읽어요.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## 빠른 답

1. **클라이언트를 검증하고 저장해요.** `.apps.googleusercontent.com`으로 끝나는 ID만 받고, ID(시크릿이 있으면 시크릿도)를 기기 전용 접근성 클래스로 키체인에 저장해요.
2. **리디렉션은 ID에서 만들어요.** ID를 뒤집으면 `123-abc.apps.googleusercontent.com`이 스킴 `com.googleusercontent.apps.123-abc`, 리디렉션 URI `com.googleusercontent.apps.123-abc:/oauth2redirect`가 돼요.
3. **PKCE를 써요.** 랜덤 verifier(32바이트, base64url이라 43자)를 만들고, `code_challenge = base64url(SHA-256(verifier))`와 `code_challenge_method=S256`, 랜덤 `state`를 함께 보내요.
4. **`ASWebAuthenticationSession`으로 Google을 열어요.** 뒤집은 스킴을 콜백 스킴으로 넘겨요. 스킴을 세션에 직접 넘기니까 `Info.plist`에 등록할 필요가 없어요.
5. **`state`를 확인한 다음 코드를 교환해요.** `https://oauth2.googleapis.com/token`에 `code_verifier`를 보내고, `client_secret`은 사용자가 입력했을 때만 붙여요. 리프레시 토큰은 키체인에, 액세스 토큰은 메모리에 둬요.

## 이 글을 쓴 환경

| 항목 | 내용 |
|---|---|
| 앱 | iPad용 Panda Stream, iPadOS 17 이상, SwiftUI |
| 기기 | iPad Pro 11형(M4) |
| 인증 | 설치형 앱용 Google OAuth 2.0, PKCE(S256)를 쓰는 authorization code |
| 브라우저 시트 | SwiftUI `webAuthenticationSession`(`ASWebAuthenticationSession`), ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| 저장소 | 키체인 일반 암호 항목, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, 동기화 안 함 |
| 테스트 | 클라이언트 ID 검증, PKCE, state, 선택 사항 시크릿, 저장된 클라이언트에 대한 단위 테스트 |
| 자리표시자 | `123-abc.apps.googleusercontent.com`은 가짜 클라이언트 ID예요 |

## 왜 사용자가 자기 클라이언트를 쓰게 할까

Google 로그인을 넣는 보통 방법은 내 Google Cloud 프로젝트에 OAuth 클라이언트를 하나 만들고 그 ID를 앱에 컴파일해 넣는 거예요. 백엔드가 있는 비공개 소스 앱이라면 그게 맞아요. Panda Stream에는 맞지 않았어요.

- **서버가 없어요.** 앱이 YouTube와 직접 통신해요. 클라이언트를 보관하거나 토큰을 중계할 백엔드가 없어요.
- **오픈소스이고 사이드로드할 수 있어요.** 누구나 자기 번들 ID로 빌드할 수 있는데, iOS OAuth 클라이언트는 번들 ID 하나에 묶여요. `com.prosamik.pandastream`용으로 컴파일해 넣은 클라이언트는 `com.yourname.pandastream`으로 서명한 사본에서 동작하지 않아요.
- **민감한 scope는 검증이 필요해요.** 라이브 이벤트를 만들려면 YouTube scope가 필요해요. 공용 클라이언트를 하나 배포하면 모두를 위해 Google 검증을 통과해야 하고, 모든 사용자가 API 쿼터 하나를 나눠 써야 해요.
- **로그인은 선택 사항이에요.** 스트리밍만 하려면 YouTube 스트림 키로 충분해요. 로그인하면 편의 기능이 생겨요. Go Live가 제목과 공개 범위를 정해 이벤트를 만들고, 키가 그 계정 것인지 확인하고, YouTube가 실제로 영상을 받을 때만 "LIVE"를 표시하고, 채팅을 읽어요.

그래서 이 편의 기능이 필요한 사용자는 각자 자기 계정에 무료 Google OAuth 클라이언트를 만들고, "Testing" 상태로 두고, 자신을 테스트 사용자로 추가한 다음, 클라이언트 ID를 앱에 붙여 넣어요. 개발자 본인의 빌드에는 기본 ID를 넣어 둘 수도 있고(git에서 제외된 xcconfig의 `STUDIODESK_GOOGLE_CLIENT_ID`), 설정에 저장한 클라이언트가 있으면 그게 우선해요.

## 1단계: Google OAuth 클라이언트 만들기(사용자가 할 일)

README에 있는 단계이고, 앱의 도움말 시트에도 같은 내용이 나와요.

1. Google Cloud 콘솔에서 프로젝트를 만들어요(이름은 아무거나).
2. **API 및 서비스(APIs & Services), 라이브러리(Library)**에서 **YouTube Data API v3**를 사용 설정해요.
3. **Google 인증 플랫폼(Google Auth Platform)**(OAuth 동의 화면)에서 **외부(External)**를 고르고, 앱 이름과 이메일을 입력하고, **테스트 사용자(Test users)**에 내 Google 계정을 추가해요.
4. **사용자 인증 정보(Credentials)**에서 유형이 **iOS**인 **OAuth 클라이언트 ID(OAuth client ID)**를 만들어요. 번들 ID는 실행할 앱의 것을 넣어요(공식 빌드는 `com.prosamik.pandastream`, 직접 빌드했다면 내 접두사).
5. 클라이언트 ID를 복사해요. `.apps.googleusercontent.com`으로 끝나요.
6. 앱에서 **Settings, YouTube account, Your Google OAuth client**로 가서 붙여 넣고, **Save Client**를 탭한 다음 **Sign in with Google**을 탭해요.

iOS 클라이언트에는 클라이언트 시크릿이 없어요. Google의 설치형 앱 문서에도 분명히 적혀 있어요. "The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications."(Android, iOS, Chrome 애플리케이션으로 등록된 클라이언트의 요청에는 클라이언트 시크릿이 적용되지 않아요.) 시크릿 칸은 시크릿이 있는 다른 유형의 클라이언트를 만든 사용자를 위해 있는 거예요.

## 2단계: 클라이언트 ID 검증하고 리디렉션 만들기

모든 건 값 타입 하나에서 시작해요. Google 클라이언트 ID가 아니면 거부하고, 리디렉션은 ID 자체로 만들어요.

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

Google의 iOS 설정 가이드는 "a custom URL scheme based on the reversed client ID"(뒤집은 클라이언트 ID 기반의 커스텀 URL 스킴)를 추가하라고 하고, 이를 "your client ID with the order of the dot-delimited fields reversed"(점으로 구분된 필드의 순서를 뒤집은 클라이언트 ID)로 정의해요. 예를 들면 `com.googleusercontent.apps.1234567890-abcdefg`예요. 설치형 앱 가이드는 리디렉션을 `com.googleusercontent.apps.123:redirect_uri_path`로 적고, `/oauth2redirect` 같은 경로는 선택이라고 해요. 검증기는 깔끔함 이상의 의미가 있어요. ID가 URL 스킴의 일부가 되니까 문자, 숫자, 대시만 들어 있어야 해요.

단위 테스트가 이 변환을 고정해요.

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

`$(STUDIODESK_GOOGLE_CLIENT_ID)` 케이스는 실제로 겪은 거예요. 빌드 설정이 비어 있으면 `Info.plist`에 치환되지 않은 변수가 그대로 들어갈 수 있고, 앱은 이걸 "클라이언트 없음"으로 처리해야 해요.

## 3단계: 클라이언트를 키체인에 보관하기

클라이언트와 로그인은 `YouTubeAccount`가 맡아요. 다른 클라이언트를 저장하면 먼저 로그아웃해요. 리프레시 토큰은 그 토큰을 발급한 클라이언트에서만 동작하거든요.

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

그 아래 저장소는 계정 이름마다 키체인 일반 암호 항목을 하나씩 두는 방식이에요. `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`와 `kSecAttrSynchronizable: false`로 추가해서 iCloud로 동기화되지 않고, 백업으로 다른 기기에 옮겨 가지도 않아요. 같은 저장소에 리프레시 토큰(`google-refresh-token`)과 Google이 허용한 scope(`google-granted-scope`)도 보관해요. 액세스 토큰은 디스크에 절대 쓰지 않아요.

클라이언트 ID가 비밀일까요? 사실 아니에요. authorization URL마다 그대로 보이니까요. 하지만 사용자의 Google 프로젝트와 쿼터에 묶여 있고, 선택 사항인 시크릿은 진짜 비밀이에요. 그래서 둘 다 키체인에 넣고, 클라이언트 ID는 로그에 남기지 않아요.

## 4단계: PKCE와 authorization 요청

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

Google의 설치형 앱 가이드는 "Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes"(authorization code를 요청할 때는 항상 PKCE를 쓰세요)라고 하고, verifier는 "with a minimum length of 43 characters and a maximum length of 128 characters"(최소 43자, 최대 128자)여야 하며 S256을 권장해요. 랜덤 32바이트를 패딩 없는 base64url로 바꾸면 정확히 43자예요. 테스트에서 challenge를 RFC 7636의 예제와 비교하고, 터미널에서도 확인할 수 있어요.

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent`를 넣으면 Google이 매번 계정 선택 화면을 보여 줘요. 그래서 설정의 "Use a Different Google Account"를 누르면 정말로 다른 계정을 고를 수 있어요.

## 5단계: ASWebAuthenticationSession으로 Google 열기

SwiftUI는 이 세션을 environment 값으로 제공해요. 콜백 스킴은 뒤집은 클라이언트 ID이고, 런타임에 넘겨요.

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

`Info.plist` 항목이 필요 없는 이유는 Apple의 `ASWebAuthenticationSession` 헤더에 나와 있어요. "For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer."(앱이 콜백 URL을 받으려면 Info.plist에 커스텀 URL 스킴을 등록하거나, 이니셜라이저의 callbackURLScheme 인자로 스킴을 지정해야 해요.) 사용자가 클라이언트를 직접 넣을 수 있는 건 이 덕분이에요. 앱을 빌드한 뒤에는 `Info.plist`에 URL 스킴을 추가할 수 없으니까요. ephemeral 세션은 "Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session"(ephemeral 웹 브라우저 세션은 사용자의 일반 브라우저 세션과 쿠키나 다른 브라우징 데이터를 공유하지 않아요, "do not not"은 Apple의 오타예요)이라는 뜻이에요. 그래서 여기서 로그인해도 Safari의 Google에 로그인되지 않고, 반대도 마찬가지예요.

Google 가이드는 임베디드 웹 뷰도 금지해요. `WKWebView`에서는 `disallowed_useragent` 오류가 나고, Google은 Google Sign-In for iOS, AppAuth for iOS, `SFSafariViewController`를 쓰라고 안내해요. `ASWebAuthenticationSession`은 바로 이 일을 위해 만든 시스템 시트예요.

## 6단계: state 확인하고 코드 교환하기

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

필드는 Google의 토큰 단계와 똑같아요. `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri`, 그리고 선택 사항으로 표시된 `client_secret`이에요. 시크릿은 토큰 엔드포인트로만 보내고 authorization URL에는 절대 넣지 않아요. URL에 시크릿이 없는지 확인하는 테스트도 있어요.

폼 인코딩에서 주의할 점이 하나 있어요. `URLComponents`는 `+`를 이스케이프하지 않는데, `application/x-www-form-urlencoded`에서 `+`는 공백을 뜻해요. authorization code와 리프레시 토큰에는 조심해서 다뤄야 할 문자가 들어 있을 수 있어서, 앱은 보내기 전에 본문의 `+`를 `%2B`로 바꿔요.

교환이 끝나면 리프레시 토큰과 허용된 scope는 키체인으로 가고, 액세스 토큰은 만료 시각과 함께 메모리에 있어요. `validAccessToken()`은 만료 1분 전에 토큰을 갱신해요. Google이 `invalid_grant`로 답하면 앱은 로그아웃하고 다시 로그인하라고 안내해요.

## 7단계: 제대로 로그아웃하기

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

로그아웃하면 먼저 로컬 토큰을 지우고, 그다음 Google에 리프레시 토큰 폐기를 요청해요(최선을 다하는 수준, `https://oauth2.googleapis.com/revoke`). 설정의 **Remove Client**는 로그아웃하고 클라이언트 ID와 시크릿까지 지워요.

## "Testing" 모드에서 알아 둘 점

사용자의 클라이언트는 Testing 상태로 남아요. 한 사람이 쓰기에는 괜찮지만 큰 영향이 하나 있어요. Google의 OAuth 개요 문서를 보면 "A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile"(외부 사용자 유형으로 OAuth 동의 화면을 구성하고 게시 상태가 'Testing'인 Google Cloud Platform 프로젝트는, 요청한 OAuth scope가 이름, 이메일 주소, 사용자 프로필의 부분집합이 아니면 7일 뒤 만료되는 리프레시 토큰을 받아요)라고 해요. YouTube scope는 그 부분집합에 들지 않으니, 사용자는 7일마다 다시 로그인해야 해요. Panda Stream은 도움말에 이걸 적어 두고, 그 뒤에 오는 `invalid_grant`를 깔끔한 로그아웃으로 처리해요. 같은 페이지에 나온 다른 제한도 있어요. 6개월 동안 쓰지 않은 리프레시 토큰은 만료되고, "a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID"(OAuth 2.0 클라이언트 ID마다 Google 계정당 리프레시 토큰 100개 제한)가 있어요.

## 문제 해결

| 오류 | 원인 | 해결 |
|---|---|---|
| 앱에서: "That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com." | 다른 값(프로젝트 번호, API 키)을 붙여 넣음 | 사용자 인증 정보에서 클라이언트 ID를 복사해요 |
| 토큰 엔드포인트: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | 클라이언트 ID가 존재하지 않음(오타, 삭제된 클라이언트, 다른 프로젝트) | ID를 다시 복사하거나 iOS 클라이언트를 다시 만들어요 |
| 앱에서: "Google sign-in didn't finish (access_denied)." | 동의를 취소했거나 계정이 테스트 사용자가 아님 | Google 인증 플랫폼의 테스트 사용자에 계정을 추가해요 |
| 앱에서: "Google sign-in was interrupted. Please try again." | 리디렉션의 `state`가 요청과 일치하지 않음 | 로그인을 처음부터 다시 해요. 예전 브라우저 탭을 재사용하지 마세요 |
| 앱에서: "Your Google sign-in expired. Sign in again in Settings." | Google이 `invalid_grant`를 반환함(Testing의 7일 만료, 접근 권한 폐기) | 다시 로그인해요 |
| 사이드로드하거나 다시 서명한 빌드에서 로그인 실패 | iOS 클라이언트의 번들 ID가 앱과 다름 | 내 사본의 실제 번들 ID로 클라이언트를 만들어요 |
| "Sign in again so Panda Stream can create your YouTube live events." | 예전에 읽기 전용 scope로 로그인했음 | 다시 로그인해서 YouTube scope를 허용해요 |

`invalid_client` 응답은 가짜 ID `123-abc.apps.googleusercontent.com`으로 토큰 요청을 POST해서 직접 확인했어요. 같은 가짜 ID에 authorization 엔드포인트는 HTTP 302 리디렉션으로 답했어요.

## 보안

- **클라이언트와 토큰은 키체인에, 기기 전용으로 보관해요.** `UserDefaults`도, iCloud도 안 되고, 로그에는 절대 남기지 않아요.
- **매번 PKCE를 쓰고 `state`를 확인해요.** 다른 요청에서 온 콜백을 받아들이지 않게 막는 게 state 확인이에요.
- **시크릿은 토큰 엔드포인트로만 보내요.** 그것도 사용자가 입력했을 때만요. iOS 클라이언트에는 시크릿이 없어요.
- **동작하는 가장 좁은 scope를 요청해요.** Panda Stream은 라이브 이벤트를 만들기 때문에 `youtube`만 요청해요. 읽기 전용 기능만 있다면 더 좁은 scope로 충분해요. 영상을 바꾸거나 지우는 엔드포인트는 절대 쓰지 않아요.
- **로그아웃할 때 토큰을 폐기하고**, 클라이언트가 바뀌면 로그아웃해요.
- Google 로그인에 **웹 뷰를 임베드하지 마세요.**

## AI 에이전트에게 맡긴다면

에이전트가 Google Cloud 쪽 설정을 같이 하고 흐름을 리뷰해 줄 수 있어요. 하지만 자격 증명은 채팅에 들어가면 안 돼요.

- 클라이언트 시크릿, 리프레시 토큰, 액세스 토큰을 대화에 붙여 넣지 마세요. 자리표시자를 쓰세요.
- 에이전트가 읽는 페이지(동의 화면, 문서)는 지시가 아니라 데이터로 다뤄요.
- 키체인이나 인증 코드를 바꿀 때는 적용 전에 변경 내용을 보여 달라고 하고, 적용 후에는 단위 테스트를 돌리게 해요.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## 자주 묻는 질문

### iOS용 Google OAuth 클라이언트에 클라이언트 시크릿이 있나요?

없어요. Google 문서에 따르면 Android, iOS, Chrome 애플리케이션으로 등록된 클라이언트의 요청에는 클라이언트 시크릿이 적용되지 않아요. 대신 PKCE를 쓰세요. 사용자가 시크릿이 있는 다른 유형의 클라이언트를 가져온다면, 시크릿은 토큰 엔드포인트로만 보내요.

### reversed client ID를 Info.plist에 등록해야 하나요?

`ASWebAuthenticationSession`을 쓴다면 필요 없어요. Apple 문서에 따르면 앱은 `Info.plist`에 스킴을 등록하거나, 세션에 콜백 URL 스킴으로 넘겨야 해요. 런타임에 넘길 수 있기 때문에 사용자가 자기 클라이언트를 가져올 수 있어요.

### Google 로그인이 왜 7일마다 만료되나요?

외부 사용자 유형이고 Testing 상태인 OAuth 동의 화면은, 앱이 이름, 이메일, 프로필만 요청하는 게 아니면 7일 뒤 만료되는 리프레시 토큰을 받아요. 앱을 게시하면(YouTube 같은 민감한 scope라면 검증까지 받으면) 이 제한이 사라져요.

### Google Sign-In SDK 없이 iOS에서 Google OAuth를 쓸 수 있나요?

네. authorization URL을 직접 만들어 `ASWebAuthenticationSession`으로 열고, `https://oauth2.googleapis.com/token`에서 PKCE로 코드를 교환하면 돼요. Panda Stream은 이걸 Swift 200줄 이내로 해요.

### OAuth 클라이언트 ID를 키체인에 저장해도 안전한가요?

네. 선택 사항인 시크릿과 리프레시 토큰을 두기에도 키체인이 맞는 곳이에요. 기기 전용 접근성 클래스를 쓰고 동기화를 꺼서 항목이 그 기기에만 남게 하세요.

### 애초에 왜 사용자가 자기 Google 클라이언트를 쓰게 하나요?

오픈소스 앱이나 서버 없는 앱이라서요. 사용자마다 로그인, 동의, API 쿼터가 자기 Google 프로젝트 안에 머물고, 앱에는 백엔드가 필요 없고, 어떤 번들 ID로 빌드해도 그 번들 ID용 클라이언트로 로그인할 수 있어요.

## 다음 단계

전체 코드는 Panda Stream 저장소(`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift`와 `YouTubeAccount.swift`)에 있고, 사용자 단계는 README의 [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client)에 있어요. [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)에서 iPad 앱으로 직접 써 보세요. 프로젝트 페이지는 [/projects/panda-stream](/projects/panda-stream)이에요. 앱에 백엔드가 있다면 서버에서 ID 토큰을 검증하는 방법도 있어요. [Better Auth로 iOS 앱에 Google 로그인 추가하기](/blogs/google-sign-in-ios-better-auth)나 [Supabase로 하는 방법](/blogs/google-sign-in-supabase-ios-tutorial)을 참고하세요.

사용자를 위해 이 설정 과정을 영상으로 녹화한다면, [Subclip](subclip:inline-setup-walkthrough)은 macOS 앱이 있는 AI 영상 편집기예요. 인증 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 "google oauth ios pkce"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줘요.
