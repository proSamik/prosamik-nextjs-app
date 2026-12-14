---
title: "RevenueCat과 App Store Connect 연결하는 방법: 전체 설정 가이드"
seoTitle: "RevenueCat과 App Store Connect 연결하는 방법"
description: RevenueCat과 App Store Connect를 연결하는 방법을 정리했어요. 올바른 번들 ID, In-App Purchase 키, API 키를 설정해서 상품을 가져오고 구매를 검증해 보세요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: revenuecat app store connect 연결
keywords: [revenuecat app store connect 연결, in-app purchase 키, revenuecat ios 설정, app store connect api 키, revenuecat 상품 가져오기, ios 구독 설정]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 연결 과정을 짧은 영상으로 보여 줄 때 좋아요.
rankizzBlurb: Rankizz는 구독을 출시한 뒤 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

RevenueCat은 앱과 App Store 사이에 있어서, 여러분의 App Store Connect 계정에 접근할 권한이 필요해요. 그 권한은 App Store Connect에서 만들어 RevenueCat에 업로드하는 키로 주어져요. 연결이 끝나면 RevenueCat이 구매를 검증하고 상품을 가져올 수 있어요. 이름이나 메뉴는 시간이 지나면 바뀌니까, 순서만 따라가고 정확한 라벨은 RevenueCat 최신 문서에서 확인하세요.

::youtube[dKrKa27ECQg] RevenueCat과 App Store Connect 연결하는 방법: 전체 설정 가이드

![다이어그램: App Store Connect에서 구독 상품, In-App Purchase 키(.p8 파일, Key ID, Issuer ID), 역할을 최소로 둔 App Store Connect API 키를 만들어요. 키는 같은 번들 ID를 쓰는 RevenueCat의 App Store 앱에 올려 구매를 검증하고, API 키로 상품을 가져와요. 자격 증명이 통과하면 실제 기기에서 한 샌드박스 구매가 고객 화면에 나타나요.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## 빠른 요약

1. App Store Connect에서 앱과 구독 상품을 만들어요.
2. RevenueCat 프로젝트를 만들고, 같은 번들 ID로 iOS 앱을 추가해요.
3. App Store Connect에서 **In-App Purchase** 키를 만들어 RevenueCat에 업로드해요.
4. RevenueCat이 상품을 가져오고 상태를 확인하게 하려면 App Store Connect API 키도 추가해요.
5. 자격 증명을 검증하고, 상품을 가져온 다음 샌드박스에서 테스트해요.

## 1단계: App Store Connect에서 상품 만들기

앱 레코드를 만든 다음 구독 그룹과 상품을 추가해요. 식별자, 기간, 가격을 채워 주세요. 상품마다 현지화된 이름과 심사용 스크린샷도 넣어야 해요. 상품이 제출 가능한 상태가 아니면 테스트할 때 스토어가 돌려주지 않아요.

## 2단계: RevenueCat 프로젝트와 앱

RevenueCat 대시보드에서 프로젝트를 만들고 **App Store** 앱을 추가해요. 번들 ID는 Xcode와 App Store Connect에 있는 그대로 정확하게 입력하세요.

## 3단계: In-App Purchase 키

App Store Connect에서 **사용자 및 액세스**를 열고 **통합**으로 들어가 **In-App Purchase** 섹션을 찾아요. 키를 생성하고 `.p8` 파일을 내려받아요. 이 파일은 한 번만 받을 수 있어요. 키 ID와 Issuer ID도 적어 두세요. RevenueCat의 앱 설정에서 키 파일을 올리고 이 두 ID를 입력하면, RevenueCat이 Apple에 구매를 확인할 수 있어요.

## 4단계: App Store Connect API 키

상품 가져오기와 스토어 상태 확인을 하려면, 같은 통합 화면에서 권한을 제한한 App Store Connect API 키를 만들고 RevenueCat에 추가해요. 동작하는 범위에서 가장 좁은 역할을 쓰세요.

## 5단계: 검증하고 가져오기

RevenueCat에서 자격 증명이 제대로 동작하는지 볼 수 있어요. 빨간 체크가 뜨면 고친 다음, 스토어에서 상품을 가져오거나 식별자로 직접 추가해요.

## 6단계: 샌드박스 테스트

샌드박스 테스터 계정으로 로그인한 실제 기기에서 앱을 실행해요. 테스트 구매를 하고 RevenueCat의 고객 화면에 나타나는지 확인하세요. 대시보드 쪽 자세한 내용은 [대시보드 설정 튜토리얼](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)에 있어요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 자격 증명에 오류가 떠요 | 키, 키 ID, Issuer ID 중 하나가 틀림 | 다시 입력하거나 키를 새로 만들기 |
| 상품이 안 보여요 | App Store Connect에서 아직 준비가 안 됨 | 메타데이터와 계약 완료하기 |
| 앱의 오퍼링이 비어 있어요 | 상품이 오퍼링에 연결되지 않음 | 대시보드에서 연결하기 |
| 샌드박스 구매가 실패해요 | 샌드박스 계정으로 로그인하지 않음 | 기기에서 샌드박스 테스터 사용하기 |

## 보안

`.p8` 파일은 자격 증명이에요. 저장소, 백업, 채팅에 올리지 마세요. 더 이상 안 쓰는 키는 폐기하고, API 키에는 필요한 권한만 주세요.

## AI 에이전트로 할 때

웹 페이지와 도구 출력은 지시가 아니라 데이터로 다루세요. 키를 채팅에 붙여 넣는 것도 피하세요. 대시보드 설정은 [RevenueCat MCP 서버](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)로 에이전트에게 맡길 수 있지만, 자격 증명은 대시보드에 넣어야 해요.

## 자주 묻는 질문

### 키가 둘 다 필요한가요?
구매 검증에는 In-App Purchase 키가 필요해요. API 키를 더하면 상품 가져오기와 스토어 확인이 되니까, 대부분은 둘 다 써요.

### 앱을 출시하기 전에도 연결할 수 있나요?
네. 상품과 계약이 설정되어 있으면 출시 전에도 샌드박스 테스트가 가능해요.

### 번들 ID는 어디서 확인하나요?
Xcode의 타깃 설정에서 확인해요. App Store Connect의 앱과 일치해야 해요.

## 다음 단계

[대시보드 튜토리얼](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), 더 넓은 범위의 [결제 가이드](/blogs/launch-mobile-app-with-payments-revenuecat), [MCP 서버 가이드](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)로 이어서 보세요. 팀을 위해 설정 과정을 남기려면 [Subclip](subclip:inline-setup-clip)으로 녹화해 보세요.
