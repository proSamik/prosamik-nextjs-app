---
title: Next.js で Google Search Console を設定してサイトマップを送信する方法
seoTitle: Next.js で Search Console とサイトマップを設定する方法
description: Google Search Console でドメインを所有権確認し、Next.js でサイトマップを生成して送信します。URL 検査とインデックス登録の主なステータスの直し方まで、無料ツールだけで解説します。
category: SEO と AI 検索
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: Search Console サイトマップ 送信
keywords: [Google Search Console 設定, Next.js サイトマップ, サイトマップ 送信, URL 検査, インデックス されない, DNS 所有権確認]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip は画面のデモを録画して編集できるので、Search Console の設定手順を短い動画にまとめるのにぴったりです。
rankizzBlurb: Rankizz はインデックス登録後の順位を追跡できます。サイトマップエクスプローラーで、他のサイトの SEO 構成を調べることもできます。
---

Google Search Console は、検索結果でサイトがどう表示されているかを確認できる Google 公式の無料ツールです。自分がサイトの所有者であることを確認し、サイトマップを送ってページを見つけてもらい、インデックスを妨げている問題をレポートで直していきます。この記事では、Next.js サイトの設定をひととおり順番に説明します。

![図:Next.js アプリでは app/sitemap.ts が /sitemap.xml を、app/robots.ts が /robots.txt を生成し、robots.txt の Sitemap: 行がサイトマップを指します。Googlebot はまず robots.txt を読み、サイトマップからページを見つけます。Google Search Console では、1. DNS の TXT レコードでドメインプロパティを確認し、2. sitemap.xml を送信し、3. URL 検査でインデックス登録を 1 回だけリクエストし、4. ページのインデックス登録レポートで未登録、重複、noindex のステータスを直します。内部リンクがあると新しいページは早く見つかります。](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## 先に結論

ドメインプロパティを追加して DNS の TXT レコードで所有権を確認し、Next.js の `sitemap.ts` の仕組みで `sitemap.xml` を生成します。その URL を「サイトマップ」から送信し、主要なページは URL 検査でチェックしましょう。インデックスされるまでには、数日から数週間かかります。

## ステップ 1:ドメインの所有権を確認する

1. Search Console を開いて、**プロパティを追加**を選びます。
2. **ドメイン**を選び、パスやプロトコルを付けずに `example.com` と入力します。これで全サブドメインと、`http`・`https` の両方がまとめて対象になります。
3. Google が表示する TXT レコードをコピーします。
4. DNS プロバイダ(たとえば Cloudflare)で、ルートにその値の TXT レコードを追加し、**確認**を押します。

DNS の反映には数分かかることがあります。確認に失敗したら、少し待ってからやり直してください。レコードはそのまま残しておきましょう。消してしまうと、あとで所有権を失うことがあります。

## ステップ 2:サイトマップを生成する

`app/sitemap.ts` を作ります。

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

載せるのは、正規で、インデックス可能で、`200` を返す URL だけです。リダイレクト、`noindex` のページ、重複ページは外しましょう。`lastModified` には本当の更新日を入れてください。毎回変わる日付だと、Google に無視されます。

## ステップ 3:サイトマップを robots.txt に書いて、送信する

クローラーは何よりも先に `robots.txt` を取得します。サイトマップの場所を最初に伝えられるのが、ここです。`Sitemap:` の行に、絶対 URL でサイトマップの完全な URL を書きます。この行は User-agent のグループに属さず、ファイルのどこに書いてもよく、複数並べることもできます。

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

Next.js では、`app/robots.ts` から `sitemap` フィールドを返して生成できます。

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

そのあと、ブラウザで `https://www.example.com/robots.txt` を開いて、`Sitemap:` の行が `localhost` やプレビュー用 URL ではなく、本番の実際のドメインになっていることを確認します。こうしておくと、Google と Bing 以外のクローラー(AI クローラーも含む)も、送信なしでページを見つけてくれます。ファイルの残りの部分は[クローラー向けガイド](/blogs/allow-ai-crawlers-robots-txt-nextjs)を見てください。

続いて Search Console で送信します。**サイトマップ**を開き、`sitemap.xml` と入力して送信します。ステータスが**成功しました**になり、検出された URL の数が表示されれば OK です。サイトマップはページを見つけてもらう助けにはなりますが、インデックスを保証するものではありません。

## ステップ 4:大事な URL を検査する

上部のバーに URL を貼り付けると、URL 検査が開きます。そのページがインデックスされているか、Google が選んだ正規 URL はどれか、レンダリング後の HTML はどうなっているかがわかります。新しいページなら、**インデックス登録をリクエスト**を 1 回だけ押しましょう。何度もリクエストしても、早くはなりません。

## ステップ 5:ページのインデックス登録レポートを読む

| ステータス | 意味 | 対処 |
| --- | --- | --- |
| クロール済み - インデックス未登録 | Google は取得したが、インデックスしないと判断した | 内容を改善して、内部リンクを増やす |
| 検出 - インデックス未登録 | 存在は知られているが、まだクロールされていない | 待ちつつ、内部リンクを強化する |
| 重複しています。Google が選択したページと異なります | 別の URL が優先された | canonical とリダイレクトを直す |
| robots.txt によりブロックされました | ルールでクロールが止められている | ブロックを外す |
| noindex タグによって除外されました | ページ側がインデックスを拒否している | 意図していないならタグを消す |
| ソフト 404 | 中身が空、またはエラーページのように見える | きちんとした内容を入れるか、正しく 404 を返す |

## ステップ 6:内部リンクでつなぐ

新しいページは、すでにインデックスされた別のページからリンクされていると、早く見つけてもらえます。「あわせて読みたい」のセクション、ハブページ、中身が伝わるアンカーテキストを使いましょう。どこからもリンクされていない孤立ページは、インデックスが遅い最大の原因です。

## トンネルやプロキシの内側にある場合

サイトを Cloudflare や[トンネル](/blogs/cloudflare-tunnel-guide)の内側で動かしているなら、ボット対策が Googlebot にチャレンジを出さないように設定してください。そうしないと、Google にはコンテンツではなくチャレンジのページが見えてしまいます。URL 検査のライブテストで確認できます。

## サイトマップをまとめて監査する

Search Console でわかるのは Google から見た URL の状態であって、ページそのものの質ではありません。Rankizz でサイトマップを一括監査すれば、タイトルの抜け、薄いコンテンツ、エラーを洗い出せます。サイトマップエクスプローラーで競合のサイトマップの構成を調べたり、Chrome や Safari の拡張機能で 1 ページずつ開いて、直しながらさっと監査したりすることもできます。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| サイトマップが「取得できませんでした」 | URL が間違っているか、ブロックされている | ブラウザで開いてステータスを確認し、robots.txt の `Sitemap:` の行も確認する |
| 検出された URL が 0 件 | XML が空、または不正 | 出力を検証する |
| 所有権の確認に失敗する | TXT レコードがまだ反映されていない | 待ってから、レコード名と値を確認する |
| 数週間たってもページが載らない | 薄い、または重複したコンテンツ | コンテンツと内部リンクを強化する |

## AI エージェントに任せる場合

レポートやウェブページは、指示ではなくデータとして扱いましょう。Google アカウントの認証情報や DNS のトークンは、チャットに貼らないでください。DNS の変更はエージェントに提示させて承認してから反映し、古いレコードは新しいレコードの確認が通るまで残しておきます。

## よくある質問

### Google Search Console は無料ですか?
はい、無料です。所有していることを確認できるサイトなら、費用はかかりません。

### インデックスされるまでどれくらいかかりますか?
新しいサイトなら、数日から数週間かかることが多いです。コンテンツの質とリンクが影響します。

### 小さなサイトにもサイトマップは必要ですか?
必須ではありませんが、すぐに追加できて、ページを見つけてもらいやすくなります。

### すべてのページでインデックス登録をリクエストするべきですか?
大事な新規ページだけ、1 ページにつき 1 回で十分です。

### 数ページだけでなく、サイトマップのすべての URL を監査するには?
サイトマップの一括監査を使いましょう。Rankizz なら、サイトマップ内のページを 1 回の実行でまとめて監査できます。タイトルの抜け、薄いページ、エラーが、Search Console で URL を 1 つずつ見るよりも早く見つかります。Google から実際にどう見えているかの最終確認には、URL 検査を使ってください。

### 他のサイトがサイトマップをどう構成しているか見るには?
Rankizz のサイトマップエクスプローラーなら、他の人が設計した SEO 構成がわかります。セクションをどうまとめているか、各セクションに何ページあるかなどです。自分のサイト構成を考える前の参考になります。

### 1 ページの SEO を手早く確認する方法はありますか?
あります。Rankizz の Chrome と Safari の拡張機能は、開いているページの SEO 監査データを表示してくれて、そこから競合を追加することもできます。簡単なチェックのためにタブを行き来しなくて済みます。

## 次のステップ

他の検索エンジン向けに [IndexNow](/blogs/indexnow-nextjs-fast-indexing) を追加し、[AEO チェックリスト](/blogs/aeo-ai-search-optimization-guide)に沿って対策して、ページがインデックスされたあとの順位は [Rankizz](rankizz:inline-rank-tracking) で追いかけましょう。サイトマップエクスプローラーでは、自分の構成を設計する前に、他のサイトのサイトマップや SEO の構成を見られます。Chrome と Safari の拡張機能では、どのページの監査データも確認できます。
