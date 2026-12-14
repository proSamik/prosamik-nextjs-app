---
title: Supabase로 Apple 로그인 구현하기: iOS(SwiftUI) 튜토리얼
seoTitle: Supabase Apple 로그인 구현: iOS SwiftUI 튜토리얼
description: SwiftUI 앱에 Apple로 로그인을 추가하고 Supabase의 signInWithIdToken으로 사용자를 검증하는 방법을 알려 줘요. nonce, Capability, Apple Developer 설정까지 다뤄요.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: supabase apple 로그인 ios
keywords: [supabase apple 로그인, swiftui apple 로그인, supabase auth ios, signInWithIdToken, ios 로그인 튜토리얼, apple 로그인 nonce]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 로그인 흐름을 App Store 미리보기나 튜토리얼 영상으로 보여 줄 때 딱 좋아요.
rankizzBlurb: Rankizz는 로그인 기능을 출시하고 홍보를 시작한 뒤에, 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

Apple로 로그인을 쓰면 사용자가 비밀번호 없이 한 번의 탭으로 계정을 만들 수 있어요. 다른 소셜 로그인을 제공하는 앱에는 Apple도 함께 제공하라고 요구해요. Supabase를 쓰면 웹 리디렉션이 필요 없어요. 네이티브 Apple 시트가 ID 토큰을 돌려주고, 그 토큰을 Supabase에 넘기면 검증과 세션 생성까지 알아서 해 줘요. 이 튜토리얼에서는 SwiftUI 앱을 기준으로 전체 과정을 따라가 봐요. 메뉴 이름은 Xcode 버전마다 바뀌니까, 순서대로 따라 하면서 정확한 이름은 Supabase와 Apple 최신 문서에서 확인하세요.

::youtube[E1j70_Up6aU] Supabase로 Apple 로그인 구현하기: iOS 튜토리얼

![다이어그램: 앱은 원본 nonce를 만들어 보관하고, Apple 시트에는 그 SHA-256 해시를 보내요. Apple은 identity token을 돌려주고, 이름은 첫 로그인 때만 줘요. 앱이 토큰과 원본 nonce로 signInWithIdToken을 호출하면 Supabase의 Apple 제공자가 번들 ID와 nonce 해시가 맞는지 확인하고 세션을 만들어요. credential.fullName은 바로 저장해요.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## 빠른 답변

1. App ID와 Xcode 양쪽에서 **Sign in with Apple** Capability를 켜요.
2. Supabase에서 Apple 제공자를 켜고, 앱의 bundle ID를 허용할 클라이언트 ID로 추가해요.
3. 앱에서 해시한 nonce와 함께 Apple 자격 증명을 요청해요.
4. 돌려받은 ID 토큰과 원본 nonce를 Supabase Swift SDK의 `signInWithIdToken`에 넘겨요.
5. 실기기에서 테스트해요. 이 흐름은 시뮬레이터에서 불안정해요.

## 1단계: Apple Developer와 Xcode

Apple Developer 계정에 로그인해서 **Identifiers**를 열고, 앱의 App ID를 선택한 다음 **Sign in with Apple**을 켜요. Xcode에서는 타깃을 열고 **Signing and Capabilities**에서 **+ Capability**를 눌러 **Sign in with Apple**을 추가해요. bundle ID는 App ID와 정확히 일치해야 해요.

## 2단계: Supabase 제공자 설정

Supabase 대시보드에서 **Authentication**, **Providers** 순서로 열고 **Apple**을 켜요. 네이티브 앱에서 중요한 건 클라이언트 ID 목록이에요. 예를 들어 `com.example.myapp`처럼 내 bundle ID를 추가하세요. 웹 리디렉션 방식은 Services ID와 서명 키가 필요하지만, 네이티브 토큰 방식은 필요 없어요.

## 3단계: nonce와 함께 자격 증명 요청하기

nonce는 탈취한 토큰을 재사용하는 공격(리플레이)을 막아 줘요. 무작위 문자열을 만들어서 SHA-256 해시를 Apple에 보내고, 원본 값은 Supabase용으로 따로 들고 있어요.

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

## 4단계: 첫 로그인 때 이름 저장하기

Apple은 사용자가 앱을 처음 승인할 때만 이름과 이메일을 돌려줘요. 이름이 필요하다면 그 순간에 `credential.fullName`을 읽어서 프로필 테이블에 저장하세요. 이후 로그인에서는 비어 있어요.

## 5단계: 테스트

Apple ID로 로그인한 실기기에서 실행해요. **Authentication, Users**에서 Apple 제공자의 새 사용자가 생겼는지 확인하세요. 로그아웃했다가 다시 로그인해서 같은 사용자가 돌아오는지도 확인해요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 시트에서 인증 오류가 나요 | Capability가 없거나 bundle ID가 달라요 | App ID와 Xcode Capability를 다시 확인해요 |
| Supabase가 audience가 잘못됐다고 해요 | bundle ID가 클라이언트 ID 목록에 없어요 | Apple 제공자 설정에 추가해요 |
| nonce 불일치 오류가 나요 | 해시한 nonce를 Supabase에 보냈거나 nonce를 새로 만들었어요 | 원본 nonce를 Supabase에 보내고, 시도마다 하나만 유지해요 |
| 이름이 비어 있어요 | 첫 승인이 아니에요 | 첫 로그인 때 이름을 저장해요 |

## 보안

Supabase service role 키는 절대 앱에 넣지 마세요. 앱에서는 공개용 anon 키만 쓰고, 데이터는 행 수준 보안(RLS)으로 지켜요. ID 토큰을 로그로 남기지도 마세요.

## AI 에이전트에게 맡긴다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로만 다루세요. Swift 코드는 에이전트가 쓰게 해도 되지만, 키와 서명 파일은 채팅에 올리지 말고, 인증 규칙을 바꾸는 작업은 실행 전에 꼭 검토하세요.

## 자주 묻는 질문

### Apple로 로그인을 꼭 제공해야 하나요?
Apple 가이드라인상 다른 서드파티 소셜 로그인을 제공하는 앱은 대체로 Apple 로그인도 제공해야 해요. 예외도 있으니, 내 경우는 최신 App Store 심사 가이드라인에서 확인하세요.

### Services ID와 키가 필요한가요?
이 튜토리얼의 네이티브 방식에서는 필요 없어요. 웹이나 리디렉션 기반 로그인에서만 써요.

### 시뮬레이터에서 동작이 이상한 이유가 뭔가요?
Apple로 로그인은 기기의 Apple ID 상태에 영향을 받아요. 안정적으로 테스트하려면 실기기를 쓰세요.

### Google 로그인도 추가하려면 어떻게 하나요?
[Google 로그인 튜토리얼](/blogs/google-sign-in-supabase-ios-tutorial)을 따라 해 보세요. 같은 `signInWithIdToken` 방식을 써요.

## 다음 단계

[다음 튜토리얼](/blogs/google-sign-in-supabase-ios-tutorial)로 Google 로그인을 추가하고, [RevenueCat으로 결제를 붙인](/blogs/launch-mobile-app-with-payments-revenuecat) 다음, [출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)에 따라 배포하세요. 스토어 페이지에 넣을 로그인 영상은 [Subclip](subclip:inline-signin-demo)으로 녹화할 수 있어요.
