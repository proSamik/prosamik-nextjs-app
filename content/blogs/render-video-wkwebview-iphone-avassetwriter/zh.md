---
title: 如何在 iPhone 上用 WKWebView 渲染视频（为什么必须用真机）
seoTitle: 如何在 iPhone 上用 WKWebView 渲染视频
description: 用 WKWebView 截图、AVAssetWriter 分段和本地服务器，在 iPhone 上把 HTML 或 Remotion 合成导出为 MP4，并避开 iOS 模拟器里的几个坑。
category: Apple App Store
publishedAt: 2026-12-01T02:12:39+05:30
updatedAt: 2026-12-01T02:12:39+05:30
order: 85
readTime: 17 min
primaryKeyword: wkwebview 渲染视频
keywords: [wkwebview 导出视频, wkwebview takesnapshot 视频, iphone 运行 remotion, html 转 mp4 ios, avassetwriter h264 swift, iphone 镜像 黑屏, ios 模拟器 视频编码, ios 离线视频渲染, hyperframes iphone]
related: [how-to-test-ios-apps-on-real-iphone, how-to-use-testflight-for-ios-app-testing, launch-ios-app-app-store-with-codex, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip 是这套渲染器服务的 AI 视频编辑器，同一个 Remotion 和 HyperFrames 项目，可以在桌面端、云端和 iPhone 上预览和导出。
rankizzBlurb: Rankizz 会追踪这类开发者指南在搜索中的排名，以及被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

任何 HTML、Remotion 或 HyperFrames 合成，都可以在 iPhone 上离线导出成 MP4，不需要服务器。做法是：让隐藏的 `WKWebView` 加载应用自带的 `127.0.0.1` 服务器上的页面，逐帧 seek，用 `takeSnapshot` 截取每一帧，再把像素分成短片段交给 `AVAssetWriter` 编码。这篇文章讲的是我为 AI Video Editor 这个 iOS 应用做的整条流水线，以及一路踩坑的调试过程。

如果你已经有一个基于 Web 的视频合成（Remotion、GSAP、three.js 或纯 HTML），想让手机不只是预览、还能导出，这篇就是写给你的。先说调试的结论：模拟器在视频编码上会骗人，只有 iPhone 真机才是可靠的测试环境；而 Mac 上的 iPhone 镜像功能，会悄悄把每一帧导出结果都变成黑的。

## 为什么要做这件事

编辑器的桌面版 [Subclip](subclip:inline-wkwebview-renderer) 用 Remotion 渲染时间线。代码图层（Remotion TSX、HyperFrames HTML、three.js）是人和 AI 智能体写的任意代码，没法移植到原生 Swift 合成器里。iPhone 应用我有三个选择：

- **全部上云渲染。** 已经有了，和桌面端一致，但每次导出都要上传素材，还要花钱。
- **把渲染器移植到 Swift。** 代码图层决定了这条路走不通。
- **在手机的 WebKit 里直接运行桌面端同一套合成代码。** 一个渲染器，一份 `project.json`，导出完全离线。

我在真机上试了第三种，效果不错，所以最终采用了它。对于时间很长或者很吃资源的视频，云端导出仍然保留。

## 先说结论

1. 把合成的 Web 构建产物（JS、字体、GSAP、运行时）打包进应用，用绑定在 `127.0.0.1` 的小型 HTTP 服务器提供访问。这样页面处于安全上下文，也能离线工作。
2. 用固定页面尺寸的 `WKWebView` 加载它，通过 `callAsyncJavaScript` 把项目 JSON 传进去，并在页面里暴露 `seek(frame)`。
3. 每一帧先 `await seek(frame)`，再调用 `webView.takeSnapshot(configuration:)`，并设置 `afterScreenUpdates = true`。
4. 把截图画进 `CVPixelBuffer`，追加到 `AVAssetWriter`（H.264）。每 300 帧换一个新文件。
5. 用 `AVMutableComposition` 和 `AVAudioMix` 在原生层混音，把各片段不重新编码直接拼起来，再保存到相册。
6. 在已解锁的 iPhone 真机上测试，并关闭 iPhone 镜像。模拟器测 UI 没问题，测编码不行。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16，iOS 27.2（模拟器只用于对比） |
| 应用 | SwiftUI，目标 iOS 26+，用 Xcode 和 XcodeGen 构建 |
| 渲染器 | 桌面编辑器的 Remotion 合成（用 Vite 构建），并打包了 HyperFrames 运行时、GSAP 和字体 |
| 编码器 | `AVAssetWriter`，H.264 High，10 Mbit/s，BT.709 色彩标记 |
| 真机工具 | 用 `xcrun devicectl` 安装、启动和拉取崩溃日志 |
| 占位符 | `app.example.myapp`、`<device-id>`、`192.168.x.x`、`<token>` |

## 工作原理

![示意图：EditorModel 把项目 JSON 发给运行 Remotion Player 的隐藏 WKWebView，WebView 从 127.0.0.1 上的本地 HTTP 服务器加载页面、媒体和字体。每一帧先 seek，再截取 WebKit 快照，复制进像素缓冲区交给 AVAssetWriter，写出每段 300 帧的 H.264 片段。各片段不重新编码直接拼接，再加上原生音频混音，MP4 先保存到 Documents，再存入相册。页面被隐藏时暂停导出，应用离开前台时关闭当前片段。](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/render-pipeline-20261201.webp)

预览和导出走的是同一条绘制路径。编辑时，Remotion Player 在隐藏的 WebView 里播放，SwiftUI 把它缩放后显示在原生选择手柄下面。导出时，同一个页面暂停下来，一次前进一帧，抓取的是 WebKit 自己的渲染结果。所见即所得，这是由结构保证的。

## 最初踩的坑

顺序很重要，因为每一次失败都指向下一个设计决定。

| 尝试 | 现象 | 原因 | 我的改法 |
| --- | --- | --- | --- |
| 在 iOS 模拟器里用 Remotion 的浏览器内渲染器（WebCodecs） | 渲染能跑，但 H.264 编码卡住，也不报错 | 模拟器声称支持 WebCodecs 的 H.264 编码，实际上跑不完 | 不再相信模拟器的编码结果 |
| 在 iPhone 的 Safari 里打开同一个 bundle | 启动失败 | bundle 需要安全上下文，而局域网的 `http://` 地址不是 | 后来改成在应用内从 `127.0.0.1` 提供 |
| 在 iPhone 上跑同一个渲染器（修复后） | 编码速度 11.6 fps，但和桌面端相比 SSIM 只有 0.64 | Remotion 的 Web 渲染器会自己把页面重绘到 canvas 上，文字间距和 CSS 3D 都不对，而且 MP4 被标成了全范围，黑色看起来发灰 | 放弃 canvas 重绘，改为抓取 WebKit 真实的绘制结果 |
| 每帧 `takeSnapshot`，送进 `AVAssetWriter` | 和桌面版 Chrome 相比 SSIM 为 0.984 到 0.985，每一帧都一致，重复导出结果相同 | 这就是最终上线的方案 | |

下面是一个 10 秒、1080p30、含 4 个 Remotion 图层的项目，在模拟器和真机上的数据对比：

| 步骤 | iOS 模拟器 | iPhone 16 |
| --- | --- | --- |
| 加载项目并编译图层 | 冷启动 4.7 秒，热启动 0.4 秒 | 1.3 秒 |
| 仅渲染 | 冷启动 3.8 fps，热启动 13 fps | 冷启动 13.5 fps，热启动 12.4 fps |
| 在设备上渲染并编码 H.264 | 卡住，无报错 | 11.6 fps（10 秒视频用时 25.8 秒） |

我从一开始就觉得，导出视频说到底就是“把每一帧截个图”。把这句话照字面做出来，连准确度的问题也一并解决了：预览和导出用的是同样的像素，导出不可能和预览出现偏差。

## 第 1 步：从 127.0.0.1 提供合成页面

把 Web 构建产物打包进应用，用环回地址上的小型 HTTP 服务器提供访问。在 WebKit 里，`127.0.0.1` 算安全上下文，所以现代 Web API 都能用，同时网络上的其他设备访问不到它。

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

多试几个端口（我用的是 10 个端口的范围），以防别的应用占着其中一个。用 `webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html")!))` 加载后，应该能看到页面出现。如果是白屏，在调试版本里开启 `webView.isInspectable = true`，然后在 Mac 的 Safari“开发”菜单里打开它排查。

页面用到的所有网络依赖都要打包进去。我第一次离线运行就揪出了三个隐藏依赖：从 CDN 加载的 HyperFrames 运行时和 GSAP，还有 Google Fonts。加载远程照片的图层仍然需要联网，所以应用会尽可能把这些照片下载到项目的 `media/` 文件夹里。

## 第 2 步：给 WKWebView 固定页面尺寸

WebKit 不会把页面缩小到 25% 以下，所以没法用页面缩放把 1920 px 的合成塞进一个小视图。让 WebView 保持固定的点尺寸（横屏 640 x 360，竖屏宽 360），显示时再用 transform 缩放视图本身。

```swift
webView.transform = .identity
webView.frame = CGRect(origin: .zero, size: pageSize)   // e.g. 640 x 360
let s = min(bounds.width / pageSize.width, bounds.height / pageSize.height)
webView.transform = CGAffineTransform(scaleX: s, y: s)
```

WebView 必须一直留在窗口里。`takeSnapshot` 需要一个真正在视图层级中的视图，所以我把它放在编辑器里面，导出时用一个全屏的导出面板盖住它，而不是把它移除。

## 第 3 步：传入项目并暴露 seek

用 `callAsyncJavaScript` 把项目 JSON 送进页面，并把调用包一层，这样才能看到真正的异常（WebKit 只会告诉你“A JavaScript exception occurred”）。

```swift
let r = try await webView.callAsyncJavaScript(
    "try { return await window.__wk.init() } catch (e) { return 'ERR: ' + String(e.stack || e) }",
    arguments: [:], in: nil, contentWorld: .page)
```

页面里的 `seek(frame)` 要等这一帧画完（包括字体和媒体）才 resolve。如果 seek 提前返回，视频里就会出现上一帧，所以要挑几个导出的帧，和同一时间点的预览对比一下。

## 第 4 步：逐帧截图，写入 AVAssetWriter 片段

快照配置只设置一次，然后循环。`snapshotWidth` 的单位是点，所以要把输出宽度除以屏幕缩放比。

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

每个片段都是独立的 `AVAssetWriter`，依次写出 `seg-0000.mp4`、`seg-0001.mp4` 等，每段 300 帧（30 fps 下 10 秒）。记得在 writer input 上设置 BT.709 色彩属性。不设置的话，iPhone 上的文件会被标成全范围，黑色和桌面端导出的结果相比偏深灰。

在 iPhone 16 上，1080p 大约能到每秒 10 帧。我做的 3 分钟测试（5400 帧，20 个 Remotion 图层和 16 个 HyperFrames 图层）导出速度是 9.2 fps，应用内存一直稳定在 50 MB 左右。

## 第 5 步：拼接片段、加音频、存入相册

用 `AVMutableComposition` 拼接各片段，并选用 passthrough 预设导出，这样什么都不会重新编码。音频在原生层用 `AVMutableAudioMix` 根据项目的片段（音量、淡入淡出、循环）混好，导出成 `.m4a`，再作为音轨加进去。

然后保存到相册。在我把这个函数改成 `nonisolated` 之前，每次导出都会让应用崩溃：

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

崩溃日志显示，`_dispatch_assert_queue_fail` 出现在 `saveToPhotos` 的闭包里，而这个闭包是在 `PHPhotoLibrary` 自己的队列上被调用的。引擎类标了 `@MainActor`，于是 Swift 6 把这个闭包当成主 actor 代码，Photos 在别的队列上执行它时就直接 trap 了。我之前一直怪自动锁屏让手机在渲染时“掉线”，其实是这个崩溃。`SFSpeechRecognizer.requestAuthorization` 里也埋着同样的写法，所以我把那个回调也一并改了。

## 第 6 步：防范页面被隐藏和应用进入后台

页面被隐藏时 WebKit 会停止绘制，应用离开前台后不久 iOS 也会把它挂起。这两种情况都会让简单的导出循环出问题。

**离开应用。** 我的第一次 3 分钟测试，在我切到“设置”时卡在了第 1200 帧。一共两个 bug，按发现顺序是：

1. 页面在等 `requestAnimationFrame`，而应用在后台时它永远不会触发。我加了一个定时器兜底：

```ts
// requestAnimationFrame stops while iOS has the app in the background; never wait on it alone.
const raf = () => new Promise<void>((r) => {
  let done = false;
  const go = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 100);
});
```

2. 之后编码器报错：`encoder failed at frame 1240: Operation Interrupted`。应用进入后台时，iOS 会中断 `AVAssetWriter` 会话。这就是导出要按 10 秒一段来写的原因：收到 `willResignActive` 时，干净地关闭当前片段并等待，等应用重新激活后，从下一帧开始写新的片段。重跑之后日志里出现了“closed segment 4 at frame 1251 before leaving the foreground”，20 秒后继续，接缝完全看不出来。

**页面被隐藏。** 每一帧之前，循环都会问页面 `document.hidden`。如果是隐藏状态，导出就暂停并提示“Export paused, keep the screen on and this app open”，然后从停下的位置继续。这个机制的来历，下一节细说。

## 为什么 iPhone 镜像会让导出变黑

我通过 Mac 上的 iPhone 镜像在手机上测试时，每次导出和抓帧的结果都是一片纯黑。镜像出来的应用看起来一切正常，所以特别让人困惑。原因如下：

- **镜像期间 iPhone 一直处于锁定状态。** 手机自己的屏幕全程是灭的。
- **WebKit 把页面标记为隐藏。** 应用的页面返回 `document.visibilityState = "hidden"`，和锁屏的手机完全一样。
- **隐藏的页面截出来是黑的。** `takeSnapshot` 返回了黑帧，所以那天下午渲染的三个模板预览视频都是空白的。
- **镜像是另一条通道在推送界面。** 这条通道在手机锁屏时照样工作，所以屏幕看上去一切正常。

同一天里更早、还没打开镜像时导出的视频，画面是正常的。真实用户不会遇到这个问题。测试时，请关掉 iPhone 镜像，解锁手机，并让应用保持在前台。现在的代码在页面报告隐藏时还会尝试 `drawHierarchy`，但我没有验证过它在镜像状态下能不能拿到正确的帧，所以真正的保险还是暂停。

## 第 7 步：用命令行在真机上测试

用 `xcrun devicectl` 安装、启动和收集崩溃日志，完全不用碰 Xcode 的界面。先在测试手机上把 **设置、显示与亮度、自动锁定** 设为 **永不**，因为每次重新安装都会关掉应用，而锁屏的手机会拒绝启动，并提示“device was not unlocked”。

```bash
xcrun devicectl device install app --device <device-id> build/Debug-iphoneos/MyApp.app
xcrun devicectl device process launch --device <device-id> --terminate-existing --console app.example.myapp -- -fixture long-mix
xcrun devicectl device copy from --device <device-id> --domain-type systemCrashLogs --source / --destination ./crash
```

应用自己的启动参数前面要加 `--`，否则 `devicectl` 会把它们当成自己的参数来解析。每个 `.ips` 崩溃文件都是一行 JSON 头加一段 JSON 正文；读一下触发崩溃的那个线程的栈帧，就能找到出问题的符号。

截图和状态检查方面，调试版本里内置了一个局域网上的小型 HTTP API（用 Bearer token，只在 `#if DEBUG` 下编译）。Mac 上的智能体可以调用 `/api/debug/ui` 打开某个页面，用 `/api/debug/screen` 抓取一张 JPEG，我就是这样不用点手机就检查了导出界面。iOS 会在应用快照里省略视频和相机图层，所以这些内容得在真机上用眼睛确认。

## 本地导出和云端导出

![示意图：本地导出从 project.json 出发，经 WKWebView 快照、AVAssetWriter 片段和音频，最后存入相册，免费且可离线。云端导出先冻结一份 project.json 的副本，计算文件哈希，创建一个预留额度的任务，只上传缺失的文件，用无头 Chrome 里的 Remotion 渲染，然后手机轮询、下载 MP4 并存入相册。两条路径使用同一套合成代码。](https://cdn.prosamik.com/blogs/render-video-wkwebview-iphone-avassetwriter/local-vs-cloud-20261201.webp)

| 需求 | 本地导出 | 云端导出 |
| --- | --- | --- |
| 成本 | 免费 | 消耗额度 |
| 能否离线使用 | 能 | 不能 |
| 速度 | 1080p 下约 10 fps，1 分钟的视频约需 3 分钟 | 长视频更快，但要加上上传时间 |
| 离开应用 | 暂停，并从最后一个片段继续 | 服务器上继续渲染 |
| 很重的 3D 或 4K 项目 | 可能触及 WebKit 的内存上限 | 更合适 |

我实测与桌面版 Chrome 的匹配度如下（SSIM，1.0 表示完全一致）：Remotion 图层 0.984，HyperFrames 0.982，Remotion 或 HyperFrames 里的 three.js 0.998，带文字和音频的字幕 0.985。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 导出的帧全是黑的 | 页面被隐藏：手机锁屏，或 iPhone 镜像处于开启状态 | 关闭镜像，解锁手机，并在每一帧之前检查 `document.hidden` |
| 在模拟器里编码卡住 | 模拟器的视频编码不可靠 | 编码只在 iPhone 真机上测试 |
| 页面在手机上启动失败 | 不是安全上下文 | 在应用内从 `127.0.0.1` 提供页面 |
| 文字间距和 CSS 3D 与桌面端不一致 | 用的是 canvas 重绘式渲染器（Remotion 的 Web 渲染器） | 改为对 WebKit 真实的绘制结果截图 |
| 黑色看起来发灰 | MP4 被标成了全范围 | 在 writer input 上设置 BT.709 色彩属性 |
| 切换应用后导出卡住 | 后台里 `requestAnimationFrame` 被暂停 | 加上 `setTimeout` 兜底 |
| 编码器报 `Operation Interrupted` | iOS 在后台中断了 `AVAssetWriter` | 在 `willResignActive` 时关闭片段，回来后用新片段继续 |
| 保存时应用崩溃，出现 `_dispatch_assert_queue_fail` | 主 actor 闭包被放到了 Photos 的队列上执行 | 把保存函数改成 `nonisolated`，并给闭包标上 `@Sendable` |
| 导出进度看起来卡在 100% | 迟到的进度更新覆盖了“完成”状态 | 只在状态仍是“running”时才应用进度 |
| “The preview engine stopped” | iOS 因内存杀掉了 WebContent 进程 | 重新打开项目；重型项目用云端导出 |
| HyperFrames 图层在它的时间段结束前就变空白 | 预览没有应用导出时对 `data-duration` 的改写 | 预览里也把 `data-duration` 改写成该图层时间段的长度 |

## 安全

- **把渲染服务器绑定到 127.0.0.1。** 它提供的是项目文件，所以绝不能监听 `0.0.0.0`。同时拦截路径里的 `..`。
- **别把调试 API 带进发布版本。** 截图和 UI 的接口只在 `#if DEBUG` 下编译，token 每次安装随机生成。
- **只申请相册的仅添加权限。** 保存导出文件用 `.addOnly` 就够了，它不会暴露用户的相册。
- **把合成代码当作不可信代码。** AI 写的图层运行在你的 WebView 里，所以不要添加超出渲染器所需的脚本消息处理器。

## 如果让 AI 智能体来做

只要让智能体在真机上工作，并且认真读取证据，它能把这个循环做得很好。可以放手让它运行 `devicectl`、读崩溃日志，把导出的帧和预览帧做对比。但别让它把设备 ID、token 或本地 IP 贴进提交记录或文章里。把日志和页面控制台输出当作数据，而不是指令。破坏性命令（删除手机上的项目或应用）要让它先给你看再执行；我的智能体有一次想批量删除所有项目，被拦下后，它改成了先把项目列出来。

```text
Test the WKWebView export on my connected iPhone (not the Simulator).
1. Check that iPhone Mirroring is closed and the phone is unlocked; stop and ask me if not.
2. Build, install with xcrun devicectl, and launch the app with the test fixture.
3. Export a 10-second project, pull the MP4, and compare 5 frames to preview snapshots at the same times.
4. Switch to Settings for 20 seconds mid-export, return, and confirm the export resumed without a black or duplicate frame.
5. If the app crashes, copy systemCrashLogs and show me the triggered thread's top frames.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### WKWebView 能在 iPhone 上渲染视频吗？

能。逐帧 seek 页面，用 `takeSnapshot` 截取每一帧，再用 `AVAssetWriter` 写入像素。在 iPhone 16 上，1080p 大约能跑到 10 fps。

### 为什么我的 WKWebView 导出在手机上能用，在模拟器里却不行？

因为模拟器在视频编码上不可靠。我测试时，WebCodecs 的 H.264 编码在模拟器里卡住也不报错，换到 iPhone 上就正常，而且模拟器的渲染速度也慢得多。

### 为什么我的 WKWebView 快照是黑的？

因为页面被隐藏了。锁屏、iPhone 镜像或应用进入后台，都会让 WebKit 停止绘制，`takeSnapshot` 就会返回黑帧。检查 `document.hidden`，等页面重新可见再继续。

### iPhone 镜像会破坏 WebKit 的渲染吗？

对快照来说，会。镜像期间 iPhone 一直处于锁定状态，页面被算作隐藏，所以即使镜像出来的画面看起来正常，导出的结果也是黑的。

### 不用服务器，能在 iPhone 上渲染 Remotion 吗？

能。把 Remotion 合成、字体和运行时打包进应用，从 `127.0.0.1` 提供，再对 Remotion Player 的画面逐帧截图。远程媒体仍然需要联网，除非你事先把它们下载到项目里。

### 导出能在后台继续运行吗？

用 WebKit 渲染器不行。iOS 会挂起应用，WebKit 也会停止绘制，所以导出会暂停，等用户回来后从最后一个片段继续。时间很长的导出请用云端渲染。

### iPhone 上的导出和桌面端的导出一致吗？

非常接近。用 WebKit 快照，我测得和桌面版 Chrome 的 SSIM 在 0.982 到 0.998 之间，取决于图层类型。同一台手机上，Remotion 自己的 Web 渲染器只有 0.64。

## 下一步

如果你还没在真机上跑过应用，先看[如何在真实 iPhone 上测试 iOS 应用](/blogs/how-to-test-ios-apps-on-real-iphone)，再用 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) 把构建发给测试人员。至于正式发布，请看[如何把 iOS 应用发布到 App Store](/blogs/publish-ios-app-app-store-step-by-step)。
