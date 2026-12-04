---
title: Codex CLI でアプリアイコン案を生成して Figma で選ぶ方法
seoTitle: Codex CLI でアプリアイコンを生成|Figma で比較して選ぶ方法
description: codex exec の画像生成ツールで iOS アプリアイコンの案を作り、何度か修正して Figma で見比べ、選んだ 1 枚を Xcode に入れるまでの手順をまとめました。
category: AI エージェント
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: アプリアイコン AI 生成
keywords: [アプリアイコン AI 生成, Codex CLI 画像生成, codex exec 画像, アプリアイコン アイデア, iOS アプリアイコン 1024, アプリアイコン プロンプト, Figma アプリアイコン 比較, appiconset 1024 のみ, アプリアイコン ホーム画面 サイズ]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: iPhone 向け Subclip の AI Video Editor のアイコンは、この記事で紹介する座りペンギンです。Codex で何ラウンドも案を出し、Figma で見比べて選びました。
rankizzBlurb: Rankizz は、アプリや AI ツールの解説記事が Google で何位なのか、AI 検索に引用されているのかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Codex CLI なら、文章のブリーフと参考画像からアプリアイコンの案を生成できます。さらにエージェントに頼めば、全案を Figma に並べて見比べられます。この記事を読めば、ブリーフを書く、`codex exec` で生成する、Figma で見比べる、気に入った案を修正する、ホーム画面サイズで確認する、Xcode に入れる、という流れを繰り返せるようになります。

これは Subclip の AI Video Editor で実際に使った流れです。午後いっぱいで A から T まで案が出ました。抽象的な再生マーク、いろいろなポーズのペンギンのマスコット、「Sub」ロゴのバリエーション、そして最終的に今のアイコンになった、曲線のビデオタイムラインの後ろに座るペンギンです。Codex と Figma は Claude Code に動かしてもらい、僕は選んで直すだけでした。

![Figma の「App icon options」セクション。抽象的な再生マークやヘッドセット付きの初期のペンギンから、再生ボタンや「AI」の三角を持つペンギン、6 種類の「Sub」ロゴ、Sub ロゴを持つ全身のペンギン、スマホにエディターを映したペンギン、曲線のタイムラインと座るペンギンの T1〜T3、白背景の T3W、角丸の 3D レイヤーマーク 3 つまで、アイコン候補が行ごとに並んでいる。](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## なぜ 1 つではなく複数案を出すのか

- **見たことのないアイコンは言葉にできません。** 最初のブリーフは悪くなかったのに、出てきた絵は違いました。10 案を一度に見て初めて、「4 番目のこれ、ただし再生ボタンはシンプルに」と自分の好みが言葉になりました。
- **修正が安い。** Codex は添付画像を編集できるので、「同じペンギンで背景を白に」はもう 1 回実行するだけです。デザインを一から作り直す必要はありません。
- **Figma に履歴が残る。** 各ラウンドがボードに残るので、3 ラウンド前の案に戻れます(K が K2、K3 になり、さらに T シリーズにつながりました)。
- **見ていないものは出荷しない。** エージェントへのルールは、「アプリに入れる前に必ず Figma で案を見せる」になりました。

## 結論

1. ブリーフを `BRIEF.md` に書きます。何を描くか、ファイル名、1024 x 1024、全面塗りの正方形、透過なし、禁止事項のリストです。
2. `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null` を実行します。プロンプトは `-i` の前に置き、stdin は閉じます。
3. 各 PNG を `sips` で確認し(幅 1024、`hasAlpha: no`)、目でも見ます。
4. 全案を Figma の 1 つのセクションに、キャプション付きの 450 x 450 画像フレームとして並べます。ローカルパスを指定した `set_image_fill` を使います。
5. 1 つ選び、お気に入りを添付してもう一度 Codex で修正し、60〜180 px で確認します。
6. 勝った案を `AppIcon.appiconset/AppIcon-1024.png` にコピーして、ビルドし直します。

## 使った環境

| 項目 | 内容 |
|---|---|
| 画像生成 | Codex CLI 0.172(`codex exec`)の内蔵画像生成ツール(内蔵ツールなら `OPENAI_API_KEY` は不要) |
| 操作役 | Claude Code。Codex をバックグラウンドで動かし、結果を Figma に配置 |
| Figma | Talk to Figma の MCP とプラグイン。「App icon options」セクション 1 つ |
| アプリ | SwiftUI の iPhone アプリ。アセットカタログには 1024 x 1024 のアイコンが 1 つだけ |
| ブランド | シアン `#26C9D6`、ネイビー `#153592`、白、そしてサイトの 404 ページにいるペンギンのマスコット |

## ステップ 1:ブリーフをファイルに書く

長いプロンプトをコマンドラインに直接書くと、引用符で壊れたり、ログで途中で切れたりします。そこでラウンドごとにブリーフを出力フォルダのファイルに書き、Codex にはそれに従うよう指示しました。最初のペンギンのラウンドはこんな内容でした(短縮版)。

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

ブリーフが効いたポイントです。

- **正確なファイル名。** エージェントがファイルの出現を待てるし、推測なしで配置できます。
- **「全面塗りの正方形、角丸なし、透過なし」。** 角は iOS が自分でマスクしますし、App Store のアイコンにはアルファチャンネルを含められません。
- **「STRICT」の禁止リスト。** 項目はどれも、前のラウンドで僕が出した修正指示です。
- **「60px で読める」。** 大きくてシンプルな形に寄せる効果があります。
- **「全部できるまで止まらない」。** これがないと、計画を説明しただけで終わることがありました。

## ステップ 2:2 つの罠を避けて codex exec を実行する

ブリーフと参考画像があるフォルダで、これで動きました。

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

途中で 2 つ罠にはまりました。

| 症状 | 原因 | 対処 |
|---|---|---|
| Codex がすぐ終了し、`Reading prompt from stdin...` と `No prompt provided via stdin.` と出る | `-i` はファイルのリストを取ります(`-i, --image <FILE>...`)。`-i ref.png "prompt"` と書くと、プロンプトが 2 枚目の画像として読まれ、Codex にプロンプトが渡りませんでした | プロンプトを `-i` の前に置く |
| `Reading additional input from stdin...` の後で止まったまま、画像が出てこない | バックグラウンドで実行すると、`codex exec` が stdin の追加入力を待ち続ける | `< /dev/null` で stdin を閉じる |

あとは、時間を当て推量せず、ファイルができるのを待ちます。

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

各ファイルが `pixelWidth: 1024`、`hasAlpha: no` になっていれば OK です。アルファチャンネルがある場合は、「透過なし」でもう一度生成させるか、背景色に重ねて平坦化します。

Codex の起動時には MCP のエラーもログに出ていました(Codex の設定にあるサーバーのうち、サインインが必要なもの)。画像生成には影響しませんが、Codex の設定を最小限にしておくとログが読みやすくなります。

## ステップ 3:作り直さず、お気に入りを編集する

1 つ選んだら、次のブリーフではその画像を添付して、変えるのは 1 点だけにします。こうするとラウンドをまたいでもキャラクターと画風が安定します。

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

キモは「それ以外はすべて同じにする」という言い回しです。実際のラウンドと、そのとき僕が言ったことは次のとおりです。

| ラウンド | 試したこと | 僕のフィードバック |
|---|---|---|
| A〜D | 抽象的な再生マークと最初のマスコット | D をしばらく実装していた |
| I | ヘッドセット付きのペンギン | 「ヘッドセットは使わない」 |
| K〜N | スマホ、メガネ、吹き出し、ニューラル再生ボタンを持つペンギン | 「4 番目がいい。ただし再生ボタンはシンプルに」 |
| N2〜N6 | シンプルな再生ボタン、中に「AI」、中央配置、白とグラデーションの背景 | 「ペンギンは中央で、カメラを見ている感じに」「背景は白で」 |
| S1〜S6 | ペンギンなしの「Sub」ロゴ | 「ペンギン以外の案も見せて」 |
| P1〜P3 | Sub ロゴを持つ全身のペンギン | 候補として保留 |
| K2、K3 | K に戻り、スマホの画面に本物のエディターを表示 | 「この画像で、うちのエディターの画面にして」 |
| T1〜T3 | 気に入ったサムネイルをもとに、曲線のタイムラインの後ろに座るペンギン | T3 を実装 |
| T3W | 白背景の T3 | 候補として保留 |

ここから 2 つルールができました。「AI」を表すために星やキラキラは使わないこと(ほかの AI アプリと同じに見えてしまいます)。そして、アプリに入れる前に必ず画像を見ることです。

## ステップ 4:全ラウンドを Figma に並べる

ファイルのフォルダより、案のグリッドのほうがずっと見やすいです。Claude Code に Talk to Figma MCP 経由で、全ラウンドを 1 つの Figma セクションに、1 ラウンド 1 行で並べてもらいました。

- 450 x 450 のフレームを 600 px 間隔、行は 700 px 間隔で配置します。
- 各フレームには `set_image_fill` とローカルの `imagePath` で画像を入れます。base64 は不要です。
- 各フレームの下にキャプション(「T3 Timeline, close crop」)、行にはタイトル(「Full penguin holding Sub logo」)を Inter 28 で付けます。
- 抽象マークには角丸をつけて iOS のマスクを再現し、ペンギンの画像にはつけません。
- 行を置くたびに、セクションを 0.25 倍で書き出して確認します。

レイアウトよりも大事なルールが 1 つあります。**エージェントにセクションを動かさせないこと。** セクションは僕が手で置いたので、新しい行は最後の行の下に足し、セクションは縦に伸びるだけです。エージェントに一度位置を勝手に変えられて、このルールができました。エージェントが Figma で動く仕組み全般は、[AI エージェントで Figma のアプリモックアップを作る方法](/blogs/design-app-mockups-figma-ai-agent-mcp)にまとめています。

## ステップ 5:ホーム画面のサイズで確認する

1024 px では気づかない問題が、60 px で見えてきます。セッション中はやっていなかったので、この記事を書くときに ImageMagick と iOS 風の角丸マスクで下の比較を作りました。

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![最終候補を 180、120、60 ピクセルで、明るい背景と暗い背景に並べた比較。K3(スマホを持つペンギン)、T1、T2、T3(実装済み)、T3W。60 ピクセルでも T1 と T3 のペンギンの顔とカラフルなタイムラインのバーは読めるが、K3 のスマホの画面はノイズになっている。](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

わかったことです。T シリーズは 60 px でも顔と色付きのバーが読めますが、K3 のスマホの画面はただの染みになります。T3 は寄りの構図で顔がいちばん大きく、そのため一番読みやすいです。T3W の白い背景は、明るいホーム画面だと溶けてしまいます。この確認は選んだあとではなく、選ぶ前にやってください。

## ステップ 6:勝った案を入れる

最近の Xcode は 1024 x 1024 のアイコン 1 枚だけを受け付け、小さいサイズは自動で作ってくれます。僕の `Contents.json` はエントリが 1 つだけです。

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

入れ替えはコピーだけです。古いアイコンはバックアップしておきます。

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

アプリのヘッダーのロゴ用に、別のイメージセットに 256 px のコピーも入れました(`sips -Z 256`)。アプリ内のマスコットとホーム画面を揃えるためです。ビルドしてインストールすれば、端末に新しいアイコンが出ます。出ない場合は、いったんスマホからアプリを削除してください。ホーム画面はアイコンをキャッシュします。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `No prompt provided via stdin.` | プロンプトが `-i` の後ろにあり、画像として読まれた | プロンプトが先、そのあとに `-i file.png` |
| `Reading additional input from stdin...` で止まる | stdin が開いたまま | `< /dev/null` を付ける |
| 頼んだ数より少ないファイルしかできない | 1〜2 枚で実行が止まった | 「全 N ファイルができるまで止まらない」を足し、ファイル数で待つ |
| `hasAlpha: yes` | 背景が透過 | 「透過なし」と頼むか、背景色に重ねて平坦化する |
| 星やキラキラが何度も出てくる | モデルが「AI」を表すときの定番表現 | 毎回のブリーフの STRICT に書く |
| ラウンドごとにキャラクターが変わる | 参考画像なしで新しいプロンプトを使った | お気に入りを `-i` で添付し、「それ以外はすべて同じにする」と言う |
| 端末に古いアイコンが残る | ホーム画面のアイコンキャッシュ | アプリを削除して入れ直す |

## セキュリティ

- **非公開の画像をクラウドのモデルに添付しない。** 参考画像は画像生成サービスに送られます。使うのは自分が権利を持つブランド素材にして、人物の写真は避けてください。
- **他社のロゴは入れない。** 僕のタイムラインのアイデアは、編集アプリのロゴが載ったサムネイルから来ました。ブリーフでは「レイアウトだけ取る」と指示しました。App Review も商標法も、そこは見ています。
- **Codex の権限は狭くする。** `-s workspace-write` と、アイコンのフォルダを指す `-C` で、ほかの場所には書き込めなくなります。画像生成の仕事に、サンドボックスを外すフラグは使わないでください。
- **前のアイコンを残す。** 入れ替えのたびにバックアップしておけば、コピー 1 回で戻せます。

## AI エージェントに任せるなら

- ブリーフをファイルに書かせ、Codex を動かす前にそのファイルを見せてもらいます。
- すべての案を Figma に置かせ、こちらが選ぶまで待たせます。見ていないアイコンを入れるのは、ビルドの無駄です。
- ラウンドごとに、これまでのフィードバックから作った禁止リストを渡します。
- Figma セクションの位置は自分のものだと伝え、行を足して縦に伸ばすだけにさせます。
- 報告の前に、サイズ、アルファ、60 px のプレビューを確認させます。

## エージェントで試す

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## よくある質問

### Codex CLI で画像は生成できますか?

はい。`codex exec` は Codex の内蔵の画像生成ツールを使えます。僕の環境では別の API キーは不要で、`-i` で添付した画像の編集もできました。

### codex exec で「No prompt provided via stdin」と出るのはなぜですか?

プロンプトが `-i` の後ろにあるからです。このフラグはファイルのリストを取るので、プロンプトがもう 1 枚の画像として読まれてしまいます。プロンプトを先に置いてください。

### スクリプトの中で codex exec が止まるのはなぜですか?

stdin で入力を待っているからです。バックグラウンドや別のエージェントから実行するときは、コマンドに `< /dev/null` を付けてください。

### AI で作る iOS アプリアイコンのサイズはどれくらいですか?

1024 x 1024 ピクセルの正方形で、角丸なし、透過なしです。角丸のマスクは iOS がかけ、小さいサイズは今の Xcode が 1 枚の画像から作ります。

### アプリアイコンの案をチームでレビューするには?

全案を、キャプション付きで 1 つの Figma セクションに、1 ラウンド 1 行で置きます。横並びで比較してコメントでき、ラウンドの履歴も見えたままになります。

### AI で作ったアイコンをホーム画面で読みやすくするには?

「60px で読める」大きくてシンプルな形を頼みます。そのうえで、選ぶ前に角丸のマスクを付け、明るい背景と暗い背景で 60〜180 px のプレビューを実際に見てください。

## 次のステップ

同じファイルで進めるほかのデザイン作業は、[AI エージェントで Figma のアプリモックアップを作る方法](/blogs/design-app-mockups-figma-ai-agent-mcp)をどうぞ。Codex をほかのツールと組み合わせるなら[Codex CLI に MCP サーバーを追加する方法](/blogs/codex-mcp-server-setup)、ストア用の画像なら [Figma で App Store スクリーンショットを作る方法](/blogs/how-to-create-app-store-screenshots-figma)も参考にしてください。このペンギンは、iPhone 向けの [Subclip](subclip:inline-app-icon) の AI Video Editor にいます。
