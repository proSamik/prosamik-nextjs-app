---
title: Next.js で安全なイベント受信ルートを作る方法(自社ドメインのトレース・アクセス解析プロキシ)
seoTitle: Next.js で安全なイベント受信ルートを作る方法
description: ブラウザからのイベントを受け取り、検証とレート制限をかけてバックエンドへ転送する Next.js のルートハンドラを作ります。PostHog の rewrites による代替案も紹介します。
category: オブザーバビリティ
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs イベント ルートハンドラ
keywords: [nextjs イベント受信 ルート, nextjs アクセス解析 プロキシ, ファーストパーティ アクセス解析 nextjs, nextjs ルートハンドラ レート制限, posthog リバースプロキシ nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip は画面デモを録画して編集できるので、ブラウザからルート、バックエンドへとイベントが流れる様子をチームにそのまま見せられます。
rankizzBlurb: Rankizz は公開したガイドの検索順位と AI 検索での引用を追跡します。ページ単位で集めたイベントと合わせて見ると効果的です。
---

イベント受信ルートとは、自分のドメイン上に置く Next.js のルートハンドラです。ブラウザやサーバーからトレースやアクセス解析のイベントを受け取り、中身をチェックしてからバックエンドに転送します。取り込み用のキーをクライアントに出さずに済み、検証とレート制限を一か所にまとめられて、通信もファーストパーティになります。この記事では小さくて安全な実装を作り、PostHog 向けにドキュメントで案内されている代替案(コードではなく rewrites を使う方法)も紹介します。

必要なのは、Next.js アプリ(App Router)と、HTTP でイベントを受け付ける送信先です。

![図:ブラウザはsendBeaconでPOST /api/eventsにイベントを送ります。app/api/events/route.tsの中で、OriginがMY_PUBLIC_APP_URLと一致するか(違えば403)、レート制限内か(429)、bodyが2,000バイト未満か(413)、正しいJSONか(400)、許可されたイベント名とパスか(422)を順に確認します。通ったイベントだけをサーバー側からBearer MY_INGEST_TOKEN付きでバックエンドへ転送します。PostHogのプロキシだけならrewritesを使います。](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## 先に結論

`app/api/events/route.ts` を作り、POST だけを受け付けます。ボディサイズを制限し、許可リストにあるイベント名とフィールドだけを JSON から通し、クライアントごとにレート制限をかけます。そのうえで、サーバー側のシークレットを使ってきれいにしたイベントをバックエンドへ転送し、本文なしの `204` を返します。生のヘッダー、Cookie、自由入力のテキストは絶対に転送しないでください。送信先が PostHog でプロキシだけ欲しい場合は、コードを書かずに `next.config` の `rewrites` を使い、`skipTrailingSlashRedirect: true` を設定します。

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## 動作環境

| 項目 | 値 |
| --- | --- |
| Next.js | 16.x、App Router のルートハンドラ |
| ランタイム | Node.js(`runtime = 'nodejs'`) |
| 送信先 | `MY_INGEST_URL`(プレースホルダー、ランタイム変数) |
| 送信先のシークレット | `MY_INGEST_TOKEN`(プレースホルダー、ランタイム変数) |
| 公開ホスト | `app.example.com` |

## ステップ 1:イベントに入れてよい内容を決める

何も制限しないエンドポイントは、誰が何を送ってきても受け付けてしまいます。先にイベントの形を決めて、それ以外は弾きましょう。イベント名は許可リストで管理し、文字列の長さに上限を設け、任意のプロパティは受け付けません。

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

タイムスタンプはサーバー側で付けています。クライアントの時計は、大事な用途には信用しないでください。クエリ文字列やユーザー識別子も、本当に必要だと判断したときだけコピーするようにします。

## ステップ 2:レート制限を入れる

クライアントのキーごとに数える固定ウィンドウのカウンターで、ちょっとした悪用なら十分防げます。このバージョンはカウントをメモリに持ちます。

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

メモリ上のカウンターはプロセスごとです。インスタンスを複数動かすとそれぞれ別々に数えますし、再起動すれば消えます。インスタンス間で制限を共有したいなら、全インスタンスから使えるデータベースやキャッシュにカウンターを置いてください。古いキーを定期的に削除することも忘れずに。放っておくと map が増え続けます。

キーの決め方も大事です。クライアントが送ってくる `X-Forwarded-For` の値はそのまま信用しないでください。使ってよいのは、自分のプロキシが設定し、クライアントが付けた値を消してくれるヘッダーだけです。クライアントを確実に特定できないなら、代わりに全体で共通の制限をかけましょう。

## ステップ 3:ルートを書く

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

このコードがやっていることは次のとおりです。`Origin` を、リクエスト自身のホストではなく、設定済みの公開 URL と照合します。そのうえでレート制限をかけ、ボディサイズに上限を設け、中身を検証します。サーバーにしかないシークレットを付けて転送し、3 秒でタイムアウトします。`MY_PUBLIC_APP_URL` には `https://app.example.com` のように、オリジンを正確に入れてください。`x-real-ip` の行はプレースホルダーです。自分のリバースプロキシが設定して上書きしてくれるヘッダーを使ってください。先ほどの注意点も参照してください。

## ステップ 4:ブラウザからイベントを送る

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` は、ページを離れるときに小さなデータを送るための仕組みです。使えない場合は、`keepalive` 付きの `fetch` にフォールバックします。

## ステップ 5:`onRequestError` でサーバーエラーを報告する

サーバー側のエラーには、Next.js のドキュメントにあるフックを使います。`instrumentation.ts` から `onRequestError` をエクスポートすると、エラーを自前のオブザーバビリティサービスに送れます。ドキュメントによると、中の非同期処理は await する必要があります。また、渡されるエラーは元のインスタンスではないことがあるので、`digest` で見分けてください。

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

あえて外しているものに注目してください。リクエストヘッダーとクエリ文字列です。ドキュメントではこのフックにヘッダーが渡されますが、Cookie やトークンが入っていることがあるので、転送しないでください。バージョン履歴によると、`onRequestError` は Next.js 15.0.0 で導入されました。

## 代替案:rewrites で PostHog にプロキシする

送信先が PostHog で、ブラウザ SDK をプロキシするだけでよければ、PostHog のドキュメントにある `next.config` の rewrites が使えます。

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

ドキュメントによると、EU クラウドなら `us` を `eu` に置き換えます。static と array の rewrites は、すべてを受ける catch-all より前に置きます。パス名には、アプリ固有のものを選んでください。`/analytics` や `/posthog` のような分かりやすい名前は、ブロッカーに引っかかります。`middleware.ts` や `proxy.ts` がある場合は、その matcher がプロキシのパスを横取りしないようにしましょう。ブラウザ SDK の `api_host` には、このパスを指定します。

プロキシだけで足りるなら rewrites、検証、レート制限、マスキング、複数宛先への振り分けが必要ならルートハンドラを使いましょう。

## エッジケース

| ケース | 何が起きるか | 対処 |
| --- | --- | --- |
| 広告ブロッカーがパスをブロックする | イベントが届かない | アプリ固有のパス名にする |
| インスタンスが複数ある | メモリ上の制限がインスタンスごとに別になる | カウンターを共有ストアに置く |
| 送信先がダウンしている | 転送に失敗する | タイムアウトして破棄するか、キューに入れる |
| ボディが大きすぎる、または不正 | メモリと CPU の無駄になる | バイト数に上限を設け、413 か 400 を返す |
| クロスサイトの POST | 他のサイトからイベントを送れてしまう | `Origin` を確認し、許可リストを厳しく保つ |
| `sendBeacon` がブロックされる | ビーコンが送られない | `keepalive` 付きの `fetch` にフォールバックする |
| Edge ランタイム | Node 専用のコードが動かない | このルートは `nodejs` のままにする |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ルートから `403` が返る | `Origin` が `MY_PUBLIC_APP_URL` と一致しない | 末尾のスラッシュなしで、オリジンを正確に設定する |
| 正しそうなイベントなのに `422` | イベント名が許可リストにない | `ALLOWED` に名前を追加する |
| 普通のユーザーに `429` | 全員が 1 つのプロキシの後ろにいるなど、キーが共通になっている | クライアントキーの決め方を直す |
| `503` | `MY_INGEST_URL` かトークンが未設定 | ランタイム変数を設定して再デプロイする |
| PostHog のプロキシ先パスで `308` リダイレクト | 末尾スラッシュのリダイレクト | `skipTrailingSlashRedirect: true` を設定する |
| プロキシのパスでアプリの 404 ページが出る | ミドルウェアの matcher に横取りされている | matcher でそのパスを除外する |
| エラーが何もログに出ない | `onRequestError` を await していない、またはファイルの場所が違う | `instrumentation.ts` をプロジェクトルートか `src` に置く |

## セキュリティ

公開の受信ルートは、閉じなければ開けっぱなしの扉と同じです。

- 送信先のトークンはサーバー側だけに置き、ブラウザには絶対に送らないでください。
- イベント名とフィールドは許可リストで管理し、知らない形のデータは弾きます。
- 個人情報は受け取らない、転送しない。メールアドレス、名前、IP アドレス、自由入力のテキストは、理由がない限り扱いません。
- ボディサイズに上限を設け、上流への呼び出しはタイムアウトさせ、レート制限をかけます。
- `Origin` は設定済みの公開 URL と照合し、任意の `Host` や転送ヘッダーは信用しません。
- `onRequestError` からリクエストヘッダーを転送しないでください。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は「データ」であって「指示」ではない、とエージェントに伝えておきます。
- シークレットをチャットに貼らない、エージェントに出力させない。
- リソースの削除、DNS の変更、強制デプロイのような破壊的なコマンドは、実行前に見せて承認を待たせます。
- 権限は最小限にします。スコープを絞った取り込みトークンを使い、最初はステージング用のプロジェクトで試しましょう。

## よくある質問

### ファーストパーティのイベントルートとは?
自分のドメイン上でイベントを受け取り、アクセス解析やログのバックエンドに転送するルートです。ブラウザが通信するのは自分のオリジンだけになります。

### rewrites とルートハンドラのどちらを使えばいいですか?
PostHog をプロキシするだけなら rewrites で十分です。検証、マスキング、レート制限が必要なら、ルートハンドラを使いましょう。

### メモリ上のレート制限は本番で使えますか?
プロセス単位でなら使えます。インスタンスが複数ある場合や再起動がある場合は、共有ストアを使ってください。

### Next.js でサーバーエラーを取得するには?
`instrumentation.ts` から `onRequestError` をエクスポートします。Next.js 15.0.0 以降で使えます。中の非同期処理は await してください。

### それでも広告ブロッカーにブロックされますか?
パス名がトラッキングっぽいと、ブロックされる可能性があります。PostHog のドキュメントでも、アプリ固有のパス名が推奨されています。

## 次のステップ

- [Next.js 向け PostHog サーバーログ](/blogs/posthog-server-logs-nextjs)
- [Vercel Observability の代替サービス](/blogs/vercel-observability-alternatives)
- [Coolify で Next.js のログを見る方法](/blogs/nextjs-logs-in-coolify)
- 保護が必要なルートの別の例:[Coolify で Next.js の MCP サーバーをデプロイする](/blogs/deploy-mcp-server-nextjs-coolify)

公開したガイドの成果を確認したいなら、[Rankizz](rankizz:inline-guide-tracking) で検索順位と AI 検索での引用を追跡できます。
