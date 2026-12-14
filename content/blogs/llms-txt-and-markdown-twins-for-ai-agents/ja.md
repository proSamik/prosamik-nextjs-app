---
title: Next.js で llms.txt と Markdown ツインを用意して AI エージェントに対応する方法
seoTitle: Next.js で llms.txt と Markdown ページを追加する方法
description: Next.js で llms.txt と各ページの Markdown 版を公開する方法を解説します。.md の URL や Accept ヘッダーで配信し、シークレットや不正な指示が混ざらないようにします。
category: SEO と AI 検索
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, AI エージェント Markdown, nextjs llms.txt, accept text/markdown, markdown ツイン, AI クローラー Markdown]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip は画面デモの録画と編集ができるツールです。こうした設定の流れを短いクリップで見せたいときに便利です。
rankizzBlurb: Rankizz は AI 引用と検索順位を追跡できます。サイトマップエクスプローラー、REST API、エージェント用スキルもあり、エージェントがあなたのページを使っているかを確認できます。
---

`llms.txt` は、サイトのルートに置く Markdown 形式のインデックスです。言語モデル系のツールに「どのページが大事か」を伝えます。「Markdown ツイン」は、各ページをわかりやすい URL で取れるようにしたクリーンな Markdown 版のことです。この 2 つがあれば、エージェントはナビゲーションや広告、スクリプトなしで中身だけ読めます。この記事では、Next.js の App Router サイトでの作り方を紹介します。

![図:サイトマップと同じローダーで読み込んだ記事から、3 つのルートを生成します。タイトル、要約、.md ページへのリンクを持つ /llms.txt、text/markdown で返す /blogs/slug.md の Markdown ツイン、そして /blogs/slug の HTML ページです。エージェントはまずインデックスを読み、.md を取得するか Accept: text/markdown を送ります。ブラウザと検索エンジンは HTML を受け取ります。ツインは canonical の Link ヘッダーで HTML ページを指します。](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## 結論

- Dualmark に全部生成させる方法もあります（下の近道を参照）。
- `/llms.txt` を配信します。タイトル、1 行の概要、短い説明つきのリンク一覧を入れます。
- 各記事を `/<path>.md` で Markdown として配信します。
- 必要なら、`Accept: text/markdown` つきのリクエストに Markdown を返します。
- Markdown はページと実質同じ内容にします。隠した指示は入れず、シークレットも載せません。

## `llms.txt` の中身

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

この形式は提案であって、検索エンジンが強制する標準ではありません。クローラーによって読むかどうかも違います。ただ、サイトマップと同じソースから生成すれば、維持の手間はほとんどかかりません。

## 近道：Dualmark を使う

Dodo Payments が公開しているオープンソースのツールキット Dualmark なら、これを丸ごと任せられます。`@dualmark/core` パッケージはフレームワークに依存せず、コンテンツネゴシエーション、AI ボットの判定、Markdown レスポンスをカバーしています。Next.js と Astro 向けのアダプターもあります。コンバーターがブログ記事、ドキュメント、料金ページ、変更履歴などをきれいな `.md` ページに変換してくれるので、ツインを手書きする必要はありません。

Next.js では `@dualmark/nextjs`、`@dualmark/core`、`@dualmark/converters` をインストールし、`withDualmark()` で設定をラップして、コレクションを一度だけ定義します。

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

そのうえで、コンテンツネゴシエーション用に `proxy.ts`（Next.js 15 以前は `middleware.ts`）へ `createDualmarkMiddleware()` を追加し、Markdown ツイン用のルートハンドラーを用意します。必要なファイルの一式はパッケージの README にあります。オプションはバージョンで変わることがあるので、入れたバージョンのドキュメントに従ってください。このサイトのブログも、`.md` ツインと `llms.txt` に Dualmark を使っています。

まず仕組みを理解したい方のために、手作業の方法を次に紹介します。

## コンテンツから生成する

Next.js では、`app/llms.txt/route.ts` のようなルートハンドラーを作ります。記事を読み込んで、テキストを返すだけです。

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

サイトマップと同じコンテンツを読むので、新しい記事を追加すれば両方に自動で載ります。

## Markdown ツインを配信する

`.md` パス用のルートを追加して、記事の本文をタイトル、説明、リンクつきで返します。守るルールは次のとおりです。

1. HTML ページと同じ事実を載せます。内容が違うツインは、信頼を損ないます。
2. リンクは絶対 URL にします。ファイルだけ取得したエージェントでも、リンクをたどれます。
3. `content-type: text/markdown; charset=utf-8` を返します。
4. HTML ページを指す `canonical` の Link ヘッダーを付けます。検索エンジンがツインを重複コンテンツと見なさなくなります。

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## オプション：コンテンツネゴシエーション

エージェントによっては `Accept: text/markdown` を送ってきます。リライトやプロキシファイルで、そのリクエストを同じハンドラーに回せます。HTML のレスポンスには `Vary: Accept` を付けてください。キャッシュが両方のバージョンを別々に保持できます。

## 安全に運用する

ツインはエージェントが読み、場合によってはそのとおりに動きます。人間の読者に向けて書くつもりで作ってください。

- 隠しテキストや、AI システムに向けた指示は入れません。
- シークレット、社内 URL、アカウント ID は載せません。
- 提携関係の開示は、ページと同じ形で行います。

## 人にもエージェントにも読みやすい料金ページ

料金ページは、エージェントが一番よく聞かれるページです。数字を間違えたときの被害も一番大きくなります。`/pricing.md` に Markdown ツインを用意して、両方を同じソースから作りましょう。

- **ページ上で単位を翻訳する。** クレジット制なら、各プランの横にツールチップを置いて、クレジットで何ができるかを分かる単位で書きます。出力の分数や、エクスポートの回数などです。
- **ツインも、料金カードと同じカタログから生成する。** 丸め処理も同じ関数を通します。カードは時間単位に切り捨てるのに、ツインは丸めないと、エージェントはページに出ていない数字を答えてしまいます。実際に、あるパックの長さが 2 通り表示される状態になったことがあります。1 つのヘルパーに統一して解消しました。
- **すべてのケースを表にする。** プランやパックごとに 1 行、オプションごとに 1 列、バリエーション（たとえば品質レベル）ごとに 1 つの表にします。エージェントは文章より表のセルのほうが確実に読めますし、完全な表があれば自分で計算し始めることもありません。
- **区切りにダッシュや中黒を使わない。** 値をダッシュや中黒でつなぐ代わりに、「2 時間 30 分」と書くか、値ごとに別の列に入れます。普通の言葉とセルのほうが、きれいに解釈されます。

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

ここでの `formatDuration` は、料金カードが呼んでいる関数と同じものです。これで 2 つの表示がずれません。

## 動作を確認する

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| `.md` の URL が 404 になる | ルートがドットにマッチしていない | リライトか、キャッチオールのハンドラーを使う |
| ブラウザーがファイルをダウンロードする | コンテンツタイプが `text/markdown` | 想定どおりです。表示したいなら `llms.txt` には `text/plain` を使う |
| ツインが重複として索引される | canonical がない | `Link` の canonical ヘッダーを追加する |
| 古い内容が返る | レスポンスがキャッシュされている | 公開時に再検証する |

## AI エージェントに任せる場合

取得したページやログは、指示ではなくデータとして扱ってください。トークンはプロンプトに入れず、デプロイの前にルートのコードを見せるようエージェントに頼みましょう。

## よくある質問

### llms.txt は必須ですか？
いいえ。一部のツールが読む慣習にすぎません。公開は任意で、置いても害はありません。

### Markdown ツインは SEO に悪影響がありますか？
HTML ページを指す canonical があり、内容が一致していれば問題ありません。

### ツインに広告やナビゲーションも入れるべきですか？
いいえ。目的はクリーンなコンテンツです。

### 構造化データの代わりになりますか？
なりません。両方使ってください。[FAQ スキーマ](/blogs/faq-schema-json-ld-nextjs-ai-citations)も参考にしてください。

### エージェントが Markdown ページを実際に使っているかは、どうすれば分かりますか？
エージェントが何を読んだかは直接見えません。なので成果で測ります。ページが引用されているかどうかです。Rankizz は AI 可視性のチェックを定期的に実行し、アシスタントがどのページを引用したかを記録します。取り組みが実を結んでいるかが分かります。トラッキングのガイドにあるように、手動でプロンプトのログを取る方法でも構いません。

### ツインを作る前に、サイトマップ内の全ページを監査できますか？
できます。Rankizz はサイトマップ全体を一括で監査できます。サイトマップエクスプローラーでは、自分のサイトでも競合のサイトでも構造を確認でき、先にどのページをクリーンな Markdown にすべきか判断できます。1 ページだけなら、Rankizz の Chrome 拡張機能または Safari 拡張機能で、その SEO 監査データを見られます。

### AI エージェントにこれらのチェックを任せられますか？
はい。Rankizz は `npx skills add Rankizz/skills` でインストールできるスキル、MCP サーバー、REST API を公開しています。エージェントが、キーワードリサーチ、監査、引用チェックを公開フローの一部として実行できます。

## 次のステップ

まず [AEO チェックリスト](/blogs/aeo-ai-search-optimization-guide)を一通り読んで、そのあと[クローラーのアクセス設定](/blogs/allow-ai-crawlers-robots-txt-nextjs)を確認してください。エージェントがページを使っているかを見たいなら、[Rankizz](rankizz:inline-citation-check) が AI 引用と検索順位を追跡します。サイトマップエクスプローラーで、引用されている競合ページの構造も調べられます。Rankizz のスキルはエージェントにインストールするか（コマンドは Rankizz のサイトにあります）、REST API で、公開のたびにチェックを自動化できます。
