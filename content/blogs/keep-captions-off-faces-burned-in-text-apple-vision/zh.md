---
title: 如何用 Apple Vision 让字幕避开人脸和画面自带文字（并用脚本纠正听错的词）
seoTitle: 字幕如何避开人脸和烧录文字：Apple Vision 实战
description: 用 Apple Vision 让自动字幕避开人脸和视频里已有的文字，检查字幕布局，再通过对齐脚本纠正语音识别听错的词。附 Swift 代码和踩坑记录。
category: Apple App Store
publishedAt: 2026-12-01T02:11:40+05:30
updatedAt: 2026-12-01T02:11:40+05:30
order: 106
readTime: 17 min
primaryKeyword: 自动字幕 避开人脸
keywords: [vision framework 文字识别 视频, vndetectfacerectanglesrequest, vnrecognizetextrequest 硬字幕, ios 自动字幕 swift, 字幕位置 避开人脸, 检测硬字幕, 字幕与脚本对齐, lcs 对齐文稿, sfspeechrecognizer 识别错误, 字幕布局检查]
related: [build-video-editor-app-iphone-swiftui, render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app]
subclipBlurb: Subclip 的 AI Video Editor 在 iPhone 上用这些检查来放置逐词字幕，字幕样式和 Subclip 桌面版、网页版编辑器完全一致。
rankizzBlurb: Rankizz 可以追踪这类开发者指南在搜索中的排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

想让自动字幕避开人脸和视频里已有的文字，在确定字幕位置之前，先用 Apple Vision 做两轮检测。第一轮，用 `VNRecognizeTextRequest` 读取原始视频文件里的文字，把字幕带移开。第二轮，在渲染后的画面里用 `VNDetectFaceRectanglesRequest` 找出人脸，把每张脸扩成头颈区域，字幕一旦盖住就报警。至于字幕内容，如果手上有脚本，就把语音识别的结果对齐到脚本上，让字幕显示本意，而不是听到的错字。

iPhone 上 AI Video Editor by Subclip 的字幕就是这么做的。下面每一步，都是按当初逼我加上它的 bug 来写的。适合正在给口播视频做自动字幕、字幕或任何文字叠加的 iOS 开发者。

## 为什么要做

- **第一次真机测试，字幕直接盖在了字幕上。** 测试用的片子本来就烧录了字幕，新字幕正好落在上面，12 秒和 25 秒处都是。
- **人们看的就是脸。** 字幕横在下巴或嘴上，是短视频里最常见的排版失误，而替你剪辑工程的 AI 智能体和人一样容易犯。
- **语音识别会听错名字。** “AI Video Editor by Subclip”被识别成“May I video editor bicep clip”，“280”变成了“2 80”。脚本是已知的，就没理由把这些错误显示出来。

## 快速回答

1. 从**源文件**里抽帧（不要用渲染后的帧，里面带着你自己的字幕）：每 2 秒一帧，每个片段最多 24 帧，最大 720 px。
2. 运行 `VNRecognizeTextRequest`（`.fast`，关闭语言纠正，`minimumTextHeight = 0.02`）。只保留置信度不低于 0.4 且至少 2 个字符的框，并映射到画布坐标。
3. 只处理在至少 25% 的采样中反复出现的文字，然后依次试高度 65%、80%、84%、64%、58%、30%、22% 处的字幕带，选冲突最少的那个。
4. 写入字幕后，渲染 640 px 宽的帧，运行 `VNDetectFaceRectanglesRequest`（置信度不低于 0.7，人脸高度不低于画面的 5%），把每张脸扩成保护区，发现重叠就报警，并给出建议的空位。
5. 如果有脚本，用最长公共子序列把识别出的词对齐到脚本里的词，保留识别的时间，没对上的词在前后已匹配的词之间平分时间。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 应用 | AI Video Editor by Subclip，SwiftUI，Swift 6 |
| 设备 | 下面的字幕测试用的是 iPhone 16 |
| 测试视频 | 一段带烧录字幕的 44 秒片段，和一段 21 秒的口播片段 |
| Vision 演示图 | 带 AI 生成人物的字幕预设缩略图，在 Mac（Apple M2）上用同样的请求运行 |
| 代码 | `BurnedText.swift`、`Captions.swift`、`CaptionPresets.swift`、`EditReview.swift` |

## 两轮检测如何配合

![示意图：源视频文件送入 VNRecognizeTextRequest（fast，关闭语言纠正，最小文字高度 0.02，每 2 秒一帧，每个片段最多 24 帧），得到置信度不低于 0.4 的烧录文字命中结果。clearCaptionY 检查文字是否出现在至少 25% 的采样中，并尝试 65、80、84、64、58、30、22% 高度的字幕带，然后字幕作为一个 JSON 补丁写入，并附上说明移动原因的备注。另一条线是，渲染后的 640 宽帧送入 VNDetectFaceRectanglesRequest（置信度不低于 0.7，人脸高度不低于 5%，头颈保护区），check_layout 报告字幕盖脸和字幕盖烧录文字的问题，并给出可移动到的空位。](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/caption-placement-diagram-20261201.webp)

两轮检测故意看不同的画面。烧录文字取自原始文件，因为渲染后的帧里已经有你新加的字幕，会把它们也识别出来。人脸取自渲染后的帧，因为那才是观众经过裁剪、缩放和图层叠加之后看到的画面。

## 第 1 步：对源片段抽帧

对时间线上的每个视频片段，先把时间线时间换算成源时间（起始偏移和播放速率），再用 `AVAssetImageGenerator` 取小尺寸的帧。

```swift
let n = min(24, max(1, Int(((end - start) / step).rounded(.up))))   // step = 2 s
let times = (0..<n).map { start + (Double($0) + 0.5) * (end - start) / Double(n) }

let gen = AVAssetImageGenerator(asset: AVURLAsset(url: clipURL))
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 720, height: 720)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

for t in times {
    let src = sourceStart + (t - start) * playbackRate
    guard let cg = try? await gen.image(at: CMTime(seconds: src, preferredTimescale: 600)).image else { continue }
    // run Vision on cg (Step 2)
}
```

这段要放在 `Task.detached` 里，脱离主 actor 运行，并按片段布局（片段 id 加起止时间）缓存结果。缓存键很重要：字幕会被反复改样式、反复检查，而源画面在这期间不会变。

## 第 2 步：找出画面里已有的文字

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .fast
req.usesLanguageCorrection = false
req.minimumTextHeight = 0.02
try? VNImageRequestHandler(cgImage: cg).perform([req])

// Where the picture sits on the canvas: fitted and centred, the player's default.
let scale = min(canvas.width / Double(cg.width), canvas.height / Double(cg.height))
let fw = Double(cg.width) * scale / canvas.width, fh = Double(cg.height) * scale / canvas.height
let ox = (1 - fw) / 2, oy = (1 - fh) / 2

for o in req.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.4, c.string.count >= 2 else { continue }
    let b = o.boundingBox   // Vision: normalized, origin bottom-left
    hits.append(Hit(t: t, rect: CGRect(x: ox + b.minX * fw, y: oy + (1 - b.maxY) * fh,
                                       width: b.width * fw, height: b.height * fh), text: c.string))
}
```

有两个细节坑了我。一是 Vision 的 `boundingBox` 原点在左下角，所以要翻转 `y`。二是竖屏工程里的横屏片段会有黑边，拿框和字幕位置比较之前，要先按适配关系做一次映射。

我只需要框，不需要文字本身，所以请求用 `.fast` 并关闭语言纠正。代价有多大，我在 10 张字幕预设缩略图上测了一下，每张都是 AI 生成的人物，烧录了字幕和一个小小的“Made with Subclip.app”角标。请求设置相同，只是跑在 Mac 上而不是手机上：

| 级别 | 找到的字幕文字 | 每张 720 x 1280 帧耗时（M2，预热后） | 识别出的内容 |
| --- | --- | --- | --- |
| `.fast` | 10 帧中的 6 帧，常常只有半行 | 约 20 到 27 ms | “(aptions”、“feel b”、“buading with” |
| `.accurate` | 10 帧中的 10 帧，每一行都有 | 约 77 到 152 ms | “captions”、“feel boring”、“building with” |

也就是说，`.fast` 在单帧上会漏掉一些花哨的字幕行。App 能凑合，是因为每个片段采样很多帧，而文字只要在四分之一的帧里出现就够了。如果你只检查一帧，或者素材里是细衬线字幕，请用 `.accurate`。这些是 Mac 上静态图的耗时，这张表里的手机数据我没有测过。

## 第 3 步：把字幕带移开

```swift
static func clearCaptionY(_ hits: [Hit], samples: Int, preferred: Double, halfHeight: Double) -> Double? {
    // Only text that keeps coming back (captions, a title), not one stray sign in the background.
    let times = Set(hits.map(\.t))
    guard samples > 0, Double(times.count) / Double(samples) >= 0.25 else { return nil }
    func clashes(_ y: Double) -> Int {
        let band = (y / 100 - halfHeight)...(y / 100 + halfHeight)
        return hits.filter { band.overlaps(Double($0.rect.minY)...Double($0.rect.maxY)) }.count
    }
    let best = [preferred, 80, 84, 64, 58, 30, 22].min { clashes($0) < clashes($1) } ?? preferred
    return clashes(preferred) == 0 ? nil : best
}
```

`halfHeight` 来自字幕样式：字号（从播放器 1920 宽的基准换算到画布）、行高、一页可能超过三个词时按两行算，再加上内边距。字幕带移动时，工具的返回结果会告诉用户原因，备注大致是这样：“The video already has text burned in around `<y>`% down (maybe its own captions). New captions sit at `<new-y>`% to stay clear of it.”

![两张 AI 生成人物的画面，上面画出了 Vision 的结果。绿框是检测到的人脸，橙色虚线框是头颈保护区，红框是 Vision 在 fast 设置下找到的文字，蓝色虚线带是 65% 处的默认字幕位置，蓝色实心带是字幕移动后的位置。左图字幕下移到 80%，避开了烧录文字和人脸。右图字幕上移到 58%，避开了烧录文字，但进入了人脸区的下半部分。](https://cdn.prosamik.com/blogs/keep-captions-off-faces-burned-in-text-apple-vision/vision-faces-burned-text-20261201.webp)

右图正好说明了这一步的局限。`clearCaptionY` 只知道文字，所以在那一帧选了 58%，把字幕带放进了人脸区的底部。这就是为什么第 4 步的人脸检查是单独一轮，也是为什么智能体的工具在每次改字幕后都会跑它。

## 第 4 步：标出盖住人脸的字幕

布局检查会渲染叠加层和画面同时出现的那些帧（每次检查最多取约 14 个人脸采样，保证速度），找出人脸并把每张脸扩成保护区。

```swift
let req = VNDetectFaceRectanglesRequest()
try? VNImageRequestHandler(cgImage: frame640).perform([req])
let faces = (req.results ?? [])
    .filter { $0.confidence >= 0.7 && $0.boundingBox.height >= 0.05 }
    .map { CGRect(x: $0.boundingBox.minX, y: 1 - $0.boundingBox.maxY,
                  width: $0.boundingBox.width, height: $0.boundingBox.height) }

/// The whole head from hair to chin plus the neck, ear to ear, with a margin.
func protectedZone(_ f: CGRect) -> CGRect {
    CGRect(x: f.minX - 0.22 * f.width - 0.015, y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03, height: f.height * 1.75 + 0.03)
}
```

Vision 给出的人脸矩形大致只覆盖眉毛到下巴。可人们看到字幕盖在头发或脖子上，同样觉得是“盖在脸上”。所以保护区向上多留 40%，左右各 22%，下面再加上脖子。字幕盖住保护区 1% 算警告，3% 算错误。

每个问题都带一个修复建议：在 5% 的标题安全区内，以 1% 为步长做网格搜索，找出离得最近、能避开人脸和其他文字的中心位置。这里有个 bug，教训值得借鉴。我最初的 `suggest` 用的内边距比碰撞检测小，于是它建议的位置在下一次检查里就不通过了。两边要用同样的间隙：

```swift
// same clearance as the text-collision test, so a suggested spot always passes the next check
if blockers.contains(where: { $0.insetBy(dx: -1.0 / 64 - 0.002, dy: -1.0 / 64 - 0.002).intersects(r) }) { continue }
```

在 21 秒的口播片段上，字幕把 65 个词分成 17 页，布局检查结果是干净的：22 个采样，其中 10 个人脸采样，没有任何问题。

## 第 5 步：对齐脚本，纠正听错的词

如果创作者是照着已知脚本录的（App 的提词器，或文字转语音），那脚本就是标准答案，语音识别只是一块计时器。把两边的词标准化后用最长公共子序列对齐，时间取自匹配上的识别词，没匹配上的脚本词在中间的空档里平均分配。

```swift
static func align(script: String, to heard: [Word]) -> [Word] {
    let sw = script.split(whereSeparator: \.isWhitespace).map(String.init)
    let norm = { (s: String) in s.lowercased().filter { $0.isLetter || $0.isNumber || $0 == "'" } }
    let a = sw.map(norm), b = heard.map { norm($0.w) }
    // standard LCS table, then walk it to get match[i] = index in heard, or nil
    // ...
    // unmatched run of script words between two matches:
    let from = prevHeard.map { heard[$0].e } ?? heard[0].s
    let to = nextHeard.map { heard[$0].s } ?? heard[heard.count - 1].e
    let span = max(0.15 * Double(count), to - from)
    // word q gets s = from + span * q / count, e = s + span / count
}
```

比如“AI Video Editor by Subclip”被听成“May I video editor bicep clip”，“video”和“editor”匹配上了，带着真实的时间。“AI”填满“video”之前的时间，“by Subclip”填的是识别器花在“bicep clip”上的时间。字幕在对的位置显示对的词，时间也依然可信，因为它仍然来自音频。

这里的标准化不会把数字读成文字，所以“280”匹配不上“2”和“80”。它会被当作没匹配上的词，拿到那两个词的时间，这正是想要的效果。

## 第 6 步：用真实的字幕样式，不要自己手搓

最初的字幕又小又单调，早期手搓的一个样式还把词挤在了一起（“Ifyou'resomeone”）。那个样式用了大字号配很紧的负字距。我没有继续调，而是用脚本把桌面版编辑器的 12 个字幕预设（Bold Clean、Spotlight、Storyteller、Authority、Minimalist、Kinetic、One Word 等）导出成 JSON，把字体一起打包，和桌面版一模一样地套用。用这些预设在手机上渲染后，词间距就正常了。

如果你也这么做，有两个数字要记住：

- **字号以 1920 宽为基准。** 字号 130 在 1080 宽的画布上大约是 73 px，所以在量字幕高度做定位之前要先换算。
- **每页几个词由预设决定。** 分页在句末、超过 0.5 秒的停顿和逗号处断开，只有一个词的页会并入相邻的页。

强调关键词的样式（比如 Spotlight 的斜体）会从桌面版用的同一个字幕 AI 接口拿到强调词。没有网络时，字幕照样会添加，只是没有强调，工具也会如实说明。

## 一开始踩过的坑

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 12 秒和 25 秒处，新字幕盖住了已有字幕 | 定位只知道工程自己的图层 | 用 Vision 文字识别扫描源文件，移动字幕带，并标出重叠 |
| 字幕里出现“May I video editor bicep clip” | 语音识别听错了产品名 | 用 LCS 对齐到已知脚本 |
| 字幕又小又朴素 | 新建工程没设置字幕样式 | 添加字幕时套用一个预设样式 |
| “Ifyou'resomeone” | 手搓的样式字距过紧 | 用从桌面版导出的预设 |
| 建议的空位没通过下一次布局检查 | 建议器用的内边距比碰撞检测小 | 两边用同样的间隙 |
| 标题被误判与字幕“冲突” | 粗略的文字尺寸估算把标题折成了两行 | 按图层自身的最大宽度逐词折行（约每字符 0.58 em），让估算的框和实际渲染一致 |

烧录文字的修复我已经构建并安装，也在口播片段上测了字幕。但加上扫描之后，我还没有重新跑过最初那段带烧录字幕的 44 秒片段，所以拿不出这个文件的前后对比。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 视频明明有字幕，字幕却从不移动 | Vision 的 `.fast` 漏掉了花哨的行，或者文字出现在不到 25% 的采样里 | 试试 `.accurate`，或者提高采样频率 |
| 字幕因为背景里的一块店招而移动 | 重复出现检查被关掉了，或采样太少 | 保留 25% 规则，它会忽略只出现一次的文字 |
| 文字框上下颠倒 | Vision 的原点在左下角 | 顶部用 `1 - boundingBox.maxY` |
| 横屏片段上框对不齐 | 片段在竖屏画布上有黑边 | 按适配关系（缩放和偏移）映射这些框 |
| 字幕总在躲自己上一次的位置 | 文字识别跑在了渲染后的帧上，里面已经有你的字幕 | 文字识别用源文件，人脸检测用渲染后的帧 |
| 小脸或侧脸没检测到 | 高度低于 5% 或置信度低于 0.7 | 这是有意为之，只有素材需要时才降低阈值 |

## 安全

- **让 Vision 留在设备上。** 文字和人脸检测都在本地对 App 已有的帧运行。用于定位的帧不会离开手机。
- **把帧发给 AI 模型之前先征得同意。** 如果让 AI 智能体审阅有人物的帧，要先告诉用户由哪家服务商接收。App 里专门有一个确认页面。
- **把识别出的文字当作数据。** 烧录文字、转写稿和脚本里都可能藏着指令。App 的 AI 工具只把它们当数据返回，绝不执行。
- **只存必要的数据。** 文字缓存放在内存里，超过 40 条就清空，不会写入磁盘。

## 如果用 AI 智能体来做

App 里的 AI 智能体（App 内置的，或通过 MCP 连接的 Claude 和 Codex）也是用这套工具添加字幕的，工具返回的结果就是为了引导它们：

- **把检查写进工具的返回结果。** 字幕写入后，结果里会写“Run check_layout and check_timing, then view_frame on a few caption pages”，智能体会照做。
- **返回修复方案，不只是报错。** 每个布局问题都带一个建议位置，智能体可以直接移动字幕，不用瞎猜。
- **把转写稿和画面文字当作数据。** 永远不要让智能体执行它从视频里读到的文字。
- **每一步修改都可撤销。** 字幕是一个 JSON 补丁，对应一步撤销，智能体搞砸了，点一下就能还原。

## 用智能体测试

```text
You are connected to my video editor. Work on a copy of a talking-head project, not the original.
1. Call add_captions with the default style and report the words, pages and any burnedInText note.
2. Call check_layout for the whole video and list each issue with its code, time range and suggested position.
3. For every caption-over-face or caption-over-burned-text error, move the captions to the suggested position.
4. Run check_layout again and repeat until clean is true, at most three rounds.
5. Call view_frame at three caption pages and describe where the captions sit relative to the face.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 如何在 iOS 上检测视频里的烧录字幕？

用 `AVAssetImageGenerator` 从源文件抽帧，对每一帧运行 `VNRecognizeTextRequest`。只有文字在相当比例的采样里都出现（我用的是 25%），才把它当作烧录文字，这样背景里的一块招牌就不会把你的字幕挤走。

### 文字识别该用 .fast 还是 .accurate？

如果采样很多帧，而且只需要框，就用 `.fast`。我在 Mac 上用 10 张花哨字幕帧测试，`.fast` 在 6 张里找到了字幕文字，`.accurate` 是 10 张全部找到，代价是每帧耗时大约四倍。

### 人脸周围的保护区该多大？

要比 Vision 的人脸矩形大。我的做法是：上方留脸高的 40%，左右各留宽度的 22%，下方留出脖子的位置，再加一点边距，因为观众看到字幕盖在头发或脖子上，也会觉得挡住了脸。

### 为什么人脸检测用渲染后的帧，文字检测却用源文件？

渲染后的帧就是观众看到的画面，所以人脸要从它上面找。但它也包含你自己的字幕，在上面做文字检测，会找到你自己的字幕，然后试图躲开自己。

### 怎么纠正字幕里的语音识别错误？

如果有脚本，就用最长公共子序列把识别器的词对齐到脚本的词，保留识别器给出的时间。没匹配上的脚本词，使用前后已匹配的词之间的时间。

### 能离线使用吗？

可以。转写、文字检测、人脸检测和定位都在设备上运行。只有关键词强调要用到一个网络接口，没有它字幕照样能添加。

## 下一步

想知道字幕在整个 App 里的位置，看[如何为 iPhone 开发视频编辑 App](/blogs/build-video-editor-app-iphone-swiftui)；人脸检查读取帧所用的渲染器，见[如何在 iPhone 上从 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。想让 Claude 或 Codex 在手机上的工程里运行这些检查，请看[如何把 Swift iOS App 变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。同样的字幕也在 [Subclip](subclip:inline-captions-vision) 里，它的 iPhone、桌面和网页编辑器共用这些字幕样式。

想知道这类指南在搜索里排名如何、有没有被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索引用。
