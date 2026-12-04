---
title: 别再让 App 抓取自己的网站了（把数据迁到带降级方案的 JSON 接口）
seoTitle: 别再让 iOS App 抓取自己的网站：改用 JSON 接口
description: 用 Next.js API 的 JSON 接口取代 iOS App 里的 HTML 抓取：先带降级方案发布 App，再部署服务端，并缓存列表，让 App 离线也能显示。
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: App 用 API 还是网页抓取
keywords: [App 用 API 还是网页抓取, 别再抓取自己的网站, iOS App JSON 接口, Swift 先读缓存再请求网络, Next.js Route Handler JSON, iOS 解析 HTML 不稳定, iOS API 向后兼容, Swift URLSession 缓存 JSON, App 和网站页面解耦]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: iPhone 版 Subclip AI 视频编辑器的 281 个动效模板，就是从本文介绍的 subclip.app 接口加载的，封面图和预览视频一次 JSON 响应就全拿到。
rankizzBlurb: Rankizz 帮你追踪开发者指南在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

如果你的 App 是从自家网站的 HTML 里读数据，那么页面一改版，App 就会坏。解决办法很简单：把 App 需要的字段加到 JSON 接口里，让 App 优先读它，旧的 HTML 解析只作为降级方案保留，直到服务端改动上线。读完这篇，你就知道怎么不用协调发版就完成切换，还能缓存列表，让它在离线时照样显示。

这是我自己的 iPhone App 里碰到的事。Subclip 的 AI Video Editor 会展示 subclip.app 上的 281 个动效模板。名称和分类来自一个正经的 API，但每个模板的封面图和预览视频，却是用正则表达式从公开的图库页面里抠出来的。下面的代码是从真实的 Swift 和 Next.js 文件简化而来。

![示意图：改动前，iPhone App 先调用搜索 API 获取名称和分类，再下载公开图库的 HTML，用正则表达式抠出封面图和预览链接，页面布局一变就会失效。改动后，App 先显示缓存的列表，然后在搜索 API 的一次响应里拿到 name、category、posterUrl、previewUrl 和 portrait。只有某个条目没有 posterUrl 时才会去请求图库页面，列表保存到 Caches 文件夹里的 web-templates.json，模板代码只在有人使用时才下载。](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## 为什么抓取自己的网站是个问题

两边都是你自己的，感觉没什么危险。其实不然：

- **页面是给人看的。** 改版图库的人想的是访客，不是某个在页面标记里 grep 数据的 App。布局调整、字段改名、框架版本不同，都会悄悄改变正则看到的内容。
- **App 没法快速修复。** 网页一次部署就能改好，而 App 坏了要等新版本构建、App Review，还要等用户更新。
- **它悄无声息地失败。** 我这个例子里不会崩溃，模板照样显示，也有名称，只是变成没有缩略图和预览的灰色卡片。没有报错，也就没人来反馈。
- **它很重。** App 每次刷新都要下载整张图库页面，只为了读几百个链接。

Claude 最初提醒我这个风险时，我的反应是“抱歉，我没看懂”。说白了就是：App 的详细信息来自专为 App 做的列表，图片却来自专为人做的页面，而给人看的页面是会变的。

## 快速回答

1. 找出 App 在抓什么（这里是 `posterUrl`、`previewUrl` 和方向），确认服务端已经有这些值。
2. 把它们加到 App 本来就在调用的 JSON 接口里。新增字段不会影响现有客户端。
3. App 里有 JSON 字段就用 JSON 字段，缺失时才去请求并解析 HTML。
4. App 准备好了就发，服务端准备好了就部署，先后顺序都行。
5. 把最近一次成功的列表缓存在设备上，先显示它，网络请求完成后再替换。
6. 等所有服务端都返回新字段后，删掉 HTML 降级方案。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| Web | 位于 `/api/motion-templates/search` 的 Next.js App Router Route Handler |
| App | SwiftUI iPhone App，用 `URLSession` 和 `JSONSerialization` |
| 数据 | 281 个模板（HyperFrames、Remotion 和 HTML/CSS），每个都有封面图和预览视频 |
| 缓存 | App 的 Caches 目录里的一个 JSON 文件 |
| 本文用的占位符 | `app.example.com`、`/api/templates/search`、`/templates` |

## 第 1 步：找出 App 在抓取什么

在 App 里找 HTML 解析的代码。我的 App 里有个函数，对图库页面内嵌的页面数据跑了一个正则表达式：

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

这个正则依赖 Web 框架写进页面的数据的字段顺序和转义方式，完全一一对应。图库组件只要改一点，它就会失效。把抓取器提取的每个值都写下来，这些就是接口需要提供的字段。

## 第 2 步：把字段加到 JSON 接口里

先看页面的值是从哪来的。我的情况是，服务端的每条模板记录本来就有 `posterUrl`、`previewUrl`、`width` 和 `height`，只是搜索接口没有带上。改动就是 Route Handler 里的三行：

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

新增字段是向后兼容的。同样用这个接口的网站搜索框，会忽略它不读的字段。记得加一条注释，说明有 App 依赖这个结构，免得下一个人把它精简掉。

部署之后，用 curl 应该能看到新字段：

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## 第 3 步：优先读接口，不行再降级到页面

App 不该等服务端部署完才能发布，而且旧服务端（或 CDN 缓存的旧响应）可能还会在一段时间里返回旧结构。所以 App 有新字段就用新字段，只在有条目缺少这些字段时才去请求页面：

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

有三个细节很重要：

- **降级方案用的是 `try?`。** 页面请求失败或正则没匹配上，模板照样显示，只是没有图片。列表能不能加载，由接口说了算。
- **按字段降级。** 每个字段优先取接口里的值，接口没给才用抓取到的值。
- **带上说明条件的注释。** 我写的是这段降级“等所有服务端都返回这些字段就可以删了”。没有这条注释，废弃代码会永远留着。

我在服务端部署之前就在手机上验证过：281 个模板全都显示了缩略图，走的是降级方案。部署之后，同一个构建改用接口，再也不会下载页面。

## 第 4 步：缓存列表，并在后台刷新

模板出现在首页、模板标签页和编辑器的 Motion 面板里，所以列表应该秒开，离线也能用。App 先显示上次保存的列表，网络响应回来后再替换：

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **别拿空列表覆盖好列表。** 空响应当作错误处理，所以一次出错的部署不会清空缓存。
- **只有没东西可显示时才报错。** 有缓存的话，刷新失败就不吭声。
- **放 Caches，不放 Documents。** 存储空间紧张时 iOS 可能清理 Caches 目录，对可以重新下载的数据来说没问题。
- **重的数据用到时再取。** 列表很小。模板的源代码只在有人点“Use template”时，才从另一个接口获取，而那个接口需要登录账号。

网站上新发布的模板，会在下次有人打开这些页面时出现，不用更新 App。在模板标签页下拉刷新会调用 `load(force: true)`。

## 第 5 步：谁先发都行，之后删掉降级方案

因为 App 同时支持两种结构，所以发版不需要协调：

| 情况 | App 的行为 |
|---|---|
| 旧服务端，新 App | 接口里没有 `posterUrl`，App 请求页面并解析（和以前一样） |
| 新服务端，旧 App | 旧 App 忽略新字段，继续解析页面 |
| 新服务端，新 App | App 只用接口，不再下载页面 |
| 离线 | App 显示缓存的列表，图片和预览在恢复联网后从各自的 URL 加载 |

服务端部署完，旧版本 App 也基本没人用了，就可以删掉降级方案和那个正则。在那之前，只要接口数据齐全，页面根本不会被请求，所以留着也没有成本。

## 排查问题

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 模板有名称，但卡片是灰色的 | 页面改动后，抓取器不再匹配 | 把媒体字段加到接口里，这正是这次切换要防的故障 |
| 部署后看不到新字段 | CDN 还在返回缓存的旧响应（`s-maxage=3600`） | 等缓存过期或手动清除，期间 App 会走降级方案 |
| 部署后 App 还在下载页面 | 至少有一个条目没有 `posterUrl` | 在服务端找出缺少媒体的模板，判断条件就是“任意一个条目”，这是有意为之 |
| 首次启动离线时列表为空 | 还没有缓存 | 正常现象，首次启动需要联网一次 |
| 接口返回空的 `entries` 数组 | 服务端部署出错或过滤逻辑有 bug | 空响应算作错误，App 会保留缓存的列表，去修服务端 |

## 安全

- **公开接口只返回公开数据。** 封面图和预览的 URL 本来就公开在页面上，模板源代码仍放在需要登录的接口后面。
- **别盲目信任 URL。** App 会从接口给出的任何地址加载图片和视频。请从你自己的 CDN 域名提供这些资源，并让接口走 HTTPS。
- **标明客户端身份。** 我的 App 会发送 `X-Subclip-Client` 请求头。它不是安全措施，但你能在日志里分辨出 App 的流量，还可以单独限流。
- **公开接口可以加缓存头，个性化数据不行。** 这里用 `public, s-maxage` 是对的，因为每个用户拿到的列表都一样。

## 如果你用 AI 智能体来做

- 让智能体列出 App 里所有解析你自家域名 HTML 的地方。这是一次又快又有价值的排查。
- 让它只给 API 加字段，不删除也不重命名，并在部署前运行 Web 端的类型检查。
- 让它在部署之前，用当前的线上服务端测试 App，把降级路径验证清楚。
- 也让它用大白话解释一下这个风险。我就需要这个，也正是它让我很痛快地点了头。

## 让智能体帮你测试

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## 常见问题

### App 抓取自己的网站不好吗？

只要是 App 依赖的内容，就不好。页面是给人设计的，会随着改版变化，而 App 不发新版就修不好。JSON 接口是更稳定的约定。

### App 和服务端必须同时发布吗？

不用。只要 App 优先使用新的 JSON 字段，缺失时再退回旧来源，先发哪个都行。

### 给 API 新增字段会让现有客户端出问题吗？

通常不会。JSON 客户端会忽略自己不读的字段，删除或重命名字段才会出问题。

### 怎么让 SwiftUI App 的列表秒开？

把最近一次成功的响应存成 Caches 目录里的文件，先显示它，再从网络刷新，只有新列表不为空时才替换。

### 网站上有新内容，App 还要更新版本才能显示吗？

如果 App 在运行时从 API 读取列表，就不用。新内容会在 App 下次刷新列表时出现。

### 什么时候可以删除 HTML 降级方案？

等所有服务端都返回新字段，并且还需要页面的旧版本 App 不再有人用的时候。记得在代码里用注释写明这个条件。

## 下一步

想了解 App 其他部分是怎么搭起来的，可以读 [Subclip AI 视频编辑器的架构](/blogs/build-video-editor-app-iphone-swiftui)。服务端部分，参考[用 Coolify 把 Next.js 应用部署到自己的 VPS](/blogs/host-nextjs-on-vps-with-coolify)。同样的思路，也就是提供干净的机器可读副本，而不是去抓页面，也是[给 AI 智能体用的 llms.txt 和 Markdown 孪生页面](/blogs/llms-txt-and-markdown-twins-for-ai-agents)背后的做法。本文中的模板，就是 [Subclip](subclip:inline-templates-feed) iPhone 版里的那些。
