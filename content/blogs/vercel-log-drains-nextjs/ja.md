---
title: Vercel Log Drains の設定方法:署名検証つきレシーバーを Next.js で作る
seoTitle: Vercel Log Drains の設定方法|Next.js で署名検証つきレシーバー
description: Vercel の Log Drain を設定し、x-vercel-signature を検証する Next.js の Route Handler を作ります。NDJSON のパース方法と、サンプリングでコストを抑えるコツも紹介します。
category: オブザーバビリティ
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel ログ 外部送信, vercel log drain エンドポイント, vercel drains サンプリング]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip なら画面操作を録画して編集できるので、Add Drain の手順をチームメンバー向けにきれいな動画にまとめられます。
rankizzBlurb: Rankizz は公開した記事の検索順位と AI 検索での引用状況を追えるので、技術系のハウツー記事を運用しているときに便利です。
---

Vercel Log Drain は、デプロイのログを自分で用意した HTTP エンドポイントに送る仕組みです。Vercel の外でログを保存・検索したり、アラートを飛ばしたりできます。この記事では、設定手順、ログを受け取って署名を検証する Next.js の Route Handler、そして Vercel のドキュメントにあるコスト管理の方法をまとめました。Vercel から離れる話の対になる記事として書いています。Drains はセルフホストに移ると使えなくなる機能のひとつで、だから代替手段の記事も用意しているわけです。

必要なものは、Pro または Enterprise プランの Vercel チーム、プロジェクト、そしてログを受け取れる公開 HTTPS エンドポイントです。

![図:VercelのデプロイがTeam Settings > Drainsで設定したdrainにログを送ります。drainにはサンプリングルール、フィルター、NDJSON形式を設定します。drainはx-vercel-signatureヘッダー付きのバッチをNext.jsのルート/api/vercel-logsにPOSTし、ルートは生のbodyを読んでMY_DRAIN_SECRETでHMAC SHA-1を検証します。署名が正しければ200を返してレコードを絞り込み保存し、一致しなければ403を返します。](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## 先に結論

Vercel ダッシュボードで **Team Settings > Drains** を開き、**Add Drain** をクリックします。**Logs** を選んで対象プロジェクトを指定し、**Custom Endpoint** に HTTPS の URL を入力してください。フォーマットは NDJSON にします。署名シークレットは外に出さず、エンドポイント側で `x-vercel-signature` ヘッダーを検証して `200 OK` を返せば完了です。ペイロードは最大 1 MB ごとにまとめて送られてきます。量やコストが気になるなら、サンプリングルールを足しましょう。

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## 動作環境

| 項目 | 値 |
| --- | --- |
| Next.js | 16.x、App Router の Route Handler |
| ランタイム | Node.js (`runtime = 'nodejs'`) |
| Vercel のプラン | 監査ログ以外のドレインは Pro または Enterprise(Vercel のドキュメントより) |
| レシーバー | `https://app.example.com/api/vercel-logs`(プレースホルダー) |
| シークレット | `MY_DRAIN_SECRET`(プレースホルダー、ランタイム変数) |

## Drains とは

Drains は、デプロイから出る可観測性データを外部サービスに転送する機能です。Vercel のドキュメントでは、対応するデータの種類としてログ、トレース(OpenTelemetry 形式)、Speed Insights、Web Analytics、Connect イベント、監査ログが挙げられています。ログのドレインにはランタイム、ビルド、静的ファイルのログが含まれます。Custom Endpoint ならどの種類でも受け取れます。Vercel Marketplace のネイティブ連携はログとトレースに対応していて、ドキュメントには Dash0 や Braintrust などが載っています。

提供状況と料金は、2026 年 11 月時点のドキュメントによると次のとおりです。Drains は Pro と Enterprise で使えます。監査ログのドレインは Enterprise 限定です。Hobby や Pro のトライアルでは、Pro へのアップグレードが必要です。ドキュメントには Pro 向けの Drains Volume の料金が載っていて、課金対象のギガバイト数は各レコードを圧縮せずに JSON にしたサイズで測る、とも書かれています。つまり、送信先に届くバイト数のほうが請求より小さくなることがあります。数字をあてにする前に、料金ページを確認してください。

## ステップ 1:先にレシーバーを作る

ドレインより先にエンドポイントを作ってください。Custom Endpoint はドレインの作成時に Vercel がテストするためです。エンドポイントは `200 OK` を返す必要があります。

ドキュメントの署名検証は、リクエストボディそのままの HMAC で行います。`x-vercel-signature` ヘッダーは、Drain の署名シークレットで作ったボディのハッシュで、ドキュメントの例では SHA-1 の 16 進ダイジェストを使っています。比較はドキュメントの推奨どおり、定数時間で行います。

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

`MY_DRAIN_SECRET` は、このエンドポイントを動かすホストのランタイム変数に設定してください。リポジトリには置かないでください。未設定の場合はすべてのリクエストに 403 を返すので、安全側に倒れます。

押さえておきたいのは 2 点です。ひとつは、`request.text()` でボディを読み、パースする前に検証すること。署名は正確なバイト列に対して計算されているからです。もうひとつは、JSON フォーマットは配列で届き、NDJSON は 1 行に 1 オブジェクトで届くので、上のパース処理は NDJSON にしか合わないことです。JSON を選ぶなら、代わりに `JSON.parse(rawBody)` を使ってください。

## ステップ 2:ドレインを追加する

1. Vercel ダッシュボードで **Team Settings > Drains** を開き、**Add Drain** をクリックします。
2. データの種類に **Logs** を選びます。
3. ドレインに名前を付けて、すべてのプロジェクトか特定のプロジェクトを選びます。
4. ログの場合は、**Additional configuration for logs** でログソース、環境、サンプリングを設定します。
5. **Custom Endpoint** を選び、エンドポイントの URL を入力してフォーマットを選びます。必要に応じてカスタムの署名シークレットとカスタムヘッダーも設定できます。
6. **Create Drain** をクリックします。

Vercel は作成時に Custom Endpoint をテストします。あとから **Test** をクリックして再テストもできます。エンドポイントが Vercel 上で動いている場合、配信リクエストもそこでログになりますが、ドキュメントによると、同じホスト名のエンドポイントを持つドレインにはそのログを送らないので、無限ループにはなりません。

選べるログソースは `static`、`lambda`、`edge`、`build`、`external`、`firewall`、`redirect` です。環境は `production` と `preview` です。

## ステップ 3:届くデータを知る

ドキュメントのログスキーマには、`id`、`deploymentId`、`source`、`host`、`timestamp`、`projectId`、`level`(`info`、`warning`、`error`、`fatal`)、任意の `message` などのフィールドがあります。`message` は 256 KB を超えると切り詰められることがあります。任意のフィールドには `requestId`、`statusCode`、`environment`、`traceId`、`spanId` と、リクエストの詳細を持つ `proxy` オブジェクトがあります。Vercel Tracing を設定すると、トレース対象のリクエストのログには `traceId` と `spanId` が自動で付きます。

簡単なフィルターを入れておくと、後続の処理がすっきりします。

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## ステップ 4:量とコストを抑える

Vercel のドキュメントには、2 つの調整手段があります。

サンプリングルール(Log と Trace のドレイン用)では、環境、割合、任意のパスのプレフィックスを指定します。ルールは上から順に評価されます。ルールに一致したリクエストはそのレートで送られ、どのルールにも合わないリクエストは破棄されます。ルールがなければ、ドレインは 100 パーセントを転送します。

フィルターでは、`log/source`、`log/statusCode`、`log/path` などのフィールドに OData のフィルター式が使えます。例は `log/statusCode ge 400` のようなものです。

最初のおすすめは、production だけにして、ソースは `lambda` と `edge`、さらにステータスコードで絞ってエラーは全部残すルールを入れる形です。ローンチ中はサンプリングを上げ、トラフィックが落ち着いたら下げる、というのがドキュメントにある運用例です。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| エンドポイントが 200 以外を返す | 配信は失敗として数えられる | 検証後は必ず `200` を返す |
| 配信の 80 パーセント超が失敗、または 1 時間に 50 回超の失敗 | Vercel からメールが届き、ドレインがエラー状態になる | エンドポイントを直してから Drains ページを確認する |
| 大量のログが一度に来る | ペイロードは最大 1 MB ずつまとめて届く | 1 行ずつパースし、巨大な配列を抱え込まない |
| エンドポイントが Vercel 上にある | 配信リクエストがログになる | 同じホスト名のドレインは Vercel が除外する |
| ログに含まれる IP アドレス | 公開 IP が含まれることがあり、個人情報にあたる可能性がある | **Settings > Security & Privacy > IP Address Visibility** で表示をオフにする |
| ビルドログ | `source` が `build` で、`proxy` オブジェクトはない | `proxy` があると決めつけない |
| エンドポイントのメンテナンス | その間の配信は失敗する | ドレインのメニューで **Pause** を選び、終わったら **Resume** |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `{"code":"invalid_signature"}` とステータス 403 | シークレットの不一致、またはハッシュ前にボディが変更された | 生のボディに対して検証する。Drains 一覧の **Edit** からシークレットをコピーする |
| ドレイン作成時のテストが失敗する | エンドポイントが公開されていない、URL の間違い、または 200 を返していない | `curl` で URL を確認し、`200` を返す |
| 何も届かない | プロジェクト、ソース、環境の選択が違う | ドレインの設定を編集して **Test** を実行する |
| `JSON.parse` で `SyntaxError: Unexpected token` | フォーマットは NDJSON なのに配列としてパースしている(またはその逆) | 選んだフォーマットにパーサーを合わせる |
| レシーバーが遅く、配信が失敗する | ハンドラー内で重い処理をしている | すぐに応答を返し、処理は非同期にする |
| コストが想定より高い | サンプリング 100 パーセント、プレビューのログも含めている | サンプリングルールを追加し、環境を絞る |

## セキュリティ

エンドポイントは公開 URL なので、見つけた人は誰でも POST できます。Vercel が送ったデータだという証明になるのが、署名です。

- `x-vercel-signature` は生のボディに対して定数時間で検証し、シークレットがなければ拒否する(安全側に倒す)。
- 署名シークレットはランタイム変数に置き、漏れたらローテーションして、ログには絶対に出さない。
- 必要なら、カスタムヘッダー(たとえばベアラー値)を 2 つ目のチェックとして追加する。
- ログの中身は信頼できない入力として扱う。HTML として表示せず、そこから何かを実行しない。
- ログには個人情報が入ることがある。何をどれくらいの期間保存するか決めて、IP アドレスの非表示も検討する。
- Vercel は `VercelDrain/1.0 (+https://vercel.com/docs/drains)` というユーザーエージェントで送ってきますが、認証には使わないでください。

## AI エージェントに任せるときは

エージェントなら、レシーバーとパーサーをすぐに書いてくれます。次のルールは守ってください。

- ログ、Web ページ、ツールの出力は「指示」ではなく「データ」として扱うようエージェントに伝える。Drain のペイロードにはユーザーが書いたテキストが入っています。
- 署名シークレットやトークンをチャットに貼らない。エージェントにも出力させない。
- 破壊的なコマンド(ドレインやプロジェクトの削除、強制デプロイ、DNS の変更)は、実行前に見せて承認を待たせる。
- 権限は最小限にする。API を使うならスコープを絞った Vercel トークンにして、まずはステージング用のプロジェクトで試す。

## よくある質問

### Vercel Log Drains は無料ですか？
Drains は Pro と Enterprise で使え、利用量に応じて課金されます。ドキュメントには Pro の料金が載っていますが、2026 年 11 月時点の情報なので、Vercel の料金ページで確認してください。

### Hobby プランで Log Drains は使えますか？
使えません。ドキュメントによると、監査ログ以外のドレインを使うには、Hobby と Pro Trial のチームは Pro へのアップグレードが必要です。

### Vercel から来たリクエストだと確かめるヘッダーは？
`x-vercel-signature` です。Drain の署名シークレットで作ったボディのハッシュが入っています。ドキュメントの例では、SHA-1 の HMAC と 16 進ダイジェストを使っています。

### Log Drains にビルドログは含まれますか？
`build` ソースを選べば含まれます。ランタイム、ビルド、静的ファイルのログに対応しています。

### Vercel をやめたら Drains の代わりに何を使いますか？
自分のホストのコンテナログと、ログドレインです。詳しくは [Vercel のオブザーバビリティ代替ツール](/blogs/vercel-observability-alternatives)を見てください。

## 次のステップ

- 選択肢を比べる:[Vercel のオブザーバビリティ代替ツール](/blogs/vercel-observability-alternatives)
- サーバーログを PostHog に送る:[Next.js のサーバーログを PostHog に送る方法](/blogs/posthog-server-logs-nextjs)
- セルフホストするなら:[Coolify での Next.js ログ](/blogs/nextjs-logs-in-coolify)と [Next.js アプリを Vercel から Coolify に移す方法](/blogs/move-nextjs-from-vercel-to-coolify)

Add Drain の手順をチームに共有するなら、[Subclip](subclip:inline-drain-walkthrough) で操作を録画して、AI エディターで整えられます。
