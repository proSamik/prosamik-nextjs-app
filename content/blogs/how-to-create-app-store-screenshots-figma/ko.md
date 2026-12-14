---
title: Figma로 App Store 스크린샷 빠르고 쉽게 만드는 방법
seoTitle: Figma로 App Store 스크린샷 만드는 방법
description: Figma로 App Store 스크린샷을 만드는 방법이에요. 필요한 크기, 재사용 가능한 템플릿, 짧은 문구, 내보내기 설정을 알아보고 App Store Connect에 업로드해 봐요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:31+05:30
updatedAt: 2026-11-21T03:11:31+05:30
order: 79
readTime: 8 min
primaryKeyword: 앱스토어 스크린샷 figma
keywords: [앱스토어 스크린샷, figma 앱스토어 템플릿, 아이폰 스크린샷 크기, 앱스토어 상품 페이지, aso 스크린샷, app store connect 스크린샷]
related: [publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide, how-to-use-testflight-for-ios-app-testing]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 스크린샷 옆에 놓을 앱 프리뷰 영상을 만들기에 딱 좋아요.
rankizzBlurb: Rankizz는 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘서, 잘 다듬은 App Store 페이지와 함께 쓰기 좋아요.
---

App Store 페이지에서 사람들이 가장 먼저 보는 건 스크린샷이고, 설명까지 읽는 방문자는 거의 없어요. 디자이너는 필요 없어요. 재사용할 프레임 하나가 있는 Figma 파일에 짧은 문구와 실제 화면만 넣으면 충분해요. 필요한 크기는 Apple이 때때로 바꾸니까, 내보내기 전에 App Store Connect에서 최신 목록을 꼭 확인하세요.

::youtube[RDbkDFaxaq4] Figma로 App Store 스크린샷을 빠르고 쉽게 만드는 방법

![다이어그램: App Store Connect에서 필요한 크기(예: 1320 x 2868)를 확인하고, 시뮬레이터나 iPhone에서 깔끔한 화면을 캡처해 배경, 헤드라인, 기기 화면이 있는 Figma 컴포넌트에 넣어요. 슬롯마다 프레임을 복제해 Main benefit, Best features, Real proof, Call to action을 만들어요. PNG 1x로 내보내고 보여 줄 순서대로 업로드해요.](https://cdn.prosamik.com/blogs/how-to-create-app-store-screenshots-figma/figma-app-store-screenshot-workflow-diagram-20261214.webp)

## 바로 결론부터

1. App Store Connect가 요구하는 기기 크기를 확인해요.
2. 시뮬레이터나 실제 기기에서 깔끔한 화면을 캡처해요.
3. Figma에서 크기마다 프레임을 하나씩 만들고, 배경과 짧은 제목, 기기 화면을 넣어요.
4. 화면마다 프레임을 복제해서 문구와 이미지를 바꿔요.
5. 정확한 픽셀 크기로 내보내고 순서대로 업로드해요.

## 1단계: 필요한 크기 확인하기

App Store Connect의 앱 버전 페이지에는 기기별 스크린샷 슬롯과 정확한 픽셀 크기가 나와 있어요. 가장 큰 iPhone 크기를 준비하고, iPad를 지원한다면 iPad 크기도 준비하세요. 예를 들어 6.9인치 iPhone 스크린샷은 1320 x 2868 픽셀인데, 최신 목록과 꼭 대조해 보세요.

## 2단계: 깔끔한 화면 캡처하기

현실적인 데이터가 들어 있는 테스트 계정을 쓰고, 배터리는 가득 채우고, 상태 표시줄은 깔끔하게 정리하세요. 디버그 배너나 임시 문구는 지우고요. 필요한 기기의 시뮬레이터나 내 iPhone에서 캡처하면 돼요.

## 3단계: Figma 프레임 만들기

내보낼 크기와 똑같은 프레임을 만드세요. 배경색을 넣고, 위쪽에 몇 단어짜리 제목을 쓰고, 그 아래에 스크린샷을 놓아요. 원하면 기기 프레임 안에 넣어도 돼요. 프레임을 컴포넌트로 만들어 두면 수정 내용이 모든 스크린샷에 한 번에 반영돼요.

## 4단계: 짧은 문구 쓰기

스크린샷 한 장은 질문 하나에 답해야 해요. "이 화면에서 뭘 할 수 있지?"라는 질문이요. 기능 이름 대신 "습관을 한 번에 기록"처럼 얻는 결과를 쓰세요. 썸네일 크기에서도 읽을 만큼 글자를 크게 하고요.

| 슬롯 | 내용 |
| --- | --- |
| 1 | 가장 큰 장점 |
| 2~3 | 가장 좋은 기능 두 가지 |
| 4~5 | 결과나 실제로 있는 사회적 증거 같은 근거 |
| 마지막 | 행동 유도 문구 또는 보조 기능 |

## 5단계: 내보내고 업로드하기

프레임을 선택하고 내보내기를 PNG 1x로 설정한 다음, 크기가 정확히 맞는지 확인하세요. App Store Connect의 해당 슬롯으로 끌어다 놓으면 돼요. 업로드한 순서가 그대로 보이는 순서예요.

## 자주 하는 실수

- 픽셀 크기가 틀려서 App Store Connect가 거절해요.
- 테스트 데이터가 누가 봐도 가짜 같아요.
- 검색 결과에서 읽을 수 없을 만큼 글자가 작아요.
- 앱이 실제로 제공하지 않는 내용을 문구에 써서 심사에서 거절될 수 있어요.

## 보안과 개인정보

스크린샷에 실제 고객의 이름, 이메일, 메시지는 보이지 않게 하세요.

## AI 에이전트를 쓴다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로만 다루세요. 에이전트가 문구를 쓰거나 여러 버전을 만드는 건 도와줄 수 있지만, 모든 주장은 앱이 실제로 하는 일과 맞는지 직접 확인하세요.

## 자주 묻는 질문

### 기기 크기마다 스크린샷이 다 필요한가요?
보통은 기기 종류별로 가장 큰 크기만 있으면 App Store Connect가 알아서 줄여 줘요. 그래도 최신 요구 사항은 꼭 확인하세요.

### 영상도 넣을 수 있나요?
네, 앱 프리뷰 영상을 스크린샷 앞에 넣을 수 있어요. [Subclip](subclip:inline-preview-video) 같은 화면 녹화 도구로 녹화하면 돼요.

### AI로 디자인해도 되나요?
아이디어를 얻거나 문구를 쓸 때는 좋아요. 다만 화면은 실제 화면을 쓰고, 주장하는 내용은 꼭 직접 확인하세요.

## 다음 단계

[전체 출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)로 이어서 보고, iPad 크기는 [iPad 가이드](/blogs/ipad-app-app-store-guide)로 준비하고, 빌드 테스트는 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing)로 해 보세요.
