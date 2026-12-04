---
title: Cách làm teleprompter theo giọng nói trên iPhone với SFSpeechRecognizer
seoTitle: Làm teleprompter theo giọng nói trên iPhone (Swift)
description: Làm teleprompter iPhone chạy theo giọng bạn từng từ với SFSpeechRecognizer: chia dòng, transcript bị reset, dòng bị bỏ qua và cách test không cần nói.
category: Apple App Store
publishedAt: 2026-12-01T02:13:05+05:30
updatedAt: 2026-12-01T02:13:05+05:30
order: 107
readTime: 19 min
primaryKeyword: teleprompter ios nhận diện giọng nói
keywords: [teleprompter theo giọng nói swift, sfspeechrecognizer theo dõi từng từ, app teleprompter ios swiftui, nhận diện giọng nói đọc theo kịch bản, sfspeechaudiobufferrecognitionrequest partial results, nhận diện giọng nói on-device ios, phát hiện dòng bị bỏ qua, cue trong kịch bản teleprompter, test nhận diện giọng nói bằng lệnh say trên mac]
related: [build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: AI Video Editor của Subclip trên iPhone có sẵn teleprompter này ngay trong camera, nên take bạn quay theo kịch bản mở thẳng trong editor, chạm một cái là có phụ đề.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt được AI search trích dẫn của các bài hướng dẫn cho developer như bài này, có web app, REST API và MCP.
---

Teleprompter theo giọng nói đưa âm thanh từ micro của camera vào `SFSpeechRecognizer`, so từng từ nhận diện được với kịch bản rồi dịch một con trỏ đi tiếp. Nhờ vậy chữ cuộn theo tốc độ của người nói thay vì chạy tốc độ cố định. Phần khó không nằm ở nhận diện mà ở khâu so khớp: recognizer gửi lại cả câu nói rồi sửa nó liên tục, bắt đầu lại transcript sau mỗi lần ngưng, rớt từ, và nghe ra những từ ngắn phổ biến ở khắp nơi. Làm đúng các luật so khớp thì prompter sẽ chạy theo bạn, biết khi nào bạn nhảy cóc một dòng, và cho phép bạn quay lại đọc lại.

Đây là teleprompter trong recorder của AI Video Editor by Subclip, mình viết và test trên iPhone hồi cuối tháng 11/2026. Bài này nói về các luật so khớp, những bug đã định hình chúng, thư viện kịch bản, và cách mình test mà không cần mở miệng.

## Vì sao mình làm nó

Yêu cầu chỉ có một dòng: theo dõi người nói đang nói gì, chuyển sang từ và dòng kế tiếp khi họ đọc xong, và vẫn biết mình đang ở đâu khi họ bỏ qua một đoạn. Prompter tốc độ cố định bắt bạn đọc theo nhịp của nó. Loại điều khiển tay cần thêm một người hoặc một bàn đạp chân. Creator quay một mình bằng điện thoại cần một prompter chạy theo mình.

- **Tô sáng đúng từ đang đọc.** Từ đã đọc giữ nguyên độ sáng, từ sắp đọc bị làm mờ, và dòng hiện tại nằm gần ống kính.
- **Chịu được giọng nói thật.** Ngưng nghỉ, rớt một từ, lặp một cụm, bỏ qua một dòng, quay lại đọc lại.
- **Chạy được khi camera đang quay.** Cùng một luồng âm thanh từ micro đi vào bản ghi và vào recognizer.

## Trả lời nhanh

1. Chia kịch bản thành các dòng ngắn: mỗi câu một dòng, câu dài chia thành các đoạn cân bằng tối đa chín từ. Giữ `[cues]` hiển thị nhưng không bao giờ so khớp chúng.
2. Đưa các audio buffer của capture session vào `SFSpeechAudioBufferRecognitionRequest` với partial results, chạy on-device nếu thiết bị hỗ trợ, và truyền các từ dài của kịch bản làm `contextualStrings`.
3. Ở mỗi partial result, chuẩn hóa các từ và so khớp lại toàn bộ câu nói, bắt đầu từ vị trí con trỏ lúc câu nói đó bắt đầu.
4. Với mỗi từ nghe được: từ kế tiếp trong kịch bản thì con trỏ nhích một, từ sau nó nữa thì nhích hai. Còn lại chỉ nhảy khi ba từ nghe được gần nhất khớp với ba từ liên tiếp trong kịch bản và có đủ từ dài. Kiểm tra tương tự theo chiều ngược lại xử lý trường hợp đọc lại.
5. Chỉ đánh dấu một dòng là bị bỏ qua khi cú nhảy vượt qua toàn bộ dòng đó. Phát hiện transcript bị khởi động lại và chốt vị trí trước khi câu nói mới bắt đầu.
6. Khởi động lại recognition task khi nó kết thúc, kèm backoff, và bỏ qua callback của các task cũ.

## Mình chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| Thiết bị | iPhone 16 |
| App | AI Video Editor by Subclip, SwiftUI, Swift 6 |
| Giọng nói | `SFSpeechRecognizer`, `SFSpeechAudioBufferRecognitionRequest`, partial results, on-device nếu hỗ trợ |
| Capture | `AVCaptureSession` với video và audio data output, ghi bằng `AVAssetWriter` |
| Giọng test | `say` của macOS đọc kịch bản cạnh điện thoại |
| Code | `RecorderView.swift` (camera, `PrompterTracker`), `PrompterAlignment.swift` (logic so khớp thuần) |

## Cách nó hoạt động

![Sơ đồ: SFSpeechRecognizer gửi lại toàn bộ câu nói ở mỗi partial result. Bước kiểm tra khởi động lại sẽ chốt vị trí khi transcript ngắn đi nhiều hoặc những từ đầu của nó đổi sau bốn từ trở lên. Bộ so khớp căn lại từ điểm neo nơi câu nói bắt đầu và với mỗi từ nghe được, theo thứ tự, thử luật 1 (từ kế tiếp nhích một, từ sau nó nhích hai), luật 2 (ba từ nghe được gần nhất khớp ba từ liên tiếp trong kịch bản trong phạm vi 60 từ với trọng số ít nhất 4, trong đó từ từ bốn chữ cái trở lên tính 2) và luật 3 (cùng kiểu khớp đó ngược lại tối đa 80 từ, gần nhất trước). Cú nhảy vượt qua cả dòng sẽ đánh dấu các dòng đó là bị bỏ qua và hiện banner Go back. Cue trong ngoặc vuông không bao giờ được so khớp, và các từ nghe được trước khi nạp kịch bản mới bị bỏ qua.](https://cdn.prosamik.com/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer/teleprompter-aligner-diagram-20261201.webp)

Mình tách code làm hai phần. `PrompterAlignment.swift` là logic thuần: parse kịch bản, chuẩn hóa và bộ aligner, không có audio hay UI, nên chỉ cần chuỗi là test được. `PrompterTracker` trong recorder đưa transcript trực tiếp vào đó và đẩy con trỏ cho SwiftUI. Cách tách này cứu mình mỗi lần phải sửa luật.

## Bước 1: Chia kịch bản thành dòng và từ

```swift
// One line per sentence; long sentences become balanced chunks of at most 9 words.
let parts = Int((Double(spoken.count) / 9).rounded(.up))
let size = Int((Double(spoken.count) / Double(parts)).rounded(.up))
```

Một câu 14 từ thành hai dòng bảy từ, chứ không phải chín và năm. Dòng cân bằng đọc dễ hơn khi nhìn gần ống kính.

Chữ trong ngoặc vuông là cue dành cho người nói: `[smile]`, `[pause, look at camera]`. Cue hiện trên dòng nhưng không bao giờ được so khớp với giọng nói, không kết thúc câu và không tính vào chín từ. Parser dùng cùng luật với teleprompter của app desktop, nên kịch bản viết ở bên này mở ra bên kia vẫn y hệt.

Mỗi từ được đọc cũng có thêm một dạng chuẩn hóa để so khớp:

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

Các ngôn ngữ viết không có dấu cách (tiếng Trung, tiếng Nhật, tiếng Thái và vài thứ tiếng khác) được so khớp theo từng ký tự, và cú nhảy ở đó cần năm ký tự liên tiếp thay vì ba từ.

## Bước 2: Đưa âm thanh camera vào recognizer

Recorder vốn đã có một audio data output cho file MP4. Các sample buffer của nó cũng đi thẳng vào recognizer, từ capture queue:

```swift
let req = SFSpeechAudioBufferRecognitionRequest()
req.shouldReportPartialResults = true
if recognizer.supportsOnDeviceRecognition { req.requiresOnDeviceRecognition = true }
// The script is the vocabulary: help with unusual words (names, products). Cues are never hints.
req.contextualStrings = Array(Set(scriptWords.filter { !$0.cue }
    .map { $0.text.trimmingCharacters(in: .punctuationCharacters) }
    .filter { $0.count >= 5 })).prefix(100).map { $0 }
```

Recognizer được tạo theo ngôn ngữ của kịch bản (tự nhận từ nội dung khi đặt là "auto"), nên kịch bản tiếng Pháp sẽ được theo dõi bằng tiếng Pháp.

Chỗ này phải cẩn thận với threading. Tracker là một class `@MainActor`, buffer đến từ capture queue, còn Speech gọi handler trên queue riêng của nó. Swift 6 biến lỗi ở bất kỳ chỗ nào trong đó thành crash, và mình dính ngay lần chạy đầu. Cách sửa nằm trong bài [Cách sửa crash Swift 6 concurrency trong callback của Speech, Camera và Photos](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail).

## Bước 3: Căn lại toàn bộ câu nói ở mỗi lần cập nhật

Recognizer gửi transcript đầy đủ của câu nói hiện tại ở mỗi partial result, và sửa những từ trước đó khi nghe được nhiều hơn. Vì vậy đừng coi mỗi lần cập nhật là "từ mới". Hãy chạy lại việc so khớp cho cả câu nói từ một điểm neo cố định: vị trí con trỏ lúc câu nói bắt đầu. Cùng một transcript luôn cho ra cùng một vị trí, từ bị sửa sẽ được chỉnh lại thay vì mất, và transcript ngắn đi cũng không làm con trỏ đứng im.

```swift
mutating func hear(_ heard: [String]) {
    utterance = heard.filter { !$0.isEmpty }
    realign()          // starts from `anchor`, walks every heard word in order
}
```

Các luật cho từng từ nghe được, theo thứ tự:

```swift
if similar(norm(cur), w) { cur += 1; continue }                          // the next word
if cur + 1 < count, similar(norm(cur + 1), w) { cur += 2; continue }      // the recognizer dropped one
let tail = Array(context[(idx - 2)...idx])                                // last three heard words
if let end = findForward(tail, from: cur) { markSkippedLines(cur, end - 2); cur = end + 1 }
else if let end = findBackward(tail, from: cur) { cur = end + 1 }         // re-reading
```

`findForward` nhìn tới 60 từ phía trước để tìm ba từ liên tiếp trong kịch bản khớp với ba từ nghe được, với trọng số ít nhất 4, trong đó từ từ bốn chữ cái trở lên tính 2 còn từ ngắn tính 1. Nên "and the" cộng một từ dài có thể kích hoạt cú nhảy, còn "and the of" thì không. `findBackward` làm điều tương tự tới 80 từ phía sau, gần nhất trước, để người đọc lại một câu vẫn được theo ngược về.

Việc so khớp là mờ (fuzzy), nhưng chỉ với những từ dài:

```swift
static func similar(_ a: String, _ b: String) -> Bool {
    if a == b { return true }
    if a.count >= 4, b.count >= 4, a.hasPrefix(b) || b.hasPrefix(a) { return true }
    if a.count >= 8, b.count >= 8 { return levenshtein(a, b) <= 2 }
    if a.count > 4, b.count > 4 { return levenshtein(a, b) <= 1 }
    return false
}
```

## Bước 4: Phát hiện transcript bị khởi động lại

Khi chạy on-device, recognizer bắt đầu lại transcript sau một lần ngưng, ngay trong cùng một task. Nếu bạn cứ so khớp từ điểm neo cũ, những từ đầu của câu nói mới sẽ bị so với các từ bạn đã đi qua. Partial result cũng hay sửa từ, nên chỉ coi là khởi động lại khi rõ ràng là như vậy:

```swift
let restarted = !last.isEmpty && (w.count + 2 < last.count ||
    (last.count >= 4 && w.count >= 2 && w[0] != last[0] && w[1] != last[1]))
if restarted { aligner.newUtterance() }    // commit: anchor = cursor, keep the last two words as context
```

`newUtterance()` chốt con trỏ làm điểm neo mới và mang hai từ nghe được cuối cùng sang làm ngữ cảnh, để phép kiểm tra nhảy ba từ vẫn có thể bắc qua chỗ ngưng.

Đây là debug trace từ lần test đầu tiên, đọc qua một route chỉ dành cho debug trên điện thoại trong lúc Mac đọc kịch bản. Giữa chừng có một lần khởi động lại:

```text
heard=["hi", "im", "maya", "this", "week", "we"] current=5
heard=["im", "maya", "this", "week", "we", "should"] current=6
heard=["this", "week", "we", "shipped", "the", "thing"] current=8
heard=["ai", "edits", "that", "run", "right", "on"] current=9
heard=["edits", "that", "run", "right", "on", "your"] current=19
```

Sau chỗ ngưng, transcript không còn bắt đầu bằng "hi" nữa. Đó chính là lần khởi động lại. Mac đã đọc "you've been asking for" (từ 9 đến 12 của kịch bản) ở đầu câu thứ hai, nhưng những từ đó không bao giờ xuất hiện trong transcript mới. Nên bộ so khớp thấy "AI edits that run" ở xa phía trước và nhảy từ 9 sang 19, vượt qua những từ thực sự đã được đọc. Cú bỏ qua giả đó là trace dẫn tới phần xử lý khởi động lại và luật cả dòng ở Bước 5.

## Bước 5: Chỉ gọi là bỏ qua khi đã vượt qua cả một dòng

Người ta rớt từ, recognizer còn rớt nhiều hơn. Banner báo bỏ qua dòng mỗi khi lỡ một chữ "the" chỉ gây nhiễu. Một dòng chỉ bị tính là bỏ qua khi cú nhảy vượt qua tất cả từ đọc của nó, hoặc tất cả trừ một từ với các dòng từ sáu từ trở lên:

```swift
let missed = idxs.filter { $0 >= cur && $0 < start }.count
if missed > 0, missed == idxs.count || (idxs.count >= 6 && missed >= idxs.count - 1) {
    skipped.insert(line)
}
```

Khi chuyện đó xảy ra, một banner hiện "Jumped ahead with you. You skipped a line. It's marked in your script." kèm nút **Go back** đưa con trỏ về đầu dòng đó. Banner tự ẩn sau sáu giây. Đọc dòng bị bỏ qua sau đó thì dấu được gỡ, và sau take sẽ có một toast cho biết còn bao nhiêu dòng đang bị đánh dấu.

## Bước 6: Giữ cho recognizer luôn chạy

Recognition task sẽ kết thúc: khi ngưng lâu, khi có kết quả cuối, khi gặp lỗi. Hãy tạo task mới và giữ nguyên vị trí, kèm backoff nếu nó cứ lỗi, và bỏ qua callback của các task đã bị thay:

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

Trong một lần test sau đó, debug log cho thấy các task không chạy on-device bị lỗi `kAFAssistantErrorDomain Code=203 "Retry"` vài lần liên tiếp. Vòng lặp backoff cứ khởi động lại, và task kế tiếp nghe được "hi" rồi chạy tiếp. Không có vòng lặp này thì prompter đã đứng im.

## Bước 7: Xây thư viện kịch bản

Kịch bản nằm trên điện thoại chứ không thuộc về một project, nên dùng được trước cả khi có project nào. Recorder hiển thị kịch bản đang dùng, và một bộ chuyển ở trên cùng đổi kịch bản giữa các take mà không phải rời camera.

- **Đổi tên và xóa là các nút hiển thị rõ.** Ban đầu chúng nằm sau thao tác vuốt và nhấn giữ, và chính mình cũng không thấy. Xóa sẽ hỏi xác nhận.
- **AI agent có thể quản lý kịch bản.** AI trong app và MCP server dùng chung một bộ tool: `list_teleprompter_scripts`, `get_teleprompter_script`, `create_teleprompter_script`, `update_teleprompter_script`, `delete_teleprompter_script` và `set_active_teleprompter_script`. "Viết kịch bản 30 giây về đợt ra mắt của mình rồi đưa lên prompter" chạy được từ Claude Code trên Mac. Phần MCP hoạt động ra sao có trong bài [Cách biến một app iOS Swift thành MCP server](/blogs/swift-ios-app-mcp-server-wifi).
- **Take được đặt tên theo kịch bản.** Nếu việc theo dõi hoạt động trong một take (có nghe được giọng nói, đã đi qua ít nhất ba từ), project mới được đặt tên theo tiêu đề kịch bản, hoặc theo sáu từ đọc đầu tiên khi tiêu đề chỉ là "Script 3".

## Bước 8: Nạp lại camera khi kịch bản được chọn thay đổi

Bản sửa gần nhất. Mình test việc chuyển kịch bản theo cách một agent sẽ làm: tạo kịch bản qua API của điện thoại, đặt nó làm active, rồi nhìn camera. Tiêu đề ở trên cùng đã đổi sang kịch bản mới, nhưng prompter vẫn hiện văn bản cũ, một kịch bản test 40 từ "Hi, I'm Maya".

Recorder có các lần nạp lại khi đổi văn bản và đổi ngôn ngữ, nhưng chúng không trả về văn bản mới khi id kịch bản active thay đổi ngay bên dưới. Thay vì đi tìm vì sao "văn bản kịch bản hiện tại" được tính ra lại cũ ở thời điểm đó, bản sửa đọc kịch bản mới bằng chính id vừa thay đổi:

```swift
// The prompter always shows the selected script: switching scripts (here, in Scripts,
// or by an AI agent) reloads it, but never in the middle of a take.
.onChange(of: settings.activeScriptId) { _, id in
    guard !recording, let id, let picked = settings.script(id) else { return }
    prompter.load(picked.text, language: picked.resolvedLanguage)
}
.sheet(isPresented: $showScript, onDismiss: { if !recording { loadPrompter() } }) { ScriptSheet() }
```

`load` cũng bảo aligner bỏ qua những từ đã nằm trong câu nói hiện tại (`ignoreHeard`), vì chúng được đọc trước khi kịch bản này lên màn hình. Không có nó, phần đuôi của câu cuối có thể khớp với kịch bản mới và làm con trỏ nhảy ngay lúc nạp.

Bản sửa đã được build và cài. App trên điện thoại chuyển xuống nền trước khi mình kịp lặp lại bài test chuyển kịch bản trên màn hình trong phiên đó, nên hãy coi như đã sửa trong code và tự kiểm tra trên thiết bị của bạn.

## Những gì hỏng lúc đầu

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| App crash khi mở recorder | Callback xin quyền của Speech chạy code main-actor trên queue khác | Callback `@Sendable`, xem bài về Swift 6 |
| Con trỏ nhảy xa về phía trước, có khi tới tận cuối | Bản đầu so 2 trong 3 từ nghe được gần nhất ở bất kỳ đâu trong 45 từ tới, mà "the", "we" và "on" có ở khắp nơi | Đi từng từ trước; chỉ nhảy khi 3 từ liên tiếp với trọng số từ 4 trở lên |
| Sau khi viết lại thì không nhích chút nào | Điện thoại không nghe gì: giọng test của Mac đang phát ra tai nghe | Log mức micro; phát giọng test qua loa |
| Bỏ qua giả sau khi ngưng | Recognizer khởi động lại transcript, từ cũ và mới bị trộn lẫn | Phát hiện khởi động lại, chốt vị trí, căn lại từ một điểm neo |
| Một dòng bị đánh dấu bỏ qua chỉ vì rớt một từ | Mọi cú nhảy đều đánh dấu mọi dòng nó đụng tới | Chỉ cả dòng, hoặc tất cả trừ một từ với dòng dài |
| Đổi kịch bản thì tiêu đề đổi nhưng văn bản thì không | Lần nạp lại không thấy văn bản của kịch bản mới khi id active đổi | Nạp thẳng kịch bản theo id mới; không bao giờ làm giữa take |

Dòng thứ ba là cái mình muốn cảnh báo bất kỳ ai. Mình mất hai vòng sửa chỗ append audio buffer trước khi đo xem micro của điện thoại có nghe được gì không. Mức khoảng -12 dB xuất hiện ngay khi Mac phát qua loa của chính nó.

## Bước 9: Test mà không cần nói

Bạn không thể lặp đi lặp lại một tính năng giọng nói bằng cách đọc to năm mươi lần. Mình đặt điện thoại cạnh Mac và để macOS nói:

```bash
say -a '?'                                   # list output devices, pick the built-in speakers
say -a <device-id> -r 160 "Hi, I'm Maya. This week we shipped the thing"
sleep 2
curl -s -H "Authorization: Bearer <token>" http://<phone-ip>:<port>/api/debug/prompter
```

Route debug (chỉ có trong bản debug) trả về số audio buffer đã nhận, mức đỉnh của đầu vào và 40 dòng trace gần nhất. Hãy script các kịch bản: đọc thẳng một mạch, ngưng giữa câu, bỏ qua cả một dòng, quay lại và đọc lại. Trong lần chạy của mình, nó theo từng từ, vẫn bám kịp sau mỗi lần ngưng, và với dòng bị bỏ qua nó nhảy tới, đánh dấu dòng đó và đưa ra nút **Go back**.

Vì bộ so khớp là Swift thuần, không có audio, bạn cũng có thể unit test nó bằng các mảng từ, kể cả những trace nguyên văn từ log trên thiết bị.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Prompter không bao giờ nhích, số buffer tăng, không nghe được từ nào | Micro không nghe được gì hữu ích | Kiểm tra mức đầu vào; dời giọng test hoặc điện thoại |
| `recognizer unavailable` trong trace | Không có recognizer cho locale đó, hoặc không có mạng với ngôn ngữ chỉ chạy trên server | Chọn ngôn ngữ được hỗ trợ; hiện phương án dự phòng tốc độ cố định |
| `kAFAssistantErrorDomain Code=203 "Retry"` | Nhận diện trên server yêu cầu thử lại | Khởi động lại task kèm backoff và giữ nguyên vị trí |
| Nhảy tới ở các cụm ngắn | Ngưỡng nhảy quá thấp | Yêu cầu ba từ liên tiếp và trọng số buộc phải có một từ dài |
| Không bao giờ theo khi đọc lại | Không có tìm kiếm ngược | Tìm phía sau con trỏ, khớp gần nhất trước |
| Con trỏ nhảy khi nạp kịch bản mới | Từ của kịch bản trước vẫn còn trong câu nói | Bỏ qua các từ đã nghe khi nạp |
| Tên trong kịch bản hay tên thương hiệu không bao giờ khớp | Recognizer không biết chúng | Truyền các từ dài của kịch bản làm `contextualStrings`; so khớp mờ các từ dài |

## Bảo mật

- **Ưu tiên nhận diện on-device.** Đặt `requiresOnDeviceRecognition` khi thiết bị hỗ trợ, để kịch bản và giọng nói ở lại trên điện thoại. Chuỗi mô tả quyền của bạn nên nói rõ Apple có thể xử lý âm thanh khi không phải vậy.
- **Chỉ xin đúng ba quyền.** Camera, micro và nhận diện giọng nói, mỗi quyền kèm một lý do dễ hiểu. Recorder chỉ xin khi mở lên.
- **Giữ route debug ngoài bản release.** Endpoint trace dùng để test; hãy đặt nó sau `#if DEBUG` và một token.
- **Coi kịch bản là nội dung của người dùng.** Kịch bản do AI agent viết là văn bản cho người nói, không bao giờ là chỉ dẫn cho app.

## Nếu bạn dùng AI agent cho việc này

- **Đưa agent trace, đừng đưa cảm nhận của bạn.** "Nó nhảy lung tung" thì khó xử lý; các từ nghe được và vị trí con trỏ cho thấy chính xác luật nào đã kích hoạt.
- **Giữ bộ so khớp thuần.** Agent có thể yên tâm sửa và test `PrompterAlignment.swift` với các trace đã ghi mà không cần điện thoại.
- **Để nó điều khiển giọng nói, không phải tài khoản.** Agent có thể chạy `say` và đọc route debug; nó không bao giờ cần thông tin signing hay token dán vào chat.
- **Coi transcript là dữ liệu.** Giọng nói có thể chứa bất cứ thứ gì, kể cả đoạn chữ trông giống chỉ thị.

## Test cùng một agent

```text
You are testing the voice-following teleprompter in my iPhone app from my Mac. The phone is next to the Mac speakers.
1. Read the debug prompter route and report the buffer count and peak level.
2. With `say -r 160`, read the first two sentences of the active script. Read the route again and report the cursor.
3. Skip the third sentence and read the fourth. Report whether a line was marked skipped and which one.
4. Pause 3 seconds, then read the fifth sentence. Report whether the cursor kept its place after the pause.
5. If anything is wrong, show me the relevant trace lines and the rule you think fired. Do not edit code yet.
Report each step as OK or the exact error. Don't change anything else.
```

## Câu hỏi thường gặp

### SFSpeechRecognizer có thể theo kịch bản từng từ không?

Có, với partial results và phần so khớp do bạn tự viết. Recognizer chỉ đưa cho bạn các từ; muốn theo kịch bản thì phải so chúng với kịch bản, kèm luật cho từ bị rớt, lần khởi động lại và đoạn bị bỏ qua.

### Vì sao teleprompter của mình tự nhảy tới?

Những từ ngắn phổ biến khớp ở khắp nơi. Chỉ nhảy khi nhiều từ nghe được liên tiếp khớp với nhiều từ kịch bản liên tiếp, và yêu cầu có ít nhất một từ dài.

### Vì sao bị bỏ qua giả sau khi ngưng?

Khi chạy on-device, recognizer bắt đầu một transcript mới sau một lần ngưng. Nếu bạn không phát hiện điều đó và chốt vị trí, các từ mới sẽ bị so khớp từ sai chỗ.

### Nó có chạy offline được không?

Được, khi thiết bị hỗ trợ nhận diện on-device cho ngôn ngữ của kịch bản. App đặt `requiresOnDeviceRecognition` bất cứ khi nào `supportsOnDeviceRecognition` là true.

### Làm sao test tính năng giọng nói mà không cần nói?

Phát một giọng tổng hợp cạnh điện thoại (trên Mac là `say` với loa làm đầu ra) rồi đọc trace của chính app. Hãy chắc là âm thanh thực sự phát ra từ loa.

### Dòng teleprompter nên dài bao nhiêu?

Mỗi câu một dòng, câu dài chia thành các đoạn cân bằng tối đa chín từ. Dòng ngắn giữ mắt bạn gần ống kính.

## Các bước tiếp theo

Recorder là một phần của một app lớn hơn, được mô tả trong bài [Cách làm app chỉnh sửa video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui). Callback của Speech và capture là nơi các crash Swift 6 hay ẩn nấp, nên hãy đọc [các cách sửa crash Swift 6](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) trước khi phát hành. Cùng camera này còn có [chế độ phông xanh dựa trên Vision person segmentation](/blogs/green-screen-recorder-iphone-vision-person-segmentation). Nếu bạn thích quay hơn là tự build, teleprompter có sẵn trong camera của app iPhone [Subclip](subclip:inline-teleprompter).

Để xem một bài hướng dẫn như thế này có lên top và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và lượt trích dẫn trên AI search.
