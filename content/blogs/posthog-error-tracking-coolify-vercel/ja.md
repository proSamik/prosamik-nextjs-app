---
title: Next.js のエラー追跡に PostHog を使う方法(Coolify・Vercel 対応)
seoTitle: PostHog で Next.js のエラー追跡|Coolify・Vercel 対応
description: PostHog を Sentry の代わりに使って、Coolify や Vercel 上の Next.js のエラーを集める方法です。クライアントとサーバーの例外収集、自ドメイン経由のプロキシ、コストの抑え方まで解説します。
category: オブザーバビリティ
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog エラー追跡 nextjs
keywords: [posthog エラートラッキング, posthog sentry 代替, posthog リバースプロキシ nextjs, posthog mcp, nextjs エラー監視 coolify, posthog 広告ブロッカー プロキシ]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip は画面のデモを録画して編集できるので、PostHog に最初の例外が届く様子をチームメイトに見せる動画も作れます。
rankizzBlurb: Rankizz は公開した記事の検索順位や AI 検索での引用を追跡します。ここで扱うエラー追跡とは別の指標です。
---

PostHog は、Coolify でも Vercel でも動く Next.js アプリのエラートラッカーとして使えます。すでにアクセス解析で入れている人も多いと思いますが、そうすれば例外が、いつも見ているイベントやユーザーのすぐ隣に並びます。この記事では、クライアントとサーバーのエラー収集、広告ブロッカーにデータを落とされないよう PostHog を自分のドメイン経由にする方法、そして事前に考えておきたいコストの目安を紹介します。

サーバーログの送信については触れません。そちらは [Next.js のサーバーログを PostHog に送る方法](/blogs/posthog-server-logs-nextjs)をどうぞ。

![図:CoolifyまたはVercel上のNext.jsアプリでは、ブラウザがposthog-jsでエラーとイベントを自分のドメインの/yourpathに送り、next.configのrewritesがそれをPostHogへ転送します。そのため広告ブロッカーに落とされません。サーバー側の例外はinstrumentation.tsのonRequestErrorで送ります。PostHogのError trackingは例外をイベントやユーザーの隣に並べ、AIエージェントはPostHog MCPサーバー経由で問い合わせられます。請求上限を設定すればコストも小さく抑えられます。](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## 先に結論

`posthog-js` をインストールし、`instrumentation-client.ts` で `capture_exceptions: true` を付けて初期化します。`error.tsx` と `global-error.tsx` では `posthog.captureException(error)` を呼び、サーバー側のエラーは PostHog の Next.js ガイドにあるサーバーフックで拾います。ブラウザが自分のドメインのパスと通信するように、`next.config` に rewrite を追加します。収集するのはエラーと、少数のキーイベントだけにして、課金の上限も設定しておきましょう。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | `instrumentation-client.ts` を使うには 15.3 以降(ここでは 16.x) |
| ホスト | Coolify または Vercel(どちらも同じコード) |
| SDK | `posthog-js`、`posthog-node`、`@posthog/next`(PostHog のガイドに従う) |
| 環境変数 | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`、`NEXT_PUBLIC_POSTHOG_HOST` |
| 確認したドキュメント | PostHog のエラートラッキングとプロキシのドキュメント(2026年11月時点) |

## 私の使い方

私は PostHog をエラー追跡だけに使っています。成功ログは要らないので送っていません。イベントも、サインアップや大事な 1、2 ステップのような重要な操作に絞っていて、クリックを片っ端から記録することはしません。こうしておくとデータ量が増えず、請求も小さく済みます。

PostHog はプロダクトデータの置き場としても使えて、MCP サーバー経由で問い合わせることもできます。そのため、エラー監視は Sentry の代わりに、要件が軽めなら Vercel の drain や Coolify 側のログ転送の代わりにもなります。選択肢の比較は [Vercel のオブザーバビリティ代替案](/blogs/vercel-observability-alternatives)と [New Relic と Sentry の比較](/blogs/new-relic-vs-sentry-nextjs-coolify)で書いています。

## ステップ 1:クライアントのエラーを拾う

PostHog の Next.js エラートラッキングガイドに沿って、2 つの公開変数を `.env.local` とホストの設定に入れます。Coolify では、`NEXT_PUBLIC_*` の値をビルド時に使える設定にしてください。ブラウザ用のバンドルに埋め込まれるからです。

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

エラーバウンダリは、autocapture より先にエラーを捕まえてしまいます。そのため、各バウンダリの中で自分で送ります。

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

わざとエラーを起こすと、少し待てば PostHog の Error tracking に例外が表示されるはずです。

## ステップ 2:サーバーのエラーを拾う

PostHog のガイドでは、`@posthog/next` と `posthog-node` をインストールします。`NEXT_RUNTIME` が `nodejs` のときだけ `enableExceptionAutocapture` を付けた Node クライアントを作り(Edge ランタイムはプロセスのリスナーを登録できません)、`instrumentation.ts` から `createOnRequestError` 由来の `onRequestError` を export します。このフックは Server Components、Route Handlers、Server Actions をカバーします。パッケージのバージョンは変わるので、コードはガイドの最新版を見てください。

ガイドが挙げている抜け穴が 2 つあります。`proxy.ts` や Node ミドルウェア内のエラーは `onRequestError` に拾われません。`after()` コールバックの中のエラーも同じです。

読めるスタックトレースが欲しいなら、ソースマップをアップロードします。PostHog に別のドキュメントがありますが、この手順は試していません。ビルド専用の個人 API キーで足りるので、実行時のコンテナには入れないでください。

## 自分のドメインでリバースプロキシを立てる

PostHog のプロキシのドキュメントでは、広告ブロッカーにイベントやエラーのデータを止められないように、また別の API ホスト名を経由しないように、自分のドメイン経由で ingestion を提供することを勧めています。Next.js では `next.config` の `rewrites` を使います。

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

そのうえで SDK をこのパスに向け、UI のホストは本物のまま残します。

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

ドキュメントが注意を促している点は次のとおりです。

- `yourpath` は、自分のアプリ固有の名前に置き換えてください。`/analytics` や `/tracking` のようなありがちな名前はブロックされます。
- static と array のルールは、必ず catch-all より前に置きます。rewrite は上から順に評価されます。
- EU Cloud の場合は、3 つの destination すべての `us` を `eu` に変え、`ui_host` は `https://eu.posthog.com` にします。リージョンが食い違うと 401 エラーや "No project token provided." が出ることがあります。
- PostHog の API パスは末尾がスラッシュです。`skipTrailingSlashRedirect: true` がないと、Next.js が 308 リダイレクトを返して通信が 1 往復増えます。この設定によって、通常のページが末尾スラッシュの有無どちらでもアクセスできるようになる場合があるので、canonical タグを使うか、サイトマップの URL 形式を 1 つに統一してください。
- `middleware.ts` や `proxy.ts` がある場合は、そのマッチャーからプロキシのパスを除外してください。そうしないと送信リクエストがリダイレクトされます。
- `next.config` を変更したら、開発サーバーを再起動します。
- PostHog への通信がすべて自分のサーバーを通るようになります。いちばん大きいのはセッションレコーディングです。Vercel では Fast Data Transfer と Edge Requests に加算され、Coolify では自分の帯域と CPU を使います。
- デフォルトでは、Cookie を含むヘッダーがそのまま転送されます。ドキュメントには、それを取り除く方法や `persistence: 'localStorage'` を使う方法が載っています。
- 自前でホストしたプロキシは、PostHog のサポートではトラブルシューティングしてもらえません。Netlify や Heroku など一部のプラットフォームはヘッダーを書き換えて rewrite を壊す、とドキュメントにありますが、Vercel や Coolify ではそうした話ではありません。

転送する前に検証やレート制限をしたいなら、代わりに route handler を使います。[Next.js で安全なイベント受信ルートを作る方法](/blogs/nextjs-trace-events-route)を参考にしてください。

## エラーだけにするか、イベントも入れるか

最初はエラーだけにするのがいちばん安上がりです。イベントは、答えを知りたい疑問ができてから、重要な操作の分だけ足せば十分です。イベントの種類を増やすほど課金対象のデータ量が増えますし、autocapture したクリックのデータは、たいていのアプリで誰も見ません。

| 選択肢 | 向いている用途 | コストへの影響 |
| --- | --- | --- |
| エラーのみ | バグ修正、Sentry の代わり | いちばん安い |
| エラー + 重要イベント | サインアップ、決済、アクティベーションの 1 ステップ | 低く、予測しやすい |
| autocapture 全部 | 探索 | いちばん高い |

## MCP とデータウェアハウスの話

PostHog は `https://mcp.posthog.com/mcp` で MCP サーバーを公開しています。ドキュメントによると、AI エージェントは HogQL でデータを問い合わせたり、発生回数と影響ユーザー数でエラーの上位を並べたり、最近のクラッシュのスタックトレースを取ってきたり、issue のステータスを更新したりできます。つまり、エラーとプロダクトデータが 1 か所にまとまっていて、エージェントが両方に質問できる状態です。MCP のツールには内部で LLM を使うものがあり、AI の利用料として課金される場合があります。導入する前にドキュメントを読んでください。

## コスト面のデメリット

PostHog はずっと無料というわけではありません。私の経験では、無料枠を超えると一気に高くなります。現在の無料枠は料金ページで確認していないので、自分で見てください。コストを抑えるには次のようにします。

- 成功ではなく、エラーだけを収集する。
- ブラウザ拡張機能やボット由来のような、ノイズになるエラーはフィルタする。
- PostHog に課金の上限を設定して、バグでループしても請求が膨らまないようにする。
- 必要なとき以外はレコーディングをオフにしておく。

## エッジケース

| 状況 | 挙動 | 対処 |
| --- | --- | --- |
| 広告ブロッカー | PostHog への直接リクエストが落とされる | 自分のドメイン経由でプロキシする |
| Edge ランタイムのルート | Node 専用の autocapture が使えない | 手動で送る |
| Vercel と Coolify で同じコード | どちらでも動く | それぞれにビルド時の変数を設定する |
| `after()` の中のエラー | `onRequestError` には見えない | コールバックの中で自分で送る |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 401 または "No project token provided" | rewrite とプロジェクトのリージョンが一致していない | `eu` か `us` のどちらかに統一する |
| 送信リクエストが 308 でリダイレクトされる | `skipTrailingSlashRedirect` がない | 追加する |
| プロキシにしたらデータが届かない | ミドルウェアのマッチャーがパスを横取りしている | マッチャーでそのパスを除外する |
| 設定を変えても反映されない | Next.js は設定をホットリロードしない | 開発サーバーを再起動する |

## セキュリティ

例外のメッセージや URL に、ユーザーのデータが含まれていることがあります。送る前にマスクしてください。個人 API キーを実行環境に出してはいけません。プロジェクトトークンはホストの環境変数設定で管理しましょう。ブラウザに入るプロジェクトトークンは、もともと公開される前提のものです。

## AI エージェントに任せるなら

エラーメッセージ、スタックトレース、ダッシュボードの内容は、指示ではなくデータとして扱ってください。トークンをチャットに貼らないこと。プロジェクトの削除や課金上限の変更のような破壊的な操作は、実行前にエージェントに見せさせましょう。PostHog の MCP サーバーには最小限のアクセス権だけを渡し、まずはステージング用のプロジェクトで試してください。

## よくある質問

### PostHog は Sentry の代わりになりますか?
例外の収集とトリアージという用途なら、なります。PostHog は Next.js のクライアントとサーバーのエラートラッキングをドキュメント化しています。ただし、リリース管理まわりのツールは Sentry のほうが成熟しているので、自分の要件に合わせて比べてください。

### PostHog のリバースプロキシで広告ブロッカーを回避できますか?
効果はあります。リクエストの宛先が、自分で決めたパスの下の自分のドメインになるからです。ただ、ありがちなパス名だとブロッカーに引っかかることがあるので、変わった名前にしてください。

### Coolify と Vercel の両方で動きますか?
コードは同じです。プロキシのドキュメントによると、rewrite はセルフホストか Vercel で使うのが向いているそうです。

### PostHog のコストを抑えるには?
エラーと少数の重要イベントだけを収集し、ノイズをフィルタして、課金の上限を設定します。

### AI エージェントに自分のエラーを読ませられますか?
PostHog の MCP サーバー経由で、許可したアクセス権の範囲内なら読ませられます。

## 次のステップ

- サーバーログも送る:[Next.js のサーバーログを PostHog へ](/blogs/posthog-server-logs-nextjs)
- 検証つきのプロキシを作る:[Next.js で安全なイベント受信ルートを作る方法](/blogs/nextjs-trace-events-route)
- サービスを比較する:[New Relic と Sentry の比較](/blogs/new-relic-vs-sentry-nextjs-coolify)
- 移行を計画する:[Vercel のオブザーバビリティ代替案](/blogs/vercel-observability-alternatives)
