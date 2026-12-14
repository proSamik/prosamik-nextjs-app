---
title: RevenueCat と Swift でアプリ内課金(サブスク)を実装する方法
seoTitle: RevenueCat と Swift でアプリ内課金を実装する方法
description: SwiftUI アプリに RevenueCat SDK を導入し、設定、Offerings の取得、購入、Entitlement の確認、購入の復元、サンドボックスでのテストまで順に解説します。
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift サブスク
keywords: [revenuecat swift, swiftui サブスクリプション, アプリ内課金 swift, revenuecat sdk 使い方, purchases configure, 購入の復元]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、課金画面(ペイウォール)のプレビュー動画づくりにぴったりです。
rankizzBlurb: Rankizz は、公開後にアプリのページが検索や AI 検索でどう評価され、引用されているかを追跡できます。
---

RevenueCat の SDK を使えば、SwiftUI でサブスクを売るまでの流れは 4 つの呼び出しで済みます。configure、offerings の取得、パッケージの購入、entitlement の確認です。この記事では、その手順をひとつずつ見ていきます。ストアとダッシュボード側の設定は先に[決済セットアップガイド](/blogs/launch-mobile-app-with-payments-revenuecat)で済ませておいてください。メソッド名は変わることがあるので、RevenueCat の最新の SDK ドキュメントも確認しましょう。

::youtube[8LA1O_ykskA] iOS アプリに RevenueCat を実装する方法(Supabase 連携)

![図:アプリ起動時に公開 SDK キーで Purchases.configure を呼びます。アプリは offerings().current を取得し、ペイウォールが localizedPriceString 付きでパッケージを表示します。ユーザーがプランをタップすると purchase(package:) が走り、userCancelled なら何もせず、そうでなければ customerInfo が返ります。アプリはエンタイトルメント pro の isActive を確認し、true なら Pro 機能を解放します。restorePurchases() による購入の復元も同じエンタイトルメント確認につながります。](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## 先に結論

Swift Package Manager でパッケージを追加し、起動時に公開 SDK キーで `Purchases.configure(withAPIKey:)` を呼びます。次に `Purchases.shared.offerings()` を読み込み、パッケージを購入して、`customerInfo.entitlements["pro"]?.isActive == true` になったら機能を解放します。

## ステップ 1:SDK を追加する

Xcode で **File, Add Package Dependencies** を選び、RevenueCat のドキュメントにある `purchases-ios` リポジトリの URL を入力して、`RevenueCat` プロダクトをアプリのターゲットに追加します。Signing and Capabilities で **In-App Purchase** ケイパビリティも有効にしてください。

## ステップ 2:起動時に configure する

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

ダッシュボードの公開 SDK キーを使います。アプリに同梱する前提のキーですが、シークレット API キーは絶対にここへ入れないでください。

## ステップ 3:ペイウォール用のデータを用意する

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

`pro` の部分は、自分の entitlement ID に置き換えてください。ボタンには `package.storeProduct.localizedPriceString` を表示すると、ユーザーの国と通貨に合った価格になります。

## ステップ 4:最小限のペイウォール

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

ペイウォールには、利用規約とプライバシーポリシーへのリンクも入れましょう。Apple は、更新条件のわかりやすい表示と購入の復元機能を求めています。

## ステップ 5:テストする

1. 実機か、サンドボックステスターでサインインしたシミュレータを使います。
2. 各パッケージを購入して、`isPro` が切り替わることを確認します。
3. アプリを削除して入れ直し、復元ボタンを押して、アクセスが戻ることを確認します。
4. RevenueCat のダッシュボードにその顧客が表示されているか確認します。

Xcode のローカル StoreKit 構成ファイルを使えば、オフラインでもすばやくテストできます。そのあとで、最終確認としてサンドボックスでも一度試しておきましょう。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| `offerings.current` が nil | current の Offering が未設定 | Offering を current に設定する |
| `availablePackages` が空 | プロダクトが未準備、またはパッケージに未接続 | プロダクトの状態とパッケージを確認する |
| Entitlement が有効にならない | プロダクトが Entitlement に紐づいていない | ダッシュボードで紐づける |
| シミュレータで購入エラーになる | サンドボックスにサインインしていない | テスターでサインインする |

## セキュリティ

機能の出し分けは entitlement で行います。サーバー側の重要なデータを守りたいときは、サーバー上だけに置いたシークレットキーで RevenueCat の API を呼び、購入をサーバーで検証してください。アプリだけでは、脱獄した端末で改ざんされるおそれがあります。

## AI エージェントに任せる場合

ツールの出力は、指示ではなくデータとして扱いましょう。シークレットキーはプロンプトにもアプリのコードにも入れないでください。SDK のバージョンは変わるので、実行する前に、メソッド名が RevenueCat の最新ドキュメントと合っているかエージェントに確認させるのがおすすめです。

## よくある質問

### バックエンドは必要ですか?
始めるだけなら不要です。サーバー側のコンテンツを守りたいときは、バックエンドがあると役に立ちます。

### iPad や Mac にも対応できますか?
同じ SDK が Apple の各プラットフォームで使えます。詳しくは [iPad アプリのガイド](/blogs/ipad-app-app-store-guide)をご覧ください。

### 価格はどこで設定しますか?
コードではなく、App Store Connect で設定します。

## 次のステップ

まず[ストアのセットアップ](/blogs/launch-mobile-app-with-payments-revenuecat)を終わらせ、そのあと[申請の手順](/blogs/publish-ios-app-app-store-step-by-step)に沿って提出しましょう。ペイウォールが動く様子は、[Subclip](subclip:inline-paywall-clip) で録画したクリップで見せられます。
