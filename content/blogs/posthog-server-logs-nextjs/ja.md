---
title: Next.js のサーバーログを PostHog に送る方法(posthog-node と OpenTelemetry)
seoTitle: Next.js のサーバーログを PostHog に送る方法
description: Next.js のサーバーログを、posthog-node のネイティブ logger か OpenTelemetry で PostHog に送る手順です。instrumentation.ts からの起動と、ログに機密情報を残さないコツも紹介します。
category: オブザーバビリティ
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: PostHog ログ Next.js
keywords: [PostHog ログ Next.js, posthog-node logger, PostHog OpenTelemetry ログ, Next.js instrumentation.ts, サーバーログ PostHog 送信, OTLP ログ Next.js]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、最初のサーバーログが PostHog に表示される様子をチームメンバーに共有できます。
rankizzBlurb: Rankizz は公開済みのハウツー記事の検索順位と AI 検索での引用状況を追跡します。ここで集めるサーバーログとは別の指標です。
---

PostHog なら、Next.js のサーバーログをアナリティクスやエラーと同じ場所に保存できます。公式ドキュメントでは、Logs は OpenTelemetry ネイティブのログストアと説明されていて、Node.js 向けには `posthog-node` のネイティブ logger と OpenTelemetry の 2 通りが用意されています。この記事では両方のやり方と、`instrumentation.ts` からの起動方法、ログに残してはいけないものをまとめます。

自分のサイトのアナリティクスには PostHog を使っています。ただ、PostHog Logs を自分のアプリで動かしたことはありません。以下の内容はすべて PostHog のドキュメントに基づいています。使う前に、最新のドキュメントで細部を確認してください。

![図:Node.jsランタイムのNext.jsルートからPostHog Logsへは2つの道があります。A(ネイティブロガー)はposthog-node 5.65以降でposthog.logger.info()を呼ぶだけで、設定が最も少なく済みます。B(OpenTelemetry)は自前のSDKを使い、NEXT_RUNTIMEがnodejsのときinstrumentation.tsが起動します。logger.emit()はOTLPログエクスポーター経由で/i/v1/logsへ送られます。どちらもusかeuのホストとプロジェクトトークンを使います。トークン、Cookie、ヘッダー、個人データは絶対にログに残しません。](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## 結論

`posthog-node` 5.65.0 以降をインストールし、`logs: { serviceName: 'my-app' }` を付けてクライアントを作り、`posthog.logger.info('message', { attributes })` を呼びます。OpenTelemetry を使うなら、OTLP ログエクスポーターをインストールして、`https://us.i.posthog.com/i/v1/logs`(EU ならそのホスト)に `Authorization: Bearer <project token>` を付けて送ります。どちらも `instrumentation.ts` の Node.js ランタイム判定の中で起動してください。使うのはプロジェクトトークンで、パーソナル API キーではありません。

```bash
npm install posthog-node
```

## 環境

| 項目 | 値 |
| --- | --- |
| Next.js | 16.x、App Router |
| ランタイム | Node.js(エッジではない) |
| `posthog-node` | ネイティブ logger は 5.65.0 以降 |
| プロジェクトトークン | `MY_POSTHOG_TOKEN`(プレースホルダー、実行時の環境変数) |
| ホスト | `https://us.i.posthog.com` または `https://eu.i.posthog.com` |

## ネイティブか OpenTelemetry か

PostHog では、OpenTelemetry のパッケージなしで SDK がシグナルを記録することを「ネイティブ」と呼んでいます。Node.js の場合、ドキュメント上はログが `posthog-node` 5.65.0 以降、トレースが 5.52.0 以降(実験的)、メトリクスが 5.43.0 以降でネイティブ対応です。ネイティブのログレコードには、アクティブなスパンのトレース ID とスパン ID が入ります。

| 方法 | こんな人向け |
| --- | --- |
| ネイティブの `posthog.logger` | すでに `posthog-node` を使っていて、設定を最小限にしたい |
| OpenTelemetry | すでに OTel SDK を動かしている、またはログとトレースを 1 本のパイプラインで流したい |

## 方法 A:ネイティブ logger

ドキュメントどおり、`logs` オプションで有効にします。

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

ログはドキュメントにあるメソッドで出力します。

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

ドキュメントには、代わりに使える呼び出しとして `posthog.captureLog({ body, level, attributes })` も載っています。

注意点が 2 つあります。PostHog の Next.js ガイドでは、Next.js のサーバー関数は短命なことがあるため、イベント用のサーバークライアントを `flushAt: 1` と `flushInterval: 0` で初期化し、キューに溜まったイベントを `await posthog.shutdown()` で送り切っています。一方、私が読んだ Node.js のログのページには、ログのフラッシュやシャットダウンの挙動が書かれていませんでした。そのため、ログにも同じ設定が必要かどうかは分かりません。短命なルートで試して、ログが届くか確認してください。もうひとつ、モジュールレベルのシングルトンはサーバープロセスごとに共有されます。短命な関数より、長く動き続ける Coolify のコンテナのほうが相性は良いです。

## 方法 B:OpenTelemetry

ドキュメントに載っているパッケージをインストールします。

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

SDK は Node 専用のファイルで設定します。

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

PostHog 自身のサンプルでは、`BatchLogRecordProcessor` に `exporter` キーを持つオプションオブジェクトを渡しています。OpenTelemetry はリリースごとにコンストラクターのシグネチャが変わっているので、TypeScript が型エラーを出したら、インストールしたバージョンの型定義と PostHog のページに合わせてください。

ログは OpenTelemetry のログ API で出力します。

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog によると、認証は `Authorization: Bearer <project token>` ヘッダーか、URL の末尾に `?token=<project token>` を付ける方法のどちらでもできます。URL はプロキシのログに残るので、ヘッダーのほうをおすすめします。EU Cloud の場合はホストを `eu.i.posthog.com` に変えるだけで、パスは同じままだとドキュメントから読み取れます。

## 手順:instrumentation.ts から起動する

Next.js はサーバーインスタンスの起動時に `register` を 1 回呼びます。これはすべてのランタイムで実行されます。ドキュメントによると、ランタイム固有のコードは `NEXT_RUNTIME` を見て条件付きでインポートします。OpenTelemetry SDK は Node 専用です。

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

ファイルはプロジェクトのルートに置きます。`src` を使っているなら `src` の中です。`app` や `pages` の中には置きません。ネイティブ logger のほうは起動するものがなく、クライアントは初回の利用時に遅延作成されます。

## 手順:動作確認

1. デプロイします。このとき `MY_POSTHOG_TOKEN` をホスト側の実行時変数として設定してください(Coolify ならアプリケーションの Runtime 環境変数)。
2. ログを出力するルートにアクセスします。
3. PostHog プロジェクトの Logs を開いて、サービス名で探します。

何も届かないときは、トークンの種類、ホストのリージョン、コンテナのログに出ているエクスポーターのエラーを確認してください。ホスト側のログもフォールバックとして残しておくと安心です。詳しくは [Coolify での Next.js ログの見方](/blogs/nextjs-logs-in-coolify)を参照してください。

## 何をログに出して、何を出さないか

ログに出すのは、挙動の理由が分かるイベントです。何が起きたか、どのルートか、どれくらい時間がかかったか、理由は何か、といった情報ですね。リクエストボディ、Cookie、認可ヘッダー、トークン、接続文字列、個人情報は出さないでください。ログに出したものはすべてサードパーティのストアにコピーされますし、一度取り込まれたログ行は削除しづらいからです。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| エッジランタイムのルート | Node 専用の SDK が読み込まれない | ログは Node のルートで出すか、`@vercel/otel` を使う |
| 短命なプロセス | バッチ処理中のログがフラッシュされないことがある | 実際に試す。ログのフラッシュ挙動は私が読んだページには記載なし |
| PostHog プロジェクトが 2 つある | トークンを間違えると別のプロジェクトにログが届く | 環境ごとにトークンを分ける |
| EU プロジェクト | US ホストだと拒否されるか、誤ったリージョンに送られる | `eu.i.posthog.com` を使う |
| クライアント側のログ | サーバーの logger ではブラウザ側は拾えない | ブラウザ SDK を使う |
| ログの重複 | ネイティブ logger と OTel を両方有効にしている | どちらか一方にする |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| PostHog にログが出ない | ホストのリージョンかトークンが違う | ホストとプロジェクトのリージョンを合わせ、プロジェクトトークンを使う |
| エクスポーターが 401 か 403 を返す | プロジェクトトークンではなくパーソナル API キーを使っている | パーソナルキーではなく、プロジェクトトークンを使う |
| `posthog.logger` が undefined | `posthog-node` が古いか、`logs` オプションがない | 5.65.0 以降にアップグレードして `logs` を設定する |
| エッジで OpenTelemetry パッケージの `Module not found` | エッジランタイムで Node 専用のものをインポートしている | `NEXT_RUNTIME === 'nodejs'` で囲む |
| `instrumentation.node` のインポートでビルドが失敗する | ファイルがないか、拡張子が違う | `instrumentation.ts` と同じ場所に作る |
| `BatchLogRecordProcessor` で TypeScript エラー | バージョンによってコンストラクターのシグネチャが違う | インストールしたパッケージの型定義に合わせる |

## セキュリティ

- 取り込みにはプロジェクトトークンを使います。アプリにパーソナル API キーは絶対に入れないでください。
- トークンはリポジトリやイメージではなく、ホストの実行時変数に置きます。
- シークレット、ヘッダー、個人情報はログに出さず、呼び出し側でマスクします。
- `?token=` の URL パラメーターより、`Authorization` ヘッダーを優先します。
- ログは内部事情が分かってしまうことがあるので、PostHog プロジェクトで誰がログを読めるか見直してください。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝えます。
- シークレットをチャットに貼らない、エージェントに表示させない。`<YOUR_TOKEN>` のようなプレースホルダーを使います。
- 破壊的なコマンド(リソースの削除、DNS の変更、強制デプロイ)は先に見せて、承認を待たせます。
- 権限は最小限にします。スコープを絞ったトークンを使い、最初はステージング用の PostHog プロジェクトで試してください。

## よくある質問

### PostHog にサーバーログを保存できますか?
はい。PostHog は Logs を OpenTelemetry ネイティブのログストアと説明していて、Node.js からはネイティブ logger か OpenTelemetry のどちらでも送れます。

### logger が使えるのは posthog-node のどのバージョンからですか?
PostHog の Node.js ドキュメントによると、5.65.0 以降です。

### OTLP のログエンドポイントは何ですか?
US Cloud なら `https://us.i.posthog.com/i/v1/logs` です。EU の場合は `eu` のホストを使います。

### プロジェクトトークンとパーソナル API キー、どちらを使いますか?
プロジェクトトークンです。PostHog はパーソナル API キー(`phx_`)を使わないよう案内しています。

### コンテナのログはまだ必要ですか?
フォールバックとして残しておいてください。[Coolify での Next.js ログの見方](/blogs/nextjs-logs-in-coolify)も参考になります。

## 次のステップ

- [Vercel Observability の代替サービス](/blogs/vercel-observability-alternatives)
- [Next.js で安全なイベント用ルートを作る](/blogs/nextjs-trace-events-route)
- [Coolify での Next.js ログの見方](/blogs/nextjs-logs-in-coolify)
- [Next.js 向け Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
