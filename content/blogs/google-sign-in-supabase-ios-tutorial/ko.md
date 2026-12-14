---
title: "Supabase로 Google 로그인 구현하기: iOS 튜토리얼"
seoTitle: "SwiftUI에서 Supabase Google 로그인 붙이기: iOS 튜토리얼"
description: SwiftUI 앱에 Google 로그인을 붙이는 방법이에요. GoogleSignIn SDK와 Supabase의 signInWithIdToken, Google Cloud 클라이언트 ID와 URL 스킴 설정까지 다뤄요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: supabase google 로그인 ios
keywords: [supabase google 로그인, swiftui google 로그인, supabase 인증 ios, google cloud oauth 클라이언트 id ios, signInWithIdToken google, ios 로그인 튜토리얼]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, Google 로그인 흐름을 짧은 영상으로 보여 줄 때 잘 맞아요.
rankizzBlurb: Rankizz는 로그인을 붙이고 앱을 홍보하기 시작한 뒤, 앱 사이트의 검색 순위와 AI 검색 인용 현황을 추적하는 데 도움이 돼요.
---

Google 로그인은 Apple로 로그인과 함께 많은 앱이 제공하는 로그인 방식이에요. 네이티브 iOS 앱에서는 Google SDK로 계정 선택 화면을 띄워 ID 토큰을 받고, 그 토큰을 Supabase에 넘겨요. 그러면 Supabase가 토큰을 검증하고 세션을 시작해 줘요. 설정 대부분이 Google Cloud에서 이뤄지기 때문에 실수도 여기서 가장 많이 나와요. 콘솔 메뉴 이름은 가끔 바뀌니까, 이 글은 작업 순서를 잡는 용도로 쓰고 정확한 이름은 Google과 Supabase의 최신 문서에서 확인해 주세요.

::youtube[8QGghYtaX04] Supabase로 Google 로그인 구현하기: iOS 튜토리얼

![다이어그램: iOS 앱이 GoogleSignIn SDK로 Google 계정 선택 화면을 열고, ID 토큰을 받아 signInWithIdToken으로 Supabase Auth에 넘기면 Supabase가 검증하고 세션을 돌려줘요. 아래쪽에서는 OAuth 동의 화면을 갖춘 Google Cloud 프로젝트가 Xcode에 역순 URL 스킴과 함께 넣는 iOS 클라이언트 ID와, Supabase Google 제공자에 넣는 웹 클라이언트 ID와 시크릿을 만들어요.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## 바로 결론부터

1. Google Cloud에서 OAuth 동의 화면을 설정하고 **iOS** 클라이언트 ID와 **Web** 클라이언트 ID를 만들어요.
2. Xcode에 GoogleSignIn 패키지를 추가하고, 클라이언트 ID와 역방향 클라이언트 ID URL 스킴을 설정해요.
3. Supabase에서 Google 제공자를 켜고 **Web** 클라이언트 ID와 시크릿을 입력해요.
4. 앱에서는 SDK로 로그인한 다음 ID 토큰을 `signInWithIdToken`에 넘겨요.
5. 실제 기기에서 테스트하고 로그아웃 처리도 해 줘요.

## 1단계: Google Cloud

프로젝트를 만들고 **OAuth 동의 화면**(앱 이름, 지원 이메일, 내 도메인)을 설정한 뒤 OAuth 클라이언트를 두 개 만들어요.

| 클라이언트 | 용도 |
| --- | --- |
| iOS | 앱 안의 SDK가 사용해요. 번들 ID와 연결돼요 |
| Web | Supabase가 토큰을 검증할 때 기준으로 삼는 audience예요 |

동의 화면은 솔직하고 빠짐없이 채워 주세요. 기본 로그인 스코프만 요청하면 검증이 간단해요. 다만 검증받지 않은 앱은 경고 화면이 뜨고 사용자 수 제한도 있어요.

## 2단계: Xcode에서 SDK와 설정 추가하기

GoogleSignIn-iOS Swift 패키지를 추가해요. 타깃의 **Info** 탭에서 URL 타입을 추가하고, 스킴에는 역방향으로 뒤집은 iOS 클라이언트 ID를 넣어요. 그리고 SDK 문서에 나온 대로 iOS 클라이언트 ID와 Web(서버) 클라이언트 ID를 Info 설정에 추가해요.

## 3단계: Supabase 제공자 설정

**Authentication, Providers**에서 **Google**을 켜고 Web 클라이언트 ID와 시크릿을 입력해요. ID 토큰의 audience가 Web 클라이언트로 정해지기 때문에 Supabase에는 Web 클라이언트가 필요해요.

## 4단계: 로그인하고 토큰 교환하기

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

nonce 처리 방식은 SDK 버전마다 달라요. Supabase가 nonce 문제를 알려 주면 검증을 무작정 끄지 말고, 네이티브 Google 로그인에 대한 Supabase 최신 가이드를 따라 주세요.

## 5단계: 로그아웃

`GIDSignIn.sharedInstance.signOut()`과 `client.auth.signOut()`을 둘 다 호출해 주세요. 그래야 다음 로그인에서 계정 선택 화면이 다시 떠요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 로그인할 때 앱이 크래시해요 | URL 스킴이 없어요 | 역방향 iOS 클라이언트 ID를 URL 타입으로 추가해요 |
| Supabase가 토큰을 거부해요 | Supabase에 잘못된 Web 클라이언트 ID를 넣었어요 | Web 클라이언트 ID와 시크릿을 써요 |
| 계정 선택 화면이 안 떠요 | 화면을 띄울 컨트롤러가 nil이에요 | 활성 윈도우 씬에서 띄워요 |
| 사용자에게 경고 화면이 떠요 | 동의 화면이 검증되지 않았어요 | 동의 화면을 완성하고 검증을 마쳐요 |

## 보안

Google 클라이언트 시크릿은 Supabase에만 두고 앱에는 절대 넣지 마세요. 앱이 가지는 건 공개 클라이언트 ID뿐이에요. 토큰은 로그로 남기지 마세요.

## AI 에이전트로 작업한다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로 다뤄 주세요. Swift 코드는 에이전트에게 맡겨도 되지만, 클라이언트 시크릿이나 키는 절대 채팅에 붙여 넣지 마세요.

## 자주 묻는 질문

### iOS 클라이언트 ID와 Web 클라이언트 ID가 둘 다 필요한가요?
이 방식에서는 둘 다 필요해요. iOS 클라이언트는 SDK가 쓰고, Web 클라이언트는 Supabase가 검증할 때 기준이 되는 audience예요.

### Google 로그인과 Apple 로그인을 같이 써도 되나요?
네, 오히려 Google 로그인을 제공하면 Apple 가이드라인상 Apple로 로그인도 요구되는 경우가 많아요. [Apple 튜토리얼](/blogs/apple-sign-in-supabase-ios-tutorial)을 참고하세요.

### 시뮬레이터에서도 되나요?
Google 로그인은 되는 경우가 많지만, 출시 전에는 꼭 실제 기기에서 테스트해 주세요.

## 다음 단계

[Apple로 로그인](/blogs/apple-sign-in-supabase-ios-tutorial)과 함께 구현하고, [App Store 출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)를 따라 배포까지 마무리해 보세요. 앱이 출시된 뒤에는 [Rankizz](rankizz:inline-signin-site)로 앱 사이트의 검색 순위를 지켜볼 수 있어요.
