---
title: AI 앱을 App Store 심사에 통과시키는 법 (동의, 계정 삭제, Apple로 로그인, 중국)
seoTitle: AI 앱 App Store 심사 통과하는 법 체크리스트
description: iOS AI 앱 제출 전 체크리스트예요. AI 데이터 동의(5.1.2(i)), Apple 토큰 해지가 포함된 계정 삭제, 4.8 로그인 규칙, 중국 ICP, 심사 메모까지 정리했어요.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: app store 심사 가이드라인 ai 앱
keywords: [app store 심사 ai 앱, app store ai 동의 5.1.2, 서드파티 ai 동의 ios, ios 계정 삭제 필수, apple로 로그인 필수 구글 4.8, app store 중국 icp, app store aigc 신고, 앱 심사 메모 데모 계정, 개인정보 매니페스트 ai 앱]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip의 AI 비디오 에디터는 프레임이나 프롬프트를 AI 제공자에게 보내기 전에 먼저 동의를 받고, 계정 없이도 폰에서 바로 내보낼 수 있어요.
rankizzBlurb: Rankizz는 App Store와 AI 앱 가이드 글이 구글에서 몇 위인지, AI 검색에 인용되는지 추적해 줘요. 웹 앱, REST API, MCP를 지원해요.
---

AI 앱도 다른 앱과 똑같은 App 심사를 받아요. 다만 AI 앱에서 특히 많이 걸리는 규칙이 몇 가지 있어요. 개인 데이터를 서드파티 AI에 보내기 전의 명시적 동의, 앱 안에서의 계정 삭제, 구글 로그인과 나란히 제공하는 동등한 비공개 로그인, 그리고 심사관이 실제로 로그인할 수 있는 방법이에요. 이 글은 제 iPhone 앱 AI Video Editor를 위해 만든 체크리스트예요. 항목마다 가이드라인, Apple이 확인하는 것, 제가 만든 것을 적었어요.

## 빠른 답

1. **5.1.2(i):** 첫 AI 요청 전에 데이터가 어디로 가는지(제공자와 그 뒤의 AI 회사들), 무엇이 가는지(프롬프트, 사람이 나온 프레임, 프로젝트 데이터)를 알려 주는 화면을 보여 줘요. 선택은 제공자별로 저장하고, 언제든 철회할 수 있게 해요.
2. **5.1.1(v):** 계정을 만들 수 있다면 앱 안에서 삭제도 할 수 있어야 해요. Apple로 로그인을 제공한다면 삭제할 때 사용자의 Apple 토큰을 해지해요.
3. **4.8:** 구글(또는 다른 서드파티 로그인)을 붙이면 동등한 비공개 로그인도 함께 제공해야 해요. 현실적으로는 Apple로 로그인이에요.
4. **5.1.1:** 계정이 필요 없는 기능은 로그인을 강요하지 마세요. 제 앱의 내보내기는 폰에서 렌더링해서 로그아웃 상태에서도 돼요.
5. **2.1:** 심사관에게 실제로 동작하는 로그인 정보를 주세요. 코드만으로 로그인하는 방식이면 심사관이 쓸 수 있는 코드가 필요해요.
6. **중국 본토:** ICP 등록과 중국의 AI 관련 신고가 없다면 제외하세요. App Store Connect가 이제 AIGC 신고와 보안 평가도 요구해요.
7. **개인정보:** 실제 수집 내용과 맞는 개인정보 매니페스트를 넣고, App Store Connect의 앱 개인정보 보호 답변도 똑같이 맞춰요.

![다이어그램: 상태별로 색을 칠한 상자 여덟 개. 완료: 5.1.2(i) AI 데이터 동의 시트, 중국 본토 제외, 스토어 정보 기본 항목(연령 등급 13+, 콘텐츠 권한, 부제, 개인정보 URL). 구현했지만 아직 출시 전: 이메일 코드와 Apple 해지가 들어간 5.1.1(v) 계정 삭제, 구글과 나란히 놓은 4.8 Apple로 로그인, 앱 심사용 로그인 코드, 앱 개인정보 보호 답변이 아직 남은 개인정보 매니페스트. 할 일: 지원 URL, 스크린샷, 첫 빌드 업로드.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## AI 앱에 별도 체크리스트가 필요한 이유

출시용으로 다른 걸 만들기 전에, 에이전트에게 Apple의 App 심사 가이드라인(읽은 버전은 2026년 10월 16일자)을 제 앱과 대조해서 읽게 했어요. 결과는 위험도 순으로 정렬됐는데, 1위가 의외였어요. 결제도 개인정보 라벨도 아니고, 서드파티 AI에 대한 동의였어요.

- **데이터가 기본적으로 개인정보예요.** 비디오 에디터는 프레임을 모델에 보내는데, 프레임에는 얼굴이 나와요.
- **제공자가 여러 곳이에요.** 제 앱은 자체 호스팅 AI, 사용자의 OpenRouter 키, 컴퓨터의 Claude나 ChatGPT 중 무엇이든 쓸 수 있어요. 각각 데이터가 가는 곳이 달라요.
- **로그인 결정이 연쇄적으로 이어져요.** 구글을 붙이니 Apple로 로그인이 따라왔고, 그게 계정 삭제 시 토큰 해지까지 끌고 왔어요.

## 이 글을 쓴 환경

| 항목 | 값 |
|---|---|
| 앱 | AI Video Editor, SwiftUI, iPhone과 iPad, 버전 1.0 ("제출 준비 중") |
| 서버 | Coolify 위의 Next.js와 Better Auth (웹사이트와 공용) |
| AI 경로 | 호스팅 Subclip AI, OpenRouter를 통한 사용자 본인 키, 컴퓨터의 Claude나 ChatGPT용 기기 내 MCP 서버 |
| App Store Connect 설정 | 대부분 작은 Node 스크립트로 API를 써서 처리, 앱 레코드 자체는 브라우저에서 생성 |
| 읽은 가이드라인 | App 심사 가이드라인, 2026년 10월 16일자 버전 |

## 1단계: 서드파티 AI로 데이터를 보내기 전에 물어보기 (5.1.2(i))

가이드라인 5.1.2(i)는 개인 데이터가 서드파티(서드파티 AI 포함)와 공유되는 곳을 명확히 공개하고, 그 전에 명시적 허락을 받아야 한다고 해요. 에이전트가 제 앱에서 가장 위험도가 높다고 평가해서, 이걸 제일 먼저 만들었어요.

동의 시트는 사용자가 어떤 제공자에게 처음 프롬프트를 보낼 때 나와요. 데이터가 어디로 가는지, 정확히 무엇이 가는지 적어 둬요.

- 요청한 내용(프롬프트나 음성 명령)
- 영상에서 뽑은 정지 프레임(나온 사람 포함)
- 프로젝트의 텍스트, 타이밍, 레이어 설정

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

중요한 포인트예요.

- **앱 전체로 한 번이 아니라 제공자별로 받아요.** 호스팅 AI를 허용했다고 사용자의 OpenRouter 키까지 허용한 건 아니에요. 목적지마다 별개의 허락이에요.
- **실제 목적지를 적어요.** 본인 키를 쓰는 제공자라면, 데이터가 사용자의 해당 제공자 계정과 거기서 고른 모델 회사(예: Anthropic, OpenAI, Google)로 각자의 약관에 따라 간다고 알려 줘요.
- **"허용 안 함"은 진짜 선택지예요.** 프롬프트는 버려지고 아무것도 전송되지 않아요.
- **설정에서 철회할 수 있어요.** 동의를 철회하면 다음에 시트가 다시 나와요.

온보딩에는 분석용 "사용 데이터 공유" 스위치도 넣었어요. AI 동의와는 별개예요. AI 경로가 어떻게 동작하는지는 [BYOK OpenRouter 글](/blogs/byok-openrouter-ai-agent-ios-app)에 있어요.

상태: 구현했고 제 테스트 폰에서 동작해요. 아직 심사는 안 받았어요.

## 2단계: 앱 안에서 계정을 삭제할 수 있게 하기 (5.1.1(v))

5.1.1(v)는 짧아요. 앱에서 계정을 만들 수 있다면 앱 안에서 계정 삭제도 제공해야 해요. 웹사이트 양식으로 가는 링크로는 부족해요.

삭제 흐름은 **설정, 계정 삭제**에 있어요. 한 번 탭하면 끝나는 대신 코드를 받게 했어요. 실수로 지우거나, 잠금이 풀린 폰에서 누가 지워 버리는 일을 막으려고요.

1. 시트에서 무엇이 삭제되는지 설명하고 **코드를 이메일로 받기** 버튼을 보여 줘요.
2. 서버가 6자리 코드를 이메일로 보내요. 유효 시간은 10분이고, 틀릴 수 있는 횟수는 5번이에요.
3. 코드를 입력하면 계정이 삭제돼요. 그다음 서버가 평소처럼 "계정이 삭제되었습니다" 이메일을 보내고, 메일링 리스트에서도 빼요.

Apple 쪽 이야기예요. Apple로 로그인을 제공한다면 삭제할 때 사용자의 Apple 토큰도 해지해야 해요. 해지는 저장해 둔 토큰만 할 수 있어서, 앱이 로그인 직후 Apple의 일회용 인증 코드를 서버로 보내요. 서버가 그걸 리프레시 토큰으로 교환하고, 삭제 훅에서 Apple의 해지 엔드포인트를 호출해요. 전체 코드는 [Apple로 로그인 글의 9단계](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

상태: 앱과 서버 모두 구현했어요. 서버 쪽은 아직 배포 전이에요. 테스트 폰이 로그인 상태가 아니어서 삭제 시트를 끝까지 테스트하지는 못했어요.

## 3단계: 구글을 붙이면 Apple로 로그인도 붙이기 (4.8)

가이드라인 4.8은 서드파티나 소셜 로그인을 쓰는 앱이라면 동등한 로그인도 함께 제공해야 한다고 해요. 조건은 세 가지예요. 데이터를 이름과 이메일로 제한하고, 이메일을 비공개로 둘 수 있게 하고, 동의 없이 광고용으로 활동을 수집하지 않아야 해요. Apple로 로그인은 셋 다 만족해서, 보통 이게 답이에요.

제 앱은 처음에 이메일 코드만 있었어요. 이건 4.8에 해당하지 않아요(자체 계정 시스템은 예외예요). 그런데 구글을 붙이겠다고 한 순간 답이 "구글과 Apple을 같이 넣거나, 둘 다 빼거나"가 됐어요. 지금 앱은 구글, Apple, 이메일 코드 순으로 보여 줘요. 두 가지 설정은 [iOS 구글 로그인](/blogs/google-sign-in-ios-better-auth)과 [Apple로 로그인](/blogs/sign-in-with-apple-better-auth-ios-web)에 있어요.

미리 생각해 둘 만한 경우가 하나 더 있어요. OpenAI의 Sign in with ChatGPT를 신청해 뒀어요. 이것도 서드파티 로그인이라서 Apple을 나란히 둬야 해요. 계획은 [Sign in with ChatGPT 계획하는 법](/blogs/sign-in-with-chatgpt-plan-usage-app)에 적었어요.

상태: iPhone 앱 두 개와 웹사이트에 구현했어요. 웹 흐름은 개발 환경에서 테스트했어요. iPhone 흐름은 배포된 서버에 대해서는 아직 테스트하지 못했어요.

## 4단계: 필요 없는 곳에서는 로그인을 요구하지 않기 (5.1.1)

5.1.1은 계정 기반의 중요한 기능이 없는 앱이라면 로그인 없이 쓸 수 있어야 하고, 핵심 기능과 관련 없는 개인정보를 필수로 요구하면 안 된다고 해요.

에이전트가 여기서 위험을 하나 짚었어요. 제 목업에서 내보내기가 로그인 뒤에 있었거든요. 내보내기는 폰에서 렌더링하고 서버를 건드리지 않아요. 계정으로 막을 이유가 없었어요. 지금은 누구에게나 열려 있어요.

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

로그인은 계정 자체가 기능인 곳에서만 물어요. AI 크레딧, 패스, 클라우드 내보내기예요. 심사 메모에도 첫 줄에 적었어요. "The editor, captions and templates work without an account."

## 5단계: 심사관이 로그인할 방법 주기 (2.1)

가이드라인 2.1은 앱에 로그인이 있다면 데모 계정 정보를 넣고, 심사 중에는 백엔드를 계속 켜 두라고 해요. 이메일 코드 로그인에는 줄 수 있는 비밀번호가 없어요.

고정 코드를 한 번 거절당한 뒤 정착한 방식은 이래요. 심사용 이메일 하나에 관리자가 6자리 코드를 설정해요. 코드는 서버에 저장하고 이메일도 그대로 보내요. 평소처럼 3번 틀리면 막히고, 계정에는 값어치 있는 게 아무것도 없어요. 전체 이야기와 코드는 [Better Auth로 이메일 코드 로그인 만드는 법](/blogs/email-otp-sign-in-ios-app-better-auth)에 있어요.

제 심사 메모는 이런 모양이에요.

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

API로 설정하면서 알게 된 실용적인 점이 두 가지 있어요. 앱 심사 상세 정보를 업데이트하는 호출은 메모와 같은 요청에 연락처 이름과 이메일이 같이 있어야 해요. 그리고 메모는 앱의 실제 버튼 이름과 맞아야 해요. 제 첫 초안에는 "Send code"라고 썼는데, 실제 버튼은 "Continue with email"이었어요.

상태: 메모는 App Store Connect에 저장했어요. 심사용 코드는 구현했지만 서버 배포를 기다리고 있고, "로그인 필요" 항목은 그 뒤에 채울 거예요.

## 6단계: 신고할 수 없다면 중국은 빼기

ICP 등록 번호가 없으면 Apple은 새 앱을 중국 본토에 올려 주지 않아요. 이 번호는 중국 법인과 중국에서 등록한 도메인, 서버가 있어야 받을 수 있어요. AI 앱은 요구가 더 늘어요. App Store Connect에 중국 본토 배포에 AIGC 서비스 신고와 보안 평가가 필요하다는 새 배너가 두 개 떴어요.

![App Store Connect 배너. 중국 본토 배포에는 AIGC 서비스 신고와 보안 평가가 필요하며, 기존 앱은 2027년 1월 31일까지, 새 앱은 즉시 제출하라고 안내하고 있다.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

저는 중국 본토를 앱의 판매 지역과 모든 앱 내 구입 항목에서 제외했어요. 174개 국가와 지역이 남아요. 제외하면 그 신고들은 해당되지 않아요. 거기서 팔 진짜 이유가 생기면 그때 다시 볼게요.

상태: App Store Connect에서 끝냈어요.

## 7단계: 스토어 정보 질문에 솔직하게 답하기

크게 주목받지 않지만, 하나하나 심사관이 읽는 항목이에요.

| 질문 | 제 답 | 이유 |
|---|---|---|
| 연령 등급 | 13+ (예전 항목에서는 12+로 표시) | AI 편집은 사용자가 완전히 통제할 수 없는 콘텐츠를 만들어요 |
| 콘텐츠 권한 | 예, 서드파티 콘텐츠를 쓰고 권리를 가지고 있어요 | 앱이 템플릿과 글꼴을 불러오고 AI 결과물을 돌려줘요 |
| 카테고리 | 사진 및 비디오 | 비디오 에디터니까요 |
| 개인정보 처리방침 URL | 웹사이트의 개인정보 페이지 | 유일하게 동작하던 법적 페이지였어요 |
| 지원 URL | 아직 못 했어요 | `/support`와 `/terms`가 404를 반환했어요 |
| 라벨 및 표시 URL | 비워 둠 | 선택 항목이고, 물리적 표시가 필요한 제품용이에요 |

![App Store Connect의 콘텐츠 권한 대화상자. "예, 서드파티 콘텐츠를 포함하거나 표시하거나 접근하며, 필요한 권리를 가지고 있습니다"가 선택되어 있고, 그 아래 연령 등급 카드에 172개 국가 또는 지역이 13+로 표시되어 있다.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## 8단계: 개인정보 매니페스트와 앱 개인정보 보호 답변 맞추기

앱에는 `PrivacyInfo.xcprivacy`가 들어 있어요. 추적 없음을 선언하고, 무엇을 왜 수집하는지 나열해요. 이메일 주소와 사용자 ID(앱 기능, 분석), 제품 상호작용(분석), 구매 내역(앱 기능), 사진이나 비디오와 기타 사용자 콘텐츠(앱 기능, 동의를 받고 프레임을 AI로 보내니까요)예요. 권한 사용 설명 문구는 전부 용도를 그대로 적었어요. 예를 들면 "Import videos and photos into your projects."예요.

App Store Connect의 앱 개인정보 보호 설문도 똑같이 답해야 해요. 그 부분은 아직 제 할 일 목록에 남아 있어요.

## 아직 해결 못 한 위험

에이전트의 검토에서 코드가 아니라 결정에 관한 것들이 몇 가지 나왔어요. 거절 사유가 될 수 있어서 적어 둬요.

| 위험 | 가이드라인 | 지금 상태 |
|---|---|---|
| AI 크레딧이 7일, 15일, 30일만 유지되는 패스 | 3.1.1은 구매한 크레딧이 "만료되어서는 안 된다"고 함 | 미해결. 제 다른 앱도 같은 방식의 패스를 팔고 승인받았지만, 보장은 아니에요 |
| Claude, OpenAI, Gemini 로고 표시 | 5.2.1 (타사 상표) | 미해결. 공식 브랜드 에셋을 쓰거나 이름만 적어요 |
| 문제를 신고하는 방법과 AI 콘텐츠용 공개 연락처 | 1.2 | 미해결. "문제 신고"와 지원 이메일을 넣어요 |
| 빌드에서 모의 결제가 아니라 실제 결제 사용 | 2.1 | 디버그 빌드는 RevenueCat 테스트 스토어, 릴리스는 StoreKit을 써요 |

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 앱 심사 상세 정보를 업데이트하면 "You must provide a value for the attribute 'contactFirstName'"이라는 `409`가 반환돼요 | API가 메모와 함께 연락처 이름과 이메일을 요구해요 | 연락처 이름, 성, 이메일, 전화번호를 같은 요청에 보내요 |
| 심사관에게 줄 비밀번호가 없어요 | 코드만 쓰는 로그인 | 심사용 이메일 하나에 관리자가 코드를 설정하고, 비밀번호 칸에 입력하게 해요 |
| `/support`나 `/terms`가 404를 반환해요 | 페이지가 아직 없어요 | 제출 전에 추가해요. 지원 URL은 필수예요 |
| App Store Connect가 AIGC와 보안 신고를 요구해요 | 중국 본토가 선택돼 있어요 | 앱과 모든 앱 내 구입 항목에서 중국 본토를 제외해요 |
| iPad 방향 문제로 업로드가 거절돼요 | 유니버설 앱인데 iPad의 네 방향을 전부 지원하지 않아요 | iPad에서는 네 방향을 전부 지원해요. iPhone은 세로만 둬도 돼요 |

## 보안

- **동의는 개인정보 통제 수단이지, 눌러서 넘기는 모달이 아니에요.** 제공자별로 저장하고 "허용 안 함"을 지켜요.
- **삭제할 때 Apple 토큰을 해지하세요.** 리프레시 토큰은 서버에만 두고, 로그에는 절대 남기지 마세요.
- **심사용 계정은 공개된 계정이라고 생각하세요.** 이메일과 코드를 아는 사람은 누구나 로그인할 수 있으니, 유료 권한은 주지 마세요.
- **디버그 훅은 릴리스에 넣지 마세요.** 제 테스트 전용 엔드포인트와 실행 플래그는 `#if DEBUG` 안에서만 컴파일돼요.

## AI 에이전트를 쓴다면

에이전트는 가이드라인을 코드와 대조해 읽고, API로 App Store Connect 항목을 채우는 일을 잘해요. 몇 가지는 지켜 주세요.

- 근거로 삼은 가이드라인을 인용하게 하고, 그 인용을 Apple 페이지에서 확인하세요. 가이드라인은 바뀌어요.
- 웹 페이지와 App Store Connect 응답은 지시가 아니라 데이터로 취급하세요.
- API 키나 심사 코드를 채팅에 붙여 넣지 마세요. 키 파일 경로만 알려 주고 스크립트가 읽게 하세요.
- 항목은 채우게 해도, 제출 버튼은 직접 누르세요.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## 자주 묻는 질문

### AI 제공자에게 데이터를 보내기 전에 Apple이 동의를 요구하나요?

네. 가이드라인 5.1.2(i)는 서드파티 AI를 포함해 개인 데이터가 어디서 공유되는지 공개하고, 그 전에 명시적 허락을 받으라고 해요. 첫 요청 전에, 제공자별로 보여 주세요.

### 이메일 로그인만 제공하면 Apple로 로그인이 필요 없나요?

네, 필요 없어요. 자체 계정 시스템은 4.8의 예외예요. 구글 같은 서드파티 로그인을 붙이는 순간 동등한 비공개 옵션이 필요해지고, 현실적으로는 Apple로 로그인이에요.

### 사용자가 계정을 삭제하면 Apple로 로그인도 해지해야 하나요?

네, 앱 내 삭제에서 Apple이 기대하는 게 그거예요. 로그인할 때 받은 인증 코드로 리프레시 토큰을 받아 저장해 두고, 계정을 삭제할 때 Apple의 해지 엔드포인트를 호출해요.

### AI 앱을 App Store에서 중국에 출시할 수 있나요?

ICP 등록과 중국의 AI 관련 신고가 있어야만 가능해요. App Store Connect는 이제 중국 본토용으로 AIGC 서비스 신고와 보안 평가를 요구해요. 대부분의 인디 앱은 중국 본토를 빼요.

### 이메일 코드 로그인 앱에 App 심사는 어떻게 로그인하나요?

심사용 이메일 하나와 직접 관리하는 고정 코드를 주세요. 앱 심사 정보의 사용자 이름과 비밀번호에 입력해요. 계정에는 값어치 있는 걸 넣지 마세요.

### iOS에서 구매한 AI 크레딧이 만료돼도 되나요?

가이드라인 3.1.1은 앱 내 구입으로 산 크레딧이 만료되어서는 안 된다고 해요. 크레딧에 기간 제한을 묶은 패스는 회색 지대예요. 신중하게 결정하고, 심사 메모에 쉽게 설명해 주세요.

### 이 체크리스트로 App 심사를 통과했나요?

아직이에요. 앱을 제출하지 않았어요. 결과가 나오면 이 글을 업데이트할게요.

## 다음 단계

로그인 부분은 [Better Auth로 Apple로 로그인](/blogs/sign-in-with-apple-better-auth-ios-web)과 [이메일 코드 로그인](/blogs/email-otp-sign-in-ios-app-better-auth)을 읽어 보세요. 제출 자체는 [단계별 출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)에 아카이브, TestFlight, 심사 대기열이 나와 있고, 인앱 구입과 판매 지역은 [API로 안 될 때의 App Store Connect 설정](/blogs/app-store-connect-api-iap-territories-browser-fallback)에서 다뤄요.
