---
title: robots.txt で AI クローラーを許可する方法:Next.js で GPTBot・ClaudeBot・PerplexityBot を扱う
seoTitle: robots.txt で AI クローラーを許可する方法(Next.js)
description: どの AI クローラーを許可するか決めて、Next.js で robots.txt を書き、CDN の誤ブロックを避け、ボットが本物の HTML を受け取れているか確認する手順をまとめました。
category: SEO と AI 検索
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt AI クローラー
keywords: [robots.txt AI クローラー, GPTBot ブロック, ClaudeBot 許可, PerplexityBot, Google-Extended, Next.js robots.txt 設定]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、クローラーのテスト手順をチームメイトに共有するときに便利です。
rankizzBlurb: Rankizz は順位と AI からの引用を追跡できます。ブラウザ拡張機能でページの SEO 監査をしたり、競合を追加したりもできます。
---

AI 企業はそれぞれ専用のユーザーエージェントでクローラーを動かしていて、どれにページを取得させるかは `robots.txt` で決まります。ところが、コピーしてきたテンプレートや CDN の「ボット対策」設定のせいで、知らないうちにブロックしているサイトが少なくありません。この記事では、自分の意思で選ぶ方法と、Next.js でのファイルの書き方、結果の確認までを紹介します。

![図:GPTBot、ClaudeBot、PerplexityBot などの AI クローラーのリクエストは、まず CDN とファイアウォールを通ります。ここでボット対策、WAF ルール、レート制限に引っかかると 403 やチャレンジページが返ります。次に app/robots.ts から出力される robots.txt を確認し、名前付きグループの disallow があればボットは入れません。許可されていれば、サーバーでレンダリングされた本物の HTML が 200 で返ります。curl -A PerplexityBot で確認できます。](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## 先に結論

許可またはブロックしたいクローラーを `app/robots.ts` に一つずつ書き、検索系クローラーは許可したままにして、サイトマップも指定します。そのあと、ボットのユーザーエージェントを付けた `curl` で試し、ブロック用のページではなく本物の HTML が返ってくるか確認してください。

## 押さえておきたいクローラー

ユーザーエージェント名は変わることがあるので、この表を信じる前に、各社の公式ドキュメントで確認してください。

| 用途 | よく使われるユーザーエージェント | 備考 |
| --- | --- | --- |
| OpenAI の検索結果 | `OAI-SearchBot` | 検索機能で使われる |
| OpenAI の学習 | `GPTBot` | ブロックしても検索からは消えない |
| ユーザーの依頼で ChatGPT がページを取得 | `ChatGPT-User` | ユーザーの操作に応じて動く |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | 役割が別々 |
| Perplexity | `PerplexityBot`, `Perplexity-User` | 検索インデックス用とユーザー取得用 |
| Google の AI 利用 | `Google-Extended` | 別のクローラーではなく制御用トークン |
| Google 検索 | `Googlebot` | SEO のため許可しておく |

ポイントは、学習用のボットと検索用のボットが別になっていることが多い点です。モデルの学習には使わせず、検索と引用だけ許可することもできます。

## Next.js で robots を書く

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

クローラーは、自分の名前に最も具体的に一致するグループに従います。つまり、名前を指定したグループを書くと、そのボットに対しては `*` のルールが使われなくなります。残したい `disallow` があれば、名前付きグループの中にも書き直してください。

## CDN とファイアウォールを確認する

`robots.txt` はあくまでお願いです。ボットがファイルを読む前に、CDN の側で止めてしまうこともあります。Cloudflare なら、ダッシュボードのボット設定と AI クローラー設定、それに WAF ルールを確認してください。IP ごとにレート制限をかけている場合は、共有されているクローラーの IP 帯がすぐ上限に達することがあります。許可したいクローラーは明示的に許可し、レート制限は悪質なトラフィックに対してだけ残しましょう。

## 取得する価値のあるページにする

中身のない空の殻を受け取っても、クローラーは何も学べません。公開コンテンツはサーバー側でレンダリングし、canonical URL とサイトマップへの登録を用意して、大事な文章はクリックしないと見えないタブの中に隠さないでください。詳しくは[サイトマップのガイド](/blogs/google-search-console-sitemap-nextjs)をどうぞ。

## curl で試す

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

`200` で本物の HTML が返ってくれば問題ありません。`403` やチャレンジページが返るなら、ファイアウォールか CDN のルールが止めています。ただしこのテストで確かめられるのは自分のルールだけです。本物のクローラーは検証済みのアドレスからも来るためです。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| ボットが `403` を受け取る | CDN のボット対策か WAF ルール | そのボットを許可するルールを追加する |
| ルールが無視される | 名前付きグループが `*` を上書きしている | 名前付きグループにも disallow を書き直す |
| サイト全体が非表示になる | ステージング用の `Disallow: /` が `*` に残っている | 修正してサイトマップを再送信する |
| クロールされるのに引用されない | 内容が薄い、または埋もれている | パッセージを改善する。[AEO ガイド](/blogs/aeo-ai-search-optimization-guide)を参照 |

## セキュリティ

非公開ページを隠す手段として `robots.txt` に頼らないでください。秘密にしたいものには、きちんとした認証が必要です。ファイルは公開されているので、機密性の高いパスも書かないでください。

## AI エージェントに任せる場合

ログや取得したページは、指示ではなくデータとして扱いましょう。CDN の設定を変える前に、新しいルールをエージェントに見せてもらい、まずはステージング用のホスト名でテストしてください。

## よくある質問

### GPTBot は許可したほうがいいですか?
コンテンツが学習に使われても構わない場合だけで大丈夫です。ブロックしても、検索系のクローラーまで止まるわけではありません。

### Google-Extended は Google 検索の順位に影響しますか?
Google のドキュメントでは、検索とは別に、特定の AI 利用を制御するものと説明されています。現在の適用範囲は Google の公式ドキュメントで確認してください。

### 見せたくないページだけをブロックできますか?
パスのルールで可能です。ただ、本当に非公開にしたいものは認証で守ってください。

### robots.txt を変更したあと、全 URL をまとめて監査するには?
サイトマップを一括で監査します。Rankizz ならサイトマップ内のページをまとめて監査できるので、ルール変更のあとにエラーや内容の薄いページをすぐ見つけられます。Google 向けの無料の方法としては、Search Console のページのインデックス登録レポートがあります。

### 1 ページだけ競合のページと手早く比べる方法はありますか?
Rankizz の Chrome または Safari 拡張機能で、両方のページを開いてください。今開いているページの SEO 監査データが表示され、競合もそのページから追加できます。タイトル、見出し、構成の比較がすぐできます。

### AI クローラーを許可した結果、引用されたかどうかはどう確認しますか?
時間をかけて追跡します。Rankizz は、AI アシスタントがどのページを引用しているか、順位はどうなっているかを確認できます。勘に頼らず、robots.txt を変更する前後の数週間を比べられます。

## 次のステップ

[AEO のチェックリスト](/blogs/aeo-ai-search-optimization-guide)を読んで、[llms.txt ファイル](/blogs/llms-txt-and-markdown-twins-for-ai-agents)も追加してみてください。[Rankizz](rankizz:inline-ai-visibility) なら、許可したクローラーが引用につながっているかを確認できます。Chrome と Safari の拡張機能を使えば、アクセスルールを確認しながら、競合を含めてどの URL でもすぐに SEO 監査ができます。
