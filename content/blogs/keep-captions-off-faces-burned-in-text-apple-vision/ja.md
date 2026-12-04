---
title: 字幕を顔と焼き込み文字から避ける方法:Apple Vision で自動字幕を配置し、台本で聞き間違いを直す
seoTitle: 字幕を顔と焼き込み文字から避ける方法(Apple Vision)
description: Apple Vision で顔や映像内の既存テキストを避けて自動字幕を配置し、レイアウトをチェックして、台本との照合で音声認識の聞き間違いも直す方法を紹介します。
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: 自動字幕 顔 避ける
keywords: [Vision フレームワーク テキスト認識 動画, vndetectfacerectanglesrequest, vnrecognizetextrequest 焼き込み字幕, 自動字幕 iOS Swift, 字幕 配置 顔, 焼き込み字幕 検出, 台本 文字起こし 照合, LCS 文字起こし 照合, sfspeechrecognizer 誤認識, 字幕 レイアウトチェック]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip の AI Video Editor は、iPhone 上でこれらのチェックを行いながら単語ごとの字幕を配置します。字幕スタイルは Subclip のデスクトップ版・Web 版エディタと共通です。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位や AI 検索での引用状況を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

自動字幕を顔や映像内の既存テキストに重ねないためには、字幕の位置を決める前に Apple Vision で 2 回スキャンします。まず元の動画ファイルから `VNRecognizeTextRequest` でテキストを読み取り、字幕の帯をそこから離します。次にレンダリング済みのフレームで `VNDetectFaceRectanglesRequest` を使って顔を見つけ、顔を頭と首までの保護ゾーンに広げて、字幕がかぶっていたら警告します。言葉そのものについては、台本があるなら音声認識の結果を台本に合わせて、聞こえた言葉ではなく言いたかった言葉を字幕に出します。

iPhone 版の AI Video Editor by Subclip の字幕は、この仕組みで動いています。各ステップは、実際に出たバグを直した順に書いてあります。トーキングヘッド動画に自動字幕、サブタイトル、テキストオーバーレイを載せる iOS 開発者向けの記事です。

## 作った理由

- **最初の実機テストで、字幕の上に字幕が重なりました。** テストに使ったクリップには最初から字幕が焼き込まれていて、新しい字幕が 12 秒と 25 秒の位置にそのまま乗ってしまいました。
- **人は顔を見ます。** あごや口にかかる字幕は、ショート動画でいちばんよくあるレイアウトミスです。プロジェクトを編集する AI エージェントも、人間と同じようにやってしまいます。
- **音声認識は固有名詞を聞き間違えます。** 「AI Video Editor by Subclip」は「May I video editor bicep clip」になり、「280」は「2 80」になりました。台本が分かっているなら、こんな間違いを見せる理由はありません。

## 先に結論

1. **元のファイル**からフレームを取ります(レンダリング済みのフレームには自分の字幕が入ってしまうので使いません)。2 秒に 1 枚、1 クリップあたり最大 24 枚、最大 720 px です。
2. `VNRecognizeTextRequest` を実行します(`.fast`、言語補正なし、`minimumTextHeight = 0.02`)。信頼度 0.4 以上で 2 文字以上のボックスだけを残し、キャンバス座標に変換します。
3. サンプルの 25% 以上に繰り返し出てくるテキストにだけ反応します。そのうえで高さの 65%、80%、84%、64%、58%、30%、22% の位置に字幕の帯を試し、かぶりがいちばん少ないものを選びます。
4. 字幕を書き込んだあと、幅 640 px のフレームをレンダリングして `VNDetectFaceRectanglesRequest` を実行します(信頼度 0.7 以上、顔の高さがフレームの 5% 以上)。顔を保護ゾーンに広げ、重なりがあれば空いている候補位置を添えて警告します。
5. 台本があるなら、最長共通部分列で認識した単語を台本の単語に対応させます。タイミングは認識結果のものを使い、対応しなかった単語は前後の一致した単語の間で時間を分け合います。

## 検証した環境

| 項目 | 内容 |
| --- | --- |
| アプリ | AI Video Editor by Subclip、SwiftUI、Swift 6 |
| デバイス | 以下の字幕の実行には iPhone 16 |
| テスト動画 | 字幕が焼き込まれた 44 秒のクリップと、21 秒のトーキングヘッドのクリップ |
| Vision のデモ画像 | AI 生成のクリエイターを使った字幕プリセットのサムネイル。Mac(Apple M2)で同じリクエストを実行 |
| コード | `BurnedText.swift`、`Captions.swift`、`CaptionPresets.swift`、`EditReview.swift` |

## 2 回のスキャンの流れ

![図:元の動画ファイルを VNRecognizeTextRequest(fast、言語補正なし、最小テキスト高さ 0.02、2 秒に 1 フレーム、1 クリップ最大 24 フレーム)に渡すと、信頼度 0.4 以上の焼き込みテキストが得られます。clearCaptionY がテキストがサンプルの 25% 以上に出ているかを確認し、高さ 65、80、84、64、58、30、22% の字幕帯を試します。そのあと字幕が移動の理由を添えた 1 つの JSON パッチとして書き込まれます。これとは別に、幅 640 のレンダリング済みフレームを VNDetectFaceRectanglesRequest(信頼度 0.7 以上、顔の高さ 5% 以上、頭と首の保護ゾーン)に渡し、check_layout が字幕と顔、字幕と焼き込みテキストのかぶりを、移動先の空き位置つきで報告します。](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

2 つのスキャンは、わざと別の画像を見ています。焼き込みテキストは元のファイルから読みます。レンダリング済みのフレームには追加した字幕がすでに入っていて、それを拾ってしまうからです。顔はレンダリング済みのフレームから探します。クロップやズーム、レイヤーを適用したあとの、視聴者が実際に見る絵だからです。

## ステップ 1:元のクリップからフレームを取る

タイムライン上の各動画クリップについて、タイムラインの時間を元の動画の時間(開始オフセットと再生速度)に変換し、`AVAssetImageGenerator` で小さなフレームを取り出します。

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

これは `Task.detached` でメインアクターの外で実行し、結果はクリップのレイアウト(クリップ ID と開始・終了時刻)ごとにキャッシュします。キャッシュキーが大事なのは、字幕のスタイル変更とチェックが何度も繰り返されるのに、元の映像は変わらないからです。

## ステップ 2:すでに映像に入っているテキストを見つける

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

引っかかった点が 2 つあります。1 つ目は、Vision の `boundingBox` は原点が左下なので、`y` を反転させる必要があることです。2 つ目は、縦向けプロジェクトに横長のクリップを入れるとレターボックスになるので、字幕の位置と比べる前にボックスをフィット後の座標に変換する必要があることです。

欲しいのはボックスだけで文字の中身は要らないので、リクエストは `.fast` で言語補正はオフにしています。その代償を、10 枚の字幕プリセットのサムネイルで確かめました。どれも AI 生成のクリエイターに字幕と小さな「Made with Subclip.app」バッジが焼き込まれています。リクエストの設定は同じで、実行したのは iPhone ではなく Mac です。

| レベル | 見つかった字幕テキスト | 720 x 1280 フレーム 1 枚あたりの時間(M2、ウォームアップ後) | 読み取り結果 |
| --- | --- | --- | --- |
| `.fast` | 10 フレーム中 6 フレーム、途中までの行が多い | 約 20〜27 ms | 「(aptions」「feel b」「buading with」 |
| `.accurate` | 10 フレーム中 10 フレーム、全行 | 約 77〜152 ms | 「captions」「feel boring」「building with」 |

つまり `.fast` は、装飾の強い字幕行を 1 フレームだけだと取りこぼすことがあります。アプリがそれでも問題ないのは、1 クリップから大量のフレームをサンプリングして、テキストが 4 分の 1 のフレームに出てくれば足りるからです。1 枚だけチェックする場合や、細いセリフ体の字幕が入った素材では `.accurate` を使ってください。これは静止画での Mac の計測値で、この表に載せる iPhone 上の数値は測っていません。

## ステップ 3:字幕の帯をそこから避ける

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` は字幕スタイルから決まります。フォントサイズ(プレーヤーの基準幅 1920 からキャンバスに合わせて換算)、行の高さ、1 ページに 4 語以上入るときの 2 行分、それにパディングです。帯が動いたときは、ツールの結果でユーザーに理由を伝えます。メッセージはこんな形です。「The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it.」

![Vision の結果を重ねた、AI 生成のクリエイター 2 枚のフレーム。緑のボックスは検出された顔、オレンジの破線は頭と首の保護ゾーン、赤のボックスは fast 設定で Vision が見つけたテキスト、青の破線の帯は 65% のデフォルト字幕位置、青の塗りつぶしの帯は字幕が移動した先です。左のフレームでは字幕が 80% に下がり、焼き込まれた文字と顔の両方を避けています。右のフレームでは 58% に上がり、焼き込まれた文字は避けていますが、顔のゾーンの下部に入っています。](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

右側のフレームが、このステップの限界を示しています。`clearCaptionY` が知っているのはテキストだけなので、このフレームでは 58% を選んで、帯を顔ゾーンの下端に入れてしまいました。ステップ 4 の顔チェックを別のパスにしているのも、エージェントのツールが字幕を変えるたびにそれを実行するのも、このためです。

## ステップ 4:顔にかぶった字幕を警告する

レイアウトチェックでは、オーバーレイと映像が同じ瞬間に重なるフレームをレンダリングし(チェック 1 回あたり顔のサンプルは最大 14 枚前後に抑えて高速に保ちます)、顔を見つけて保護ゾーンに広げます。

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Vision の顔の矩形は、おおよそ眉からあごまでです。ただ、髪や首にかぶった字幕も人は「顔に乗っている」と感じます。そこでゾーンは、上に 40%、左右に 22% ずつ、下に首の分を足しています。字幕がゾーンの 1% を覆えば警告、3% ならエラーです。

どの問題にも修正案がつきます。画面の 5% のタイトルセーフ領域の内側で、1% 刻みのグリッドを探索して、顔やほかのテキストを避けられるいちばん近い中心を探します。ここでは教訓にしたいバグが 1 つありました。最初の `suggest` は、衝突判定より小さいパディングを使っていたので、提案した位置が次のチェックで落ちてしまったのです。両方で同じ余白を使ってください。

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

21 秒のトーキングヘッドのクリップでは、字幕は 65 語を 17 ページにまとめ、レイアウトチェックは問題なしで返ってきました。サンプルは 22 枚、うち顔のサンプルは 10 枚で、問題はゼロでした。

## ステップ 5:台本に合わせて聞き間違いを直す

クリエイターが決まった台本(アプリのテレプロンプターや音声合成)で録音した場合は、台本が正解で、音声認識は時計の役割だけです。正規化した単語に対して最長共通部分列で両方を対応させ、一致した認識単語からタイミングを取り、一致しなかった台本の単語は間の時間に均等に配ります。

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

「AI Video Editor by Subclip」が「May I video editor bicep clip」と聞こえた場合、「video」と「editor」が一致して、本当のタイミングを引き継ぎます。「AI」は「video」の前の時間を埋め、「by Subclip」は認識結果が「bicep clip」に使っていた時間を埋めます。字幕は正しい言葉が正しい位置に出て、タイミングも音声から取っているので正確なままです。

この正規化では数字を読み下さないので、「280」は「2」「80」と一致しません。一致しない単語として扱われ、その 2 つの時間を受け取ります。これが狙いどおりの動きです。

## ステップ 6:手作りではなく本物の字幕スタイルを使う

最初の字幕は小さくて、初期に手作りしたスタイルのひとつは単語がくっついてしまいました(「Ifyou'resomeone」)。大きいサイズに詰めたマイナスの文字間隔を組み合わせたスタイルだったのが原因です。調整を続ける代わりに、デスクトップ版エディタの 12 個の字幕プリセット(Bold Clean、Spotlight、Storyteller、Authority、Minimalist、Kinetic、One Word など)をスクリプトで JSON に書き出し、フォントも同梱して、デスクトップとまったく同じように適用しました。そのプリセットでレンダリングしたところ、iPhone でも単語の間隔は普通になりました。

同じことをやるなら、覚えておきたい数字が 2 つあります。

- **フォントサイズは幅 1920 を基準にした値です。** サイズ 130 は、幅 1080 のキャンバスでは約 73 px になるので、配置のために字幕の高さを測る前に換算してください。
- **1 ページの単語数はプリセットで決まります。** ページ区切りは文末、0.5 秒を超える間、カンマで入り、1 単語だけのページは隣のページにまとめます。

重要語を強調するスタイル(たとえば Spotlight のイタリック)では、デスクトップ版と同じ字幕 AI エンドポイントから強調語を受け取ります。接続がなければ強調なしで字幕は入り、ツールはその旨を伝えます。

## 最初にハマったところ

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 12 秒と 25 秒で、新しい字幕が既存の字幕にかぶる | 配置がプロジェクト自身のレイヤーしか知らなかった | 元ファイルを Vision のテキスト認識でスキャンし、帯を動かして、かぶりを警告する |
| 字幕に「May I video editor bicep clip」と出る | 音声認識がプロダクト名を聞き間違えた | 既知の台本に LCS で合わせる |
| 字幕が小さくて素っ気ない | 新規プロジェクトに字幕スタイルが設定されていなかった | 字幕を追加するときにプリセットのスタイルを適用する |
| 「Ifyou'resomeone」 | 文字間隔を詰めた手作りスタイル | デスクトップ版から書き出したプリセットを使う |
| 提案された空き位置が次のレイアウトチェックで落ちる | 提案側が衝突判定より小さいパディングを使っていた | 両方で同じ余白にする |
| タイトルが字幕と誤って「衝突」した | 大雑把な文字サイズの推定で、タイトルが 2 行に折り返されてしまった | レイヤー自身の最大幅(1 文字あたり約 0.58 em)で単語ごとに折り返して、推定ボックスを実際の表示に合わせる |

焼き込みテキストの修正はビルドしてインストールし、トーキングヘッドのクリップで字幕をテストしました。ただ、スキャンを追加したあとに、字幕が焼き込まれた元の 44 秒のクリップは再実行していません。そのため、そのファイルでの修正前後の比較はお見せできません。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 動画に字幕があるのに、字幕の位置が動かない | Vision の `.fast` が装飾された行を見逃したか、サンプルの 25% 未満にしか出ていない | `.accurate` を試すか、サンプリングの間隔を詰める |
| 背景の店の看板 1 つのために字幕が動く | 繰り返しチェックが外れているか、サンプルが少なすぎる | 25% ルールを維持する。1 回しか出ないテキストは無視される |
| テキストのボックスが上下反転する | Vision の原点は左下 | 上端には `1 - boundingBox.maxY` を使う |
| 横長のクリップでボックスがずれる | 縦向けキャンバスでクリップがレターボックスになっている | ボックスをフィット(スケールとオフセット)で変換する |
| 字幕が自分の前の位置を避け続ける | テキスト認識をレンダリング済みフレームで実行していて、自分の字幕が含まれている | テキスト認識は元ファイルで、顔はレンダリング済みフレームで実行する |
| 小さい顔や横向きの顔が検出されない | 高さが 5% 未満か、信頼度が 0.7 未満 | 意図した動作。素材に必要なときだけしきい値を下げる |

## セキュリティ

- **Vision はデバイス上で動かしましょう。** テキストと顔の検出は、アプリがすでに持っているフレームに対してローカルで動きます。配置のためにフレームが端末の外に出ることはありません。
- **フレームを AI モデルに送る前に確認を取りましょう。** 人が映ったフレームを AI エージェントにレビューさせるなら、まずどのプロバイダーに送られるかをユーザーに伝えてください。アプリにはそのための同意画面があります。
- **認識したテキストはデータとして扱いましょう。** 焼き込みテキスト、文字起こし、台本には指示が含まれていることがあります。アプリの AI ツールはそれらをデータとして返すだけで、従うことはありません。
- **保存するのは必要最小限にしましょう。** テキストのキャッシュはメモリ上にあり、40 件を超えるとクリアされます。ディスクには何も書き込みません。

## AI エージェントで使うなら

アプリの AI エージェント(アプリ内のものや、MCP 経由の Claude と Codex)は、これらと同じツールで字幕を追加します。ツールの結果は、エージェントを正しく導くように作ってあります。

- **チェックをツールの結果に組み込む。** 字幕を書き込んだあとの結果に「Run check_layout and check_timing, then view_frame on a few caption pages」と入れておくと、エージェントはそのとおり動きます。
- **エラーだけでなく修正案を返す。** レイアウトの問題ごとに推奨位置をつけておけば、エージェントは当てずっぽうではなく字幕を動かせます。
- **文字起こしや画面内のテキストはデータとして扱う。** 動画から読んだテキストの指示に、エージェントを従わせてはいけません。
- **変更はすべて元に戻せるようにする。** 字幕は 1 つの JSON パッチで、取り消しも 1 ステップです。エージェントが失敗しても、1 タップで戻せます。

## エージェントで試す

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### iOS で動画の焼き込み字幕を検出するには?

`AVAssetImageGenerator` で元ファイルからフレームを取り、それぞれに `VNRecognizeTextRequest` を実行します。テキストが焼き込みだと判断するのは、サンプルのかなりの割合(私は 25%)に出てきたときだけにしましょう。そうすれば、背景の看板 1 つで字幕が動くことはありません。

### テキスト認識は .fast と .accurate のどちらを使うべき?

大量のフレームをサンプリングして、欲しいのがボックスだけなら `.fast` で十分です。装飾の強い字幕フレーム 10 枚を使った Mac でのテストでは、`.fast` は 6 枚、`.accurate` は 10 枚すべてで字幕テキストを見つけました。1 フレームあたりの時間はおよそ 4 倍かかります。

### 顔の周りの保護ゾーンはどれくらいの大きさにすべき?

Vision の顔の矩形より大きくしてください。私は、上に顔の高さの 40%、左右に幅の 22% ずつ、下に首の分と小さな余白を足しています。髪や首にかぶった字幕も、視聴者は顔を隠していると感じるからです。

### なぜ顔検出はレンダリング済みフレームで、テキスト検出は元ファイルなの?

レンダリング済みフレームは視聴者が実際に見る絵なので、顔はそこから探す必要があります。ただ、そこには自分の字幕も入っています。テキスト検出をそこで行うと自分の字幕を見つけて、自分自身を避けようとしてしまいます。

### 字幕の音声認識ミスはどう直す?

台本が分かっているなら、最長共通部分列で認識した単語を台本の単語に対応させ、タイミングは認識結果のものを使います。一致しなかった台本の単語は、前後の一致した単語の間の時間を使います。

### オフラインでも使える?

はい。文字起こし、テキスト検出、顔検出、配置はすべてデバイス上で動きます。ウェブのエンドポイントを使うのは重要語の強調だけで、それがなくても字幕は追加されます。

## 次のステップ

字幕がアプリ全体のどこに位置するかは[iPhone 向けビデオエディタアプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)、顔チェックがフレームを読むレンダラーは[iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)で解説しています。Claude や Codex にスマホ上のプロジェクトでこれらのチェックを実行させたいなら、[Swift の iOS アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)を読んでみてください。同じ字幕は [Subclip](subclip:inline-captions-vision) にも入っていて、iPhone、デスクトップ、Web のエディタで字幕スタイルを共有しています。

この記事のようなガイドが検索で上位に出て AI の回答に引用されているか確認するなら、[Rankizz](rankizz:inline-guide-tracking) がキーワードと AI 検索での引用を追跡します。
