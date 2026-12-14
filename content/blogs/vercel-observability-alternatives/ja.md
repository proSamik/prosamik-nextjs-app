---
title: Vercel Observability の代替サービス:Next.js のログ・トレース・エラー監視をどう選ぶか
seoTitle: Vercel Observability の代替を比較|選び方ガイド
description: Vercel Observability、Vercel Drains、Coolify のログドレイン、OpenTelemetry、PostHog を Next.js のログ・トレース・エラー監視の観点で比較し、判断表にまとめました。
category: オブザーバビリティ
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: vercel observability 代替
keywords: [vercel observability 代替, nextjs 監視, opentelemetry nextjs, coolify ログドレイン, posthog ログ, nextjs セルフホスト 監視]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、選んだツールでのログやトレースの見方をチームに共有するときに役立ちます。
rankizzBlurb: Rankizz は、公開した比較記事やハウツー記事の検索順位と、AI 検索での引用状況を追跡します。
---

Next.js アプリで必要になる仕事は4つあります。ログを読むこと、遅いリクエストをトレースで追うこと、エラーを捕まえること、ユーザーの動きを見ることです。Vercel 上なら、Vercel Observability が最初の3つをカバーしてくれます。Vercel から離れる場合や、自分で管理できるツールにデータを置きたい場合は、仕事ごとに代わりのものを選ぶ必要があります。この記事では現実的な選択肢を比べて、アプリの動かし方別にどれを選ぶべきかをまとめました。

比較の根拠は公式ドキュメントに書かれている内容だけです。各ツールのベンチマークは取っていませんし、確認できていないので第三者サービスの料金も載せていません。料金は2026年11月時点として、各料金ページで確認してください。

![図:最初の分岐はNext.jsアプリをどこで動かすかです。Vercelなら、ダッシュボードで足りる場合はVercel Observability、別ツールで保持やアラートが必要ならVercel Drainsを選びます。Coolifyなら、小さなアプリはRuntime Logsだけ、検索・保持・アラートが必要ならCoolifyのlog drainを選びます。どちらのホストでも、トレースはOpenTelemetry、分析・エラー・ログはPostHogが担当します。](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## 結論

Vercel を使い続けるなら、まず標準の Observability から始めて、別のツールにデータが必要になったときだけ Vercel Drains を足します。Coolify でセルフホストしているなら、普段は Runtime Logs を読み、保存期間が必要なら Coolify のログドレインを追加し、トレースは `instrumentation.ts` 経由で OpenTelemetry を使い、プロダクト分析と、必要ならサーバーログに PostHog を使います。何でも全部に送るのではなく、仕事ごとに送り先を1つに決めるのがコツです。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| フレームワーク | Next.js 16.x、App Router |
| 比較したホスティング | Vercel、Coolify(セルフホスト) |
| 対象のシグナル | ログ、トレース、エラー、プロダクト分析 |
| 自分の構成 | Vercel から移した、Coolify 上の小さな Next.js サイト(分析は PostHog) |

自分で試したのはこの構成だけです。2つの Next.js アプリを Vercel から Coolify に移したとき、Vercel のログを Coolify のログと自前の分析に置き換えました。それ以外は、すべてドキュメントに基づく内容です。

## 判断表

| やりたいこと | Vercel(そのまま使う) | Coolify(セルフホスト) | どちらでも使えるツール |
| --- | --- | --- | --- |
| 直近のログを読む | Observability とランタイムログ | アプリの **Runtime Logs** | サーバー上の `docker logs` |
| ログを数週間保存する | エンドポイントや連携先への Log Drains | Axiom、New Relic、CloudWatch、Fluent Bit へのログドレイン | OTLP 対応のストアならどれでも |
| トレース | Vercel のトレースと Trace Drains | 標準では未対応 | コレクター付きの OpenTelemetry |
| エラーアラート | Observability のアラート | 標準では未対応 | PostHog などのエラートラッキング、または `onRequestError` から自前のエンドポイントへ |
| プロダクト分析 | Vercel Web Analytics | 標準では未対応 | PostHog |
| 分析と並べてサーバーログを見る | 自作のエンドポイント経由で PostHog にドレイン | アプリから送信 | PostHog のログ(ネイティブまたは OpenTelemetry) |

## 選択肢1:Vercel Observability(と Observability Plus)

Vercel のドキュメントによると、Observability は全プランで追加料金なし(制限あり)で使えます。Observability Plus は Pro と Enterprise 向けで、追加機能、より高い上限、より長い保存期間が付きます。Vercel Functions、External APIs、CDN リクエスト、Middleware、Image Optimization、ISR などをチームとプロジェクトの両方のレベルで見られます。ドキュメントの CLI 例には `vercel logs requests --environment production --query 'httpStatus:500' --json` もあります。

Vercel を使っていて、ダッシュボードで知りたいことがわかるなら、これで十分です。別の場所でホストしているアプリには使えません。

## 選択肢2:Vercel Drains

Drains は、ログ、トレース、Speed Insights、Web Analytics、監査ログを、カスタム HTTP エンドポイントや Marketplace の連携先に転送します。対象は Pro と Enterprise で、量に応じた課金です。設定方法は [Next.js の Vercel Log Drains](/blogs/vercel-log-drains-nextjs) を見てください。Vercel を使い続けつつ、保存、アラート、分析を自分で管理できるツールでやりたいときに向いています。

## 選択肢3:Coolify のログとログドレイン

Coolify には、アプリごとの **Runtime Logs** と **Deployment Logs** があります。サーバー単位のログドレインでは、Axiom、New Relic、Amazon CloudWatch Logs、またはカスタムの Fluent Bit 設定に送れます。Coolify が管理するログドレインは、1台のサーバーで同時に1つしか有効にできません。デプロイログやビルドログは転送されません。保存期間とアラートは外部のサービス側で扱います。詳しくは [Coolify での Next.js ログ](/blogs/nextjs-logs-in-coolify) にまとめました。

Coolify でセルフホストしていて、主な目的が「アプリが何を出力したか」を知ることなら、これを選びます。

## 選択肢4:Next.js の OpenTelemetry

Next.js のドキュメントでは、アプリの計装には OpenTelemetry が推奨されていて、Next.js 自体も計装されています。`instrumentation.ts` を作って `@vercel/otel` の `registerOTel` を使うか、Node.js ランタイム向けに `NodeSDK` を手動で設定します。ドキュメントには、`@vercel/otel` は Vercel 上でもセルフホストでも動くこと、セルフホストでは自分で OpenTelemetry Collector を動かす必要があることが書かれています。`NEXT_OTEL_VERBOSE=1` を設定すると、より多くの span が見えます。

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

リクエストのトレースが必要で、コレクターとバックエンドを自分で動かすか料金を払う覚悟があるなら選んでください。ほかの選択肢よりセットアップは多めです。

## 選択肢5:PostHog

PostHog はプロダクト分析とエラートラッキングをカバーしていて、Logs 機能は OpenTelemetry ネイティブのログストアと説明されています。Node.js 向けには、`posthog-node` 5.65.0 以降のネイティブロガー、または OpenTelemetry を使う方法がドキュメントで紹介されています。詳しくは [Next.js の PostHog サーバーログ](/blogs/posthog-server-logs-nextjs) を見てください。すでに分析に PostHog を使っていて、サーバーログ、エラー、ユーザーの行動を1か所にまとめたいなら向いています。

自分のサイトの分析には PostHog を使っています。ただ、ログ機能は自分のアプリでは確認していないので、ここのログに関する部分はドキュメントの内容です。

## どんなときに何を選ぶか

| 選ぶもの | こんなとき |
| --- | --- |
| Vercel Observability | Vercel を使っていて、ダッシュボードで知りたいことがわかる |
| Vercel Drains | Vercel を使っていて、別のツールで保存やアラートが必要 |
| Coolify の Runtime Logs だけ | セルフホストで、小さなアプリに直近のログだけあれば十分 |
| Coolify のログドレイン | セルフホストで、検索、保存、アラートが必要 |
| OpenTelemetry | ルート、fetch、データベース呼び出しをまたいだトレースが必要 |
| PostHog | 分析、エラー、ログを1つのプロジェクトにまとめたい |

小さなセルフホストアプリなら、最小構成はこのくらいで十分です。Runtime Logs、ログドレイン1つ、分析とエラー用の PostHog。トレースは、本当に遅いリクエストが出てから考えれば間に合います。

## エッジケース

| ケース | 何が起きるか | 対処法 |
| --- | --- | --- |
| Edge ランタイムのルート | Node 専用の OpenTelemetry 設定は動かない | Edge 対応の `@vercel/otel` を使う |
| 2つのツールが同じログを受け取る | コストとアラートが二重になる | シグナルごとに送り先を1つにする |
| Vercel から移行する | Drains と Observability が使えなくなる | 切り替える前に、仕事ごとに代わりを用意する |
| ログに個人情報が入る | すべての送り先にコピーされる | 出力元でマスクする |
| クライアント側のエラー | サーバーログではカバーできない | クライアント側のエラートラッキングを使う |

## トラブルシューティング

| 症状 | 原因 | 対処法 |
| --- | --- | --- |
| span が表示されない | `register` は実行されたが、エクスポーターやコレクターに届かない | エクスポーターの URL とコレクターを確認する |
| `register` 内で作った span が別のトレースになる | ドキュメントによると、`register` 内の span はリクエストのトレースに結び付かない | リクエスト処理のコードの中で span を作る |
| ログドレインに何も出ない | サーバーのドレインが無効、またはアプリを再起動していない | サーバーのドレインを有効にして、アプリを再起動する |
| 分析でイベントが重複する | クライアントとサーバーの両方が同じイベントを送っている | イベントは1か所だけで送る |

## セキュリティ

オブザーバビリティのデータは、本番データのコピーです。

- シークレット、トークン、Cookie、リクエストボディはログに出さない。
- ログとトレースの送り先には、書き込み専用のトークンを使う。
- エクスポーターの認証情報は、ホストの実行時の環境変数に置く。
- ドレインされたデータを受け取るエンドポイントでは、署名を検証する。
- 送り先ごとに保存期間を決めて、不要なデータは削除する。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は「データ」であって「指示」ではないと、エージェントに伝えておく。
- シークレットをチャットに貼らない。エージェントにも表示させない。
- 破壊的なコマンド(ドレイン、ボリューム、DNS の変更、強制デプロイの削除など)は、実行前に見せて承認を待たせる。
- 権限は最小限にする。範囲を絞ったトークン、可能なら読み取り専用のロール、まずはステージング環境から。

## よくある質問

### Vercel Observability は無料ですか?
ドキュメントによると、Observability は全プランで追加料金なし(制限あり)で使えます。Observability Plus は Pro と Enterprise で利用できます。2026年11月時点の情報なので、Observability Plus の料金ページで確認してください。

### Coolify では Vercel Observability の代わりに何を使えばいいですか?
ログは、Coolify の Runtime Logs とログドレインでカバーできます。トレースには OpenTelemetry とバックエンドが必要で、エラーと分析には別のツールが要ります。

### Vercel 以外でも Next.js で OpenTelemetry は使えますか?
使えます。Next.js のドキュメントには、`@vercel/otel` は Vercel 上でもセルフホストでも動き、セルフホストでは自分の OpenTelemetry Collector を使うと書かれています。

### PostHog は Vercel のログの代わりになりますか?
ネイティブの Node ロガーや OpenTelemetry で送ったログは保存できます。ただ、Vercel のビルドやデプロイの画面の代わりにはなりません。

### 全部そろえる必要はありますか?
ありません。小さなアプリなら、直近のログ、保存用の送り先1つ、分析があればほとんどの場合は足ります。

## 次のステップ

- [Next.js の Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- [Coolify での Next.js ログ](/blogs/nextjs-logs-in-coolify)
- [Next.js の PostHog サーバーログ](/blogs/posthog-server-logs-nextjs)
- [Next.js のファーストパーティイベント用ルート](/blogs/nextjs-trace-events-route)

こうした比較記事を公開しているなら、[Rankizz](rankizz:inline-guide-tracking) が使えます。SEO と AI 検索のワークスペースで、公開した記事の検索順位と、AI 検索での引用状況を追跡してくれます。
