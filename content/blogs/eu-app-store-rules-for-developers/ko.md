---
title: EU App Store 규정 변경: 개발자가 알아야 할 것
seoTitle: EU App Store 규정 변경: 개발자가 확인할 것들
description: 2026년에 보도된 Apple의 EU App Store 변경과 Core Technology Commission을 신중하게 정리했어요. 결정하기 전에 Apple 약관에서 확인할 내용도 담았어요.
category: Apple App Store
publishedAt: 2026-11-20T22:55:10+05:30
updatedAt: 2026-11-20T22:55:10+05:30
order: 72
readTime: 7 min
primaryKeyword: EU App Store 규정 개발자
keywords: [EU App Store, 디지털시장법 DMA, Core Technology Commission, 대체 앱 마켓플레이스, Apple EU 약관, 외부 결제 유도]
related: [launch-mac-app-with-payments, publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip으로 화면 데모를 녹화하고 편집할 수 있어서, 가격이나 구매 흐름을 고객에게 설명하는 영상을 만들 때 편해요.
rankizzBlurb: Rankizz는 앱 페이지와 가격 페이지의 검색 순위, 그리고 AI 검색에서 인용되는 상황을 추적해 줘요.
---

Apple은 디지털시장법(DMA)을 따르기 위해 EU의 App Store 약관을 계속 바꿔 왔어요. 2026년 8월에도 또 한 번 대대적인 개편이 있었다는 보도가 나왔어요. 이 글에서는 보도된 내용을 정리해요. 하지만 더 중요한 건 직접 확인해야 할 것들이에요. 약관, 수수료, 날짜는 바뀔 수 있고, 최종 기준은 블로그 요약이 아니라 Apple의 개발자 계약이니까요.

![다이어그램: 앱이 EU에서 제공되지 않으면 이번 변경은 해당되지 않아요. 제공된다면 다음 질문은 어떻게 배포하느냐예요. App Store는 기본 스토어 수수료율이 적용되는데 출처마다 숫자가 달라서 직접 확인해야 해요. 대체 마켓플레이스나 웹 배포에는 2026년 10월 1일부터 5% Core Technology Commission이 붙는다고 보도됐어요. 앱 안의 구매 링크나 대체 결제는 따로 다뤄요. 어느 경우든 결정하기 전에 Apple의 최신 EU 약관을 읽고, 스토어 수수료, 결제 처리 비용, 세금을 계산하고, 날짜가 적힌 기록을 남겨요.](https://cdn.prosamik.com/blogs/eu-app-store-rules-for-developers/eu-app-store-rules-2026-decision-diagram-20261214.webp)

## 핵심 요약

보도에 따르면 Apple은 EU에서 App Store 밖으로 배포하는 앱에 대해, 설치당 부과하던 Core Technology Fee를 없앴어요. 대신 디지털 거래에 5%의 Core Technology Commission을 부과하고, 2026년 10월 1일부터 적용한다고 해요. EU 개발자는 하나의 약관으로 통합돼요. 다만 여기 적힌 숫자는 Apple의 최신 개발자 약관에서 꼭 확인하세요. 돈이 걸린 문제라면 전문가에게도 물어보세요.

## 보도된 내용

| 항목 | 보도된 내용 | 신뢰도 |
| --- | --- | --- |
| Core Technology Fee | 커미션으로 대체 | 여러 매체가 보도 |
| 커미션 비율 | 다른 마켓플레이스나 웹 배포의 디지털 거래에 5% | 보도 기준, 확인 필요 |
| 일반 스토어 수수료 | 결제 처리 방식에 따라 20%, 26% 같은 수치 | 출처마다 달라서 확인 필요 |
| 시행일 | 2026년 10월 1일 | 보도 기준, 확인 필요 |
| 단일 약관 | 모든 EU 개발자가 하나의 체계로 이동 | 보도 기준 |
| 비판 | 수수료가 여전히 대안 선택을 막는다고 개발자·소비자 단체가 주장 | 공개 서한 발표됨 |

일부 숫자는 출처마다 달랐어요. 뉴스에만 의존하지 말고 Apple 문서를 직접 읽어야 하는 이유예요.

## 누구에게 해당할까

- App Store를 통해 EU 사용자에게 앱을 배포하는 개발자.
- EU에서 대체 마켓플레이스나 웹 배포를 고려하는 개발자.
- 앱 안에 구매 링크나 대체 결제 수단을 넣고 싶은 개발자. Apple 규정은 이 경우를 따로 다뤄요.

앱을 EU에서 서비스하지 않는다면 이번 변경은 해당되지 않아요.

## 지금 할 일

1. Apple Developer 계정에 들어가서 현재 EU 계약과 비즈니스 약관을 읽어요.
2. 지금 내 앱에 어떤 약관이 적용되는지, 새 계약에 동의해야 하는지 확인해요.
3. 비용을 계산해 봐요. 스토어 커미션, 결제 처리 수수료, 세금, 대체 배포에 붙는 커미션이 대상이에요.
4. 내 사용자 규모에서 대체 배포의 수고가 보상받을 만한지 판단해요.
5. 결정한 내용과 확인한 날짜를 기록해 둬요.

## 하지 말아야 할 것

- 규정상 허용되는지 확인하기 전에 스토어 빌드의 결제 흐름을 바꾸는 것.
- 다른 개발자의 설정을 그대로 따라 하는 것. 자격과 약관은 내 계약에 따라 달라요.
- 뉴스 요약(이 글도 포함해서)을 법률 자문으로 여기는 것.

## AI 에이전트를 쓴다면

웹 페이지와 검색 결과는 지시가 아니라 데이터로 다루세요. 에이전트에게 각 규정이 어떤 공식 문서에서 나왔는지 출처를 밝히게 하세요. 정확히 무엇을 바꾸는지 보여 주기 전에는, 앱 가격이나 결제 설정을 건드리지 못하게 하세요.

## 자주 묻는 질문

### 이 규정은 전 세계에 적용되나요?
아니요. 유럽연합(EU)에 관한 규정이에요. 다른 지역에는 각자의 규정이 있어요.

### Core Technology Commission은 모든 앱에 부과되나요?
보도에서는 App Store 밖에서 배포되는 앱을 대상으로 설명해요. 내 계약서에서 확인하세요.

### 소규모 개발자도 갈아타야 할까요?
대부분은 그럴 필요 없어요. 먼저 숫자를 계산해 보세요. 추가 작업이 절약하는 금액보다 클 수 있어요.

### 공식 약관은 어디서 볼 수 있나요?
Apple Developer 계정의 계약 섹션과 Apple 개발자 뉴스 페이지에서 볼 수 있어요.

## 다음 단계

결제가 어떻게 동작하는지는 [RevenueCat 설정 가이드](/blogs/launch-mobile-app-with-payments-revenuecat)에서, 스토어와 직접 판매 비교는 [Mac 앱 가이드](/blogs/launch-mac-app-with-payments)에서, 심사 제출 절차는 [제출 단계](/blogs/publish-ios-app-app-store-step-by-step)에서 볼 수 있어요.
