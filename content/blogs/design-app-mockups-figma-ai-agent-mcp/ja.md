---
title: AI エージェントで Figma のアプリモックアップを作る方法(Talk to Figma MCP)
seoTitle: AI エージェントで Figma のアプリモックアップを作る方法
description: Claude Code と Talk to Figma MCP で iPhone アプリのモックアップを Figma に作らせる方法。チャンネル、セクション、画像の配置、自己チェック、サブエージェント、プラグインの限界まで。
category: MCP サーバー
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, figma モックアップ ai 自動生成, figma mcp デザイン, claude code figma, figma mcp set_image_fill, figma mcp 画像 エクスポート, アプリ オンボーディング モックアップ ai, figma mcp 制限, ai エージェント ui デザイン]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip は、このモックアップの元になった AI 動画編集アプリです。iPhone アプリや Viral Captions の画面は、エージェントが Figma で作ったデザインをもとにしています。
rankizzBlurb: Rankizz は、Figma や AI デザインの解説記事が Google で上位に出ているか、AI 検索で引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーを備えています。
---

AI エージェントは、Figma で本物のアプリ画面を作れます。フレーム、テキスト、画像、フローまで、開いて編集して、そのまま開発者に渡せる形です。この記事では、Claude Code と無料の Talk to Figma MCP サーバーでセットアップする方法、共有ファイルを壊させないコツ、エージェントによる自己チェック、そしてプラグインの限界を紹介します。

内容は、自分の iPhone アプリ用 Figma ファイルで行った 2 回のデザイン作業がもとです。1 回目は Claude Code が AI Video Editor by Subclip のオンボーディングフローを作り、2 回目はサブエージェントが Viral Captions v2 の 16 画面を作りました。どちらも何度か修正を入れ、その修正が一番の収穫になったので、全部ここに載せます。

![エージェントが Figma で作った Viral Captions v2 のセクション。上段にオンボーディング 8 画面(ようこそ、投稿先、キャプションのスタイル、話す言語、見た目、サインイン、ペイウォール、写真の説明)、下段にコアアプリの画面(ホーム、インポート、キャプション編集、iPhone での書き出し、クラウドレンダリングと完了)が並び、各画面の上に 1 行の説明が付いている。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## なぜエージェントにデザインさせるのか

- **地味な作業が速い。** 本物の文言、本物の価格、本物の状態を入れた統一感のある iPhone フレーム 12 枚が、サブエージェント 1 回の実行でできました。四角形を並べて 1 日かける必要はありません。
- **デザインを編集できる。** 画像生成と違い、成果物は Figma のレイヤーです。言葉を直すのも画像の差し替えも自分でできます。
- **コードを知っている。** 描く前にアプリの SwiftUI ファイルと価格表を読んでくれるので、モックアップがアプリでできることと食い違いません。
- **いつもの場所でレビューできる。** 案もフローもアイコンも同じ Figma ファイルに入るので、コードを触る前にそこで承認か却下を決められます。

デメリットもあります。直さない限りエージェントのセンスは平凡で、プラグインにも(フォント、エフェクト、ファイル管理で)本物の限界があります。レビューは何度かするものと考えてください。

## 先に結論

1. Talk to Figma MCP サーバーと Figma プラグイン([自分の無料フォーク](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin))を入れ、`claude mcp add -s user` で Claude Code に追加し、軽いデザインファイルでプラグインを動かします。
2. プラグインのチャンネル名をエージェントに伝え、最初に `join_channel` させます。
3. 作業場所を正確に指示します。決まった位置に新しいセクションを 1 つだけ作ること、既存のセクションは絶対に動かさないこと。
4. `create_frame`、`create_text`、`set_image_fill`(ローカルのファイルパスを受け取れます)でフレームを組み立てさせます。素材は本物のアセットを指定してください。
5. 報告する前に `export_node_as_image` で各フレームを書き出し、その PNG を自分で見させます。
6. Figma でレビューし、修正点をルールとして書き留めて、次のラウンドを回します。

## 使った環境

| 項目 | 内容 |
|---|---|
| エージェント | macOS 上の Claude Code。長いデザイン作業ではサブエージェントも使用 |
| MCP サーバー | Talk to Figma([自分の無料フォーク](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)。元は [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp)、Bun で実行)、stdio、ユーザースコープ |
| Figma | Figma デスクトップアプリ。ファイル内でプラグインを実行 |
| ファイル | プロジェクトごとにセクションを分けた 1 つのデザインファイル。最終的に高さ約 20,000 px |
| フレーム | iPhone 393 x 852 |
| アセット | アプリのロゴ、本物のキャプションプリセットのサムネイル、PNG に変換したブランドアイコン |

## ステップ 1:エージェントを Figma につなぐ

Talk to Figma の構成は 3 つです。エージェントが起動する MCP サーバー、小さな WebSocket リレー、開いているファイルの中でコマンドを実行する Figma プラグイン。プラグインはつながるとチャンネル名を表示するので、エージェントは他の呼び出しより先に、そのチャンネルに参加する必要があります。

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

そのあと、エージェントのセッションでこう伝えます。

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

チャンネル名は、プラグインを起動し直すたびに変わります。プラグインを開き直したあとで `Request to Figma timed out` が出るようになったら、エージェントが古いチャンネルのままです。新しい名前を教えてください。スコープの確認とサーバーが読み込まれたかの見方は、[Claude Code に MCP サーバーを追加する方法](/blogs/claude-mcp-add-claude-code-scopes)を見てください。Figma とプラグインをサーバーで 24 時間動かしたい場合は、[ヘッドレスの Figma MCP 構成](/blogs/figma-mcp-server-linux-vps-headless)を参照してください。

## ステップ 2:テンプレの山ではなく、軽いファイルで始める

最初は、App Store スクリーンショットのテンプレが 500 枚以上入ったコミュニティファイルのコピーで試しました。エージェントが大きなテンプレフレームの詳細を `get_node_info` で取ろうとしたところ、プラグインが固まりました。その後は `get_pages` ですらタイムアウトし、チャンネルに入り直しても直りませんでした。

直したのは、空の新しいデザインファイルを作ってプラグインを起動し直すことでした。それ以降はずっと軽快です。学んだことは 2 つです。

- **作業ファイルは軽く保つ。** ネストしたインスタンスが重いと、読み取りだけでプラグインが止まります。必要なフレームだけコピーしてください。
- **大きなノードを中身も見ずに読ませない。** まず `get_document_info`、そのあと小さな特定のノードに `get_node_info` を使います。

プラグインにはファイルの作成や名前変更もできません。新しいファイルは、エージェントが Mac 上で Figma アプリを操作して開き、名前の変更は後から自分でやってほしいと頼まれました。

## ステップ 3:作業エリアと「触らない一覧」を渡す

共有ボードで一番大事な指示は、触ってはいけない場所です。2 日目以降に渡した指示は、すべてこう始めています。

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

このルールは実際のトラブルから生まれました。エージェントが「App icon options」セクションにアイコンの行を足したところ、セクションが他のフレームの上にはみ出し、場所を空けるためにプログラムでセクションが動かされたのです。あとで自分の手で思った位置に戻し、Claude に覚えておくよう伝えて、メモリのルールにしました。**ユーザーが配置したセクションには中に行を追加し、高さだけ伸ばす。`move_node` は呼ばない。** 以降のエージェントはこのルールを読み、セクションを動かさずにリサイズするようになりました。

## ステップ 4:本物のアセットで作る

プラグインは、フレーム、四角形、テキスト、セクションの作成、塗り、線、角丸、オートレイアウト、パディングの設定、そしてノードへの画像の塗りつぶしができます。最後のものがモックアップを本物らしく見せます。`set_image_fill` はローカルのファイルパスを受け取るので、ディスク上の PNG や JPG なら何でも入れられます。

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

Viral Captions v2 をデザインしたサブエージェントは、各画面をこの順で作りました。

1. セクション内に `create_frame` で 393 x 852 の画面を作る。
2. カード、ボタン、画像スロット用に、`parentId` を指定した `create_frame` または `create_rectangle` の子要素を作る。
3. すべてのラベルに、本物の文言で `create_text` する。
4. 写真、ロゴ、アイコンは `set_image_fill` で入れる。
5. 完成した画面を `clone_node` で複製して次の画面の出発点にし、余白と文字サイズの体系をそろえる。

**アイコンは画像にする必要があります。** Figma には SF Symbols がなく、プラグインは SVG を取り込めません。サブエージェントは、ブランドマークを simple-icons から、UI アイコンを Lucide から(どちらもオープンライセンス)取得し、ヘッドレス Chrome で PNG にして小さなフレームに入れました。サインインボタンの Google の G と Apple のロゴも同じやり方です。

![Figma ファイルにある Viral Captions v2 のオンボーディング 3 画面。9:16 のキャプションプリセットカード 3 枚、Subclip のロゴ、見出し "Captions people stop for." のウェルカム画面。TikTok、Instagram、Shorts、YouTube、LinkedIn、X、Facebook、Snapchat の本物のマークを 2 列のコンパクトなグリッドに並べた "Where do you post?" 画面。Bold Clean、Spotlight、Kinetic Yellow など 6 つの本物のプリセットサムネイルを並べた "Pick your caption style" 画面。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## ステップ 5:エージェントに自分のフレームを確認させる

ツールの結果が教えてくれるのは、ノードが作られたことだけで、見た目が正しいかどうかは分かりません。どの指示も、最後にこのルールを付けています。

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

これで実際の問題が見つかりました。最初のエディタ画面では、書き出しを見ると、ツールトレイのラベルがホームインジケーターに触れていて、動画の静止画の下端に焼き込みの文字が一筋残っていました。別のラウンドでは、ある画面でチップバーとキーボードの子要素がいつの間にか消えていて、空のコンテナが見えたのは書き出しだけでした。エージェントが作り直しました。

知っておきたい Figma の癖が 1 つあります。同じノードに新しく `set_image_fill` しても、プラグインは新しい画像ハッシュを返すのに、Figma が古い画像を表示し続けたのです。同じハッシュの別ノードでは新しい画像が表示されました。新しい四角形に塗りつぶして同じレイヤー位置に置き、古い方を削除すると直ります。

## ステップ 6:フローを分岐ボードとして描く

オンボーディングは、画面を 1 列に並べるだけでは足りません。選択のあとに何が起こるかを見たかったのです。本物のコネクタは FigJam にしかないので、`set_default_connector` は "No connector found in the current page" で失敗しました。エージェントは、細い 4 px のフレームを矢印にして、選択肢ごとにテキストラベル("Subclip AI"、"Claude / ChatGPT"、"Own API key"、"Not now")を付けました。

![Figma で描いた AI Video Editor のオンボーディングの分岐フロー図。ようこそ、何を作る?、権限、「AI にどう編集させる?」が 1 列に並び、そこから 3 つのラベル付きの分岐が伸びる。Subclip AI はそのままホーム画面へ。Claude または ChatGPT は接続画面、パス画面、サインイン、メールコードへ。自分の API キーはキー画面を経てホームへ。メール欄はぼかしてある。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

最初の版では、どの線の上にも "arrow" という文字が浮いていました。Figma はフレーム名をキャンバスに表示しますが、矢印のフレームがすべて "arrow" という名前だったからです。その名前を空にしたらボードがすっきりしました。

このボードはプロダクトの方も変えました。分岐を見て、サインインを権限の直後に置くべきではないと気づき、Subclip AI を選んだらそのままエディタに入るべきで、パスやメールの画面は最初のプロンプト送信時だけでいいと分かりました。画面の一覧だけを見ていたら、この判断はできなかったと思います。

## 編集できるレイヤーか、レンダリングした画面か

あるとき、ダークとライトの両テーマで 24 画面を頼みました。プラグインの呼び出しで約 2,000 レイヤーを作るのは現実的ではなかったので、エージェントは HTML キットで画面を作り、ヘッドレス Chrome で PNG にレンダリングして、画像の塗りとして配置しました。速かった一方で、フレームはただの平らな画像でした。

| 方法 | 向いていること | 苦手なこと |
|---|---|---|
| プラグインで作る編集可能なレイヤー | Figma で微調整する最終画面、開発への引き渡し | 複雑な画面を何十枚も作るのは遅い。フォントとエフェクトが限られる |
| HTML キットを PNG にレンダリングして Figma に配置 | 大量の画面、1 つのカラートークンから 2 テーマ、素早い検討 | Figma では 1 文字も編集できない。HTML を直して再レンダリングが必要 |

今のルールはこうです。検討はレンダリングした画面でやり、選んだ方向を編集可能なレイヤーで作り直します。

## 修正をルールにする

2 つの作業で入れた修正がこれです。エージェントは同じ間違いを繰り返すので、今は毎回のデザイン指示に入れています。

| エージェントがしたこと | 自分が言ったこと | ルール |
|---|---|---|
| テスト動画の自分の静止画を、全フレームで「クリエイター」に使った | 自分の画像は使わないで | 個人の写真は使わない。本物のプロダクトのアセット、またはライセンスが明確か生成した人物を使う |
| 汎用のストック写真に切り替え、次に生成アバターにした | 本物のキャプションプリセットのサムネイルを使って | プロダクト自身のアセットを優先する。本物の機能が伝わる |
| プラットフォームのロゴを単純な記号で描いた | ロゴが違う、デザインが悪い | 本物のブランドマークを画像にして使う |
| "Subclip AI · Claude · Own key" のようなラベルを書いた | 単語の間の中点は消して、AI が作った感じがする | 中点の区切りは使わない。改行、カンマ、別々のチップにする |
| プラットフォームの選択を縦長のリストに広げた | 全体をコンパクトにして | 選択画面は 2 列のグリッドで詰めて並べる |
| 最初の画面にパスのバッジを出した | 入口でパスは見せないで | ユーザーが何もしないうちにペイウォールやサインインを出さない |
| プレースホルダーのロゴを使った | 正しい Subclip のロゴを使って | 本物のロゴファイルだけを使う |

最後の修正は、サブエージェントが 176 個のテキストノードをすべて走査して中点を探し、自分の写真を使った画像の塗りをすべて差し替え、各フレームを書き出し直して反映しました。自分の判断で決めたこと(30-Day Pass の "Recommended"、"260 credits" のような作った例の数字)も自分から報告してくれたので、レビューが速くなりました。

## プラグインの限界

| 限界 | 起こること | 回避策 |
|---|---|---|
| フォント | すべて Inter になり、プラグインでは別のファミリーを選べなかった | 特殊なフォントは画像で見せる(セリフ体のスタイルはプリセットのサムネイルで表現した) |
| グラデーション、ぼかし、回転 | ツールでは使えない | べた塗りにするか、効果を PNG にレンダリングする |
| 角ごとの角丸 | このプラグインのビルドでは未対応 | 一律の角丸にして、親フレームで角をクリップする |
| コネクタ | FigJam のみ | 細いフレームを線にし、テキストラベルを付け、フレーム名を空にする |
| ファイル | 作成も名前変更もできない | 手でやるか、Figma アプリを操作する |
| 重いファイル | 大きな `get_node_info` の読み取りでプラグインが固まることがある | 軽いファイルで作業し、プラグインを再起動してチャンネルに入り直す |
| SVG の取り込み | 不可 | SVG を PNG にレンダリングして `set_image_fill` を使う |

## 長いデザイン作業はサブエージェントに

Viral Captions v2 のデザインは、自分がメインのセッションでサインインのコードを書いている間、サブエージェントで進めました。数百回の Figma 呼び出しをメインのコンテキストから外せます。修正は作業の途中でメッセージとして届き、報告の前に反映されました。うまくいったポイントは 3 つです。

- **漏れのない指示。** チャンネル、セクションの位置、触らない一覧、プロダクトの事実(変えてはいけない価格、ブランドカラー、サインインボタンの仕様)、フレームの一覧、アセットのパス。
- **指示の中に自己レビューを入れる。** 全フレームを書き出して見てから報告する。
- **構造化した報告。** フレームの ID、各画面の内容、修正後に変えた点、そして自分で下した判断のすべて。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 毎回の呼び出しで `Request to Figma timed out` | プラグインが閉じた、固まった、またはエージェントが古いチャンネルのまま | プラグインを再起動し、新しいチャンネルをエージェントに渡す |
| 1 回の読み取りでプラグインが固まった | 巨大なテンプレフレームへの `get_node_info` | 軽い新しいファイルに移る。大きなノードを読まない |
| `Failed to find a connector` | デザインファイルで `set_default_connector` を実行した | 矢印はフレームで描く。コネクタは FigJam のみ |
| どの線の上にも "arrow" の文字 | Figma がフレーム名をキャンバスに表示する | 線のフレーム名を空にする |
| 新しい画像を塗ったのに古い画像のまま | Figma がそのノードで古い描画を保持した | 新しい四角形に塗り、同じ位置に置いて古いものを削除する |
| フレームの子要素が消えた | 原因は不明。作業中に 1 回だけ起きた | バッチのたびに書き出し直し、足りないものを作り直す |
| ファイル名を変更できない | プラグインにファイル操作のツールがない | Figma で手作業で変更する |

## セキュリティ

- **リレーはローカルに限定する。** MCP サーバーとプラグインの間のリレーは `127.0.0.1` だけで待ち受けてください。届いた人は誰でも、開いているファイルを編集できてしまいます。
- **私的な写真は渡さない。** `set_image_fill` に渡した画像は Figma ファイルに残り、ファイルのリンクは共有されます。
- **エージェントが読むものに気をつける。** コミュニティファイルには、エージェントを誘導する文章が入っていることがあります。ノード内のテキストはデータとして扱ってください。
- **削除ツールは慎重に。** `delete_node` と `delete_multiple_nodes` は 1 回の呼び出しで消せます。先に削除対象の一覧を出させ、取り消しは Figma のバージョン履歴で戻せることを頭に置いておきましょう。

## AI エージェントに任せるなら

- 作業エリア(セクション 1 つ)と、絶対に動かしたり編集したりしてはいけないノードの一覧を渡す。
- 報告の前に、すべてのフレームを書き出して見させる。
- 修正はルールとして書き留め、次の指示に貼る。
- 自分で下した判断とプレースホルダーの数字を一覧にしてもらい、確認できるようにする。
- 作業中はプラグインを開いたままにし、再起動したら新しいチャンネルを渡す。

## エージェントで試す

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## よくある質問

### Claude Code は Figma でデザインできますか?

はい。Talk to Figma MCP サーバーとそのプラグインを使えば、Claude Code は開いているファイルにフレーム、テキスト、画像、セクションを作れます。成果物は編集できる Figma のレイヤーです。

### Talk to Figma MCP は画像に対応していますか?

はい。`set_image_fill` は、ローカルのファイルパスの画像でノードを塗りつぶします。SVG の取り込みはできないので、アイコンやロゴも画像として入れる必要があります。

### Figma MCP が何度もタイムアウトするのはなぜですか?

プラグインが閉じた、重いファイルで固まった、またはチャンネル名が変わって再起動されたかのどれかです。軽いファイルでプラグインを開き直し、新しいチャンネルをエージェントに渡してください。

### AI エージェントは Figma のデザインファイルに流れの矢印を描けますか?

本物のコネクタとしては描けません。コネクタは FigJam にしかないからです。細いフレームで線を描いてテキストラベルを付け、Figma がキャンバスに名前を表示しないようフレーム名を空にしてください。

### Figma MCP で使えるフォントは何ですか?

自分の環境では Inter だけでした。プラグインでフォントファミリーを選べなかったので、他のフォントが必要なスタイルは画像で見せました。

### AI エージェントに Figma のレイアウトを動かされないようにするには?

作業用の新しいセクションを 1 つ渡し、絶対に動かしてはいけないノードの一覧を伝えます。セクションを移動させず、高さを伸ばすよう指示してください。

## 次のステップ

同じ Figma ファイルのアイコン編は、[Codex CLI でアプリアイコン案を生成して Figma でレビューする方法](/blogs/generate-app-icon-codex-cli-figma)をどうぞ。エージェント向けの Figma をサーバーで動かすなら[ヘッドレス Figma MCP サーバーのガイド](/blogs/figma-mcp-server-linux-vps-headless)、ストア用の画像なら [Figma で App Store スクリーンショットを作る方法](/blogs/how-to-create-app-store-screenshots-figma)を見てください。ここで紹介した画面は、[Subclip](subclip:inline-figma-mockups) の iPhone アプリ用です。
