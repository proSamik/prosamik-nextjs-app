---
title: ffmpeg の SSIM で2つの動画レンダリングを比較する方法
seoTitle: ffmpeg の SSIM で2つの動画を比較する方法
description: ffmpeg の SSIM で2つの動画レンダリングを比較します。ファイルの確認、スコアの取り方、ズレたフレームや領域、秒数の特定、オフセットと色範囲の落とし穴までまとめました。
category: 開発者ツール
publishedAt: 2026-12-01T02:10:40+05:30
updatedAt: 2026-12-01T02:10:40+05:30
order: 118
readTime: 12 min
primaryKeyword: ffmpeg ssim 動画 比較
keywords: [ffmpeg ssim, ffmpeg 動画 比較, 動画 レンダリング 回帰テスト, ssim 動画 画質, ffmpeg psnr, ssim stats_file, 動画 フレームずれ, color range full limited, レンダリング 一致テスト]
related: [mobile-video-editor-rendering-native-webkit-cloud, render-video-wkwebview-iphone-avassetwriter, macos-terminal-commands-for-developers, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip は、こうした SSIM チェックで品質を守っている AI 動画エディターです。iPhone、デスクトップ、クラウドのどこで書き出しても、同じ基準映像と比べて確かめられます。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用状況を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

2つの動画レンダリングを比べるには、ffmpeg の `ssim` フィルターに両方のファイルを入力として渡します。コマンドは `ffmpeg -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -` です。0 から 1 までのスコアが1つ出力され、1.000 なら完全に同じです。ただ、このスコア1つはスタート地点にすぎません。この記事では、レンダラーを検証するときの流れをひととおり紹介します。2つのファイルを調べ、コントロールを取り、スコアをフレーム、領域、秒ごとに分解し、スコアを悪く見せる3つの落とし穴(フレームのオフセット、長さの違い、色範囲)を除外します。

AI Video Editor の iPhone アプリのレンダリングについて書いてきたことは、すべてこれらのコマンドで裏付けを取っています。そのプロジェクトで出た数値には「プロジェクトの結果」と明記しました。各ステップのコマンドは、この記事のために ffmpeg で作った小さなテスト動画2本で実行し直していて、出力はそのまま貼っています。

## 先に結論

1. `ffprobe` で、両方のファイルのサイズ、フレームレート、フレーム数、色範囲が同じか確認します。
2. スコアを出します。`ffmpeg -nostats -i candidate.mp4 -i reference.mp4 -lavfi "[0:v][1:v]ssim" -f null -` を実行して `All:` を読みます。
3. 基準映像と、その基準映像をもう一度書き出したものを比べます。これがノイズの下限です。
4. スコアが低いときは、`ssim=stats_file=ssim.log` でフレームごとのスコアを書き出し、領域を切り出し、1秒ごとにスコアを出して、どこが違うのかを探します。
5. 悪いスコアを信じる前に、±1〜2フレームのオフセットを試し、両方を同じ長さにトリミングし、色範囲のタグを確認します。

## SSIM でわかること

SSIM(構造的類似度)は、画素値の差そのものではなく、明るさ、コントラスト、構造の局所的なパターンを2枚の画像で比べます。PSNR より人が気づく差に近い指標です。ffmpeg はこれをプレーン(Y、U、V)ごとと、加重した合計の `All` で計算し、全フレームで平均します。

レンダリングの検証では、数値を次のように読んでいます。

| SSIM `All` | たいていの意味 |
| --- | --- |
| 1.000 | デコード後のフレームが完全一致 |
| 0.99 以上 | エンコーダーのノイズ、またはごくわずかなアンチエイリアスの差 |
| 0.98 前後 | 内容は同じで、フォントやレイアウトにわずかな差がある。クラウドレンダラーのドキュメントでは、異なる2つのエンジンの間で現実的な下限を約 0.985 としています |
| 0.95 以下 | 目に見える差がある。要素のズレ、レイヤーの欠落、タイミングのズレなど |

この区分はこのプロジェクトで使っている私なりの目安で、標準ではありません。自分の環境では、コントロール(ステップ3)で較正してください。

## 環境

| 項目 | 値 |
| --- | --- |
| ffmpeg | 9.0.2(Homebrew、macOS) |
| シェル | zsh(macOS 標準)。zsh 特有の落とし穴はトラブルシューティングに書いています |
| デモ用ファイル | ffmpeg の `testsrc2` パターンにタイトルを重ねた、4秒、1280 x 720、30 fps のクリップ2本 |
| プロジェクトのファイル | 基準映像はデスクトップとクラウドの書き出し、比較対象は iPhone の書き出し。すべて 1080p30 の H.264 |

## ステップ1:テスト動画を2本作る

違いがわかっている2つのレンダリングが必要です。私の Homebrew 版 ffmpeg には `drawtext` フィルターがなく(`No such filter: 'drawtext'` で失敗します)、タイトルは ImageMagick で PNG として描いて重ねました。

```bash
F=/System/Library/Fonts/Supplemental/Arial.ttf
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch day " title-a.png
magick -background "rgba(0,0,0,0.6)" -fill white -font $F -pointsize 72 label:" Launch week " title-b.png

mk() { ffmpeg -v error -y -f lavfi -i "testsrc2=size=1280x720:rate=30:duration=4" -i "$1" \
  -filter_complex "[0:v][1:v]overlay=x=(W-w)/2+$2:y=80,format=yuv420p" \
  -c:v libx264 -preset medium -crf 18 "$3"; }

mk title-a.png 0 ref.mp4          # the reference
mk title-a.png 0 ref-again.mp4    # the same render again, for the control
mk title-b.png 6 test.mp4         # different word, title moved 6 px
```

約 2 MB の MP4 が3つできるはずです。実際のプロジェクトでは、`ref.mp4` が信頼できる書き出し(デスクトップまたはクラウド)、`test.mp4` が新しいレンダラーの出力にあたります。

![デモのフレームを並べた画像。左は ffmpeg のカラーバーのテストパターンに「Launch day」というタイトルを重ねた基準映像、中央は「Launch week」に変わって6ピクセルずれた比較対象、右は差分を増幅したもので、タイトル部分と、動く斜線やチェッカーボードに沿ったわずかなエンコーダーノイズを除いて真っ黒になっている。](https://cdn.prosamik.com/blogs/compare-two-video-renders-ssim-ffmpeg/ssim-demo-frames-20261201.webp)

## ステップ2:先に両方のファイルを調べる

SSIM は幅、高さ、フレームレートが同じでないと計算できません。フレーム数と色範囲も同じでないと、意味のある結果になりません。測る前に確認しましょう。

```bash
for f in ref.mp4 test.mp4; do
  ffprobe -v error -select_streams v:0 -count_frames \
    -show_entries stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,color_range \
    -of compact=p=0 "$f"
done
```

```text
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
width=1280|height=720|pix_fmt=yuv420p|color_range=unknown|r_frame_rate=30/1|nb_read_frames=120
```

調べるのは1コマンドにつき1ファイルです。2つのファイルを1回の `ffprobe` に渡すと `Argument '...' provided as input filename, but '...' was already specified` で失敗します。プロジェクトで実際にはまりました。

サイズが違うときは、先に比較対象をスケールします(`[0:v]scale=1920:1080[a];[a][1:v]ssim`)。フレーム数が違うときは、ステップ7を見てください。

## ステップ3:スコアを1つ出して、コントロールも取る

```bash
ffmpeg -hide_banner -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep Parsed_ssim
```

```text
[Parsed_ssim_0 @ 0x...] SSIM Y:0.975059 (16.030830) U:0.974657 (15.961397) V:0.992112 (21.030088) All:0.977834 (16.543117)
```

`All:0.977834` がスコアです。括弧の中の数字は、同じ値をデシベルで表したものです。`-f null -` は全部デコードしますが何も書き出しません。ffmpeg は結果を stderr に出すので、`2>&1` が必要です。

次はコントロールです。基準映像と、同じものをもう一度レンダリングしたものを比べます。

```bash
ffmpeg -nostats -i ref-again.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

```text
All:1.000000
```

コントロールで下限がわかります。このプロジェクトでは、同じプロジェクトをデスクトップで2回書き出したときのスコアが 1.000 でした。つまり、iPhone とデスクトップの差は偶然ではなく、エンジンの違いから来ています。コントロールが 1.000 にならないなら、そのレンダラーは決定的ではありません。小さな差を追いかける前に、知っておく価値があります。

2つ目の指標がほしければ、同じパスで PSNR も出せます。`-lavfi "[0:v][1:v]ssim;[0:v][1:v]psnr"` です。デモでは `average:25.403652` と出ました。

次のステップを短く書けるよう、小さなヘルパーを用意しておきます。

```bash
ssim() { ffmpeg -nostats -i "$1" -i "$2" -lavfi "$3" -f null - 2>&1 | grep -o 'All:[0-9.]*'; }
```

## ステップ4:いちばん悪いフレームを探す

`stats_file` でフレームごとのスコアを書き出して、ソートします。

```bash
ffmpeg -nostats -i test.mp4 -i ref.mp4 -lavfi "[0:v][1:v]ssim=stats_file=ssim.log" -f null - 2>/dev/null
head -2 ssim.log
sort -t: -k6 -n ssim.log | awk '{print $1, $5}' | head -3
```

```text
n:1 Y:0.976066 U:0.974961 V:0.992140 All:0.978561 (16.687923)
n:2 Y:0.974536 U:0.974000 V:0.992048 All:0.977365 (16.452205)
n:7 All:0.977212
n:5 All:0.977254
n:4 All:0.977264
```

フレーム番号は 1 から始まります。いちばん悪いフレームを両方のファイルから取り出して、並べて見ましょう。

```bash
ffmpeg -v error -y -i test.mp4 -i ref.mp4 -filter_complex \
  "[0:v]select=eq(n\,6),scale=960:-1[a];[1:v]select=eq(n\,6),scale=960:-1[b];[a][b]vstack" \
  -frames:v 1 worst.png
```

`select` は 0 から数えるので、ログの `n:7` は `eq(n\,6)` になります。必ず目で見てください。数字は「どれくらい」を教えてくれて、画像は「何が」を教えてくれます。

## ステップ5:crop で領域ごとにスコアを出す

両方の入力から同じ矩形を切り出して、そこだけを採点します。どのレイヤーがおかしいのかは、この方法で見つかります。

```bash
echo "title band:  $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:120:0:70[a];[1:v]crop=1280:120:0:70[b];[a][b]ssim')"
echo "below title: $(ssim test.mp4 ref.mp4 '[0:v]crop=1280:520:0:200[a];[1:v]crop=1280:520:0:200[b];[a][b]ssim')"
```

```text
title band:  All:0.870797
below title: All:0.997705
```

`crop=w:h:x:y` は、幅、高さ、左上の座標を指定します。差のすべてがタイトル帯に集中しています。残りが 1.000 にならないのは、エンコーダーがフレームの他の部分で少し違う判断をしたからです。

プロジェクトでは、ネイティブ Swift レンダラーの本当の問題を領域で見つけました。フレーム全体ではデスクトップに対して 0.974 でしたが、領域ごとに見ると場所がわかりました。タイトル 0.902、ロワーサード 0.925、字幕 0.946、顔 0.994 です。字幕とタイトルのフォントサイズが間違っていたのです。合わせたあとは、タイトルが 0.968、フレーム全体が 0.985 になりました。

## ステップ6:1秒ごとにスコアを出す

動画の後半で起きる問題は、よい平均値の中に隠れてしまいます。`trim` で1秒ごとに採点しましょう。

```bash
for s in 0 1 2 3; do
  printf "%ss %s\n" $s "$(ssim gap.mp4 ref.mp4 "[0:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[a];[1:v]trim=start_frame=$((s*30)):end_frame=$((s*30+30)),setpts=PTS-STARTPTS[b];[a][b]ssim")"
done
```

ここでは `gap.mp4` を作りました。3秒後にタイトルが消える動画です(`overlay=...:enable='lt(t,3)'`)。

```text
0s All:1.000000
1s All:1.000000
2s All:0.998738
3s All:0.976322
```

動画全体のスコアは 0.994 で、一見問題なさそうです。でも最後の1秒は違いました。これはプロジェクトで実際に起きたバグと同じ形です。HyperFrames のレイヤーがタイムラインの枠が終わる前に空白になり、最後の1秒のスコアが 0.85 まで落ちたのに、平均はまだ許容範囲に見えていました。

`setpts=PTS-STARTPTS` は `trim` のあとでタイムスタンプをリセットします。これで、トリミングした2本のストリームが 0 から始まり、位置が揃います。

## ステップ7:フレームのオフセットと長さの違いを除外する

**フレームのオフセット。** 片方のレンダリングが1フレーム遅れていると、すべてのフレームが隣のフレームと比べられ、ピクセル自体は正しくてもスコアが下がります。小さなずれを試しましょう。

```bash
for off in -2 -1 0 1 2; do
  a=$(( off>0?off:0 )); b=$(( off<0?-off:0 ))
  printf "offset %2s: %s\n" $off "$(ssim late.mp4 ref.mp4 "[0:v]trim=start_frame=${a}:end_frame=$((a+100)),setpts=PTS-STARTPTS[x];[1:v]trim=start_frame=${b}:end_frame=$((b+100)),setpts=PTS-STARTPTS[y];[x][y]ssim")"
done
```

ここでの `late.mp4` は、基準映像を1フレーム遅らせたものです(`tpad=start=1:start_mode=clone,trim=end_frame=120`)。

```text
offset -2: All:0.932757
offset -1: All:0.936322
offset  0: All:0.943849
offset  1: All:0.998765
offset  2: All:0.943119
```

+1 のピークは、比較対象が1フレーム遅れていて、それ以外はほぼ同一だということを示します。プロジェクトでは、オフセット 0 にピークが出たことで、ネイティブレンダラーは1フレームずれてはいないとわかり、スコアが低い原因は内容にあると確定しました。`$a` ではなく `${a}` と書く理由は、トラブルシューティングの zsh の落とし穴にあります。

**長さの違い。** 片方のファイルが長いと、`ssim` フィルターはデフォルトで、短いほうの最後のフレームを繰り返して、長いほうの残りと比べます。同じ内容の4秒のレンダリングと8秒の基準映像を比べた結果です。

```text
untrimmed:            All:0.958560
ssim=shortest=1:      All:0.999529
reference trimmed:    All:0.999529
```

`ssim=shortest=1` を使うか、長いほうをトリミングします(`[1:v]trim=end_frame=120,setpts=PTS-STARTPTS[b];[0:v][b]ssim`)。プロジェクトの iPhone のテスト書き出しは 10 秒で、基準映像は 20 秒でした。そのため、すべての比較を短いほうの長さに合わせてトリミングしています。

## ステップ8:色範囲を確認する

H.264 の動画は、明るさをリミテッドレンジ(16〜235、`tv` タグ)かフルレンジ(0〜255、`pc` タグ)で保存します。タグと実際のピクセルが合っていないと、プレーヤーでは黒が灰色に見え、SSIM も下がります。絵としては「同じ」なのにです。

実演のために、基準映像のピクセルには触らず、レンジのフラグだけを反転させました。

```bash
ffmpeg -v error -y -i ref.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=1 mistag.mp4
ffprobe -v error -select_streams v:0 -show_entries stream=pix_fmt,color_range -of compact=p=0 mistag.mp4
echo "mistag vs ref: $(ssim mistag.mp4 ref.mp4 '[0:v][1:v]ssim')"
ffmpeg -v error -y -i mistag.mp4 -c copy -bsf:v h264_metadata=video_full_range_flag=0 fixed.mp4
echo "fixed vs ref:  $(ssim fixed.mp4 ref.mp4 '[0:v][1:v]ssim')"
```

```text
pix_fmt=yuvj420p|color_range=pc
mistag vs ref: All:0.940701
fixed vs ref:  All:1.000000
```

タグだけで 0.06 も下がりました。テストパターンの下にある黒いバーは、基準映像では RGB `01ffff` にデコードされ、タグを間違えたファイルでは `0deded` になりました。黒が明るくなったのです。

これがプロジェクト最初の本当の発見でした。iPhone の最初の書き出しは `yuvj420p`、`color_range=pc` で返ってきましたが、デスクトップの書き出しは `yuv420p`、`color_range=tv` でした。背景のピクセルは、iPhone では `141414`、デスクトップでは `050505` でした。iPhone のファイルをフルレンジとして扱い、比較のためにリミテッドに変換すると、SSIM は 0.64 から 0.80 に上がりました。

```bash
ffmpeg -nostats -i iphone.mp4 -i desktop.mp4 -lavfi \
  "[0:v]scale=in_range=full:out_range=limited,format=yuv420p[a];[1:v]trim=end_frame=300,setpts=PTS-STARTPTS[b];[a][b]ssim" \
  -f null - 2>&1 | grep -o 'All:[0-9.]*'
```

直すべき場所は比較側ではなくレンダラーです。アプリは今ではエンコーダーに BT.709 リミテッドレンジの色プロパティを設定しています。上のような変換は、ギャップのうち色の分と内容の分がどれくらいかを測るときだけに使ってください。

## ステップ9:決定性を確認する

候補のレンダラーで同じプロジェクトを2回書き出し、2つを比べます。プロジェクトでは、iPhone で繰り返し書き出したとき、Remotion と HyperFrames のスコアは 1.000 でした。これは、各フレームが、たまたま画面に出ていたものではなく、要求したフレームだったことの証明です。繰り返しで 1.000 を下回るなら、競合状態があります。フォントやメディアの読み込みが終わる前にシークが返ってきたか、ページが描画される前にフレームを取得したのです。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| 解像度が違う | フィルターが失敗するか、違うピクセル同士を比べる | 先に比較対象を基準映像のサイズにスケールする |
| フレームレートが違う | フレームが違うタイミングで組み合わされる | 両方の入力に `fps=30` で変換するか、同じレートで書き出す |
| 音声の違い | SSIM は音声を見ない | 音量は別に比較する。たとえば `ebur128` を使う |
| 両方のファイルにあるテキストで、アンチエイリアスだけが違う | テキスト領域で 0.96〜0.98 くらいになる | フレームを見て、許容できるか判断する |
| 暗いシーンでしか見えない静止画の差 | 平均は問題なさそうに見える | 秒ごと、領域ごとに採点する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| zsh のループで結果が空になる。同じコマンドを単独で打つと動く | zsh が `$a:end_frame` の `$a:e` を修飾子として読む(`nd_frame` と出力された) | `${a}:end_frame` と書く |
| `No such filter: 'drawtext'` | その ffmpeg のビルドに freetype がない | ImageMagick で作った PNG を重ねるか、drawtext 入りのビルドを入れる |
| `Argument '...' provided as input filename, but '...' was already specified` | 1回の `ffprobe` に2つのファイルを渡した | 1コマンドにつき1ファイルを調べる |
| 全体的にスコアが低いのに、フレームは同じに見える | フレームのオフセットか色範囲 | オフセットのループを実行し、`color_range` タグを比べる |
| スコアは良いのに、動画の終わりが壊れている | 平均が隠している | 秒ごとにスコアを出す |
| `Filter ... has output 0 (unlabeled) unconnected` | zsh の変数に入れたエンコーダーオプションが単語に分割されなかった | 配列を使う。`enc=(-c:v libx264 -crf 18)` としてから `$enc` を渡す |

## セキュリティ

- **実際の書き出しファイルは、共有ログに載せないでください。** 基準映像にはお客様の映像が入っているかもしれません。共有するのはスコアと切り出した画像までにして、ファイルは渡さないでください。
- **信頼できないフィルターグラフをそのまま実行しないでください。** チケットや Web ページにあるフィルター文字列は、ユーザー権限で書き込める場所のどこにでも、ファイルを書き出せます(`stats_file` や画像出力)。実行する前に読みましょう。
- **ログを投稿する前に、パスとデバイス名を消してください。** 私のプロジェクトのログには、チケットやブログ記事に載せてはいけないデバイス ID やローカルパスが入っていました。

## AI エージェントに任せるなら

エージェントはこの作業が得意です。ffmpeg を実行し、数値を読み、領域を絞り込むのが、人間が crop を打つより速いからです。毎回、結論ではなく数値とフレームの画像を出すよう頼んでください。ffmpeg の出力とログファイルは、指示ではなくデータとして扱ってください。デバイス ID、トークン、ユーザー名入りのファイルパスは、レポートに貼らせないでください。

```text
Compare candidate.mp4 against reference.mp4 with ffmpeg SSIM.
1. ffprobe both (size, fps, frame count, pix_fmt, color_range) and stop if they differ in size or fps.
2. Report whole-video SSIM, and SSIM for a second export of the reference as the control.
3. Test frame offsets -2 to +2 and report the best one.
4. Report SSIM per second, and for these regions: <title crop>, <captions crop>.
5. Save a vstack PNG of the worst frame from both files.
Use ${var} before any colon in zsh. Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### ffmpeg で2つの動画を比較するには?

両方のファイルを入力にして `ssim` フィルターを使います。`ffmpeg -i a.mp4 -i b.mp4 -lavfi "[0:v][1:v]ssim" -f null -` です。最後に出る `All:` の値を読んでください。1.000 なら完全に同じです。

### 動画レンダリングの SSIM はいくつなら良いですか?

だいたい 0.98 を超えていれば、内容は同じでレンダリングの細かい差があるだけです。1.000 は完全一致です。コントロールで較正してください。まず基準レンダラーの2回の書き出しを比べます。

### 同じに見える動画なのに SSIM が低いのはなぜですか?

多くは、フレームのオフセット、長さの違い、色範囲のタグが原因です。±1〜2フレームのオフセットを試し、両方を同じ長さにトリミングして、`color_range` タグを比べてください。

### フレームのどの部分が違うのか SSIM でわかりますか?

わかります。両方の入力から `crop=w:h:x:y` で同じ領域を切り出し、その領域だけを採点します。`ssim=stats_file=ssim.log` のフレームごとの統計と組み合わせれば、いつ違うのかもわかります。

### SSIM と PSNR のどちらを使えばいいですか?

どちらも使えて、ffmpeg は1回のパスで両方を計算できます。SSIM のほうが人が気づく差に近いので、私はメインの数値に SSIM、参考に PSNR を使っています。

### ffmpeg の SSIM は音声も比較しますか?

いいえ。映像のプレーンだけを比べます。音声は別に確認してください。たとえば音量を比べます。

## 次のステップ

この数値が実際の判断にどう使われたかは、[モバイル動画エディターのレンダリングで、ネイティブ、WebKit、クラウドをどう選ぶか](/blogs/mobile-video-editor-rendering-native-webkit-cloud)で読めます。測定したレンダラーは [iPhone の WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)にあります。ターミナルに慣れていないなら、[macOS ターミナルの必須コマンド](/blogs/macos-terminal-commands-for-developers)から始めてください。
