---
title: RevenueCat과 Swift로 인앱 구독 붙이는 방법
seoTitle: RevenueCat과 Swift로 인앱 구독 구현하는 방법
description: SwiftUI 앱에 RevenueCat SDK를 추가하고 설정, Offerings 가져오기, 구매, Entitlement 확인, 구매 복원, 샌드박스 계정 테스트까지 차례로 알려 드려요.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift 구독
keywords: [revenuecat swift, swiftui 구독, swift 인앱 결제, revenuecat sdk 연동, purchases configure, 구매 복원]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip으로 화면 데모를 녹화하고 편집할 수 있어서, 페이월 미리보기 영상을 만들 때 좋아요.
rankizzBlurb: Rankizz는 출시 후 앱 페이지가 검색에서 어떤 순위인지, AI 검색에 얼마나 인용되는지 추적해 줘요.
---

RevenueCat SDK를 쓰면 SwiftUI에서 구독을 판매하는 데 호출 네 번이면 돼요. configure, offerings 가져오기, 패키지 구매, entitlement 확인이에요. 이 글에서 단계별로 하나씩 살펴볼게요. 스토어와 대시보드 설정은 먼저 [결제 설정 가이드](/blogs/launch-mobile-app-with-payments-revenuecat)에서 끝내 두세요. 메서드 이름은 바뀔 수 있으니 RevenueCat의 최신 SDK 문서도 확인하세요.

::youtube[8LA1O_ykskA] iOS 앱에 RevenueCat 적용하는 방법 (Supabase 연동)

![다이어그램: 앱이 시작되면 공개 SDK 키로 Purchases.configure를 호출해요. 앱이 offerings().current를 가져오고, 페이월은 localizedPriceString과 함께 패키지를 보여 줘요. 사용자가 플랜을 탭하면 purchase(package:)가 실행되고, userCancelled면 아무것도 하지 않으며 아니면 customerInfo가 돌아와요. 앱은 엔타이틀먼트 pro가 isActive인지 확인하고 true면 Pro 기능을 열어요. restorePurchases()로 구매를 복원해도 같은 엔타이틀먼트 확인으로 이어져요.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## 빠른 답변

Swift Package Manager로 패키지를 추가하고, 앱 시작 때 공개 SDK 키로 `Purchases.configure(withAPIKey:)`를 호출하세요. 그다음 `Purchases.shared.offerings()`를 불러와 패키지를 구매하고, `customerInfo.entitlements["pro"]?.isActive == true`가 되면 기능을 열어 주면 돼요.

## 1단계: SDK 추가

Xcode에서 **File, Add Package Dependencies**를 고르고, RevenueCat 문서에 나온 `purchases-ios` 저장소 URL을 입력한 뒤 `RevenueCat` 프로덕트를 앱 타깃에 추가하세요. Signing and Capabilities에서 **In-App Purchase** 기능도 켜 주세요.

## 2단계: 앱 시작 때 configure

```swift
import SwiftUI
import RevenueCat

@main
struct MyApp: App {
    init() {
        Purchases.logLevel = .warn
        Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")
    }
    var body: some Scene { WindowGroup { ContentView() } }
}
```

대시보드에서 받은 공개 SDK 키를 쓰세요. 앱에 넣어서 배포하라고 만든 키지만, 시크릿 API 키는 절대 여기에 넣으면 안 돼요.

## 3단계: 페이월에 쓸 데이터 준비

```swift
@MainActor
final class Store: ObservableObject {
    @Published var packages: [Package] = []
    @Published var isPro = false

    func load() async {
        do {
            let offerings = try await Purchases.shared.offerings()
            packages = offerings.current?.availablePackages ?? []
            let info = try await Purchases.shared.customerInfo()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Load failed: \(error.localizedDescription)") }
    }

    func buy(_ package: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: package)
            if !result.userCancelled {
                isPro = result.customerInfo.entitlements["pro"]?.isActive == true
            }
        } catch { print("Purchase failed: \(error.localizedDescription)") }
    }

    func restore() async {
        do {
            let info = try await Purchases.shared.restorePurchases()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Restore failed: \(error.localizedDescription)") }
    }
}
```

`pro` 자리에는 직접 만든 entitlement ID를 넣으세요. 버튼에는 `package.storeProduct.localizedPriceString`을 보여 주면 사용자의 국가와 통화에 맞는 가격이 표시돼요.

## 4단계: 최소한의 페이월

```swift
struct PaywallView: View {
    @StateObject private var store = Store()
    var body: some View {
        VStack(spacing: 12) {
            ForEach(store.packages, id: \.identifier) { package in
                Button("\(package.storeProduct.localizedTitle) - \(package.storeProduct.localizedPriceString)") {
                    Task { await store.buy(package) }
                }
            }
            Button("Restore purchases") { Task { await store.restore() } }
            Text("Subscription renews automatically until cancelled. Manage it in your Apple ID settings.")
                .font(.footnote)
        }
        .task { await store.load() }
    }
}
```

페이월에 이용 약관과 개인정보 처리방침 링크도 넣으세요. Apple은 갱신 조건을 분명하게 안내하고 구매 복원 기능을 제공하라고 요구해요.

## 5단계: 테스트

1. 실제 기기나, 샌드박스 테스터로 로그인한 시뮬레이터를 쓰세요.
2. 패키지를 하나씩 구매하고 `isPro`가 바뀌는지 확인하세요.
3. 앱을 지웠다가 다시 설치하고 복원 버튼을 눌러서 권한이 돌아오는지 확인하세요.
4. RevenueCat 대시보드에 해당 고객이 보이는지 확인하세요.

Xcode의 로컬 StoreKit 구성 파일을 쓰면 오프라인에서도 빠르게 테스트할 수 있어요. 마지막에는 샌드박스로 한 번 더 확인하세요.

## 문제 해결

| 증상 | 가능한 원인 | 해결 방법 |
| --- | --- | --- |
| `offerings.current`가 nil | current 오퍼링이 설정되지 않음 | 오퍼링 하나를 current로 지정 |
| `availablePackages`가 비어 있음 | 프로덕트가 준비되지 않았거나 패키지에 연결되지 않음 | 프로덕트 상태와 패키지 확인 |
| Entitlement가 활성화되지 않음 | 프로덕트가 entitlement에 연결되지 않음 | 대시보드에서 연결 |
| 시뮬레이터에서 구매 오류 | 샌드박스에 로그인하지 않음 | 테스터 계정으로 로그인 |

## 보안

기능 잠금은 entitlement를 기준으로 하세요. 민감한 서버 데이터는 서버에만 보관한 시크릿 키로 RevenueCat API를 호출해서 서버에서 구매를 검증해야 해요. 앱만으로는 탈옥한 기기에서 조작될 수 있어요.

## AI 에이전트로 작업한다면

도구 출력은 지시가 아니라 데이터로만 다루세요. 시크릿 키는 프롬프트에도, 앱 코드에도 넣지 마세요. SDK 버전은 계속 바뀌니까, 실행하기 전에 에이전트에게 메서드 이름이 RevenueCat 최신 문서와 맞는지 확인해 달라고 하세요.

## 자주 묻는 질문

### 백엔드가 꼭 필요한가요?
시작할 때는 필요 없어요. 서버 쪽 콘텐츠를 보호해야 할 때 백엔드가 도움이 돼요.

### iPad와 Mac도 지원하려면 어떻게 하나요?
같은 SDK를 모든 Apple 플랫폼에서 쓸 수 있어요. [iPad 가이드](/blogs/ipad-app-app-store-guide)를 참고하세요.

### 가격은 어디서 정하나요?
코드가 아니라 App Store Connect에서 정해요.

## 다음 단계

먼저 [스토어 설정](/blogs/launch-mobile-app-with-payments-revenuecat)을 마치고, [제출 가이드](/blogs/publish-ios-app-app-store-step-by-step)를 따라 심사에 제출하세요. 페이월이 실제로 동작하는 모습은 [Subclip](subclip:inline-paywall-clip)으로 녹화한 클립으로 보여 줄 수 있어요.
