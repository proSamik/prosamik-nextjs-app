---
title: TestFlight 사용법: iOS 앱 베타 테스트 완벽 가이드
seoTitle: TestFlight 사용법: iOS 앱 베타 테스트 가이드
description: 빌드 업로드, 내부·외부 테스터 추가, 공개 링크 공유, 피드백 수집, TestFlight에서만 나는 크래시 해결까지. App Store에 제출하기 전에 따라 해 보세요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: testflight 사용법
keywords: [testflight 사용법, ios 베타 테스트, testflight 외부 테스터, testflight 공개 링크, app store connect 테스터, testflight 크래시]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip으로 화면 데모를 녹화하고 편집할 수 있어서, 테스터에게 베타 앱 설치 방법을 보여 주는 짧은 영상을 만들기 좋아요.
rankizzBlurb: Rankizz는 베타가 정식 출시로 넘어가는 동안 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

TestFlight는 Apple이 만든 베타 빌드 배포 도구예요. 빌드를 App Store Connect에 올리고 테스터를 추가하면, 테스터가 TestFlight 앱으로 설치할 수 있어요. App Review에서 걸리기 전에 크래시나 이상한 흐름을 잡아내기에 가장 안전한 방법이에요. App Store Connect의 메뉴 이름은 자주 바뀌니까, 이 글은 순서를 보는 용도로 읽고 정확한 표기는 Apple 최신 문서에서 확인하세요.

::youtube[NDiRMxNdEX8] TestFlight 사용법: iOS 앱 베타 테스트 완벽 가이드

![다이어그램: Xcode에서 빌드를 App Store Connect에 업로드하면 처리가 끝나고, 수출 규정 준수 질문에 답해요. 빌드는 리뷰 없이 팀의 내부 테스터에게 가거나, 첫 빌드만 Beta App Review를 거쳐 이메일이나 공개 링크로 외부 테스터에게 가요. 모두 TestFlight 앱으로 설치해 피드백과 크래시를 보내고, 고친 뒤 더 높은 빌드 번호로 다시 올려요.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## 빠른 답변

1. Xcode에서 빌드를 App Store Connect로 업로드하고 처리가 끝날 때까지 기다려요.
2. 해당 빌드의 수출 규정 준수 질문에 답해요.
3. 나를 내부 테스터로 추가하고 TestFlight 앱으로 설치해요.
4. 더 넓게 테스트하려면 외부 테스터나 공개 링크를 추가해요.
5. 피드백과 크래시 리포트를 읽고 고친 다음, 빌드 번호를 올려서 다시 업로드해요.

## 1단계: 업로드와 처리

Xcode에서 Archive한 뒤 App Store Connect로 배포해요. 처리가 끝나면 빌드가 **TestFlight** 아래에 나타나는데, 보통 몇 분 걸려요. 업로드할 때마다 이전보다 높은 빌드 번호가 필요해요. Xcode 업로드가 실패하면 [iOS 앱을 App Store Connect에 업로드하는 4가지 방법](https://www.youtube.com/watch?v=KlkAi9ieboQ)을 참고하세요.

## 2단계: 내부 테스터

내부 테스터는 App Store Connect 팀에 속한 사람들이에요. 인원 한도는 Apple 문서에 나와 있어요. 심사 없이 빌드를 빠르게 받아요. 먼저 나부터 추가하고, iPhone에 TestFlight 앱을 설치해서 실제 흐름을 테스트해 보세요.

## 3단계: 외부 테스터

외부 테스터는 이메일 주소나 공개 링크만 있으면 누구든 될 수 있어요. 외부 테스트용 첫 빌드는 Apple의 짧은 베타 심사를 거치고, 이후 빌드는 전체 심사가 필요 없을 수도 있어요. 이메일로 초대하거나, 테스터 수 제한을 둔 공개 링크를 만들 수 있어요.

| 유형 | 대상 | 심사 |
| --- | --- | --- |
| 내부 | App Store Connect 팀원 | 없음 |
| 외부 | 내가 초대한 사람 누구나 | 첫 빌드는 Beta App Review |
| 공개 링크 | 링크를 가진 누구나 (한도까지) | 외부와 동일 |

## 4단계: 테스터에게 확인할 내용 알려 주기

빌드마다 **What to Test** 메모를 써 주세요. 바뀐 점과 확인해 줬으면 하는 흐름을 적으면 돼요. 테스터는 TestFlight 앱에서 피드백과 스크린샷을 보낼 수 있고, 크래시는 App Store Connect에서 확인해요.

## 5단계: 빌드 만료

빌드는 일정 기간이 지나면 만료돼요. 기간은 Apple 문서에 나와 있고 현재는 90일이에요. 활발하게 쓰는 테스터가 있다면 새 빌드를 계속 준비해 두세요.

## TestFlight에서만 앱이 죽는다면

대부분 릴리스 빌드에만 있는 차이 때문이에요. 최적화, 빠진 entitlements, 프로덕션 설정에 맞지 않는 API 키, 디버그 설정에 의존하는 코드 같은 거예요. [TestFlight에서 iOS 앱이 크래시하는 이유](https://www.youtube.com/watch?v=b6fksIMklUk)를 보고, 먼저 실기기에서 Release 빌드를 테스트해 보세요.

## 문제 해결

| 증상 | 예상 원인 | 해결 방법 |
| --- | --- | --- |
| 빌드가 계속 처리 중 | 정상적인 지연이거나 잘못된 바이너리 | 기다린 뒤 Apple에서 온 이메일 확인 |
| 규정 준수 질문이 안 뜸 | 아직 답하지 않음 | 해당 빌드의 수출 규정 준수에 답하기 |
| 테스터가 설치하지 못함 | 초대받지 않았거나 iOS가 너무 낮음 | 초대와 최소 iOS 버전 확인 |
| 빌드가 사라짐 | 만료됨 | 새 빌드 업로드 |

## 보안

널리 공유하는 베타 빌드에는 프로덕션 시크릿을 넣지 마세요. 인앱 결제는 테스트 계정으로 확인하세요.

## AI 에이전트에게 맡긴다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로 다루세요. 빌드 상태를 스크립트로 확인하려면 [App Store Connect API 가이드](/blogs/launch-ios-app-app-store-connect-api-agent)를 보고, Apple 키는 채팅에 붙여 넣지 마세요.

## 자주 묻는 질문

### 테스터는 몇 명까지 둘 수 있나요?
내부와 외부 테스터 한도는 Apple이 정하고 바뀔 수도 있어요. App Store Connect 문서에서 확인하세요.

### 비용이 드나요?
네. TestFlight로 배포하려면 Apple Developer Program에 가입해야 해요.

### TestFlight가 App Review를 대신하나요?
아니요. 테스트용이에요. 프로덕션 릴리스는 여전히 심사를 거쳐야 해요.

## 다음 단계

[실기기에서 실행하기](/blogs/how-to-test-ios-apps-on-real-iphone)로 준비를 마무리하고, [전체 출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)를 따라가 보세요. 테스터에게 설치 방법을 보여 주려면 [Subclip](subclip:inline-testflight-demo)으로 짧은 영상을 만들면 좋아요.
