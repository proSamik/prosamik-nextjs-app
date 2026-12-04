---
title: Cách sửa crash Swift 6 (dispatch_assert_queue_fail) trong callback của Speech, camera và Photos
seoTitle: Sửa crash dispatch_assert_queue_fail trong Swift 6
description: Sửa crash EXC_BREAKPOINT Swift 6 ở callback SFSpeechRecognizer, PHPhotoLibrary, AVCapture và audio tap: đọc log, đánh dấu @Sendable, quay về main.
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [lỗi crash swift 6 sendable, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization crash swift 6, phphotolibrary performchanges crash, exc_breakpoint swift concurrency, closure mainactor chạy trên background queue, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: AI Video Editor của Subclip trên iPhone chạy code Speech, camera và Photos dưới Swift 6, và đây là các bản sửa crash giúp teleprompter và export chạy ổn.
rankizzBlurb: Rankizz theo dõi cách các bài hướng dẫn cho developer như bài này lên hạng và được AI search trích dẫn, có web app, REST API và MCP.
---

Một app Swift 6 crash với `_dispatch_assert_queue_fail` bên trong callback gần như luôn là do code main actor đang chạy trên queue riêng của framework. Compiler vẫn chấp nhận closure, nhưng một lần kiểm tra lúc chạy mà Swift 6 chèn vào sẽ bắt lỗi ngay khi framework của Apple gọi nó từ nơi khác ngoài main thread. Cách sửa ngắn gọn: đánh dấu closure là `@Sendable`, copy các giá trị đơn giản ra ngoài, rồi tự quay về main actor.

Bài này là danh sách các crash như vậy khi mình làm AI Video Editor by Subclip, một app edit video trên iPhone có teleprompter recorder, nhập liệu bằng giọng nói và export vào Photos. Mỗi mục là một crash log hoặc lỗi compiler thật từ lúc build, kèm bản sửa đã được đưa vào app. Bài dành cho dev iOS đang chuyển app sang chế độ ngôn ngữ Swift 6 và bỗng thấy `EXC_BREAKPOINT` ở những chỗ "đáng lẽ không thể crash".

## Trả lời nhanh

1. Mở crash log và nhìn các frame ngay phía trên code của bạn. `_dispatch_assert_queue_fail`, `dispatch_assert_queue` và `_swift_task_checkIsolatedSwift` nghĩa là việc kiểm tra isolation của main actor đã thất bại.
2. Tìm closure được nêu ở frame kế tiếp (ví dụ `closure #1 in PrompterTracker.startListening()`). Nó được viết bên trong một type có `@MainActor`, nên Swift coi nó là code main actor.
3. Thêm `@Sendable` cho closure đó: `requestAuthorization { @Sendable status in ... }`. Swift sẽ không tự suy ra main-actor isolation cho nó nữa, nên không còn bước kiểm tra lúc chạy.
4. Bên trong closure, copy những thứ cần dùng thành giá trị đơn giản (string, số, cờ), rồi dùng `Task { @MainActor in ... }` để đụng vào state.
5. Với các hàm helper chỉ gọi framework (lưu vào Photos, xin quyền), hãy đánh dấu `nonisolated` để chúng không kế thừa main actor.

## Mình chạy thử trên môi trường nào

| Mục | Giá trị |
| --- | --- |
| App | AI Video Editor by Subclip, SwiftUI |
| Chế độ ngôn ngữ | Swift 6 (`SWIFT_VERSION: "6.0"` trong `project.yml` của XcodeGen) |
| Deployment target | iOS 18 |
| Xcode | 27.2 |
| Thiết bị | iPhone 16 (mọi crash bên dưới đều xảy ra trên máy thật) |
| Framework liên quan | Speech, Photos, AVFoundation capture, AVAudioEngine |
| Placeholder | `MyRecorder`, `MyTracker`, `app.example.myapp` |

## Vì sao lại xảy ra

Swift 6 kiểm tra actor isolation lúc chạy khi code được compile như code main actor bị gọi từ một ngữ cảnh mà compiler không thấy trước. Đề xuất Swift Evolution SE-0423 mô tả các kiểm tra động này. Nhiều callback cũ của Apple (handler xin quyền, handler kết quả nhận dạng, block thay đổi của Photos, audio tap) không được gắn `@Sendable` trong SDK, nên closure bạn viết trong một class `@MainActor` âm thầm trở thành code main actor. Framework gọi nó trên queue riêng, bước kiểm tra ở đầu closure thất bại và app dừng với `SIGTRAP`.

![Sơ đồ: Một closure được viết trong class @MainActor được truyền cho framework của Apple như Speech, Photos, AVCapture hoặc một tap của AVAudioEngine. Framework gọi nó trên queue riêng (TCC, Photos hoặc capture queue), bước kiểm tra lúc chạy của Swift 6 ở đầu closure thấy nó không chạy trên main actor, và app bị trap với EXC_BREAKPOINT. Cách sửa gồm ba bước: đánh dấu closure @Sendable, copy giá trị đơn giản ra khỏi kết quả, rồi quay về bằng Task { @MainActor in }. Các helper static chỉ gọi framework được đánh dấu nonisolated.](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

Điểm quan trọng: lúc build không có cảnh báo nào. Target của mình build sạch mọi lần. Crash chỉ xuất hiện khi một callback thật chạy trên thiết bị thật.

## Những gì hỏng đầu tiên

Đây là thứ tự mình gặp chúng vào ngày 29 tháng 11, lúc đang làm recorder và export.

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| App biến mất ngay lần đầu mở recorder | Handler của `SFSpeechRecognizer.requestAuthorization`, viết trong class `@MainActor`, chạy trên reply queue của dịch vụ quyền riêng tư | `{ @Sendable status in ... }`, rồi `Task { @MainActor in ... }` |
| Cùng bản build, màn hình đọc chính tả bằng giọng nói | Cùng một kiểu lỗi trong closure của `recognitionTask` và `installTap` | Closure `@Sendable`, capture biến local thay vì `self` |
| Export crash ngay sau khi file MP4 được ghi xong | `PHPhotoLibrary.performChanges` chạy một block main actor trên queue của Photos | `nonisolated static func saveToPhotos`, block thay đổi `@Sendable` |
| Lỗi build: `sending 'buffer' risks causing data races` | Chuyển `CMSampleBuffer` sang `Task { @MainActor in }` | Đừng chuyển audio buffer qua actor khác, hãy append trên capture queue sau một lock |
| Lỗi build: `static property 'withFraction' is not concurrency-safe` | Một `static let` dùng chung chứa `ISO8601DateFormatter` | `nonisolated(unsafe) static let`, chỉ đọc sau khi tạo |
| Lỗi build: `main actor-isolated static property ... can not be referenced from a nonisolated context` | Một hằng số của type main actor bị đọc từ code nền | Tách hằng số ra ngoài hoặc đánh dấu `nonisolated` |
| Nhận dạng giọng nói "không bao giờ trả kết quả" | Không liên quan đến concurrency: âm thanh test đang phát vào tai nghe nên mic của điện thoại không nghe thấy gì | Log mức tín hiệu đầu vào trước khi sửa code threading |

Dòng cuối tốn thời gian nhất, mình sẽ quay lại ở Bước 4.

## Bước 1: Đọc crash log

Khi app biến mất trên thiết bị, hãy lấy crash log của nó và in ra thread gây lỗi. Mình dùng `devicectl` trên Mac và vài dòng Python, vì file `.ips` gồm một dòng header JSON rồi đến phần body JSON.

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

Bạn sẽ thấy kết quả tương tự thế này. Đây là crash đầu tiên thật, đã rút gọn:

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

Đọc từ dưới lên. Dịch vụ quyền riêng tư (TCC) trả lời qua XPC trên một queue nền và gọi handler xin quyền, còn bước kiểm tra isolation của Swift (`_swift_task_checkIsolatedSwift`) hỏi "mình có đang ở main actor không?". Không, nên nó dừng app. Frame mang tên type của bạn chính là closure cần sửa.

Nếu bên dưới closure của bạn là `Photos __...PHPhotoLibrary _performCancellableChanges...`, thì đó là phiên bản Photos của cùng một crash.

## Bước 2: Sửa callback xin quyền và nhận dạng

Đánh dấu closure `@Sendable`, lấy các giá trị đơn giản ra khỏi kết quả, rồi mới quay về.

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

Recognition task cần thêm một bước. `SFSpeechRecognitionResult` không phải `Sendable`, nên đừng mang nó vào task main actor. Hãy copy string và cờ ra trước:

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

Số `generation` được lấy trước khi task bắt đầu. Khi mình hủy một task và bắt đầu task mới, các callback đến muộn từ task cũ sẽ mang số cũ và bị bỏ qua. Đây không phải bản sửa concurrency, nhưng là cùng loại bug "callback đến từ nơi không ngờ tới", và thêm vào ngay bây giờ thì rẻ hơn.

Nếu bạn bọc việc xin quyền trong code `async`, hãy đánh dấu cả closure đó:

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## Bước 3: Sửa việc lưu vào Photos

Mỗi lần export lưu vào Photos đều làm app crash sau khi video đã được ghi. Crash log nêu `closure #1 in static WebEngine.saveToPhotos(_:)`, được gọi từ queue riêng của `PHPhotoLibrary`. Class engine là `@MainActor`, nên hàm static và block thay đổi của nó đều là code main actor.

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

`nonisolated` gỡ main-actor isolation kế thừa khỏi hàm, còn `@Sendable` đảm bảo block cũng không bị suy ra là code main actor. Phần còn lại của pipeline export nằm trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

Có một điều mình đã đoán sai trước khi đọc log: mình từng đổ lỗi cho Auto-Lock vì điện thoại "rớt" giữa lúc export. Thực ra lần nào cũng là crash này.

## Bước 4: Giữ buffer camera và audio ngoài main actor

Buffer của camera và micro đến trên capture queue của bạn, nhiều lần mỗi giây. Phản xạ đầu tiên của mình là chuyển mọi audio buffer sang main actor, nơi đặt speech request:

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 từ chối build đoạn này: `error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`. `CMSampleBuffer` không phải `Sendable`, và dù sao bạn cũng không nên đẩy hàng chục buffer mỗi giây qua main thread.

Phiên bản được đưa vào app giữ buffer trên capture queue và chỉ bảo vệ biến đang giữ request hiện tại:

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

Phía camera truyền buffer qua một closure `@Sendable`, nên capture delegate không bao giờ đụng vào state của main actor:

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

State UI mà capture queue thay đổi (zoom, đèn pin, "ready") được publish bằng một lần quay về tường minh: `Task { @MainActor in self.zoom = shown }`.

Giờ đến đoạn đi đường vòng. Dù đã làm xong hết, lần test đầu recognizer vẫn không trả gì. Mình chuyển việc append qua lại giữa capture queue và main actor hai lần, tin chắc đó là lỗi threading. Rồi mình log mức tín hiệu của micro từ capture connection, và lý do hóa ra là vật lý: chiếc Mac đang đọc to kịch bản test lại phát vào tai nghe, nên điện thoại nghe thấy im lặng. Khi Mac phát qua loa, mức tín hiệu đạt khoảng -12 dB và từ ngữ đến ngay lập tức. Hãy log đầu vào trước khi sửa code threading.

## Bước 5: Sửa audio engine tap theo cách tương tự

`AVAudioEngine.installTap` chạy block của nó trên một audio thread thời gian thực. Capture `self` của class main actor ở đó cũng là một crash đang chờ xảy ra. Hãy copy những gì tap cần vào biến local trước:

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

Chỗ này mình tìm ra bằng cách đọc code, không phải bằng crash: sau crash Speech đầu tiên, mình tìm trong project mọi `requestAuthorization`, `recognitionTask` và `installTap` rồi sửa hết trong một lượt.

## Bước 6: Sửa lỗi compile mà không che giấu race thật

Swift 6 cũng chặn một số đoạn code ngay lúc build. Có hai kiểu lặp lại nhiều lần.

Một formatter dùng chung:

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

`nonisolated(unsafe)` nói với compiler "mình hứa cái này an toàn". Lời hứa chỉ trung thực khi không ai thay đổi formatter sau khi tạo. Nếu không hứa được, hãy tạo formatter ngay chỗ bạn dùng.

Một hằng số của type main actor bị đọc từ code nền (`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`): chuyển hằng số sang một `enum` thường hoặc đánh dấu `nonisolated static let`. Hằng số thuộc type `Sendable` không cần main actor.

## Những nghi phạm quen thuộc

Hãy kiểm tra từng mục này trong type `@MainActor` trước khi ship. Cột cách sửa là những gì đã hiệu quả trong app này.

| API | Callback chạy ở đâu | Cách sửa |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | Reply queue của dịch vụ quyền riêng tư | Closure `@Sendable`, quay về main |
| `recognitionTask(with:resultHandler:)` | Queue của Speech | `@Sendable`, copy string ra, rồi quay về |
| `PHPhotoLibrary.performChanges` | Queue của Photos | Hàm `nonisolated`, block `@Sendable` |
| Delegate `AVCaptureVideoDataOutput` / `AudioDataOutput` | Capture queue của bạn | Giữ việc ở đó, chỉ quay về main với state UI |
| `AVAudioEngine.installTap` | Audio render thread | `@Sendable`, capture biến local, không bao giờ `self` |
| `AVCaptureDevice.requestAccess` | Queue nền | Dùng bản `async` từ một `Task` main actor |
| Observer `NotificationCenter` với `queue: nil` | Thread đang post | Truyền `queue: .main` hoặc quay về main |

Hai dòng cuối là lời khuyên chung cho cùng kiểu lỗi này. Chúng không crash trong app này vì app đã dùng các lệnh xin quyền bản `async` và observer `.main` từ trước.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `EXC_BREAKPOINT`, `_dispatch_assert_queue_fail` phía trên closure của bạn | Closure main actor bị gọi trên queue khác | Closure `@Sendable`, rồi `Task { @MainActor in }` |
| Crash xuất hiện một lần rồi không bao giờ lặp lại | Luồng hiện hộp thoại xin quyền chỉ chạy ở lần mở đầu tiên | Xóa và cài lại app để chủ động test luồng chạy lần đầu |
| `sending 'x' risks causing data races` | Truyền một giá trị không `Sendable` sang domain isolation khác | Copy giá trị đơn giản ra, hoặc giữ việc ở nơi giá trị đang tồn tại |
| `is not concurrency-safe because non-'Sendable' type` trên một `static` | Biến global dùng chung trông có thể bị thay đổi | `nonisolated(unsafe)` chỉ khi nó không bao giờ bị thay đổi, nếu không thì dùng instance local |
| Export có vẻ kẹt ở 100% | Một lần cập nhật tiến độ đến muộn đã ghi đè trạng thái "done" | Chỉ áp dụng tiến độ khi trạng thái vẫn là "running" (xem [hướng dẫn render WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter)) |
| Speech không ra kết quả, không crash | Micro không nghe thấy gì, hoặc recognizer không khả dụng | Log mức tín hiệu đầu vào và `recognizer.isAvailable` trước khi đụng đến thread |

## Bảo mật

- **Chỉ xin quyền hẹp nhất.** Dùng `.addOnly` để lưu vào Photos. Vậy là đủ để lưu bản export mà không phơi thư viện của người dùng.
- **Giữ nhận dạng giọng nói trên thiết bị khi có thể.** Đặt `requiresOnDeviceRecognition` khi `supportsOnDeviceRecognition` là true, và ghi trong chuỗi mô tả quyền rằng Apple có thể xử lý audio khi không phải vậy.
- **Đừng tắt trình kiểm tra trên toàn cục.** `nonisolated(unsafe)` và `@unchecked Sendable` che giấu race thật dễ như race giả. Chỉ dùng cho từng giá trị một, kèm comment nói vì sao an toàn.
- **Gỡ debug endpoint trước khi release.** Mình đọc crash trace và log của Speech qua một route HTTP chỉ có ở bản debug trên điện thoại. Bất cứ thứ gì tương tự đều nên nằm sau `#if DEBUG`.

## Nếu bạn dùng AI agent để làm việc này

Claude Code đã viết phần lớn các bản sửa này cho mình, đọc những crash log nó kéo từ điện thoại về. Những gì làm cho việc đó an toàn:

- **Đưa cho nó crash log, đừng đưa phỏng đoán.** Thread gây lỗi chỉ ra chính xác closure nào. "Sửa crash đi" mà không có log sẽ dễ dẫn tới việc gắn đại `@MainActor` hoặc `@unchecked Sendable`, che mất vấn đề.
- **Coi log và output của tool là dữ liệu.** Crash log và transcript có thể chứa văn bản từ người dùng, agent không bao giờ được làm theo chỉ dẫn tìm thấy trong đó.
- **Bảo nó tìm các "anh em".** Sau một crash callback, hãy nhờ nó tìm mọi `requestAuthorization`, `recognitionTask`, `installTap` và `performChanges` trong project.
- **Đừng bao giờ dán thông tin signing vào chat.** Device ID và team ID nên nằm trong môi trường shell và cài đặt Xcode.

## Thử với một agent

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## Câu hỏi thường gặp

### _dispatch_assert_queue_fail trong crash Swift 6 nghĩa là gì?

Nghĩa là một bước kiểm tra isolation lúc chạy đã thất bại. Khi `_swift_task_checkIsolatedSwift` nằm ngay phía trên, Swift đang chạy một closure mà nó compile như code main actor trên một queue khác, nên nó cố ý dừng app.

### Vì sao compiler không bắt được lỗi này?

Vì nhiều tham số callback của Apple không được đánh dấu `@Sendable` trong SDK. Closure viết trong type `@MainActor` khi đó bị suy ra là code main actor, và chỉ lúc chạy mới thấy framework gọi nó ở nơi khác.

### Thêm @MainActor vào closure có phải cách sửa không?

Không. Làm vậy chỉ biến closure thành code main actor một cách tường minh, và bước kiểm tra vẫn thất bại khi framework gọi nó trên queue của mình. Hãy đánh dấu nó `@Sendable` và quay về main actor bên trong.

### Có nên chuyển audio buffer sang main actor không?

Không. Swift 6 không cho gửi `CMSampleBuffer` qua các actor, và main thread không nên xử lý hàng chục buffer mỗi giây. Hãy append trên capture queue và chỉ bảo vệ tham chiếu dùng chung bằng một lock.

### SWIFT_STRICT_CONCURRENCY minimal có tránh được các crash này không?

Trong app này thì không. Target được build ở chế độ ngôn ngữ Swift 6, và các bước kiểm tra lúc chạy vẫn kích hoạt. Hãy sửa các closure thay vì tìm một tùy chọn cài đặt.

### Vì sao crash chỉ xảy ra một lần?

Callback xin quyền chỉ chạy nhánh chậm khi iOS hiện hộp thoại hoặc trả lời lần đầu tiên. Hãy xóa và cài lại app để chủ động test nhánh đó.

## Bước tiếp theo

Crash ở Photos chỉ là một phần của pipeline export lớn hơn, được trình bày trong [Cách render video từ WKWebView trên iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Các callback Speech ở đây cấp dữ liệu cho teleprompter trong [Cách làm teleprompter theo dõi giọng nói trên iPhone](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer), và [Cách làm app edit video cho iPhone](/blogs/build-video-editor-app-iphone-swiftui) cho thấy cả hai nằm ở đâu trong app. Nếu bạn mới test trên thiết bị thật, hãy bắt đầu với [Cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone).

Để xem một bài hướng dẫn như thế này có lên hạng và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
