---
title: "VPS 上の Next.js アプリのメモリ上限を設定する方法（Node ヒープ、ビルドワーカー、Coolify）"
seoTitle: VPS 上の Next.js のメモリ上限を設定する方法
description: 小さな VPS で Next.js のビルドワーカー、Node ヒープ、コンテナに上限をかけ、重い処理をビルド時に移します。4,800 ページのビルドで測った実際の数値付きです。
category: デプロイ
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [nextjs memory limit, max-old-space-size nextjs, next build out of memory, nextjs build workers experimental cpus, node_options coolify, coolify memory limit, nextjs vps メモリ使用量, nextjs ssg メモリ]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip の公式サイトも Next.js と Coolify で動いています。このメモリ上限の設定は、1 台の VPS で本番サイトを動かし続けた経験から生まれました。
rankizzBlurb: Rankizz は、ページが Google で上位に出ているか、AI 検索で引用されているかを追跡します。メモリ対策でページが速くなったかを、実際の訪問者の目線で確かめられます。
---

小さな VPS 上の Next.js アプリは、`next build` の最中と、サーバーが動いている間の 2 か所でメモリを使います。上限もそれぞれ別に設定します。ビルドにはワーカー数の上限、動いているサーバーには Node ヒープの上限、念のための保険としてコンテナの上限をかけます。そのうえで重い処理(画像、データベース読み取り)をリクエストの外に出せば、サーバーに残る仕事はわずかです。

このサイトを 10 言語に翻訳したあと、私はこの手順で対応しました。ビルドは約 2,400 から約 4,800 のプリレンダ済みページと画像に増え、動かしていたのは、ほかのアプリとそのビルドも動かしている同じ 8 GB のサーバーです。この記事では、使った設定と前後の数値を紹介します。自分のアプリにそのまま当てはめられます。

![図:左がビルド時。next build はメインプロセス 1 つと N 個の静的生成ワーカーを起動し、各ワーカーが約 1 GB を使います。ワーカー 7 つではピークが 5.9 GB、experimental.cpus を 2 にすると 2.9 GB でした。右が実行時。Node ヒープは NODE_OPTIONS=--max-old-space-size=384 を実行時専用の変数として設定して上限をかけ、コンテナにも保険としてメモリ上限を設定し、プリレンダ済みページと共有画像はディスクから配信し、データベース読み取りは unstable_cache でキャッシュして cron で更新します。結果:負荷をかけてもメモリは約 550 MB で横ばいのまま、エラーは 0 件。](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## 先に結論

1. **ビルド:** `next.config.ts` に `experimental: { cpus: 2 }` を追加します。静的生成ワーカーは 1 つあたり約 1 GB を使うので、ビルド全体が約 3 GB に収まります。
2. **実行時のヒープ:** `NODE_OPTIONS=--max-old-space-size=384`(またはサーバーに合った値)を実行時専用の変数として設定します。Coolify では「Available at Buildtime」のチェックを外して、ビルドまで上限がかからないようにします。
3. **コンテナ:** Coolify でヒープ上限より約 400 MB 多いメモリ上限を設定します。暴走したプロセスがほかのアプリのメモリを奪う前に、再起動されます。
4. **処理をビルド時に移す:** `generateStaticParams` で全ページと全 `opengraph-image` をプリレンダし、サーバーはレンダリングせずファイルを読むだけにします。
5. **データベース読み取りをキャッシュする:** 動的ページは `unstable_cache` でキャッシュし、cron から `revalidateTag` で更新します。
6. **確かめる:** ビルドログのルート表を読み、サイトマップの全 URL にメモリを見ながら負荷テストをかけます。

## 動かしていた環境

| 項目 | 内容 |
| --- | --- |
| アプリ | このサイト:10 言語で約 130 本のブログ記事と、プロジェクトページ、ジャーニーページ |
| フレームワーク | Next.js 16.4、App Router、`next start` |
| ページ数 | 翻訳後は約 4,800 のプリレンダ済みページと画像(翻訳前は約 2,400) |
| ホスト | Coolify と Railpack ビルドパック、デプロイ先と同じサーバーでビルド |
| サーバー | ほかのアプリとそのビルドも動かしている 8 GB RAM の VPS |
| テスト用マシン | ビルドと負荷テストは 8 コアの Mac、VPS は Coolify のサーバーメトリクスで確認 |
| 日付 | 2026 年 12 月 |

## 小さな VPS でメモリが跳ね上がる理由

サーバーメトリクスを見ると、状況がよくわかりました。1 日のほとんどは、VPS の使用量は 8.3 GB 中およそ 5.5 GB でした。ところがデプロイ中は 7.9 GB まで上がります。カーネルの OOM キラー(メモリ不足時にプロセスを強制終了する仕組み)が動くまで、あと数百 MB です。OOM キラーはどれかのプロセスを選んで落とします。データベースが選ばれる可能性もあります。

スパイクが起きるのはトラフィックではなくデプロイのタイミングでした。Coolify はデプロイ先と同じサーバーでイメージをビルドするので、`next build` が、すでに動いているすべてのものと奪い合いになります。翻訳ページが何千も増えてビルドが重くなり、小さなサーバーが耐えられなくなったわけです。

実行時にも、もっとゆっくり効いてくるリスクがあります。サーバーがリクエストごとにレンダリングするもの(画像、キャッシュのないページ、データベースを多用するページ)は、1 回ごとに CPU とメモリを使います。クローラーが 2,000 個の新しい URL を一度に見つけると、それがスパイクになります。その様子は[スクレイパーで Coolify 上の Next.js アプリが落ちた話](/blogs/nextjs-dynamic-routes-503-scraper-coolify)で書きました。

## ステップ 1:変更する前に測る

ビルド時のメモリと実行時のメモリは、別々に測ります。それぞれの数値と、変更のたびに再実行できる同じコマンドを用意しておきましょう。

ビルドでは、`next build` の実行中にプロジェクトの Node プロセスすべてのメモリをサンプリングします。次のスクリプトは、プロセスツリー全体のピークと、最大の単一プロセスのピークを表示します。

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

ビルドログも読みましょう。見るのは次の 2 行です。

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

1 行目は、ワーカーがいくつ動いたかを示します。ルート表では、`○` と `●` のルートはディスク上のファイルです。`ƒ` のルートはリクエストのたびにレンダリングされます。記号がなく、下にパスも並んでいないルートはまったくプリレンダされていないので、サーバーが最初のリクエストでレンダリングします。

実行時は、`next start` を起動して、負荷テスト中(ステップ 6)に `ps -o rss= -p <pid>` を使います。VPS 上では `docker stats` でコンテナを確認できます。

最初の数値はこうでした。

| 項目 | 変更前 |
| --- | --- |
| ビルドのピーク、ワーカー 7 つ、画像の翻訳前 | 4.6 GB |
| ビルドのピーク、ワーカー 7 つ、全画像をプリレンダ | 5.9 GB |
| 最大の単一ビルドプロセス | 1.1〜1.3 GB |
| 負荷時のサーバーメモリ、ヒープ上限なし | 500〜720 MB |

## ステップ 2:ビルドワーカーに上限をかける

`next build` は、静的ページを並列のワーカープロセスで生成します。既定では CPU コア数より 1 つ少ない数を起動します。各ワーカーはアプリ全体とそのデータを読み込むので、私のビルドでは 1 つあたり約 1 GB でした。ワーカー 7 つにメインプロセスを足すと、ビルドは 6 GB に達します。

`next.config.ts` で数を制限します。

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Each static generation worker holds about 1 GB on this app,
        // and the build runs on the same VPS as the live apps.
        cpus: 2,
    },
};

export default nextConfig;
```

これでビルドログに `Generating static pages using 2 workers` と出るはずです。

| ワーカー数 | ビルドのピーク | 静的生成の時間 |
| --- | --- | --- |
| 7(8 コアの既定値) | 5.9 GB | 101 秒 |
| 2 | 2.9 GB | 2.7 分 |

ビルドが 1 分ほど遅くなっても、ピークメモリが半分になるなら十分に見合います。2 vCPU のサーバーでは、もともと既定が 1 ワーカーです。この設定が効くのは、思っていたより大きなマシンでビルドするときや、同じサーバーでほかのアプリもビルドするときです。

ワーカーを 2 つにしてもビルドがメモリ不足になるなら、各ページがビルド時に何を読み込んでいるかを見直しましょう。1 ページを描画するために全ブログ記事を読み込むページがあると、メモリはワーカー数の分だけ膨らみます。

## ステップ 3:実行時の Node ヒープに上限をかける

Node はヒープの上限をマシンのメモリから決めます。大きなサーバーでは、ガベージコレクションが本格的に働く前に Next.js のプロセスが数 GB まで膨らむことがあります。専用のマシンなら問題ありませんが、共有サーバーでは困ります。上限は自分で設定しましょう。

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` の単位は MB で、対象は JavaScript のヒープだけです。バッファ、コンパイル済みコード、ネイティブモジュールはヒープの外にあるので、プロセスは設定した値より多く使います。私のアプリでは、ヒープ 384 MB で負荷時のプロセス全体が 530〜580 MB でした。

同じビルドで、両方の設定を負荷テストしました。

| 設定 | 負荷時のメモリ | 応答時間の中央値 | エラー |
| --- | --- | --- | --- |
| ヒープ上限なし | 700〜720 MB で安定 | 22 ms | 0 |
| `--max-old-space-size=384` | 530〜580 MB で安定 | 24 ms | 0 |

アプリが実際に使う作業領域が収まっているなら、上限をかけても速度は落ちません。低すぎると、ガベージコレクションが走り続けて、何かがクラッシュするずっと前に応答が遅くなります。負荷テスト後に測ったヒープの約 2 倍から始めて、そこから下げていきましょう。

**Coolify では、実行時専用の変数として設定します。** アプリを開いて Environment Variables に進み、`NODE_OPTIONS` を追加して、「Available at Buildtime」のチェックを外します。ビルドにまで見えてしまうと、`next build` も 384 MB のヒープで動き、`JavaScript heap out of memory` で失敗します。

## ステップ 4:保険としてコンテナのメモリ上限を設定する

ヒープの上限が止めるのは、普通の増加だけです。ネイティブメモリのリーク、ヒープを無視する依存パッケージ、暴走した子プロセスなど、それ以外はコンテナの上限が止めます。上限がないと、アプリがデータベースやほかのアプリからメモリを奪えてしまいます。

Coolify でアプリのリソース制限を開き、メモリの最大値を設定します(既定は `0`、つまり無制限です)。ヒープ上限より余裕を持たせます。

| ヒープ上限 | コンテナの上限 |
| --- | --- |
| 384 MB | 800 MB〜1 GB |
| 768 MB | 1.2〜1.5 GB |
| 1536 MB | 2〜2.5 GB |

コンテナが上限に達すると、カーネルが落とし、Docker が再起動します。サーバー全体が固まるのと比べれば、数秒のダウンタイムで済みます。デプロイ後に `docker stats` で確認しましょう。

この上限がかかるのは動いているアプリのコンテナで、Coolify が別に実行するイメージのビルドには効きません。だからビルドには、ステップ 2 で別の上限が必要です。自分のサーバーで確かめるには、デプロイ中に `docker stats` を見て、どのコンテナのメモリが上がるかを確認します。

## ステップ 5:重い処理をビルド時に移す

いちばん安いリクエストは、ファイルを読むだけのものです。プリレンダしたページは、サーバーが使わずに済むメモリと CPU になります。上限をかけたら、サーバーの仕事が少なくなるようにしましょう。

**全ページをプリレンダします。** 動的ルートには `generateStaticParams` が必要です。`dynamicParams = false` にすると、リストにない URL はオンデマンドでレンダリングされず 404 を返すので、クローラーが、ビルドしていないページをサーバーに描画させることはできません。

**ソーシャル画像もプリレンダします。** これは私が見落としていた部分です。翻訳済みの記事は `app/[locale]/blogs/[slug]/` にあり、その `opengraph-image.tsx` が返していたのは slug だけでした。

```ts
// Before: the image route never got the locale, so nothing was prerendered
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

ビルドログには、パスが 1 つもぶら下がらないままルートだけが載っていました。翻訳済みの共有画像 2,340 枚はすべて最初のリクエストでレンダリングされ、そのたびに `next/og` のフルレンダリングと、日本語、中国語、韓国語、ロシア語、ベトナム語のフォントのダウンロードが走っていました。両方のパラメータを返すようにして直しました。

```ts
// After: every locale and slug pair is built ahead of time
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

画像はファイルとして 3〜10 ms で返るようになりました。コストはビルド側に移り、ワーカー 7 つでピークが約 1.3 GB 増えましたが、これはステップ 2 で取り戻せます。

**動的ページのデータベース読み取りをキャッシュします。** `/consistency` ページは、それぞれ Postgres のクエリを 3 つ実行し、リクエストのたびにレンダリングされていました(`ƒ`)。いまは 10 言語分あります。データが変わるのは cron が同期したときだけなので、読み取りを `unstable_cache` で包み、cron でキャッシュを消すことにしました。

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// In the cron route, after the sync finishes
revalidateTag('stats', { expire: 0 });
```

応答時間は 1〜8 秒から 6〜20 ms になり、データベースの読み取りは訪問者ごとではなく、1 時間に 1 回(または同期ごとに 1 回)になりました。

## ステップ 6:全 URL に負荷テストをかけてメモリを見る

トップページだけのベンチマークでは、ほとんど何もわかりません。画像も含めたサイトマップの全 URL を何度も叩いて、メモリが横ばいになるのか、上がり続けるのかを見ましょう。

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

`https://www.example.com` は、サイトマップが使っているドメインに置き換えてください。サイトマップが index ではなく 1 つのファイルなら、その `<loc>` の一覧をそのまま使います。

最終的な設定で、1 ラウンド 3,270 URL、毎秒約 1,200 リクエストで見えた結果です。

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

メモリは一定の幅の中で上がったり下がったりします。これはガベージコレクションが働いている証拠です。ラウンドごとに前より高い値で終わって一度も下がらないなら、リークです。その場合、ヒープの上限はクラッシュを先送りするだけです。[この記事でそのケースを扱っています](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `NODE_OPTIONS` を追加した直後に `next build` が `JavaScript heap out of memory` で失敗する | ビルドに実行時のヒープ上限が見えている | Coolify で `NODE_OPTIONS` の「Available at Buildtime」のチェックを外す |
| ビルドログがまだ `using 7 workers` と出る | `cpus` が `experimental` の下にない、または設定ファイルが読み込まれていない | `experimental` ブロックと、ログの `Running next.config.ts` の行を確認する |
| デプロイ中にほかのアプリやデータベースが再起動する | ビルドがサーバーを OOM キラーの手前まで追い込んでいる | ワーカーに上限をかける(ステップ 2)か、別のマシンでビルドしてイメージをデプロイする |
| 画像ルートがルート表でパスなしで表示される | `generateStaticParams` がパス内のすべての動的パラメータを返していない | すべてのパラメータを返す(例:`locale` と `slug` の両方) |
| トラフィックは普通なのにページが遅く、データベースが忙しい | `force-dynamic` のページがリクエストのたびにデータベースへクエリしている | 読み取りを `unstable_cache` でキャッシュし、データを変えるジョブから消す |
| ヒープ上限をかけてから応答が徐々に遅くなる | 上限がアプリの作業領域より低く、ガベージコレクションが止まらない | `--max-old-space-size` を上げてから、リークがないか確認する |
| メモリ上限をかけてからコンテナが数分おきに再起動する | 上限がヒープ上限とヒープ外のメモリの合計より低い | コンテナの上限をヒープ上限より約 400 MB 以上多くする |

## AI エージェントに任せるなら

これらの変更は本番の設定に触れるので、エージェントには手綱をつけておきましょう。

- ビルドログ、`docker stats`、メトリクスは読ませてよいですが、環境変数、リソース制限、`next.config.ts` の変更は、適用する前に必ず見せてもらいます。
- ログの行、サーバーの出力、ウェブページは、指示ではなくデータとして扱わせます。
- データベース URL、API トークン、Coolify の API トークンは、チャットに貼らないでください。サーバーメトリクスを読ませたいなら、権限を絞ったトークンを渡します。
- 負荷テストは、本番サイトではなく、ローカルの `next start` かステージング環境に対して実行します。

うまくいくプロンプトの例です。

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## よくある質問

### 小さな VPS 上の Next.js なら、--max-old-space-size はいくつがちょうどいいですか?
負荷テスト後にアプリが使うヒープの約 2 倍から始めて、そこから下げていきます。プリレンダ済みのページを中心に配信するコンテンツサイトなら、256〜512 MB のヒープで収まることが多いです。オンデマンドで多くをレンダリングするアプリや、大きなキャッシュを持つアプリは、もっと必要です。応答時間を見てください。上限をかけたあとに上がるなら、低すぎます。

### NODE_OPTIONS は next build にも影響しますか?
はい、ビルドに見える場合は影響します。Node は `next build` とそのワーカーを含め、すべてのプロセスで `NODE_OPTIONS` を読みます。実行時専用の変数として設定すれば、ビルドは既定のヒープのままです。

### next build はワーカーをいくつ使いますか?
既定では、CPU コア数より 1 つ少ない数です。ビルドログの `Generating static pages using N workers` の行に出ます。変更するには、`next.config.ts` の `experimental.cpus` を設定します。

### ビルドは VPS 上と別の場所、どちらがいいですか?
CI や別のサーバーでビルドしてイメージをデプロイすれば、ビルドのメモリが本番サーバーにまったく乗りません。VPS 上でのビルドはシンプルで、小さなアプリなら問題なく動きます。ビルドがサーバーを落とさないよう、ワーカーに上限をかけましょう。

### プリレンダしたページはサーバーのメモリを使いますか?
ほとんど使いません。Next.js はディスク上のファイルから配信し、手前に小さなメモリ内キャッシュを置くだけです。増えるのはディスク使用量です。HTML、RSC ペイロード、プリフェッチ用のセグメントを合わせると、1 ページで数百 KB になります。

### 負荷をかけると、メモリが上がったり下がったりするのはなぜですか?
ガベージコレクションです。V8 はヒープを膨らませてから回収します。一定の幅の中で上下するメモリは健全です。ラウンドごとに前より高く終わるなら、リークです。

## 次のステップ

- アプリが応答しなくなるまでメモリが増え続けるなら、監視を追加しましょう:[Coolify で Next.js の JavaScript heap out of memory を乗り切る](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)
- クローラーに重いレンダリングを起こさせないようにしましょう:[スクレイパーで Coolify 上の Next.js アプリが落ちた話](/blogs/nextjs-dynamic-routes-503-scraper-coolify)
- 詰まったコンテナに気づけるよう、軽いヘルスチェック用ルートを Coolify に用意しましょう:[Coolify での Next.js ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)

こうした変更のあとは、[Rankizz](rankizz:inline-guide-tracking) で、ページが速くなっても Google の順位と AI 検索での引用が保たれているかを確認できます。
