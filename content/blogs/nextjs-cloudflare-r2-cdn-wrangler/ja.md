---
title: Next.js の画像と静的アセットを Cloudflare R2 の独自ドメインから配信する方法(Wrangler 編)
seoTitle: Next.js の画像を Cloudflare R2 から配信する方法(Wrangler)
description: Cloudflare R2 バケットに独自ドメインを付け、wrangler でバージョン付きファイルをアップロードし、next/image で読み込む手順です。_next/static を CDN から配信する方法も紹介します。
category: デプロイ
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 独自ドメイン nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 カスタムドメイン, r2 cors 設定]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip ならプロダクトのデモ録画をそのまま編集できるので、デプロイや CDN の動作確認を短いクリップにしてチームに共有するのに便利です。
rankizzBlurb: Rankizz は、ガイド記事の検索順位や AI 検索での引用状況を追跡できます。こうした技術記事が拾われているかどうかを確認できます。
---

Next.js の画像や静的アセットは、Cloudflare R2 バケットから `cdn.example.com` のような自分のドメインで配信できます。必要なのは、公開バケット、カスタムドメイン、`next.config` の `images.remotePatterns`、そしてアップロード用の `wrangler` です。私は Coolify 上の Next.js アプリ 2 つでこの構成を使っています。1 つ目は画像だけ CDN に置く小さなサイト、2 つ目は `_next/static` のファイルまで R2 から配信しているアプリです。

この記事では両方のレベルを扱います。レベル 1 は、ほとんどのアプリに必要なシンプルな構成です。レベル 2 は `assetPrefix` を使う方法で、手間がかかる分、つまずきやすい点も増えます。用意するものは、DNS を Cloudflare で管理しているドメインの Cloudflare アカウント、Node.js、そして既存の Next.js アプリです。

![図:レベル1は画像です。wrangler r2 object put --remote がバージョン付きのファイル名と immutable のキャッシュヘッダーで R2 バケット my-bucket にアップロードし、独自ドメイン cdn.example.com で配信します。このホストは next/image の remotePatterns で許可します。--remote がないとファイルはローカルシミュレーターに入り、公開 URL は 404 になります。レベル2は assetPrefix を使った _next/static です。Docker ビルドがパス、SHA-256、MIME を書いたマニフェストを作り、releases/<release>/_next/static にアップロードし、バイト、MIME、CORS、キャッシュ HIT を検証してから、assetPrefix をリリースのプレフィックスにしたイメージを出します。検証に失敗するとデプロイも失敗し、古いバージョンが配信を続けます。古いリリースは削除しないので、ロールバックは再デプロイだけです。](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## 先に結論

1. バケットを作って、カスタムドメインを割り当てる。
2. `wrangler r2 object put ... --remote` で、バージョン付きのファイル名と immutable なキャッシュヘッダーを付けてアップロードする。
3. CDN のホストを `images.remotePatterns` に許可する。
4. `curl` で公開 URL を確認する。

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

いちばん多いミスは `--remote` の付け忘れです。ステップ 3 で説明します。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16(App Router) |
| Node.js | 22 以降 |
| Wrangler | v4、`npx` で実行 |
| ストレージ | Cloudflare R2、カスタムドメイン付きの公開バケット |
| ホスティング | Coolify(Railpack または Dockerfile) |
| プレースホルダー | `my-bucket`、`cdn.example.com`、`app.example.com`、`<ZONE_ID>` |

## レベル 1:公開バケットとカスタムドメイン

### 1. ログインしてバケットを作る

Wrangler はブラウザの OAuth でログインするので、手元のマシンに API トークンを置く必要はありません。

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` でアカウントが表示されれば OK です。`bucket list` に `my-bucket` が出てくるはずです。何も出ない場合は、別のアカウントにログインしています。

### 2. カスタムドメインを割り当てる

ドメインは、バケットと同じ Cloudflare アカウントのゾーンである必要があります。Cloudflare のドキュメントにはダッシュボードでの手順(バケット、Settings、Custom Domains、Add)が載っていますが、CLI でも同じことができます。

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` と `--zone-id` は必須です。wrangler のリファレンスによると、`--min-tls` を省略すると 1.0 になるので、私は明示的に 1.2 を指定しています。ダッシュボードでドメインのステータスが Active になるまで待ちましょう。Initializing のまま止まった場合は、ダッシュボードの Retry connection を試してください。

`r2.dev` の URL ではなく、カスタムドメインを使ってください。Cloudflare によると、`r2.dev` にはレート制限があり、開発用という位置づけです。また、WAF ルール、キャッシュ、アクセス制御が使えるのはカスタムドメインだけです。

### 3. `--remote` を付けてアップロードする

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` は重要です。私が wrangler v4 で試した限り、付けないとローカルのシミュレーターに書き込まれます。コマンドは成功したように見えますが、実際のバケットには何も届いていないので、公開 URL は 404 になります。wrangler のリファレンスには `--local` と `--remote` の両方が載っていますが、デフォルトがどちらかは書かれていません。なので、必ず `--remote` を付けて、404 が出たらこの症状だと思い出してください。

キャッシュを正しく保つために、次の 2 つを習慣にしておきましょう。

- ファイル名に `-20261118a` のようなバージョンを入れる。
- 1 年間の immutable な `Cache-Control` を付けて送る。

画像を差し替えたいときは、新しい名前でアップロードして、コード側のバージョンを更新します。ブラウザや Cloudflare が 1 年間キャッシュしているかもしれないファイルを、上書きするのは絶対にやめましょう。

### 4. curl で確認する

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

出力は次のような形になるはずです。

```text
200 image/webp <size>B
```

`404` が返ってきたら、アップロード先がシミュレーターだったか、キーが違っています。タイプが `application/octet-stream` なら、`--content-type` を付け忘れています。

カスタムドメインでは Cloudflare のキャッシュが使えますが、Cloudflare の説明では、デフォルトでキャッシュされるのは特定のファイルタイプだけです。自分のファイルがどうなるかは、`curl -sI` を 2 回実行して `cf-cache-status` ヘッダーを見れば分かります。

### 5. ブラウザの fetch 用に CORS を設定する

通常の `<img>` タグに CORS は不要です。必要なのは、フォント、`fetch()`、`crossorigin` 付きで読み込むものです。認証情報を使わない公開の静的ファイルなら、匿名の読み取り専用ルールで問題ありません。

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

アプリ自体の API 用 CORS とは分けて考えてください。バケットのルールが制御するのは、公開ファイルを誰が読めるかだけです。ブラウザから直接アップロードする場合は、署名付き URL と、`PUT` も許可するルールを使います。ただし、それを公開読み取りのルールとよく考えずに混ぜるのはやめましょう。

### 6. Next.js にホストを教える

`next/image` は、リストにないリモートホストを受け付けません。

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

URL は小さなヘルパーを 1 つ通して作ると、バージョンを 1 か所にまとめられます。

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

ホストを環境変数(`MY_CDN_URL`)から読む場合は、ブラウザで必要な値はビルド時に使える状態でなければならない点に注意してください。Coolify がビルド時の変数と実行時の変数をどう分けているかは、[Vercel から Coolify への移行メモ](/blogs/move-nextjs-from-vercel-to-coolify)にまとめています。

シンプルな構成はこれで完成です。ほとんどのアプリはここまでで十分です。

## レベル 2:`_next/static` を CDN から配信する

やるのは、アプリサーバーから静的ファイルのトラフィックを外したいなど、理由があるときだけにしましょう。Next.js は `assetPrefix` でこれに対応しています。ドキュメントによると、Next.js は `/_next/` から読み込む JS と CSS にこのプレフィックスを使います。そして、`.next/static/` の中身を、CDN 上の `_next/static/` として置く必要があります。`.next` のそれ以外はアップロードしないよう、ドキュメントに明記されています。

私は 2 つのアプリのうち、大きいほうでこれを運用しています。試行錯誤の末にたどり着いたルールを紹介します。

### リリースごとのプレフィックス付きパス

ファイルを `_next/static/...` に直接置くのではなく、ビルドごとに専用のプレフィックスの下にアップロードしています。

```text
releases/<release>/_next/static/chunks/<hash>.js
```

そして `assetPrefix` は `https://cdn.example.com/releases/<release>` に設定します。すべてのファイルは、MIME タイプと immutable のキャッシュヘッダー付きでアップロードします。アップローダーは古いリリースを削除しません。

こうしておくと、ロールバックがほぼ無料でできます。前のイメージを再デプロイするだけです。その HTML は自分のリリースのプレフィックスを指していて、そのファイルはまだ残っています。

### SHA-256 付きのマニフェスト

ビルド時に、すべてのファイルのパス、SHA-256、MIME タイプを並べたマニフェストを書き出します。アップローダーも検証スクリプトも、これを読みます。

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Docker ビルドの中で公開と検証をする

公開と検証のステップはビルドの中で実行します。そうすれば、アップロードに失敗したときはデプロイも失敗して、古いバージョンが動き続けます。私の Dockerfile では、ビルドのステップの中で動かしています。アップロードにはビルド時の認証情報が必要なので、ビルド専用の値として渡し、最終的なイメージには残さないようにしてください。

私の検証スクリプトは、公開されている実際のファイルを取得して、バイト列をマニフェストと照合し、MIME タイプと匿名 CORS を確認します。さらに、ウォームアップ後の Cloudflare キャッシュが HIT になることも条件にしています。バイト列と MIME タイプの確認部分を簡略化したものがこちらです。

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

成功したときの出力はこうなります。

```text
OK: <n> file(s)
```

キャッシュの HIT 確認は、もう 1 回リクエストして `cf-cache-status` を見ます。最初のリクエストが MISS になるかどうかはキャッシュルール次第なので、私はウォームアップ後のリクエストで HIT になることだけを条件にしています。

### 痛い目を見るルール

- **対応するアセットのアップロードが終わる前に、プレフィックスを切り替えないこと。** 本番の HTML がまだ存在しないプレフィックスを指していると、すべてのページが JS も CSS もなしで表示されます。リリースからプレフィックスを組み立て、アップロードして検証し、それからイメージを出荷してください。
- **実行時の環境変数の変更で、ビルド済みアプリの向き先が変わらないようにすること。** 私は CDN のプレフィックスを小さな JSON ファイルとしてイメージに焼き込み、起動スクリプトがそれを読むようにしています。環境変数が変わっても、古いビルドが別のリリースを指すことはありません。
- **Content-Security-Policy には、CDN のオリジンを正確に許可すること。** スクリプト、スタイル、フォント、接続のすべてが対象です。ワイルドカードではなく、`https://cdn.example.com` というオリジン全体を書いてください。
- **Web Worker はクロスオリジンでは読み込めません。** Worker のエントリースクリプトはアプリのオリジンに置く必要があります。webpack なら `output.workerPublicPath = '/_next/'` です。
- **`assetPrefix` は `public/` には効きません。** Next.js のドキュメントにもそう書かれています。`public/` のファイルには、`cdnAsset` のようなヘルパーを通すなどして、自分でプレフィックスを付ける必要があります。

## 想定外のケース

| 状況 | 何が起きるか | 対処 |
| --- | --- | --- |
| 同じ名前で画像を上書きした | ブラウザとエッジが最大 1 年間、古いコピーを持ち続ける | バージョン付きの新しい名前でアップロードする |
| `--remote` なしでアップロードした | ローカルのシミュレーターにしか入らず、公開 URL は 404 | `--remote` を付けてやり直す |
| アップロードが終わる前に新しいリリースをデプロイした | HTML が存在しないファイルを参照する | ロールアウトの前に、ビルドの中で公開と検証をする |
| 前のイメージにロールバックした | 古いリリースのプレフィックスが残っていれば動く | アップローダーで古いリリースを削除しない |
| CDN のオリジンに Worker スクリプトを置いた | ブラウザがクロスオリジンの Worker をブロックする | Worker はアプリのオリジンに置く |
| CSP に CDN のオリジンがない | スクリプトとフォントがブロックされる | 該当するディレクティブに正確なオリジンを追加する |
| `public/` のアセット | アプリのオリジンから配信されたまま | その URL には自分でプレフィックスを付ける |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `put` は成功したのに `curl` が 404 を返す | アップロード先がローカルのシミュレーターだった | `--remote` を付けて、もう一度アップロードする |
| `next/image` が未設定のホストについてエラーを出す | ホストかパスが `remotePatterns` にない | `protocol`、`hostname`、`pathname` を追加する |
| カスタムドメインが Initializing のまま止まる | DNS かゾーンの状態がまだ整っていない | ゾーンが同じアカウントにあるか確認して、Retry connection を試す |
| 表示されずにダウンロードされる。タイプが `application/octet-stream` | アップロード時に `--content-type` がなかった | 正しいタイプでアップロードし直す |
| フォントが CORS エラーで読み込めない | バケットに CORS ルールがない | アプリのオリジンを指定して `wrangler r2 bucket cors set` を実行する |
| デプロイ後にページのスタイルが崩れる | `assetPrefix` が未アップロードのファイルを指している | イメージをロールバックし、アップロードと検証をしてから再デプロイする |
| コンソールに `Refused to load the script` と出る | CSP に CDN のオリジンが含まれていない | `script-src`、`style-src`、`font-src` に正確なオリジンを追加する |
| Worker が起動しない | Worker の URL が CDN を指している | `workerPublicPath` をアプリのオリジンのパスに設定する |

## セキュリティ

アップロード用の認証情報は、自分のマシンか、ホストのシークレット設定にだけ置いてください。R2 のアクセスキーを、クライアントのコードや `NEXT_PUBLIC_` の変数、イメージの中に入れてはいけません。アセットを公開するビルドでは、Coolify でそのキーをビルド専用に設定して、1 つのバケットだけに限定した書き込み専用のトークンを使うのがおすすめです。公開バケットは誰でも見られます。知らない人に開かれて困るものはアップロードしないでください。`.env*` ファイルは、Docker のコンテキストにも `.next/standalone` にも入れないようにします。キーがログやチャットに載ってしまったら、ローテーションしてください。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝える。
- シークレットをチャットに貼らない。エージェントにも表示させない。
- 破壊的なコマンド(オブジェクトやバケットの削除、DNS の変更、強制デプロイ)は、必ず見せてもらい、承認するまで待たせる。
- 権限は最小限にする。スコープを絞った API トークンを使い、最初はステージング用のバケットで試す。

## よくある質問

### R2 で画像を配信するのに `assetPrefix` は必要ですか?

いいえ、必要ありません。`next/image` で画像を配信するだけなら、`images.remotePatterns` と、カスタムドメイン付きの公開バケットがあれば足ります。`assetPrefix` が必要なのは、`_next/static` のビルドファイルを配信するときだけです。

### `wrangler r2 object put` のあとに公開 URL が 404 になるのはなぜですか?

私が wrangler v4 で試した限りでは、`--remote` が付いていなかったために、コマンドがローカルのシミュレーターに書き込んでいました。`--remote` を付けて、もう一度アップロードしてください。

### `r2.dev` の URL を使ってもいいですか?

開発用だけにしてください。Cloudflare によると、r2.dev にはレート制限があり、WAF、キャッシュ、アクセス制御も使えません。本番ではカスタムドメインを使いましょう。

### `assetPrefix` は `public/` のファイルも CDN に移しますか?

いいえ。Next.js のドキュメントによると、`assetPrefix` は `public/` に影響しないので、CDN のプレフィックスは自分で付けます。

### CDN のプレフィックスを使ったリリースは、どうロールバックしますか?

前のイメージを再デプロイしてください。古いリリースのプレフィックスを削除していなければ、そのアセットはまだ CDN にあります。

## 次のステップ

サイトを Vercel から移すなら、まず[Next.js を Vercel から Coolify に移した手順](/blogs/move-nextjs-from-vercel-to-coolify)を読んでから、[ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)を設定して、壊れたリリースにトラフィックが流れないようにしましょう。結果を見せる短いデモを公開したいなら、[Subclip](subclip:inline-cdn-walkthrough) で操作を録画して、AI エディターでトリミングできます。同じアプリにエージェント向けのエンドポイントを置きたい場合は、[Next.js で自作の MCP サーバーを Coolify にデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify)をどうぞ。
