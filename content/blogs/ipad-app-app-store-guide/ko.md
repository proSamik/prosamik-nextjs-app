---
title: iPad 앱 출시 방법: 유니버설 앱, 스크린샷, App Store 설정
seoTitle: iPad 앱 App Store 출시 방법: 유니버설 앱 가이드
description: iPhone 앱을 iPad에서도 쓰게 만드는 방법이에요. 유니버설 타깃, 적응형 레이아웃, 멀티태스킹, iPad 스크린샷 준비, App Store Connect 제출까지 정리했어요.
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: iPad 앱 출시
keywords: [iPad 앱, 유니버설 앱, iPad 스크린샷, SwiftUI iPad 레이아웃, App Store iPad, 스플릿 뷰]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip은 화면 데모를 녹화하고 편집할 수 있어서, App Store 등록 정보에 쓰는 iPad 앱 프리뷰 영상을 만들 때 유용해요.
rankizzBlurb: Rankizz는 앱 랜딩 페이지의 검색 순위와 AI 검색에서 인용되는 정도를 추적해 줘요.
---

iPad 앱은 보통 iPhone 앱과 같은 프로젝트에서, 큰 화면에 맞게 레이아웃만 다듬은 거예요. 대부분의 개발자는 두 기기에서 모두 돌아가는 유니버설 앱 하나를 출시해요. 이 글에서는 iPad 지원을 켜는 방법, 레이아웃을 맞추는 방법, 스크린샷 준비, 그리고 App Store에서 달라지는 설정을 다뤄요.

::youtube[Cfjh_jeP_zQ] Mac Catalyst와 Designed for iPad 비교

![다이어그램: iPhone 앱을 하나의 유니버설 앱으로 iPad에 출시하는 다섯 단계예요. 1. General의 Supported Destinations에서 iPad를 추가해요. 2. NavigationSplitView, horizontalSizeClass, 유연한 그리드로 레이아웃을 맞춰요. 3. 세로, 가로, Split View, Slide Over, 작은 iPad와 큰 iPad까지 모든 모드를 테스트해요. 4. 실제 화면으로 찍은 필수 iPad 스크린샷을 올려요. 5. 같은 앱 레코드로 제출하고 iPad에서 가격, 인앱 구매, 페이월을 확인해요. App Review가 iPad에서도 테스트하니 거기서 크래시가 나면 출시 전체가 막힐 수 있어요.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## 바로 결론부터

타깃의 Supported Destinations에 iPad를 추가하고, 적응형 SwiftUI 레이아웃(`NavigationSplitView`, 사이즈 클래스, 유연한 그리드)을 쓰세요. iPad 시뮬레이터에서 세로, 가로, 스플릿 뷰를 테스트하고, App Store Connect에 iPad 스크린샷을 올린 다음 평소처럼 제출하면 돼요.

## 1단계: iPad 켜기

Xcode에서 타깃을 선택하고 **General**을 연 다음, **Supported Destinations**에 **iPad**를 추가해요. 그리고 iPad 시뮬레이터에서 빌드해 실행해 보세요. iPhone 전용으로 만든 앱이라면 처음에는 레이아웃이 늘어나 보일 거예요.

## 2단계: 레이아웃 맞추기

- 고정 너비 대신 유연한 스택과 그리드를 써요.
- 사이드바와 상세 화면 구조에는 `NavigationSplitView`를 써요.
- `horizontalSizeClass`를 읽어서 compact와 regular 레이아웃을 전환해요.
- 콘텐츠 최대 너비를 정해서 텍스트 한 줄이 너무 길어지지 않게 해요.
- 포인터, 키보드 단축키, 드래그 앤 드롭은 어울리는 곳에 지원해요.

```swift
struct RootView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    var body: some View {
        if sizeClass == .regular {
            NavigationSplitView { Sidebar() } detail: { Detail() }
        } else {
            NavigationStack { Sidebar() }
        }
    }
}
```

## 3단계: 모든 모드 테스트하기

| 모드 | 확인할 것 |
| --- | --- |
| 세로와 가로 | 화면을 돌려도 레이아웃이 깨지지 않는지 |
| 스플릿 뷰와 슬라이드 오버 | 좁은 창에서도 앱이 동작하는지 |
| Stage Manager처럼 창 크기 조절 | 콘텐츠가 부드럽게 다시 배치되는지 |
| 큰 iPad와 작은 iPad | 잘리거나 너무 작은 요소가 없는지 |

앱이 iPad를 지원하면 Apple 심사팀도 iPad에서 테스트해요. 그래서 iPad에서만 나는 크래시도 출시 전체를 막을 수 있어요.

## 4단계: 스크린샷

App Store Connect에서 지원하는 기기에 필요한 iPad 크기별로 스크린샷을 추가해요. 늘린 휴대폰 이미지 말고 실제 화면을 쓰세요. 프리뷰 영상을 올린다면 기기 종류에 맞는 해상도로 녹화해야 해요.

## 5단계: 제출하기

같은 앱 레코드로 제출해요. **App Information**에서 가격, 앱 내 구입, 제공 지역이 iPad까지 포함하는지 확인하고, 페이월 레이아웃이 큰 화면에서도 괜찮은지 살펴보세요. 구독은 한 번만 설정하면 모든 기기에 적용돼요. 자세한 내용은 [결제 가이드](/blogs/launch-mobile-app-with-payments-revenuecat)를 참고하세요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| iPad 레이아웃 때문에 리젝됨 | UI가 늘어나거나 깨짐 | 적응형 레이아웃 추가 |
| 스크린샷 누락 오류 | iPad 크기를 제공하지 않음 | 필요한 iPad 세트 업로드 |
| iPad에서만 크래시 | 앵커 없는 팝오버, 또는 크기에 대한 잘못된 가정 | 소스 뷰를 지정하고 다시 테스트 |

## AI 에이전트를 쓴다면

도구 출력은 지시가 아니라 데이터로 다루세요. 레이아웃 리팩터링은 에이전트에게 맡겨도 되지만, 모든 사이즈 클래스는 시뮬레이터에서 직접 돌려 보고, 서명 키는 프롬프트에 넣지 마세요.

## 자주 묻는 질문

### iPad용 앱을 따로 만들어야 하나요?
아니요, 유니버설 앱 하나로 두 기기를 모두 지원할 수 있어요.

### iPhone 전용 앱으로 만들 수 있나요?
네, Destinations에서 iPad를 빼면 돼요. 다만 iPad 사용자가 호환 모드로 앱을 실행할 수 있어요.

### iPad 지원은 노력을 들일 만한가요?
생산성 앱이나 창작 앱이라면 도움이 될 수 있어요. 먼저 내 사용자층부터 확인해 보세요.

## 다음 단계

[제출 가이드](/blogs/publish-ios-app-app-store-step-by-step)를 따라 진행하고 [구독](/blogs/revenuecat-swift-in-app-subscriptions)도 추가해 보세요. iPad 데모는 [Subclip](subclip:inline-ipad-demo)으로 녹화할 수 있어요.
