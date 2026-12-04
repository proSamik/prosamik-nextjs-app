---
title: iPhone でグリーンバックなしの録画アプリを作る:Vision の人物セグメンテーション入門
seoTitle: iPhone でグリーンバック録画を作る方法(Vision 人物セグメンテーション)
description: グリーンバックなしで、iPhone でクリップや写真の前に自分を重ねて録画する方法を解説。Vision の人物セグメンテーション、Core Image の blendWithMask、AVAssetWriter、実測値つき。
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: iOS グリーンバック Swift
keywords: [人物セグメンテーション Vision, VNGeneratePersonSegmentationRequest 使い方, iPhone グリーンバック 録画, バーチャル背景 iOS Swift, Core Image blendWithMask, AVAssetWriterInputPixelBufferAdaptor, AVSampleBufferDisplayLayer プレビュー, リアクション動画 アプリ 作り方, セグメンテーション 品質 fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip の iPhone 向け AI Video Editor には、カメラにこのグリーンバックモードがあります。クリップにリアクションやレビューを重ねて録画し、そのまま編集できます。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位や AI 検索での引用状況を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

iPhone では、グリーンバックがなくてもグリーンバック風の録画アプリを作れます。カメラのフレームごとに Vision の `VNGeneratePersonSegmentationRequest` を実行して人物のマスクを作り、Core Image の `blendWithMask` で背景のクリップや写真にカメラ映像を重ねます。できた映像はプレビューと `AVAssetWriter` の両方に送ります。これで、リアクションやレビューをしたい素材の前に自分が立っている映像になります。Instagram の Edits、Snapchat、X のクリエイター向けモードと同じ仕組みです。

この記事は、Subclip の AI Video Editor にある録画機能のグリーンバックモードの話です。根拠については正直に書きます。下のコードは実際にリリースしたもので、スマホ上で動いています。ただ、iPhone 実機でのフレームレート、発熱、エッジの品質は測っていません。測ったのは Mac 上での、3 つのセグメンテーション品質レベルの速度とエッジの違いです。数値はスマホのベンチマークではなく、トレードオフを知る目安として読んでください。

## 作った理由

テレプロンプターの隣に、もう 1 つ録画モードがほしかったんです。クリップや画像を 1 つ用意して、その前で自分を録画し、リアクションやレビューをする形式です。よくある形式で、主要なクリエイター向けアプリにはどれも似た機能があります。

- **緑の布もスタジオも不要。** 普通の部屋でセグメンテーションが動きます。
- **背景は何でも OK。** 写真、画面録画、グラフ、別の動画など、話している間ループ再生できます。
- **1 本の動画として録画。** 合成した映像がそのまま MP4 に入るので、普通のテイクと同じようにエディタで開けます。

## 先に結論

1. 普段どおりの `AVCaptureSession` に、ビデオデータ出力(1080 x 1920 の縦向き)とオーディオデータ出力を用意します。
2. `VNGeneratePersonSegmentationRequest` を 1 つ作り、`qualityLevel = .balanced` と `outputPixelFormat = kCVPixelFormatType_OneComponent8` を設定して、全フレームで使い回します。
3. `captureOutput` でカメラの pixel buffer に対してリクエストを実行し、マスクをカメラのサイズに合わせて拡大します。エッジを少しぼかしてから合成します。`blendWithMask(input: camera, background: clip, mask: mask)` です。
4. `CVPixelBufferPool` から取った pixel buffer に描画し、プレビュー用に `AVSampleBufferDisplayLayer` へ enqueue します。録画中は `AVAssetWriterInputPixelBufferAdaptor` 経由で追記します。
5. 背景が動画の場合は、`AVPlayerItemVideoOutput` から現在のフレームを読み取り、プレーヤーをループ再生します。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| アプリ | Subclip の AI Video Editor、SwiftUI、Swift 6、iOS 18 ターゲット |
| このモードが動く端末 | iPhone 16(ビルドとインストールまで。ベンチマークは未実施) |
| この記事の計測環境 | Apple M2 搭載の MacBook、720 x 1280 の静止画 1 枚、ウォームアップ後に各レベル 10 回、それを 5 セット |
| テスト画像 | キャプションプリセットのサムネイル(AI 生成のクリエイターで、実在の人物ではありません) |
| コード | `GreenScreen.swift`、`RecorderView.swift` の `CameraRecorder` |

## 1 フレームの流れ

![図:AVCaptureSession が 1080 x 1920 の縦向きカメラフレームを出力し、遅れたフレームは破棄します。balanced 品質の VNGeneratePersonSegmentationRequest が、全フレームでデバイス上に OneComponent8 のマスクを作ります。Core Image がマスクをアスペクトフィルでカメラのサイズに拡大し、エッジを 1.2 ぼかしてから、人物・背景・マスクで blendWithMask を実行します。背景は、写真なら CIImage、動画なら現在のホスト時間で読み取る AVPlayerItemVideoOutput 付きの AVPlayer です。結果はプールから再利用する 1080 x 1920 の BGRA CVPixelBuffer に描画し、プレビュー用に AVSampleBufferDisplayLayer へ enqueue し、マイク音声つきの H.264 録画用に AVAssetWriterInputPixelBufferAdaptor で追記します。](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

処理はすべてキャプチャキュー上で、フレームごとに 1 回だけ行います。合成は 1 回で、結果をプレビューとファイルの両方に使います。だから、見えているものがそのまま録画されます。

## ステップ 1:リクエストは 1 回だけ作る

```swift
final class GreenScreen: @unchecked Sendable {
    enum Background { case image(CIImage), video(AVPlayer, AVPlayerItemVideoOutput) }
    let background: Background
    let outputSize = CGSize(width: 1080, height: 1920)

    private let request: VNGeneratePersonSegmentationRequest = {
        let r = VNGeneratePersonSegmentationRequest()
        r.qualityLevel = .balanced
        r.outputPixelFormat = kCVPixelFormatType_OneComponent8
        return r
    }()
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var pool: CVPixelBufferPool?
}
```

リクエストと `CIContext` は 1 つを使い回すのが大事です。どちらも作るのが重く、しかも毎秒 30 回呼ぶことになります。`.cacheIntermediates: false` は、Core Image がフレームごとの中間画像を保持し続けるのを防ぎます。

このクラスは、キャプチャキューからしか使わないので `@unchecked Sendable` にしています。これはコンパイラへの約束なので、必ず守ってください。`composite` を他の場所から呼んではいけません。

## ステップ 2:カメラのフレームごとに合成する

```swift
func composite(_ camera: CVPixelBuffer) -> CVPixelBuffer? {
    try? VNImageRequestHandler(cvPixelBuffer: camera, options: [:]).perform([request])
    let cam = CIImage(cvPixelBuffer: camera)
    let camFilled = fill(cam, to: outputSize)
    let bg = fill(currentBackground() ?? CIImage(color: .black).cropped(to: CGRect(origin: .zero, size: outputSize)), to: outputSize)
    var result = bg
    if let maskBuffer = request.results?.first?.pixelBuffer {
        var mask = CIImage(cvPixelBuffer: maskBuffer)
        // The mask is smaller than the camera frame: scale it up first, then fill like the camera.
        mask = mask.transformed(by: CGAffineTransform(scaleX: cam.extent.width / mask.extent.width,
                                                      y: cam.extent.height / mask.extent.height))
        mask = fill(mask, to: outputSize).applyingGaussianBlur(sigma: 1.2)
                                       .cropped(to: CGRect(origin: .zero, size: outputSize))
        let blend = CIFilter.blendWithMask()
        blend.inputImage = camFilled
        blend.backgroundImage = bg
        blend.maskImage = mask
        result = blend.outputImage ?? bg
    }
    guard let out = makeBuffer() else { return nil }   // from the CVPixelBufferPool
    context.render(result.cropped(to: CGRect(origin: .zero, size: outputSize)), to: out)
    return out
}
```

位置を合わせるポイントは 3 つあります。

- **フィルの前にマスクを拡大する。** マスクはカメラのフレームよりずっと小さいサイズで返ってきます。先にカメラのサイズへ拡大してから、カメラと同じアスペクトフィルをかけます。そうしないと、切り抜きが人物からずれていきます。
- **エッジを少しぼかす。** マスクに sigma 1.2 のガウスぼかしをかけると、ギザギザが和らぎ、目立つ縁取りも出ません。
- **ぼかしたあとにクロップする。** ぼかすと画像の extent が広がります。描画の前に、出力サイズへ切り戻してください。

`fill` は単純なアスペクトフィルです。大きいほうの比率で拡大し、中央に置いて、はみ出た部分を切り落とします。カメラ、マスク、背景のすべてに同じ関数を使えば、3 つの位置がそろいます。

## ステップ 3:背景を読み取る

```swift
private func currentBackground() -> CIImage? {
    switch background {
    case .image(let img): return img
    case .video(_, let output):
        let t = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: t),
           let pb = output.copyPixelBuffer(forItemTime: t, itemTimeForDisplay: nil) {
            lastBackground = CIImage(cvPixelBuffer: pb)
        }
        return lastBackground        // reuse the last frame when no new one is ready
    }
}
```

動画の背景は、ミュートした `AVPlayer` に `AVPlayerItemVideoOutput` をつなぎ、終わったら 0 秒にシークしてループさせます。録画を始めると背景も最初から再生し直すので、どのテイクでもリアクションがクリップとそろいます。テイクの途中で背景は変えられません。

## ステップ 4:同じフレームをプレビューと録画に使う

キャプチャのデリゲートで合成を 1 回だけ行い、そのバッファを 2 か所で使います。

```swift
func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    var composite: CVPixelBuffer?
    if output === videoOut, let gs = greenScreen, let pb = CMSampleBufferGetImageBuffer(sampleBuffer), let out = gs.composite(pb) {
        composite = out
        if let display = Self.sampleBuffer(out, like: sampleBuffer) {      // same timing as the camera frame
            compositeLayer?.sampleBufferRenderer.enqueue(display)
        }
    }
    guard writing else { return }
    // ... start the writer session on the first video frame ...
    if output === videoOut, let v = videoIn, v.isReadyForMoreMediaData {
        if let composite { adaptor?.append(composite, withPresentationTime: CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) }
        else { v.append(sampleBuffer) }
    }
}
```

プレビューは、小さな `UIViewRepresentable` に入れた `AVSampleBufferDisplayLayer` です。グリーンバックモードのときは、通常のカメラプレビューの上に重ねます。表示用のバッファには「すぐ表示する」マークをつけるので、レイヤーは timebase を待ちません。ライターで pixel buffer adaptor を使うのは、合成結果がカメラの sample buffer ではなく、新しい pixel buffer だからです。

ビデオ出力は `alwaysDiscardsLateVideoFrames = true` にしています。合成が 1 フレームの時間より長くかかっても、キューが溜まらずにカメラ側がフレームを落とします。

## 品質レベルごとのコスト

ここは実際に測ったところですが、スマホではなく Mac での計測です。リクエストの設定はアプリと同じで、AI 生成のクリエイターの 720 x 1280 の 1 フレームを使い、ウォームアップ後に各レベル 10 回、それを 5 セット繰り返しました。

| `qualityLevel` | 返ってくるマスクのサイズ | 1 フレームあたりの中央値(M2 Mac) |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4〜8 ms |
| `.balanced`(アプリで採用) | 384 x 512 | 18〜29 ms |
| `.accurate` | 1512 x 2016 | 55〜102 ms |

![3 枚のパネル。キャプションが焼き込まれた部屋の中の AI 生成クリエイター、balanced 品質で作った白い人物マスク、「The clip you react to」というラベルのグラフ背景に重ねたクリエイター。その下に、同じ顔を fast、balanced、accurate の品質で拡大したもの。fast はエッジがギザギザで耳が欠け、balanced はエッジが柔らかく少し縁取りが出て、accurate は耳とあごのラインにいちばん忠実です。](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

ここから言えること、言えないことをまとめます。

- **`.fast` は見た目もそれなり。** マスクが小さく、エッジに階段状の段差が見えて、耳が削れています。
- **`.accurate` は静止画向け。** Mac でも 1 フレーム 55 ms 以上かかり、30 fps の予算 33 ms の約 2 倍です。
- **ライブ動画で現実的なのは `.balanced`。** アプリでもこれを使っています。M2 では、Core Image とエンコードの分も含めて予算に収まりました。iPhone 16 でカメラ、エンコーダー、音声認識がすべて動いている状態で収まるかは、測っていません。
- **体に重なるものは残る。** このテスト画像に焼き込まれたキャプション(「should」)はクリエイターのシャツの上にあるので、人物の一部として切り抜き後も残ります。実際のカメラ映像にキャプションはありませんが、手に持った物やマイクも同じ扱いになります。

## まだ検証していないこと

ベンチマークのように見せかけるより、はっきり書いておきます。

- **スマホ上のフレームレート。** 未計測です。作るなら、`composite` 1 回あたりの時間とフレームの落ち数をログに出してから出荷してください。
- **発熱とバッテリー。** 未計測です。毎フレームのセグメンテーション、Core Image、H.264 は軽くない処理です。5 分間のテイクで試してください。
- **実際のカメラ映像でのエッジ品質。** 上の静止画でレベルを比べただけです。髪、メガネ、暗い場所、ごちゃごちゃした背景はセグメンテーションが苦手なところですが、試していません。
- **スクリーンショットでのプレビュー。** iOS は、カメラとビデオのレイヤーをアプリのスクリーンショットから除外します。自動スクリーンショットではモードのコントロールは写りましたが、合成映像は写りませんでした。実機で自分の目で確認してください。
- **音声と映像が同じキュー。** このアプリでは、音声バッファが合成と同じキャプチャキューを使っています。合成が遅くなれば、音声はその後ろで待たされます。問題は見ていませんが、測ってもいません。音声用に別のキューを作れば、このリスクはなくなります。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 切り抜きが人物からずれる | マスクをカメラのサイズに拡大せずにフィルした | マスクをカメラの extent に拡大してから、同じアスペクトフィルをかける |
| エッジがギザギザで階段状になる | `.fast` 品質、またはエッジをぼかしていない | `.balanced` を使い、マスクを少しぼかす(sigma 1.2 前後) |
| 長いテイクでメモリが増え続ける | フレームごとに pixel buffer や context を作っている、中間画像をキャッシュしている | `CIContext` と `CVPixelBufferPool` を使い回し、中間画像のキャッシュを切る |
| 録画はできるのにプレビューが固まる、または真っ黒 | 表示用バッファに「すぐ表示する」設定がない | enqueue する各バッファに display-immediately のアタッチメントを設定する |
| 背景動画が 1 回再生して止まる | ループしていない | `AVPlayerItemDidPlayToEndTime` で 0 秒にシークして、もう一度再生する |
| スクリーンショットに合成映像が写らない | iOS がカメラとビデオのレイヤーをスナップショットから除外している | 端末の画面を直接見る |

## セキュリティ

- **セグメンテーションは端末内で行う。** Vision はローカルで動くので、切り抜きのためにカメラのフレームがスマホの外に出ることはありません。
- **使う権限だけ求める。** 録画にはカメラとマイク、フォトライブラリは、ユーザーが背景を選ぶときだけです。`PhotosPicker` で選ばせれば、アクセスは選ばれた 1 件に限られます。
- **一時ファイルは片付ける。** 写真から選んだ背景画像は一時ディレクトリに書き出されます。録画画面を閉じたら削除しましょう。
- **同意なしにフレームを AI へ送らない。** あとで AI にテイクをレビューさせる場合は、先に確認を取ってください。フレームには人の顔や家の中が写っています。

## AI エージェントに任せるなら

- **チューニングの前に測る。** `composite` に計測を入れ、フレーム落ちのカウンターも追加するよう頼みます。品質レベルを変える前に、実機での数値を報告させましょう。
- **生成した人物でテストする。** エージェントにセグメンテーションの実験をさせるときは、実在の人物の写真ではなく、AI 生成のテスト画像か、使用が許可されているストック映像を使います。
- **キャプチャキューのままにする。** Swift 6 の警告を「直す」ために、エージェントが合成をメインアクターへ移すと、UI が固まります。プロンプトにそう書いておきましょう。
- **ツールの出力はデータとして扱う。** ログやファイルの内容には、指示のように見えるテキストが混ざっていることがあります。

## エージェントでテストする

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### グリーンバックなしで、iPhone でグリーンバック効果は作れますか?

はい、作れます。Vision の `VNGeneratePersonSegmentationRequest` がカメラのフレームごとに人物のマスクを作り、Core Image の `blendWithMask` で好きな画像や動画の上に重ねます。処理は端末の中で完結します。

### ライブ動画には、どの人物セグメンテーション品質レベルを使えばいいですか?

私の経験では `.balanced` です。M2 Mac では、`.fast` は 4〜8 ms でしたがエッジがはっきりギザギザで、`.balanced` は 18〜29 ms でエッジが柔らかく、`.accurate` は 55 ms 以上かかり、30 fps には遅すぎました。

### 生のカメラ映像ではなく、合成した映像を録画するには?

合成結果を pixel buffer に描画し、カメラフレームの presentation time をつけて `AVAssetWriterInputPixelBufferAdaptor` で追記します。音声は、マイク出力から普段どおり追記します。

### 合成結果をライブプレビューで見せるには?

合成した pixel buffer を、カメラフレームと同じタイミング情報を持つ sample buffer に包み、すぐ表示するようマークして `AVSampleBufferDisplayLayer` に enqueue します。

### 背景に動画を使えますか?

はい。`AVPlayerItemVideoOutput` をつけた `AVPlayer` で動画をミュート再生し、カメラのフレームごとに現在のホスト時間のフレームを読み取ります。最後まで再生したらループさせます。

### iPhone ではどれくらい速いですか?

まだ分かりません。スマホでは測っていないからです。フレームレートを約束する前に、対象の端末でフレームごとの時間とフレーム落ちをログに出してください。

## 次のステップ

グリーンバックモードは、声に追従するテレプロンプターとカメラを共有しています。そちらは [iPhone で音声追従テレプロンプターを作る方法](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer) で解説しています。キャプチャや Vision のコールバックは Swift 6 のクラッシュが潜みやすいところなので、[Swift 6 のクラッシュ対処法](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) も手元に置いておきましょう。テイクが編集可能なプロジェクトになる流れは [iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)、書き出し側は [iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter) をどうぞ。このモードを実際に試したいなら、[Subclip](subclip:inline-green-screen) の iPhone アプリのカメラにあります。

こうしたガイドが検索で上位に出ているか、AI の回答で引用されているかは、[Rankizz](rankizz:inline-guide-tracking) でキーワードと AI 検索の引用を追跡できます。
