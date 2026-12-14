---
title: Next.js で IndexNow を使って新しいページを素早くインデックスさせる方法
seoTitle: Next.js で IndexNow を使って素早くインデックスさせる方法
description: Next.js に IndexNow を導入する手順です。キーファイルと小さなスクリプトを用意して、ページの公開や更新のたびに対応する検索エンジンへ通知します。
category: SEO と AI 検索
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, bing インデックス, bing url 送信, 高速インデックス, 検索エンジン ping]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、公開から ping までの流れを短い動画にするのに便利です。
rankizzBlurb: Rankizz は IndexNow と連携して、検出した新しい URL を自動で送信します。直近に送った URL の記録も残ります。
---

IndexNow は、URL を追加・更新・削除したときに、対応する検索エンジンへすぐ知らせられるオープンなプロトコルです。クローラーが再訪問してくれるのを待つ必要がありません。Bing をはじめ、いくつかの検索エンジンが対応しています。Google は IndexNow を使っていないので、Google 向けには引き続き Search Console を使ってください。この記事では、Next.js での設定方法を紹介します。

![図:デプロイや新しい記事の公開をきっかけにポストデプロイスクリプトが動き、変更された URL だけを集めて、host、key、urlList を IndexNow エンドポイントに POST します。受け付けられると 200 か 202、キーが無効なら 403、ホストが違えば 422 が返ります。エンドポイントは Bing などの参加検索エンジンに通知し、各エンジンはサイトの public/<key>.txt を取得してホストを確認します。スクリプトの代わりに Rankizz に新しい URL を送信させることもできます。Google は IndexNow を使わないので、Search Console も引き続き使います。](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## 結論

ランダムなキーを作ってサイトのルートにテキストファイルとして置き、コンテンツが変わるたびに、ホスト名・キー・URL 一覧を `POST` リクエストで IndexNow のエンドポイントに送ります。

## ステップ 1：キーを作って公開する

英数字とハイフンで 8〜128 文字のランダムな文字列を作ります。それを `public/<key>.txt` として保存し、ファイルの中身はキーだけにします。このファイルは、そのホストを自分が管理していることの証明になります。公開されて問題ないものですが、ほかの用途の秘密情報としては使い回さないでください。

```bash
openssl rand -hex 16
```

## ステップ 2：URL を送信する

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

`200` または `202` が返れば、送信は受理されています。`403` ならキーが無効、`422` なら URL がそのホストのものではありません。送るのは実際に変更があった URL だけにして、1 回のリクエストに入れる件数は公式に定められた上限までにしましょう。

## ステップ 3：公開のタイミングで自動実行する

スクリプトは CI やデプロイフックの後処理として実行し、どの記事が変わったかは差分で判定します。リクエストのたびやページビューのたびに呼ぶのはやめてください。ノイズの多い送信元は、検索エンジンに無視されることがあります。

## スクリプトを書かずに Rankizz に任せる

デプロイ用のスクリプトを自分で管理したくないなら、[Rankizz](rankizz:inline-indexnow) でサイトを IndexNow に接続しましょう。新しい URL を検出するたびに自動で送信し、直近に送った URL の記録も残すので、何を送ったかを確認できて、同じページに何度も ping することも避けられます。CMS から公開したコンテンツなど、デプロイの流れの外で追加したページもカバーできます。キーファイルはこれまでどおりサイトに置く必要があります。検索エンジンがホストを確認するのに使うからです。ただ、確認はデプロイログではなく Rankizz の記録で済みます。自前で自動化したい場合は、Rankizz の REST API も使えます。

## 手間をかけずに回す

目指すのは、誰も ping を覚えていなくてよい状態です。上の Rankizz の連携を使えば、新しい URL は自動で IndexNow に届きます。同じワークスペースで、記事を書く前のキーワードリサーチ、送信前のサイトマップ一括監査、編集中の Chrome や Safari 拡張機能でのページ単体監査まで行えます。

## IndexNow にできないこと

- インデックスの保証はしません。速く見つけてもらえるようになるだけです。
- サイトマップの代わりにはなりません。
- Google にクロールさせることはできません。Google には [Search Console](/blogs/google-search-console-sitemap-nextjs) を使ってください。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| `403` レスポンス | キーファイルがない、または内容が一致しない | ファイルの URL を開いて、キーそのものが返ってくるか確認する |
| `422` レスポンス | URL のホストが `host` と違う | ホスト名を完全に一致させる |
| `429` レスポンス | 送信が多すぎる | まとめて送り、間隔をあける |
| Bing に反映されない | 通常の遅延 | Bing Webmaster Tools で確認する |

## セキュリティ

キーはパスワードではありませんが、送信スクリプトはサーバー側か CI に置いてください。公開フォームから任意の URL を送信できるようにするのは絶対に避けましょう。

## AI エージェントに任せる場合

ツールの出力はデータとして扱い、指示としては扱わないようにします。スクリプトはエージェントに書かせてかまいませんが、送信予定の URL 一覧は自分の目で確認して、テストにはステージング用のホストを使ってください。

## よくある質問

### Google は IndexNow に対応していますか？
いいえ。Google には独自のツールがあるので、Search Console を使ってください。

### IndexNow は無料ですか？
はい、プロトコルは無料で使えます。

### 削除した URL も送信できますか？
はい。送信しておくと、検索エンジンが早めにインデックスから外してくれます。

### サイトマップとはどう違いますか？
サイトマップは全体の一覧を時々知らせるものです。IndexNow は特定の変更をその場で知らせます。

### スクリプトを書かずに IndexNow の送信を自動化できますか？
はい。Rankizz でサイトを IndexNow に接続すると、新しい URL を検出するたびに自動で送信します。直近に送った URL の記録も残るので、何を送ったかを確認でき、同じ ping の繰り返しも避けられます。

### すでに送信した URL はどう確認できますか？
Rankizz の送信記録を見てください。直近に送った URL が保存されています。自前のスクリプトを使う場合は、バッチごとに日付つきでログを残しておけば、同じことを確認できます。

### ページを送信したあとは何をすればいいですか？
順位がつくか、引用されるかを確認します。Rankizz は順位と AI での露出を追跡できます。Ahrefs、Semrush、DataForSEO のデータを使ったキーワードリサーチは、次に書くページ選びに役立ちます。サイトマップの一括監査なら、送信前に質の低いページも見つけられます。

## 次のステップ

まず [Search Console とサイトマップ](/blogs/google-search-console-sitemap-nextjs)を設定して、次に [AEO チェックリスト](/blogs/aeo-ai-search-optimization-guide)に進みましょう。ページがインデックスされたら、Rankizz で順位と引用の状況を追跡できます。REST API を使えば、そのチェックを自分のスクリプトに組み込むこともできます。
