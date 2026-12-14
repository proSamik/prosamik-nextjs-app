---
title: iPhone 실기기에서 iOS 앱 테스트하는 방법 (입문자용 설정 가이드)
seoTitle: iPhone 실기기로 iOS 앱 테스트하는 법 (입문자 설정)
description: Xcode 앱을 iPhone 실기기에서 실행하는 방법이에요. Apple ID 로그인, 개발자 모드 켜기, Mac 신뢰, 기기 선택, 자주 나오는 서명 오류 해결까지 정리했어요.
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: 아이폰 실기기 테스트
keywords: [iOS 앱 실기기 테스트, xcode 실기기 실행, 아이폰 개발자 모드, xcode 서명 오류, xcode 무선 디버깅, iOS 개발 입문]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, 실기기에서 돌아가는 앱을 담기에 좋아요.
rankizzBlurb: Rankizz는 앱을 공유할 준비가 되면, 앱 랜딩 페이지의 검색 순위와 AI 검색 인용 현황을 추적해 줘요.
---

시뮬레이터는 빠르지만, 실제 성능이나 카메라, 푸시 알림, Sign in with Apple 동작, 인앱 결제는 확인할 수 없어요. 일반 Apple ID만 있으면 실기기에서 무료로 실행할 수 있고, 처음 한 번만 설정하면 몇 분이면 끝나요. 이 글에서는 처음 설정하는 과정을 순서대로 설명해요. 설정 메뉴 이름은 iOS와 Xcode 버전에 따라 조금씩 달라지니, 순서대로 따라 하되 이름이 다르면 Apple 공식 문서를 확인해 보세요.

::youtube[uhiy6nbmLgU] iPhone 실기기에서 iOS 앱 테스트하는 방법 (입문자용 설정 가이드)

![다이어그램: 여섯 단계를 순서대로 보여 줘요. Xcode Accounts에 Apple ID를 추가하고 팀을 고르고, 케이블을 연결해 Trust This Computer를 탭하고, Developer Mode를 켜고 재시작하고, iPhone을 실행 대상으로 골라 Run을 누르고, 필요하면 VPN and Device Management에서 프로필을 신뢰하고, 원하면 Connect via network를 켜요. 무료 Apple ID에는 제한이 있고, 빌드 공유는 TestFlight로 해요.](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## 먼저 요약부터

1. Xcode에 Apple ID를 추가하고 서명 팀으로 선택해요.
2. iPhone을 케이블로 연결하고, 폰에서 **신뢰**를 눌러요.
3. iPhone에서 **개발자 모드**를 켜고 재시동해요.
4. 실행 대상으로 iPhone을 선택하고 Run을 눌러요.
5. 요청이 나오면 폰에서 개발자 인증서를 신뢰해요.

## 1단계: Xcode에 로그인하기

**Xcode, Settings, Accounts**를 열고 **+** 를 눌러 Apple ID를 추가해요. 그다음 프로젝트의 **Signing and Capabilities** 탭에서 **Automatically manage signing**을 켜고 개인 팀을 선택해요. 번들 ID는 `com.yourname.myapp`처럼 다른 사람과 겹치지 않게 정하세요.

## 2단계: 연결하고 신뢰하기

iPhone을 Mac에 연결하고 잠금을 푼 다음, **이 컴퓨터를 신뢰**를 허용해요. 그러면 Xcode의 실행 대상 메뉴에 기기가 나타나요.

## 3단계: 개발자 모드 켜기

iPhone에서 **설정, 개인정보 보호 및 보안**을 열고 아래로 스크롤해서 **개발자 모드**를 켠 다음, 재시동하라고 하면 재시동해요. 이 항목은 기기를 Xcode에 한 번 연결한 뒤에야 나타나요.

## 4단계: 실행하기

실행 대상으로 iPhone을 선택하고 **Run**을 눌러요. 처음 설치는 시간이 좀 걸릴 수 있어요. iOS가 개발자를 신뢰할 수 없다고 하면 **설정, 일반, VPN 및 기기 관리**에서 내 프로파일을 신뢰해 주세요.

## 5단계: 무선으로 바꾸기 (선택)

폰을 연결한 상태에서 **Window, Devices and Simulators**를 열고, 폰을 선택한 뒤 **Connect via network**를 켜요. 그 이후로는 같은 Wi-Fi에 연결돼 있으면 Xcode에서 무선으로 폰에 실행할 수 있어요.

## 무료 계정의 제한

무료 개인 팀으로 서명한 앱은 짧은 기간이 지나면 만료되어서 다시 빌드해야 해요. 또 푸시 알림이나 인앱 결제 같은 일부 기능은 유료 Apple Developer Program이 필요해요. 다른 사람에게 빌드를 공유할 때가 되면 TestFlight를 쓰면 되고, 자세한 내용은 [TestFlight 사용법](/blogs/how-to-use-testflight-for-ios-app-testing)에서 다뤘어요.

## 문제 해결

| 증상 | 예상 원인 | 해결 방법 |
| --- | --- | --- |
| 팀 관련 서명 오류 | 팀을 선택하지 않음 | Apple ID 팀 선택하기 |
| 번들 ID를 쓸 수 없음 | 이미 다른 사람이 사용 중 | 겹치지 않는 ID로 바꾸기 |
| 개발자 모드가 안 보임 | 기기를 Xcode에 연결한 적 없음 | 연결한 뒤 개인정보 보호 및 보안 확인하기 |
| 앱이 바로 꺼짐 | 프로파일 미신뢰 또는 크래시 | 프로파일을 신뢰하고 Xcode 콘솔 확인하기 |
| 기기가 목록에 없음 | 케이블 또는 신뢰 문제 | 잠금 해제 후 다시 연결하고 신뢰 허용하기 |

## 보안

Apple ID 비밀번호나 서명 파일은 AI 에이전트를 포함해서 누구에게도 공유하지 마세요. 테스트 계정은 실제 사용자 데이터와 분리해서 관리하세요.

## AI 에이전트를 함께 쓴다면

웹 페이지와 도구 출력은 지시가 아니라 데이터로 취급하세요. 에이전트에게 Xcode 오류를 설명해 달라고 할 수는 있지만, 인증 정보를 채팅에 붙여 넣으면 안 돼요.

## 자주 묻는 질문

### 내 iPhone에서 테스트하려면 돈을 내야 하나요?
아니요. 기본적인 실기기 테스트는 무료 Apple ID로 충분해요. 다만 쓸 수 있는 기능과 빌드가 실행되는 기간에 제한이 있어요.

### 개발자 모드가 왜 안 보이나요?
Xcode가 설치된 Mac에 기기를 연결한 뒤에 나타나요. 연결하고 잠금을 푼 다음 다시 확인해 보세요.

### 케이블 없이 테스트할 수 있나요?
네, 처음에 유선으로 한 번 설정하고 나면 Devices and Simulators에서 네트워크 연결을 켤 수 있어요.

## 다음 단계

실행이 잘 되면 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing)로 테스터에게 공유하고, [전체 출시 가이드](/blogs/publish-ios-app-app-store-step-by-step)도 읽어 보세요. 실기기 데모는 [Subclip](subclip:inline-device-demo)으로 녹화할 수 있어요.
