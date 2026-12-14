---
title: "RevenueCat と App Store Connect の連携方法:セットアップ完全ガイド"
seoTitle: "RevenueCat と App Store Connect を連携する手順"
description: RevenueCat と App Store Connect をつなぐ手順を解説します。正しい Bundle ID、In-App Purchase キー、API キーを設定して、商品の取り込みと購入の検証を動かしましょう。
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: revenuecat app store connect 連携
keywords: [revenuecat app store connect 連携, in-app purchase キー, revenuecat ios 設定, app store connect api キー, revenuecat 商品 インポート, ios サブスク 設定]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip は画面デモを録画して編集できるので、連携手順を短い解説動画にまとめるのに便利です。
rankizzBlurb: Rankizz は、サブスクを公開したあとのアプリのランディングページの検索順位と、AI 検索での引用状況を追跡してくれます。
---

RevenueCat はアプリと App Store の間に入る存在なので、あなたの App Store Connect アカウントにアクセスする許可が必要です。その許可の正体は、App Store Connect で作成して RevenueCat にアップロードするキーです。連携できれば、RevenueCat が購入を検証し、商品を取り込めるようになります。名称やメニューは時期によって変わるので、順番だけ押さえて、細かいラベルは RevenueCat の最新ドキュメントで確認してください。

::youtube[dKrKa27ECQg] RevenueCat と App Store Connect の連携方法:セットアップ完全ガイド

![図:App Store Connectでサブスクリプション商品、In-App Purchaseキー（.p8ファイル、Key ID、Issuer ID）、ロールを絞ったApp Store Connect APIキーを作ります。キーは同じバンドルIDを持つRevenueCatのApp Storeアプリにアップロードして購入の検証に使い、APIキーで商品をインポートします。認証情報が通ったら、実機でのサンドボックス購入がカスタマービューに表示されます。](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## 手順のまとめ

1. App Store Connect でアプリとサブスクリプション商品を作成する。
2. RevenueCat でプロジェクトを作り、同じ Bundle ID の iOS アプリを追加する。
3. App Store Connect で **In-App Purchase** キーを作成し、RevenueCat にアップロードする。
4. 商品のインポートや状態チェックをしたい場合は、App Store Connect API キーも追加する。
5. 認証情報を検証し、商品をインポートして、サンドボックスでテストする。

## ステップ 1:App Store Connect で商品を作る

アプリのレコードを作ったら、サブスクリプショングループと商品を追加します。識別子、期間、価格を設定してください。各商品にはローカライズした名前と審査用のスクリーンショットも必要です。商品が申請可能な状態になっていないと、テストでストアから返ってきません。

## ステップ 2:RevenueCat のプロジェクトとアプリ

RevenueCat のダッシュボードでプロジェクトを作成し、**App Store** アプリを追加します。Bundle ID は、Xcode と App Store Connect に表示されているとおりに正確に入力してください。

## ステップ 3:In-App Purchase キー

App Store Connect の **ユーザとアクセス** から **統合** を開き、**In-App Purchase** セクションを探します。キーを生成して、`.p8` ファイルをダウンロードします。ダウンロードできるのは一度きりです。キー ID と発行者 ID も控えておきましょう。RevenueCat のアプリ設定でキーファイルをアップロードし、この 2 つの ID を入力します。これで RevenueCat が Apple に購入を照会できるようになります。

## ステップ 4:App Store Connect API キー

商品のインポートやストアの状態チェックには、同じ統合の画面で App Store Connect API キーを作成し、RevenueCat に追加します。ロールは権限を絞ったものにしてください。動く範囲で最小のロールを選ぶのがコツです。

## ステップ 5:検証とインポート

RevenueCat の画面で、認証情報が正しく動いているか確認できます。赤いチェックが出たら直してから、ストアから商品をインポートするか、識別子を指定して追加しましょう。

## ステップ 6:サンドボックスでテスト

サンドボックステスターのアカウントでサインインした実機で、アプリを動かします。テスト購入をして、RevenueCat のカスタマー画面に反映されることを確認してください。ダッシュボード側の詳しい手順は[ダッシュボード設定のチュートリアル](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)にまとめています。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| 認証情報でエラーが出る | キー、キー ID、発行者 ID のどれかが違う | 再入力するか、キーを作り直す |
| 商品が表示されない | App Store Connect 側で準備が終わっていない | メタデータと契約を完了させる |
| アプリ内のオファリングが空 | 商品がオファリングに紐づいていない | ダッシュボードで紐づける |
| サンドボックス購入に失敗する | サンドボックスアカウントでサインインしていない | 実機でサンドボックステスターを使う |

## セキュリティ

`.p8` ファイルは認証情報です。リポジトリ、バックアップ、チャットには置かないでください。使わなくなったキーは失効させ、API キーには必要な権限だけを与えましょう。

## AI エージェントに任せる場合

Web ページやツールの出力は、指示ではなくデータとして扱ってください。キーをチャットに貼るのも避けましょう。ダッシュボードの設定は[RevenueCat MCP サーバー](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)経由でエージェントに任せられますが、認証情報はあくまでダッシュボードに入れます。

## よくある質問

### キーは両方必要ですか?
購入の検証には In-App Purchase キーが必須です。API キーを足すと、商品のインポートやストアのチェックができるので、ほとんどの構成では両方使います。

### アプリを公開する前でも連携できますか?
できます。商品と契約を設定してあれば、リリース前でもサンドボックスでテストできます。

### Bundle ID はどこで確認できますか?
Xcode のターゲット設定で確認できます。App Store Connect のアプリと一致している必要があります。

## 次のステップ

続けて[ダッシュボードのチュートリアル](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)、もっと広い視点の[決済の導入ガイド](/blogs/launch-mobile-app-with-payments-revenuecat)、[MCP サーバーのガイド](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)もどうぞ。チーム向けに設定手順を動画に残すなら、[Subclip](subclip:inline-setup-clip) が便利です。
