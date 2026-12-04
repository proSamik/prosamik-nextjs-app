---
title: 如何开发 iPhone 视频剪辑 App：AI Video Editor by Subclip 的架构解析
seoTitle: iPhone 视频剪辑 App 怎么开发：SwiftUI 架构详解
description: 用 SwiftUI 开发 iPhone 视频剪辑 App 的完整架构：共享 project.json、JSON Patch 撤销、WKWebView 里的 Remotion 渲染、字幕、导出、同步和 AI Agent。
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: iphone 视频剪辑 app 开发
keywords: [ios 视频剪辑 app 开发, swiftui 视频编辑器, ios 视频编辑器架构, json patch 撤销重做 swift, iphone 上运行 remotion, wkwebview 视频渲染, ios 字幕 vision, ai 视频剪辑 app, xcodegen swiftui, 视频剪辑 mcp server]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip 是这款 iPhone App 所属的 AI 视频剪辑工具，在手机上开始的项目，到桌面端、网页端和云端打开，图层、字幕和动态图形都原样保留。
rankizzBlurb: Rankizz 用来追踪这类开发者指南在搜索中的排名和被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

做一个像样的 iPhone 视频编辑器，不必用 Swift 自己写视频合成器。窍门有三条：只保留一份所有平台共用的项目文档；每次修改都变成一个小的、可撤销的 JSON patch；手机上画每一帧，用的是和桌面端同一个渲染器。这篇文章讲的是我在 2026 年 11 月下旬做的 iOS App「AI Video Editor by Subclip」的架构，包括经得起考验的决定，以及让我学到东西的 bug。

写给想上线编辑器（视频、设计、幻灯片，只要带时间线都算）的 iOS 开发者，而且这个编辑器还得能在桌面端和网页端打开，能让 AI Agent 安全地编辑。这是一篇总览文章：更深入的部分（渲染、MCP 服务器、自带密钥的 Agent、登录）各有单独的文章，讲到时会放上链接。

![AI Video Editor by Subclip 在 iPhone 上的四个界面：带快捷操作、提示词输入框和最近项目的首页；项目网格；列出 subclip.app 上 281 个动态图形模板的模板页；以及包含外观、AI 提供商和 MCP Server 的设置页。个人视频缩略图已做模糊处理。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## 为什么这样设计

[Subclip](subclip:inline-ios-architecture) 已经有桌面编辑器（Electron）、网页应用和云端渲染器。这三者读的是同一个 `project.json`，用同一个 Remotion 合成来渲染。iPhone App 要做的是加入这个体系，而不是另起炉灶。

- **项目必须能在设备之间流转。** 在手机上开始的项目，到桌面端打开，图层、字幕和图形都得一样。
- **代码图层无法移植。** Remotion 的 TSX、HyperFrames 的 HTML、three.js 图层，都是人和 AI Agent 写的代码。原生 Swift 合成器画不了任意代码。
- **AI Agent 编辑的是项目，不是像素。** Agent（App 内的，或者电脑上的 Claude 和 Codex）需要一份能读、能打补丁的文档，而且撤销要永远管用。
- **手机要能离线工作。** 在手机上预览和导出，不用上传，也不花钱。云端只是长视频的备选。

我最初的问题是，能不能把合成“转成 Swift，后端保持不变”。测试之后的答案是：合成原样保留，让 Swift 成为现有 JSON 的客户端，而不是再造一套 schema。

## 快速回答

1. 把共享的项目文件（`project.json`）作为唯一的数据来源。在 Swift 里把它解析成保持键顺序的 JSON 类型，不要映射成 Swift 结构体，那样你得一直手动保持同步。
2. 无论是手指操作、App 内 AI 还是 MCP，每一次编辑都表示为 RFC 6902 的 JSON Patch 操作。应用时记录下精确的逆操作，撤销就变成“应用逆操作”。
3. 把桌面端的 Web 渲染器打包进 App，在隐藏的 `WKWebView` 里运行，通过 `127.0.0.1` 提供服务。画布叠加层、时间线和弹出面板由 SwiftUI 原生绘制在上面。
4. 导出时逐帧跳转页面，截取快照，用 `AVAssetWriter` 写成 H.264。重型项目再提供云端渲染。
5. 凡是需要账号的功能（额度、模板、字幕关键词、同步、Subclip AI），都放在同一个 Web API 后面。转写、人脸检测和文字检测则留在设备上。
6. 把同一套编辑工具同时开放给 App 内 AI 和 MCP 服务器，所有 Agent 就走同一条代码路径来编辑。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16，iOS 27.2（仅在模拟器上检查 UI） |
| App | SwiftUI，Swift 6，部署目标 iOS 18，`Sources/` 约 14,000 行 |
| 项目生成 | XcodeGen（`project.yml`），不手动改已提交的 `.xcodeproj` |
| 依赖包 | 本地的 `SubclipComposition` 包、Better Auth（Swift）、RevenueCat、PostHog、ZIPFoundation |
| 渲染器 | 桌面编辑器的 Remotion 合成，用 Vite 构建到 `SubclipComposition/wk/build/web` |
| 服务端 | subclip.app（Next.js + Better Auth），上传用 Cloudflare R2 |
| 占位符 | `app.example.myapp`、`192.168.x.x`、`<token>`、`<project-id>` |

## 一张图看懂架构

![示意图：在 iPhone 上，SwiftUI 界面把编辑发给 EditorModel，EditorModel 持有 project.json 和带精确撤销、重做的 RFC 6902 补丁。EditorModel 把每份新文档交给 WebEngine，它是运行 Remotion Player 的隐藏 WKWebView，从 127.0.0.1 上的本地 HTTP 服务器加载打包好的桌面渲染器、媒体和字体。本地导出把同样的像素截成 H.264 分段。账号服务与 subclip.app API 和 Cloudflare R2 通信，AI 只在用户使用自己的密钥时才与 OpenRouter 通信，端口 48081 上带 MCP 的 Agent API 则与同一 Wi-Fi 下电脑上的 AI 应用通信。同一份 project.json 可以在桌面编辑器、网页应用和云端渲染器中打开。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

代码按职责拆分，每个文件夹只有一个负责方：

| 文件夹 | 内容 |
| --- | --- |
| `UI/` | 首页、编辑器、画布叠加层、时间线、工具栏、面板、导出页、录制器 |
| `Store/` | `EditorModel`（文档加撤销）、`ProjectStore`、云端渲染、通行证、模板、同步 |
| `Engine/` | `WebEngine`（隐藏的 `WKWebView` 加 Remotion Player）和本地 `HTTPServer` |
| `AI/` | Agent 循环和工具、字幕、烧录文字检测、转写、编辑评审、项目笔记 |
| `Agent/` | 局域网上的 REST API 和 MCP 端点，端口 48081，Bearer token |
| `Auth/` | 通过 Better Auth 登录 subclip.app |

### 生成 Xcode 项目

我让 Xcode 项目由 `project.yml` 生成，这样 Agent 和人改的都是一份简短的 YAML，而不是 `.pbxproj`。渲染器的构建产物和资源包（字体、GSAP、字幕预设）作为文件夹资源放进去。

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

每次改完 YAML，都要运行 `xcodegen generate`，一两秒内项目就会重新生成。如果构建成功，但 Xcode 编辑器里仍然显示 `No such module 'BetterAuth'`，那是代码索引的问题，和构建无关，等包解析完就会消失。

## 第 1 步：让各平台共用一份项目文档

用一个能保留键顺序和未知字段的 JSON 类型来读取 `project.json`。桌面端没有强制的 schema，而且字段会随时间增加。Swift 结构体会悄悄丢掉它不认识的内容，下次在桌面端打开就丢数据了。

文档由一个信封（id、名称、revision、时间戳）和 `editorState` 组成，每种图层对应一条 lane：`mediaData`、`customTextData`、`subtitleData`（字幕）、`remotionLayerData`、`hyperframeLayerData`、`threeDLayerData`、`elementData`、`audioData`。媒体文件放在它旁边，通过 `projectRelativePath` 引用，大的值则挪到 `data/<sha256>.json` 旁路文件里。

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

项目存放在 App 沙盒里（`Documents/Projects/<id>/`）。导入同步或共享的项目，下载的是一份副本，不会动用户其他设备上的任何东西。

## 第 2 步：让每次编辑都成为带逆操作的 JSON patch

这是我最先会再做一遍的决定。每次修改，不管是画布上的拖动、App 内 AI 的工具调用，还是 Claude Code 发来的 MCP 调用，都会变成一组 RFC 6902 操作。`EditorModel.apply` 会在应用之前读取旧值，构造出精确的逆操作，再把两者一起压入撤销栈。

![示意图：手指手势、App 内 AI 的工具调用和 MCP Agent 都会生成一个 JSON Patch，例如把 /editorState/customTextData/items/0/style/fontSize 替换为 72。EditorModel.apply 读取旧值并构造精确的逆操作，应用这些操作，递增 revision 并标记来源，把正向操作、逆操作和摘要压入撤销栈并清空重做栈，然后发布变更。变更会分发到 400 ms 后的保存、给 WebEngine 的新文档，以及 Agent 可以等待的事件。撤销应用逆操作，重做再次应用正向操作；实时手势会把许多小 patch 合并成一个撤销步骤。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

之后 `apply` 会给文档盖章（`revision + 1`、`updatedAt`，以及取值为 `manual` 或 `agent` 的 `lastEditSource`），清空重做栈，往活动流里加一条记录，并在最后一次修改 400 ms 后安排保存。撤销弹出一步并应用它的逆操作，重做则再次应用正向列表。

在手机上跑通，靠的是两个细节：

- **实时手势要合并。** 拖动或捏合会发出几十个小 patch，让画面跟着手指走。`beginCoalescing()` 在手指按下时在撤销栈上做个标记，`endCoalescing(summary:)` 再把这之后的内容合并成一步。一次拖动，一次撤销。
- **Agent 白得一个撤销。** AI 的编辑只是来源为 `agent` 的普通一步，所以 AI 运行结束后的结果卡片可以列出改了什么并一键撤销，用户撤销 Agent 的改动，用的也是撤销自己改动的那个按钮。

校验也在同一个地方。patch 指向一个不存在的路径，会在任何东西被改动之前就抛出错误，Agent 看到的正是这个错误，也能据此自行修正。

## 第 3 步：在 WebKit 里用桌面端自己的合成来渲染

手机上的每一帧，都由桌面端的 Remotion 合成绘制，用 Vite 构建后打包进 App。它跑在一个隐藏的 `WKWebView` 里，由 `127.0.0.1` 上的一个小型 HTTP 服务器提供，这样页面就成了安全上下文，也能离线运行。SwiftUI 画布把页面缩放后显示出来，选中边框和手势则在上面用原生方式绘制。

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

这里要用节流（throttle），不要用防抖（debounce）。防抖会等手指停下才触发，在画布上拖动时画面就不会跟着重绘。

所以，桌面端新增的图层类型，只要重新构建渲染器包，在手机上马上就能用。这也是为什么这个包占了 App 大约 51 MB。完整的流水线（页面大小限制、等字体加载完的 seek、快照循环）见[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。

在 iPhone 16 上和桌面版 Chrome 对比，用导出帧的 SSIM 来衡量：

| 内容 | 匹配度 |
| --- | --- |
| Remotion 图层，远程媒体存到本地 | 0.984 |
| HyperFrames 图层 | 0.982 |
| Remotion 或 HyperFrames 里的 three.js | 0.998 |
| 字幕、文字和音频 | 0.985 |
| 3 分钟导出，中途把 App 切到后台 | 全部 5,400 帧，内存约 50 MB |

## 第 4 步：遵守移动端编辑器的交互规则

桌面编辑器是面板加检查器，放到手机上行不通。所以我参考了 Instagram Edits 和剪映（CapCut）的交互模型，把它写成规则，每个界面都对照检查：

- **先选中，再工具，再面板。** 点时间线上的片段只是选中它：画布上出现边框，底栏切换成该图层的工具。点一个工具，才会弹出底部面板。点片段不会直接打开面板。
- **没有角上的拖拽手柄。** 拖动来移动，捏合来缩放，点已选中的文字就地输入。手机上大家习惯双指缩放，手柄只会碍事。
- **播放头固定在中间。** 时间线在固定的播放头下面滚动。横向滚动绝不能让播放头上下移动；轨道用图标作标签，缩放用滑块，关键帧、曲线、撤销和重做放在同一排控件里。
- **默认 9:16。** 新项目默认竖屏，媒体自动适配并居中，画布菜单（分辨率、帧率、画幅比例）在右上角。
- **聊天栏要小。** 提供商和模型在提示词栏里只显示一个图标，点一下才展开选项，输入框因此能保持宽度。

![iPhone 上打开 HyperFrames 项目的编辑器：顶部是画布，下面是带固定播放头的时间线（Text 和 Motion 轨道）、AI 提示词栏和底部工具栏；旁边是字幕面板，列出桌面端的字幕样式 Bold、Spotlight、Storyteller、Authority、Composite 和 Minimalist，以及“应用样式”按钮。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

对代码图层，画布上的编辑还会再深入一层。双击 Remotion 或 HyperFrames 图层进入其中，点一下选中里面的元素，再拖动或修改它的文字。手机保存这些编辑的方式和桌面端完全一样（Remotion 图层用 `elementEdits`，HyperFrames 的 HTML 用 `data-subclip-element-edits` 样式块），所以来回切换也不会丢。

## 第 5 步：加上和桌面端一致的字幕

字幕用的是桌面端自己的样式，而不是手机专用的一套。一个脚本把桌面端的预设导出成 JSON，把每个预设合并到桌面端默认样式上，App 再打包这个文件。

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

流水线的其余部分：

1. **在设备上转写。** 用 Apple Speech 逐词转写，按片段缓存。
2. **挑出关键词。** 调用 Web API（`POST /api/dynamic-captions/intelligence`），就是桌面端用的那个字幕 AI，所以 Spotlight 这类样式可以把重点词变成斜体。
3. **按页拆分词语。** 按每种样式每页的词数来分，避免出现孤零零的单个词。
4. **避开视频里已有的文字。** 放字幕之前，Apple Vision 会读取片段源文件里的文字，字幕会移开避让。

最后一步源自一个真实的 bug，下面会讲。Vision 只在原始文件上运行，不碰渲染后的画面，因为渲染后的画面里已经有你自己的字幕了。

## 第 6 步：从网上实时加载动态模板

模板页和动效面板直接从网站读取模板列表：公开的搜索接口提供名称、引擎、分类和简介，模板的代码则在添加到项目时，从需要登录的接口获取。

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

原因很实际：我当时在想，每新增一个模板，是不是都得发一次 App 更新。用实时列表就不用。网站上发布的模板，App 下次加载列表时就会出现。

## 第 7 步：加一个提词器录制功能

录制器用 `AVCaptureSession` 和 `AVAssetWriter` 把摄像头和麦克风写成 MP4，同时把同一路音频送给实时语音识别，所以提词器是跟着说话人说的内容滚动，而不是按固定速度。

- **每行都很短。** 脚本按句子拆分，长句会切成每块最多九个词、长度均衡的片段。
- **提示不会被朗读。** `[square brackets]` 里的文字（“[smile]”“[pause, look at camera]”）只显示给说话人，不会拿去匹配语音，也不会让句子结束。
- **脚本也是工具。** AI 和 MCP Agent 用同样的工具就能列出、编写、重命名和启用脚本，所以“帮我写一段 30 秒的脚本放到提词器上”这种话是行得通的。

还有绿幕模式，录制时在你身后放一张准备好的图片或一段视频，类似 Edits 和 Snapchat 里的创作者模式。

## 第 8 步：本地导出免费，云端导出用额度

两种导出，各对应一种取舍：

| | 在这台 iPhone 上 | 在云端 |
| --- | --- | --- |
| 费用 | 免费 | Subclip 额度，开始前由服务器估算 |
| 方式 | Seek、WebKit 快照、`AVAssetWriter` 以 10 秒一段写入 H.264、原生混音 | 冻结一份项目副本，只上传缺少的文件，在与桌面端相同的服务上渲染 |
| 速度 | iPhone 16 上 1080p 约 10 fps | 长视频或 4K 更快，手机可以去做别的事 |
| 限制 | 长 4K 视频较慢，特别重的项目会遇到 WebKit 内存限制 | 需要联网，远程媒体必须是公开 URL |

云端上传是按内容寻址的。App 先给每个文件算哈希（SHA-256，90 MB 以内的文件再加 MD5），创建任务（这一步会冻结预估额度），只上传服务端还没有的文件（单次 PUT，或每块 32 MB 的分片上传），然后启动渲染并轮询。渲染成功按实际消耗扣费，取消按已用时间扣费，失败则不扣费。

## 第 9 步：用 RevenueCat 卖通行证，额度放在服务端

通行证是一次性购买（7 天、15 天、30 天和终身），通过 RevenueCat 销售，把 Better Auth 的用户 id 当作 RevenueCat 的 app user id。RevenueCat 发放通行证额度，服务端的 webhook 把它们转成 Subclip AI 额度，余额只以服务端为准，App 只负责读取。

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

定价的规则是：每个通行证的定价，都要保证买家把额度全用完也不亏本。下面用示例数字来算（不是我的真实价格）。假设每个额度要花你 $0.02 的 AI 成本，扣掉苹果抽成和其他费用后，你大约能留下 App Store 售价的 60%。一个 $6、250 额度的通行证过不了这关：你到手 $3.60，但全部用完要花 $5.00 的 AI 成本，每个重度用户都亏 $1.40。改成每美元 15 个额度，即使全部用完，也大约还有 30% 的利润：

| 通行证（示例） | 价格 | 额度 | 你到手（60%） | 用完时的 AI 成本 | 利润 |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15-Day | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30-Day | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Lifetime | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

代入你自己的单额度成本和到手比例：利润 = 0.6 × 价格 − 单额度成本 × 额度数。

数学就是为这个用的。SDK 这一侧的内容，见 [RevenueCat 和 Swift 指南](/blogs/revenuecat-swift-in-app-subscriptions)。

## 第 10 步：把项目同步到网页账号

同步会把项目上传到用户的账号，这样它就能出现在桌面编辑器的“已同步项目”里，也能在其他设备上打开。格式与桌面端完全一致：

1. **打包成 format-2 包。** 1 MB 及以上的文件不放进 zip，而是按 SHA-256 列在 `cloud-blobs.json` 里；其余内容（项目 JSON、小的旁路文件）放进 zip。
2. **问服务器还缺什么。** 带着 blob 列表调用 `POST /api/shared-projects`，返回它缺少的上传项，所以再次同步只会发送有变化的部分。
3. **分片上传。** 传到预签名的 R2 URL，每片 16 MB，最后带着各片的 ETag 调用 `complete`。
4. **记住这个链接。** 把它连同 revision id 存在项目文件夹里的一个点文件中（不会被打包），下一次同步就成了同一个线上项目的新 revision。

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

这个主机检查是一道便宜的保险：不管 API 返回什么，App 只会把项目文件 PUT 到它预期的存储主机上。同步需要订阅方案或通行证，AI 也能执行同步（`sync_project`），规则是在把任何内容设为公开之前，先问用户。

## 第 11 步：让 AI Agent 通过同一套工具编辑

AI 编辑项目有三种方式，调用的都是同一份 Swift 工具代码：

- **Subclip AI**，按额度计费：服务器运行模型，手机运行工具。
- **你自己的 OpenRouter 密钥**：整个循环都在手机上跑。这部分见[如何给 iOS App 加一个自带密钥的 AI Agent](/blogs/byok-openrouter-ai-agent-ios-app)。
- **MCP Server**，免费：App 在 `http://<phone-ip>:48081/mcp` 提供带 Bearer token 的 MCP，同一 Wi-Fi 下的 Claude Code、Codex、Cursor 或 Grok 就能编辑当前打开的项目。这部分见[如何把 Swift iOS App 变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。

大约 40 个工具覆盖了读取（大纲、图层 JSON、作为图片的帧、联系表、转写、分镜）、编辑（文字、字幕、关键帧、时间、动态图形、原始 patch）和检查（人脸上的布局、时间、文字 lint、代码校验、带评分的自我评审）。每个项目会把视频摘要、导演简报和会话摘要，存在与桌面端相同的文件里，下一个 Agent 就能接着上一个停下的地方继续。

## 最先踩的坑

这些是改变了设计的 bug，按我遇到的顺序排列。

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| iPhone 上用 Remotion 自带的 Web 渲染器，和桌面端的 SSIM 只有 0.64：文字间距不对、3D 发扁、黑色发灰 | 它用自己的代码把页面重绘到 canvas 里，而且 MP4 被标成了 full range | 每帧用 `takeSnapshot` 抓取 WebKit 真正的绘制结果。预览和导出变成同样的像素，达到 0.984 |
| 预览里，一个 5 秒时段的 HyperFrames 图表在 3.6 秒后变成空白，而云端导出会定格在最后一帧 | HyperFrames 的场景按 `data-duration` 自己控制节奏。导出会把它改写成图层时段的长度，实时预览没改 | 预览也做同样的改写，并定格最后一帧。桌面端预览多半也有同样的 bug |
| 导出的每一帧和模板预览全是黑的，但 App 在 iPhone 镜像里看起来一切正常 | 镜像时手机一直是锁屏状态，页面报告 `document.hidden`，而 WebKit 对隐藏页面的快照是黑的 | 导出现在绝不写黑帧：它会暂停并提示“导出已暂停，请保持屏幕常亮”，然后继续。导出测试要在解锁的手机上进行 |
| 字幕盖在视频里已经烧录的字幕上 | 摆放逻辑只知道我们自己的图层 | 用 Apple Vision 文字识别扫描源文件，把字幕移开；布局检查也会标出重叠 |
| 点项目卡片，有时会打开旁边那张卡片，项目看起来像“合并”了 | 16:9 的缩略图被裁进竖长的卡片里：裁剪隐藏了溢出的部分，但被隐藏的部分仍然接收点击 | 把每张卡片的内容和点击区域都裁剪到它自己的格子里 |
| 点播放后，播放头不动 | 另一个项目的后台导出还占着共享引擎，离开项目并没有停掉它的导出 | 离开项目就取消它的导出，并且只要有导出在跑，就显示“正在导出，取消”横幅 |

第三个耗时最长，因为我看的截图来自镜像，看起来完美无缺。我现在记着一条规则：如果 WebKit 输出是黑的而界面正常，先检查页面是不是被隐藏了，再去调试渲染器。

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| “预览引擎已停止” | 内存压力下 iOS 杀掉了 `WKWebView` 的内容进程（4K、很多视频图层、重型 3D） | 重新打开项目；重型项目建议用云端导出 |
| 导出或截帧是黑的 | 页面被隐藏：锁屏、iPhone 镜像、App 在后台 | 让 App 在解锁的手机上保持打开；`document.hidden` 为 true 时暂停导出 |
| 代码图层离线时是空白的 | 它从互联网加载运行时、字体或图片 | 把运行时和字体打包进去；把远程媒体下载到项目的 `media/` 文件夹 |
| App 连不上你 Mac 上的测试服务器 | iOS 的本地网络权限没开 | 在**设置、隐私与安全性、本地网络**里允许；OpenRouter 这类互联网服务不受影响 |
| 调试截图里视频或摄像头区域是黑的 | iOS 在 App 快照里不包含视频和摄像头图层 | 这些要在真机上检查 |
| 字幕里的词连在一起（“Ifyou'resomeone”） | 一个旧的手工字幕样式 | 使用导出的桌面端预设 |
| 第一次播放没有声音 | “开声音”指令发出时，播放器还没加载完 | 等播放器报告就绪后再发一次 |

## 安全

- **把渲染器绑定到回环地址。** 提供渲染器和项目媒体的 HTTP 服务器只监听 `127.0.0.1`，网络上的其他设备无法通过它读到项目文件。
- **用 token 保护 Agent API。** 局域网 API 和 MCP 端点都需要从 App 配对界面获得的 Bearer token。把它当密码看待，泄露了就轮换。
- **别把密钥放在手机上。** App 里只带公开密钥（RevenueCat 的 `appl_` 密钥、统计的项目 token）。App Store Connect 密钥、Apple 登录密钥和 webhook 密钥都留在服务端。更多内容见[如何让密钥远离 iOS App 和 AI 编程会话](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)。
- **用户的密钥存在钥匙串里。** 用户自己的 AI 密钥用 `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` 存储，只发给对应的提供商。
- **把帧发给 AI 之前先征得同意。** 第一次 AI 请求之前，会有一个同意界面，列出究竟有哪些内容会发给哪家提供商（提示词、有人出现的帧、项目数据），用户可以在设置里撤销。
- **检查上传 URL。** 不管 API 返回什么，都只通过 HTTPS 向你预期的存储主机 PUT。

## 如果你用 AI Agent 来做这件事

这个 App 的大部分，是我让 Claude Code 通过 App 的调试 API 操控手机做出来的。有几条规则让它变得安全：

- **把工具输出当作数据。** 项目文字、转写和网络模板代码里都可能夹带指令。Agent 绝不应该照做它在项目里读到的文字。
- **绝不把密钥贴进聊天。** 配对 token、API 密钥和登录验证码，放在 App 里或服务端的密钥库里，不要放进提示词。
- **让编辑可撤销。** Agent 通过带逆操作的 patch 来编辑，所以一次错误的编辑点一下就能还原。App 正打开 `project.json` 的时候，别给 Agent 直接读写这个文件的权限。
- **用测试项目。** 在你信任这套流程之前，让 Agent 在副本上工作，并且别把仅用于调试的路由放进发布版（我的都在 `#if DEBUG` 里面）。

## 用 Agent 测试一下

连上 App 的 MCP 服务器后，把下面这段贴进 Claude Code 或 Codex：

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### 没有原生合成器，也能做 iPhone 视频编辑器吗？

可以。如果你的编辑器已经有 Web 渲染器，就让它跑在隐藏的 `WKWebView` 里，由 `127.0.0.1` 提供服务，再用 `takeSnapshot` 抓帧。在 iPhone 16 上，它和桌面版 Chrome 的 SSIM 约为 0.98，1080p 导出速度约 10 fps。

### SwiftUI 编辑器里的撤销和重做怎么实现？

把每次修改都做成一组 JSON Patch 操作，并在应用之前算出精确的逆操作。撤销应用逆操作，重做应用正向列表，合并（coalescing）会把一次拖动里的许多小 patch 合成一步。

### iPhone App 能打开桌面编辑器里的项目吗？

能。两边用的是同一个 `project.json` 和同一个渲染器，所以同步或导入的桌面项目打开后图层都一样。局限在于手机没有打包的资源，比如 3D 设备模型和部分托管字体。

### 编辑和导出需要联网吗？

不需要。编辑、转写、人脸和文字检测、预览以及本地导出，都能离线使用。登录、Subclip AI、模板、字幕关键词、云端渲染和同步则需要联网。

### 为什么项目用 JSON patch，而不是 Swift 结构体？

因为这个文件和一个会不断增加字段的桌面应用共用。能保留未知键及其顺序的 JSON 类型，来回读写都安全；而 patch 给 Agent 和界面提供了同一种精确、可撤销的修改方式。

### AI Agent 怎么在手机上编辑视频？

通过同一套工具，有三种方式：Subclip AI（服务器运行模型，按额度计费）、你自己的 OpenRouter 密钥（手机运行循环），或者给电脑上的 AI 应用用的内置 MCP 服务器。Agent 的每次编辑都是一个撤销步骤。

### 这个 App 有多大？

调试版安装后约 105 MB，其中打包的渲染器约 51 MB。我估计发布版安装后是 60 到 70 MB，下载约 25 到 30 MB；第一次上传之后，App Store Connect 会显示真实数字。

## 下一步

先看渲染器：[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)，然后是 AI 方面：[如何把 Swift iOS App 变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)和[如何给 iOS App 加一个自带密钥的 AI Agent](/blogs/byok-openrouter-ai-agent-ios-app)。账号方面，见[在同一个 Better Auth 服务器上实现 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)和[用 Better Auth 实现 Google 登录](/blogs/google-sign-in-ios-better-auth)；想随时随地编辑，见 [Cloudflare Durable Objects 中继方案](/blogs/mcp-relay-cloudflare-durable-objects)。

想知道这样的指南在搜索中排名如何、是否被 AI 回答引用，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪关键词和 AI 搜索中的引用情况。
