---
title: 如何在 iPhone 上用 Vision 人物分割做一个无绿幕录制功能
seoTitle: iPhone 无绿幕录制怎么做：Vision 人物分割实战
description: 不用绿幕，在 iPhone 上把自己叠在任意视频或图片前录制。涵盖 Vision 人物分割、Core Image blendWithMask、AVAssetWriter，并附实测数据。
category: Apple App Store
publishedAt: 2026-12-01T02:11:18+05:30
updatedAt: 2026-12-01T02:11:18+05:30
order: 108
readTime: 13 min
primaryKeyword: ios 绿幕 swift
keywords: [人物分割 vision, VNGeneratePersonSegmentationRequest 用法, iphone 绿幕录制, ios 虚拟背景 swift, core image blendwithmask, avassetwriterinputpixelbufferadaptor, avsamplebufferdisplaylayer 预览, 反应视频 录制 ios, 分割质量 fast balanced accurate]
related: [speech-tracking-teleprompter-iphone-sfspeechrecognizer, build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-6-concurrency-crash-dispatch-assert-queue-fail]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 在相机里内置了这个绿幕模式，你可以对着视频录一段反应或测评，录完直接就能剪辑。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南在搜索中的排名，以及被 AI 搜索引用的情况，提供 Web 应用、REST API 和 MCP。
---

在 iPhone 上做绿幕录制，其实不需要绿幕。对每一帧相机画面，用 Vision 的 `VNGeneratePersonSegmentationRequest` 生成人物遮罩，再用 Core Image 的 `blendWithMask` 把相机画面叠到背景视频或图片上，最后把结果同时送去预览和 `AVAssetWriter`。这样，人就站在你想做反应或测评的内容前面，和 Instagram 的 Edits、Snapchat、X 里的创作者模式是一个思路。

这篇文章讲的是 Subclip 的 AI Video Editor 录制器里的绿幕模式。先把话说在前面：下面的代码就是上线的版本，在手机上能跑，但我没有在 iPhone 上测过帧率、发热和边缘质量。我实测过的，是在 Mac 上对比三种分割质量等级的速度和边缘效果。这些数字只能帮你理解取舍，不要当成手机上的跑分。

## 为什么要做这个

我想在提词器旁边再加一个录制模式：先准备好一段视频或一张图，然后对着它录自己，做反应或测评。这是很常见的形式，主流的创作者类 App 都有类似功能。

- **不用绿布，不用棚。** 在普通房间里就能分割。
- **背景随便换。** 照片、屏幕录制、图表、另一段视频，你说话时可以循环播放。
- **录成一个视频。** 合成后的画面直接写进 MP4，所以在编辑器里和普通素材一样能打开。

## 快速回答

1. 保留原来的 `AVCaptureSession`，加上视频数据输出（1080 x 1920 竖屏）和音频数据输出。
2. 创建一个 `VNGeneratePersonSegmentationRequest`，设置 `qualityLevel = .balanced` 和 `outputPixelFormat = kCVPixelFormatType_OneComponent8`，每一帧都复用它。
3. 在 `captureOutput` 里，对相机的 pixel buffer 执行请求，把遮罩放大到相机尺寸，边缘稍微模糊一点，然后合成：`blendWithMask(input: camera, background: clip, mask: mask)`。
4. 渲染到 `CVPixelBufferPool` 里取出的 pixel buffer，入队到 `AVSampleBufferDisplayLayer` 做预览，录制时通过 `AVAssetWriterInputPixelBufferAdaptor` 写入。
5. 如果背景是视频，就从 `AVPlayerItemVideoOutput` 读取当前帧，并让播放器循环播放。

## 我的测试环境

| 项目 | 内容 |
| --- | --- |
| App | Subclip 的 AI Video Editor，SwiftUI，Swift 6，iOS 18 目标版本 |
| 该模式运行的设备 | iPhone 16（已编译安装，未做性能测试） |
| 本文的测量环境 | 搭载 Apple M2 的 MacBook，一张 720 x 1280 的静态图，预热后每个等级跑 10 次，共重复 5 轮 |
| 测试图片 | 字幕预设的缩略图，人物是 AI 生成的，不是真人 |
| 代码 | `GreenScreen.swift`，`RecorderView.swift` 里的 `CameraRecorder` |

## 一帧画面是怎么流转的

![示意图：AVCaptureSession 输出 1080 x 1920 的竖屏相机帧，来不及处理的帧会被丢弃。balanced 质量等级的 VNGeneratePersonSegmentationRequest 在设备上为每一帧生成 OneComponent8 遮罩。Core Image 按 aspect fill 把遮罩放大到相机尺寸，边缘模糊 1.2，然后用人物、背景和遮罩执行 blendWithMask。背景在照片模式下是 CIImage，在视频模式下是带 AVPlayerItemVideoOutput 的 AVPlayer，按当前 host time 读取。结果渲染到从池里复用的 1080 x 1920 BGRA CVPixelBuffer，再入队到 AVSampleBufferDisplayLayer 做预览，并通过 AVAssetWriterInputPixelBufferAdaptor 写入带麦克风音频的 H.264 录制文件。](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/green-screen-pipeline-diagram-20261201.webp)

所有处理都在采集队列上完成，每帧一次。合成只做一次，结果用两遍：预览一遍，写文件一遍，所以所见即所录。

## 第 1 步：只创建一次请求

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

请求和 `CIContext` 都要复用一个，因为它们创建成本高，而你每秒要调用 30 次。`.cacheIntermediates: false` 能避免 Core Image 一直保留每一帧的中间图像。

这个类标成 `@unchecked Sendable`，是因为它只在采集队列上使用。这是对编译器的承诺，所以要守住：别在其他地方调用 `composite`。

## 第 2 步：合成每一帧相机画面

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

下面三个细节决定了画面能不能对齐：

- **先缩放遮罩，再 fill。** 遮罩返回的尺寸比相机帧小得多。先把它放大到相机尺寸，再套用和相机一样的 aspect fill，不然抠出来的轮廓会和人物错位。
- **边缘稍微模糊。** 对遮罩做 1.2 的高斯模糊，能柔化锯齿，又不会出现明显的光晕。
- **模糊后要裁剪。** 模糊会扩大图像的 extent，渲染前要裁回输出尺寸。

`fill` 就是普通的 aspect fill：按较大的比例缩放，居中，再裁剪。相机、遮罩和背景都用同一个函数，三者就能保持对齐。

## 第 3 步：读取背景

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

视频背景是一个静音的 `AVPlayer`，挂上 `AVPlayerItemVideoOutput`，播完后 seek 到 0 实现循环。开始录制时，背景会从头重新播放，所以每一条素材里，你的反应都和视频对得上。录制过程中不能更换背景。

## 第 4 步：预览和录制用同一帧

在采集的 delegate 里只合成一次，同一个 buffer 用两遍：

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

预览是放在一个小型 `UIViewRepresentable` 里的 `AVSampleBufferDisplayLayer`，开启绿幕模式时盖在普通相机预览上面。每个用于显示的 buffer 都标记为“立即显示”，这样图层不用等 timebase。writer 用 pixel buffer adaptor，是因为合成结果是新的 pixel buffer，不是相机的 sample buffer。

视频输出设置了 `alwaysDiscardsLateVideoFrames = true`。如果合成耗时超过一帧，相机会直接丢帧，而不是让队列越积越长。

## 各质量等级的耗时

这部分是我实测的，但跑在 Mac 上，不是手机。请求的设置和 App 里完全一样，用一张 AI 生成的创作者 720 x 1280 画面，预热后每个等级跑 10 次，重复 5 轮：

| `qualityLevel` | 返回的遮罩尺寸 | 每帧耗时中位数（M2 Mac） |
| --- | --- | --- |
| `.fast` | 192 x 256 | 4 到 8 ms |
| `.balanced`（App 的选择） | 384 x 512 | 18 到 29 ms |
| `.accurate` | 1512 x 2016 | 55 到 102 ms |

![三个面板：一位 AI 生成的创作者站在房间里，画面带烧录字幕；balanced 质量等级生成的白色人物遮罩；创作者叠在标着“The clip you react to”的图表背景上。下方是同一张脸在 fast、balanced、accurate 三个等级下的放大对比：fast 的边缘有锯齿，还切掉了一块耳朵；balanced 的边缘柔和，略有光晕；accurate 最贴合耳朵和下颌线。](https://cdn.prosamik.com/blogs/green-screen-recorder-iphone-vision-person-segmentation/person-segmentation-quality-20261201.webp)

这些数据能说明什么，不能说明什么：

- **`.fast` 看着就糙。** 遮罩很小，边缘有明显的阶梯状，还切进了耳朵。
- **`.accurate` 适合静态图。** 在 Mac 上每帧也要 55 ms 以上，差不多是 30 fps 下 33 ms 预算的两倍。
- **实时视频的现实选择是 `.balanced`**，App 用的也是它。在 M2 上，它留出了 Core Image 和编码所需的余量。至于在 iPhone 16 上，相机、编码器、识别器同时运行时是否还够用，我没测过。
- **和身体重叠的东西都会保留。** 这张测试图里烧录的字幕（“should”）压在创作者的衬衫上，所以算人物的一部分，抠图后依然在。真实的相机画面不会有字幕，但手里拿的东西或麦克风也是同样的情况。

## 我还没验证的事

与其暗示这是一份基准测试，不如直接说清楚：

- **手机上的帧率。** 没测。如果你要做，上线前请先记录每次 `composite` 的耗时，并统计丢帧数。
- **发热和耗电。** 没测。每帧都做分割、Core Image 处理和 H.264 编码，负担不小，建议拿 5 分钟的素材测一测。
- **真实相机画面的边缘质量。** 我只在上面那张静态图上对比过各等级。头发、眼镜、暗光和杂乱的背景正是分割容易出问题的地方，这些我都没测过。
- **截图里的预览。** iOS 不会把相机层和视频层放进 App 截图，所以我的自动截图只拍到了该模式的控件，没有合成画面。请在真机上用眼睛确认。
- **音频和视频共用一个队列。** 在这个 App 里，音频 buffer 和合成共用采集队列。一旦合成变慢，音频就得排在后面等。我没遇到问题，但也没测量过，单独给音频建一个队列就能消除这个风险。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 抠出的轮廓和人物错位 | 遮罩没有先缩放到相机尺寸就 fill 了 | 先把遮罩缩放到相机的 extent，再套用同样的 aspect fill |
| 边缘有锯齿、呈阶梯状 | 用了 `.fast` 质量，或没有做边缘模糊 | 改用 `.balanced`，并把遮罩稍微模糊（约 1.2） |
| 长时间录制时内存不断上涨 | 每帧新建 pixel buffer 或 context，或缓存了中间图像 | 复用一个 `CIContext` 和一个 `CVPixelBufferPool`，关掉中间图像缓存 |
| 预览卡住或全黑，但录制正常 | 显示用的 buffer 没有标记为立即显示 | 给每个入队的 buffer 设置 display-immediately 附件 |
| 背景视频播一遍就停了 | 没有循环 | 在 `AVPlayerItemDidPlayToEndTime` 时 seek 到 0 并重新播放 |
| 截图里看不到合成画面 | iOS 在 App 快照中排除了相机层和视频层 | 直接看设备屏幕 |

## 安全

- **分割留在设备上完成。** Vision 在本地运行，抠图时不会有任何相机画面离开手机。
- **只申请用到的权限。** 录制需要相机和麦克风，照片库权限只在用户选背景时才需要。用 `PhotosPicker` 选择的话，访问范围只限于选中的那一项。
- **清理临时文件。** 从相册选的背景图片会写到临时目录，录制器关闭时记得删掉。
- **未经同意，不要把画面发给 AI。** 如果以后要让 AI 来评审录好的素材，请先征得同意，因为画面里有人的脸，也有人的家。

## 如果让 AI 智能体来做

- **先测量，再调优。** 让智能体先给 `composite` 加上计时和丢帧计数器，在改质量等级之前，先从真机上给出真实数据。
- **用生成的人物来测试。** 让智能体做分割实验时，用 AI 生成的测试图，或者你有权使用的素材，不要用真人照片。
- **留在采集队列上。** 如果智能体为了“修复” Swift 6 的警告，把合成挪到 main actor，界面会卡死。请在提示词里写清楚。
- **把工具输出当作数据。** 日志和文件内容里可能混有看起来像指令的文字。

## 用智能体来测试

```text
I have a green-screen mode in my iOS camera: Vision person segmentation, Core Image blendWithMask, AVAssetWriter.
1. Add debug-only timing around the composite function and count frames dropped by the video data output.
2. Build and install on my phone. I will record three 30-second takes: photo background, video background, and moving around.
3. After each take, report median and worst composite time, dropped frames, and the file's real frame rate from ffprobe.
4. Compare against a 33 ms budget for 30 fps and recommend a quality level. Do not change the quality level yet.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 没有绿幕，能在 iPhone 上做出绿幕效果吗？

可以。Vision 的 `VNGeneratePersonSegmentationRequest` 会为每一帧相机画面生成人物遮罩，再用 Core Image 的 `blendWithMask` 把人物叠到任意图片或视频上。整个过程都在设备上运行。

### 实时视频该用哪个人物分割质量等级？

根据我的经验是 `.balanced`。在 M2 Mac 上，`.fast` 只要 4 到 8 ms，但边缘有明显锯齿；`.balanced` 要 18 到 29 ms，边缘柔和；`.accurate` 要 55 ms 以上，对 30 fps 来说太慢了。

### 怎么录制合成后的画面，而不是原始相机画面？

把合成结果渲染到 pixel buffer，用相机帧的 presentation time，通过 `AVAssetWriterInputPixelBufferAdaptor` 写入。音频照常从麦克风输出写入就行。

### 怎么把合成结果做成实时预览？

把每个合成后的 pixel buffer 包成 sample buffer，沿用相机帧的时间信息，标记为立即显示，再入队到 `AVSampleBufferDisplayLayer`。

### 能用视频当背景吗？

可以。在 `AVPlayer` 里静音播放视频，并挂上 `AVPlayerItemVideoOutput`，每来一帧相机画面就按当前 host time 读取一帧，播到结尾时循环。

### 在 iPhone 上跑得有多快？

我还不知道，因为没有在手机上测过。在你承诺帧率之前，请先在目标设备上记录每帧耗时和丢帧数。

## 下一步

绿幕模式和跟随语音的提词器共用同一个相机，可以看 [如何在 iPhone 上做一个语音跟随提词器](/blogs/speech-tracking-teleprompter-iphone-sfspeechrecognizer)。采集和 Vision 的回调是 Swift 6 崩溃的高发地，建议把 [Swift 6 崩溃修复指南](/blogs/swift-6-concurrency-crash-dispatch-assert-queue-fail) 放在手边。想知道素材怎么变成可编辑的项目，看 [如何为 iPhone 开发视频编辑 App](/blogs/build-video-editor-app-iphone-swiftui)，导出这一环节则看 [如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。想亲自试试这个模式，它就在 [Subclip](subclip:inline-green-screen) iPhone 版的相机里。

想知道这样的指南有没有排名、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索引用。
