---
title: iPad アプリの公開方法:ユニバーサルアプリ、スクリーンショット、App Store の設定
seoTitle: iPad アプリを App Store で公開する方法
description: iPhone アプリを iPad に対応させる手順をまとめました。ユニバーサルターゲット、レイアウトの調整、マルチタスク対応、iPad 用スクリーンショットの準備、App Store Connect での申請までを解説します。
category: Apple App Store
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: iPad アプリ 公開
keywords: [iPad アプリ, ユニバーサルアプリ, iPad スクリーンショット, SwiftUI iPad レイアウト, App Store iPad, Split View]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、App Store の掲載に使える iPad 向けアプリプレビュー動画づくりに役立ちます。
rankizzBlurb: Rankizz は、アプリのランディングページの検索順位と、AI 検索での引用状況をトラッキングしてくれます。
---

iPad アプリは、たいてい iPhone アプリと同じプロジェクトで、大きな画面に合わせたレイアウトにしたものです。多くの開発者は、両方で動く 1 つのユニバーサルアプリを出しています。この記事では、iPad 対応の有効化、レイアウトの調整、スクリーンショットの準備、そして App Store で変わる設定をまとめます。

::youtube[Cfjh_jeP_zQ] Mac Catalyst と Designed for iPad の違い

![図:iPhone アプリを 1 つのユニバーサルアプリとして iPad に出す 5 つのステップです。1. General の Supported Destinations で iPad を追加。2. NavigationSplitView、horizontalSizeClass、柔軟なグリッドでレイアウトを調整。3. 縦向き、横向き、Split View、Slide Over、小さい iPad と大きい iPad のすべてでテスト。4. 実際の画面で撮った必要な iPad スクリーンショットをアップロード。5. 同じアプリレコードで提出し、iPad での価格、アプリ内課金、ペイウォールを確認。App Review は iPad でもテストするので、そこでのクラッシュはリリース全体を止めることがあります。](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## 先に結論

ターゲットの Supported Destinations に iPad を追加し、SwiftUI の適応型レイアウト(`NavigationSplitView`、サイズクラス、フレキシブルなグリッド)を使います。iPad シミュレータで縦向き、横向き、Split View を確認し、App Store Connect に iPad のスクリーンショットをアップロードして、あとはいつもどおり申請します。

## ステップ 1:iPad を有効にする

Xcode でターゲットを選び、**General** を開いて、**Supported Destinations** に **iPad** を追加します。iPad シミュレータでビルドして実行しましょう。iPhone 専用で作ったアプリだと、最初はレイアウトが間延びして見えるはずです。

## ステップ 2:レイアウトを調整する

- 固定幅をやめて、フレキシブルなスタックやグリッドに置き換えます。
- サイドバーと詳細画面の構成には `NavigationSplitView` を使います。
- `horizontalSizeClass` を読んで、コンパクトとレギュラーのレイアウトを切り替えます。
- テキストの行が長くなりすぎないよう、コンテンツの最大幅を決めておきます。
- ポインタ、キーボードショートカット、ドラッグ&ドロップは、合う場面で対応します。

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

## ステップ 3:すべてのモードで確認する

| モード | 確認すること |
| --- | --- |
| 縦向きと横向き | 回転してもレイアウトが崩れない |
| Split View と Slide Over | 狭いウィンドウでも動く |
| Stage Manager のようなリサイズ | コンテンツがなめらかに再配置される |
| 大きい iPad と小さい iPad | 見切れや極端に小さい要素がない |

アプリが iPad に対応していると、Apple の審査チームは iPad でもテストします。iPad だけで起きるクラッシュが、リリース全体の足を引っ張ることもあります。

## ステップ 4:スクリーンショット

App Store Connect で、対応デバイスに必要な iPad サイズのスクリーンショットを追加します。iPhone の画像を引き伸ばしたものではなく、実際の画面を使いましょう。プレビュー動画を用意する場合は、デバイスの種類に合った解像度で録画します。

## ステップ 5:申請する

アプリのレコードはそのままで申請します。**App Information** で、価格、アプリ内課金、提供地域が iPad もカバーしているか、ペイウォールのレイアウトが大きな画面でも問題ないかを確認してください。サブスクリプションは一度設定すれば全デバイスに適用されます。詳しくは [決済ガイド](/blogs/launch-mobile-app-with-payments-revenuecat) を参照してください。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| iPad のレイアウトでリジェクトされた | UI が間延びしている、または崩れている | 適応型レイアウトを追加する |
| スクリーンショット不足のエラー | iPad のサイズが未提供 | 必要な iPad 用のセットをアップロードする |
| iPad だけでクラッシュする | アンカーのないポップオーバー、またはサイズの思い込み | ソースビューを指定してテストする |

## AI エージェントを使う場合

ツールの出力は指示ではなくデータとして扱ってください。レイアウトのリファクタリングはエージェントに任せてもかまいませんが、すべてのサイズクラスはシミュレータで自分で確認し、署名キーはプロンプトに含めないようにしましょう。

## よくある質問

### iPad 用に別のアプリを作る必要はありますか?
いいえ、ユニバーサルアプリなら 1 つで両方をカバーできます。

### iPhone 専用のアプリにできますか?
できます。Destinations から iPad を外してください。ただし、iPad ユーザーは互換モードでアプリを使うことがあります。

### iPad 対応は手間をかける価値がありますか?
仕事効率化やクリエイティブ系のアプリでは効果が出やすいです。まずは自分のユーザー層を確認しましょう。

## 次のステップ

[申請の手順](/blogs/publish-ios-app-app-store-step-by-step) を進めて、[サブスクリプション](/blogs/revenuecat-swift-in-app-subscriptions) も追加しましょう。iPad のデモ動画は [Subclip](subclip:inline-ipad-demo) で録画できます。
