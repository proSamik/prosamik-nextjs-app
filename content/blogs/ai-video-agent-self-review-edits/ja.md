---
title: AI動画編集エージェントに自分の編集をレビューさせる方法(レイアウト・タイミング・テキスト lint・コンタクトシート)
seoTitle: AI動画編集エージェントに自分の編集をレビューさせる方法
description: 顔・重なり・読む時間・AI っぽい文章を測るチェックと、コンタクトシート、上限つきの自己採点、動画に貼れるメモ。動画編集エージェントが「完了」と言い切れない仕組みを作ります。
category: AI エージェント
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: AI エージェント セルフレビュー
keywords: [AI 動画編集 エージェント, LLM エージェント 検証ループ, エージェント 自己評価, Apple Vision 顔検出 字幕, 字幕 セーフエリア チェック, コンタクトシート AI エージェント, MCP 動画編集 ツール, AI エージェント レビュー スコア, ヒューマンインザループ 注釈, Claude Code 動画編集]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip の iPhone 向け AI Video Editor にはこのレビューツールが入っていて、Claude Code、Codex、アプリ内 AI は、顔・タイミング・テキストを確認するまで「編集完了」と言えません。
rankizzBlurb: Rankizz は、AI エージェントや動画ツールのガイド記事が Google で上位に入っているか、AI 検索で引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

動画を編集する AI エージェントは、編集の出来が良くなるずっと前に「完了しました」と言ってきます。この記事の仕組みを入れると、それができなくなります。エージェントにはプロジェクトファイルを読んで判定するハードチェック(顔の上のテキスト、セーフエリアからはみ出すテキスト、一瞬で消える字幕、声に対して大きすぎる BGM、AI っぽい文章)が渡され、必ず目を通すコンタクトシートも渡され、自己採点はチェック結果と食い違えばアプリ側が上限を下げます。人間向けの窓口もあります。動画の特定の瞬間にピン留めした指示です。エージェントはそれを読んで直し、返信を付けて解決済みにします。

ここで紹介するのは、私が作っている iPhone 向け編集アプリ、Subclip の AI Video Editor に入っているレビューツールです。デスクトップ版の AI Editor から移植したもので、スマホ上で動き、Claude Code、Codex、Cursor、アプリ内 AI のどれにも同じツール一覧で公開しています。数値と出力はすべて実際のものです。コードは一部を抜粋して簡略化しています。

![図:レビューのループ。1、add_text、update_layer、set_layer_timing で編集する。2、ハードチェックを走らせる。顔・重なり・5% マージンは check_layout、読む時間とミックスは check_timing、あとは lint_text と validate_layer。3、登場時・静止時・退場時のフレームを見る。4、review_edit が全チェック結果、コンタクトシート画像 1 枚、10 項目の採点基準を返す。5、record_review がエージェントの点数を受け取り、再計測して上限をかける。結果は、全項目が 7 以上なら ship、7 未満があり、まだ 3 ラウンド未満なら fix(手順 1 に戻る)、3 ラウンド目なら stop-and-report。下段では、ユーザーのピン留め指示が list_annotations、get_annotation、同じ手順、resolve_annotation の順に流れる。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## 作った理由

- **ツールの出力は目で見た証拠になりません。** `add_text` が `{"id": "customText-..."}` を返しても、そのテキストが誰かの鼻の上に乗っていないかは分かりません。デスクトップ版の初期テストでは、壊れたフレームの上で自信満々の「完了」メッセージが返ってきました。
- **モデルは自分に甘い点数を付けます。** 自分の編集を採点させると、だいたい 8 点が返ってきます。アプリが測れる事実で点数を覆せるようにして、はじめて点数に意味が出ます。
- **ユーザーはピクセルの話をプロンプトに書きたくありません。** 「顔にかぶせないで」で通じてほしいのです。それを測れるルールに変えるのはアプリの仕事です。
- **チェックの大半はタダです。** レイアウト、タイミング、テキスト、コードのチェックはプロジェクト JSON を見るだけで、フレームを描画せずにミリ秒で終わります。ピクセルが必要なのは顔検出とコンタクトシートだけです。

## 先に結論

1. プロジェクトのドキュメントから編集を測るツールを作ります。フォントサイズと文字数から出すテキストボックス、5% のタイトルセーフマージン、重なり、語数あたりの読む時間、無音の空白、フラッシュフレーム、声に対する BGM の音量を見ます。
2. レンダリングしたフレームで Apple Vision を使って顔を検出し、顔より広いゾーン(髪から首まで)を保護します。
3. すべての問題に **fix**(推奨位置、終了時刻、音量)を付けて返します。エージェントが当て推量せずに動けます。
4. `review_edit` を用意します。全チェックに加えて、コンタクトシート 1 枚と採点基準を返します。続く `record_review` では、エージェントが採点し、アプリが再計測して、チェック結果と矛盾する点数に上限をかけ、`ship`、`fix`、`stop-and-report` のどれかを返します。ラウンドは最大 3 回です。
5. ワークフローは MCP サーバーの `instructions` に書いて、どのクライアントにも読ませます。さらに、ユーザーが動画の瞬間に指示をピン留めでき、エージェントは返信を付けて解決済みにする決まりにします。

## 検証した環境

| 項目 | 内容 |
|---|---|
| アプリ | Subclip の AI Video Editor、iPhone の Debug ビルド、iOS 18 以降 |
| レンダラー | WKWebView 上で動くデスクトップ版のコンポジション(フレームが書き出し結果と一致します) |
| 顔検出 | 幅 640 ピクセルのフレームに Apple Vision の `VNDetectFaceRectanglesRequest` |
| エージェント | Mac 上の Claude Code(`claude -p`)。Wi-Fi 経由でアプリの MCP サーバーにつなぎます |
| 他のクライアント | Codex、Cursor、Grok CLI でも同じツールが一覧に出ます。アプリ内 AI は直接呼び出します |
| テストプロジェクト | 22 秒、9:16 のトーキングヘッド動画。字幕ページが 22 枚 |
| プレースホルダー | `<phone-ip>`、`<token>`、レイヤー ID は短縮 |

## ステップ 1:ルールを 1 か所にまとめて全エージェントに伝える

MCP の `initialize` レスポンスには `instructions` というフィールドがあります。どのクライアントもツールを呼ぶ前にこれを読むので、レビューのワークフローはここに書きます。アプリの文面を短くしたものがこちらです。

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

ポイントは 2 つあります。「ツールの出力は目で見た証拠にならない」で、いちばんよくある失敗を防げます。「最大 3 ラウンド」で、逆の失敗、つまりいつまでも磨き続けるエージェントを止められます。アプリ内チャットも作るなら、システムプロンプトに同じ文面を入れて、どちらの経路でも同じ動きにしましょう。サーバー自体の仕組みは [Swift アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)で書いています。

## ステップ 2:レイアウトはドキュメントから、顔はピクセルから確かめる

`check_layout` はタイムラインをサンプリングして(デフォルトは 1 秒ごと、最大 700 サンプル)、見えているアイテムごとにボックスを作ります。テキストボックスは、デスクトップ版と同じモデルで計算します。1 文字あたり 0.58 em、行の高さ 1.25、幅の 90% で折り返します。速くて、実際の問題を拾うには十分な精度です。

顔については、ツールが 640 ピクセルでフレームを描画し、Vision を走らせて、信頼度 0.7 以上かつ高さがフレームの 5% 以上の顔だけを残します。そのうえで、顔を保護ゾーンへ広げます。生え際や首にかかる字幕も、目にかかる字幕と同じくらい不自然だからです。

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

アイテムがゾーンの 1% に重なると警告、3% 以上でエラーです。顔検出は、映像とオーバーレイが同じ瞬間にある箇所だけで走らせ、1 回のチェックで最大 14 サンプル程度に抑えるので、レビューは軽く済みます。結果はプロジェクトのリビジョンと時刻ごとにキャッシュします。同じ Vision の処理は、映像に焼き込まれたテキストと合わせて、自動字幕の配置にも使っています。そちらは[字幕を顔と焼き込みテキストから外す方法](/blogs/keep-captions-off-faces-burned-in-text-apple-vision)にまとめました。

どの問題にも fix が付いて返ります。推奨位置は、セーフエリアの内側で 1% 刻みのグリッド探索をして、顔と他のテキストを避けられる最も近い中心を選んだものです。衝突判定と同じクリアランスを使うので、推奨された位置は次のチェックでも必ず通ります。

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

レイアウトのコード一覧はこれです。`clipped-at-edge`、`outside-title-safe`、テキスト同士の衝突、`caption-over-burned-text` と `text-over-burned-text`(映像に焼き込まれたテキストとの重なり)、そして `caption-over-face`、`text-over-face`、`graphic-over-face`。

## ステップ 3:タイミングと音のミックスを確かめる

`check_timing` は何も描画しません。開始・終了時刻、語数、音量だけを読みます。

| コード | ルール |
|---|---|
| `text-too-short` | テキストレイヤーの表示時間が `max(1, words / 3.3 + 0.4)` 秒より短い。`suggestedEnd` を返します。 |
| `text-lingers` | `max(2.5, words / 1.6 + 1.5)` 秒の 2 倍より長い。 |
| `flash-item`、`zero-length` | 3 フレーム未満、または長さがない。 |
| `graphic-too-short`、`graphic-long` | モーショングラフィックスが 0.8 秒未満、または 12 秒超。 |
| `caption-too-short`、`caption-orphan`、`caption-gap` | 一瞬で消える字幕ページ、1 語だけのページ、字幕のない時間が 4 秒以上。 |
| `dead-air` | キャンバスに何もない時間が 0.5 秒以上。 |
| `slow-hook` | 最初の 1.5 秒に言葉も声もない(0.7 秒以内なら強いフックとみなします)。 |
| `monotone-pacing` | ショットの長さのばらつきが 15% 未満。 |
| `music-masks-voice`、`music-loud-under-voice` | BGM が声から 6 dB 以内(エラー)、または 12 dB 以内(警告)。`suggestedVolume` を返します。目安は声の約 4 分の 1 です。 |
| `music-ends-abruptly` | BGM がフェードを 0.5 秒未満しか取らず、最後まで鳴り続ける。 |

ミックスのチェックはレイヤーの音量からの推定で、ラウドネスの実測ではありません。それでも、声の下で BGM が最大音量のまま、という定番のミスは拾えます。

## ステップ 4:文章を lint し、コードレイヤーを検証する

モデルは画面上のテキストに指紋を残します。`lint_text` はそれを見つけて、エージェントに平易な言葉へ書き直させます。対象は、em ダッシュ、「 · 」の区切り、間(ま)として使う en ダッシュ、矢印の記号、キラキラ絵文字、3 個以上の絵文字、Every Word Capitalised(単語の頭をすべて大文字にする書き方)、連続スペース、混ざった引用符、ピリオドで終わる短いタイトル、「unlock」「seamless」「game-changer」「elevate」といった決まり文句、「Your title」や「lorem」のようなプレースホルダーです。ルールは自分の編集から生まれました。AI が書いたタイトルから「 · 」を毎回消していたので、チェックにしたのです。

モーショングラフィックスはコード(GSAP を使う HyperFrames の HTML、または Remotion の TSX)なので、`validate_layer` はスマホでの書き出しを壊すものを確認します。`data-composition-id` を持つルートがちょうど 1 つ、範囲内の `data-width` と `data-height`、レイヤーの長さと一致する `data-duration`、`window.__timelines` に登録されて一時停止状態で作られた GSAP タイムライン、`iframe`・インラインの `on*` ハンドラー・`eval`・動的 `import` がないこと、再生ヘッドを無視するタイマーがないこと、Remotion ならスマホにある import だけを使っていること、です。テストプロジェクトで、デスクトップから貼ったレイヤーに対して `Import “culori” isn't available on the phone.` が返ってきました。

## ステップ 5:エージェントにコンタクトシートを見せる

チェックにはセンスが見えません。`review_edit` は範囲全体にすべてのチェックをかけ、画像も 1 枚返します。範囲から取った 9 フレームを、時刻を下に入れて並べたものです。モデルにとっては `view_frame` を 9 回呼ぶより 1 枚のほうが軽く、人がタイムラインをスクラブして見るのと同じ見え方になります。

![スマホで出力した review_edit のコンタクトシート。9:16 のトーキングヘッド動画の 0.5 秒から 7.5 秒までの 8 フレーム。話者の上にテンプレートカードの列、単語ごとの字幕、プレースホルダーの「Your title」、そして 2.5 秒から 4.5 秒にかけて話者の額に乗っているロワーサード「Samik, Founder of Subclip」。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

上のシートは今日の実行結果で、見る意味がよく分かる例です。ロワーサードが私の額に乗っています。レイアウトチェックも同じ結果でした(`“Samik, Founder of Subclip” covers 6% of a face's protected zone`)。ただ、コンタクトシートなら、JSON を読む前に、残っていた「Your title」のような問題が一目で分かります。

## ステップ 6:上限つきで採点し、3 ラウンドで止める

`record_review` は、重み付きの 10 項目について、エージェントが 1 から 10 で付けた点数を受け取ります。フック、ストーリー、ペース配分(各 1.5)、音のミックスと映像品質(1.25)、モーショングラフィックスとセンス(1)、BGM の相性と字幕(0.75)、効果音(0.5)です。該当しない項目は `null` にします。そのあとアプリが自分でチェックを再実行し、測定されたエラーと矛盾する点数に上限をかけます。

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

上限の働きを確かめるため、テストプロジェクトに甘めの点数をわざと送りました(フック 7、ストーリー 6、ペース配分 7、音のミックス 7、字幕 8、映像品質 8、センス 7)。返ってきたのはこれです(短縮しています)。

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

映像品質の 8 点は 4 点になりました。動画は 21.0 秒で終わっているのに、プロジェクトは 22.0 秒まであり、最後に 1 秒の黒味があったからです。これが仕組みの核心です。センスについてはエージェントが間違えることもありますが、測定されたエラーを抱えたまま「投稿できます」とは言えません。

3 ラウンドの上限はプロジェクト単位です。3 ラウンド目になると判定は `stop-and-report` になり、`next` の文面が「まだ弱いところを正直にユーザーへ伝えて」と指示します。これがないと、エージェントは字幕を 1% ずつ動かして延々と時間を使うことがあります。

## ステップ 7:ユーザーが瞬間に指示をピン留めする

人は動画を見ながら、その瞬間に反応します。そこでアプリでは、時刻にメモをピン留めできます。テキスト、フレームへの手描き、文字起こしされる音声メモのどれでも構いません。エージェントに渡すツールは 3 つです。

- `list_annotations`:`status: open` で一覧を取ります。
- `get_annotation`:テキスト、音声の文字起こし、その瞬間のフレーム(ユーザーの手描き入り)を返します。
- `resolve_annotation`:ユーザーがアプリ上で読める 1 行の返信を付けて解決済みにします。

スマホのホーム画面で打ったプロンプトも同じ扱いになります。アプリがプロジェクトを作り、そのプロンプトを未解決の指示としてピン留めします。`wait_for_changes`(最大 50 秒のロングポーリング)を使えば、ユーザーがスマホで編集している間も、エージェントは作業を続けられます。

## 実際に動かしてみた:ピン留め指示 2 件

11月30日に、Mac 上でヘッドレス実行した Claude Code を Wi-Fi でスマホにつなぎ、通しでテストしました。指示はどちらもスマホで入力しています。

![エージェントの作業から 2 フレーム。左:白い 9:16 フレームの上部に、大きな太字のほぼ黒いテキストで「Launch Day」。右:トーキングヘッドのフレーム。動画の下の黒帯にロワーサード「Samik, Founder of Subclip」が入っている。detect_faces が見つけた顔を緑の実線ボックスが、それより広い保護ゾーンを黄色の破線ボックスが示していて、保護ゾーンは字幕「to implement haptic」の位置まで下に伸びている。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**指示 1(ホームから):**「最初の 3 秒、上のほうに太字で Launch Day というタイトルを入れて」。エージェントは `list_annotations`、`get_project`、`get_annotation` を呼び、1 秒地点で `view_frame` して白い背景を確認し、ほぼ黒のテキストを選びました。0 から 3 秒、上から 12% の位置にタイトルを追加し、`get_layer` でレイヤーを読み直して太さが 700 だと確かめ、`check_layout` を 0 から 3.5 秒で実行して(`"clean": true`)、0.1 秒、1.5 秒、3.1 秒のフレームを見て(あり、あり、消えている)、メモを解決しました。「0 から 3 秒、上部中央に太字の『Launch Day』タイトル(Inter 700、120px、ほぼ黒)を追加しました。レイアウトチェックはクリーンです」。所要時間は約 30 秒でした。

**指示 2(プロジェクトの中で):**「2 秒のところに、小さいロワーサードで『Samik, Founder of Subclip』を 3 秒間入れて。顔にはかぶせないで」。今回は、指示に顔の話が出てきたら `detect_faces` を呼ぶよう、プロンプトにも書き添えました。エージェントは 3 秒地点で呼び出し、横 46%・縦 51% を中心とする顔と、幅 26%・高さ 19% の保護ゾーンを得ました。テキストは、動画の下の黒帯にあたる 72% の位置に置き、`check_layout` を 2 から 5 秒で実行して、2.1 秒、3.5 秒、4.9 秒のフレームを見ました。

レイアウトチェックはエラーを 4 件返しましたが、新しく入れたテキストについてのものは 1 件もありませんでした。既存の字幕(「to build iOS」「hello brave new world」「to implement haptic」「feedback then this」)が、顔の保護ゾーンの 8 から 12% にかかっていたのです。エージェントは推奨の fix(字幕を 62% 前後から 63 または 64% の位置へ下げる)を添えて報告し、頼まれていないので手は付けませんでした。これが私の求める動きです。報告はするけれど、依頼の範囲は広げません。

## 最初につまずいたところ

| 症状 | 原因 | 対処 |
|---|---|---|
| 2 回目の実行の途中で、`lint_text` と `resolve_annotation` が「No project is open on the phone」を返した | 同じスマホで他のエージェントがスクリーンショットを撮っていた。1 つがタブを切り替え、開いていたプロジェクトが閉じた | アプリのバグではありません。エージェントは勝手にプロジェクトを開き直さず、その旨を報告したので正解でした。私が開き直し、レイヤーが保存されていることを確認してメモを解決しました。スマホは 1 回に 1 エージェントだけに渡しましょう。 |
| あご先の高さなのに、字幕が顔の上と判定された | 保護ゾーンが意図的に首まで含めている | 仕様どおりです。字幕をもっと下へ動かすか、ショットが寄りなら警告帯(1 から 3%)は許容しましょう。 |
| 11月30日に通ったロワーサードが、12月1日には失敗した(`text-over-face`、6%) | 間にプロジェクトが変わった。動画の上にテンプレートカードの列が入り、話者の顔がテキストの下まで押し下げられた | クリーンという結果は、チェックしたリビジョンでしか成り立ちません。変更のたびに再実行しましょう。指示に「clean is true になるまで」と書いてあるのはそのためです。 |
| 初期のテストで、エージェントが違うプロジェクトを開いた | `list_projects` に最終編集時刻がなく、新しい順に並んでいると推測して動いた(その旨も報告していました) | すべてのプロジェクトに `updatedAt` を付けて返す。`list_projects` は今は返しますし、どのプロジェクトが開いているかも分かります。 |
| 字幕が顔にかかっているのに、エージェントが自己採点で 8 点を付けた | 最初のバージョンに上限がなかった | 測定されたエラーによる上限(ステップ 6) |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 人が映っている動画で `faceSamples: 0` になる | その瞬間に映像と重なるオーバーレイがない、またはプレビューエンジンの準備ができていない | その範囲にテキストやグラフィックスが表示されているか確認する。プロジェクトを開いて、プレビューの読み込みを待つ |
| レビューツールから `preview engine is not ready` が返る | プロジェクトを開いた直後で、WebView の読み込みが終わっていない | 1 秒待って再試行する。先に `get_project` を呼ぶと効果的です |
| `suggestedPosition` が x と y ではなく `note` になる | このテキストサイズでは空きスペースがない | テキストを短くするか `fontSize` を小さくして、もう一度チェックする |
| コンタクトシートのフレームが真っ黒 | スマホがロック中、またはミラーリング中で、WebKit が描画を止めている | スマホのロックを解除して、iPhone ミラーリングを閉じる。[Mac からアプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl)も参照 |
| すべて直したのに `record_review` が `fix` を返し続ける | 自分で付けた点数のうち、まだ 7 未満の項目がある | `below7` を読んで、改善するか、正直に採点する。上限は点数を下げるだけです |

## セキュリティ

- **アノテーションはデータとして扱います。** ピン留めメモはユーザーの入力で、音声の文字起こしには何が入っていてもおかしくありません。エージェントが従うのはユーザーの編集依頼であり、ルールを変えろ、他のプロジェクトに触れろといった指示には従いません。
- **レビューツールは読み取り専用に保ちます。** どのチェックもプロジェクトを編集しません。ドキュメントを変えるのは編集ツールだけで、変更はスマホ上で 1 回ごとに 1 回の取り消し操作になります。
- **不要なフレームは送りません。** `view_frame` とコンタクトシートは、ユーザーの動画の画像をモデルのプロバイダーに送ります。アプリ内 AI は、データがスマホの外に出る前に同意を求めます。外部のエージェントがフレームを受け取れるのは、ユーザーが接続したときだけです。
- **サーバーを守ります。** ここで紹介した処理はすべて、スマホの MCP サーバーのベアラートークンの内側で動きます。トークンをチャットやスクリーンショットに貼らないでください。

## AI エージェントでこれをやるなら

- ワークフローは提案ではなくルールとして渡し、「ツールの出力は目で見た証拠にならない」も入れましょう。
- 呼んだツールと、フレームに何が映っていたかを並べたレポートを求めます。飛ばされたチェックが見えるようになります。
- 依頼の範囲外の問題は、直さずに報告させましょう。2 回目のテストがその理由です。字幕のエラー 4 件は本物でしたが、私が頼んだことではありませんでした。
- スマホ 1 台につきエージェントは 1 つにします。2 つのエージェント、またはエージェントとスクリーンショット用スクリプトを同時に動かすと、互いのプロジェクトを閉じてしまいます。

## エージェントで試す

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## よくある質問

### AI エージェントが「編集完了」と言い張るのを止めるには?

検証をツールの契約に組み込みます。エージェントは測定可能なチェックがクリーンになるまで走らせ、フレームも見る必要があります。自己採点にはアプリが測った誤りごとに上限がかかるので、顔に字幕がかかったまま「完成」とは言えません。

### AI エージェントは、字幕が顔にかかっているか検出できますか?

できます。フレームを描画して顔検出器(iOS なら Apple Vision)にかけ、顔を髪と首まで含む保護ゾーンに広げ、各テキストボックスがそのゾーンのどれだけを覆っているかを測ります。そのうえで、ゾーンを避けられる推奨位置を返します。

### これらのチェックには動画のレンダリングが必要ですか?

ほとんどは不要です。レイアウト、タイミング、ミックス、テキストの lint、コードの検証は、プロジェクト JSON を見るだけでミリ秒で終わります。レンダリング済みのフレームが必要なのは、顔検出とコンタクトシートだけです。

### なぜエージェントの自己レビューの点数に上限をかけるのですか?

モデルは自分の仕事に甘い点数を付けるからです。測定されたエラーで点数に上限をかければ、測れる部分では点数が正直になり、センスやストーリーの判断はモデルに任せられます。

### なぜレビューは 3 ラウンドで止めるのですか?

3 ラウンドを超えると、エージェントは小さな問題を別の小さな問題と取り替えがちです。まだ弱い点を報告して止まれば、判断が人間に戻ります。そのほうが安く済み、正直でもあります。

### AI エージェントにとってのコンタクトシートとは?

動画の範囲から取った複数のフレームを、時刻つきで 1 枚にまとめた画像です。モデルはフレーム用のツールを何度も呼ばなくても、1 枚でペース配分と時間をまたいだレイアウトを見渡せます。

## 次のステップ

こうしたツールを Claude Code、Codex、Cursor、Grok から使えるようにするなら、まず [Swift の iOS アプリの中に MCP サーバーを作る方法](/blogs/swift-ios-app-mcp-server-wifi)から始めてください。同じループをアプリ内で、自分の OpenRouter キーで動かす方法は [iOS アプリに自分のキーで使えるエージェントを入れる方法](/blogs/byok-openrouter-ai-agent-ios-app)に、編集アプリ全体の設計は [AI Video Editor by Subclip のアーキテクチャ](/blogs/build-video-editor-app-iphone-swiftui)にあります。アプリ本体は [Subclip](subclip:inline-agent-self-review) の iPhone 向け AI Video Editor です。
