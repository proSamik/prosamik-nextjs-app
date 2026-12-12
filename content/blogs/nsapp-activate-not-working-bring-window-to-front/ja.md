---
title: NSApp.activate が無視されるときに macOS のウインドウを最前面に出す方法
seoTitle: NSApp.activate が効かないときにウインドウを最前面に出す方法
description: macOS 14 以降、NSApp.activate() はただのリクエストです。急ぎのウインドウを floating レベルでほかのアプリより前に出す方法を、macOS 27 で試した結果つきで紹介します。
category: 開発ツール
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 172
readTime: 12 min
primaryKeyword: NSApp.activate 効かない
keywords: [NSApp.activate 効かない, nsapp activate not working, NSApplication activate 無視される, macOS 14 協調的アクティベーション, activate ignoringOtherApps 非推奨, yieldActivation, SwiftUI macOS ウインドウ 最前面, orderFrontRegardless, NSWindow level floating, requestUserAttention, SwiftUI openWindow 後ろに開く]
related: [macos-mcp-server-computer-use, swift-6-concurrency-crash-dispatch-assert-queue-fail, macos-terminal-commands-for-developers, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip は macOS アプリを持つ AI 動画エディタで、今回のようなウインドウ順序のバグの修正前と修正後を録画するのに便利です。
rankizzBlurb: Rankizz は Swift や macOS の開発者向けガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

`NSApp.activate()` を呼んでもアプリが前面に来ないことがあります。macOS 14 からアクティベーションが協調的になり、呼び出しはただのリクエストになったからです。macOS がそれを許すのは、アクティブなアプリが譲ったときか、ユーザーが明らかにこちらへ切り替えているときだけです。Apple のドキュメントもはっきり「calling this method doesn't guarantee app activation」(このメソッドを呼んでもアクティベーションは保証されない)と書いています。タイムアウトするペアリング要求のように、今すぐ答えが必要なときは、ウインドウ自体を上げます。`window.level = .floating` を設定し、`orderFrontRegardless()` を呼び、ユーザーが答えたらレベルを `.normal` に戻します。

これに当たったのは [Mirror Howl](https://github.com/proSamik/mirror-howl) です。iPhone、iPad、Android 端末をミラーリングして操作する、私が作っているオープンソースの Mac アプリです。デバイスがペアリングを求めると、Mac に Allow のウインドウが出ます。ほかのアプリで作業していると、そのウインドウが後ろに開いてしまい、デバイスの要求が誰にも見られないままタイムアウトすることがありました。この記事では、リクエストが無視されていることを示す計測、コミット `d5a4bc9` の修正、新しいプロジェクトにそのまま貼れる SwiftUI のサンプル、そして floating ウインドウを使ってよい場面とよくない場面を紹介します。[Mirror Howl のプロジェクトページ](/projects/mirror-howl) には、スクリーンショット、機能、すべてのダウンロードがまとまっています。

```app-card
mirror-howl
```

![Mac 上の Mirror Howl のデバイス一覧:画面を共有中のペアリング済み iPhone、接続済みの iPad、realme narzo N53 の Android スマホ 2 台(1 台は未接続、もう 1 台は画面を共有して表示中)。それぞれに Webcam スイッチ、Start または Stop Sharing、Open があり、上部に Pair New Device と設定の歯車があります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![図:NSApp.activate() が無視される理由と、その代わりの方法。バックグラウンドのイベント(デバイスのペアリング要求)から NSApp.activate() を呼びますが、macOS 14 以降ではこれはリクエストです。前面のアプリが譲れば、アプリはアクティブになります。ユーザーが作業中で譲られなければ、リクエストは無視され、ウインドウは後ろのままです。待っている間の代わりの方法は window.level = .floating、orderFrontRegardless()、makeKey() で、Allow か Don't Allow で答えが出たらレベルを .normal に戻します。もっと控えめな方法は requestUserAttention で、Dock のアイコンを跳ねさせます。](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/cooperative-activation-20261212.webp)

## 結論から

```swift
NSApp.activate()                      // ask; macOS may say no
openWindow(id: "pairing")             // SwiftUI creates the window asynchronously
// once the window exists:
window.level = .floating              // above normal windows of every app
window.orderFrontRegardless()         // order it front even though we're not active
// when the user has answered:
window.level = .normal
```

これを使うのは、時間に制約のある何かがユーザーを待っている間だけにして、レベルは必ず戻してください。待てるものには、代わりに `NSApp.requestUserAttention(.informationalRequest)` か通知を使います。

## 試した環境

| 項目 | 内容 |
|---|---|
| Mac | MacBook Air(M2、24 GB)、macOS 27.2.1 |
| ツールチェーン | Xcode 27.2、Apple Swift 6.4.2 |
| アプリ | Mirror Howl for Mac 0.4.0(Dock アイコンとメニューバーエクストラを持つ SwiftUI アプリ) |
| テスト用ハーネス | 下のサンプルを `swiftc` でビルドし、iTerm2 が前面にある状態で iTerm2 から実行 |
| 計測した値 | `NSApp.isActive`、最前面のアプリ、ウインドウのレベルとキー状態、`CGWindowListCopyWindowInfo` によるウインドウの重なり順 |

## macOS 14 で変わったこと:協調的アクティベーション

macOS 14 より前は、フォーカスを奪うのに `NSApp.activate(ignoringOtherApps: true)` を呼んでいました。今の Apple は `NSApp.activate()` を勧めていて、`activate(ignoringOtherApps:)` のドキュメントには「This method will be deprecated in a future release. Use NSApp.activate instead.」(このメソッドは将来のリリースで非推奨になります。代わりに NSApp.activate を使ってください)とあります。

新しいメソッドのドキュメントは短いので、全文読む価値があります。

> Use this method to request app activation; calling this method doesn't guarantee app activation. For cooperative activation, the other app should call `yieldActivation(to:)` or equivalent before the target app invokes `activate()`.

(このメソッドはアプリのアクティベーションを要求するために使います。呼んでもアクティベーションは保証されません。協調的アクティベーションでは、対象のアプリが `activate()` を呼ぶ前に、もう一方のアプリが `yieldActivation(to:)` などを呼ぶ必要があります。)

対応する API は、どれも macOS 14 以降です。

- **`NSApplication.yieldActivation(to:)`**:アクティブなアプリが、実行中の別のアプリのアクティベーションを明示的に許可します。「doesn't deactivate the yielding app, nor does it activate the app you yield to」(譲った側のアプリを非アクティブにはせず、譲った先のアプリをアクティブにもしない)とあります。
- **`yieldActivation(toApplicationWithBundleIdentifier:)`**:まだ起動していないアプリ向けの同じものです。
- **`NSRunningApplication.activate(from:options:)`**:今のアプリが持っている譲渡を使って、別のアプリをアクティブにします。「returns true if the request is allowed by the system」(システムが要求を許可すれば true を返す)とあります。

これは協力し合うアプリのための仕組みです。ランチャーが開いたアプリに譲る、メニューバーのヘルパーがメインアプリに譲る、といった使い方です。ネットワークのイベントのように Mac の外の何かでアプリが起きて、前面にあるのは誰かほかのエディタ、という場合には役に立ちません。誰も譲ってくれないので、リクエストは捨てられます。それが設計です。ほかのアプリで入力しているユーザーは、フォーカスを奪われません。

## 確かめる:リクエストは本当に無視されている

フォーカスのバグを推測で追うのは時間の無駄なので、計測しました。テスト用アプリ(下のサンプルに小さなハーネスを足したもの)は、起動して 3 秒待ってからペアリング要求をシミュレートし、1 秒待って状態をログに出して終了します。iTerm2 から実行したので、前面のアプリは iTerm2 でした。

修正ありでは、3 回続けて同じ結果でした。

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 0 front app's top window: 1
window level: 3 visible: true key: false
after answer level: 0
```

修正なし(`NSApp.activate()` と `openWindow` だけ)では、2 回続けてこうなりました。

```text
front app before: iTerm2
NSApp.isActive after activate(): false
front app after: iTerm2
stacking index (0 = frontmost) ours: 1 front app's top window: 0
window level: 0 visible: true key: false
after answer level: 0
```

ここから分かること:

1. **`NSApp.activate()` は毎回無視されました。** `isActive` は `false` のままで、iTerm2 が最前面のままでした。
2. **修正なしでは、ウインドウは前面アプリのウインドウの後ろに開きました**(インデックス 0 の後ろのインデックス 1)。表示はされているので、大きな画面なら気づくかもしれませんが、エディタを全画面にしたノートパソコンでは隠れてしまいます。
3. **修正ありでは、ウインドウはいちばん上**(インデックス 0)で、レベルは 3、つまり `NSWindow.Level.floating` でした。
4. **アプリが非アクティブの間、`makeKey()` ではキーウインドウになりませんでした。** ウインドウは前面にありますが、ユーザーがクリックするまでキーボードのフォーカスはほかのアプリに残ります。これを前提に設計してください。Return キーで答えられることに頼らないことです。
5. **答えたあと、レベルは 0**(`.normal`)に戻りました。

計測方法について補足です。修正なしの 4 回目は、別のアプリが前面にある状態で始まり、その後 iTerm2 が前面になったので、上のきれいな実行だけを数えています。ハーネスは `CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID)` で重なり順を読みます。これは画面上のウインドウを前から後ろの順に並べます。

## Mirror Howl での実際の修正

Mirror Howl のペアリングウインドウは、id が `pairing` の SwiftUI の `Window` シーンです。デバイスがペアリングを求めると、モデルが `incomingApproval` を設定し、メニューバーのラベルが反応します。メニューバーのラベルを使うのは、それが常に画面にあるからです。ペアリングウインドウは開いていないかもしれません。これが `Apps/MirrorHowlMac/DeviceListView.swift` のコミット `d5a4bc9`(「Mac: keep the pairing window above other apps while a device waits for Allow」)の変更です。

```swift
.onChange(of: model.incomingApproval?.id) { _, id in
    guard id != nil else { Self.keepPairingWindowOnTop(false); return }
    NSApp.activate()
    openWindow(id: PairingView.windowID)
    Self.keepPairingWindowOnTop(true)
}
```

```swift
/// While a device waits for Allow, the pairing window floats above other apps' windows: macOS may ignore
/// `NSApp.activate()` when another app is in front, which would leave the request hidden behind it. Back to a
/// normal window once it is answered. The window is created asynchronously, so look for it a few times.
@MainActor static func keepPairingWindowOnTop(_ onTop: Bool, attempt: Int = 0) {
    let window = NSApp.windows.first { $0.identifier?.rawValue.hasPrefix(PairingView.windowID) == true }
    guard let window else {
        if onTop, attempt < 10 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { keepPairingWindowOnTop(true, attempt: attempt + 1) }
        }
        return
    }
    window.level = onTop ? .floating : .normal
    guard onTop else { return }
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.orderFrontRegardless()
    window.makeKey()
}
```

うまく動くポイントは 4 つです。

- **SwiftUI のウインドウを identifier で探す。** SwiftUI はシーンの id から `NSWindow` の `identifier` を設定します(シーンの種類によっては接尾辞が付きます)。なので `hasPrefix` で一致させます。
- **`openWindow` は非同期なのでリトライする。** `openWindow(id:)` の直後は、まだウインドウがないことがよくあります。コードは 50 ms ごとに最大 10 回(0.5 秒)試し、それも上げるときだけです。
- **`makeKeyAndOrderFront` ではなく `orderFrontRegardless()`。** Apple のドキュメントでは「moves the window to the front of its level, even if its application isn't active, without changing either the key window or the main window」(アプリがアクティブでなくても、キーウインドウやメインウインドウを変えずに、ウインドウをそのレベルの最前面に移す)とあります。通常の並べ替えでは、ほかのアプリのキーウインドウより上には移せません。
- **答えが出たら `.normal` に戻す。** Allow でも Don't Allow でも `incomingApproval` がクリアされ、`guard id != nil` の分岐が走ります。`.floating` のまま残ったウインドウは、ずっとすべてのアプリを覆ってしまいます。

この変更のあと、私の Mac で実際のペアリング要求を出すと、そのとき前面にあった Finder の上にウインドウが出ました。ペアリング自体については README の [Pair](https://github.com/proSamik/mirror-howl#4-pair) に説明があります。

![Mac 上の Mirror Howl の Pair New Device ウインドウ:Pair Your iPhone or iPad、3 つの手順(Mirror Howl アプリかカメラアプリで QR コードを読み取る、アプリで Mac をタップする、両方に同じ番号が出ていることを確かめて許可する)、QR コード、Copy と New Code ボタンつきのコード 246 813、Available セクション、Done ボタン。README のデモ用データです。](https://cdn.prosamik.com/blogs/nsapp-activate-not-working-bring-window-to-front/mirror-howl-pair-window-20261212.webp)

## 単体で動く SwiftUI のサンプル

同じパターンを、新しい macOS の SwiftUI プロジェクトにそのまま貼れる完全なアプリにしたものです(生成された App ファイルと置き換えます)。メニューバーの項目をクリックすると 5 秒後にリクエストをシミュレートするので、その間にほかのアプリへ切り替えられます。macOS 27.2.1 上の Swift 6.4.2 で型チェックとビルドをし、上のハーネスの実行にもこのコードを使いました。

```swift
import SwiftUI
import AppKit
import Observation

@Observable @MainActor final class Requests {
    var waiting = false
}

@main
struct FrontWindowDemoApp: App {
    @State private var requests = Requests()

    var body: some Scene {
        Window("Request", id: RequestView.windowID) {
            RequestView().environment(requests)
        }
        MenuBarExtra {
            Button("Simulate a request in 5 seconds") {
                DispatchQueue.main.asyncAfter(deadline: .now() + 5) { requests.waiting = true }
            }
        } label: {
            // The menu bar label is always alive, so it can react even when no window is open.
            MenuBarLabel().environment(requests)
        }
    }
}

struct MenuBarLabel: View {
    @Environment(Requests.self) private var requests
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(systemName: "bell")
            .onChange(of: requests.waiting) { _, waiting in
                guard waiting else { WindowFront.keepOnTop(false, id: RequestView.windowID); return }
                NSApp.activate()                     // only a request on macOS 14 and later
                openWindow(id: RequestView.windowID)
                WindowFront.keepOnTop(true, id: RequestView.windowID)
            }
    }
}

struct RequestView: View {
    static let windowID = "request"
    @Environment(Requests.self) private var requests

    var body: some View {
        VStack(spacing: 12) {
            Text(requests.waiting ? "A device wants to pair" : "Nothing waiting")
            HStack {
                Button("Don't Allow") { requests.waiting = false }
                Button("Allow") { requests.waiting = false }
            }
            .disabled(!requests.waiting)
        }
        .padding(40)
    }
}

enum WindowFront {
    /// Floats the window while it needs an answer, then puts it back to normal.
    /// SwiftUI creates the window asynchronously, so look for it a few times.
    @MainActor static func keepOnTop(_ onTop: Bool, id: String, attempt: Int = 0) {
        guard let window = NSApp.windows.first(where: { $0.identifier?.rawValue.hasPrefix(id) == true }) else {
            if onTop, attempt < 10 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                    keepOnTop(true, id: id, attempt: attempt + 1)
                }
            }
            return
        }
        window.level = onTop ? .floating : .normal
        guard onTop else { return }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.orderFrontRegardless()
        window.makeKey()
        NSApp.requestUserAttention(.informationalRequest)  // no effect if the app did become active
    }
}
```

Xcode の UI を使わずにビルドするなら、`FrontWindowDemo.swift` として保存して次を実行します。

```bash
xcrun swiftc -parse-as-library FrontWindowDemo.swift -o FrontWindowDemo && ./FrontWindowDemo
```

メニューバーのベルをクリックして **Simulate a request in 5 seconds** を選び、ほかのアプリに切り替えます。Request ウインドウがその上に出てきます。

## もっと控えめな方法:requestUserAttention

期限切れになるものがないなら、人の作業の上にウインドウを浮かべないでください。代わりに Dock のアイコンを跳ねさせます。

```swift
let request = NSApp.requestUserAttention(.informationalRequest)
// later, if it no longer matters:
NSApp.cancelUserAttentionRequest(request)
```

Apple のドキュメントより:

- **`.informationalRequest`**:「The dock icon will bounce for one second. The request, though, remains active until either the app becomes active or the request is canceled.」(Dock のアイコンが 1 秒間跳ねます。ただしリクエストは、アプリがアクティブになるかキャンセルされるまで有効なままです。)
- **`.criticalRequest`**:「The dock icon will bounce until either the app becomes active or the request is canceled.」(アプリがアクティブになるかリクエストがキャンセルされるまで、Dock のアイコンが跳ね続けます。)
- 「Sending `requestUserAttention(_:)` to an app that is already active has no effect.」(すでにアクティブなアプリに `requestUserAttention(_:)` を送っても効果はありません。)

これには Dock アイコンが必要です。メニューバーだけのアプリ(`LSUIElement`)にはないので、そこではユーザー通知を使います。

## floating ウインドウを使ってよい場面

| 状況 | floating ウインドウ? | よりよい方法 |
|---|---|---|
| デバイスや人が待っていて、要求がタイムアウトする(ペアリング、着信) | はい、答えが出るまで | |
| ユーザーが少し前に始めた権限やセキュリティの確認 | はい、答えが出るまで | |
| ダウンロードや書き出しが終わった | いいえ | 通知か `requestUserAttention(.informationalRequest)` |
| バックグラウンドのタスクでエラーが出た | いいえ | 通知を出し、ユーザーがアプリを開いたら詳細を見せる |
| ユーザーが自分で開いたパレットやインスペクタ | はい、それが `.floating` の用途です(「useful for floating palettes」) | |
| 宣伝、ヒント、「このアプリを評価」 | 絶対にだめ | |

守っておきたいルール:

- **レベルは必ず戻す。** 上げたときと同じ状態にリセットを結びつけて、どの終わり方(回答、タイムアウト、キャンセル、デバイスがいなくなる)でも `.normal` に戻るようにします。
- **もっと高いレベルは使わない。** `.modalPanel`、`.statusBar`、`.screenSaver` はシステム的な UI のためのもので、ほかのアプリとぶつかります。
- **セキュリティの確認にデフォルトボタンで答えさせない。** ウインドウはキーではないので Return キーはほかのアプリに行きます。でも自分のアプリがアクティブなら、デフォルト動作の Allow ボタンがうっかりの Return で押されてしまいます。Mirror Howl の姉妹アプリ [Panda Stream](https://github.com/proSamik/panda-stream)([プロジェクトページ](/projects/panda-stream))は、その理由でペアリング確認の Allow から Return のショートカットを外しました。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `NSApp.activate()` のあとも `NSApp.isActive` が `false` | 協調的アクティベーション:どのアプリも譲っていない | 想定どおりです。ウインドウを上げる(`.floating` と `orderFrontRegardless()`)か、注意を求める |
| ウインドウが前面アプリの後ろに開く | 非アクティブなアプリの新しいウインドウは、アクティブなアプリのキーウインドウの下に並ぶ | 上と同じ |
| `openWindow` の直後に `NSApp.windows` にウインドウがない | SwiftUI が非同期で作る | メインキューで何回かリトライする(50 ms 間隔でうまくいきました) |
| ウインドウは前面にあるが、入力がほかのアプリに行く | 自分のアプリが非アクティブの間、`makeKey()` はほかのアプリからキーボードフォーカスを奪わない(テストでは `key: false`) | まずクリックされる前提にし、そのウインドウでキーボードショートカットに頼らない |
| 要求のあとも、ウインドウがすべての上に残る | レベルを戻していない | 要求が終わるすべての経路で `.normal` に戻す |
| ウインドウを閉じていると `onChange` が発火しない | オブザーバーが、ウインドウが開いている間だけ存在するビューにある | `MenuBarExtra` のラベルやアプリ全体のオブジェクトなど、常に生きているものから監視する |

## セキュリティ

ほかのアプリより上に出られるウインドウは、悪用すればソーシャルエンジニアリングの道具になります。用途は狭く保ちましょう。

- floating にするのは、ユーザーが確かめられる要求だけにして、何を承認するのかを見せます(Mirror Howl はデバイス名と、両方の画面で一致する 6 桁の番号を表示します)。
- Don't Allow を Allow と同じくらい押しやすくし、Escape は Don't Allow の意味にします。
- 承認をログに残して、何がいつ許可されたかをユーザーが見られるようにします。

## AI エージェントを使う場合

エージェントはこの種の修正を書くのは得意ですが、うまく動いていないことに気づくのは苦手です。フォーカスのバグはコード上では問題なく見えるからです。証拠を求めましょう。

- 上のような小さなハーネスをエージェントに作らせ、`NSApp.isActive`、ウインドウのレベル、重なり順を出力させます。
- ほかのアプリを前面にした状態で、複数回実行します。
- ログやツールの出力はデータとして扱い、ウインドウのレベルやセキュリティ確認のデフォルトボタンに触れる変更はレビューします。

```text
In this SwiftUI macOS app, the window with id "<window-id>" must appear above other apps when <event> happens,
even though NSApp.activate() may be ignored on macOS 14+. Implement it with window.level = .floating and
orderFrontRegardless(), reset to .normal on every path that ends the request, and retry finding the window
because openWindow is asynchronous. Then build a test that triggers <event> while another app is frontmost and
prints NSApp.isActive, the window level, isKeyWindow and the window's index in CGWindowListCopyWindowInfo.
Run it three times and show me the output.
```

## よくある質問

### なぜ NSApp.activate() でアプリが前面に来ないのですか?

macOS 14 から、アクティベーションは協調的になりました。NSApp.activate() はリクエストで、Apple のドキュメントもアクティベーションは保証されないと書いています。アクティブなアプリが先に譲る必要があるので、バックグラウンドのイベントに反応したアプリはたいてい非アクティブのままです。

### activate(ignoringOtherApps:) は非推奨ですか?

Apple のドキュメントには、このメソッドは将来のリリースで非推奨になるので NSApp.activate を使うように、とあります。macOS 27.2.1 での私のテストでは、ほかのアプリが前面にある間、新しい NSApp.activate() は無視されました。

### アプリをアクティブにせずにウインドウを前面に出すにはどうすればいいですか?

ウインドウに対して orderFrontRegardless() を呼びます。アプリがアクティブでなくても、ウインドウをそのレベルの最前面に移します。ほかのアプリの通常のウインドウより上に出すには、先にレベルを .floating にします。

### アプリが非アクティブでも makeKey() は効きますか?

ほかのアプリからキーボードフォーカスを奪うことはできません。私のテストではウインドウは前面に表示されていましたが、isKeyWindow は false でした。なので、ユーザーは入力する前にクリックする必要があります。

### yieldActivation は何のためのものですか?

アクティブなアプリが、次に別のアプリがアクティブになることを明示的に許可するためのものです。たとえばランチャーが、開いたアプリにフォーカスを渡すときに使います。受け取る側のアプリは、それでも自分で activate() を呼ぶ必要があります。

### SwiftUI の Window シーンの裏にある NSWindow はどう見つけるのですか?

NSApp.windows の中から、identifier がシーンの id で始まるウインドウを探します。openWindow は非同期でウインドウを作るので、まだなければ少しの間リトライします。

### floating ウインドウはよくないやり方ですか?

通常のコンテンツならよくありません。デバイスのペアリングのように、ユーザーが答える必要がある短く時間制約のある要求なら、要求が終わったらすぐにレベルを戻す前提で妥当です。

## 次のステップ

この修正を含む Mirror Howl の Mac アプリ全体は [github.com/proSamik/mirror-howl](https://github.com/proSamik/mirror-howl) にあります([How it works](https://github.com/proSamik/mirror-howl#how-it-works) と [プロジェクトページ](/projects/mirror-howl) も参照してください)。エージェントから Mac アプリを操作するなら、[macOS の MCP サーバーのガイド](/blogs/macos-mcp-server-computer-use) がウインドウとフォーカスを外側から扱っています。メインスレッドのもう 1 つの落とし穴として、[この Swift 6 の並行処理のクラッシュ](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) も知っておく価値があります。

フォーカスのバグの修正前と修正後を録画するなら、[Subclip](subclip:inline-bug-recording) は macOS アプリを持つ AI 動画エディタです。そして [Rankizz](rankizz:inline-guide-tracking) は、こうしたガイドが「nsapp activate not working」で順位を取れているか、AI 検索に引用されているかを追跡できます。
