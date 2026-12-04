---
title: Swift 6 の並行処理クラッシュ(dispatch_assert_queue_fail)の直し方:音声認識・カメラ・写真のコールバック編
seoTitle: Swift 6 の dispatch_assert_queue_fail クラッシュを直す方法
description: SFSpeechRecognizer、PHPhotoLibrary、AVCapture、オーディオタップのコールバックで出る Swift 6 の EXC_BREAKPOINT を解消します。ログの読み方、@Sendable、メインへの戻し方を解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable クラッシュ, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization クラッシュ, phphotolibrary performchanges クラッシュ, exc_breakpoint swift concurrency, mainactor クロージャ バックグラウンド, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: Subclip の AI Video Editor for iPhone は、音声・カメラ・写真まわりのコードを Swift 6 で動かしています。ここで紹介するのは、テレプロンプターと書き出しを落とさないための修正です。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位と AI 検索での引用を、Web アプリ・REST API・MCP でトラッキングできます。
---

Swift 6 のアプリでコールバック内の `_dispatch_assert_queue_fail` でクラッシュするなら、ほぼ確実に、メインアクター用のコードがフレームワーク側のキューで動いています。コンパイラはクロージャを通しましたが、Apple のフレームワークがメインスレッド以外から呼んだ瞬間に、Swift 6 が差し込んだ実行時チェックに引っかかって止まったわけです。直し方は短く済みます。クロージャに `@Sendable` を付け、中から単純な値だけをコピーして取り出し、メインアクターへの復帰は自分で書きます。

この記事は、Subclip の AI Video Editor を作る中で出会ったクラッシュをまとめたものです。AI Video Editor は、テレプロンプター付きの録画、音声入力、写真への書き出しができる iPhone 向けの動画編集アプリです。どれも実際のクラッシュログやコンパイラエラーと、実際に採用した修正です。Swift 6 言語モードへ移行して、「落ちるはずのない場所」で `EXC_BREAKPOINT` を見かけるようになった iOS 開発者向けの内容です。

## 先に結論

1. クラッシュログを開き、自分のコードの少し上にあるフレームを見ます。`_dispatch_assert_queue_fail`、`dispatch_assert_queue`、`_swift_task_checkIsolatedSwift` があれば、メインアクターの分離チェックに失敗しています。
2. 次のフレームに出ているクロージャを探します(たとえば `closure #1 in PrompterTracker.startListening()`)。`@MainActor` な型の中で書いたため、Swift はメインアクターのコードとして扱っています。
3. そのクロージャに `@Sendable` を付けます。`requestAuthorization { @Sendable status in ... }` のようにします。これでメインアクター分離が推論されなくなり、実行時チェックも入りません。
4. クロージャの中では、必要なものを単純な値(文字列、数値、フラグ)にコピーし、`Task { @MainActor in ... }` で状態に触ります。
5. フレームワークを呼ぶだけのヘルパー(写真への保存、権限リクエストなど)は `nonisolated` にして、メインアクターを引き継がないようにします。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| アプリ | AI Video Editor by Subclip(SwiftUI) |
| 言語モード | Swift 6(XcodeGen の `project.yml` で `SWIFT_VERSION: "6.0"`) |
| デプロイメントターゲット | iOS 18 |
| Xcode | 27.2 |
| 端末 | iPhone 16(以下のクラッシュはすべて実機で発生) |
| 関係するフレームワーク | Speech、Photos、AVFoundation のキャプチャ、AVAudioEngine |
| プレースホルダー | `MyRecorder`、`MyTracker`、`app.example.myapp` |

## なぜ起きるのか

Swift 6 は、メインアクターのコードとしてコンパイルされたものが、コンパイラの見えない文脈から呼ばれたときに、実行時にアクター分離をチェックします。この動的チェックは Swift Evolution の SE-0423 で提案されています。昔からある Apple のコールバック(認可ハンドラ、認識結果ハンドラ、Photos の変更ブロック、オーディオタップ)は、SDK 上で `@Sendable` が付いていません。そのため `@MainActor` クラスの中で書いたクロージャは、気づかないうちにメインアクターのコードになります。フレームワークが自前のキューで呼ぶと、クロージャの入口のチェックが失敗し、アプリは `SIGTRAP` で止まります。

![図:@MainActor クラスの中で書いたクロージャを、Speech、Photos、AVCapture、AVAudioEngine のタップといった Apple のフレームワークに渡します。フレームワークはそれを自前のキュー(TCC、Photos、キャプチャキュー)で呼び出し、クロージャの入口にある Swift 6 の実行時チェックでメインアクターではないと判定され、アプリは EXC_BREAKPOINT で落ちます。直し方は 3 ステップです。クロージャに @Sendable を付ける、結果から単純な値だけをコピーする、Task { @MainActor in } で戻る。フレームワークを呼ぶだけの static ヘルパーには nonisolated を付けます。](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

ここが厄介なところで、ビルド時には何も警告されません。ターゲットは毎回きれいにビルドできました。クラッシュが出るのは、実機で本物のコールバックが走ったときだけです。

## 最初に踏んだ落とし穴

11 月 29 日に、録画と書き出しを作っている途中で踏んだ順に並べました。

| 症状 | 原因 | 修正 |
| --- | --- | --- |
| 録画画面を初めて開いたらアプリが消えた | `@MainActor` クラスの中で書いた `SFSpeechRecognizer.requestAuthorization` のハンドラが、プライバシーサービスの返信キューで実行された | `{ @Sendable status in ... }` にして、`Task { @MainActor in ... }` で戻る |
| 同じビルドで、音声入力の画面 | `recognitionTask` と `installTap` のクロージャも同じパターン | `@Sendable` なクロージャにして、`self` ではなくローカル変数をキャプチャする |
| MP4 の書き出し直後にクラッシュ | `PHPhotoLibrary.performChanges` がメインアクター用のブロックを Photos のキューで実行した | `nonisolated static func saveToPhotos` と `@Sendable` な変更ブロック |
| ビルドエラー:`sending 'buffer' risks causing data races` | `CMSampleBuffer` を `Task { @MainActor in }` に渡そうとした | 音声バッファはメインに渡さず、ロックを挟んでキャプチャキュー上で追記する |
| ビルドエラー:`static property 'withFraction' is not concurrency-safe` | 共有の `static let` な `ISO8601DateFormatter` | `nonisolated(unsafe) static let`。作成後は読み取り専用にする |
| ビルドエラー:`main actor-isolated static property ... can not be referenced from a nonisolated context` | メインアクターの型にある定数を、バックグラウンドのコードから読んだ | 定数を外に出すか、`nonisolated` にする |
| 音声認識が「結果を返さない」 | 並行処理は関係なかった。テスト音声がイヤホンから流れていて、iPhone のマイクには何も聞こえていなかった | スレッドまわりをいじる前に、入力レベルをログに出す |

最後の行がいちばん時間を取られました。手順 4 で改めて書きます。

## 手順 1:クラッシュログを読む

実機でアプリが消えたら、クラッシュログを取り出して、落ちたスレッドを表示します。私は Mac から `devicectl` を使い、Python を数行書きました。`.ips` ファイルは、JSON のヘッダー 1 行のあとに JSON の本体が続く形式だからです。

```bash
mkdir -p crash
xcrun devicectl device copy from --device <device-id> \
  --domain-type systemCrashLogs --source / --destination crash
ls -t crash | grep -i myapp | head -3
```

```python
import json, sys
text = open(sys.argv[1]).read()
body = json.loads(text[text.index("\n") + 1:])
images = body["usedImages"]
thread = next(t for t in body["threads"] if t.get("triggered"))
for f in thread["frames"][:14]:
    print(images[f["imageIndex"]]["name"], f.get("symbol"))
```

次のような出力になります。実際の最初のクラッシュを短くしたものです。

```text
EXC_BREAKPOINT (SIGTRAP)
libdispatch.dylib            _dispatch_assert_queue_fail
libdispatch.dylib            dispatch_assert_queue
libswift_Concurrency.dylib   _swift_task_checkIsolatedSwift
libswift_Concurrency.dylib   swift_task_isCurrentExecutorWithFlagsImpl
MyApp                        closure #1 in PrompterTracker.startListening()
MyApp                        thunk for @escaping @callee_guaranteed (@unowned SFSpeechRecognizerAuthorizationStatus) -> ()
TCC                          __TCCAccessRequest_block_invoke_8
libxpc.dylib                 _xpc_connection_reply_callout
libdispatch.dylib            _dispatch_root_queue_drain_deferred_item
```

下から上に読みます。プライバシーサービス(TCC)が XPC 経由でバックグラウンドのキューから返信し、認可ハンドラを呼びました。そこで Swift の分離チェック(`_swift_task_checkIsolatedSwift`)が「いまメインアクター上か?」と確認し、違ったので止まった、という流れです。自分の型名が出ているフレームが、直すべきクロージャです。

自分のクロージャの下に `Photos __...PHPhotoLibrary _performCancellableChanges...` が出ていたら、同じクラッシュの Photos 版です。

## 手順 2:認可と認識のコールバックを直す

クロージャに `@Sendable` を付け、結果から単純な値だけを取り出してから戻ります。

```swift
@MainActor
final class MyTracker: ObservableObject {
    @Published var listening = false

    func startListening() {
        listening = true
        SFSpeechRecognizer.requestAuthorization { @Sendable status in
            Task { @MainActor in
                guard status == .authorized else { self.listening = false; return }
                if self.listening { self.beginTask() }
            }
        }
    }
}
```

認識タスクには、もうひと手間あります。`SFSpeechRecognitionResult` は `Sendable` ではないので、そのままメインアクターのタスクに持ち込めません。先に文字列とフラグだけをコピーします。

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: request) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let errorText = error.map { "\($0)" }
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        if isFinal || errorText != nil { self.restartIfListening() }
    }
}
```

`generation` の番号は、タスクを始める前にキャプチャしておきます。タスクをキャンセルして新しく始めたとき、古いタスクから遅れて届いたコールバックは古い番号を持っているので、無視されます。これは並行処理の修正ではありませんが、「予想外の場所から来るコールバック」というバグの仲間です。早めに入れておくと安上がりです。

認可を `async` のコードで包む場合は、そのクロージャにも付けます。

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## 手順 3:写真への保存を直す

書き出したものを毎回写真に保存すると、動画を書き終えたあとにアプリが落ちました。クラッシュログには `PHPhotoLibrary` 自身のキューから呼ばれた `closure #1 in static WebEngine.saveToPhotos(_:)` と出ていました。エンジンのクラスが `@MainActor` だったので、static 関数とその変更ブロックがメインアクターのコードになっていたのです。

```swift
/// Photos runs the change block on its own queue, so this must not be main-actor code.
nonisolated static func saveToPhotos(_ url: URL) async throws {
    let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
    guard status == .authorized || status == .limited else { throw ExportError.photosDenied }
    try await PHPhotoLibrary.shared().performChanges { @Sendable in
        _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
    }
}
```

`nonisolated` で関数が引き継いでいたメインアクター分離を外し、`@Sendable` で、ブロックもメインアクターのコードと推論されないようにします。書き出し全体の流れは [iPhone の WKWebView から動画を書き出す方法](/blogs/render-video-wkwebview-iphone-avassetwriter) にまとめています。

ログを読む前は、書き出し中に端末が「落ちる」のを自動ロックのせいだと思い込んでいました。実際には、毎回このクラッシュでした。

## 手順 4:カメラとオーディオのバッファをメインアクターに触らせない

カメラとマイクのバッファは、キャプチャキューに毎秒何回も届きます。最初は、音声バッファをすべて、音声認識のリクエストがあるメインアクターに渡そうと考えました。

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 はこれをビルドさせてくれません。`error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]` が出ます。`CMSampleBuffer` は `Sendable` ではありませんし、そもそも毎秒何十個ものバッファをメインスレッドに通すべきではありません。

最終的に採用した形では、バッファはキャプチャキューに置いたままにして、いま使っているリクエストを持つ変数だけをロックで守ります。

```swift
@MainActor
final class MyTracker: ObservableObject {
    /// Read on the capture queue, swapped on the main actor.
    private nonisolated let request =
        OSAllocatedUnfairLock<SFSpeechAudioBufferRecognitionRequest?>(uncheckedState: nil)

    /// Called on the capture queue.
    nonisolated func append(_ buffer: CMSampleBuffer) {
        request.withLockUnchecked { $0?.appendAudioSampleBuffer(buffer) }
    }

    func beginTask() {
        let req = SFSpeechAudioBufferRecognitionRequest()
        request.withLockUnchecked { $0 = req }   // swap on the main actor
        // ...
    }
}
```

カメラ側は、バッファを `@Sendable` なクロージャ経由で渡すので、キャプチャのデリゲートがメインアクターの状態に触ることはありません。

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

キャプチャキューが変える UI の状態(ズーム、トーチ、「準備完了」)は、明示的にメインへ戻して公開します。`Task { @MainActor in self.zoom = shown }` のようにします。

ここからは寄り道の話です。ここまで直しても、最初のテストで認識結果はまったく返ってきませんでした。キャプチャキューとメインアクターの間で追記する場所を 2 回動かして、スレッドの問題だと信じ込んでいました。そこでキャプチャ接続からマイクの入力レベルをログに出してみると、原因は物理的なものでした。テスト用の原稿を読み上げていた Mac が、イヤホンに音を出していて、iPhone には無音しか届いていなかったのです。Mac のスピーカーから鳴らすと、レベルは約 -12 dB になり、言葉はすぐに認識されました。スレッドまわりをいじる前に、入力をログに出しましょう。

## 手順 5:オーディオエンジンのタップも同じように直す

`AVAudioEngine.installTap` は、ブロックをリアルタイムのオーディオスレッドで実行します。そこでメインアクターのクラスの `self` をキャプチャすると、同じクラッシュが待っています。タップが必要とするものは、先にローカル変数へコピーしておきます。

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

これはクラッシュではなく、コードを読んで見つけました。最初の音声クラッシュのあと、プロジェクト全体で `requestAuthorization`、`recognitionTask`、`installTap` をすべて検索して、まとめて直したのです。

## 手順 6:本物のデータ競合を隠さずに、コンパイルエラーを直す

Swift 6 は、ビルド時にもいくつかのコードを止めます。何度か出たパターンは 2 つです。

共有のフォーマッタ:

```swift
extension ISO8601DateFormatter {
    // error: static property 'withFraction' is not concurrency-safe because non-'Sendable'
    // type 'ISO8601DateFormatter' may have shared mutable state
    nonisolated(unsafe) static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
}
```

`nonisolated(unsafe)` は、コンパイラに「安全だと約束する」と伝えるものです。作成後にフォーマッタを誰も変更しない場合にだけ、正直な使い方になります。約束できないなら、使う場所でフォーマッタを作りましょう。

メインアクターの型にある定数を、バックグラウンドのコードから読むケース(`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`)では、定数を普通の `enum` に移すか、`nonisolated static let` にします。`Sendable` な型の定数には、メインアクターは要りません。

## ありがちな落とし穴

`@MainActor` な型の中にある次の API は、出荷前にひとつずつ確認してください。修正の列は、このアプリで効いた方法です。

| API | コールバックが動く場所 | 修正 |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | プライバシーサービスの返信キュー | `@Sendable` なクロージャにして、メインへ戻る |
| `recognitionTask(with:resultHandler:)` | Speech のキュー | `@Sendable`、文字列をコピーして取り出し、メインへ戻る |
| `PHPhotoLibrary.performChanges` | Photos のキュー | `nonisolated` な関数と `@Sendable` なブロック |
| `AVCaptureVideoDataOutput` / `AudioDataOutput` のデリゲート | 自分のキャプチャキュー | 処理はそこで済ませ、UI の状態だけメインへ戻す |
| `AVAudioEngine.installTap` | オーディオのレンダースレッド | `@Sendable`、ローカル変数をキャプチャし、`self` は使わない |
| `AVCaptureDevice.requestAccess` | バックグラウンドのキュー | メインアクターの `Task` から `async` 版を使う |
| `queue: nil` の `NotificationCenter` オブザーバー | 通知を送ったスレッド | `queue: .main` を渡すか、メインへ戻る |

最後の 2 行は、同じパターンに対する一般的なアドバイスです。このアプリでは、すでに `async` の権限 API と `.main` のオブザーバーを使っていたので、クラッシュしませんでした。

## トラブルシューティング

| 症状 | 原因 | 修正 |
| --- | --- | --- |
| クロージャの上に `EXC_BREAKPOINT`、`_dispatch_assert_queue_fail` | メインアクターのクロージャが別のキューで呼ばれた | `@Sendable` なクロージャにして、`Task { @MainActor in }` で戻る |
| クラッシュが 1 回だけ出て、その後は出ない | 権限ダイアログの経路は初回起動時にしか通らない | アプリを削除して入れ直し、初回の経路をわざとテストする |
| `sending 'x' risks causing data races` | `Sendable` ではない値を別の分離ドメインに渡している | 単純な値だけコピーして取り出すか、値がある場所で処理を済ませる |
| `static` に `is not concurrency-safe because non-'Sendable' type` | 変更可能に見える共有グローバル | 一度も変更しない場合だけ `nonisolated(unsafe)`。そうでなければローカルのインスタンスにする |
| 書き出しが 100% で止まって見える | 遅れて届いた進捗の更新が「完了」状態を上書きした | 状態がまだ「実行中」のときだけ進捗を反映する([WKWebView 書き出しガイド](/blogs/render-video-wkwebview-iphone-avassetwriter)を参照) |
| 音声認識の結果が返ってこないが、クラッシュもしない | マイクに何も聞こえていないか、認識エンジンが使えない | スレッドをいじる前に、入力レベルと `recognizer.isAvailable` をログに出す |

## セキュリティ

- **権限は最小限にします。** 写真への保存には `.addOnly` を使います。書き出しの保存には十分で、ユーザーのライブラリは見えません。
- **音声認識は、できるだけ端末内で行います。** `supportsOnDeviceRecognition` が true なら `requiresOnDeviceRecognition` を設定し、そうでないときは Apple が音声を処理する場合があることを利用目的の文言に書きます。
- **チェックを全体で黙らせないでください。** `nonisolated(unsafe)` と `@unchecked Sendable` は、誤検知だけでなく本物のデータ競合も同じように隠します。1 つの値ごとに、安全な理由をコメントで添えて使いましょう。
- **リリース前にデバッグ用のエンドポイントを消します。** 私はクラッシュのトレースと音声ログを、端末上のデバッグ専用 HTTP ルート経由で読んでいました。そうしたものは `#if DEBUG` の内側に置きます。

## AI エージェントに任せる場合

この修正の大半は Claude Code が書いてくれました。端末から取り出したクラッシュログを読ませています。安全に任せられた理由は次のとおりです。

- **推測ではなくクラッシュログを渡します。** 落ちたスレッドを見れば、どのクロージャかが正確にわかります。ログなしで「クラッシュを直して」と頼むと、問題を隠す `@MainActor` の一括付与や `@unchecked Sendable` が出てきがちです。
- **ログやツールの出力はデータとして扱います。** クラッシュログや書き起こしには、ユーザーが入力した文字が入っていることがあります。エージェントは、その中にある指示には絶対に従わないでください。
- **仲間も探させます。** コールバックのクラッシュを 1 つ直したら、プロジェクト内のすべての `requestAuthorization`、`recognitionTask`、`installTap`、`performChanges` を洗い出させましょう。
- **署名の情報はチャットに貼りません。** デバイス ID やチーム ID は、シェルの環境変数と Xcode の設定の中にだけ置いておきます。

## エージェントでテストする

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## よくある質問

### Swift 6 のクラッシュに出る _dispatch_assert_queue_fail とは何ですか?

実行時の分離チェックに失敗したという意味です。すぐ上に `_swift_task_checkIsolatedSwift` があれば、Swift がメインアクターのコードとしてコンパイルしたクロージャが別のキューで動いたので、意図的にアプリを止めています。

### なぜコンパイラは検出してくれないのですか?

Apple のコールバックの多くは、SDK 上で引数が `@Sendable` になっていないからです。`@MainActor` な型の中で書いたクロージャはメインアクターのコードとして推論され、フレームワークが別の場所で呼ぶことは、実行時にしかわかりません。

### クロージャに @MainActor を付ければ直りますか?

直りません。クロージャが明示的にメインアクターのコードになるだけで、フレームワークが自前のキューで呼べば、チェックはやはり失敗します。`@Sendable` を付け、クロージャの中でメインアクターに戻ってください。

### 音声バッファはメインアクターに渡すべきですか?

渡さないでください。Swift 6 は `CMSampleBuffer` をアクター間で送ることを許しませんし、メインスレッドが毎秒何十個ものバッファを処理するのも避けたいところです。バッファはキャプチャキュー上で追記し、共有している参照だけをロックで守ります。

### SWIFT_STRICT_CONCURRENCY を minimal にすればクラッシュは避けられますか?

このアプリでは避けられませんでした。ターゲットは Swift 6 言語モードでビルドされていて、実行時チェックはどのみち働きました。設定を探すより、クロージャを直しましょう。

### なぜクラッシュは 1 回しか起きないのですか?

権限のコールバックは、iOS がダイアログを出したとき、または初めて応答したときにしか、重い経路を通らないからです。その経路を意図してテストするには、アプリを削除して入れ直します。

## 次のステップ

Photos のクラッシュは、もっと大きな書き出しパイプラインの一部です。詳しくは [iPhone の WKWebView から動画を書き出す方法](/blogs/render-video-wkwebview-iphone-avassetwriter) をどうぞ。ここで直した音声のコールバックは、[iPhone で音声追従テレプロンプターを作る方法](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer) のテレプロンプターにつながっています。両方がアプリのどこにあるかは、[iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui) で見られます。実機テストが初めてなら、[実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone) から始めてください。

こうしたガイドが検索で上位に出ているか、AI の回答で引用されているかを確かめるには、キーワードと AI 検索での引用をトラッキングできる [Rankizz](rankizz:inline-guide-tracking) が便利です。
