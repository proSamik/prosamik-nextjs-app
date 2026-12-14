---
title: Next.js アプリに自前の MCP サーバーを入れて Coolify にデプロイする方法
seoTitle: Next.js の MCP サーバーを Coolify にデプロイする方法
description: Next.js のルートハンドラーにステートレスで OAuth 保護つきの MCP エンドポイントを追加し、Coolify にデプロイして curl で確認、Claude Code や Codex につなぐまでの手順です。
category: デプロイ
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: MCP サーバー デプロイ
keywords: [MCP サーバー Next.js, リモート MCP サーバー, Streamable HTTP MCP, MCP OAuth, Coolify MCP サーバー, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip は操作デモを録画して編集できるので、エージェントが新しい MCP ツールを呼ぶ様子を短いクリップにして見せるのに向いています。
rankizzBlurb: Rankizz は SEO と AI 検索のワークスペースで、独自の REST API と MCP サーバーも公開しています。プロダクトがエージェント向けにツールを出している実例です。
---

既存の Next.js アプリの中に、リモート MCP サーバーを動かせます。ルートハンドラーを 1 つ作り、ステートレスで、POST のみ、前段に OAuth を置く構成です。私は Coolify 上の小さな Next.js 16 サイトでこれを動かしています。この記事では、ルートの形、その周りのチェック、デプロイ方法、そして Claude Code や Codex に追加する前に `curl` で確認する方法を紹介します。

必要なものは、Next.js アプリ、Postgres データベース、自分で管理できる OAuth プロバイダー（私は Better Auth の OAuth プロバイダーと MCP プラグインを使っています）、そしてドメインつきの Coolify サーバーです。以前の MCP 記事（[macOS](/blogs/macos-mcp-server-computer-use)、[Windows](/blogs/windows-mcp-server-for-mac-utm-vm)、[Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)）はローカルで動かす MCP サーバーでした。今回はもう一つのタイプ、公開 HTTPS エンドポイントです。

![図:Claude Code または Codex が tools/list の POST を HTTPS で Coolify のプロキシ (Traefik) に送り、プロキシはステートレスなルートハンドラー POST /api/mcp に渡します。リクエストは順に3つのチェックを通ります。Origin が MY_PUBLIC_APP_URL と一致しなければ 403 Forbidden、Postgres の時間枠で数えるレート制限を超えれば 429、bearer トークンが無効なら WWW-Authenticate 付きの 401 です。すべて通ったときだけ createMcpHandler がツールを実行します。補足として、/.well-known/* の OAuth ディスカバリーはプロキシを素通りし書き換えられません。401 は OAuth ログイン (Claude Code では /mcp) のきっかけになり、ヘルスチェックは /api/mcp ではなく 200 を返す GET /api/health を使います。](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## 先に結論

1. `app/api/mcp/route.ts` を作り、`runtime = 'nodejs'`、`dynamic = 'force-dynamic'` を設定して、`POST` だけをエクスポートします。
2. bearer トークンを必須にします。トークンがなければ `WWW-Authenticate` つきで `401` を返します。
3. `Origin` は、設定済みの公開 URL と比較します。`Host` や `X-Forwarded-*` とは比較しないでください。
4. OAuth のディスカバリーは `/.well-known/` 配下で提供し、プロキシが触らないようにします。
5. Coolify にデプロイします。シークレットは実行時の変数にして、次のコマンドで確認します。

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

期待する結果は、`HTTP/2 401` と `www-authenticate: Bearer ...` ヘッダーです。これでルーティング、プロキシ、認証がすべて動いていると分かります。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16、App Router |
| Node.js | 22 以降 |
| MCP SDK | 公式 TypeScript SDK（`@modelcontextprotocol/server`、v2 系） |
| 認証 | bearer トークンの OAuth、ディスカバリーは `/.well-known/` 配下 |
| データベース | Postgres（Coolify の別リソース） |
| ホスト | Traefik 構成の Coolify、ビルドパックは Railpack か Dockerfile |
| プレースホルダー | `app.example.com`、`MY_DB_URL`、`MY_AUTH_SECRET`、`MY_PUBLIC_APP_URL` |

## 1. ルート

私のエンドポイントは `POST /api/mcp` のルートハンドラーです。ステートレスなので、インスタンス間で共有するセッションストアはありません。マウントするのは `POST` だけなので、普通の `GET` は Next.js が 405 を返します。

SDK は今ではパッケージが分かれています。執筆時点では、SDK のリポジトリがサーバー用に `@modelcontextprotocol/server` を挙げていて、ドキュメントには `createMcpHandler` というウェブ標準のハンドラーヘルパーがあります。リクエストごとに新しい `McpServer` を返すファクトリーを受け取る形です。これらの名前は SDK のドキュメントで確認しました。ただ、このヘルパーのオプションを全部確認したわけではなく、SDK の v2 ドキュメントも変わるかもしれません。インストールしたバージョンに合わせて [SDK のサービング用ドキュメント](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html)を見てください。古い `@modelcontextprotocol/sdk` パッケージを使っている場合は、トランスポートの設定が違います。

骨組みは次のとおりです。SDK の呼び出しはドキュメントどおりです。その周りのつなぎ込みは私が書いたもので、TODO の部分は使う認証ライブラリによって変わります。

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

`handler(request)` の部分は、動作確認が必要なところです。私が読んだドキュメントでは、ウェブ標準ランタイム向けにハンドラーがデフォルトエクスポートになっています。Next.js のルートハンドラーも `Request` を受け取って `Response` を返すので噛み合うはずですが、この記事のためにこの骨組みを最初から最後まで動かしたわけではありません。下の `curl` で確かめてください。

返すステータスコードは次のとおりです。すべて `Cache-Control: private, no-store` と `Vary: Authorization, Origin` つきで返します。

| ステータス | いつ返すか |
| --- | --- |
| `401` | トークンがない、または無効。`WWW-Authenticate: Bearer error="invalid_token"` を付ける |
| `403` | `Origin` ヘッダーが許可されていない |
| `429` | レート制限に達した |
| `503` | 必須の設定がない。本文は汎用的なものにする |

エラーの本文は汎用的なものにしておきます。スタックトレース、テーブル名、環境変数名は絶対に入れないでください。

## 2. Origin チェック

HTTP 越しの MCP エンドポイントでは `Origin` を検証すべきです。そうしないと、被害者のブラウザで開いたウェブページからエンドポイントを呼ばれる可能性があります。プロキシの裏では、ここに落とし穴があります。コンテナの中で見える `Host` と `X-Forwarded-*` はプロキシ区間のものですし、クライアント側で設定できることも多いです。これらのヘッダーから許可する origin を組み立てると、攻撃者が許可範囲を広げられてしまいます。

そこで、設定済みの公開 URL ひとつと比較しています。設定がなければ、厳密な同一オリジンチェックにフォールバックします。

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

ここは判断が 2 つあります。1 つ目は、`Origin` がないリクエストを通していることです。CLI クライアントは送ってこないからで、そちらは bearer トークンで守ります。2 つ目は、私の実際のコードは公開 URL が未設定のとき明示的な同一オリジンのフォールバックをしますが、上のコードはもっと厳しく、単純に拒否することです。合うほうを選んでください。ただし、許可する origin をリクエストヘッダーから読むのだけはやめてください。

この公開 URL は、認証ライブラリがベース URL として使うものと同じにしてください。食い違うと、片方の issuer 向けに発行したトークンがもう片方の検証で落ちます。

## 3. Postgres でレート制限

メモリ上のカウンターは、インスタンスが 2 つになったり再デプロイしたりした途端に破綻します。そこで固定ウィンドウのカウンターを Postgres に保存して、全インスタンスが同じ数字を見るようにしています。期限切れのウィンドウは `FOR UPDATE SKIP LOCKED` を使って、手の空いたときに削除します。これならクリーンアップがリクエストをブロックしません。認証なしのトラフィックは、悪用が最も安上がりなので、認証ありより厳しい制限をかけます。

テーブルの形は単純です。キー（トークンか IP のバケット）、ウィンドウの開始時刻、カウントの 3 つです。1 つの文でインクリメントして上限と比べ、超えていたら `429` を返します。匿名トラフィックでは、トークン検証より前にこのチェックを置いてください。不正なトークンを大量に送りつけられても、認証コードまで届かなくなります。

## 4. `/.well-known` 配下の OAuth ディスカバリー

MCP クライアントは、ホストの `/.well-known/...` からメタデータを取得してログイン方法を調べます。私のアプリでは、`/.well-known/` 配下のキャッチオールルートが認証ハンドラーに転送し、ハンドラーが想定する issuer とリソースのパスを厳密に検証しています。

Coolify のプロキシは Traefik です。アプリの前段にあるものが `/.well-known/*` を横取りしたり書き換えたりしてはいけません。リダイレクトルールや、すべてに静的レスポンスを返す設定、広いパスにマッチするミドルウェアがあるなら、このプレフィックスを除外してください。Next.js の `proxy` やミドルウェアのファイルでも、matcher がここを拾わないようにします。

外から確認します。

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

HTML ではなく JSON が返ってくるはずです。サーバーが公開する正確なパスは、認証ライブラリと MCP 仕様のリビジョンで変わるので、プロバイダーのドキュメントで確認してください。

## 5. ネイティブクライアント向けの動的クライアント登録

Claude Code と Codex は、動的クライアント登録で自分自身を登録し、`http://127.0.0.1:<port>/callback` のようなループバックのリダイレクト URI を使います。OAuth ライブラリによっては、アプリケーションタイプがはっきりしないと登録を拒否します。そこで、リダイレクト URI がループバックならネイティブアプリと推定するロジックを足し、登録が通るようにして、そのユニットテストも書きました。CLI クライアントの登録が invalid-request 系のエラーで失敗するなら、まずここを見てください。

許可する範囲は狭く保ってください。ループバックのリダイレクトはネイティブクライアントなら問題ありません。クライアントを動かすために、任意の `https` リダイレクトまで検証を緩めてはいけません。

## 6. アクセスログ

ツールの利用を記録する `mcp_access_logs` テーブルを持っています。どのツールが使われているか、誰がエンドポイントを叩いているか、の 2 つが分かります。保存するのはツール名、ステータスコード、所要時間です。ツールの引数とトークンは保存しないでください。どちらも個人情報を含みうるからです。

## 7. Coolify にデプロイ

1. **変数。** `MY_DB_URL`、`MY_AUTH_SECRET`、`MY_PUBLIC_APP_URL` を Coolify の実行時変数として設定します。ビルドで本当に必要でない限り、シークレットには「Available at Buildtime」にチェックを入れないでください。ビルド時に必要なのは `NEXT_PUBLIC_*` の値だけです。
2. **ドメインと HTTPS。** Coolify で `app.example.com` をアプリケーションに割り当て、証明書を発行させます。`MY_PUBLIC_APP_URL` は、ちょうど `https://app.example.com` にします。
3. **マイグレーション。** Coolify は Vercel の `vercel-build` を実行しません。マイグレーションは自分で、Docker ビルドの中かデプロイのステップとして実行し、新しいコードが起動する前にログ用テーブルとレート制限用テーブルが存在するようにします。
4. **ヘルスチェック。** `200 {"status":"ok"}` を返す公開の `GET /api/health` を追加します。Coolify のヘルスチェックはコンテナの中で `curl` か `wget` を使って動くので、イメージにどちらかが必要です。詳しくは[ヘルスチェックの記事](/blogs/coolify-healthcheck-nextjs-docker-railpack)を見てください。
5. **ヘルスチェックと認証ルート。** ヘルスチェックを `/api/mcp` に向けてはいけません。`401` か `405` が返り、デプロイが unhealthy 扱いになります。認証なしの別ルートにしておけば、生存確認と認証を切り離せます。
6. **ログ。** Coolify のアプリケーションログを使います。Vercel のオブザーバビリティがない分、頼りになるのはアクセステーブルと Coolify のログです。

同じアプリで定期ジョブを動かす場合も、やり方は同じです。[Next.js の Coolify cron ジョブ](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)で紹介しています。

## 8. curl でテスト

認証なしの POST です。

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

期待する結果は次のとおりです。

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

不正な origin の場合です。

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

期待する結果は `403` です。`/api/mcp` への普通の `GET` は、`POST` しかマウントしていないので `405` になるはずです。

最初の呼び出しで Traefik の 404 や HTML ページが返るなら、ルーティングが間違っています。503 なら、必須の変数が実行時に抜けています。

## 9. Claude Code と Codex に追加

Claude Code は、現在のドキュメントによると次のとおりです。

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

そのあと Claude Code の中で `/mcp` を実行し、ブラウザでログインします。Claude Code は `401` を「認証が必要」と受け取ります。セクション 1 の `401` が大事なのはこのためです。代わりに `Authorization` ヘッダーを渡すと、Claude Code はそれを認証情報として使い、OAuth にはフォールバックしません。OAuth を使うなら、ヘッダーは付けないでください。シェルからなら、ドキュメントには `claude mcp login <name>` も載っています。

Codex は、そのドキュメントによると次のとおりです。

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

`~/.codex/config.toml` に書く場合は、こうなります。

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex は HTTP サーバーに対して、デフォルトで OAuth を使います。フラグや設定キーはリリースごとに変わるので、拒否されたら `codex mcp --help` を確認してください。

[Rankizz](rankizz:inline-mcp-example) は、このパターンをプロダクトで実践している実例です。REST API と MCP サーバーの両方を公開していて、エージェントがツールとして呼び出せます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| デプロイが unhealthy になるが、サイトは動く | UI のヘルスチェック用の `curl` か `wget` がイメージにない | どちらかを入れる。入れるまではチェックを無効にする |
| ヘルスチェックが 401 か 405 を返す | チェックの向き先が `/api/mcp` | 別の `GET /api/health` を使う |
| クライアントが認証を見つけられないと言う | `/.well-known/*` が横取りまたは書き換えられている | プロキシのルールとミドルウェアの matcher からこのプレフィックスを除外する |
| トークンは有効なのに常に 401 | 公開 URL が認証ライブラリのベース URL と違う | どちらも、公開している `https` の URL とぴったり同じにする |
| ブラウザ系クライアントで `403` | クライアントの origin が設定した URL と違う | 許可したい origin だけを許可し、ヘッダーから導かない |
| CLI クライアントが登録に失敗する | ループバックのリダイレクトでアプリケーションタイプが推定されない | ループバックのリダイレクト URI ではネイティブタイプと推定する |
| 全部の呼び出しで `503` | 必須の実行時変数がない | Coolify で設定して再デプロイする |
| デプロイのたびにレート制限がリセットされる | カウンターがメモリ上にある | ウィンドウを Postgres に保存する |
| レスポンスが CDN やブラウザにキャッシュされる | キャッシュ用ヘッダーがない | `Cache-Control: private, no-store` と `Vary` を送る |

## セキュリティ

`MY_AUTH_SECRET` と `MY_DB_URL` は実行時変数だけに設定し、リポジトリ、イメージのレイヤー、クライアントコードには絶対に入れないでください。データベースのロールには、アプリに必要な権限だけを与えます。ツールの引数は信頼できない入力として扱い、各ツールは狭い機能にとどめてください。つながったエージェントは、公開したものを何でも呼ぶからです。エラーは汎用的なものを返し、ログに残すのはツール名とステータスコードまでで、ペイロードやトークンは残しません。OAuth のスコープは小さくし、どこでも HTTPS を必須にします。誰を許可するかの判断に `Host` や `X-Forwarded-*` を信用してはいけません。

## AI エージェントに任せるなら

- ログ、ウェブページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝えます。
- シークレットをチャットに貼らないでください。エージェントにも表示させないでください。
- 破壊的なコマンド（テーブルの削除、ボリュームの削除、DNS の変更、強制デプロイ）は、実行前に見せて、あなたの承認を待たせます。
- 権限は最小限にします。スコープを絞った API トークンを使い、まずはステージング用のプロジェクトで試します。

## よくある質問

### リモート MCP サーバーにセッションは必要ですか？

必要ありません。各 POST を単独で処理するステートレスなサーバーで、サーバー側に会話の状態を持たなくてよいツールなら十分動きます。セッションストアなしで、複数インスタンスにもスケールできます。

### なぜ `WWW-Authenticate` つきで 401 を返すのですか？

Claude Code のようなクライアントは、`401` を OAuth を始める合図と受け取ります。ヘッダーで、認証方式と、トークンがなかったか無効だったかを伝えます。

### 許可する origin を `Host` ヘッダーから作ってはいけないのはなぜですか？

プロキシの裏では、`Host` と `X-Forwarded-*` は呼び出し側が設定できたり、内部の区間の値になっていたりします。代わりに、設定済みの公開 URL ひとつと比較してください。

### レート制限はどこに置くべきですか？

Postgres のような共有ストアです。メモリ上のカウンターだと、インスタンスごとに別々の制限になり、デプロイのたびにリセットされます。

### ヘルスチェックから MCP ルートを呼んでもいいですか？

いいえ。認証なしの別ルート `GET /api/health` を使ってください。そうすれば、MCP ルートの `401` がデプロイ失敗と取り違えられません。

## 次のステップ

まず[ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)を整えてください。そのあと、ビルド時変数と実行時変数のルールが載っている[Vercel から Coolify に移行した話](/blogs/move-nextjs-from-vercel-to-coolify)を読むのがおすすめです。エージェントがツールを呼ぶ様子を短いデモにしたいなら、[Subclip](subclip:inline-mcp-demo) で録画して編集できます。MCP のローカルマシン側については、[Windows テスト自動化のための UTM MCP サーバー](/blogs/utm-mcp-server-windows-test-automation)と [VNC と RDP の違い](/blogs/vnc-vs-rdp)を見てください。
