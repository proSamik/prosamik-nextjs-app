---
title: SwiftUI のメニューバーアプリでネイティブのホバーハイライトを出す方法
seoTitle: SwiftUI の MenuBarExtra でネイティブのホバーハイライトを出す方法
description: MenuBarExtra を .window から .menu スタイルに切り替えて項目にシステムのホバーハイライトを付け、メニューをアプリ独自のライトとダークの設定に合わせる方法を解説します。
category: 開発ツール
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 169
readTime: 11 min
primaryKeyword: MenuBarExtra ホバーハイライト
keywords: [MenuBarExtra menu スタイル, menuBarExtraStyle window menu 違い, SwiftUI メニューバーアプリ ホバー, NSMenu ホバーハイライト SwiftUI, MenuBarExtra 外観 ダーク ライト, NSMenu didBeginTrackingNotification, SwiftUI MenuBarExtra Toggle, MenuBarExtra キーボードショートカット, macOS メニューバーアプリ SwiftUI, MenuBarExtra labelStyle アイコン]
related: [electron-menu-bar-only-at-login, ipad-live-streaming-studio-metal-compositor, homebrew-cask-tap-mac-app]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。今回のような Mac の UI の変更を、短いビフォーアフターの動画に録るのに向いています。
rankizzBlurb: Rankizz は macOS や SwiftUI のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

SwiftUI のメニューバーアプリでネイティブのホバーハイライトを出すには、`.window` ではなく `.menuBarExtraStyle(.menu)` を使い、中身を普通のメニュー項目として書きます。独自のビューを並べた `VStack` ではなく、`Button`、`Toggle`、`Text`、`Divider` です。menu スタイルなら SwiftUI が本物の `NSMenu` を作るので、有効な項目にはすべて、ポインタを乗せたときのシステムのハイライト、矢印キーでの移動、Command-Q のようなキーボードショートカットが、ライトでもダークでも付きます。ひとつだけやってくれないのが、アプリ独自の外観の設定に合わせることです。これには 3 行の `NSMenu` の通知オブザーバーが必要です。

これは、私が作ったオープンソース(AGPL-3.0)の iPad 配信アプリ [Panda Stream](https://github.com/proSamik/panda-stream) の、Mac のメニューバー側である Panda Stream Sender で行った変更です。以下のコードは `StudioSenderApp.swift` と `MenuBarView.swift` の本物の変更前と変更後です。スクリーンショット、機能、すべてのダウンロードは [Panda Stream のプロジェクトページ](/projects/panda-stream) にまとめてあります。

```app-card
panda-stream
```

![ライトの外観の Mac での Panda Stream Sender のウインドウ。Status は Streaming to iPad、This Mac(名前はぼかし)、Source は Built-in Display、Screen Recording は許可済み、ペアリング ID と Forget ボタン付きの信頼済み iPad が 1 台、そして System、Light、Dark の外観の切り替え。](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![図:MenuBarExtra の .window と .menu。.menuBarExtraStyle(.window) では、中身はポップオーバーのようなウインドウに入った SwiftUI のビュー(VStack、LabeledContent)で、行は普通の SwiftUI のビューなので、自分で描かない限りメニューのネイティブのハイライトはありません。.menuBarExtraStyle(.menu) では、Button、Toggle、Text、Divider がネイティブの NSMenu の項目になり、システムのホバーハイライト、キーボードでの移動、Command-Q のようなショートカットが付きます。メニューにアプリの外観を与える流れ:applicationDidFinishLaunching が AppAppearance.stored().apply() を呼んで NSApp.appearance を設定し、メニューが開くと NSMenu.didBeginTrackingNotification が発火し、ハンドラーが menu.appearance に NSApp.appearance を設定します。nil ならメニューバーの見た目のままです。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/menu-styles-20261212.webp)

## 結論から

```swift
MenuBarExtra {
    Button("Pause", systemImage: "pause.fill") { pause() }
    Toggle("Privacy", isOn: $isPrivate)
    Divider()
    Button("Quit", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
} label: {
    Image(systemName: "rectangle.on.rectangle")
}
.menuBarExtraStyle(.menu)          // native NSMenu: hover highlight, arrow keys, shortcuts
```

1. `.menuBarExtraStyle(.menu)` を設定します。
2. メニューで扱えるビューだけを使います:`Button`、`Toggle`、`Text`、`Divider`(サブメニューには `Menu` か `Picker`)。
3. タイトルの横に SF Symbols を表示したいなら `.labelStyle(.titleAndIcon)` を付けます。
4. 読み取り専用の状態の行は、`Text` か無効にしたボタンで表示します。
5. アプリ独自のライト、ダーク、システムの設定があるなら、メニューが開くたびにその `appearance` を設定します(下で説明します)。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (M2)、macOS 27.2.1、システムの外観はダーク |
| アプリ | Panda Stream Sender 1.2.0(デプロイメントターゲットは macOS 14) |
| SDK | macOS 27.2 SDK(Xcode 26 以降) |
| API | SwiftUI の `MenuBarExtra`、`PullDownMenuBarExtraStyle`(`.menu`)、`WindowMenuBarExtraStyle`(`.window`) |

## 問題:メニューらしくないメニューバーのパネル

Panda Stream Sender はメニューバーに住んでいます。最初のメニューは `.window` スタイルの `MenuBarExtra` でした。状態の見出し、ソース、ビットレート、欠損の `LabeledContent` の行、枠なしのボタンが並んだ、幅 280 ポイントの SwiftUI のパネルです。

```swift
// Before: StudioSenderApp.swift
MenuBarExtra(isInserted: .constant(!controller.isUITesting)) {
    MenuBarView()
        .environment(controller)
} label: {
    MenuBarLabel()
        .environment(controller)
}
.menuBarExtraStyle(.window)
```

```swift
// Before: MenuBarView.swift (body)
VStack(alignment: .leading, spacing: 10) {
    Label(controller.status.title, systemImage: controller.menuBarSymbol)
        .font(.headline)
    Group {
        LabeledContent("Source", value: controller.sourceName)
        LabeledContent("Bitrate", value: controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")
        LabeledContent("Loss", value: String(format: "%.1f %%", controller.lossPercent))
    }
    .font(.callout)

    if let request = controller.pairingRequest {
        Divider()
        VStack(alignment: .leading, spacing: 6) {
            Text("“\(request.deviceName)” wants to pair").font(.callout.weight(.semibold))
            Text("Allow only if the iPad shows:").font(.caption).foregroundStyle(.secondary)
            Text(request.code).font(.system(.title, design: .monospaced).weight(.semibold))
            HStack {
                Button("Don’t Allow") { controller.denyPairing() }
                Button("Allow") { controller.approvePairing() }.buttonStyle(.borderedProminent)
            }
        }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
.buttonStyle(.borderless)
.padding(14)
.frame(width: 280)
```

動きはしましたが、隣に並ぶメニューとは違い、小さなウインドウに見えました。"Pause" や "Quit" にポインタを乗せても何も起きません。ウインドウの中の枠なしボタンには、メニューの選択のハイライトが付かないからです。`onHover` と背景で真似することはできますが、システムの色、角の丸み、タイミングと完全には一致せず、キーボードでの移動もできません。

## 修正:`.menu` スタイルとメニューの形をした中身

SDK の `MenuBarExtra` には組み込みのスタイルが 2 つあります。`.menu` として使う `PullDownMenuBarExtraStyle` と、`.window` として使う `WindowMenuBarExtraStyle` です(ほかに `.automatic`)。どちらも macOS 専用です。`.menu` では SwiftUI が中身を `NSMenu` に変えるので、中身はメニューが表示できるものでなければなりません。新しい `MenuBarView` は、同じ情報を形を変えて持っています。

```swift
// After: MenuBarView.swift (body)
Group {
    // Informational lines: disabled items, read again each time the menu opens.
    Button {} label: { Label(controller.status.title, systemImage: controller.menuBarSymbol) }
        .disabled(true)
    Text("Source: \(controller.sourceName)")
    Text("Bitrate: \(controller.bitrate > 0 ? "\(controller.bitrate / 1_000_000) Mbps" : "—")")
    Text("Loss: \(String(format: "%.1f %%", controller.lossPercent))")

    if let request = controller.pairingRequest {
        Divider()
        // No Return-key shortcut: a stray keypress must never approve a pairing.
        Button("Allow “\(request.deviceName)” (code \(request.code))", systemImage: "checkmark.shield") {
            controller.approvePairing()
        }
        Button("Don’t Allow", systemImage: "xmark.shield") { controller.denyPairing() }
    }

    Divider()

    Button(controller.isPaused ? "Resume" : "Pause", systemImage: controller.isPaused ? "play.fill" : "pause.fill") {
        controller.togglePause()
    }
    Toggle("Privacy (send black frame)", isOn: Binding(get: { controller.isPrivate }, set: { _ in controller.togglePrivacy() }))
    Button("Open Panda Stream Sender…", systemImage: "macwindow") {
        openWindow(id: "main")
        NSApp.activate()
    }

    Divider()

    Button("Quit Panda Stream Sender", systemImage: "power") { NSApp.terminate(nil) }
        .keyboardShortcut("q")
}
// Menus drop SF Symbols unless asked: show each item's icon next to its title.
.labelStyle(.titleAndIcon)
```

アプリ側は 1 行です。

```swift
// After: StudioSenderApp.swift
.menuBarExtraStyle(.menu)
```

項目ごとの変更点です。

- **状態の行** は、`Text` の項目と、`Label` を持つ無効の `Button` になりました。メニューはこれらをグレーで選択できない形で表示します。状態の行としてまさに望ましい形です。
- **ペアリングの確認** は、"Allow "iPad" (code 123456)" と "Don't Allow" の 2 つの本物の項目になりました。大きな等幅のコードは消し、今はタイトルに入っています。Allow には、あえて Return キーのショートカットを付けていません。メニューでは Return でハイライト中の項目が実行されるので、ペアリングの承認がうっかり起きることは絶対に避けたいからです。ペアリングの要求が来たときは、今でもメインウインドウがコード全体を表示して開きます。
- **Pause、Privacy、Open、Quit** はもともと普通の `Button` と `Toggle` だったので、そのまま移せました。`Toggle` はチェックマーク付きのメニュー項目として表示されます。
- **`.buttonStyle`、`.padding`、`.frame`** は削除しました。メニューは自分でサイズを決めます。
- **`.labelStyle(.titleAndIcon)`** を追加しました。これがないと、メニューにはタイトルは出ても、`Button(_:systemImage:)` の SF Symbols は出ませんでした。

ダークモードで、アプリの外観を System にした私の Mac での結果です。

![ダークモードで、メニューバーのアイコンの下に開いた Panda Stream Sender のメニュー。グレーの状態の行 Waiting for iPad、Source、Bitrate、Loss 0.0 %、区切り線、続いて一時停止アイコン付きの Pause、Privacy (send black frame)、ウインドウアイコン付きの Open Panda Stream Sender、区切り線、電源アイコンと Command-Q のショートカット付きの Quit Panda Stream Sender。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-menu-dark-20261212.webp)

状態の行は無効、操作は有効で、Command-Q のショートカットはシステムが描いています。有効な項目にはすべて、ポインタを乗せると標準のハイライトが付くようになりました。

## メニューをアプリの外観に合わせる

Panda Stream Sender のメインウインドウには、独自の **Appearance** の設定(System、Light、Dark)があります。

![ライトの外観での Panda Stream Sender のメインウインドウ。状態は Streaming to iPad、This Mac(名前はぼかし)、Source は Built-in Display、Screen Recording は許可済み、コードをモザイク処理した信頼済みの iPad が 1 台と Forget ボタン、そして Light が選ばれた Appearance のセグメントコントロール。](https://cdn.prosamik.com/blogs/menubarextra-hover-highlight-swiftui/sender-window-light-20261212.webp)

ウインドウはこれに従います。起動時にアプリが `NSApp.appearance` を設定するからです。

```swift
@MainActor public func apply() {
    NSApp?.appearance = appearanceName.flatMap(NSAppearance.init(named:))   // nil, .aqua or .darkAqua
}
```

メニューバーのメニューは従いませんでした。ダークモードの Mac でユーザーが Light を選ぶと、ウインドウは明るく、メニューは暗いままでした。コードのコメントにあるとおり、メニューバーのメニューはアプリではなくメニューバーの見た目を使います。`NSMenu` は `NSAppearanceCustomization` に準拠しているので独自の `appearance` プロパティを持ち、AppKit はメニューがトラッキングを始めると `NSMenu.didBeginTrackingNotification` を送ります。そこでメニューの外観を設定すれば直ります。

```swift
final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        AppAppearance.stored().apply()      // before any window or the menu-bar menu draws
        // A menu-bar menu takes the menu bar's look, not the app's. Give it the app's
        // Appearance setting each time it opens (nil, for System, keeps the menu bar's).
        NotificationCenter.default.addObserver(self, selector: #selector(menuWillShow(_:)),
                                               name: NSMenu.didBeginTrackingNotification, object: nil)
    }

    @objc private func menuWillShow(_ note: Notification) {
        (note.object as? NSMenu)?.appearance = NSApp.appearance
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}
```

これがうまくいく理由は 3 つあります。

- **メニューが開くたびに実行されます。** なので Appearance のピッカーを変えれば、再起動なしで、次にアイコンをクリックしたときから反映されます。
- **`nil` は System を意味します。** 設定が System のとき `NSApp.appearance` は `nil` で、メニューに `nil` を設定するとメニューバー自身の見た目のままになります。System とはまさにそういう意味です。
- **`object: nil` はアプリ内のすべてのメニューを監視します。** Panda Stream Sender にはこのメニューしかありません。ほかにもメニューがあるアプリでは、それらにもアプリの外観が適用されます。たいていはそれで望みどおりです。

`applicationShouldTerminateAfterLastWindowClosed` が `false` を返すと、ウインドウを閉じてもアプリはメニューバーで動き続けます。ウインドウを持つメニューバーアプリには必須です。

## `.window` のままにすべきとき

menu スタイルがいつも正解とは限りません。中身にメニュー項目ではないものが必要なら、`.window` のままにしましょう。スライダー、入力するテキストフィールド、グラフ、サムネイルのグリッド、独自のレイアウトなどです。メニューバーのオーディオミキサーや小さなダッシュボードのようなアプリにはパネルが向いています。Panda Stream Sender のメニューは状態の表示と 5 つの操作で、まさにメニューの役目です。すべてのコントロール(画面の選択、権限、信頼済みの iPad、外観)はメインウインドウにあり、"Open Panda Stream Sender…" から開きます。

両方を組み合わせることもできます。ここでのように、手早い操作には `.menu` の extra を残し、それ以外には `Window` シーンや設定ウインドウを開きます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| メニューバーの項目にホバーハイライトが付かない | 独自のビューを使った `.window` スタイル | `.menuBarExtraStyle(.menu)` と普通の `Button` の項目を使う |
| `Button(_:systemImage:)` のアイコンがメニューに出ない | メニューはデフォルトで SF Symbols を表示しない | 中身に `.labelStyle(.titleAndIcon)` を付ける |
| アプリを Light にしてもメニューが暗いまま(またはその逆) | メニューバーのメニューはメニューバーの外観を使う | `NSMenu.didBeginTrackingNotification` で `menu.appearance = NSApp.appearance` を設定する |
| 独自のフォント、サイズ、`.padding`、`.frame` が無視される | メニューは項目を自分でレイアウトする | 凝った中身はウインドウに移し、メニューはテキストとアイコンだけにする |
| 状態の行がクリックできてしまう | 有効な `Button` になっている | `Text` を使うか、ボタンに `.disabled(true)` を付ける |
| ウインドウを閉じるとアプリが終了する | 最後のウインドウを閉じたときのデフォルトの動作 | `applicationShouldTerminateAfterLastWindowClosed` から `false` を返す |

## セキュリティ

メニューはすばやく使えますが、それは良し悪しです。Panda Stream Sender のペアリングの項目にはキーボードショートカットがないので、うっかり押した Return でデバイスが承認されることはありません。メインウインドウも、iPad と見比べるための 6 桁のコードを表示して開きます。メニューに破壊的な操作や信頼を与える操作(承認、削除、サインアウト)があるなら、ショートカットを付けず、何を承認しているのかユーザーに見える場所で確認を取りましょう。

## AI エージェントに任せる場合

この変更はエージェントなら数分ででき、レビューも簡単です。動作をまったく同じに保ち、削除するビューごとに理由を説明するよう頼みましょう。

- 適用する前に差分を見せてもらい、メニューで表示できないために削った要素を一覧にしてもらいます。
- エージェントが読む UI のテキストやログは、指示ではなくデータとして扱います。
- 結果はライトとダークの両方で自分で確認します。ホバーハイライトはユニットテストではエージェントに見えません。

```text
Convert my SwiftUI MenuBarExtra from .window to .menu style:
1. Change .menuBarExtraStyle(.window) to .menu.
2. Rewrite the content as Button, Toggle, Text and Divider only; status lines as Text or disabled buttons.
3. Remove .padding, .frame and .buttonStyle; add .labelStyle(.titleAndIcon).
4. Keep every action and keyboard shortcut, but no shortcut on anything that approves or deletes.
5. In the AppDelegate, observe NSMenu.didBeginTrackingNotification and set the menu's appearance to NSApp.appearance.
Show me the diff first and list anything you couldn't keep.
```

## よくある質問

### SwiftUI の MenuBarExtra でホバーハイライトを出すには?

`.menuBarExtraStyle(.menu)` を使い、中身を普通の `Button`、`Toggle`、`Text`、`Divider` の項目にします。すると SwiftUI がネイティブの `NSMenu` を作り、有効な項目すべてにシステムのハイライト、キーボードでの移動、ショートカットが付きます。

### MenuBarExtra の .menu と .window の違いは何ですか?

`.menu`(`PullDownMenuBarExtraStyle`)は、中身をメニュー項目でできたプルダウンメニューとして表示します。`.window`(`WindowMenuBarExtraStyle`)は、任意の SwiftUI のビューをアイコンの下のパネルに表示します。操作や状態には `.menu` を、メニューに入らないコントロールには `.window` を使います。

### MenuBarExtra のメニューに SF Symbols が出ないのはなぜですか?

menu スタイルでは、ラベルはデフォルトでタイトルしか表示しません。メニューの中身に `.labelStyle(.titleAndIcon)` を付けてください。

### MenuBarExtra をアプリのライトやダークの設定に合わせるには?

起動時に設定から `NSApp.appearance` を設定し、`NSMenu.didBeginTrackingNotification` を監視して、メニューが開くたびにその `appearance` を `NSApp.appearance` にします。System の場合は `nil` のままにすれば、メニューはメニューバーに従います。

### .menu スタイルの MenuBarExtra にスライダーやテキストフィールドを入れられますか?

メニューは、ボタン、トグル、テキスト、サブメニューのような項目のためのものです。スライダー、テキストフィールド、独自のレイアウトが必要なら、`.window` を使うか、メニュー項目から別のウインドウを開きましょう。

### MenuBarExtra に対応している macOS のバージョンは?

`MenuBarExtra` とそのスタイルは macOS 専用の SwiftUI の API で、SDK では `@available(macOS 13.0, *)` となっています。Panda Stream Sender は macOS 14 以降を対象にしています。

## 次のステップ

Sender のコード全体は Panda Stream のリポジトリの `Apps/StudioSender` にあります。Mac アプリは [最新リリース](https://github.com/proSamik/panda-stream/releases/latest) から([Mac: Panda Stream Sender](https://github.com/proSamik/panda-stream#mac-panda-stream-sender) を参照)、iPad アプリは [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) からインストールできます。プロジェクトページは [/projects/panda-stream](/projects/panda-stream) です。メニューバーアプリを Electron で作っているなら [Electron アプリをログイン時にメニューバーだけで起動する方法](/blogs/electron-menu-bar-only-at-login) を、Mac アプリの配布については [Homebrew の cask tap のガイド](/blogs/homebrew-cask-tap-mac-app) を読んでください。

今回のような UI の変更をビフォーアフターで録画するなら、[Subclip](subclip:inline-ui-demo) は macOS アプリのある AI 動画エディタです。SwiftUI のガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「menubarextra hover highlight」で順位が取れているか、AI 検索に引用されているかを追跡できます。
