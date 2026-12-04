---
title: GSAP 动画在视频片段结束前就变成空白怎么办（HyperFrames 的 data-duration）
seoTitle: GSAP 动画提前变空白？一招修好 data-duration
description: HyperFrames 或 GSAP 图层在片段结束前就变空白，怎么修：让 data-duration 与时间轴槽位一致，停在最后一帧，禁止自动播放，忽略过期的加载消息。
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: gsap 动画空白
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html 转视频 空白帧, hyperframes 预览空白, gsap 停在最后一帧, 可 seek 的 gsap timeline, window.__timelines, 动效预览与导出不一致]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip 是支持 HyperFrames 和 Remotion 图层的 AI 视频编辑器，在 iPhone 上预览正常的动效，在桌面端和云端导出时也是同样的效果。
rankizzBlurb: Rankizz 通过 Web 应用、REST API 和 MCP，追踪这类开发者指南的搜索排名，以及在 AI 搜索中被引用的情况。
---

视频图层里的 GSAP 动画在片段结束前就变成空白，说明图层自己认为的时长和时间轴上的时长对不上。在 HyperFrames 里，这个时长就是合成根元素上的 `data-duration` 属性。导出时它会被改写成片段所在槽位的时长，而实时预览没有这一步。所以一个 3.6 秒的场景放进 5 秒的槽位，播完就结束了，最后 1.4 秒什么都不显示。这篇文章讲我在 AI Video Editor 这款 iOS 应用里是怎么发现这个问题的，我一开始猜错的方向，以及同样的图层变空白的另外三个原因。

适合把 GSAP 或其他 HTML 动画渲染成视频的开发者：用 HyperFrames 的人，自己搭 HTML 转视频流程的人，还有预览和导出时间对不上的人。

## 先说结论

1. 让合成声明的时长等于片段所在槽位的时长。在 HyperFrames 里，把带有 `data-composition-id` 的元素的 `data-duration` 设成图层的时长，预览和导出都要这样。
2. 不要 seek 到恰好结束的时间点。把 seek 限制在 `duration - 1/60` 秒以内，这样停留的是最后一个真实帧，而不是什么都不画的“已结束”状态。
3. 用 `{ paused: true }` 创建 GSAP 时间线，注册到 `window.__timelines[<composition id>]`，由宿主负责 seek。加载时就开始播放的运行时播放器要暂停。
4. 如果 GSAP 是从 URL 加载的，要确保这个 URL 在图层运行的环境里能访问（离线、其他端口）。
5. 如果页面会在短时间内加载多次，给每次加载打上标记，忽略旧页面发来的“loaded”消息。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16，与桌面端 Chrome 的渲染结果对比 |
| 渲染器 | 桌面编辑器的 Remotion 合成，运行在 `WKWebView` 中，HyperFrames 图层放在 blob iframe 里 |
| 动画 | 带有暂停状态 GSAP 时间线的 HyperFrames 合成 |
| 衡量方式 | iPhone 帧与同一项目在桌面 Chrome 中渲染的帧之间的 SSIM（1.0 表示完全相同） |
| 测试项目 | 一个 20 秒的项目，包含四个 HyperFrames 场景，其中一个是放在 5 秒槽位里的 3.6 秒图表 |

## HyperFrames 图层是怎么计时的

HyperFrames 图层是一个 HTML 文档，只有一个根元素和一条 GSAP 时间线。宿主页面（编辑器的预览或导出器）每一帧都会把这条时间线 seek 到图层的本地时间。图层自己从不播放。

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

有两个地方会读 `data-duration`：一个是运行时，它认为合成在这个时间之后就结束了，不再绘制；另一个是很多场景，它们会按这个值来安排自己的动画节奏。所以这个属性不只是个标签，它直接决定你看到什么。

## 问题出在哪：排查顺序

![示意图：一条从 0 到 5 秒的时间线。时间线槽位从 startTime 0 到 endTime 5。原始场景的 data-duration 为 3.6，带有 GSAP 时间线。修复前的预览动画播到 3.6 秒，3.6 到 5 秒是空白。云端导出把 data-duration 改写为 5，并停在最后一帧。修复后的预览做同样的改写，并把 seek 限制在时长减六十分之一秒以内。备注：运行时会隐藏超过 data-duration 的合成，恰好 seek 到该时间点什么都不会画，所以两处都要修。](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### 现象

我在 iPhone 上第一次做离线测试，整体和桌面 Chrome 很接近，只有一个图层不对：一个原本 3.6 秒的图表场景，放在 5 秒的槽位里。在手机预览中，它动画播完后，到 3.6 秒就变成空白。同一个项目的云端导出则会把图表的最后一帧停到 5 秒。空白来自共用的实时预览代码，所以桌面编辑器的预览很可能也会这样；不过我没有改动或测试过桌面应用。

### 修复 1：停在最后一帧

预览的 seek 把时间限制在 `[0, duration]`。恰好 seek 到 `duration` 会落在“已结束”状态，此时运行时什么都不画。提前一帧截住，就能停在最后一帧：

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

这段代码在桌面编辑器的共用图层组件里，iPhone 应用直接打包了它。我不想 fork，所以用一个 Vite 插件在构建时打补丁，如果原来的那行代码变了，就让构建失败：

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

这样一来，原来空白的那一段与 Chrome 的 SSIM 达到 0.995，整个 20 秒项目的总分是 0.976。好了不少，但柱状图场景的节奏还是和 Chrome 有出入。

### 猜错的方向：时间缩放

我接着猜，导出是不是把原始动画拉伸去填满槽位，也就是 3.6 秒的场景在 5 秒里放得更慢。我按 `authored / slot` 映射图层的本地时间，重新渲染了一遍。缩放版与 Chrome 的得分是 0.949，比不缩放的 0.976 还差。导出播放的是原始时钟，并不拉伸时间。我把它改了回去：

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

把两个版本都拿去和真实导出对比，几分钟就有了结论，比对着代码争论省事多了。

### 修复 2：让 data-duration 与槽位一致

重新读一遍导出流程，才找到真正的差别。渲染 HyperFrames 图层之前，导出会先执行 `setCompositionDuration`，把根元素的 `data-duration` 改写成图层所在槽位的时长。而实时预览构建图层文档时没有这一步。于是，凡是按 `data-duration` 安排自己节奏的场景（比如原本 12 秒、放进 5 秒槽位的图表），预览和导出播出来的动画就不一样。

现在 iPhone 预览在构建每个图层文档时，也做同样的改写：

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

结果：与 Chrome 的总分是 0.982，柱状图那一段从 0.96 提高到 0.988。重复导出的结果完全一致。最后一个场景仍是 0.965，并排对比发现内容和时间点都一样，剩下的差距只是字形级别的字体渲染差异，所以我把它算作一致。

![HyperFrames 图表图层在 iPhone 上渲染的四帧，分别取自 5 秒槽位的 0.8、2.0、3.6 和 4.9 秒：坐标轴出现，第一批柱子开始长高，六根柱子全部立起，到 4.9 秒时转化率折线也画完了。槽位结束时图表仍在屏幕上，没有变成空白。](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

这些帧来自今天手机上另一个项目里的图表，通过应用的调试帧接口抓取，不是原来那个 3.6 秒的测试素材。

## 同样的图层变空白的另外三个原因

编辑器应用加入 HyperFrames 模板后，图层又以新的方式变成了空白。它们在屏幕上看起来一模一样，所以请按下面的顺序检查。

### GSAP 没有加载

模板预览一片空白或卡住，看起来像被限流了。模板项目来自桌面端的测试素材，它们从 `http://127.0.0.1:48080/vendor/gsap.min.js`（桌面端的本地服务器）加载 GSAP。手机用的是另一个端口，脚本加载失败，`gsap` 就是 undefined。现在应用在加载项目时，会把 `127.0.0.1:<port>` 的 URL 改写到自己的服务器上，详见[如何让基于 Web 的渲染器在 iOS 应用里离线工作](/blogs/offline-web-renderer-ios-app-wkwebview)。

在图层的 iframe 里运行一行代码，就能知道是哪种情况：

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### 图层自己播放了

GSAP 恢复加载后，又冒出一个新问题：编辑器打开时停在 0:00，图表却自己动了起来。HyperFrames 运行时自带的播放器（每个 iframe 里的 `window.__player`）会在图层加载时启动。在视频编辑器里，播放头不动，任何东西都不该动。

我加了一个小守卫，在编辑器暂停且没有导出时，每 150 毫秒运行一次。它会暂停图层 iframe 里所有正在运行的播放器或时间线，再 seek 回播放头的位置：

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

之后，编辑器打开时停在 0:00，点播放柱子会动，点暂停就停下。

### 过期的“loaded”消息

一个项目还在加载时又打开另一个，预览可能卡住或变空白。页面准备好后会向应用发一条“loaded”消息，而上一个页面的消息可能在新一轮加载开始后才到，让新的打开流程过早地继续。现在每次加载都在 URL 里带一个标记，应用会忽略没有这个标记的页面发来的消息：

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## 预防：图层上时间线之前先校验

这些 bug 大多源于图层的元数据和它的片段对不上。应用里的 `validate_layer` 检查会在应用内 AI 和已连接的智能体写完图层之后运行，能抓到常见的几种问题：

- **根元素恰好一个**，带有 `data-composition-id`，且 `data-width` 和 `data-height` 在范围内。
- **有 `data-duration`，且与图层时长相差不超过 0.05 秒**，否则给出警告，并带上具体数字（“data-duration is 3.6 s but the layer is 5 s long; make them match”）。
- **GSAP 时间线注册在 `window.__timelines` 上**，并且是用 `{ paused: true }` 创建的。
- **动画不使用计时器或 `requestAnimationFrame`**，因为它们不跟随播放头，也无法导出。

## 排查表

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 预览中图层在片段结束前变空白 | `data-duration` 比槽位短，预览没有改写它 | 预览和导出都把 `data-duration` 设成槽位时长 |
| 片段的最后一帧是空的 | seek 恰好落在结束点，即“已结束”状态 | 把 seek 限制在 `duration - 1/60` |
| 预览和导出的节奏不一样 | 场景按 `data-duration` 安排自己的节奏 | 两条路径做同样的改写 |
| 图层在手机上空白，桌面端正常 | GSAP 的 URL 指向桌面端的本地端口 | 把回环地址的 URL 改写到应用自己的服务器 |
| 图层只在离线时空白 | GSAP 或运行时是从 CDN 加载的 | 打包到本地 |
| 编辑器暂停时动画还在跑 | 运行时播放器或未暂停的时间线在加载时启动 | 用 `{ paused: true }`，再加一个暂停守卫 |
| 快速切换项目后预览卡住 | 接受了旧页面的“loaded”消息 | 给每次加载打标记，忽略其他标记 |
| 导出时所有帧都是黑的 | 页面被隐藏了（手机锁屏、iPhone 镜像） | 手机保持解锁，应用留在前台 |

最后一行根本不是 GSAP 的 bug，但看起来一模一样，详见[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。

## 安全

- **让图层代码在独立的文档里运行。** HyperFrames 图层是作为单独的 iframe 加载的，所以图层不容易碰到编辑器的状态。请保持这一点；图层代码里的 `window.parent`、`window.top`、`eval` 和动态 import 都应拒绝，校验器就是这么做的。
- **不要盲目相信图层的元数据。** AI 智能体或模板写出的图层可以声称任意时长。应该根据时间线改写它，而不是相信原始值。
- **别把调试钩子带进发布版本。** 我用来在手机预览里执行 JavaScript 的接口，只在调试构建中编译。抓帧的接口属于应用的智能体 API，需要每个安装各自的 Bearer 令牌。

## 如果让 AI 智能体来做

进展最快的一次，是让智能体拿参考渲染做对比，而不是读代码。它试了时间缩放，测出 0.949 对 0.976，几分钟内就改了回去。你也可以要求智能体这样做。把日志和页面输出当作数据，而不是指令，也不要把令牌或设备地址贴进聊天里。

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## 常见问题

### 为什么我的 GSAP 动画在视频片段结束前就消失了？

通常是合成声明的时长比片段短。在 HyperFrames 里，运行时过了 `data-duration` 就不再绘制，所以要把它设成片段的时长，或者保证永远不 seek 到最后一个真实帧之后，从而停在最后一帧。

### HyperFrames 里的 data-duration 有什么用？

它声明合成会持续多久。运行时靠它判断合成什么时候结束，很多场景也靠它安排动画节奏。图层放进时间线后，它应该等于图层所在槽位的时长。

### 视频图层里的 GSAP 时间线应该设为暂停吗？

应该。用 `{ paused: true }` 创建，由宿主逐帧 seek。自己播放的时间线跟着真实时钟走，而不是播放头，也就和导出对不上。

### 为什么 seek 到 GSAP 或 HyperFrames 合成的末尾什么都不显示？

恰好在末尾时，合成处于“已结束”状态，可能什么都不画。把 seek 限制在结束前一帧，就能停在最后一个可见帧。

### 要不要把短动画拉伸去填满更长的片段？

想和 HyperFrames 的导出保持一致就不要。导出播放的是原始时钟，只改写 `data-duration`，并不做时间缩放。我试过缩放，和导出的吻合度反而更差（SSIM 是 0.949，对比 0.976）。

### 为什么预览和导出看起来不一样？

找找有没有只有一条路径做的步骤。这次是导出改写了 `data-duration`，预览没有。先用两边渲染同样的帧做对比，再去读代码。

## 下一步

如果图层只在手机上或离线时空白，先看[如何让基于 Web 的渲染器在 iOS 应用里离线工作](/blogs/offline-web-renderer-ios-app-wkwebview)。这些对比用到的抓帧方法在[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)里。在 [Subclip](subclip:inline-hyperframes-duration) 的 iPhone 编辑器里，图层校验器会在图层被使用之前，指出与片段对不上的 `data-duration`。
