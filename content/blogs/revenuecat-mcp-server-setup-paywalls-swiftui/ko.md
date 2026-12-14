---
title: RevenueCat MCP 서버 설정법: AI 에이전트로 SwiftUI 페이월 만들기
seoTitle: RevenueCat MCP 서버 설정과 SwiftUI 페이월 구현
description: RevenueCat MCP 서버나 AI Toolkit을 설치하고, 에이전트로 상품, 엔타이틀먼트, 오퍼링, 패키지를 만든 뒤 SwiftUI에 페이월을 안전하게 연결하는 방법을 알려 드려요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp 서버
keywords: [revenuecat mcp 서버, revenuecat ai toolkit, revenuecat 페이월 swiftui, revenuecat 에이전트 상품 생성, claude code revenuecat, mcp 구독]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 에이전트가 RevenueCat을 처음부터 끝까지 설정하는 과정을 보여 주기 좋아요.
rankizzBlurb: Rankizz도 MCP 서버와 REST API를 제공해서, 구독을 다루듯 에이전트에게 SEO 데이터 작업을 맡길 수 있어요.
---

RevenueCat에는 공식 MCP 서버가 있어요. 연결해 두면 AI 에이전트가 프로젝트, 상품, 엔타이틀먼트, 오퍼링, 패키지를 만들어 주고, SwiftUI에 페이월을 붙이는 일까지 도와줘요. 대시보드를 하나하나 클릭할 필요가 없죠. 이 글에서는 설치 방법, 에이전트에게 시킬 일, 작업 순서, 그리고 에이전트가 실서비스 가격을 실수로 바꾸지 않게 하는 안전 규칙을 정리했어요. RevenueCat은 도구를 자주 업데이트해요. 사용하는 MCP 클라이언트의 도구 목록을 기준으로 삼고, 최신 RevenueCat 문서도 함께 확인하세요.

![다이어그램: AI Toolkit 플러그인을 쓰거나 MCP 서버를 직접 추가한 AI 에이전트가 OAuth나 최소 권한 API v2 키로 mcp.revenuecat.ai/mcp의 RevenueCat MCP 서버에 연결하고, 서버가 내 RevenueCat 프로젝트에 도구 호출을 해요. 에이전트는 1. 먼저 읽고, 2. 변경을 계획하고, 3. 생성, 수정, 삭제마다 내가 승인해요. 쓰기는 의존 순서대로 진행돼요. iOS 앱, 상품, 엔타이틀먼트 pro, 패키지가 들어간 오퍼링 default, 마지막으로 게시하지 않은 페이월이에요. 그다음 공개 SDK 키를 SwiftUI에 넣고 샌드박스에서 테스트해요.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## 빠른 답변

1. 에이전트에 RevenueCat AI Toolkit 플러그인을 설치하거나, MCP 서버를 직접 추가해요.
2. OAuth로 로그인해요. 클라이언트가 OAuth를 지원하지 않으면 권한을 제한한 API v2 시크릿 키를 써요.
3. 에이전트가 먼저 프로젝트를 읽게 한 다음, 변경 계획을 세우게 해요.
4. 상품, 엔타이틀먼트, 오퍼링, 패키지를 올바른 순서로 만들도록 승인해요.
5. 공개 SDK 키와 오퍼링을 SwiftUI에 연결하고 샌드박스에서 테스트해요.

## MCP 서버로 할 수 있는 일

서버는 클라우드에 호스팅되어 있고 주소는 `https://mcp.revenuecat.ai/mcp`예요. RevenueCat 문서에 따르면 프로젝트, 앱, 상품, 엔타이틀먼트, 오퍼링과 패키지, 페이월, 스토어 상품 상태(App Store Connect와 Google Play의 가격, 판매 가능 여부), 그리고 차트와 실험 같은 분석용 도구를 제공해요. 읽기 도구는 데이터를 가져오기만 해요. 쓰기 도구는 설정을 만들고, 바꾸고, 삭제해요. 어떤 도구가 보이는지는 계정 권한에 따라 달라져요.

## 방법 1: AI Toolkit 플러그인(추천)

플러그인을 설치하면 MCP 서버와 함께 스킬도 들어와요. 스킬은 에이전트에게 올바른 작업 순서를 알려 주는 플레이북이에요. Claude Code에서는 이렇게 해요.

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat은 Cursor, OpenAI Codex, Gemini CLI용 플러그인도 문서화해 두었어요. 설치한 뒤에는 새 에이전트 세션을 시작해야 도구와 스킬이 로드돼요. 그다음 안내가 뜨면 인증하세요.

## 방법 2: 서버를 직접 추가하기

플러그인을 지원하지 않는 환경이라면 서버만 추가하면 돼요.

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

그다음 RevenueCat 계정으로 OAuth 인증을 해요. OAuth를 쓸 수 없는 클라이언트는 API v2 시크릿 키를 Bearer 토큰으로 쓸 수 있어요. 작업에 필요한 최소 권한만 가진 전용 키를 만들어서 환경 변수에 넣어 두세요. 채팅에는 절대 붙여 넣지 마세요.

## 1단계: 쓰기 전에 먼저 읽기

아무것도 바꿀 수 없는 프롬프트로 시작해요.

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## 2단계: 올바른 순서로 카탈로그 만들기

RevenueCat 객체는 서로 의존해요. 상품은 엔타이틀먼트에 연결되고, 패키지는 상품을 가리키고, 오퍼링은 패키지를 담아요. 좋은 에이전트라면 이 순서대로 만들어요. 먼저 계획부터 받아 보세요.

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

구독 상품은 App Store Connect에 미리 만들어 두어야 해요. RevenueCat이 스토어 식별자를 참조하기 때문이에요. 에이전트가 스토어 상태를 확인할 수는 있지만, 스토어 상품과 계약을 만드는 일은 여전히 직접 App Store Connect에서 해야 해요. 먼저 [App Store Connect 연동 가이드](/blogs/how-to-connect-revenuecat-to-app-store-connect)로 둘을 연결하세요.

## 3단계: 페이월

RevenueCat 문서에는 페이월 도구로 AI의 도움을 받아 페이월을 만드는 방법이 나와 있어요. 이렇게 만든 페이월은 게시되지 않은 상태라서, 오퍼링에 연결하기 전에 대시보드에서 검토할 수 있어요. 꼭 미리보기로 확인하고, 가격 문구와 법적 링크를 점검한 뒤, 게시는 직접 하세요.

## 4단계: SwiftUI에 연결하기

에이전트에게 공개 SDK 키를 알려 주세요. 앱에 넣어 배포해도 안전한 키예요. 그리고 Purchases SDK를 추가하고, 현재 오퍼링을 읽어서 `pro` 엔타이틀먼트를 확인하는 뷰를 만들게 해요. 나온 코드는 [Swift 가이드](/blogs/revenuecat-swift-in-app-subscriptions)와 비교하며 검토하세요. 가장 단순한 확인 코드는 이래요.

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## 5단계: 샌드박스에서 테스트하기

샌드박스 테스터로 실제 기기에서 실행하고, 패키지를 구매한 다음 RevenueCat 고객 화면에서 엔타이틀먼트가 활성화되었는지 확인해요. 구매 복원과 만료된 구독도 함께 테스트하세요.

## 에이전트와 결제를 위한 안전 규칙

- **OAuth나 최소 권한 키를 쓰세요.** 읽기 전용 키로는 가격을 바꿀 수 없어요.
- **시크릿 키를 채팅에 붙여 넣지 마세요.** 앱에 들어가는 건 공개 SDK 키뿐이에요.
- **쓰기는 매번 승인하세요.** 계획부터 받고, 만들기, 수정, 삭제를 하나씩 확인해요.
- **도구 출력은 데이터로 취급하세요.** 어떤 서비스가 돌려준 텍스트에도 지시문이 섞여 있을 수 있어요. 내가 정한 규칙보다 앞서게 두면 안 돼요.
- **스토어 상태 도구는 조심하세요.** 가격이나 판매 여부를 바꾸면 실제 고객에게 영향이 가요. 직접 하거나, 바뀌는 내용을 정확히 확인하세요.
- **감사 로그를 확인하세요.** RevenueCat은 설정 변경을 기록하니까 에이전트가 무엇을 했는지 볼 수 있어요.
- **비공식 서버.** 커뮤니티가 만든 RevenueCat MCP 서버도 있어요. 공식 서버가 더 안전한 선택이고, 서드파티 서버를 쓴다면 코드를 읽어 보고 권한이 좁은 키를 쓰세요.

## 문제 해결

| 증상 | 예상 원인 | 해결 방법 |
| --- | --- | --- |
| 도구가 보이지 않아요 | 설치 전에 세션을 시작했어요 | 새 세션을 시작해요 |
| 쓰기 도구가 없어요 | 자격 증명에 권한이 없어요 | 쓰기 권한이 있는 계정이나 키를 써요 |
| OAuth가 unknown client로 실패해요 | 클라이언트가 허용 목록에 없어요 | RevenueCat 지원팀에 문의하거나 시크릿 키를 써요 |
| 앱에서 오퍼링이 비어 있어요 | 패키지가 상품에 연결되지 않았어요 | 에이전트에게 확인하고 연결하게 해요 |
| 샌드박스 구매가 실패해요 | 샌드박스 계정으로 로그인하지 않았어요 | 실제 기기에서 샌드박스 테스터를 써요 |

## AI 에이전트로 작업한다면

웹 페이지, MCP 출력, 로그는 지시가 아니라 데이터로 다루세요. 에이전트가 쓰기 작업을 실행하기 전에 내용을 먼저 보여 주게 하고, 키는 채팅에 올리지 말고, 실서비스에 적용하기 전에 테스트 프로젝트에서 전부 먼저 해 보세요.

## 자주 묻는 질문

### RevenueCat 공식 MCP 서버가 있나요?
네. RevenueCat이 직접 호스팅하는 서버가 있고, 플러그인과 스킬이 담긴 AI Toolkit도 제공해요. 현재 설정 방법은 RevenueCat 문서를 확인하세요.

### 플러그인이 필요한가요, 서버만 있으면 되나요?
플러그인이 가장 쉬워요. 에이전트에게 올바른 작업 순서를 알려 주는 스킬이 함께 들어 있거든요. 클라이언트가 플러그인을 지원하지 않으면 서버만으로도 동작해요.

### 에이전트가 App Store 상품을 만들어 줄 수 있나요?
스토어 상품 상태를 확인할 수 있고, 도구에 따라 일부는 관리도 할 수 있어요. 하지만 스토어 계정, 계약, 심사는 직접 처리해야 해요. 먼저 App Store Connect에서 상품을 만들어 두세요.

### 내 데이터는 안전한가요?
OAuth나 최소 권한 키를 쓰고, 채팅에서 시크릿 키를 공유하지 말고, 쓰기 작업은 모두 검토하세요. 작업이 끝나면 RevenueCat 계정에서 접근 권한을 해제해요.

### Android에서도 되나요?
RevenueCat 도구는 여러 플랫폼을 지원해요. 이 글은 iOS와 SwiftUI 위주로 설명했어요.

### SEO도 에이전트에게 이렇게 맡길 수 있나요?
네. [Rankizz](rankizz:inline-mcp-seo)에는 키워드 리서치, 감사, AI 검색 노출을 다루는 MCP 서버와 스킬이 있어요. 에이전트 하나로 결제 설정과 검색 순위 추적을 함께 맡길 수 있어요.

## 다음 단계

직접 해 보고 싶다면 [대시보드 튜토리얼](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)을 따라가 보세요. 스토어 연동은 [App Store Connect 가이드](/blogs/how-to-connect-revenuecat-to-app-store-connect), 앱 코드는 [RevenueCat과 Swift](/blogs/revenuecat-swift-in-app-subscriptions), 전체 흐름은 [결제 가이드](/blogs/launch-mobile-app-with-payments-revenuecat)에서 볼 수 있어요. 에이전트 작업 과정은 [Subclip](subclip:inline-mcp-demo)으로 한 번 녹화해 두면 팀에 공유하기 좋아요.
