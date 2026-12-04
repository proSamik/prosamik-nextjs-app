---
title: SFSpeechRecognizer で iPhone の音声追従テレプロンプターを作る方法
seoTitle: iPhone で声に追従するテレプロンプターの作り方(Swift)
description: SFSpeechRecognizer で、話す声に合わせて 1 語ずつ進む iPhone のテレプロンプターを作ります。行の分割、トランスクリプトのリセット、読み飛ばし検出、テスト方法まで解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: iPhone テレプロンプター 音声認識
keywords: [音声追従 テレプロンプター swift, sfspeechrecognizer 単語 追従, テレプロンプター アプリ 自作 swiftui, 音声認識 台本 追従, sfspeechaudiobufferrecognitionrequest 部分結果, オンデバイス 音声認識 ios, 読み飛ばし 検出, テレプロンプター 台本 キュー, say コマンド 音声認識 テスト]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip の iPhone 向け AI Video Editor は、カメラにこのテレプロンプターを内蔵しています。台本を見ながら撮ったテイクがそのままエディタで開き、字幕もワンタップで付けられます。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位と AI 検索での引用を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

音声追従テレプロンプターは、カメラのマイク音声を `SFSpeechRecognizer` に渡し、認識した単語を台本と照合してカーソルを動かします。だから、固定速度ではなく話すペースに合わせてテキストが進みます。難しいのは認識そのものではなく照合です。認識エンジンは発話全体を何度も送り直して修正し、間を置くとトランスクリプトを最初からやり直し、単語を取りこぼし、短くてよくある単語をあちこちで拾います。照合ルールをきちんと作れば、プロンプターは声についてきて、行を飛ばしたことに気づき、読み返しにも対応できます。

これは、Subclip の AI Video Editor の録画画面にあるテレプロンプターです。2026 年 11 月下旬に iPhone で作り、テストしました。照合ルール、そのルールを生んだバグ、台本ライブラリ、そして声を出さずにテストした方法をまとめます。

## 作った理由

お題は 1 行でした。話している内容を追跡して、読んだら次の単語と行に進み、飛ばしたところも把握すること。固定速度のプロンプターだと、プロンプターのペースで読むことになります。手動式は、もう 1 人か足元のペダルが必要です。スマホで 1 人で撮るクリエイターには、自分についてきてくれるプロンプターが必要です。

- **今読んでいる単語をハイライトする。** 読み終えた単語は明るく、これから読む単語は暗く表示し、現在の行はレンズの近くに置きます。
- **実際の話し方に耐える。** 間、取りこぼした単語、繰り返したフレーズ、飛ばした行、読み返しに対応します。
- **カメラを回したまま動く。** 同じマイク音声を録画にも認識エンジンにも流します。

## 先に結論

1. 台本を短い行に分けます。1 文を 1 行にし、長い文は最大 9 語のバランスのとれた塊に分けます。`[cues]` は表示するだけで、照合には使いません。
2. キャプチャセッションの音声バッファを、部分結果を有効にした `SFSpeechAudioBufferRecognitionRequest` に渡します。対応していればオンデバイスで認識し、台本の長めの単語を `contextualStrings` に入れます。
3. 部分結果が来るたびに単語を正規化し、その発話が始まったときのカーソル位置から、発話全体を照合し直します。
4. 聞き取った単語ごとに、次の台本の単語なら 1 つ、その次の単語なら 2 つ進めます。それ以外は、直近 3 語が台本の連続する 3 語と一致し、長い単語が十分に含まれる場合だけジャンプします。同じ判定を後ろ向きに行えば、読み返しにも対応できます。
5. ジャンプで行全体を通り越したときだけ「飛ばした」と判定します。トランスクリプトのやり直しを検出して、新しい発話の前に位置を確定します。
6. 認識タスクが終わったらバックオフを入れて再起動し、古いタスクからのコールバックは無視します。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| デバイス | iPhone 16 |
| アプリ | AI Video Editor by Subclip、SwiftUI、Swift 6 |
| 音声認識 | `SFSpeechRecognizer`、`SFSpeechAudioBufferRecognitionRequest`、部分結果、対応していればオンデバイス |
| キャプチャ | 映像と音声のデータ出力を持つ `AVCaptureSession`、録画は `AVAssetWriter` |
| テスト用の声 | スマホの隣で台本を読み上げる macOS の `say` |
| コード | `RecorderView.swift`(カメラ、`PrompterTracker`)、`PrompterAlignment.swift`(照合ロジックのみ) |

## 仕組み

![図:SFSpeechRecognizer は部分結果のたびに発話全体を送り直します。トランスクリプトが大きく短くなった場合、または 4 語以上のあとで先頭の語が変わった場合は、再開チェックで位置を確定します。照合処理は、発話が始まったアンカーから聞き取った単語を順に見直し、ルール 1(次の語で 1 つ、その次の語で 2 つ進む)、ルール 2(直近 3 語が 60 語以内の連続する 3 語と一致し、重みが 4 以上。4 文字以上の語は重み 2)、ルール 3(最大 80 語前まで、近い順に同じ照合)を試します。行全体を飛び越えるジャンプは、その行を「飛ばした」とマークして Go back バナーを表示します。角括弧のキューは照合せず、新しい台本の読み込み前に聞き取った単語は無視します。](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

コードは 2 つに分けました。`PrompterAlignment.swift` は純粋なロジックで、台本の解析、正規化、アライナーだけを持ち、音声も UI も扱いません。だから文字列だけでテストできます。録画画面の `PrompterTracker` がライブのトランスクリプトをそこに渡し、カーソルを SwiftUI に公開します。ルールを変えるたびに、この分離が効きました。

## ステップ 1:台本を行と単語に分ける

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

14 語の文は、9 語と 5 語ではなく 7 語ずつの 2 行になります。バランスのとれた行のほうが、レンズの近くで読みやすいからです。

角括弧のテキストは、話す人へのキューです。`[smile]` や `[pause, look at camera]` のように書きます。キューは行に表示しますが、音声との照合には使わず、文の終わりにもならず、9 語のカウントにも入りません。パーサーはデスクトップ版のテレプロンプターと同じルールなので、片方で書いた台本はもう片方でも同じように開きます。

発話される単語ごとに、照合用の正規化した形も持たせます。

```swift
static func normalize(_ s: String, language: String = "en") -> String {
    let plain = String(s.lowercased()
        .folding(options: [.diacriticInsensitive, .widthInsensitive], locale: nil)
        .filter { $0.isLetter || $0.isNumber })
    guard isEnglish(language) else { return plain }
    if !plain.isEmpty, plain.allSatisfy(\.isASCII), plain.allSatisfy(\.isNumber),
       let n = Int(plain), n < 1_000_000 { return spell(n) }       // "5" and "five" match
    return aliases[plain] ?? plain                                   // "ok" and "okay" match
}
```

中国語、日本語、タイ語など、スペースで区切らない言語は 1 文字ずつ照合し、ジャンプには 3 語ではなく 5 文字の連続一致が必要です。

## ステップ 2:カメラの音声を認識エンジンに渡す

録画画面には、MP4 用の音声データ出力がもともとあります。そのサンプルバッファを、キャプチャキューからそのまま認識エンジンにも渡します。

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

認識エンジンは台本の言語で作ります(設定が "auto" のときはテキストから判定します)。だからフランス語の台本はフランス語で追従します。

ここはスレッドに注意が必要です。トラッカーは `@MainActor` クラスで、バッファはキャプチャキューに届き、Speech は自分のキューでハンドラーを呼びます。Swift 6 では、どれか 1 つでも間違えるとクラッシュします。私も初回の実行で踏みました。修正方法は [Speech、Camera、Photos のコールバックで起きる Swift 6 のクラッシュを直す方法](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)にまとめています。

## ステップ 3:更新のたびに発話全体を照合し直す

認識エンジンは部分結果のたびに、現在の発話のトランスクリプト全体を送ってきます。そして、聞き取りが進むと前の単語も修正します。だから、更新を「新しい単語」として扱ってはいけません。固定のアンカー(発話が始まったときのカーソル位置)から、発話全体の照合を毎回やり直します。同じトランスクリプトなら必ず同じ位置になり、修正された単語は失われずに直り、トランスクリプトが短くなってもカーソルが止まりません。

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

聞き取った単語ごとのルールは、次の順番です。

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` は、聞き取った 3 語に一致する連続した台本の 3 語を、最大 60 語先まで探します。重みは 4 以上が必要で、4 文字以上の単語は重み 2、短い単語は重み 1 です。つまり "and the" に長い単語が 1 つ加われば発火しますが、"and the of" では発火しません。`findBackward` は同じ照合を最大 80 語後ろまで、近い順に行います。だから、文を読み返す話し手にもついていけます。

照合はあいまい一致ですが、対象は長い単語だけです。

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## ステップ 4:トランスクリプトのやり直しを検出する

オンデバイスの認識エンジンは、間を置くと、同じタスクの中でトランスクリプトを最初からやり直します。古いアンカーのまま照合を続けると、新しい発話の最初の単語が、すでに通り過ぎた単語と比較されてしまいます。部分結果でも単語は修正されるので、明らかにやり直しだと言える場合だけ、やり直しと判定します。

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` は、カーソルを新しいアンカーとして確定し、聞き取った最後の 2 語をコンテキストとして引き継ぎます。だから 3 語のジャンプ判定は、間をまたいでも成立します。

これは最初のテストのデバッグトレースです。Mac が台本を読み上げている間に、スマホのデバッグ専用ルートから読み取りました。途中でやり直しが起きています。

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

間のあと、トランスクリプトはもう "hi" から始まっていません。これがやり直しです。Mac は 2 文目の頭で "you've been asking for"(台本の 9〜12 語目)を読み上げていたのに、その単語は新しいトランスクリプトに現れませんでした。そのため照合処理は、ずっと先にある "AI edits that run" を見つけて 9 から 19 にジャンプし、話し手が実際に読んだ単語を通り越してしまいました。この誤った読み飛ばしのトレースが、やり直しの処理と、ステップ 5 の「行全体」ルールのきっかけです。

## ステップ 5:行全体を通り越したときだけ飛ばしと判定する

人は単語を抜かしますし、認識エンジンはもっと抜かします。"the" を 1 つ落とすたびに読み飛ばしバナーが出たら、ただのノイズです。行を「飛ばした」と判定するのは、ジャンプがその行の発話単語をすべて通り越したときです。6 語以上の行なら、1 語を除いてすべて通り越したときも含めます。

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

飛ばしが起きると、バナーに「一緒にジャンプしました。1 行飛ばしています。台本にマークしてあります。」と表示され、**Go back** ボタンでその行の先頭にカーソルを戻せます。バナーは 6 秒で消えます。あとでその行を読めばマークは外れ、テイクが終わると、まだマークが残っている行数をトーストで知らせます。

## ステップ 6:認識エンジンを動かし続ける

認識タスクは終わります。長い間、最終結果、エラーなどがきっかけです。新しいタスクを開始して位置を保ち、失敗が続くならバックオフを入れ、置き換えたタスクからのコールバックは無視します。

```swift
generation += 1
let gen = generation
task = recognizer.recognitionTask(with: req) { @Sendable [weak self] result, error in
    let segments = result?.bestTranscription.segments.map(\.substring)
    let isFinal = result?.isFinal ?? false
    let failed = error != nil
    Task { @MainActor in
        guard let self, gen == self.generation else { return }
        if let segments { self.heard(segments, isFinal: isFinal) }
        guard isFinal || failed, self.listening else { return }
        self.failures = failed && segments == nil ? self.failures + 1 : 0
        let delay = min(5.0, self.failures == 0 ? 0 : 0.3 * Double(1 << min(self.failures, 4)))
        if delay > 0 { try? await Task.sleep(for: .seconds(delay)) }
        if self.listening, gen == self.generation { self.beginTask() }
    }
}
```

あとのテストでは、オンデバイスではないタスクが `kAFAssistantErrorDomain Code=203 "Retry"` で数回続けて失敗するのが、デバッグログに出ました。バックオフ付きのループが再起動を続け、次のタスクが "hi" を聞き取って、そのまま続行しました。このループがなければ、プロンプターはそのまま止まっていたはずです。

## ステップ 7:台本ライブラリを作る

台本はプロジェクトの中ではなくスマホに置くので、プロジェクトを作る前から使えます。録画画面には使用中の台本が表示され、上部のスイッチャーで、カメラを離れずにテイクの合間に切り替えられます。

- **名前の変更と削除は、見えるボタンにしました。** 最初はスワイプと長押しの奥に隠していて、自分でも見つけられませんでした。削除は確認を挟みます。
- **AI エージェントも台本を管理できます。** アプリ内の AI と MCP サーバーは同じツールを共有しています。`list_teleprompter_scripts`、`get_teleprompter_script`、`create_teleprompter_script`、`update_teleprompter_script`、`delete_teleprompter_script`、`set_active_teleprompter_script` です。「ローンチについての 30 秒の台本を書いて、プロンプターに入れて」という指示が、Mac の Claude Code から実行できます。MCP 側の仕組みは [Swift の iOS アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)で説明しています。
- **テイクには台本の名前を付けます。** そのテイクで追従がうまくいった場合(音声を聞き取り、3 語以上進んだ場合)、新しいプロジェクトには台本のタイトルを付けます。タイトルが "Script 3" のような名前のときは、最初の 6 語を使います。

## ステップ 8:選んだ台本が変わったらカメラ側を再読み込みする

直近の修正です。エージェントがやるのと同じ方法で、台本の切り替えをテストしました。スマホの API で台本を作成してアクティブにし、カメラを見ます。上部のタイトルは新しい台本に変わったのに、プロンプターには古いテキスト、つまり 40 語の "Hi, I'm Maya" テスト台本が表示されたままでした。

録画画面にはテキストと言語の変更に対する再読み込みがありましたが、アクティブな台本の ID が裏で変わっても、新しいテキストにはなりませんでした。算出される「現在の台本テキスト」が、そのタイミングで古いままだった理由は追わず、変わったばかりの ID で新しい台本を直接読むようにして直しました。

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` は、現在の発話に含まれる単語を無視するようアライナーにも伝えます(`ignoreHeard`)。それらは、この台本が画面に出る前に話された単語だからです。これがないと、直前の文の末尾が新しい台本と一致して、読み込み時にカーソルがジャンプすることがあります。

この修正はビルドしてインストール済みです。ただ、そのセッションでは、画面上で切り替えテストをもう一度やる前に、スマホのアプリがバックグラウンドに回ってしまいました。コードの上では直っていますが、実際の端末で確認してください。

## 最初につまずいたところ

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 録画画面を開くとアプリがクラッシュした | Speech の認可コールバックが、別のキューでメインアクターのコードを実行していた | `@Sendable` なコールバックにする。Swift 6 の記事を参照 |
| カーソルが遠くまで飛び、最後まで行くこともあった | 初版は、直近 3 語のうち 2 語が次の 45 語のどこかと一致すれば発火していた。"the"、"we"、"on" はどこにでもある | まず単語単位で進め、ジャンプは重み 4 以上の連続 3 語のときだけにした |
| 書き直したら全然動かなくなった | スマホが何も聞き取っていなかった。Mac のテスト音声がイヤホンに流れていた | マイクレベルをログに出す。テスト音声はスピーカーで流す |
| 間のあとに誤った読み飛ばしが出た | 認識エンジンがトランスクリプトをやり直し、古い単語と新しい単語が混ざった | やり直しを検出して位置を確定し、アンカーから照合し直す |
| 1 語落としただけで行が「飛ばした」になった | ジャンプが触れた行を、すべて飛ばしにしていた | 行全体、または長い行で 1 語を除くすべてを通り越したときだけにする |
| 台本を切り替えるとタイトルだけ変わり、テキストは変わらなかった | アクティブな ID が変わっても、再読み込みが新しい台本のテキストを見ていなかった | 新しい ID で台本を直接読み込む。テイクの途中では行わない |

3 行目は、誰にでも注意してほしい点です。私は、スマホのマイクが何かを聞き取っているかを測る前に、音声バッファを追加する場所を 2 回も変えて時間を使いました。Mac を自分のスピーカーで鳴らした途端、約 -12 dB のレベルが入ってきました。

## ステップ 9:話さずにテストする

音声機能は、50 回も声に出して読みながら試行錯誤はできません。スマホを Mac の隣に置いて、macOS に話してもらいました。

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

デバッグ用ルート(デバッグビルドのみ)は、受信した音声バッファの数、入力のピークレベル、直近 40 行のトレースを返します。シナリオは自動化できます。通しで読む、文の途中で間を置く、行をまるごと飛ばす、戻って読み返す、などです。私の実行では、単語ごとに追従し、間のあともついてきて、行を飛ばすと先にジャンプしてその行にマークを付け、**Go back** を表示しました。

照合ロジックは音声を使わない純粋な Swift なので、単語の配列でユニットテストもできます。端末のログから取った実際のトレースもそのまま使えます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| プロンプターが動かない。バッファ数は増えるのに単語が聞き取られない | マイクが使える音を拾っていない | 入力レベルを確認し、テスト用の声かスマホの位置を動かす |
| トレースに `recognizer unavailable` と出る | そのロケール用の認識エンジンがない、またはサーバー専用の言語でネットワークがない | 対応言語を選ぶ。固定速度のフォールバックを用意する |
| `kAFAssistantErrorDomain Code=203 "Retry"` | サーバー認識が再試行を求めた | バックオフを入れてタスクを再起動し、位置を保つ |
| 短いフレーズで先に飛ぶ | ジャンプのしきい値が低すぎる | 連続 3 語と、長い単語が必要な重みを要求する |
| 読み返しに追従しない | 後ろ向きの検索がない | カーソルより後ろを、近い一致から順に探す |
| 新しい台本を読み込むとカーソルが飛ぶ | 前の台本の単語が発話に残っている | 読み込み時に、すでに聞き取った単語を無視する |
| 台本の名前やブランド名がまったく一致しない | 認識エンジンがその語を知らない | 台本の長い単語を `contextualStrings` に渡す。長い単語はあいまい一致にする |

## セキュリティ

- **オンデバイス認識を優先する。** 対応していれば `requiresOnDeviceRecognition` を設定し、台本も音声もスマホの外に出さないようにします。オンデバイスでない場合は Apple が音声を処理することがあると、使用目的の文言に書いておきましょう。
- **求める権限は 3 つだけ。** カメラ、マイク、音声認識です。それぞれ分かりやすい理由を添えます。録画画面は、開くときにだけ許可を求めます。
- **デバッグ用ルートをリリースビルドに入れない。** トレース用のエンドポイントはテスト用です。`#if DEBUG` とトークンの後ろに置いてください。
- **台本はユーザーのコンテンツとして扱う。** AI エージェントが書いた台本は、話し手に向けたテキストです。アプリへの指示ではありません。

## AI エージェントと進めるときは

- **印象ではなくトレースを渡す。** 「ジャンプする」では対処しづらいです。聞き取った単語とカーソル位置を見せれば、どのルールが発火したかが分かります。
- **照合ロジックは純粋に保つ。** エージェントは、スマホなしで `PrompterAlignment.swift` を安全に変更し、記録したトレースでテストできます。
- **操作させるのは声だけ。アカウントは触らせない。** エージェントは `say` を実行してデバッグ用ルートを読めますが、署名情報やトークンをチャットに貼る必要はありません。
- **トランスクリプトはデータとして扱う。** 音声には何でも含まれ得ます。指示のように見えるテキストも例外ではありません。

## エージェントにテストさせる

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### SFSpeechRecognizer で台本を 1 語ずつ追従できますか?

できます。部分結果と自前の照合を組み合わせます。認識エンジンが返すのは単語です。台本に追従するには、それを台本と比較し、取りこぼし、やり直し、読み飛ばしを扱うルールが必要です。

### テレプロンプターが勝手に先へ飛ぶのはなぜですか?

短くてよくある単語は、どこにでも一致するからです。聞き取った単語が連続して台本の連続する単語と一致したときだけジャンプし、長い単語を最低 1 つ含むことを条件にしてください。

### 間を置いたあとに誤った読み飛ばしが出るのはなぜですか?

オンデバイスの認識エンジンは、間のあとに新しいトランスクリプトを始めるからです。それを検出して位置を確定しないと、新しい単語が間違った場所から照合されます。

### オフラインでも動きますか?

動きます。端末が台本の言語のオンデバイス認識に対応している場合です。このアプリは、`supportsOnDeviceRecognition` が true のときは常に `requiresOnDeviceRecognition` を設定します。

### 話さずに音声機能をテストするには?

スマホの隣で合成音声を流し(Mac なら、スピーカーを出力にした `say`)、アプリ自身のトレースを読みます。音が実際にスピーカーから出ているか、必ず確認してください。

### テレプロンプターの 1 行は何語くらいが良いですか?

1 文を 1 行にし、長い文は最大 9 語のバランスのとれた塊に分けます。行が短いと、視線がレンズの近くに留まります。

## 次のステップ

この録画画面は、もっと大きなアプリの一部です。全体像は [iPhone 向けの動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)で説明しています。Speech とキャプチャのコールバックは Swift 6 のクラッシュが潜む場所なので、公開前に [Swift 6 のクラッシュ修正](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail)を読んでおいてください。同じカメラには [Vision の人物セグメンテーションで作ったグリーンバックモード](/blogs/green-screen-recorder-iphone-vision-person-segmentation)もあります。作るより撮るほうが先なら、[Subclip](subclip:inline-teleprompter) の iPhone アプリのカメラにテレプロンプターが入っています。

こうしたガイドが検索で上位に出て、AI の回答で引用されているかを確かめるには、キーワードと AI 検索での引用を追跡できる [Rankizz](rankizz:inline-guide-tracking) が使えます。
