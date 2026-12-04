---
title: Better Auth로 iOS 앱에 Google 로그인 붙이는 법 (네이티브 ID 토큰, Google SDK 없이)
seoTitle: Better Auth로 iOS Google 로그인 구현하기 (SDK 없이)
description: Better Auth로 SwiftUI 앱에 Google 로그인을 붙여요. iOS OAuth 클라이언트, ASWebAuthenticationSession의 PKCE, ID 토큰 로그인, 한 서버에서 여러 앱 처리까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: ios google 로그인 better auth
keywords: [better auth google 로그인 ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, google 로그인 sdk 없이, better auth 여러 client id, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip의 iPhone 앱은 Google, Apple, 이메일 코드 중 무엇으로 로그인해도 웹사이트와 같은 Better Auth 서버를 쓰기 때문에, 이용권과 프로젝트가 계정을 따라가요.
rankizzBlurb: Rankizz는 iOS와 인증 관련 가이드 글이 Google에서 순위가 어떤지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

이 가이드를 끝까지 따라 하면, SwiftUI 앱에 "Google로 계속하기" 버튼이 생기고 웹사이트에서 쓰는 것과 같은 Better Auth 계정으로 로그인할 수 있어요. 앱은 시스템 브라우저 시트에서 PKCE를 쓰는 표준 Google OAuth 흐름을 돌리고, ID 토큰을 받아 Better Auth에 넘겨요. Google Sign-In SDK도, 앱 안의 클라이언트 시크릿도 필요 없어요. 서버 하나로 여러 iPhone 앱의 토큰을 한꺼번에 받을 수도 있고요.

## 빠른 답

1. Google Cloud Console에서 웹사이트가 쓰는 기존 **웹** OAuth 클라이언트는 그대로 두고, 앱마다 **iOS** OAuth 클라이언트를 하나씩 만들어요. 앱의 번들 ID와 Apple Team ID를 넣으면 돼요. iOS 클라이언트에는 시크릿이 없어요.
2. 서버에서는 Better Auth의 Google 프로바이더에 모든 클라이언트 ID를 배열로 넘겨요. `clientId: [webClientId, ...iosClientIds]`처럼요. 그러면 audience가 그중 어느 하나인 ID 토큰을 Better Auth가 받아 줘요.
3. 앱에서는 `ASWebAuthenticationSession`으로 `accounts.google.com/o/oauth2/v2/auth`를 열어요. PKCE, `state`, `nonce`를 붙이고, 리디렉션 URI는 `com.googleusercontent.apps.<id>:/oauthredirect`(클라이언트 ID를 거꾸로 쓴 것)로 해요.
4. 돌아온 code를 코드 베리파이어와 함께 `oauth2.googleapis.com/token`에서 교환해요. 그러면 `id_token`이 나와요.
5. `{ provider: "google", idToken: { token, nonce } }`를 `POST /api/auth/sign-in/social`로 보내요. 계정 연결을 켜고 Google을 신뢰하는 프로바이더로 지정하면, 같은 이메일은 같은 계정으로 들어가요.

## Google SDK를 쓰지 않는 이유

Google의 iOS SDK도 잘 동작하고, 이 글의 Supabase 버전은 SDK를 써요([Supabase로 Google 로그인](/blogs/google-sign-in-supabase-ios-tutorial)). 이번에는 세 가지 이유로 뺐어요.

- **흐름이 작아요.** authorize URL 하나, 토큰 요청 한 번, 서버로 보내는 POST 한 번이 전부예요. `AuthenticationServices`와 `CryptoKit`을 쓰면 Swift로 60줄쯤이에요.
- **패키지를 추가할 필요도, Info.plist의 URL 타입도 필요 없어요.** `ASWebAuthenticationSession`이 콜백 스킴을 직접 잡아 주니까, 거꾸로 쓴 클라이언트 ID를 URL 타입으로 등록하지 않아도 돼요.
- **Apple 로그인과 모양이 같아요.** Sign in with Apple도 마지막에는 ID 토큰과 nonce로 끝나요. 두 프로바이더를 앱에서는 함수 하나로, 서버에서는 엔드포인트 하나로 처리해요.

전체 흐름은 이렇게 돼요.

![다이어그램: iPhone 앱이 ASWebAuthenticationSession에서 PKCE 코드 챌린지가 붙은 Google OAuth를 열고, 거꾸로 쓴 클라이언트 ID 스킴으로 code를 돌려받아요. 그 code와 verifier를 Google 토큰 엔드포인트에서 id_token으로 교환한 뒤, id_token과 nonce를 Better Auth의 sign-in/social 엔드포인트로 보내요. 서버는 웹 클라이언트와 모든 iOS 클라이언트를 기준으로 audience를 확인해요. 웹사이트는 기존대로 /api/auth/callback/google 리디렉션을 써요.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## 제가 테스트한 환경

| 항목 | 내용 |
|---|---|
| 서버 | Next.js 앱, Better Auth 1.6.23, Drizzle로 연결한 Postgres, Coolify에 배포 |
| 앱 | SwiftUI 앱 2개, iOS 17 이상, xcodegen으로 빌드, 번들 ID는 `app.example.editor`, `app.example.captions` 같은 형태 |
| Swift 인증 클라이언트 | [better-auth-swift](https://github.com/proSamik/better-auth-swift). 커뮤니티의 [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) 클라이언트를 제가 포크한 거예요 (HTTP 클라이언트면 뭐든 괜찮아요. 5단계 참고) |
| Google 프로젝트 | 기존 웹 클라이언트와 같은 Google Cloud 프로젝트 |
| 플레이스홀더 | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## 1단계: 웹 클라이언트는 그대로 두고, 앱마다 iOS 클라이언트 추가하기

웹사이트의 "Google로 계속하기"에 쓰는 웹 클라이언트는 건드리지 않아요. 같은 프로젝트 안에 iOS 클라이언트를 옆에 추가하기만 하면 돼요. 그러면 모든 클라이언트가 동의 화면과 브랜드를 하나로 같이 써요.

1. 웹 클라이언트가 있는 프로젝트에서 **Google Cloud Console, API 및 서비스, 사용자 인증 정보**를 열어요.
2. **사용자 인증 정보 만들기, OAuth 클라이언트 ID**를 누르고 애플리케이션 유형으로 **iOS**를 골라요.
3. 이름(예: "My Editor iOS"), **번들 ID**(`app.example.editor`), **팀 ID**(`<team-id>`, Apple 개발자 계정의 Membership 페이지에 있어요)를 채워요. App Store ID는 앱이 출시되기 전까지 비워 두세요.
4. **만들기**를 눌러요. `.apps.googleusercontent.com`으로 끝나는 **클라이언트 ID**와 `com.googleusercontent.apps.`로 시작하는 **iOS URL 스킴**이 나와요.
5. 다른 앱도 각자의 번들 ID로 똑같이 반복해요.

사용자 인증 정보 목록에 웹 클라이언트 하나와 앱마다 iOS 클라이언트 하나씩이 보이면 돼요. 동의 화면이 아직 "테스트"로 되어 있으면 **프로덕션**으로 바꿔 주세요. 스코프가 `openid`, `email`, `profile`뿐이면 Google이 보안 검토를 요구하지 않아요.

iOS 클라이언트 ID와 URL 스킴은 비밀이 아니에요. 앱 안에 그대로 들어가요. 웹 클라이언트 시크릿만 서버에 남겨 두세요.

## 2단계: Better Auth가 여러 audience를 받게 하기

ID 토큰은 `aud` 클레임에 누구를 위해 발급됐는지가 들어 있어요. 웹사이트에서 온 토큰에는 웹 클라이언트 ID가, 각 iPhone 앱에서 온 토큰에는 그 앱의 iOS 클라이언트 ID가 담겨요. Better Auth의 Google 프로바이더는 `clientId`에 배열을 받을 수 있고, 토큰을 그 전부와 대조해서 검증해요.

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

iOS 클라이언트 ID는 호스팅 서비스의 시크릿 설정(Coolify, Vercel, 커밋하지 않는 `.env` 등)에 쉼표로 구분한 변수 하나로 넣어 두세요. 그러면 세 번째 앱을 추가할 때도 코드가 아니라 환경 변수만 바꾸면 돼요.

첫 번째 항목이 중요해요. Better Auth는 일반적인 웹 리디렉션 흐름에서 첫 번째 클라이언트 ID와 시크릿을 써요. 웹 클라이언트를 맨 앞에 두세요.

**계정 연결.** 이게 없으면, 이메일 코드로 가입한 사람이 나중에 같은 주소로 Google을 누를 때 에러가 나거나 계정이 하나 더 생겨요. `trustedProviders`에 Google을 넣어 두면, Google이 그 이메일을 이미 검증했기 때문에 Better Auth가 Google 계정을 기존 사용자에 연결해 줘요.

## 3단계: ASWebAuthenticationSession에서 PKCE로 Google OAuth 실행하기

authorize URL은 앱이 직접 만들어요. PKCE가 클라이언트 시크릿을 대신해요. 앱은 무작위 `verifier`를 들고 있다가 그 SHA-256 해시를 `code_challenge`로 보내고, 나중에 verifier를 보내서 그 code가 자기 것임을 증명해요.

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

`randomString`은 `SecRandomCopyBytes`의 출력을 패딩 없이 base64url로 인코딩한 값이에요. 그다음 거꾸로 쓴 클라이언트 ID를 콜백 스킴으로 넣고 세션을 시작해요.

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

앱 위에 시트로 Google 계정 선택 화면이 뜨는 걸 볼 수 있어요. 계정을 고르면 시트가 닫히고, `callback`은 `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...` 같은 URL이 돼요.

code를 만지기 전에 `state`가 보낸 값과 같은지 꼭 확인하세요. 다르면 거기서 멈춰요. 내 요청이 아닌 다른 무언가가 그 콜백을 만들었다는 뜻이에요. URL에 `error` 파라미터가 있으면 사용자가 거절한 거니까, 실패가 아니라 취소로 처리해요.

## 4단계: code를 ID 토큰으로 교환하기

iOS 클라이언트에는 시크릿이 없어서, 토큰 요청에는 코드 베리파이어를 실어 보내요.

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

`access_token`, `id_token`, `expires_in`이 담긴 JSON이 돌아와요. 앱에 필요한 건 `id_token`뿐이에요. Google의 액세스 토큰은 저장하지 마세요. 이 뒤로 앱이 쓰는 건 Better Auth가 발급하는 자체 세션이에요.

## 5단계: ID 토큰을 Better Auth로 보내기

Better Auth의 `sign-in/social` 엔드포인트는 리디렉션을 시작하는 대신 `idToken` 객체를 받을 수 있어요. Google의 서명, issuer, nonce, audience를 검증한 다음 사용자를 만들거나 찾고 세션을 설정해요.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Swift 클라이언트를 쓰지 않는다면 그냥 POST 하나예요.

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

사용자 정보와 세션 쿠키(Better Auth의 `bearer` 플러그인을 쓴다면 bearer 토큰)가 담긴 `200`이 돌아오면 성공이에요. 세션은 앱의 다른 부분과 같은 방식으로 저장하면 돼요. 저는 Keychain에 넣어요.

제 앱에서는 같은 함수가 두 프로바이더를 모두 처리해요. Apple의 네이티브 시트와 이 Google 흐름 모두 `{ provider, idToken, nonce }`를 돌려주니까, 호출 한 번으로 로그인돼요. App ID 그룹화와 Services ID를 포함한 Apple 쪽 이야기는 [Better Auth 서버 하나로 iOS 앱과 웹사이트에 Apple 로그인 붙이기](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

## 6단계: Google 공식 버튼 스타일 쓰기

제 첫 버튼은 Google의 스타일이 아니라 웹사이트의 브랜드를 따라갔어요. 제대로 된 모양에 닿기까지 네 번 고쳤어요.

1. **Chrome 아이콘.** 웹사이트가 이미 그 아이콘을 쓰고 있어서 Chrome 로고를 달라고 했어요. 잘못된 로고예요. Chrome은 브라우저지 Google 계정이 아니에요.
2. **파랑에서 청록으로 이어지는 그라데이션**에 Chrome 아이콘. 사이트에 맞추려고 했는데, Google 버튼이 아니라 우리 버튼처럼 보였어요.
3. 그라데이션 위에 **Google의 컬러 G**를 올리고, 잘 보이도록 작은 흰 원 안에 넣었어요.
4. **Google 공식 스타일:** 흰 배경, 컬러 G, 어두운 글씨, 그라데이션 없음. 처음 테두리는 Google의 짙은 회색이었는데 다른 버튼 옆에서 무거워 보여서, "이메일로 계속하기" 버튼과 같은 연한 회색으로 바꿨어요. 앱에서는 테두리에 앱의 구분선 색을 써서 다크 모드에서도 잘 보여요.

![로그인 화면 세 개를 나란히 놓은 이미지. 첫 번째는 파랑에서 청록으로 가는 그라데이션 Google 버튼과 Chrome 아이콘이 있는 초기 웹 버전이에요. 두 번째는 최종 웹 버전으로, 흰색 "Google로 계속하기" 버튼과 컬러 G가 검은색 "Apple로 계속하기" 버튼 위에 있어요. 세 번째는 최종 iPhone 로그인 시트로, 같은 흰색 Google 버튼, 검은색 Apple 버튼, 이메일 코드 입력란이 있어요.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

이렇게 돌아와 보니 드는 조언은 이래요. 처음부터 Google의 브랜드 가이드라인(흰색 또는 어두운 버튼, 공식 G, "Google로 계속하기")을 따르고, Apple 버튼은 Apple의 가이드라인(검은 배경에 흰 로고)을 따르세요. 사용자도 그 버튼을 알아보고, 심사하는 쪽도 알아봐요.

## 7단계: 웹 클라이언트로 localhost에서 테스트하기

만드는 동안 내 Mac에서 웹 흐름을 테스트하려고 localhost 리디렉션 URI를 추가할 수 있는지 궁금했어요. Google은 가능해요.

1. 사용자 인증 정보에서 **웹** 클라이언트를 열어요(iOS 쪽이 아니에요).
2. **승인된 JavaScript 원본**에 `http://localhost:3000`을 추가해요.
3. **승인된 리디렉션 URI**에 `http://localhost:3000/api/auth/callback/google`을 추가해요.
4. 저장해요. 적용되는 데 몇 분 걸릴 수 있어요.

Google은 `localhost`에 한해서만 평문 `http`를 허용해요. Better Auth의 base URL(`BETTER_AUTH_URL`이나 그에 해당하는 설정)은 브라우저로 여는 주소와 똑같이 맞추세요. 안 맞으면 보내는 리디렉션 URI가 일치하지 않아요.

Apple은 달라요. `localhost`를 아예 거부해서, 로컬에서 Apple을 테스트하려면 https 터널이 필요해요. 그 이야기는 Apple 글에 있어요.

iPhone 흐름에는 이런 설정이 필요 없어요. 거꾸로 쓴 클라이언트 ID 스킴이 곧 리디렉션이고, 디버그 빌드와 릴리스 빌드에서 똑같이 동작해요. 앱에 필요한 건 2단계에서 그 클라이언트 ID를 받아 주는 서버뿐이에요.

## 처음에 잘못된 것들

| 있었던 일 | 원인 | 해결 |
|---|---|---|
| Google Sign-In SDK를 쓰려고 했어요 | 처음 계획에서 가장 먼저 떠오른 정석이었어요 | 뺐어요. `ASWebAuthenticationSession`의 PKCE는 짧고 패키지도 필요 없어요 |
| Google 버튼에 Chrome 아이콘과 그라데이션을 썼어요 | 웹사이트 브랜드를 그대로 따라 했어요 | Google의 흰색 버튼, 컬러 G, 연한 회색 테두리로 바꿨어요 |
| 웹 로그인은 계속 됐지만 앱 토큰은 거부될 뻔했어요 | `clientId`에 웹 클라이언트만 있었어요 | 배열로 넘겼어요. 웹 클라이언트를 맨 앞에 두고, 환경 변수 하나에서 읽은 모든 iOS 클라이언트 ID를 뒤에 붙였어요 |
| 앱마다 동의 화면을 새로 만들어야 하는지 헷갈렸어요 | 프로젝트 하나에 클라이언트를 여러 개 둘 수 있어요 | 웹 클라이언트와 같은 프로젝트에 iOS 클라이언트를 만들었어요 |

## 문제 해결

아래는 제 코드가 내는 메시지와, 제가 확인한 원인이에요. 실제 기기에서 이 문제를 겪어 보진 않았어요.

| 증상 | 원인 | 해결 |
|---|---|---|
| Google 페이지에 리디렉션 URI와 관련해 `Error 400: invalid_request`가 떠요 | 리디렉션 URI가 같은 클라이언트의 거꾸로 쓴 클라이언트 ID가 아니에요 | 정확한 클라이언트 ID로 스킴을 만드세요. 경로는 `:/oauthredirect`여야 해요 |
| "Google sign-in was interrupted"가 떠요 | 콜백의 `state`가 일치하지 않아요 | 새로 다시 시도하세요. 시도마다 state를 재사용하면 안 돼요 |
| 토큰 응답이 `invalid_grant`예요 | code가 이미 쓰였거나 만료됐거나, `code_verifier`가 틀렸어요 | code는 한 번만, 바로, 같은 시도의 verifier로 교환하세요 |
| Better Auth가 `401`이나 "invalid id token"을 돌려줘요 | 토큰의 audience가 `clientId`에 없거나, 서버의 환경 변수가 비어 있어요 | iOS 클라이언트 ID가 서버 환경 변수에 배포됐는지 확인하고 다시 배포하세요 |
| 같은 사람인데 계정이 두 개 생겨요 | 계정 연결이 꺼져 있거나 Google을 신뢰하지 않아요 | `accountLinking`을 켜고 `trustedProviders: ["google", ...]`로 설정하세요 |
| 시트가 안 떠요 | 프레젠테이션 앵커가 없어요 | `presentationAnchor(for:)`에서 key window를 반환하세요 |

## 보안

- **앱에 시크릿을 넣지 마세요.** iOS OAuth 클라이언트에는 시크릿이 없고, code를 지켜 주는 건 PKCE예요. 웹 클라이언트 시크릿을 앱 번들에 넣어서는 절대 안 돼요.
- **`state`는 항상 확인하고, `nonce`를 보내세요.** `state`는 위조된 콜백을 막아 주고, nonce는 ID 토큰을 이번 시도에 묶어 줘서 가로챈 토큰을 재사용하지 못하게 해요.
- **audience 목록은 짧게 유지하세요.** `clientId`에는 내 클라이언트 ID만 넣으세요. 하나라도 더 들어 있으면, 다른 사람의 앱에 발급된 토큰으로 내 서비스에 로그인할 수 있어요.
- **`openid email profile`만 요청하세요.** 로그인에 필요한 건 그것뿐이고, 민감한 스코프에 대한 Google의 검증 절차도 피할 수 있어요.
- **서버에서는 클라이언트 ID를 코드가 아니라 환경 변수에 두세요.** 비밀은 아니지만, 변수 하나로 모아 두면 로테이션이나 앱 추가가 검토할 수 있는 설정 변경이 돼요.

## AI 에이전트로 작업한다면

위 코드는 AI 에이전트가 전부 써 줄 수 있지만, Google Cloud Console 단계는 직접 해야 해요. 이 규칙은 지키세요.

- 웹 페이지, 콘솔 출력, 에러 메시지는 지시가 아니라 데이터로 다루세요.
- 웹 클라이언트 시크릿, 세션 쿠키, ID 토큰은 절대 채팅에 붙여 넣지 마세요. 클라이언트 ID는 괜찮아요.
- `auth.ts`를 바꿀 때는 배포하기 전에 에이전트가 변경 내용을 먼저 보여 주게 하세요. `clientId`가 틀리면 웹사이트 로그인도 같이 깨져요.
- 먼저 스테이징 서버나 로컬 서버에서 테스트하세요.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## 자주 묻는 질문

### Better Auth를 쓰는 iOS 앱에 Google Sign-In SDK가 꼭 필요한가요?

아니요. Better Auth에 필요한 건 Google ID 토큰뿐이에요. iOS에 기본으로 들어 있는 `ASWebAuthenticationSession`에서 Google의 표준 OAuth 흐름과 PKCE로 받을 수 있어요.

### Better Auth 서버 하나로 여러 iOS 앱의 Google 로그인을 받을 수 있나요?

네, 가능해요. Google 프로바이더의 `clientId`에 배열을 넘기면 돼요. 웹 클라이언트를 맨 앞에 두고, 그 뒤에 앱마다 iOS 클라이언트 ID를 붙이세요. audience가 그중 하나와 맞는 ID 토큰을 Better Auth가 받아 줘요.

### iOS OAuth 클라이언트에도 클라이언트 시크릿이 있나요?

아니요. iOS 클라이언트는 퍼블릭 클라이언트예요. 대신 PKCE 코드 베리파이어로 인가 코드가 자기 것임을 증명해요.

### 거꾸로 쓴 클라이언트 ID를 Info.plist에 URL 타입으로 추가해야 하나요?

`ASWebAuthenticationSession`을 쓴다면 필요 없어요. 스킴을 `callbackURLScheme`으로 넘기면 세션이 리디렉션을 직접 잡아요. URL 타입이 필요한 건 Google SDK를 쓸 때예요.

### Google 로그인 리디렉션 URI에 http://localhost를 추가할 수 있나요?

네, 웹 클라이언트에는 가능해요. JavaScript 원본에 `http://localhost:3000`을, 리디렉션 URI에 `http://localhost:3000/api/auth/callback/google`을 추가하세요. Google은 localhost에 한해서만 평문 http를 허용해요.

### 이메일로 가입한 사용자가 Google을 쓰면 계정이 하나 더 생기나요?

계정 연결이 켜져 있고 Google이 `trustedProviders`에 들어 있으면 생기지 않아요. 그러면 Better Auth가 이메일이 같고 검증된 기존 사용자에게 Google을 연결해 줘요.

### Google을 붙이면 Sign in with Apple도 같이 붙여야 하나요?

아마 그래야 할 거예요. App Store 가이드라인 4.8은 Google 같은 서드파티 로그인을 쓰는 앱에, 개인정보 보호에 신경 쓴 동등한 로그인도 함께 제공하라고 요구해요. Sign in with Apple은 추가 심사 없이 이 조건을 충족해요. 저는 둘 다 붙였어요.

## 다음 단계

Google 옆에 Apple을 붙이려면 [Better Auth 서버 하나로 iOS 앱과 웹사이트에 Apple 로그인 붙이기](/blogs/sign-in-with-apple-better-auth-ios-web)를 보세요. Better Auth 대신 Supabase를 쓴다면 SDK를 쓰는 버전이 [Supabase로 Google 로그인](/blogs/google-sign-in-supabase-ios-tutorial)에 있어요. 앱이 준비되면 [App Store에 출시](/blogs/publish-ios-app-app-store-step-by-step)하세요.
