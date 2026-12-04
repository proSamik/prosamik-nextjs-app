---
title: スクレイパーに Next.js アプリを落とされた話(Coolify)と、1行で直した方法
seoTitle: Next.js の動的ルートがスクレイパーで 503 になる原因と対策
description: スクレイパーが未キャッシュの Next.js 動的ルートを叩き続け、Coolify が1日に4回 503 を返しました。原因は generateStaticParams の欠如で、空配列を返すオンデマンド ISR で直りました。
category: デプロイ
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams 空配列 isr
keywords: [nextjs generatestaticparams 空配列, nextjs オンデマンド isr, nextjs 動的ルート キャッシュされない, coolify 503 site not available, traefik アクセスログ スクレイパー, nextjs cpu 高負荷, unstable_cache no-store fetch, 住宅プロキシ スクレイパー]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip はデスクトップ向けの動画エディタです。サイトは Next.js と Coolify で動いていて、今回の障害は FAQ ページで起きました。
rankizzBlurb: Rankizz は、ページが Google で上位に出ているか、AI 検索で引用されているかを追跡します。キャッシュしたページにアクセスが集まり始めたときも気づけます。
---

Next.js では、`/faq/[slug]` のような動的ルートに `generateStaticParams` がないと、リクエストのたびにレンダリングされます。キャッシュは一切効きません。普段のアクセス量なら問題ありませんが、スクレイパーがサイトマップの URL を片っ端から回り始めると耐えられません。私の 2 vCPU の Coolify サーバーでは、1日に4回ダウンしました。CPU が張り付き、ヘルスチェックがタイムアウトし、Traefik が「Site not available」の 503 ページを返しました。それでもコンテナは一度も再起動していません。

直し方は、ルートごとに1つ export を足すだけでした。

```ts
export function generateStaticParams() {
  return [];
}
```

空配列は「今は何もビルドしないけれど、最初に訪問されたページはキャッシュする」という意味です。以降のリクエストは、`revalidate` の時間が切れるまでキャッシュから返されます。FAQ ページ1枚あたりのサーバー CPU は、0.5〜1.2 秒から約 24 ms になりました。

この記事では、Traefik のアクセスログで原因を突き止めた流れ、ルートが動的になっていた理由、修正方法、ビルド出力での確認方法、そしてサーバー側でまだ直したいところをまとめます。

![図:3,144 個の IP を持つ住宅プロキシのスクレイパーが、毎秒約4リクエストを Traefik 経由で Next.js の /faq/[slug] ルートに送ります。このルートは動的で、リクエストごとに CPU を 0.5〜1.2 秒使ってレンダリングします。2 vCPU のサーバーは 100% に達してイベントループが埋まり、/api/health が3回タイムアウトします。Coolify はコンテナを unhealthy と判定し、Traefik は再起動0回のまま 503 の Site not available ページを返します。対策はページのキャッシュで、キャッシュヒットなら約 24 ms です。](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## 先に結論

1. コンテナが再起動していないのに 503 になるなら、プロキシのアクセスログを読んで、パスごとにリクエスト時間を合計します。CPU を食っているルートが分かります。
2. ビルド出力を確認します。`ƒ (Dynamic)` のルートはリクエストごとにレンダリングされ、`●` はキャッシュされている(SSG か ISR)という印です。
3. 動的セグメントに `generateStaticParams() { return [] }` を追加し、ページかレイアウトに `export const revalidate = <seconds>` を設定します。
4. ページが `cache: 'no-store'` 付きの `fetch` やデータベースクライアントを使っているなら、その呼び出しを `unstable_cache` で包んで、専用の `revalidate` を付けます。そうしないとルートは動的のままです。
5. 再ビルドして、ルートが `●` になったことを確認し、同じページを2回リクエストします。2回目のレスポンスに `x-nextjs-cache: HIT` が付いていれば OK です。

## 検証した環境

| 項目 | 内容 |
| --- | --- |
| アプリ | デスクトップ動画エディタ Subclip のマーケティングサイトと Web アプリ |
| フレームワーク | Next.js 16.3、App Router、Dockerfile ビルド、standalone 出力 |
| ホスト | Coolify、Traefik プロキシ、コンテナ1つ |
| サーバー | 2 vCPU、8 GB RAM の VPS |
| データベース | pgbouncer 経由の Postgres。別プロバイダーで、約 130 ms 離れています |
| 関係したページ | `/faq/[slug]`、`/faq/topic/[topic]`、`/blogs/[slug]` とそのサブページ。すべてロケールのセグメント配下 |
| 時期 | 2026年12月 |

## 障害の様子

ユーザーには Traefik の素っ気ない「Site not available」ページ(503)が表示されました。1日に4回、毎回 10〜30 分ほど続きました。その合間は普通に動いていました。

Coolify 上ではコンテナは実行中で、再起動は0回でした。つまりクラッシュではありません。アプリのプロセスはずっと生きていて、ただ応答できなかっただけです。

以前の障害のときに、ヘルスチェックは軽い `/api/health` ルートに移してあります(設定は [Coolify のヘルスチェックガイド](/blogs/coolify-healthcheck-nextjs-docker-railpack) にあります)。それでも、Node のイベントループが CPU 処理で詰まっていると、軽いルートも応答できません。ヘルスチェックが3回続けて失敗すると、Coolify はコンテナを unhealthy にし、Traefik はルーティングから外します。コンテナが1つしかないので、振り分け先がなくなります。つまり 503 を返しているのはアプリではなく Traefik です。

バグではなく負荷が原因だと分かります。では、何の負荷でしょうか。

## Traefik のアクセスログで原因を探す

Coolify の Traefik は、ホスト上にアクセスログを書き出します。私のサーバーでは `/data/coolify/proxy/access.log` にあり、番号付きファイルにローテーションされています。ない場合は、Coolify のプロキシ設定でアクセスログのパスを確認してください。デフォルトではオフのこともあります。

各行は JSON で、パス、ステータス、クライアントアドレス、ユーザーエージェント、ナノ秒単位の `Duration` が入っています。いちばん役に立つ問いは「どのパスがリクエスト時間を一番使っているか」です。

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

`example.com` は自分のドメインに置き換えてください。`split` で先頭2つのパスセグメントを残しているので、ロケールのプレフィックスとスラッグがまとまって集計されます。URL の形が違うなら調整してください。

私のログでは、FAQ ページ群だけが突出していました。リクエスト時間の合計は約 140,000 秒で、ほかのパスをすべて足したよりずっと多かったです。次に、誰がアクセスしているかを見ました。

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

ユーザーエージェントがログに残るのは、Traefik がリクエストヘッダーを保持する設定のときだけです。フィールドが空なら、代わりに `ClientHost` でグループ化して、クライアントがどれだけ散らばっているかを見てください。

| 見えたもの | 値 |
| --- | --- |
| 対象期間の FAQ ページへのリクエスト数 | 3,651 |
| 異なるクライアント IP | 3,144 |
| ユーザーエージェント | ほぼすべて、macOS の Chrome(デスクトップ)と同じ文字列 |
| リファラー | なし |
| 頻度 | 毎秒約4リクエストで一定 |
| ネットワーク | 大半が中国の個人向け ISP(China Telecom AS4134、China Unicom、China Mobile)と、一部の米国ケーブル ISP |

ほぼ1リクエストにつき1 IP、固定のユーザーエージェント、リファラーなし、個人向け ISP。これは住宅プロキシネットワークです。次のリクエストは別の家庭の回線から来るので、IP ではブロックできません。1つ1つのリクエストは、普通の人のアクセスに見えます。

毎秒4リクエストは多くありません。問題だったのは、1リクエストあたりのコストでした。

## FAQ ページがキャッシュされていなかった理由

FAQ ページには `generateStaticParams` がありませんでした。App Router では、これがない動的セグメントはリクエスト時にレンダリングされ、ページの `revalidate` は効きません。上位のレイアウトには `export const revalidate = 900` を書いてあったので、15分キャッシュされていると思い込んでいました。実際は違いました。

ビルド出力を見れば分かります。`next build` の後、各ルートには記号が付いています。

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

公開コンテンツのページに `ƒ` が付いていたら要注意です。このページは毎回、FAQ の内容を読み込み、すべてのコンポーネントでページを組み立て、シリアライズしていました。1回あたり CPU を 0.5〜1.2 秒使います。2 vCPU で1リクエスト約1秒なら、さばけるのは毎秒2リクエスト程度です。スクレイパーは4つ送ってきていました。

## 修正:空の generateStaticParams

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![図:修正前は、リクエストのたびに CPU を 0.5〜1.2 秒使ってページをレンダリングするため、毎秒約2リクエストで 2 vCPU が埋まります。修正後は、generateStaticParams が空配列を返し、revalidate も設定されているので、そのスラッグへの最初のリクエストで1回だけレンダリングして保存し(MISS)、以降はキャッシュ済みの HTML を約 24 ms で返します(HIT)。revalidate の時間が過ぎたら、バックグラウンドで更新されます。](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

これで何が起きるかを整理します。

- **ビルド時**は何もプリレンダリングしないので、ビルドは遅くなりません。9つのロケールと数百件の FAQ があるので、ここは大事です。
- **最初のリクエスト**で、Next.js がそのスラッグのページをレンダリングして結果を保存します。
- **以降のリクエスト**には、保存したページを返します。`revalidate` 秒が過ぎた後の最初の訪問者にも保存済みのコピーを返しつつ、Next.js がバックグラウンドで再レンダリングします。
- **新しいスラッグ**も、再デプロイなしで動きます。`dynamicParams` のデフォルトが `true` だからです。存在しないスラッグには、これまで通り `notFound()` を呼んでください。

同じ export を、足りなかった4つのコンテンツルートにも追加しました。FAQ の個別ページ、FAQ のトピック、ブログ記事、ブログのサブページです。

### デプロイ時にすべてのページをビルドしない理由

`generateStaticParams` ですべてのスラッグを返すこともできます。ただ、9つのロケールと数百件のエントリがあると、デプロイのたびに数千ページをレンダリングすることになります。しかも私のビルドは、この小さなサーバーの上で動いています。空配列なら、コストは各ページの最初の訪問時に、revalidate の期間ごとに1回だけ発生します。誰も見ないページは、一切コストがかかりません。

とくに人気のあるページが少数なら、それだけを返して、残りはオンデマンドのキャッシュに任せてもいいでしょう。

## ルートが動的のままになるもう1つの原因:no-store の fetch

別の理由で動的になっていたページが2つありました。ダウンロードページは、API から最新リリースを `cache: 'no-store'` で取得していて、さらに先頭に `export const dynamic = 'force-dynamic'` が付いていました。ディール(特典)ページは、データベースからオファーを読んでいました。どちらもルート全体がリクエストごとのレンダリングになります。

`force-dynamic` を外して、データ取得を包みました。

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache` は関数の結果を5分間保存します。これでルートをキャッシュできるうえ、リリース情報の古さも5分以内に収まります。

1つだけ守るべきルールがあります。`cookies()` や `headers()` を読むページは、何を export しても動的になります。ユーザー固有の UI はクライアントコンポーネントに入れて、ロード後に取得してください。サーバーのレンダリング結果は、全訪問者で同じに保ちます。

## 修正の確認

まずビルド出力です。修正後は、同じルートに `●` が付きました。

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

次に本番で、同じページを2回リクエストします。

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

1回目は `MISS`、2回目は `HIT` と返ります。Traefik のログでは、キャッシュ済みの FAQ ページは約 24 ms で、以前の 500〜1,200 ms から大きく下がりました。

それ以来、FAQ が原因の 503 は出ていません。スクレイパーは今も来ますが、返ってくるのはキャッシュ済みの HTML です。

## まだ直したいところ

キャッシュで原因そのものは解消しました。ここからは、今回の障害で見えた弱点です。やりたい順に並べています。

| 弱点 | 見えたこと | 対策 |
| --- | --- | --- |
| ビルドが本番サーバー上で動く | 1回のデプロイで CPU 96%、RAM 8 GB 中 7.8 GB の状態が 40 分続いた | Coolify にビルド専用サーバーを追加する。または CI でビルドしてイメージを pull する |
| コンテナの制限がない | アプリとビルドが同じ CPU を奪い合う | Coolify でアプリに CPU とメモリの上限を設定する |
| 前段にエッジがない | スクレイパーのリクエストがすべてサーバーまで届く | Cloudflare のプロキシを前に置いて、コンテンツのパスにレート制限を付ける |
| データベースが 130 ms 先にある | セッション確認のたびに往復が発生する | セッションを Cookie にキャッシュする(Better Auth の `cookieCache`)。データベースは後で近い場所へ移す |
| ヘルスチェック対象がコンテナ1つ | プロセスが1つ詰まると全面ダウンになる | サーバーに余裕ができたらレプリカを2つにする |

まず自分のマシンで遅いビルドを調べたいなら、[このガイド](/blogs/debug-failed-coolify-deploy-builds-locally)で、Coolify のビルドをローカルで動かす方法を紹介しています。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| `generateStaticParams` を足しても `ƒ` のまま | ページが `cookies()`、`headers()`、`searchParams` を読んでいる | そのロジックをクライアントコンポーネントに移す |
| Cookie は使っていないのに `ƒ` のまま | ツリーのどこかに `no-store` の fetch か `force-dynamic` がある | データ取得を `unstable_cache` で包み、`force-dynamic` を外す |
| `x-nextjs-cache` ヘッダーがない | プロキシか CDN のキャッシュが返したか、ルートが動的 | まずビルド出力を確認する |
| ページが古い内容のまま | `revalidate` が長い | 短くするか、CMS の webhook から `revalidatePath` を呼ぶ |
| 再起動0回なのに 503 | 負荷でヘルスチェックが失敗している | アクセスログで重いルートを探す |

## よくある質問

### generateStaticParams が空配列を返すと何が起きますか?
ビルド時には1ページもプリレンダリングしませんが、最初にリクエストされたページはキャッシュします。`revalidate` と組み合わせると、すべてのスラッグでオンデマンド ISR が使えます。

### revalidate を設定しているのに、Next.js の動的ルートがキャッシュされないのはなぜですか?
App Router では、`generateStaticParams` がない動的セグメントはリクエストのたびにレンダリングされるので、`revalidate` は効きません。空配列でもいいので export を追加して、ビルド出力でルートが `●` になっているか確認してください。

### コンテナは動いているのに、Coolify で 503「Site not available」が出るのはなぜですか?
ルーティング先に正常なコンテナがないと、Traefik がそのページを返します。コンテナが再起動していないなら、アプリが忙しすぎて応答できず、ヘルスチェックが失敗している可能性が高いです。原因は CPU を食うリクエストであることが多いです。

### Coolify で、どのルートが一番 CPU を使っているか調べるには?
ホスト上の Traefik のアクセスログを読んで、パスごとに `Duration` を合計します。リクエスト時間の合計がいちばん大きいパス群から見ていきましょう。

### 住宅プロキシのスクレイパーを IP でブロックできますか?
現実的には難しいです。リクエストごとに別の家庭の回線から来るからです。キャッシュでリクエストを軽くして、次の層としてエッジのレート制限やボットチェックを入れます。

## 次のステップ

- ページだけでなく、お金がかかる API ルートも守りましょう。[見えない Cloudflare Turnstile で Next.js の API ルートを守る](/blogs/protect-nextjs-api-routes-cloudflare-turnstile)。
- Coolify でアプリのログを読みましょう。[Coolify での Next.js のログ](/blogs/nextjs-logs-in-coolify)。
- デプロイを安全にしましょう。[Coolify での Next.js のヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

コンテンツページをキャッシュして速くしたら、[Rankizz](rankizz:inline-guide-tracking) で Google の順位と AI 検索での引用を追跡できます。
