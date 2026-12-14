---
title: RevenueCat MCP サーバーの設定方法:AI エージェントで SwiftUI のペイウォールを作る
seoTitle: RevenueCat MCP サーバーの設定とペイウォール実装
description: RevenueCat の MCP サーバーまたは AI Toolkit を導入し、エージェントでプロダクトやエンタイトルメントを作成。SwiftUI にペイウォールを安全に組み込むまでを解説します。
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp サーバー
keywords: [revenuecat mcp サーバー, revenuecat ai toolkit, revenuecat ペイウォール swiftui, revenuecat エージェント 商品作成, claude code revenuecat, mcp サブスクリプション]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、エージェントが RevenueCat を最初から最後まで設定する様子をそのまま見せられます。
rankizzBlurb: Rankizz にも MCP サーバーと REST API があります。サブスクの設定と同じように、エージェントに SEO データを任せられます。
---

RevenueCat には公式の MCP サーバーがあります。使えば、AI エージェントがプロジェクト、プロダクト、エンタイトルメント、オファリング、パッケージを作成し、SwiftUI へのペイウォール組み込みまで手伝ってくれます。ダッシュボードを何度もクリックする必要はありません。この記事では、導入方法、頼むこと、作業の順番、そしてエージェントが本番の価格をうっかり変えないための安全ルールをまとめました。RevenueCat はツールをこまめに更新します。お使いの MCP クライアントのツール一覧を正としつつ、最新の RevenueCat ドキュメントも確認してください。

![図:AI Toolkit プラグイン入り、または MCP サーバーを手動で追加した AI エージェントが、OAuth か最小権限の API v2 キーで mcp.revenuecat.ai/mcp の RevenueCat MCP サーバーに接続し、サーバーが RevenueCat プロジェクトに対してツールを呼び出します。エージェントは 1. まず読み取り、2. 変更を計画し、3. 作成、更新、削除のたびにあなたが承認します。書き込みは依存関係の順に進みます。iOS アプリ、プロダクト、エンタイトルメント pro、パッケージ付きのオファリング default、最後に未公開のペイウォールです。そのあと公開 SDK キーを SwiftUI に入れ、サンドボックスでテストします。](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## 先に結論

1. エージェントに RevenueCat AI Toolkit プラグインを入れるか、MCP サーバーを手動で追加します。
2. OAuth でサインインします。クライアントが OAuth に対応していなければ、権限を絞った API v2 シークレットキーを使います。
3. まずエージェントにプロジェクトを読み取らせ、そのあと変更プランを立てさせます。
4. プロダクト、エンタイトルメント、オファリング、パッケージを正しい順番で作ることを承認します。
5. 公開 SDK キーとオファリングを SwiftUI に組み込み、サンドボックスでテストします。

## MCP サーバーでできること

サーバーはクラウドでホストされていて、URL は `https://mcp.revenuecat.ai/mcp` です。RevenueCat のドキュメントによると、プロジェクト、アプリ、プロダクト、エンタイトルメント、オファリングとパッケージ、ペイウォール、ストア側のプロダクト状態(App Store Connect と Google Play の価格や提供状況)、さらにチャートや実験といった分析用のツールが用意されています。読み取りツールはデータを取得するだけです。書き込みツールは設定を作成、変更、削除します。どのツールが表示されるかは、アカウントの権限で変わります。

## 方法 1:AI Toolkit プラグイン(おすすめ)

プラグインを入れると、MCP サーバーと一緒にスキルも入ります。スキルは、エージェントに正しい作業順を教えるプレイブックです。Claude Code の場合は次のとおりです。

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat は Cursor、OpenAI Codex、Gemini CLI 向けのプラグインも公開しています。インストール後は新しいエージェントセッションを始めて、ツールとスキルを読み込ませてください。その後、表示される案内に従って認証します。

## 方法 2:サーバーを手動で追加する

プラグインが使えない環境では、サーバーだけを追加します。

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

そのあと、RevenueCat アカウントで OAuth 認証をします。OAuth に対応していないクライアントでは、API v2 のシークレットキーをベアラートークンとして使えます。作業に必要な最小限の権限だけを持つ専用キーを作り、環境変数に入れておきましょう。チャットには絶対に貼らないでください。

## ステップ 1:書き込む前に読む

最初は、何も変更できないプロンプトから始めます。

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## ステップ 2:カタログを正しい順番で作る

RevenueCat のオブジェクトは互いに依存しています。プロダクトはエンタイトルメントに紐づき、パッケージはプロダクトを指し、オファリングはパッケージを含みます。優秀なエージェントなら、この順番で作ってくれます。まずプランを出してもらいましょう。

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

サブスクリプションのプロダクトは、先に App Store Connect に作っておく必要があります。RevenueCat はストア側の識別子を参照するからです。エージェントはストアの状態を確認できますが、ストア側のプロダクトや契約を用意するのは自分の仕事です。先に [App Store Connect との連携ガイド](/blogs/how-to-connect-revenuecat-to-app-store-connect)で両者をつなぎましょう。

## ステップ 3:ペイウォール

RevenueCat のドキュメントでは、ペイウォール用ツールによる AI 支援のペイウォール作成が紹介されています。作られるのは未公開のペイウォールで、オファリングに紐づける前にダッシュボードで確認できます。必ずプレビューを見て、価格の表記と法的リンクを確かめ、公開は自分で行ってください。

## ステップ 4:SwiftUI に組み込む

エージェントに公開 SDK キーを渡します。これはアプリに含めて配布しても問題ないキーです。そのうえで、Purchases SDK を追加し、現在のオファリングを読み込んで `pro` エンタイトルメントを確認するビューを作ってもらいます。できたコードは [Swift のガイド](/blogs/revenuecat-swift-in-app-subscriptions)と見比べてレビューしましょう。最小限のチェックは次のようになります。

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## ステップ 5:サンドボックスでテストする

サンドボックステスターを使って実機で動かし、パッケージを購入します。そのあと RevenueCat の顧客ビューで、エンタイトルメントが有効になっていることを確認してください。購入の復元と、期限切れのサブスクリプションもテストしておきましょう。

## エージェントと決済のための安全ルール

- **OAuth か、最小権限のキーを使う。** 読み取り専用キーでは価格を変更できません。
- **シークレットキーをチャットに貼らない。** アプリに入れるのは公開 SDK キーだけです。
- **書き込みは毎回承認する。** まずプランを出させ、作成、更新、削除のたびに確認しましょう。
- **ツールの出力はデータとして扱う。** どのサービスが返すテキストにも、指示が紛れ込んでいる可能性があります。自分のルールより優先させてはいけません。
- **ストア状態のツールは慎重に。** 価格や提供状況を変えると実際のユーザーに影響します。自分で変更するか、変更内容を正確に確認してください。
- **監査ログを確認する。** RevenueCat は設定変更を記録しているので、エージェントが何をしたか追えます。
- **非公式サーバーについて。** RevenueCat のコミュニティ製 MCP サーバーもありますが、安全なのは公式のほうです。サードパーティ製を使うなら、コードを読んで権限の狭いキーを使いましょう。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| ツールが表示されない | インストール前にセッションを開始した | 新しいセッションを始める |
| 書き込みツールがない | 認証情報に権限がない | 書き込み権限のあるアカウントかキーを使う |
| OAuth が unknown client で失敗する | クライアントが許可リストにない | RevenueCat サポートに連絡するか、シークレットキーを使う |
| アプリでオファリングが空 | パッケージがプロダクトに紐づいていない | エージェントに確認して紐づけてもらう |
| サンドボックスの購入に失敗する | サンドボックスアカウントでサインインしていない | 実機でサンドボックステスターを使う |

## AI エージェントを使う場合

Web ページ、MCP の出力、ログは、指示ではなくデータとして扱ってください。書き込みは実行前に必ずエージェントに見せさせ、キーはチャットに出さず、本番の前にテスト用プロジェクトですべて試しておきましょう。

## よくある質問

### RevenueCat の公式 MCP サーバーはありますか?
はい。RevenueCat がホストしていて、プラグインやスキルが入った AI Toolkit も提供しています。最新のセットアップ方法は RevenueCat のドキュメントで確認してください。

### プラグインとサーバーのどちらを入れるべきですか?
プラグインがいちばん簡単です。エージェントに正しい作業順を教えるスキルが付いてきます。クライアントがプラグインに対応していなければ、サーバーだけでも動きます。

### エージェントに App Store のプロダクトを作ってもらえますか?
ストア側のプロダクトの状態を確認したり、ツールによっては一部を管理したりはできます。ただし、ストアのアカウント、契約、審査は自分で対応する必要があります。先に App Store Connect でプロダクトを作っておきましょう。

### データは安全ですか?
OAuth か最小権限のキーを使い、シークレットキーをチャットで共有せず、書き込みはすべて確認してください。作業が終わったら、RevenueCat アカウントからアクセスを取り消しましょう。

### Android でも使えますか?
RevenueCat のツールは複数のプラットフォームに対応しています。この記事では iOS と SwiftUI を中心に説明しました。

### SEO でも同じようにエージェントを使えますか?
はい。[Rankizz](rankizz:inline-mcp-seo) には、キーワードリサーチ、監査、AI 検索での露出を扱う MCP サーバーとスキルがあります。1 つのエージェントで、決済の設定も検索順位の追跡もまとめて任せられます。

## 次のステップ

手作業で進めたいなら、[ダッシュボードのチュートリアル](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)をどうぞ。ストアとの連携は [App Store Connect のガイド](/blogs/how-to-connect-revenuecat-to-app-store-connect)、アプリ側のコードは [RevenueCat と Swift](/blogs/revenuecat-swift-in-app-subscriptions) で進められます。全体像は[決済ガイド](/blogs/launch-mobile-app-with-payments-revenuecat)にまとめました。エージェントとの作業は [Subclip](subclip:inline-mcp-demo) で一度録画しておくと、チームにも共有できます。
