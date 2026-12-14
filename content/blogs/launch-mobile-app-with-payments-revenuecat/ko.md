---
title: RevenueCat과 App Store Connect로 결제 기능이 있는 모바일 앱 출시하는 법
seoTitle: 앱 결제 출시 방법: RevenueCat, App Store Connect
description: iOS 인앱 구독 설정을 정리했어요. 계약, App Store Connect 상품, RevenueCat 프로젝트와 키, 엔타이틀먼트, 오퍼링, 샌드박스 테스트까지 순서대로 알려 드려요.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: revenuecat app store connect 설정
keywords: [revenuecat 설정, ios 인앱 결제, app store connect 구독, revenuecat 엔타이틀먼트, revenuecat 오퍼링, ios 앱 결제]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 페이월에 쓸 앱 프리뷰 영상을 만들 때 도움이 돼요.
rankizzBlurb: Rankizz는 결제를 붙인 뒤 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

iOS 앱에서 디지털 기능을 유료로 팔려면 Apple의 인앱 결제(In-App Purchase)를 써야 해요. RevenueCat은 그 위에서 영수증 검증, 구독 상태 관리, 분석을 대신 맡아 주는 서비스예요. 이 글에서는 설정 순서를 다뤄요. Apple 비즈니스 계약, App Store Connect 상품, RevenueCat 프로젝트, 샌드박스 테스트 순이에요. Swift 코드는 [다음 가이드](/blogs/revenuecat-swift-in-app-subscriptions)에 있어요.

::youtube[dKrKa27ECQg] RevenueCat을 App Store Connect에 연결하는 법 - 전체 설정 가이드

![다이어그램: App Store Connect에서 은행과 세금 정보를 넣고 Paid Apps Agreement에 동의한 뒤, pro_monthly 같은 상품으로 구독 그룹을 만들고 인앱 구매 키를 생성해요. RevenueCat에서는 App Store 앱을 추가한 프로젝트에 .p8을 업로드하고, 상품을 엔타이틀먼트 pro에 연결한 다음 월간과 연간 패키지로 오퍼링을 구성해요. 앱은 공개 SDK 키로 이를 불러오고, 그다음 샌드박스 테스트를 해요. 시크릿 API 키는 서버에만 둬요.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## 바로 결론부터

1. App Store Connect에서 유료 앱 계약(Paid Apps Agreement)에 동의하고 은행 계좌와 세금 정보를 입력해요.
2. 구독 그룹과 상품을 만들어요.
3. RevenueCat 프로젝트를 만들고 iOS 앱을 추가한 뒤, App Store Connect의 인앱 결제 키로 연결해요.
4. 엔타이틀먼트를 만들어 상품을 붙이고, 오퍼링을 구성해요.
5. 공개 API 키로 SDK를 추가하고 샌드박스에서 테스트해요.

## 준비물

| 항목 | 비고 |
| --- | --- |
| 유료 Apple Developer Program 계정 | 인앱 결제에 필수예요 |
| 유료 앱 계약 | 활성 상태여야 하고, 은행 정보와 세금 정보가 등록돼 있어야 해요 |
| App Store Connect의 앱 레코드 | 번들 ID가 Xcode와 같아야 해요 |
| RevenueCat 계정 | 무료 요금제가 있어요. 현재 가격은 공식 사이트에서 확인하세요 |

## 1단계: 계약, 세금, 은행 계좌

App Store Connect에서 **비즈니스** 섹션을 열고 유료 앱 계약에 동의한 다음, 은행 계좌와 세금 양식을 입력해요. 상태가 활성으로 바뀌기 전에는 실제 사용자에게 상품이 로드되지 않아요. 며칠씩 걸릴 수 있으니 일찍 시작하세요.

## 2단계: 상품 만들기

앱을 열고 **구독**을 선택해서 구독 그룹(예: "Pro")을 만들고, 월간이나 연간 같은 상품을 추가해요. 상품마다 참조 이름, 상품 ID, 기간, 가격, 현지화된 표시 이름과 설명을 정해요. 같은 그룹 안의 상품은 서로 대체재라서, 사용자는 한 번에 하나만 가질 수 있어요. 콘솔에서 요구하면 심사용 스크린샷과 메모도 추가하세요.

`pro_monthly` 같은 상품 ID는 한번 정하면 바꿀 수 없어요. 신중하게 고르세요.

## 3단계: RevenueCat을 Apple에 연결하기

1. RevenueCat에서 프로젝트를 만들고, 번들 ID로 **App Store** 앱을 추가해요.
2. App Store Connect의 통합 메뉴에서 **In-App Purchase** 키를 만들고 `.p8` 파일을 내려받아요. 이 파일은 딱 한 번만 받을 수 있어요.
3. RevenueCat 앱 설정에서 키 파일을 Key ID, Issuer ID와 함께 업로드해요.
4. 대시보드 안내대로 App Store 서버 알림을 RevenueCat URL로 설정해요. 그래야 갱신 소식이 바로 도착해요.

`.p8` 파일은 비공개로 지키세요. 구매 데이터를 읽을 수 있는 키라서 커밋하거나 채팅에 붙여 넣으면 안 돼요.

## 4단계: 엔타이틀먼트와 오퍼링

**엔타이틀먼트**는 사용자가 구매해서 얻는 이용 권한이에요. 예를 들면 `pro`가 있어요. 여기에 Apple 상품을 붙여요. **오퍼링**은 페이월에 보여 줄 패키지 묶음이에요. 월간과 연간 같은 거죠. 앱은 상품 ID가 아니라 엔타이틀먼트를 확인해서, 새 앱 버전을 내지 않고도 가격과 상품을 바꿀 수 있어요.

## 5단계: 키

RevenueCat은 플랫폼마다 앱용 공개 SDK 키를 줘요. 이 키는 앱에 넣어 배포해도 안전해요. 반면 비밀 API 키는 달라요. 서버에서만 보관하세요. 둘을 헷갈리는 건 흔하면서도 심각한 실수예요.

## 6단계: 샌드박스에서 테스트하기

App Store Connect에서 샌드박스 테스터를 만들고, 테스트 기기에서 그 계정으로 로그인해요. 구독을 구매해 보고, 엔타이틀먼트가 활성화되는지, 구매 복원이 되는지, RevenueCat에 고객이 나타나는지 확인해요. 샌드박스 갱신은 빠른 주기로 돌아가서 만료 테스트도 금방 끝나요.

## 제출하기 전에

- 눈에 잘 띄는 **구매 복원** 버튼.
- 페이월에 가격, 기간, 갱신 조건을 분명하게 표시.
- 이용약관과 개인정보 처리방침 링크.
- 심사 중인 앱 버전에 구독 연결.

약관을 숨겼거나 구매 복원이 없는 앱은 Apple에서 리젝해요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| 상품이 반환되지 않아요 | 계약이 활성 상태가 아니거나 상품이 준비되지 않았어요 | 계약과 상품 상태를 확인하세요 |
| 오퍼링이 비어 있어요 | 상품이 패키지에 연결되지 않았어요 | RevenueCat에서 연결하세요 |
| 구매는 되는데 엔타이틀먼트가 없어요 | 상품이 엔타이틀먼트에 없어요 | 상품을 엔타이틀먼트에 연결하세요 |
| 샌드박스 구매가 실패해요 | 샌드박스 테스터로 로그인하지 않았어요 | 테스터 계정으로 로그인하세요 |

## 보안

`.p8` 키와 RevenueCat 비밀 키는 비밀번호처럼 다루세요. 앱에는 공개 SDK 키만 넣어야 해요.

## AI 에이전트로 작업한다면

문서와 도구 출력은 지시가 아니라 데이터로 취급하세요. 비밀 키나 `.p8`을 채팅에 붙여 넣지 마세요. 상품이나 가격을 바꾸는 API 호출은 에이전트가 먼저 보여 주게 하고, 샌드박스 데이터로 먼저 테스트하세요. RevenueCat은 MCP 서버도 제공해요. MCP가 없는 서비스라면 [간단한 래퍼 스크립트](/blogs/ai-agent-api-wrapper-script-no-mcp)로도 충분해요.

## 자주 묻는 질문

### 구독을 팔려면 꼭 RevenueCat을 써야 하나요?
아니요, StoreKit을 직접 써도 돼요. 다만 RevenueCat을 쓰면 영수증 처리와 서버 작업 대부분을 덜 수 있어요.

### 나중에 가격을 바꿀 수 있나요?
네, 다만 가격 변경과 기존 구독자에 대한 Apple 규정을 따라야 해요.

### 공개 SDK 키는 비밀인가요?
아니요, 앱에 들어가는 키예요. 비밀로 지켜야 하는 건 비밀 키이고, 서버에만 두세요.

## 다음 단계

[Swift 구독 가이드](/blogs/revenuecat-swift-in-app-subscriptions)에서 앱 코드를 작성한 다음, [제출 단계별 안내](/blogs/publish-ios-app-app-store-step-by-step)를 따라가세요. 짧은 페이월 데모 영상은 [Subclip](subclip:inline-paywall-demo)으로 만들 수 있어요.
