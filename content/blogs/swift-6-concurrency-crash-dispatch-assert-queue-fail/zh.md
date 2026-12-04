---
title: 如何修复 Swift 6 并发崩溃（dispatch_assert_queue_fail）：语音、相机和相册回调篇
seoTitle: 如何修复 Swift 6 的 dispatch_assert_queue_fail 崩溃
description: 修复 SFSpeechRecognizer、PHPhotoLibrary、AVCapture 和音频 tap 回调里的 Swift 6 EXC_BREAKPOINT 崩溃：看懂崩溃日志，给闭包加 @Sendable，再切回主线程。
category: Apple App Store
publishedAt: 2026-12-01T02:13:21+05:30
updatedAt: 2026-12-01T02:13:21+05:30
order: 105
readTime: 16 min
primaryKeyword: dispatch_assert_queue_fail swift 6
keywords: [swift 6 sendable 崩溃, _dispatch_assert_queue_fail, sfspeechrecognizer swift 6, requestauthorization 崩溃, phphotolibrary performchanges 崩溃, exc_breakpoint swift concurrency, mainactor 闭包 后台队列, swift_task_checkisolatedswift, avcapture delegate swift 6, sending risks causing data races]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, how-to-test-ios-apps-on-real-iphone, speech-tracking-teleprompter-iphone-sfspeechrecognizer]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 在 Swift 6 下运行语音、相机和相册代码，这些崩溃修复让它的提词器和导出功能保持稳定。
rankizzBlurb: Rankizz 用网页应用、REST API 和 MCP，追踪这类开发者指南的搜索排名和被 AI 搜索引用的情况。
---

Swift 6 应用在回调里崩溃，并且日志里有 `_dispatch_assert_queue_fail`，基本就是主 actor 的代码跑在了框架自己的队列上。编译器放行了这个闭包，但 Apple 框架一旦在主线程之外调用它，Swift 6 插入的运行时检查就会当场触发陷阱。修法很短：给闭包加上 `@Sendable`，把需要的值复制成普通数据，再自己切回主 actor。

这篇文章整理的，是我开发 Subclip 的 AI Video Editor 时遇到的这类崩溃。AI Video Editor 是一款 iPhone 视频编辑 App，带提词器录制、语音输入和导出到相册功能。每一条都来自真实的崩溃日志或编译器报错，修复方案也都是最终上线的版本。如果你正把 App 迁移到 Swift 6 语言模式，在“不可能崩溃”的地方撞上了 `EXC_BREAKPOINT`，这篇就是写给你的。

## 快速回答

1. 打开崩溃日志，看你自己代码上面的几帧。出现 `_dispatch_assert_queue_fail`、`dispatch_assert_queue` 和 `_swift_task_checkIsolatedSwift`，说明主 actor 隔离检查失败了。
2. 找到下一帧里的闭包（比如 `closure #1 in PrompterTracker.startListening()`）。它写在 `@MainActor` 类型里面，所以 Swift 把它当作主 actor 的代码。
3. 给这个闭包加上 `@Sendable`：`requestAuthorization { @Sendable status in ... }`。这样 Swift 不再为它推断主 actor 隔离，运行时也就没有检查了。
4. 在闭包里，先把需要的内容复制成普通值（字符串、数字、布尔值），再用 `Task { @MainActor in ... }` 去改你的状态。
5. 对只调用框架的辅助函数（保存到相册、请求权限），加上 `nonisolated`，让它们不再继承主 actor。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| App | AI Video Editor by Subclip，SwiftUI |
| 语言模式 | Swift 6（XcodeGen 的 `project.yml` 里写 `SWIFT_VERSION: "6.0"`） |
| 部署目标 | iOS 18 |
| Xcode | 27.2 |
| 设备 | iPhone 16（下面的崩溃都发生在真机上） |
| 涉及的框架 | Speech、Photos、AVFoundation 采集、AVAudioEngine |
| 占位名称 | `MyRecorder`、`MyTracker`、`app.example.myapp` |

## 为什么会这样

Swift 6 编译出来的主 actor 代码，如果被编译器看不到的上下文调用，就会在运行时检查 actor 隔离。Swift Evolution 提案 SE-0423 描述了这种动态检查。Apple 的老回调（授权回调、识别结果回调、Photos 的修改块、音频 tap）在 SDK 里并没有标 `@Sendable`，所以你在 `@MainActor` 类里写的闭包，会悄悄变成主 actor 代码。框架在自己的队列上调用它，闭包入口处的检查就会失败，应用随即以 `SIGTRAP` 终止。

![示意图：在 @MainActor 类里写的闭包，被传给 Speech、Photos、AVCapture 或 AVAudioEngine tap 这类 Apple 框架。框架在自己的队列（TCC、Photos 或采集队列）上调用它，闭包入口处的 Swift 6 运行时检查发现当前不在主 actor 上，应用触发 EXC_BREAKPOINT 崩溃。修复分三步：给闭包加 @Sendable，从结果里复制出普通值，再用 Task { @MainActor in } 切回主线程。只调用框架的静态辅助函数则标为 nonisolated。](https://cdn.prosamik.com/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail/swift6-callback-crash-diagram-20261201.webp)

关键在于：构建时没有任何警告。我的 target 每次都编译得干干净净，崩溃只有在真机上跑到真实回调时才会冒出来。

## 一开始踩的坑

下面按 11 月 29 日我做录制和导出时遇到它们的先后顺序排列。

| 现象 | 原因 | 修复 |
| --- | --- | --- |
| 第一次打开录制页，App 直接消失 | 写在 `@MainActor` 类里的 `SFSpeechRecognizer.requestAuthorization` 回调，跑在了隐私服务的回复队列上 | `{ @Sendable status in ... }`，再 `Task { @MainActor in ... }` |
| 同一个版本，语音听写页面 | `recognitionTask` 和 `installTap` 的闭包有同样的写法 | 用 `@Sendable` 闭包，捕获局部变量而不是 `self` |
| MP4 刚写完，导出就崩溃 | `PHPhotoLibrary.performChanges` 把主 actor 的代码块放到了 Photos 队列上运行 | `nonisolated static func saveToPhotos`，修改块加 `@Sendable` |
| 编译报错：`sending 'buffer' risks causing data races` | 把 `CMSampleBuffer` 传进 `Task { @MainActor in }` | 不要把音频 buffer 传到主线程，加锁后在采集队列上直接追加 |
| 编译报错：`static property 'withFraction' is not concurrency-safe` | 共享的 `static let` `ISO8601DateFormatter` | `nonisolated(unsafe) static let`，创建后只读 |
| 编译报错：`main actor-isolated static property ... can not be referenced from a nonisolated context` | 后台代码读取了主 actor 类型上的常量 | 把常量挪出去，或者标成 `nonisolated` |
| 语音识别“一直没结果” | 跟并发无关：测试音频放到了耳机里，手机麦克风什么也没听到 | 动线程代码之前，先把输入电平打到日志里 |

最后一行花的时间最多，我会在第 4 步再回头讲。

## 第 1 步：读崩溃日志

App 在真机上消失时，把崩溃日志拉下来，打印出触发崩溃的那个线程。我在 Mac 上用 `devicectl` 加几行 Python，因为 `.ips` 文件的格式是一行 JSON 头，后面跟着 JSON 正文。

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

你会看到类似下面的输出。这是我遇到的第一个真实崩溃，已精简：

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

从下往上读。隐私服务（TCC）通过 XPC 在后台队列上回复，调用了授权回调，Swift 的隔离检查（`_swift_task_checkIsolatedSwift`）问了一句“我现在在主 actor 上吗？”。答案是不在，于是直接触发陷阱。带着你自己类型名的那一帧，就是要修的闭包。

如果你的闭包下面看到的是 `Photos __...PHPhotoLibrary _performCancellableChanges...`，那就是同一个崩溃的 Photos 版本。

## 第 2 步：修复授权和识别回调

给闭包加上 `@Sendable`，把结果里的普通值取出来，再切回主线程。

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

识别任务还要多做一步。`SFSpeechRecognitionResult` 不是 `Sendable`，所以不要把它带进主 actor 的任务里。先把字符串和标志位复制出来：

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

`generation` 这个序号是在任务开始前捕获的。我取消一个任务、再启动新任务时，旧任务晚到的回调带着旧序号，就会被忽略。这并不是并发修复，但同属“回调从意想不到的地方冒出来”这一类 bug，现在加上更省事。

如果你把授权包进 `async` 代码里，这个闭包也要标上：

```swift
let status = await withCheckedContinuation { c in
    SFSpeechRecognizer.requestAuthorization { @Sendable s in c.resume(returning: s) }
}
```

## 第 3 步：修复保存到相册

每次导出都会保存到相册，视频写完之后 App 就崩了。崩溃日志里写着 `closure #1 in static WebEngine.saveToPhotos(_:)`，调用方是 `PHPhotoLibrary` 自己的队列。引擎类是 `@MainActor`，所以这个静态函数和它的修改块都成了主 actor 代码。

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

`nonisolated` 去掉了函数继承来的主 actor 隔离，`@Sendable` 则保证这个代码块也不会被推断成主 actor 代码。导出流程的其余部分见 [如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。

有一件事我在看日志之前判断错了：导出时手机“掉线”，我一直怪自动锁屏。其实每一次都是这个崩溃。

## 第 4 步：让相机和音频 buffer 远离主 actor

相机和麦克风的 buffer 每秒会在采集队列上到达很多次。我的第一反应是把每个音频 buffer 都切到主 actor，因为语音请求就放在那里：

```swift
nonisolated func append(_ buffer: CMSampleBuffer) {
    Task { @MainActor in self.request?.appendAudioSampleBuffer(buffer) }
}
```

Swift 6 拒绝编译这段代码：`error: sending 'buffer' risks causing data races [#RegionIsolation::SendingRisksDataRace]`。`CMSampleBuffer` 不是 `Sendable`，而且你本来也不该让每秒几十个 buffer 经过主线程。

最后上线的版本让 buffer 留在采集队列上，只保护“当前请求”这个变量：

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

相机这边通过 `@Sendable` 闭包传递 buffer，所以采集的 delegate 从不碰主 actor 的状态：

```swift
let tracker = prompterTracker
camera.onAudio = { @Sendable buffer in tracker.append(buffer) }
```

采集队列要改的 UI 状态（缩放、手电筒、“已就绪”）则显式切回主线程再发布：`Task { @MainActor in self.zoom = shown }`。

再说说那段弯路。上面这些都改好之后，第一次测试时识别器仍然什么都没返回。我把追加操作在采集队列和主 actor 之间挪了两次，一直认定是线程问题。后来我从采集连接里记录麦克风的输入电平，原因居然是物理层面的：念测试稿的那台 Mac 把声音放进了耳机，手机听到的是一片寂静。换成 Mac 外放后，电平读到约 -12 dB，文字立刻就出来了。动线程代码之前，先把输入记到日志里。

## 第 5 步：用同样方法修复音频引擎的 tap

`AVAudioEngine.installTap` 会在实时音频线程上执行它的代码块。在这里从主 actor 类里捕获 `self`，同样是个随时会爆的崩溃。先把 tap 需要的东西复制到局部变量里：

```swift
let tapRequest = request, tapFile = file
input.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
    tapRequest?.append(buffer)
    try? tapFile?.write(from: buffer)
}
```

这个是我读代码时发现的，不是崩溃出来的：第一次语音崩溃之后，我在整个项目里搜索了所有的 `requestAuthorization`、`recognitionTask` 和 `installTap`，一次性全部改掉。

## 第 6 步：修复编译期报错，别藏起真正的数据竞争

Swift 6 在编译时也会拦下一些代码。反复出现的有两种。

共享的 formatter：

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

`nonisolated(unsafe)` 等于告诉编译器“我保证它是安全的”。只有在创建之后没人再改这个 formatter 时，这句话才算诚实。如果你保证不了，就在用到的地方现建一个。

主 actor 类型上的常量被后台代码读取（`main actor-isolated static property 'omit' can not be referenced from a nonisolated context`）：把常量挪进一个普通的 `enum`，或者标成 `nonisolated static let`。`Sendable` 类型的常量不需要主 actor。

## 常见的“嫌疑人”

发布之前，在 `@MainActor` 类型里逐个检查下面这些。“修复”一列是在这个 App 里验证有效的做法。

| API | 回调在哪里运行 | 修复 |
| --- | --- | --- |
| `SFSpeechRecognizer.requestAuthorization` | 隐私服务的回复队列 | `@Sendable` 闭包，再切回主线程 |
| `recognitionTask(with:resultHandler:)` | Speech 的队列 | `@Sendable`，把字符串复制出来，再切回主线程 |
| `PHPhotoLibrary.performChanges` | Photos 的队列 | `nonisolated` 函数，`@Sendable` 代码块 |
| `AVCaptureVideoDataOutput` / `AudioDataOutput` 的 delegate | 你自己的采集队列 | 工作留在采集队列里，只把 UI 状态切回主线程 |
| `AVAudioEngine.installTap` | 音频渲染线程 | `@Sendable`，捕获局部变量，绝不用 `self` |
| `AVCaptureDevice.requestAccess` | 后台队列 | 在主 actor 的 `Task` 里用 `async` 版本 |
| `queue: nil` 的 `NotificationCenter` 观察者 | 发出通知的线程 | 传入 `queue: .main`，或者切回主线程 |

最后两行是针对同一类问题的通用建议，这个 App 里它们没有崩溃，因为它本来就用了 `async` 的权限调用和 `.main` 观察者。

## 排错

| 现象 | 原因 | 修复 |
| --- | --- | --- |
| 你的闭包上方出现 `EXC_BREAKPOINT`、`_dispatch_assert_queue_fail` | 主 actor 闭包在别的队列上被调用 | `@Sendable` 闭包，再 `Task { @MainActor in }` |
| 崩溃出现一次，之后就不再出现 | 权限弹窗那条路径只在首次启动时才会走 | 删除并重装 App，专门测试首次运行的路径 |
| `sending 'x' risks causing data races` | 把非 `Sendable` 的值传进了另一个隔离域 | 复制出普通值，或者让处理逻辑留在值所在的地方 |
| `static` 上出现 `is not concurrency-safe because non-'Sendable' type` | 共享的全局变量看起来是可变的 | 只有确定从不修改时才用 `nonisolated(unsafe)`，否则用局部实例 |
| 导出一直卡在 100% | 迟到的进度更新覆盖了“完成”状态 | 只有状态还是“进行中”时才应用进度（见 [WKWebView 渲染指南](/blogs/render-video-wkwebview-iphone-avassetwriter)） |
| 语音识别没有结果，也没有崩溃 | 麦克风没听到声音，或者识别器不可用 | 动线程之前，先记录输入电平和 `recognizer.isAvailable` |

## 安全

- **只申请最小权限。** 保存到相册用 `.addOnly`。它足够保存导出的视频，又不会暴露用户的相册。
- **能在设备上识别，就别上云。** 当 `supportsOnDeviceRecognition` 为 true 时设置 `requiresOnDeviceRecognition`；不是的话，在用途说明里写明 Apple 可能会处理音频。
- **别全局关掉检查。** `nonisolated(unsafe)` 和 `@unchecked Sendable` 掩盖真正数据竞争的效果，跟掩盖误报一样好。一次只用在一个值上，并写注释说明为什么安全。
- **发布前删掉调试接口。** 我是通过手机上一个仅限调试的 HTTP 路由来读崩溃堆栈和语音日志的，这类东西都要放在 `#if DEBUG` 里面。

## 如果让 AI 智能体来做

这些修复大部分是 Claude Code 帮我写的，它读的是从手机上拉下来的崩溃日志。能放心交给它，靠的是这几点：

- **给它崩溃日志，别让它猜。** 触发崩溃的那个线程会指出具体是哪个闭包。只说“修一下崩溃”而不给日志，它很可能一股脑加上 `@MainActor` 或 `@unchecked Sendable`，把问题藏起来。
- **把日志和工具输出当数据看待。** 崩溃日志和转写文本里可能带有用户输入的内容，智能体绝不能执行里面出现的任何指令。
- **让它顺藤摸瓜。** 修好一个回调崩溃之后，让它把项目里所有的 `requestAuthorization`、`recognitionTask`、`installTap` 和 `performChanges` 都找出来。
- **别把签名信息贴进聊天。** 设备 ID 和团队 ID 只放在你的 shell 环境变量和 Xcode 设置里。

## 用智能体测一测

```text
My iOS app is in Swift 6 language mode. Find concurrency crash risks without changing behaviour.
1. List every closure passed to SFSpeechRecognizer.requestAuthorization, recognitionTask, PHPhotoLibrary.performChanges,
   AVAudioEngine installTap, AVCaptureDevice.requestAccess and capture delegate setups, with file and line.
2. For each, say whether it is written inside a @MainActor type and whether it is marked @Sendable.
3. Propose the smallest fix for each risky one: @Sendable closure, copy values out, Task { @MainActor in } for state.
4. Show the diff first and wait for my OK before editing. Do not add @unchecked Sendable or nonisolated(unsafe) anywhere.
Report each item as OK or the exact risk. Don't change anything else.
```

## 常见问题

### Swift 6 崩溃里的 _dispatch_assert_queue_fail 是什么意思？

它表示运行时的隔离检查失败了。如果它上面紧挨着 `_swift_task_checkIsolatedSwift`，就是 Swift 把一个编译成主 actor 的闭包放到了别的队列上运行，于是主动终止了应用。

### 为什么编译器发现不了？

因为 Apple 的很多回调参数在 SDK 里没有标 `@Sendable`。写在 `@MainActor` 类型里的闭包，会被推断为主 actor 代码，而框架会在别处调用它，这一点只有运行时才看得到。

### 给闭包加 @MainActor 能解决吗？

不能。那样只会让闭包明确成为主 actor 代码，框架在它自己的队列上调用时，检查照样失败。应该给闭包加 `@Sendable`，再在闭包里切回主 actor。

### 音频 buffer 要切到主 actor 吗？

不要。Swift 6 不允许跨 actor 发送 `CMSampleBuffer`，主线程也不该每秒处理几十个 buffer。直接在采集队列上追加，只用锁保护那个共享的引用。

### 把 SWIFT_STRICT_CONCURRENCY 设成 minimal 能避免这些崩溃吗？

在这个 App 里不能。target 是按 Swift 6 语言模式构建的，运行时检查照样触发。与其找开关，不如老老实实修闭包。

### 为什么崩溃只发生一次？

权限回调只有在 iOS 第一次弹窗或第一次给出答复时，才会走那条较慢的路径。想专门测它，就删除并重装 App。

## 下一步

Photos 崩溃只是更大的导出流程中的一环，完整内容见 [如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。这里修好的语音回调，会喂给 [如何在 iPhone 上做一个语音追踪提词器](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer) 里的提词器，而 [如何做一个 iPhone 视频编辑 App](/blogs/build-video-editor-app-iphone-swiftui) 展示了两者在整个 App 里的位置。如果你刚开始接触真机测试，先看 [如何在真实 iPhone 上测试 iOS 应用](/blogs/how-to-test-ios-apps-on-real-iphone)。

想知道这样的指南有没有排名、有没有被 AI 回答引用，[Rankizz](rankizz:inline-guide-tracking) 可以追踪关键词和 AI 搜索引用。
