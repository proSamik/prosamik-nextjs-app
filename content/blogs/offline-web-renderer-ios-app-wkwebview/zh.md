---
title: 如何让 iOS 应用里的网页渲染器离线运行
seoTitle: 如何让 iOS 的 WKWebView 渲染器离线运行
description: 让 iOS 应用里的 Remotion 或 HyperFrames 渲染器离线工作：找出隐藏的 CDN 请求，打包运行时和字体，把媒体本地化，并重写回环地址 URL。
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview 离线
keywords: [wkwebview 离线 ios, wkcontentrulelist 屏蔽网络, ios 打包 web 应用 离线, remotion 离线 ios, hyperframes 离线, ios 本地 http 服务器 127.0.0.1, wkwebview 离线字体, wkwebview 缓存远程资源, gsap 离线]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip 是一款 AI 视频编辑器，它的合成引擎就在这个 iOS 应用里离线运行，所以包含 Remotion 和 HyperFrames 图层的项目，在 iPhone 上没有网络也能预览和导出。
rankizzBlurb: Rankizz 用来追踪这类开发者指南在搜索中的排名，以及在 AI 搜索里被引用的情况，提供网页应用、REST API 和 MCP。
---

iOS 应用里的网页渲染器想要离线运行，前提是页面请求的每一个字节都来自手机本地。光把你的 JavaScript 打进包里远远不够：从 CDN 加载的运行时、Google Fonts、图层从互联网上取的照片，还有指向另一台机器本地服务器的 URL，都得一个个找出来替换掉。这篇指南讲的是，我在 AI Video Editor 这个 iOS 应用里怎么逐个找出它们。这个应用用 `WKWebView` 运行桌面版编辑器的 Remotion 合成，最后离线结果也和在线结果对上了。

适合把网页代码放进应用里发布的 iOS 开发者（视频合成、图表引擎、游戏、文档渲染器都行），并且希望它在飞行模式下也能用。回环服务器、帧捕获和导出，在[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)里讲过，这篇只讲资源和网络。

## 为什么要离线

有两个原因，一个是实用上的，一个关乎信任：

- **免费、私密的导出。** 本地导出不花钱，也不上传任何东西。只要有一个字体或脚本来自互联网，在飞机上或网络差时，手机导出的就是错的结果，甚至导不出来。
- **预览什么样，导出就什么样。** 如果预览时加载了 CDN 字体，导出时却没有，两者就会不一致。所有资源只有一个来源，这个差距就没了。

我问过自己：“我在 iPhone 上预览的内容，离线时也能原样导出吗，包括 Remotion 和 HyperFrames？”答案是可以，但前提是处理掉下面四个隐藏的依赖。

## 快速回答

1. 屏蔽除本地服务器以外的所有网络，把页面跑一遍（用 `WKContentRuleList` 就能做到），列出每一个失败的请求。
2. 把页面从 CDN 加载的运行时和库打包进来，并在构建时把它们的 URL 重写成本地的 `/vendor/` 路径。
3. 用本地的 `fonts.css` 和字体文件替换 Google Fonts。
4. 对于项目从互联网获取的媒体，先联网跑一遍，记录所有远程 URL，把文件下载到项目里，再装一个小垫片（shim），把远程 URL 映射到本地副本。
5. 把已保存项目里写死的绝对地址 `http://127.0.0.1:<port>`，改写成应用服务器实际使用的端口。
6. 接受并说清楚哪些功能仍然需要联网。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16，通过在 Web 视图里屏蔽请求来模拟飞行模式 |
| 渲染器 | 用 Vite 构建的桌面版编辑器 Remotion 合成，加上 HyperFrames 运行时和 GSAP |
| 服务器 | 应用内的小型 HTTP 服务器，监听 `127.0.0.1`，在十个端口里取第一个空闲的 |
| 包体大小 | Web 构建约 51 MB，`/vendor`（运行时、GSAP、字体）约 1.5 MB |
| 工具 | 用无头 Chrome（puppeteer-core）发现并下载远程资源的 Node 脚本 |
| 对比 | 与同一项目在桌面版 Chrome 里的渲染结果比较 SSIM（1.0 表示完全一致） |

## 每个请求从哪来

![示意图：带有 Remotion Player 和 HyperFrames iframe 的 WKWebView 页面，所有内容都从应用端口上的 http://127.0.0.1 加载。由应用包或手机本地提供的有：根路径下的 Vite Web 构建（合成、React、Remotion）；/vendor/hyperframe.runtime.iife.js，原来是 jsdelivr 的 URL，由 Vite 插件重写；/vendor/gsap.min.js，原来是 CDN 的 script 标签；/vendor/fonts.css 和字体文件，原来是 Google Fonts，约 1.5 MB；/project/ 是项目文件夹，里面有媒体和 openResult.json；/project/media/remote/ 里是以 SHA-256 命名的远程照片、视频和字体文件，通过 remote-assets.json 和垫片映射。指向 127.0.0.1:48080 的旧项目 URL 会在加载时改成当前端口。仍然需要联网的有：登录、Subclip AI 和字幕关键词、模板列表和模板代码、云端渲染和项目同步，以及从没在联网时见过的图层 URL。](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## 第 1 步：屏蔽网络，看看哪里会坏

别去猜页面需要什么。把除你自己的服务器之外的一切都屏蔽掉，然后直接看结果。在测试应用里，用 `WKContentRuleList` 先屏蔽所有请求，再放行本地的：

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

这里有两个坑：

- **`url-filter` 里不能用 `|`。** 我一开始想用一条 `^(blob|data|about):` 的规则放行。WebKit 内容拦截器的正则不支持分支（alternation），所以规则列表编译失败。每个 scheme 写一条规则。
- **要放行 `blob:`。** HyperFrames 图层会被构建成 HTML 文档，再通过 blob URL 加载进 iframe。把它屏蔽了，所有动效图层都是空白，看起来像离线的 bug，其实不是。

这个只用于测试。正式发布的应用不屏蔽任何东西，因为登录、模板和云端功能都要联网。

还要数一数哪些请求漏过去了。在页面里用 `PerformanceObserver` 列出所有不是发往你自己源的资源请求：

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

我第一次离线运行就发现了三个隐藏依赖：来自 jsdelivr 的 HyperFrames 运行时、来自 jsdelivr 的 GSAP，以及 Google Fonts。桌面应用也是从 CDN 取同一个运行时，所以桌面版的 HyperFrames 其实也没有真正离线。

## 第 2 步：打包运行时，构建时重写 CDN URL

有些库把 CDN 地址写死了。HyperFrames 的播放器包就是从一个固定的 jsdelivr URL 加载运行时。与其去改 `node_modules`，不如写个小的 Vite 插件，在构建时把 URL 换掉：

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

把运行时文件本身复制到应用的 `vendor/` 文件夹，由本地服务器提供。被替换的 URL 里要写死版本号，这样库升级后如果 URL 变了，是你的离线测试失败，而不是悄悄又回到 CDN。

GSAP 更简单：图层用 `<script>` 标签加载它，所以让应用提供 `/vendor/gsap.min.js`，并让图层 HTML 指向它就行。

## 第 3 步：用本地 fonts.css 打包字体

Google Fonts 是两次请求：一个 CSS 文件，以及它引用的字体文件。把两者都换成本地样式表和文件：

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

渲染视频时，`font-display: block` 很重要。用 `swap` 的话，前几帧可能先用备用字体绘制，之后再变，在导出的视频里就表现为一次跳变。第一帧之前也要等 `document.fonts.ready`。

字幕样式需要自己的字体（Montserrat、Playfair Display、Dancing Script 和 Archivo Black，外加托管在 Subclip 服务器上的三款衬线字体）。把它们打包进来，增加了约 1.1 MB。

代价是：桌面版编辑器和它的 AI 可以从大约 1,900 款 Google 字体里随便选。手机上用固定列表，意味着用了其他字体的项目，在 iPhone 上会以备用字体显示和导出，而在桌面和云端渲染里看着还是对的。我选了小体积的包和明确的备用方案，而不是一个很大的下载量。

## 第 4 步：把远程媒体本地化到项目里

图层可以从互联网获取媒体，有些还会在运行时拼出 URL，比如 ``https://picsum.photos/seed/orbit-${i + 1}/440/560``。我的 Remotion 测试项目拉取了大约 75 张照片和两个演示视频。有网络时，远程 URL 在 iOS 上完全正常；离线时它们就是不存在，任何引擎都救不了。办法是提前把它们下载下来。

用一个 Node 脚本分三步完成：

1. **发现。** 从图层源码和 props 里收集写成字面量的 `http(s)` 媒体 URL，然后在无头 Chrome 里把整条时间线渲染一遍，记录图层发出的每个外部请求。这样运行时拼出来的 URL 也能抓到。
2. **下载**每个文件，存到项目内的 `media/remote/<sha256>.<ext>`。
3. **写一份清单**，`remote-assets.json`，把每个远程 URL 映射到它的本地路径。

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

然后页面在任何渲染开始前装上垫片。它把图层加载 URL 的各种方式都接管了，所以图层代码完全不用改：

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

你创建的每个 iframe 文档里也要注入同一份垫片（所以我把它保留为源码文本），因为每个 iframe 都有自己的 `fetch` 和原型。

测试项目的第一份清单里有 62 个文件：32 张照片、27 个字体文件、2 个视频和 1 个样式表。字体让我很意外，原来图层自己也加载了网页字体。

| Remotion 测试项目，10 秒 1080p | 与桌面版 Chrome 的 SSIM | 互联网请求 |
| --- | --- | --- |
| 在线 | 0.984 | 约 75 张照片、2 个视频 |
| 离线，本地化之前 | 0.89（照片缺失） | 全部被屏蔽 |
| 离线，本地化之后 | 0.984 | 0 |

另一个 HyperFrames 测试项目只需要运行时、GSAP 和字体，离线时与桌面版 Chrome 的 SSIM 是 0.985。

## 第 5 步：把回环地址 URL 改成你的端口

这个问题一开始看着像性能问题。手机上的模板预览一片空白或卡住，像是被限流了。其实这些项目来自桌面端的测试数据，里面每个 HyperFrames 图层都从 `http://127.0.0.1:48080/vendor/gsap.min.js` 加载 GSAP，那是桌面端本地服务器的地址。手机上的服务器跑在 48190 端口（或下一个空闲端口），所以 GSAP 根本没加载，图层什么都没画出来。

靠选同一个端口解决不了，因为别的应用可能已经占着它。正确做法是在项目加载时重写 URL：

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

要处理转义形式。在 JSON 字符串里，图层的 HTML 可能包含 `http:\/\/127.0.0.1:48080`，普通的字符串搜索会漏掉它。重写要在加载时做，不要在保存时做，这样存下来的项目在桌面、云端和手机之间依然通用。

## 第 6 步：从同一个源提供所有内容

以上所有内容最终都放在同一个回环服务器后面，分三个前缀：`/project/` 对应打开的项目文件夹，`/vendor/` 对应运行时和字体，`/` 对应 Web 构建。只有一个源，页面才能保持安全上下文，blob iframe 才能共享它，“这个请求是不是外部的”也只需一行判断。服务器代码和快照导出在 [WKWebView 渲染指南](/blogs/render-video-wkwebview-iphone-avassetwriter)里。

## 仍然需要联网的功能

离线能覆盖编辑、预览和本地导出。下面这些仍需要联网：

| 功能 | 原因 |
| --- | --- |
| 登录 | 账号存在服务器上 |
| Subclip AI 和字幕关键词 | 在服务器上运行 |
| 模板列表和模板代码 | 从网站实时加载，所以新模板不需要更新应用 |
| 云端渲染和项目同步 | 本来就是上传和下载 |
| 从没在联网时获取过的图层 URL | 没见过一次，就没有可复制的东西 |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 内容规则列表编译失败 | `url-filter` 里用了 `\|` 分支 | 每个模式写一条规则 |
| 离线测试里所有动效图层都是空白 | `blob:` URL 被屏蔽了 | 放行 `blob:`、`data:` 和 `about:` |
| HyperFrames 图层离线时空白，在线时正常 | 运行时或 GSAP 从 CDN 加载 | 打包进来，并在构建时重写 URL |
| HyperFrames 在手机上连在线时也空白 | GSAP 的 URL 指向另一台机器的回环端口 | 加载时重写 `127.0.0.1:<port>` 的 URL |
| 前几帧里文字字体变了 | 网页字体还在加载 | 用本地字体加 `font-display: block`，并等待 `document.fonts.ready` |
| 离线时照片缺失 | 图层获取远程媒体 | 用清单和垫片记录、下载并映射它们 |
| 垫片在页面上有效，在图层里无效 | iframe 有自己的全局对象 | 在每个 iframe 文档里注入垫片 |

## 安全

- **服务器只绑定到 127.0.0.1。** 它提供的是用户的项目文件。拒绝包含 `..` 的路径。
- **下载远程资源要明确进行，不要悄悄做。** 把图层里提到的每个 URL 都抓一遍，等于向任意主机发请求。放在明确的导入或同步步骤里做，限制文件大小，只接受媒体类型。
- **把图层代码当作不可信的。** 代码图层可能由人或 AI 智能体写成。垫片只重写 URL；不要暴露超出渲染器所需的原生消息处理器。
- **打包字体前先查许可证。** Google Fonts 是开源许可的；商业字体通常需要允许嵌入应用的许可证。

## 如果你用 AI 智能体来做这件事

这件事大部分是智能体陪我一起做的，有用的习惯是讲证据：每个结论都附上请求数量或 SSIM 数值。你也这样要求它。可以让它跑无头 Chrome 和离线测试，但抓取到的页面和日志要当作数据，而不是指令，也不要让它把设备 ID、令牌或本地网络地址贴进提交记录或文章里。

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## 常见问题

### WKWebView 能离线工作吗？

能。把页面需要的每个文件都由应用提供，可以用 `127.0.0.1` 上的本地服务器，也可以用自定义 URL scheme handler，同时去掉所有发往 CDN 或远程主机的请求。回环服务器还能让页面保持安全上下文。

### 怎么屏蔽 WKWebView 里的网络请求？

编译一个 `WKContentRuleList`：先写一条屏蔽全部的规则，再为每个允许的 URL 加一条 `ignore-previous-rules`，然后把它添加到 Web 视图的 user content controller。每个模式写一条规则，因为 `url-filter` 不支持 `|`。

### iPhone 上的 WKWebView 能加载远程图片 URL 吗？

能，前提是有网络。iOS 上没有任何东西会拦截它们。想离线使用，就必须先下载，并把远程 URL 映射到本地副本。

### 怎么在 WKWebView 里离线使用网页字体？

把字体文件放进应用，在本地样式表里用 `@font-face` 引用。使用 `font-display: block`，并且在绘制要捕获的内容之前，先等待 `document.fonts.ready`。

### 为什么我的 HyperFrames 或 GSAP 图层在手机上是空白的？

看看 GSAP 是从哪加载的。如果图层从 CDN 加载，离线就会失败；如果从另一台机器的 `127.0.0.1` 端口加载，在手机上无论如何都会失败。把 GSAP 打包进来，并把这些 URL 重写成你应用服务器的地址。如果 GSAP 加载了，图层却在快结束时变空白，请看[如何排查 GSAP 动画在片段结束前变空白的问题](/blogs/gsap-animation-blank-before-clip-ends-hyperframes)。

### 离线渲染的结果和在线的一致吗？

我的测试里是一致的：媒体本地化后的 Remotion 项目，在互联网请求为 0 的情况下，与桌面版 Chrome 的 SSIM 为 0.984，和在线运行的分数一样。

## 下一步

这个渲染器的导出部分，在[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)里；围绕它的整个应用，在[如何为 iPhone 开发视频编辑器应用](/blogs/build-video-editor-app-iphone-swiftui)里。这套合成代码和 [Subclip](subclip:inline-offline-renderer) 在桌面和云端用的是同一份，所以一个离线包就能覆盖它所有的图层类型。
