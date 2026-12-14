---
title: 결제 기능이 있는 Mac 앱 출시하기: Mac App Store와 직접 판매 비교
seoTitle: 결제가 있는 Mac 앱 출시: 스토어 vs 직접 판매
description: Mac 앱은 앱 내 구입을 쓰는 Mac App Store나, 공증하고 결제 서비스를 붙이는 직접 판매로 팔 수 있어요. 수수료, 샌드박스, 업데이트 차이와 각각의 진행 순서를 정리했어요.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: mac 앱 출시 결제
keywords: [mac app store, mac 앱 판매, 공증 notarization, mac 앱 내 구입, mac 직접 배포, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip은 데스크톱 앱이에요. 화면 녹화와 편집 기능을 보면 Mac 앱 데모 영상을 어떻게 만들 수 있는지 감이 와요.
rankizzBlurb: Rankizz는 Mac 앱 랜딩 페이지가 검색에서 몇 위인지, AI 검색에 얼마나 인용되는지 추적해 줘요.
---

Mac 앱을 파는 방법은 크게 두 가지예요. Apple의 앱 내 구입과 결제 시스템을 쓰는 Mac App Store, 그리고 공증(notarize)한 앱을 내 웹사이트에서 직접 결제 서비스로 파는 방법이에요. 뭘 고르느냐에 따라 수수료, 샌드박스 규칙, 업데이트 방식, 고객과의 관계가 달라져요. 이 글에서 두 방법을 비교하고 각각의 진행 순서를 정리했어요.

::youtube[GL1Q9ZC_7tQ] SwiftUI로 iOS 앱을 macOS로 변환하기

![다이어그램: Mac 앱 판매는 두 갈래로 나뉘어요. A 경로인 Mac App Store는 스토어 노출과 기본 결제를 주고, App Sandbox, StoreKit이나 RevenueCat을 통한 인앱 구매, 매 릴리스마다 Apple 심사, 스토어 업데이트로 이어져요. B 경로인 Developer ID 직접 판매는 통제권과 고객 이메일을 주고, Developer ID 인증서와 Hardened Runtime, 공증과 스테이플, 서명된 .dmg나 .zip, 결제 대행사나 Merchant of Record, 라이선스 키와 Sparkle 같은 업데이터로 이어져요.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## 바로 결론부터

사람들이 쉽게 찾아 주고, 결제와 자동 업데이트가 기본으로 되는 쪽이 좋다면 Mac App Store를 고르세요. 대신 Apple의 수수료와 샌드박스 규칙을 받아들여야 해요. 더 많은 자유와 다른 수수료 구조를 원한다면 직접 배포가 맞아요. 대신 라이선스, 결제, 업데이트, 공증을 전부 직접 챙겨야 해요. 둘 다 하는 개발자도 많아요.

## 비교

| 항목 | Mac App Store | 직접 배포(Developer ID) |
| --- | --- | --- |
| 노출 | 스토어 검색과 추천 | 내 사이트, SEO, 링크 |
| 결제 | Apple 앱 내 구입 | Stripe 같은 결제 서비스나 Merchant of Record |
| 수수료 | Apple 수수료(최신 요율 확인) | 결제 서비스 수수료 |
| 샌드박스 | 필수 | 선택이지만 Hardened Runtime은 필수 |
| 심사 | 릴리스마다 Apple이 심사 | 심사는 없지만 공증이 필요 |
| 업데이트 | 스토어가 처리 | Sparkle 같은 업데이터를 직접 추가 |
| 고객 | 고객 관계를 Apple이 가짐 | 이메일을 확보하고 직접 관리 |

## 경로 A: 결제를 붙여 Mac App Store에 출시하기

1. Apple Developer Program에 가입하고 유료 앱 계약(Paid Apps Agreement)에 동의해요.
2. macOS용 앱 레코드와 앱 내 구입 또는 구독 상품을 만들어요. 방법은 [결제 가이드](/blogs/launch-mobile-app-with-payments-revenuecat)와 같아요.
3. **App Sandbox**를 켜고, 꼭 필요한 entitlement만 요청해요.
4. StoreKit이나 RevenueCat으로 앱 내 구입을 연동해요. RevenueCat은 macOS도 지원해요.
5. 아카이브하고 업로드한 다음 심사에 제출해요. 제출 전에 샌드박스 계정으로 테스트하세요.

샌드박스는 파일과 네트워크 접근을 제한해요. 기능이 그대로 잘 동작하는지 일찍 확인해 두세요.

## 경로 B: 직접 배포

1. **Developer ID Application** 인증서로 서명하고 **Hardened Runtime**을 켜요.
2. Apple 공증 서비스로 빌드를 **공증**해요. 그래야 Gatekeeper가 경고 없이 앱을 열어 줘요. 공증이 끝나면 티켓을 staple해요.
3. 서명한 `.dmg`나 `.zip`으로 패키징해요.
4. 결제 서비스로 판매해요. Merchant of Record를 쓰면 판매세와 VAT 처리를 맡길 수 있어서 서류 작업이 크게 줄어요. 서비스별 약관은 직접 비교해 보세요.
5. 라이선스 키나 계정 로그인을 발급하고, 앱에서 검증해요.
6. 사용자가 새 버전을 받을 수 있도록 업데이터를 추가해요.

서명하지 않았거나 공증하지 않은 빌드는 고객에게 절대 배포하지 마세요. macOS가 경고를 띄우거나 아예 실행을 막아요.

## 라이선스 기본 원칙

라이선스 검사는 단순하고 사용자를 존중하는 방식으로 만드세요. 가능하면 서버에서 검증하고, 오프라인 유예 기간을 두세요. 비공개 키나 결제 서비스 시크릿은 앱 안에 넣으면 안 돼요. 바이너리는 누구나 뜯어볼 수 있으니까요.

## 예외 상황

| 상황 | 어떻게 되나요 | 대응 |
| --- | --- | --- |
| 앱에 전체 디스크 접근이나 손쉬운 사용 권한이 필요해요 | 샌드박스가 제한해요 | 직접 배포를 고려해 보세요 |
| 고객이 Apple의 구매 흐름을 원해요 | 직접 판매는 낯설게 느껴져요 | 스토어 버전도 함께 내세요 |
| EU 고객에게 판매해요 | 추가 규칙이 적용돼요 | [EU 규칙 글](/blogs/eu-app-store-rules-for-developers)을 참고하세요 |
| 결제 서비스 장애 | 고객이 구매하지 못해요 | 상태 페이지와 수동 라이선스 발급 방법을 마련해 두세요 |

## 보안

서명용 ID와 공증 자격 증명은 비밀번호처럼 다뤄야 해요. 앱 전용 비밀번호나 API 키는 시크릿 저장소에 두고, 저장소나 채팅에는 절대 올리지 마세요.

## AI 에이전트에게 맡긴다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로만 취급하세요. 서명 키와 결제 서비스 시크릿은 에이전트에게 주지 마세요. 릴리스나 가격과 관련된 작업은 실행 전에 꼭 먼저 보여 주게 하고, 샌드박스나 테스트 모드에서 확인하세요.

## 자주 묻는 질문

### 같은 앱을 두 곳에서 모두 팔아도 되나요?
네, 가능해요. 다만 채널마다 규칙이 있으니 지켜야 해요. 특히 스토어 빌드 안에서 외부 구매 방법을 언급할 때는 조심하세요.

### App Store에 올릴 때도 공증이 필요한가요?
아니요. 스토어 심사가 공증을 대신해요. 공증은 직접 배포할 때만 필요해요.

### 1인 개발자에게는 어느 쪽이 나을까요?
시작하기는 스토어가 더 쉬워요. 규모가 커질수록 직접 배포의 자유로움이 힘을 발휘해요.

## 다음 단계

[iOS 제출 과정 정리](/blogs/publish-ios-app-app-store-step-by-step)와 [EU 규칙](/blogs/eu-app-store-rules-for-developers)도 함께 읽어 보세요. 앱이 실제로 동작하는 모습은 [Subclip](subclip:inline-mac-demo)으로 녹화한 데모로 보여 주세요.
