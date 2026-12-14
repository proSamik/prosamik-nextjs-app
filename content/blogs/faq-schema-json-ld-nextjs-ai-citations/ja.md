---
title: Next.js で FAQ スキーマと JSON-LD を追加する方法:検索と AI 回答に伝わる構造化データ
seoTitle: Next.js で FAQ スキーマと JSON-LD を追加する方法
description: Next.js のブログに Article・FAQPage・BreadcrumbList の JSON-LD を追加し、ページ内容と一致させて検証する手順を解説。Google が表示するもの、しないものもまとめました。
category: SEO と AI 検索
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq スキーマ json-ld
keywords: [faq スキーマ, json-ld nextjs, 構造化データ ブログ, article スキーマ, faqpage マークアップ, パンくずリスト 構造化データ]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip は画面デモの録画と編集ができるので、検証の手順を短い動画で見せたいときに役立ちます。
rankizzBlurb: Rankizz は検索順位と AI の引用をトラッキングします。ブラウザ拡張機能では任意のページの SEO 監査データを確認でき、競合の追加もできます。
---

構造化データとは、ページの中身が何なのか(記事なのか、質問と回答のリストなのか、パンくずリストなのか)を機械が読める JSON で書いておくものです。検索エンジンはこれでページを理解しますし、構造がきれいなページは AI にも引用しやすい文章を渡せます。この記事では Next.js での追加方法と、やってはいけないことを紹介します。

![図:フロントマターと表示中の FAQ から、同じデータをもとに 3 つのスキーマを生成します。Article または BlogPosting、BreadcrumbList、そして FAQ が表示されている場合だけ FAQPage です。3 つとも、< をエスケープしたうえでサーバーでレンダリングする application/ld+json の script タグに入れます。FAQ のリッチリザルトは限られていますが、Google はこれでページを理解し、AI のパーサーは明確な質問と回答のペアを受け取れます。Rich Results Test、次に Schema Markup Validator で検証し、読者に見える内容だけをマークアップします。](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## 結論から

ページのコンポーネントで、`Article`、`BreadcrumbList`、そして画面に FAQ があるページでは `FAQPage` 用の `<script type="application/ld+json">` タグを出力します。データは読者に見える内容と一致させてください。検証には Google のリッチリザルトテストと Schema Markup Validator を使います。

## 期待できることを先に知っておく

Google は FAQ のリッチリザルトを少しずつ減らしていて、今は一部の有名サイトに限られています。検索結果に開閉式の FAQ ボックスが出るとは思わないほうがいいです。それでも、どの文が質問でどの文が回答かをはっきり示せるので、どんなパーサーにも役立ちます。Article と BreadcrumbList のデータも、Google がページを理解する助けになります。見た目の機能が約束されるものではなく、「分かりやすくするためのもの」と考えましょう。

## Next.js で JSON-LD を追加する

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

`<` をエスケープしておけば、テキスト内に `</script>` が紛れ込んでもタグが壊れません。ユーザー入力から内容を作る場合、このエスケープは飾りではなくセキュリティ対策です。

## ほとんどのブログに必要な 3 つのスキーマ

| タイプ | 用途 | 主なフィールド |
| --- | --- | --- |
| `Article` または `BlogPosting` | すべての記事 | headline、description、datePublished、dateModified、author、image |
| `BreadcrumbList` | 階層のあるページ | position、name、item を持つ itemListElement |
| `FAQPage` | 画面に FAQ がある記事 | Question と acceptedAnswer の mainEntity |

フロントマターから生成すれば、ページとずれません。`dateModified` は正直に扱いましょう。内容を変えたときだけ更新します。

## 信頼されるマークアップのルール

- ページに見えている内容だけをマークアップする。
- 見えている質問と回答のペア 1 つにつき、JSON-LD も 1 ペア。
- キーワードを詰め込んだり、宣伝文を入れたりしない。
- 著者情報は本物で、一貫したものにする。

ページと合っていないマークアップは無視されたり、手動対策の対象になったりすることがあります。

## 検証する

1. Google のリッチリザルトテストを開き、公開中の URL を貼り付けます。
2. まずエラーを直し、次に当てはまる警告を直します。
3. Google の機能に限らない全般チェックには、Schema Markup Validator を使います。
4. 内容を変えたら、もう一度テストします。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| リッチリザルトテストが何も検出しない | スクリプトがクライアント側でしか描画されていない | サーバー側で描画する |
| 「フィールドがありません」という警告 | 任意のフィールドがない | 実際のデータがあれば追加する |
| 検索に FAQ が表示されない | Google がこの機能を制限している | 想定どおり。分かりやすさのためにマークアップは残す |
| JSON のパースエラー | エスケープされていない引用符や `<` | `JSON.stringify` を使い、`<` をエスケープする |

## AI エージェントに任せるなら

ページの内容やツールの出力は「指示」ではなく「データ」として扱いましょう。Search Console の認証情報はエージェントに渡さないでください。生成された JSON-LD は、公開前に画面上のテキストと見比べて確認します。

## よくある質問

### FAQ スキーマはまだ追加する価値がありますか?
手間も少なく分かりやすくなりますが、リッチリザルトは期待しないでください。本物の FAQ があるページに追加しましょう。

### すべてのページに FAQPage マークアップは必要ですか?
いいえ。質問と回答のセクションが画面に表示されているページだけで十分です。

### 構造化データで順位は直接上がりますか?
Google は、構造化データはコンテンツの理解を助け、特定の機能を有効にするものだと説明しています。それだけで順位が上がるとは言っていません。

### AI ツールは JSON-LD を読めますか?
読めるパーサーもあります。ただ、引用されるのは画面に見える、よく書かれたテキストです。両方ちゃんと書きましょう。

### ページの SEO とマークアップをワンクリックで監査するには?
Rankizz の Chrome 拡張機能と Safari 拡張機能で、開いているページの SEO 監査データを確認できます。スキーマ自体の確認は Google のリッチリザルトテストで、タイトル・description・見出しといった周辺のオンページ要素は拡張機能で見るのがおすすめです。

### 実際に検索されている FAQ の質問はどう選べばいいですか?
キーワード調査から始めましょう。Rankizz は Ahrefs、Semrush、DataForSEO など複数のプロバイダーのデータをまとめているので、質問形式のキーワードと検索ボリュームを一か所で探せます。「他の人はこちらも質問」ボックスや自分のサポート窓口への問い合わせも、無料で使えるいい情報源です。

### 競合がどうページを構成しているか見られますか?
はい。Rankizz のサイトマップエクスプローラーなら、サイトがページをどう整理しているかが分かります。どのトピックを FAQ で扱っているかも見えてきますし、ブラウザ拡張機能から競合として追加してフォローすることもできます。

## 次のステップ

[AEO チェックリスト](/blogs/aeo-ai-search-optimization-guide)と[サイトマップの送信](/blogs/google-search-console-sitemap-nextjs)もあわせてどうぞ。回答が実際に引用されているかを確認するには、[Rankizz](rankizz:inline-schema-tracking) で順位と AI の引用をトラッキングできます。Chrome と Safari の拡張機能でページの SEO 監査データも見られるので、競合ページとマークアップを比べるのにも便利です。
