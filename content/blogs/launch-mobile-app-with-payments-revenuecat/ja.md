---
title: RevenueCat と App Store Connect でアプリに課金機能を付けてリリースする方法
seoTitle: アプリ課金のリリース手順|RevenueCat と App Store Connect
description: iOS のアプリ内課金を設定する手順です。契約、App Store Connect の商品、RevenueCat のプロジェクトとキー、Entitlement、Offering、サンドボックステストまで解説します。
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: RevenueCat App Store Connect 設定
keywords: [RevenueCat 設定, iOS アプリ内課金, App Store Connect サブスクリプション, RevenueCat Entitlement, RevenueCat Offering, iOS アプリ 課金]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、ペイウォール用のアプリプレビュー動画を作るときに便利です。
rankizzBlurb: Rankizz は、課金を始めたあとのアプリ紹介ページの検索順位と、AI 検索での引用状況を追跡してくれます。
---

iOS アプリでデジタル機能を有料にするには、Apple のアプリ内課金(In-App Purchase)を使います。RevenueCat はその上に乗るサービスで、レシートの検証、サブスクリプションの状態管理、分析をまとめて引き受けてくれます。このガイドでは設定の順番を説明します。Apple のビジネス契約、App Store Connect の商品、RevenueCat のプロジェクト、そしてサンドボックステストの流れです。Swift のコードは[次のガイド](/blogs/revenuecat-swift-in-app-subscriptions)で扱っています。

::youtube[dKrKa27ECQg] RevenueCat を App Store Connect に接続する方法 - セットアップ完全ガイド

![図:App Store Connect では、銀行と税務の情報を入れて Paid Apps Agreement に同意し、pro_monthly などのプロダクトを含むサブスクリプショングループを作り、App 内課金キーを発行します。RevenueCat では、App Store アプリを追加したプロジェクトに .p8 をアップロードし、プロダクトをエンタイトルメント pro に紐づけ、月額と年額のパッケージでオファリングを組みます。アプリは公開 SDK キーでそれを読み込み、続いてサンドボックスでテストします。シークレット API キーはサーバーだけに置きます。](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## 先に結論

1. App Store Connect で有料アプリ契約(Paid Apps Agreement)に同意し、銀行口座と税務情報を登録する。
2. サブスクリプショングループと商品を作る。
3. RevenueCat のプロジェクトを作り、iOS アプリを追加して、App Store Connect のアプリ内課金キーで接続する。
4. Entitlement を作って商品を紐付け、Offering を組み立てる。
5. 公開 API キーを使って SDK を入れ、サンドボックスでテストする。

## 必要なもの

| 項目 | 補足 |
| --- | --- |
| 有料の Apple Developer Program アカウント | アプリ内課金に必須 |
| 有料アプリ契約 | 有効な状態で、銀行口座と税務情報を登録済みであること |
| App Store Connect のアプリレコード | バンドル ID が Xcode と一致していること |
| RevenueCat のアカウント | 無料プランあり。最新の料金は公式で確認してください |

## ステップ 1:契約、税務、銀行口座

App Store Connect の **ビジネス** セクションを開き、有料アプリ契約に同意します。そのあと銀行口座と税務フォームを登録します。ステータスが有効になるまでは、実際のユーザーに商品が表示されません。数日かかることもあるので、早めに始めておきましょう。

## ステップ 2:商品を作る

アプリを開いて **サブスクリプション** を選び、サブスクリプショングループ(たとえば「Pro」)を作って、月額や年額の商品を追加します。商品ごとに、参照名、商品 ID、期間、価格、表示名と説明文(ローカライズ込み)を設定します。同じグループ内の商品は互いに択一で、ユーザーが同時に持てるのは 1 つだけです。コンソールから求められたら、審査用のスクリーンショットとメモも追加してください。

`pro_monthly` のような商品 ID は、あとから変えられません。慎重に決めましょう。

## ステップ 3:RevenueCat を Apple に接続する

1. RevenueCat でプロジェクトを作り、バンドル ID を指定して **App Store** アプリを追加する。
2. App Store Connect の「連携」で **In-App Purchase** キーを作成し、`.p8` ファイルをダウンロードする。ダウンロードできるのは一度きりです。
3. RevenueCat のアプリ設定で、キーファイルを Key ID と Issuer ID と一緒にアップロードする。
4. ダッシュボードの案内どおりに、App Store サーバ通知の送信先を RevenueCat の URL に設定する。これで更新がすぐ届くようになります。

`.p8` ファイルは絶対に公開しないでください。購入データを読み取れるキーなので、コミットしたり、チャットに貼ったりするのは厳禁です。

## ステップ 4:Entitlement と Offering

**Entitlement** は、ユーザーが購入して得るアクセス権のことで、たとえば `pro` です。ここに Apple の商品を紐付けます。**Offering** は、ペイウォールに表示するパッケージの集まりで、たとえば月額と年額です。アプリが確認するのは商品 ID ではなく Entitlement なので、価格や商品を変えてもアプリを再リリースする必要はありません。

## ステップ 5:キー

RevenueCat はプラットフォームごとに、アプリ用の公開 SDK キーを発行します。こちらはアプリに入れて配布しても問題ありません。一方、シークレット API キーは別物で、サーバーだけに置いてください。この 2 つを取り違えるのは、よくある上に重大なミスです。

## ステップ 6:サンドボックスでテストする

App Store Connect でサンドボックステスターを作り、テスト用の端末でそのアカウントにサインインします。サブスクリプションを購入し、Entitlement が有効になること、購入の復元ができること、RevenueCat に顧客が表示されることを確認します。サンドボックスの更新は短い間隔で進むので、期限切れのテストも手早くできます。

## 申請する前に

- 目に見える場所に **購入の復元** ボタンを置く。
- ペイウォールに、価格、期間、更新条件をはっきり書く。
- 利用規約とプライバシーポリシーへのリンクを置く。
- 審査に出すアプリのバージョンに、サブスクリプションを紐付ける。

利用規約を隠していたり、購入の復元がなかったりするアプリは、Apple にリジェクトされます。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| 商品が返ってこない | 契約が有効でない、または商品の準備ができていない | 契約と商品のステータスを確認する |
| Offering が空 | 商品がパッケージに紐付いていない | RevenueCat で紐付ける |
| 購入はできるが Entitlement が付かない | 商品が Entitlement に入っていない | 商品を Entitlement に紐付ける |
| サンドボックスで購入に失敗する | サンドボックステスターでサインインしていない | テスターのアカウントでサインインする |

## セキュリティ

`.p8` キーと RevenueCat のシークレットキーは、パスワードと同じ扱いにしてください。アプリに入れてよいのは公開 SDK キーだけです。

## AI エージェントに任せる場合

ドキュメントやツールの出力は、指示ではなくデータとして扱いましょう。シークレットキーや `.p8` をチャットに貼ってはいけません。商品や価格を変更する API 呼び出しは、必ずエージェントに内容を見せさせて、まずはサンドボックスのデータで試してください。RevenueCat には MCP サーバーもあります。MCP がないサービスなら、[短いラッパースクリプト](/blogs/ai-agent-api-wrapper-script-no-mcp)でも対応できます。

## よくある質問

### サブスクを売るのに RevenueCat は必要ですか?
いいえ、StoreKit を直接使うこともできます。ただ、RevenueCat を使えば、レシートやサーバー周りの作業のほとんどを省けます。

### 価格はあとから変えられますか?
はい。ただし、価格変更と既存の購読者についての Apple のルールに従う必要があります。

### 公開 SDK キーは秘密にすべきですか?
いいえ、アプリに入れて配布するキーです。秘密にするのはシークレットキーのほうで、サーバーから出さないでください。

## 次のステップ

まずは [Swift サブスクリプションのガイド](/blogs/revenuecat-swift-in-app-subscriptions)でアプリのコードを書き、そのあと[申請の手順](/blogs/publish-ios-app-app-store-step-by-step)に進みましょう。ペイウォールの短いデモ動画は、[Subclip](subclip:inline-paywall-demo) で作れます。
