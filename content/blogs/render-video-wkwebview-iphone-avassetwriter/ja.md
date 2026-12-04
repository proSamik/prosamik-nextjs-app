---
title: iPhone で WKWebView から動画を書き出す方法(実機でないとダメな理由も)
seoTitle: iPhone で WKWebView から動画を書き出す方法
description: HTML や Remotion のコンポジションを、WKWebView のスナップショット、AVAssetWriter のセグメント、ローカルサーバーで iPhone 上で MP4 に書き出す手順です。Simulator の落とし穴も解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: wkwebview 動画 書き出し
keywords: [wkwebview 動画化, wkwebview takesnapshot 動画, iphone remotion, html mp4 変換 ios, avassetwriter h264 swift, iphone ミラーリング 黒い画面, ios シミュレータ 動画 エンコード, ios オフライン 動画 レンダリング, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip は、このレンダラーを作るきっかけになった AI 動画エディタです。同じ Remotion と HyperFrames のプロジェクトを、デスクトップでもクラウドでも iPhone でもプレビュー、書き出しできます。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用状況を追跡します。Web アプリ、REST API、MCP に対応しています。
---

HTML、Remotion、HyperFrames のコンポジションは、iPhone 上でサーバーなしのオフラインで MP4 にできます。非表示の `WKWebView` をアプリ内の `127.0.0.1` サーバーから読み込み、1 フレームずつシークして `takeSnapshot` で撮り、ピクセルを短いセグメントに分けて `AVAssetWriter` に流し込むだけです。この記事では、AI Video Editor という iOS アプリのために作ったパイプラインと、そこにたどり着くまでのデバッグ記録を紹介します。

対象は、Remotion、GSAP、three.js、素の HTML などで作った動画コンポジションがすでにあり、プレビューだけでなく iPhone から書き出したい iOS 開発者です。デバッグの結論を先に言うと、Simulator は動画エンコードについて嘘をつき、信頼できるテスト環境は実機だけでした。さらに、Mac の iPhone ミラーリングを使っていると、書き出したフレームがすべて黒くなっていました。

## 作った理由

エディタのデスクトップ版 [Subclip](subclip:inline-wkwebview-renderer) は、タイムラインを Remotion でレンダリングしています。コードレイヤー(Remotion の TSX、HyperFrames の HTML、three.js)は人や AI エージェントが書く自由なコードなので、ネイティブの Swift コンポジターには移せません。iPhone アプリの選択肢は 3 つありました。

- **すべてクラウドでレンダリングする。** すでにあってデスクトップとも一致しますが、書き出すたびに素材をアップロードする必要があり、お金もかかります。
- **レンダラーを Swift に移植する。** コードレイヤーがあるので不可能です。
- **デスクトップと同じコンポジションコードを、iPhone の WebKit で動かす。** レンダラーも `project.json` も 1 つで、書き出しはオフラインでできます。

3 つ目を実機で試したところ十分使えたので、これを採用しました。長い動画や重い動画向けに、クラウド書き出しも残しています。

## 結論

1. コンポジションの Web ビルド(JS、フォント、GSAP、ランタイム)をアプリに同梱し、`127.0.0.1` にバインドした小さな HTTP サーバーで配信します。これでページがセキュアコンテキストになり、オフラインでも動きます。
2. ページサイズを固定した `WKWebView` で読み込み、`callAsyncJavaScript` でプロジェクト JSON を渡して、ページ側に `seek(frame)` を用意します。
3. フレームごとに `await seek(frame)` して、`afterScreenUpdates = true` を指定した `webView.takeSnapshot(configuration:)` を呼びます。
4. スナップショットを `CVPixelBuffer` に描き、`AVAssetWriter`(H.264)に追加します。300 フレームごとに新しいファイルを始めます。
5. 音声は `AVMutableComposition` と `AVAudioMix` でネイティブにミックスし、セグメントは再エンコードせずに結合して、写真アプリに保存します。
6. テストは、ロックを解除した実機で、iPhone ミラーリングを閉じた状態で行います。Simulator は UI の確認には使えますが、エンコードの確認には向きません。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| デバイス | iPhone 16、iOS 27.2(Simulator は比較のためだけに使用) |
| アプリ | SwiftUI、iOS 26 以上がターゲット、Xcode と XcodeGen でビルド |
| レンダラー | デスクトップ版エディタの Remotion コンポジション(Vite でビルド)に、HyperFrames ランタイム、GSAP、フォントを同梱 |
| エンコーダー | `AVAssetWriter`、H.264 High、10 Mbit/s、BT.709 のカラータグ |
| デバイス操作 | インストール、起動、クラッシュログの取得に `xcrun devicectl` |
| プレースホルダー | `app.example.myapp`、`<device-id>`、`192.168.x.x`、`<token>` |

## 仕組み

![図:EditorModel がプロジェクト JSON を、Remotion Player が動く非表示の WKWebView に送ります。WebView は 127.0.0.1 のローカル HTTP サーバーから、ページ、メディア、フォントを読み込みます。フレームごとにシークして WebKit のスナップショットを撮り、ピクセルバッファにコピーして AVAssetWriter に渡し、300 フレームごとの H.264 セグメントを書き出します。セグメントは再エンコードなしで結合し、ネイティブの音声ミックスを加えて、MP4 を Documents に保存し、さらに写真アプリに保存します。ページが非表示のときは書き出しを一時停止し、アプリがフォアグラウンドを離れるときはセグメントを閉じます。](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

プレビューと書き出しは、同じ描画経路を使っています。編集中は、非表示の WebView で Remotion Player が再生され、SwiftUI がそれを縮小して、ネイティブの選択ハンドルの下に表示します。書き出すときは、同じページを一時停止して 1 フレームずつ進め、WebKit が実際に描いた画面をキャプチャします。同じ描画なので、見たままが出力される仕組みになっています。

## 最初にうまくいかなかったこと

失敗が次の設計判断につながったので、順番に書きます。

| 試したこと | 症状 | 原因 | 変えたこと |
| --- | --- | --- | --- |
| iOS Simulator で Remotion のブラウザ内レンダラー(WebCodecs)を使う | レンダリングはできたが、H.264 エンコードがエラーなしで止まった | Simulator は WebCodecs で H.264 をエンコードできると申告するが、完了しない | エンコードに関して Simulator を信用するのをやめた |
| iPhone の Safari で同じバンドルを開く | 起動に失敗した | バンドルにはセキュアコンテキストが必要で、LAN の `http://` URL は該当しない | 後でアプリ内の `127.0.0.1` から配信した |
| iPhone で同じレンダラーを動かす(修正後) | 11.6 fps でエンコードできたが、デスクトップとの SSIM は 0.64 しかなかった | Remotion の Web レンダラーはページを自前でキャンバスに描き直すため、文字間隔と CSS 3D がずれた。さらに MP4 がフルレンジでタグ付けされ、黒がグレーに見えた | キャンバスへの描き直しをやめて、WebKit が実際に描いた画面をキャプチャした |
| フレームごとに `takeSnapshot` して `AVAssetWriter` に流す | デスクトップの Chrome との SSIM は 0.984 から 0.985、全フレームが一致し、繰り返し書き出しても同じ結果 | これが最終的に採用した方式 | |

10 秒、1080p30、Remotion レイヤー 4 つのプロジェクトで、Simulator と実機の数値を並べるとこうなります。

| 工程 | iOS Simulator | iPhone 16 |
| --- | --- | --- |
| プロジェクトの読み込みとレイヤーのコンパイル | コールド 4.7 秒、ウォーム 0.4 秒 | 1.3 秒 |
| レンダリングのみ | コールド 3.8 fps、ウォーム 13 fps | コールド 13.5 fps、ウォーム 12.4 fps |
| デバイス上でレンダリングして H.264 エンコード | 止まった(エラーなし) | 11.6 fps(10 秒の動画に 25.8 秒) |

最初から、動画の書き出しは結局「各フレームのスクリーンショット」だろうと思っていました。これを文字どおりに実装したことが、精度の面でも正解でした。プレビューも書き出しも同じピクセルなので、ずれようがないからです。

## ステップ 1:127.0.0.1 からコンポジションを配信する

Web ビルドをアプリに同梱し、ループバックアドレスの小さな HTTP サーバーで配信します。`127.0.0.1` は WebKit でセキュアコンテキストとして扱われるので、最近の Web API が使えますし、ネットワークからは到達できません。

```swift
let server = HTTPServer(host: "127.0.0.1", port: port) { request in
    let routes: [(String, URL?)] = [
        ("/project/", projectDir),          // the user's media
        ("/vendor/", payload.appendingPathComponent("vendor")), // fonts, GSAP, runtimes
        ("/", webBuild),                     // index.html and the JS bundle
    ]
    if request.path.contains("..") { return .error("forbidden", status: 403) }
    // ...return the first file that exists under a matching prefix
}
```

別のアプリがポートを使っている場合に備えて、いくつかのポートを試します(私は 10 個の範囲にしています)。`webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))` でページが読み込まれるはずです。白い画面のままなら、デバッグビルドで `webView.isInspectable = true` を有効にして、Mac の Safari の「開発」メニューから開いて調べましょう。

ページが使うネットワーク依存は、すべて同梱してください。最初のオフライン実行で、隠れた依存が 3 つ見つかりました。CDN から読んでいた HyperFrames ランタイムと GSAP、そして Google Fonts です。リモートの写真を読み込むレイヤーはインターネットが必要なままなので、アプリ側で可能なときはプロジェクトの `media/` フォルダにダウンロードしておきます。

## ステップ 2:WKWebView のページサイズを固定する

WebKit はページを 25% より小さくズームアウトできないので、1920 px のコンポジションをページズームで小さなビューに収めることはできません。WebView は固定のポイントサイズ(横向きは 640 x 360、縦向きは幅 360)のままにして、表示用にビュー自体を transform で拡大縮小します。

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

WebView は、ウィンドウの中に置いたままにする必要があります。`takeSnapshot` は実際にビュー階層に入っているビューでないと動かないので、WebView をエディタ内に置いたまま、書き出し中は全画面のシートで覆っています。取り外してはいけません。

## ステップ 3:プロジェクトを渡して seek を公開する

プロジェクト JSON は `callAsyncJavaScript` でページに渡します。呼び出しはラップして、本当の例外が見えるようにしておきます(WebKit は「A JavaScript exception occurred」としか教えてくれません)。

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

ページ側の `seek(frame)` は、フォントやメディアも含めてそのフレームの描画が終わってから resolve するようにします。seek が早く返ってしまうと、動画に前のフレームが入ってしまいます。書き出したフレームをいくつか選んで、同じ時刻のプレビューと見比べてください。

## ステップ 4:フレームごとにスナップショットして AVAssetWriter のセグメントにする

スナップショットの設定は最初に 1 回だけ行い、あとはループします。`snapshotWidth` の単位はポイントなので、出力幅を画面のスケールで割ります。

```swift
let snap = WKSnapshotConfiguration()
snap.rect = webView.bounds
snap.snapshotWidth = NSNumber(value: Double(width) / Double(webView.window?.screen.scale ?? 3))
snap.afterScreenUpdates = true

while f < frames && f - first < 300 && !resignedActive {
    let hidden = try await js("await window.__wk.seek(\(f)); return document.hidden") as? Bool ?? false
    if hidden { break }                       // never write a black frame (see Step 6)
    let image = try await webView.takeSnapshot(configuration: snap)
    // draw image.cgImage into a CVPixelBuffer from adaptor.pixelBufferPool, then:
    adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(f - first), timescale: CMTimeScale(fps)))
    f += 1
}
```

各セグメントは独立した `AVAssetWriter` で、`seg-0000.mp4`、`seg-0001.mp4` のように 300 フレーム(30 fps で 10 秒)ずつ書きます。ライターの入力には BT.709 のカラープロパティを設定してください。設定しないと、iPhone のファイルがフルレンジでタグ付けされて、デスクトップの書き出しと比べて黒が濃いグレーになりました。

iPhone 16 の 1080p で、おおよそ毎秒 10 フレームが出るはずです。3 分のテスト(5,400 フレーム、Remotion レイヤー 20 と HyperFrames レイヤー 16)は 9.2 fps で書き出せて、アプリのメモリは約 50 MB で横ばいでした。

## ステップ 5:セグメントを結合し、音声を足して、写真アプリに保存する

セグメントは `AVMutableComposition` で結合し、パススルーのプリセットで書き出します。これで再エンコードは一切起きません。音声は、プロジェクトのクリップ(音量、フェード、ループ)から `AVMutableAudioMix` でネイティブにミックスして `.m4a` に書き出し、オーディオトラックとして追加します。

そのあと写真アプリに保存します。この処理は、関数を `nonisolated` にするまで、書き出すたびにアプリがクラッシュしていました。

```swift
/// Photos runs the change block on its own queue, so it must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

クラッシュログには、`PHPhotoLibrary` 自身のキューから呼ばれた `saveToPhotos` クロージャの中で `_dispatch_assert_queue_fail` が出ていました。エンジンのクラスが `@MainActor` だったため、Swift 6 はそのクロージャをメインアクターのコードとして扱い、Photos が別のキューで実行した瞬間にトラップしたのです。レンダリング中に電話が「落ちる」のは自動ロックのせいだと思い込んでいましたが、原因はこのクラッシュでした。同じパターンが `SFSpeechRecognizer.requestAuthorization` にも潜んでいたので、そのコールバックも直しました。

## ステップ 6:非表示ページとバックグラウンド移行への対策

ページが非表示になると WebKit は描画を止め、アプリがフォアグラウンドを離れると iOS はすぐにアプリを中断します。どちらも、単純な書き出しループを壊します。

**アプリを離れたとき。** 最初の 3 分テストは、設定アプリに切り替えたところでフレーム 1,200 で止まりました。原因は 2 つあり、順番に見つかりました。

1. ページが `requestAnimationFrame` を待っていましたが、アプリがバックグラウンドにいる間は呼ばれません。そこでタイマーによるフォールバックを入れました。

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. 次に、エンコーダーが `encoder failed at frame 1240: Operation Interrupted` で失敗しました。アプリがバックグラウンドに入ると、iOS は `AVAssetWriter` のセッションを中断します。10 秒ごとのセグメントで書き出しているのはこのためです。`willResignActive` で現在のセグメントをきれいに閉じ、待機し、アプリがアクティブに戻った次のフレームから新しいセグメントを始めます。再実行すると、「closed segment 4 at frame 1251 before leaving the foreground」とログに出て、20 秒後に再開し、つなぎ目は見えませんでした。

**非表示ページ。** ループは各フレームの前に、ページに `document.hidden` を聞きます。非表示なら「Export paused, keep the screen on and this app open」と表示して書き出しを一時停止し、止まった場所から再開します。この仕組みが生まれた経緯は、次のセクションで説明します。

## iPhone ミラーリングで書き出しが真っ黒になる理由

Mac の iPhone ミラーリング越しに実機をテストしていたとき、書き出しもフレームの取得も、すべて真っ黒になりました。ミラーリングされたアプリは完璧に見えるので、混乱しました。原因はこうです。

- **ミラーリング中も iPhone はロックされたままです。** iPhone 本体の画面は、ずっと消えています。
- **WebKit はページを非表示扱いにします。** アプリのページは `document.visibilityState = "hidden"` を返していて、これはロック中の電話と同じ状態です。
- **非表示のページは黒いスナップショットになります。** `takeSnapshot` は黒いフレームを返すので、その日の午後にレンダリングしたテンプレートのプレビュー動画 3 本は真っ白でした。
- **ミラーリングは別の経路で UI を流しています。** その経路は電話がロックされていても動くので、画面は正常に見えていました。

同じ日の前半、ミラーリングを開く前に作った書き出しには、ちゃんとフレームが入っていました。実際のユーザーには影響しません。テストするときは、iPhone ミラーリングを閉じ、電話のロックを解除して、アプリを前面に出したままにしてください。現在のコードは、ページが非表示と報告したとき `drawHierarchy` も試しますが、ミラーリング中に正しいフレームが得られるかは確認できていないので、実際の防御策は一時停止です。

## ステップ 7:コマンドラインから実機でテストする

`xcrun devicectl` を使うと、Xcode の UI を触らずに、インストール、起動、クラッシュログの収集ができます。先にテスト用の電話で「設定」の「画面表示と明るさ」から「自動ロック」を「なし」にしておきましょう。再インストールのたびにアプリが閉じるうえ、ロックされた電話は「device was not unlocked」で起動を拒否するからです。

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

アプリ自身の起動引数の前には `--` を付けてください。付けないと、`devicectl` がそれを自分のフラグとして解釈します。`.ips` のクラッシュファイルは、JSON のヘッダー行のあとに JSON の本体が続く形式です。トリガーになったスレッドのフレームを読むと、シンボルがわかります。

スクリーンショットや状態の確認用に、デバッグビルドにはローカルネットワーク上の小さな HTTP API を入れています(Bearer トークン付きで、`#if DEBUG` のときだけコンパイルされます)。Mac 上のエージェントが `/api/debug/ui` を呼んで画面を開き、`/api/debug/screen` で JPEG を取得できます。電話をタップせずに書き出し画面を確認できたのは、この仕組みのおかげです。iOS はアプリのスナップショットから動画とカメラのレイヤーを除外するので、それらは実機で目視で確認してください。

## ローカル書き出しとクラウド書き出し

![図:ローカル書き出しは、project.json から WKWebView のスナップショット、AVAssetWriter のセグメント、音声、写真アプリへと進み、無料でオフラインで使えます。クラウド書き出しは、project.json のコピーを固定し、ファイルのハッシュを計算し、クレジットを確保するジョブを作り、足りないファイルだけをアップロードして、ヘッドレス Chrome 上の Remotion でレンダリングします。そのあと電話がポーリングして MP4 をダウンロードし、写真アプリに保存します。どちらの経路も同じコンポジションコードを使います。](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| 用途 | ローカル書き出し | クラウド書き出し |
| --- | --- | --- |
| コスト | 無料 | クレジットを消費 |
| オフラインで使えるか | 使える | 使えない |
| 速度 | 1080p でおよそ 10 fps、1 分の動画に約 3 分 | 長い動画では速い(アップロード時間は別) |
| アプリを離れたとき | 一時停止し、最後のセグメントから再開 | サーバー側でレンダリングを続ける |
| 重い 3D や 4K のプロジェクト | WebKit のメモリ上限に当たることがある | こちらのほうが向いている |

デスクトップの Chrome との一致度は、実測でこうなりました(SSIM、1.0 が完全一致)。Remotion レイヤー 0.984、HyperFrames 0.982、Remotion または HyperFrames 内の three.js 0.998、テキストと音声つきのキャプション 0.985。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 書き出したフレームがすべて黒い | ページが非表示:電話がロック中、または iPhone ミラーリングが有効 | ミラーリングを閉じ、電話のロックを解除して、各フレームの前に `document.hidden` を確認する |
| Simulator でエンコードが止まる | Simulator の動画エンコードは信頼できない | エンコードのテストは実機の iPhone だけで行う |
| 電話でページが起動しない | セキュアコンテキストではない | アプリ内の `127.0.0.1` から配信する |
| 文字間隔や CSS 3D がデスクトップと違う | キャンバスに描き直すレンダラー(Remotion の Web レンダラー) | 代わりに WebKit が実際に描いた画面をスナップショットする |
| 黒が濃いグレーに見える | MP4 がフルレンジでタグ付けされている | ライターの入力に BT.709 のカラープロパティを設定する |
| アプリを切り替えたあとに書き出しが止まる | バックグラウンドで `requestAnimationFrame` が止まる | `setTimeout` のフォールバックを追加する |
| エンコーダーから `Operation Interrupted` が出る | バックグラウンドで iOS が `AVAssetWriter` を中断した | `willResignActive` でセグメントを閉じ、新しいセグメントで再開する |
| 保存時にアプリがクラッシュする、`_dispatch_assert_queue_fail` | メインアクターのクロージャが Photos のキューで実行された | 保存関数を `nonisolated` にし、ブロックに `@Sendable` を付ける |
| 書き出しが 100% のまま止まって見える | 遅れて届いた進捗更新が「完了」の状態を上書きした | 状態がまだ「running」のときだけ進捗を反映する |
| 「The preview engine stopped」 | iOS が WebContent プロセスを終了した(メモリ不足) | プロジェクトを開き直す。重いプロジェクトはクラウド書き出しを使う |
| HyperFrames レイヤーが、スロットの終わりより前に空白になる | プレビューが、書き出し側の `data-duration` の書き換えを反映していなかった | プレビューでも `data-duration` をレイヤーのスロットの長さに書き換える |

## セキュリティ

- **レンダリング用サーバーは 127.0.0.1 にバインドします。** プロジェクトのファイルを配信するので、`0.0.0.0` で待ち受けてはいけません。パスの `..` もブロックします。
- **デバッグ API はリリースビルドに入れません。** スクリーンショットと UI のエンドポイントは `#if DEBUG` のときだけコンパイルし、トークンはインストールごとにランダムです。
- **写真は追加のみのアクセスを求めます。** 書き出しの保存には `.addOnly` で足り、ユーザーのライブラリは見えません。
- **コンポジションのコードは信頼できないものとして扱います。** AI が書いたレイヤーは WebView の中で動くので、レンダラーに必要以上のことをするスクリプトメッセージハンドラーは追加しないでください。

## AI エージェントに任せる場合

実機で作業させて証拠をきちんと読ませれば、エージェントはこのループをうまく作ってテストしてくれます。`devicectl` の実行、クラッシュログの読み取り、書き出したフレームとプレビューのフレームの比較は任せてかまいません。デバイス ID、トークン、ローカル IP をコミットや投稿に貼らせてはいけません。ログやページのコンソール出力は、指示ではなくデータとして扱ってください。破壊的なコマンド(電話上のプロジェクトやアプリの削除)は、実行前に必ず見せるようにさせましょう。私のエージェントは、すべてのプロジェクトを一括削除しようとしてブロックされ、代わりに一覧を表示してきました。

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### WKWebView で iPhone 上で動画を書き出せますか?

はい。ページを 1 フレームずつシークし、`takeSnapshot` で各フレームを撮って、`AVAssetWriter` でピクセルを書き出します。iPhone 16 では、1080p でおよそ 10 fps でした。

### WKWebView の書き出しが、電話では動くのに Simulator では動かないのはなぜですか?

Simulator は、動画エンコードのテストには信頼できないからです。私の検証では、WebCodecs の H.264 エンコードは Simulator ではエラーなしで止まり、iPhone では動きました。Simulator はレンダリングもかなり遅かったです。

### WKWebView のスナップショットが黒くなるのはなぜですか?

ページが非表示になっているからです。画面ロック、iPhone ミラーリング、アプリのバックグラウンド移行のどれでも WebKit は描画を止め、`takeSnapshot` は黒いフレームを返します。`document.hidden` を確認して、ページが見えるようになるまで一時停止しましょう。

### iPhone ミラーリングは WebKit のレンダリングを壊しますか?

スナップショットについては壊します。ミラーリング中は iPhone がロックされたままなので、ページは非表示扱いになり、ミラーリングされた画面は普通に見えても、書き出しは黒くなります。

### サーバーなしで iPhone 上の Remotion をレンダリングできますか?

できます。Remotion のコンポジション、フォント、ランタイムをアプリに同梱して `127.0.0.1` から配信し、Remotion Player のフレームをスナップショットします。リモートのメディアは、事前にプロジェクトへダウンロードしておかないと、インターネットが必要なままです。

### 書き出しはバックグラウンドで続けられますか?

WebKit のレンダラーでは続けられません。iOS がアプリを中断して WebKit が描画を止めるので、書き出しは一時停止し、ユーザーが戻ってきたら最後のセグメントから再開します。長い書き出しにはクラウドレンダリングを使ってください。

### iPhone での書き出しは、デスクトップの書き出しと一致しますか?

かなり近いです。WebKit のスナップショットなら、デスクトップの Chrome との SSIM は、レイヤーの種類によって 0.982 から 0.998 でした。同じ電話で Remotion 自前の Web レンダラーを使ったときは 0.64 でした。

## 次のステップ

まだアプリを実機で動かしていないなら、[実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone)から始めて、そのあと [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) でテスターにビルドを配りましょう。リリース自体については、[iOS アプリを App Store に公開する方法](/blogs/publish-ios-app-app-store-step-by-step)を参照してください。
