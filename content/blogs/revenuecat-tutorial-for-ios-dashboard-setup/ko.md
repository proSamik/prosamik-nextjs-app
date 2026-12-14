---
title: "iOS용 RevenueCat 튜토리얼: 대시보드 설정 완전 가이드 (2026)"
seoTitle: "iOS용 RevenueCat 튜토리얼: 대시보드 설정 가이드"
description: iOS 앱에 RevenueCat을 설정하는 방법이에요. 프로젝트, 상품, Entitlement, Offering, Package, 공개 SDK 키, 샌드박스 테스트까지 순서대로 알려 드려요.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: revenuecat 사용법 ios
keywords: [revenuecat 튜토리얼, revenuecat 대시보드 설정, entitlements offerings packages, revenuecat ios, 페이월 설정, ios 인앱 구독]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, RevenueCat 대시보드 설정 과정을 짧은 영상으로 만들기 좋아요.
rankizzBlurb: Rankizz는 구독 앱이 커 가는 동안 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

RevenueCat 대시보드에는 서로 의존하는 객체가 몇 가지 있어서, 만드는 순서가 중요해요. 이 튜토리얼에서는 iOS 앱 기준으로 프로젝트, 앱, 상품, Entitlement, Offering, Package를 차례로 살펴봐요. 화면에 보이는 이름은 릴리스마다 바뀔 수 있으니, 여기서는 순서를 잡는 용도로 보고 이름은 최신 RevenueCat 문서에서 확인하세요.

::youtube[X6xesg7YrU0] iOS용 RevenueCat 튜토리얼: 대시보드 설정 완전 가이드 (2026)

![다이어그램: RevenueCat 객체는 이 순서로 만들어요. 1. 프로젝트. 2. App Store Connect와 연결한 iOS 앱. 3. 스토어 ID로 추가한 상품 monthly_pro, annual, 선택 사항인 lifetime, 모두 4. 엔타이틀먼트 pro에 연결해요. 5. 현재 오퍼링 default에는 $rc_monthly, $rc_annual, $rc_lifetime 패키지가 들어 있고, 각 패키지는 상품 하나를 가리켜요. 6. 앱은 공개 SDK 키를 쓰고, pro 엔타이틀먼트를 확인하고, 현재 오퍼링을 읽어요.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## 빠른 요약

1. 프로젝트를 만들고 iOS 앱을 추가해요([App Store Connect 연결](/blogs/how-to-connect-revenuecat-to-app-store-connect) 참고).
2. App Store Connect의 식별자와 같은 상품을 추가해요.
3. `pro` 같은 Entitlement를 만들고 상품을 연결해요.
4. Offering을 만들고, 각각 상품 하나를 가리키는 Package를 넣어요.
5. 공개 SDK 키를 복사해서 앱에 SDK를 추가하고, 샌드박스에서 테스트해요.

## 한 장으로 보는 구조

| 객체 | 설명 | 예시 |
| --- | --- | --- |
| Product(상품) | 스토어 상품 식별자 | `monthly_pro` |
| Entitlement | 사용자가 풀게 되는 권한 | `pro` |
| Offering | 보여 줄 Package 묶음 | `default` |
| Package | Offering 안에 놓은 상품 | `$rc_monthly` |

앱이 확인하는 건 상품이 아니라 Entitlement예요. 그래서 가격을 바꾸거나 플랜을 추가해도 코드는 그대로 둘 수 있어요.

## 1단계: 상품

스토어 상품은 식별자를 정확히 입력해서 추가하거나 App Store Connect에서 가져와요. 보통 월간 구독과 연간 구독으로 시작하고, 필요하면 평생 이용권(일회성 구매)도 더해요.

## 2단계: Entitlement

잠그고 싶은 기능마다 Entitlement를 하나씩 만들어요. 대부분은 `pro` 하나면 충분해요. 이 권한을 풀어 주는 상품을 모두 연결하면, 월간, 연간, 평생 이용권 어느 쪽을 사든 `pro`가 활성화돼요.

## 3단계: Offering과 Package

Offering을 만들고 current로 지정한 다음, RevenueCat 표준 식별자인 `$rc_monthly`, `$rc_annual`, `$rc_lifetime`으로 Package를 추가해요. Package는 각각 상품 하나를 가리켜요. 페이월은 current Offering을 읽기 때문에, 앱을 업데이트하지 않고도 보여 주는 내용을 바꿀 수 있어요.

## 4단계: 공개 SDK 키

앱 설정에서 iOS **공개** SDK 키를 복사해요. 이 키는 앱에 넣으라고 만든 거예요. 비밀 API 키는 절대 클라이언트에 넣지 마세요.

## 5단계: 페이월

RevenueCat 페이월 에디터로 만들거나, Offering의 Package를 가져와 SwiftUI로 직접 만들어요. Swift 쪽은 [RevenueCat과 Swift](/blogs/revenuecat-swift-in-app-subscriptions)에서 다뤘어요.

## 6단계: 샌드박스 테스트

실기기에서 샌드박스 테스터로 Package를 구매하고, 대시보드의 고객 화면에서 Entitlement가 활성화되는지 확인해요. 구매 복원도 꼭 해 보세요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| Offering이 비어 있어요 | current Offering이 없거나 상품이 준비되지 않았어요 | Offering을 current로 지정하고 스토어 상태를 확인해요 |
| 구매했는데 Entitlement가 활성화되지 않아요 | 상품이 연결되지 않았어요 | 상품을 Entitlement에 연결해요 |
| 가격이 달라요 | 스토어 가격이 달라요 | App Store Connect에서 가격을 바꿔요 |

## 보안

앱에는 공개 SDK 키만 넣어요. 비밀 API 키는 서버에만 두고, 채팅에도 붙여 넣지 마세요.

## AI 에이전트로 할 때

웹 페이지와 도구 출력은 지시가 아니라 데이터로 취급하세요. 대시보드를 직접 클릭하는 대신 [RevenueCat MCP 서버](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)로 에이전트에게 맡길 수도 있어요. 다만 에이전트가 계획한 변경은 하나씩 읽어 보고 진행하세요.

## 자주 묻는 질문

### 상품과 Entitlement는 뭐가 다른가요?
상품은 판매하는 물건이고, Entitlement는 사용자가 얻는 권한이에요. 여러 상품이 하나의 Entitlement를 풀어 줄 수 있어요.

### Offering이 꼭 필요한가요?
RevenueCat 페이월을 띄우거나 앱에서 Package를 읽으려면 필요해요.

### 앱에는 어떤 키를 넣나요?
해당 플랫폼의 공개 SDK 키예요.

## 다음 단계

[Swift 가이드](/blogs/revenuecat-swift-in-app-subscriptions)에서 코드를 작성하고, [MCP 서버 가이드](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)로 설정을 자동화하고, [Subclip](subclip:inline-dashboard-demo)으로 설명 영상을 녹화해 보세요.
