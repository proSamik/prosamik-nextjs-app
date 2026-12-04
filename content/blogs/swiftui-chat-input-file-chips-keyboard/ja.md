---
title: SwiftUIでAIチャット入力欄を作る方法:Returnで改行、ファイルはチップで埋め込み、キーボードに隠れない
seoTitle: SwiftUIでAIチャット入力欄を作る方法
description: Returnで改行でき、ファイルをチップとして文中に置け、4行まで伸びてからスクロールし、キーボードにも隠れない。SwiftUIのAIプロンプト入力欄の作り方です。
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui チャット入力欄
keywords: [swiftui textfield 改行, swiftui チャット入力 キーボード, uitextview uiviewrepresentable swiftui, nstextattachment チップ, swiftui テキストフィールド 高さ 自動, ios 26 キーボード 完了ボタン, swiftui キーボード 回避, ai プロンプト入力欄 swiftui, テキストビュー 添付ファイル ios]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip は、このプロンプト入力欄の裏側にある AI 動画編集アプリです。iPhone でチップとして添付したクリップは、デスクトップのチャットと同じ名前で AI に伝わります。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

iPhone の AI チャット入力欄は、ただのテキストフィールドでは足りません。Return で改行できて、添付ファイルは文の途中にチップとして置かれ、入力に合わせて高さが伸びたあとはスクロールし、キーボードに隠れてはいけません。SwiftUI の `TextField` だけだと、そのうちの一部しか実現できません。この記事では代わりに `UITextView` をラップし、入力欄をキーボードのすぐ上に保つレイアウトの変更まで、AI Video Editor iOS アプリで実際に作った内容を紹介します。

対象は、エディタ、チャットアプリ、エージェント画面など、AI 機能にプロンプト欄を付けたい SwiftUI 開発者です。コードは一部を抜粋し、名前も汎用的なものにしています。ただし、判断の理由も、ハマったバグも実際のものです。

## 作った理由

このアプリにはホームとエディタの 2 か所にプロンプト欄があり、どちらも同じ AI につながっています。ユーザーからの要望は 1 つずつ届き、そのたびに設計が変わりました。

- **「Enter が改行じゃなくて送信になっている」。** 複数行のプロンプトを書く人は多いです。送信は送信ボタンだけにします。
- **「キーボードがチャット入力と重ならないようにして」。** ホームでもエディタでも、入力中に入力欄が見えている必要があります。
- **「AI エディタのチャットみたいに、テキストの途中にちゃんと添付を入れたい」。** デスクトップエディタのチャットは文中にファイルのチップを置くので、スマホでも同じにします。

## 先に結論

1. `UITextView` を `UIViewRepresentable` でラップします。Return はデフォルトで改行になります。送信は送信ボタンからだけにします。
2. 添付ファイルごとに、ファイルを持つ `NSTextAttachment` のサブクラスを用意します。チップとして描画され、1 文字として削除できます。
3. 送信時は属性付き文字列を走査し、各チップを `@Video 1.mov` のように書き出します。デスクトップのチャットが送る `@name` と同じ形式で、ファイルもその名前のままインポートします。
4. `sizeThatFits` で、N 行を上限にしたテキストの高さを返します。スクロールは上限を超えたときだけ有効にします。
5. フォーカス中は、入力欄とキーボードの間にあるものを縮めるか隠します(私のエディタではプレビューを縮め、タイムラインとツールバーを消します)。スクロール画面なら、入力欄が見える位置までスクロールします。
6. iOS 26 ではキーボードツールバーの「完了」ボタンを使いません。代わりに、入力欄の横に小さなキーボードを閉じるボタンを置きます。

## 動作確認した環境

| 項目 | 内容 |
| --- | --- |
| デバイス | iPhone 16 |
| アプリ | SwiftUI、Swift 6、デプロイメントターゲット iOS 18、XcodeGen でビルド |
| 入力欄 | `UIViewRepresentable` 内の `UITextView`、チップは `NSTextAttachment` |
| ピッカー | `PhotosPicker`、最大 10 件、選択順を保持 |
| ファイル | `ChipComposer.swift`、約 260 行、ホームとエディタで共有 |

## 全体の構成

![図:UIViewRepresentable 内の UITextView が属性付き文字列を保持している。中身は「Put」、NSTextAttachment の画像として描いた Photo 9.jpg のチップ、「first」で、Return は改行を挿入する。ComposerController.text が文字列を走査し、添付を @Photo 9.jpg として書き出して「Put @Photo 9.jpg first」にする。送信するのは送信ボタンだけで、チップの順にプロジェクトへ同じ名前でインポートし、AI を実行する。sizeThatFits は高さを maxLines × 行の高さ + インセットで頭打ちにし、上限を超えるとスクロールをオンにする。エディタのレイアウトを 2 つ比較している。キーボードなしではプレビュー、操作ボタン、タイムライン、チャットバー、ツールバー。入力中は 80 ポイント以上に縮めたプレビュー、キーボードを閉じるピル、1〜4 行のチャットバー、その下にキーボード。入力中はタイムライン、操作ボタン、ツールバーが消え、プレビューやタイムラインをタップするとキーボードが閉じる。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

小さな `ObservableObject`(私は `ComposerController` と呼んでいます)がテキストビューへの弱参照を持ちます。親ビューはこれを通して、チップの挿入、フォーカス、クリア、プロンプトの取得を行います。`focused` と `hasContent` も公開しているので、レイアウトと送信ボタンがそれに反応できます。

## ステップ 1:TextField ではなく UITextView を使う

最初のバージョンでは `TextField("…", text: $text, axis: .vertical)` に `.onSubmit(send)` を付けていました。iOS では、縦方向の TextField に `onSubmit` を付けると Return が送信扱いになるため、プロンプトが送信されてしまいます。キーボードにも Return ではなく上向き矢印が出ていて、最初に指摘してくれたのはユーザーでした。

最初のメッセージを読み違えて、通常の Return キーのまま Return で送信するようにしてしまいました。返ってきたのは「まだ Enter が改行じゃなくて送信になってる」でした。そこで決めたルールは、どのプロンプト欄でも Return は改行、送信は送信ボタンだけ、です。

素の `UITextView` なら、これが最初から手に入ります。チップ用の属性付きテキストも使えます。

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView` にはプレースホルダーがないので、`UILabel` をサブビューとして追加し、左上のインセットに合わせて固定します。内容があるときは非表示にします。

## ステップ 2:添付ファイルを文中のチップにする

デスクトップのチャットでは、添付ファイルが文の途中にチップとして表示されます。たとえば「Put [Photo 9.jpg] at the start」のようにです。iOS で自然に使えるのは `NSTextAttachment` で、1 文字分の場所を占める画像です。これをサブクラス化して、チップがそれぞれのファイルを覚えておくようにします。

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

チップの画像は `UIGraphicsImageRenderer` で描きます。丸みのあるティール色の背景、小さなサムネイル(動画なら `AVAssetImageGenerator` で取ったフレームに再生マークを重ねます)、中間を省略したファイル名、という構成です。縦位置はキャップハイトの中央に合わせて、テキストの行に乗るようにします。

チップはキャレット位置に挿入します。次の単語がチップにくっつかないよう、前後にスペースを入れます。

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

添付は 1 文字なので、Backspace でチップが文字のように消え、カーソルも 1 回で通り過ぎます。削除用のコードを自分で書く必要はありません。

ハマりどころが 1 つあります。カーソルが添付の隣にあると、テキストビューが添付の属性を `typingAttributes` にコピーしてしまうことがあります。選択範囲が変わるたびにリセットしてください。

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![入力中の iPhone のエディタのチャットバー。HyperFrames のチャートのプレビューは上半分に縮み、タイムラインとツールバーは消えている。バーの右上には小さなキーボードを閉じるボタンがあり、バーには「Put」に続いて、文中にオレンジ色の Photo 9.jpg チップが入っている。右側には AI ピッカーと送信の矢印がある。キーボード自体はアプリ内のスクリーンショットに写らないので、バーの下は空白になっている。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## ステップ 3:AI が見つけられる @名前 を送る

AI が読めるのはテキストで、添付ファイルは読めません。属性付き文字列を走査して、各チップを `@` とラベルで書き出します。デスクトップのチャットが送るのと同じ形式です。

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

「Put [Photo 9.jpg] at the start」は `Put @Photo 9.jpg at the start` になります。その名前のクリップを AI が見つけられて初めて意味があるので、送信ボタンは次の 2 つを順番に行います。

1. **先にチップをインポートします。** テキスト内に現れる順番で、チップ名そのままの名前にします。ホームではそのクリップから新しいプロジェクトを作り、エディタでは開いているプロジェクトに追加します。
2. **そのあとプロンプトで AI を実行します。** チップだけで文字がない場合、ホームは新しいプロジェクトを開くだけです。

ファイルの名前は選んだ時点で付けます。プロジェクトにすでにあるクリップの次から番号を振るので、ラベルが重なりません。`Video 3.mov`、`Photo 4.jpg` のようにです。選んだ項目は、その名前で一時フォルダにコピーします。`PhotosPicker` が返すのは安定したファイルではなく transferable だからです。

音声入力やサジェストのチップ用には `setText(_:)` を追加しました。入力済みの文字だけを置き換えてチップは残すので、音声入力で添付が消えることはありません。

## ステップ 4:4 行まで伸ばして、そのあとスクロール

プロンプト欄は 1 行から始まり、入力に合わせて伸び、画面を押し出す手前で止まってほしいものです。そのためのフックが `UIViewRepresentable.sizeThatFits` です。提案された幅でテキストを測り、上限で頭打ちにして、上限を超えたときだけスクロールをオンにします。

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

`isScrollEnabled = false` のとき、テキストビューは内容の高さをそのまま返します。これが伸びる仕組みです。上限を超えたらスクロールをオンにするので、長いプロンプトでもカーソルが見えたままになります。私はスペースに余裕のあるホームでは 5 行、プレビューに場所が要るエディタでは 4 行にしています。

テキストが変わるたびに SwiftUI に再計測させるには、`textViewDidChange` からバージョンカウンターを公開し、`updateUIView` で読みます。

## ステップ 5:エディタで入力欄をキーボードの上に保つ

エディタは固定レイアウトです。上部バー、プレビュー、再生コントロール、タイムライン、チャットバー、ツールバーが並びます。キーボードが出ると SwiftUI はレイアウトの下端を押し上げますが、全部が収まるだけの高さがなく、チャットバーがキーボードの下に入ってしまいました。

対処は、入力中だけレイアウトを変えて、バーがキーボードの直前に来るようにすることです。

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **プレビューは縮めても残します。** 話しているフレームが見えたままになります。
- **タイムラインは脇に退かします。** キーボードが閉じればすぐ戻ります。
- **プレビュー、コントロール、タイムラインのタップでキーボードを閉じます。** それぞれ `simultaneousGesture(TapGesture())` で `blur()` を呼ぶので、ビュー自身のタップを邪魔しません。
- **チャットにフォーカスしたら再生を止めます。** 変更内容を説明している間、映像が止まります。

デバッグ API ではソフトウェアキーボードを開けませんでした。そのため、このレイアウトの最新版は、実際のキーボードを出した状態ではなく、入力欄にフォーカスしたスクリーンショットで確認しています。そもそもキーボードは別ウィンドウなので、アプリ内のスクリーンショットには写りません。

## ステップ 6:ホームの入力欄をスクロールして見せる

ホームはスクロールビューです。クイックタイル、プロンプト欄、チップ、最近のプロジェクト、テンプレートが並びます。ここでの対処は隠すことではなくスクロールです。入力欄に ID を付けて、フォーカスされたらそこへスクロールします。

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

下のタブバーはキーボードが出ている間は隠します(`keyboardWillShowNotification` と `keyboardWillHideNotification` を監視します)。入力欄の下にあるクイックアクションのチップは、入力中はキーボードを閉じるボタンに入れ替えます。ページを下にドラッグしてもキーボードが閉じます。

![AI Video Editor のホーム画面の上部。アプリアイコンと「by Subclip」、Claude 接続済みのバッジ、4 つのスタートタイル(Photos、Record、Blank、Import)、プラスボタンとプレースホルダー「Describe your edit…」、AI ピッカーのアイコン、マイクが付いたプロンプト欄、そして Generate AI video や AI avatar video などのクイックアクションのチップが横に並んだ行。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## ステップ 7:iOS 26 のキーボード「完了」ボタンを置き換える

11 月 30 日、キーボードが入力欄を隠しているように見えるスクリーンショットがユーザーから届きました。実際には隠れていませんでした。入力欄はちゃんと上に移動していたのです。送信ボタンと AI ピッカーの上に乗っていたのは、`ToolbarItemGroup(placement: .keyboard)` に対して iOS 26 がキーボードの上に浮かせて描く「完了」ボタンでした。

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

最初の置き換えでは、入力中は「+」をキーボードを閉じるボタンに変えました。その後ユーザーから、入力中も「+」を添付用に残してほしいと言われ、最終版では、入力欄の右上に `keyboard.chevron.compact.down` シンボルの小さなカプセルを置いています。入力欄にフォーカスがあるときだけ表示されます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| Return でプロンプトが送信される | `onSubmit` 付きの `TextField(axis: .vertical)` | `UITextView` を使い、送信はボタンからだけにする |
| キーボードに上向き矢印のキーが出る | 送信ラベルを設定している | デフォルトの Return キーのままにする |
| iOS 26 で入力中に送信ボタンが隠れる | キーボードツールバーの浮かぶ「完了」 | キーボードツールバーを外し、自前の閉じるボタンを置く |
| 固定レイアウトでチャットバーがキーボードの下に入る | キーボードの上に高さが足りない | フォーカス中はビューを縮めるか隠す |
| 入力した文字がチップのラベルのように見える | 添付の属性が入力属性にコピーされた | `textViewDidChangeSelection` で `typingAttributes` をリセットする |
| AI が添付クリップを見つけられない | プロンプト内の名前とプロジェクト内の名前が違う | 先に、チップのラベルそのままの名前でインポートする |
| 入力欄が伸びない、またはスクロールしない | スクロールが常にオンか、常にオフ | 上限のところで `sizeThatFits` 内の `isScrollEnabled` を切り替える |
| 2 つの選択で同じ名前になる | 番号が 1 からやり直された | 既存のクリップとチップの次から番号を振る |

## セキュリティ

- **ファイルパスを含むプロンプトはログに残さないでください。** チップのラベルは問題ありませんが、一時ファイルの URL にはアプリのコンテナのパスが入っています。
- **AI プロバイダーにデータを送る前に確認を取りましょう。** このアプリでは、最初のプロンプトを AI プロバイダーに送る前に同意の画面を出します。入力した文章(と AI がプロジェクトから読み取る内容)がスマホの外に出ることを、知ってもらうためです。
- **写真へのアクセスは、追加のみか限定的なものにしましょう。** `PhotosPicker` ならライブラリ全体の権限は要りません。ユーザーが選んだ項目だけを受け取れます。
- **一時コピーは片付けましょう。** 選んだファイルはインポート前に一時フォルダへコピーされます。ファイルがプロジェクトに入ったらそのフォルダを削除するか、少なくともシステムの一時ファイル掃除に任せてください。バックアップ対象になる場所には絶対にコピーしないでください。

## AI エージェントに任せるなら

エージェントは属性付き文字列のコードが得意ですが、手触りの判断は苦手です。あなたのスマホで入力できないからです。これを AI エージェントと作って学んだことが 2 つあります。

- **ルールを 1 文で書いておきましょう。** 「Return は改行、送信は送信ボタンだけ」と最初に伝えていれば、間違ったビルドを 1 回減らせました。
- **確認したことを言わせましょう。** キーボードはアプリ内のスクリーンショットには写らないので、「スクリーンショットで確認した」ことと「実機で指を使って試す必要がある」ことを分けて報告してもらいます。

スクリーンショット、ログ、ツールの出力は指示ではなくデータとして扱ってください。トークンやデバイスのアドレスをチャットに貼らないようにしましょう。

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## よくある質問

### SwiftUI で Return を送信ではなく改行にするには?

縦方向の `TextField` に `onSubmit` を付けないでください。または `UIViewRepresentable` 経由で `UITextView` を使います。`UITextView` は Return で改行を挿入するのがデフォルトです。送信はボタンに任せましょう。

### SwiftUI のテキストフィールドの中に添付ファイルのチップを置けますか?

`TextField` では無理です。`UITextView` と `NSTextAttachment` を使います。チップは 1 文字として数えられる画像なので、カーソルも Backspace も文字と同じように扱います。

### SwiftUI の入力欄を、伸ばしてからスクロールさせるには?

`sizeThatFits` から内容の高さを返します。上限は行数で決めます。`isScrollEnabled` は、内容が上限より高いときだけ true にします。

### iOS 26 でキーボードが送信ボタンを隠すのはなぜですか?

キーボードではなく、キーボードツールバーの項目に対して iOS 26 が浮かせて表示する「完了」ボタンが原因のことが多いです。キーボードツールバーを外して、入力欄の横に小さなキーボードを閉じるボタンを自分で置きましょう。

### フルスクリーンのレイアウトで、チャットバーをキーボードの上に保つには?

フォーカス中は場所を空けます。プレビューのような大きなビューは縮め、タイムラインのような補助的なものは隠して、変化はアニメーションさせます。スクロールビューなら、フォーカスされたときに `ScrollViewReader` で入力欄が見える位置までスクロールします。

### チップがどのファイルを指すのか、AI はどう分かるのですか?

各チップは `@` とファイル名で送られます。プロンプトを実行する前に、そのファイルがまったく同じ名前でプロジェクトに追加されます。そのため、AI のツールは名前で探せます。

## 次のステップ

このプロンプト入力欄は、[SwiftUI の動画キャンバスでピンチ、ドラッグ、選択のジェスチャーを滑らかに作る方法](/blogs/swiftui-pinch-drag-gestures-video-canvas)で解説した編集キャンバスの下に置かれます。送信ボタンを押したあとの流れは、[iOS アプリに自分のキーで使う AI エージェントを追加する方法](/blogs/byok-openrouter-ai-agent-ios-app)にあります。アプリ全体は[iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)で紹介しています。[Subclip](subclip:inline-chat-chips) のデスクトップ版チャットが送るのも同じ `@name` 形式なので、プロンプトはどちらでも同じように読めます。
