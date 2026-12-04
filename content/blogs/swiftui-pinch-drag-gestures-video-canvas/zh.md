---
title: 如何在 SwiftUI 视频画布上做出流畅的捏合、拖动和选中手势
seoTitle: SwiftUI 捏合与拖动手势：做出流畅的视频画布
description: 在 SwiftUI 视频画布上实现选中、拖动、捏合和旋转，而且不抖动：冻结起始框，捏合时锁定位置，只在用户真想旋转时才旋转。
category: Apple App Store
publishedAt: 2026-12-01T02:13:42+05:30
updatedAt: 2026-12-01T02:13:42+05:30
order: 113
readTime: 18 min
primaryKeyword: swiftui 捏合手势
keywords: [swiftui magnificationgesture, swiftui 捏合手势 抖动, swiftui rotategesture 旋转手势, swiftui simultaneousgesture, swiftui 拖动 滚动 冲突, swiftui contentshape 点击区域, swiftui 视频编辑器 画布, swiftui 长按拖动, magnifygesture rotategesture]
related: [build-video-editor-app-iphone-swiftui, swiftui-chat-input-file-chips-keyboard, render-video-wkwebview-iphone-avassetwriter, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: Subclip 是这块画布所在的 AI 视频编辑器，你在 iPhone 上捏合、拖动过的图层，位置和大小在桌面端、网页端和云端渲染里都保持一致。
rankizzBlurb: Rankizz 帮你追踪这类开发者指南的搜索排名和在 AI 搜索中的被引用情况，提供网页应用、REST API 和 MCP。
---

iPhone 上的视频编辑器画布，手感应该像放大照片一样：点一下选中图层，拖动来移动，捏合来缩放，只有真想旋转时才扭转。在 SwiftUI 里，这需要三个手势同时运行，一点只在手指按下期间才存在的状态，还有一条最重要的规则：手势正在修改模型时，别再从模型去画选中框。这篇文章讲我在 AI Video Editor iOS 应用里是怎么做这块画布的，以及一路踩过的坑，包括今天刚修好的一个：捏合不再让图层歪掉。

适合在预览画面上叠加可移动图层的 SwiftUI 开发者，不管是视频、照片拼图、幻灯片还是设计工具。`MagnifyGesture` 和 `RotateGesture` 需要 iOS 17 或更高版本，你的模型还得能每秒更新很多次。

## 为什么这么设计

桌面端编辑器用四角手柄和检查器面板。但在手机上，手柄是很小的点击目标，还会挡住画面，所以我改为参考 Instagram 的 Edits 和剪映（CapCut）：

- **先选中，再操作。** 点一下选中图层，在真正绘制出来的内容周围画一圈白色细边框，不要角上的小圆点。
- **用手指编辑。** 拖动来移动，捏合来缩放，扭转来旋转视频。再点一下已选中的文字，就能编辑内容。
- **实时，但只算一次撤销。** 手指移动时，真实图层实时跟随，手指抬起后，整个手势只算一步撤销。
- **边框必须和像素对得上。** 边框和图层只要稍微错开一点，整个画布就会让人觉得坏了。

下面大部分 bug 都来自最后这一条。

## 先说结论

1. 在预览上方放一个透明覆盖层，用画布比例（0 到 1）算出每个可见图层的框，要把适应模式、裁剪和关键帧缩放都算进去。
2. 用 `.simultaneously(with:)` 挂上 `DragGesture`、`MagnifyGesture` 和 `RotateGesture`，让选中的图层接管画布上所有的拖动和捏合。
3. 手指按下时，冻结图层的框（`gestureStartBox`）和变换，并调用撤销栈的 `beginCoalescing()`。
4. 边框用冻结的框加上实时手势来画，永远不要从已经更新过的图层来画。
5. 捏合进行时忽略拖动位移；只有在发生明显缩放之前先扭转约 15 度，才开启旋转。旋转从零开始计算，4 度以内吸附到 0、90、180 和 270 度。
6. 手指抬起时，只写入一次最终变换，并调用 `endCoalescing(summary:)`，这样整个手势就是一步撤销。

## 我的测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16，真机手动测试；双指手势没法通过我的调试 API 模拟 |
| 应用 | SwiftUI、Swift 6、最低部署版本 iOS 18，用 XcodeGen 构建 |
| 预览 | 一个隐藏的 `WKWebView`，运行编辑器的 Remotion 合成，缩小后显示在覆盖层下方 |
| 手势 | `SpatialTapGesture`、`DragGesture`、`MagnifyGesture`、`RotateGesture`、`LongPressGesture`（时间轴） |
| 文件 | 一个约 580 行的覆盖层视图（`CanvasOverlay.swift`） |

预览本身的实现见[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)。这里只需要知道一点：项目文档一变，预览就会重绘。

## 手势状态是怎么串起来的

![示意图：画布上的两根手指驱动用 simultaneously 组合起来的 DragGesture、MagnifyGesture 和 RotateGesture。它们的值进入仅限手势期间的状态：按下时冻结的 gestureStartBox（边框等于起始框加手势）、捏合时忽略漂移的 dragOffset 和 liveScale、只有在缩放 12% 之前先扭转 15 度才会开启的 rotationMode，以及 4 度内吸附到直角的 liveRotation。pushLive 写入 EditorModel：按下时 beginCoalescing，文字和媒体图层每秒最多 20 次实时更新，动效图层则在页面里用 CSS transform，结束时 endCoalescing 合成一步撤销，最后 WebEngine 重绘真实图层。一条红色提示写着：旧 bug 是用已经更新过的图层加上手势来画边框，所以每一步捏合都被算了两次，造成抖动。](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-gesture-diagram-20261201.webp)

状态分两种，把它们分开，就是全部的诀窍：

- **手势状态**放在覆盖层的 `@State` 里，只在手指按下期间存在：按下时图层在哪、手指移动了多远、目前的缩放和旋转。
- **模型状态**就是项目文档。它在手势期间会更新，好让真实图层跟着动，但在手势结束之前，覆盖层绝不会为了画边框而把它读回来。

## 第 1 步：用画布比例计算图层的框

处理任何手势之前，你得先知道每个图层画在哪。用画布的比例（0 到 1）来算，同一个框在任何预览尺寸下都能用。

```swift
struct Box { let id: String; let lane: String; let rect: CGRect; let isText: Bool; let z: Double; var rotation: Double = 0 }

// Media: frame in canvas fractions, then the picture inside it (Fit letterboxes), then crop, then scale.
var r = CGRect(x: t.x * ref / cw, y: t.y * ref / ch, width: t.w * ref / cw, height: t.h * ref / ch)
if fitMode == "contain", mediaAspect > boxAspect {
    let nh = r.width * cw / mediaAspect / ch
    r = CGRect(x: r.minX, y: r.midY - nh / 2, width: r.width, height: nh)
}
r = CGRect(x: r.midX - r.width * t.scale / 2, y: r.midY - r.height * t.scale / 2,
           width: r.width * t.scale, height: r.height * t.scale)
```

要用播放头所在位置的变换，包含关键帧，否则边框会停在图层第一个关键帧时的位置。边框应该和视频严丝合缝。如果它缩到了角落里，说明单位混用了：我的第一版把媒体位置的单位读错了，结果在视频左上角画出了一个小框。

动效图层（Remotion 或 HyperFrames 代码）还要多一步。它们的合成是适应着放进一个更大的画框里绘制的，所以边框要贴合合成本身的宽高比，从 `intrinsicSize` 或 `data-width` 和 `data-height` 读取，而不是取画框的尺寸。修复之前，9:16 画布上的 16:9 图表会带着一个满高的边框。

## 第 2 步：命中测试先看文字，再看最小的框

点击要选中用户想选的东西。文字小，又盖在视频上面，所以文字优先。其余的，z-index 高的优先，然后是面积小的框。

```swift
private func hitTest(_ p: CGPoint, _ boxes: [Box], _ size: CGSize) -> Box? {
    let pt = CGPoint(x: p.x / size.width, y: p.y / size.height)
    let hits = boxes.filter { $0.rect.insetBy(dx: -0.02, dy: -0.02).contains(pt) }
    return hits.max { a, b in
        (a.isText ? 1 : 0, a.z, -a.rect.width * a.rect.height) < (b.isText ? 1 : 0, b.z, -b.rect.width * b.rect.height)
    }
}
```

小小的负 inset 带来了 2% 的容错，所以很细的一行文字也容易点中。点击空白画布会取消选中，没有选中任何东西时点击则切换播放。

“点哪儿算哪儿”这条规则在画布之外同样适用。在首页，点项目卡片时，有时会打开旁边那一张。原因是把一张 16:9 的缩略图填充进了 3:4 的瓦片：`clipShape` 只裁剪绘制，看不见的溢出部分照样会响应点击。一个修饰符就解决了：

```swift
Image(uiImage: thumb).resizable().scaledToFill()
    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    // clipShape clips drawing, not hit-testing. Limit taps to the tile too.
    .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
```

## 第 3 步：把拖动、捏合和旋转合到同一个视图上

用 `.simultaneously(with:)` 把三个手势挂到同一个透明覆盖层上，这样两根手指可以一边移动一边缩放。点击用 `simultaneousGesture` 挂在同一个视图上。

```swift
let drag = DragGesture(minimumDistance: 3).onChanged(onDrag).onEnded { _ in finish("Moved") }
let pinch = MagnifyGesture().onChanged(onPinch).onEnded { _ in finish("Resized") }
let rotate = RotateGesture().onChanged(onRotate).onEnded { _ in finish(rotationMode == 1 ? "Rotated" : "Resized") }

Color.clear.contentShape(Rectangle())
    .simultaneousGesture(SpatialTapGesture().onEnded(onTap))
    .simultaneousGesture(editing ? nil : drag.simultaneously(with: pinch.simultaneously(with: rotate)))
```

**让选中的图层接管整个画布。** 我的第一版是选中拖动起点下面的那个图层。用两根手指时，第一根手指常常落在选中图层旧边框的外面，抓住了下面的视频并移动它，于是就成了“捏合没缩放，图层乱跳”。现在只要有图层被选中，画布上所有的拖动和捏合都作用在它身上；想换图层，点一下别的图层即可。

```swift
if gestureId == nil {
    if let sel = selection, boxes.contains(where: { $0.id == sel }) { gestureId = sel }
    else if let hit = hitTest(v.startLocation, boxes, size) { selection = hit.id; gestureId = hit.id }
    else { return }
    startGesture()
}
```

## 第 4 步：冻结起始框，让边框不再抖动

这是第一个大 bug。用户说捏合“抖动、一顿一顿的，不像平时图片缩放那么顺滑”。当时边框是用图层的当前框乘以实时缩放来画的。但图层的当前框已经被同一个手势更新过了，缩放就被应用了两次，边框每次更新都在跳。

解决办法：按下时保存框和变换。边框用这个冻结的框加上手势来画，手势也应用在冻结的变换上，而不是叠加在上一次更新之上。

```swift
private func startGesture() {
    engine.pause()
    gestureStartBox = boxes.first { $0.id == gestureId }
    gestureStartTransform = model.transform(of: gestureId, at: model.playheadSeconds)
    model.beginCoalescing()                      // one undo step for the whole gesture
}

// Border while a finger is down: start box + gesture, not current box + gesture.
let box = live ? gestureStartBox! : current
let w = r.width * (live ? liveScale : 1), h = r.height * (live ? liveScale : 1)
let center = CGPoint(x: r.midX + dragOffset.width, y: r.midY + dragOffset.height)
```

手势的值要放在禁用动画的 transaction 里更新，否则 SwiftUI 会在手指位置之间做动画，边框就会滞后：

```swift
var tx = Transaction(); tx.disablesAnimations = true
withTransaction(tx) { liveScale = min(8, max(0.1, value.magnification)) }
```

模型本身的更新被节流到每秒约 20 次。边框跟随手指的每一次移动，真实图层则晚几毫秒跟上。

## 第 5 步：捏合时锁定位置

捏合是两根手指，而 `DragGesture` 会把第一根手指的移动当作位移上报。捏合时手指会漂移，所以缩放的同时图层也被顺带推向了一侧。捏合一旦开始，这个手势剩下的时间里就忽略拖动位移：

```swift
// in MagnifyGesture.onChanged
pinching = true

// in DragGesture.onChanged, after the gesture has started
if pinching { return }   // keep the layer's position steady while resizing
```

吸附参考线也放在这里处理。拖动的中心离画布中心不到 1.2% 时，我会把它吸附过去，并显示一条细细的粉色线，不用打开任何菜单就能轻松把标题居中。

## 第 6 步：只有用户明确扭转时才旋转

今天的修复源自一个很直白的要求：“用捏合缩放的时候别旋转，轴要固定，别晃，只有我手动旋转的时候才转”。旧代码直接应用了 `RotateGesture` 的角度：

```swift
withTransaction(tx) { liveRotation = value.rotation }   // before: every pinch tilted a few degrees
```

两根手指不可能始终完全平行，所以每次捏合，视频也会跟着转几度。现在旋转改成了基于意图。手势一开始是“未决定”状态。如果在缩放变化达到 12% 之前，手指扭转了 15 度，就开启旋转，并从这一刻开始计数，图层不会一下子跳 15 度。如果先发生了缩放变化，旋转就保持关闭，直到手指抬起。

```swift
if rotationMode == 0 {   // 0 = undecided, 1 = rotating, -1 = off for this gesture
    if abs(v.rotation.degrees) >= 15, abs(liveScale - 1) < 0.12 { rotationMode = 1; rotationOffset = v.rotation }
    else if abs(liveScale - 1) >= 0.12 { rotationMode = -1 }
}
guard rotationMode == 1 else { return }
var deg = (v.rotation - rotationOffset).degrees
let total = box.rotation + deg, nearest = (total / 90).rounded() * 90
if abs(total - nearest) < 4 { deg = nearest - box.rotation }   // snap to 0, 90, 180, 270
```

撤销的标签也跟着意图走：一个从未旋转过的手势会被记为“Resized”，而不是“Rotated”。旋转只对视频和照片图层开放，文字和字幕只能缩放。

## 第 7 步：从页面里测量文字和字幕

靠估算画出来的文字边框总会有点偏：字体、换行、内边距和描边都会改变尺寸。我最初的边框是一个以文字为中心的固定高度框，用户希望它能贴合文字。预览本身就是网页，所以我直接问页面文字在哪：

```js
// Runs in the preview's WKWebView. Returns the text box in fractions of the stage.
var stage = document.getElementById('root').getBoundingClientRect();
var norm = function (v) { return (v || '').replace(/\s+/g, '').toLowerCase(); };
var best = null;
document.querySelectorAll('div,span,p').forEach(function (el) {
  if (norm(el.textContent) !== norm(TARGET)) return;
  var r = el.getBoundingClientRect(); if (r.width >= 1 && r.height >= 1) best = r;
});
return best && JSON.stringify({ x: (best.left - stage.left) / stage.width, y: (best.top - stage.top) / stage.height,
                               w: best.width / stage.width, h: best.height / stage.height });
```

有三个细节让手感对了：

- **给测量结果加上键。** 用图层 ID、文档修订号和播放头所在帧作为 key，并放进 `.task(id: key)` 里执行，这样编辑或跳转之后会重新测量，旧结果会被丢弃。预览还没跟上时，每隔 60 到 120 毫秒重试几次。
- **字幕画在整帧大小的容器里。** 取文字匹配的最小元素，再取它里面各个单词元素的并集，这样边框包含每个词，而且不多出任何东西。在此之前，用户的测试字幕会超出边框。
- **测量完成后才显示边框。** 一开始先画估算的框，再跳到测量出的大小，用户评价说“不是异步的”。现在文字边框只会出现一次，大小正确，视频播放时则不画边框。

![iPhone 上的 AI Video Editor，一个 16:9 的 HyperFrames 图表项目暂停在 2.5 秒：“Your title”文字图层处于选中状态，带着一圈根据渲染文字测量出来的白色细边框；下方时间轴里 Your title 片段高亮为黄色，底部工具栏已切换为该图层的工具：Split、Edit、Style、Animation 和 Copy。](https://cdn.prosamik.com/blogs/swiftui-pinch-drag-gestures-video-canvas/canvas-text-selected-20261201.webp)

## 第 8 步：动效图层在页面里移动，抬手时只写一次

文字和媒体图层更新很轻，每秒写 20 次变换完全没问题。代码图层就不行了。HyperFrames 或 Remotion 图层是一整个合成，每次重写文档都会重新加载图层的 iframe，每一步捏合都卡得厉害。

对这类图层，手势期间用 CSS transform 移动图层的 DOM 元素，等手指抬起再把文档写一次：

```swift
let js = """
var e = document.querySelector('[data-runtime-layer-id="\(id)"]');
if (e) { e.style.transformOrigin = '50% 50%';
         e.style.transform = 'translate(\(dx)px, \(dy)px) scale(\(liveScale))'; }
return true
"""
Task { _ = try? await engine.js(js) }
```

最终写入之后，等页面画完新的几何位置，再清除临时 transform。清得太早，图层会闪回旧位置一帧。

还有一个相关的 bug：动效图层的关键帧缩放在画框边缘被裁掉了，因为我的关键帧动画是在图层画框内部缩放画面，而渲染器会裁掉画框之外的一切。现在关键帧改为移动并缩放画框本身，已有的关键帧也会在打开项目时自动升级。

## 第 9 步：把整个手势收尾成一步撤销

手指抬起时，从冻结的变换再应用一次手势（这样最后一次被节流掉的更新就不会丢），关闭撤销分组，并重置所有状态：

```swift
private func finish(_ verb: String) {
    guard let id = gestureId else { return }
    applyGesture(to: id)                                   // final, unthrottled write
    model.endCoalescing(summary: "\(verb) \(label(of: id))")
    gestureId = nil; gestureStartBox = nil; gestureStartTransform = nil
    dragOffset = .zero; liveScale = 1; liveRotation = .zero
    rotationMode = 0; rotationOffset = .zero; pinching = false
}
```

撤销的设计（每次改动都是一个 JSON patch 加上它的逆操作，coalescing 会把一个手势里的 patch 合并起来）见[视频编辑器应用的架构](/blogs/build-video-editor-app-iphone-swiftui)。

## 第 10 步：在时间轴上区分滚动和移动

同样“先看意图”的思路也修好了时间轴。当一个片段占满了可见的时间轴，横向滑动会移动片段而不是滚动。现在和 Edits 一样：滑动是滚动，短按一下才能把片段拿起来：

```swift
LongPressGesture(minimumDuration: 0.25, maximumDistance: 8)
    .onEnded { _ in UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    .sequenced(before: DragGesture(minimumDistance: 0))
    .onEnded { value in
        guard case .second(true, let drag?) = value else { return }
        retime(clip, by: drag.translation.width / pointsPerSecond)
    }
```

裁剪手柄保持用 `highPriorityGesture` 加普通的 `DragGesture`，并把点击区域放大 10 pt，因为它们又小，而且永远只表示“裁剪”。我还让滚动区域撑满整个时间轴的高度，因为一开始在轨道上方的空白处滑动并不会滚动。

## 最初出过的问题

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 选中框缩到了视频的角落里 | 媒体位置的单位读错了 | 用画布比例计算框，单位和渲染器保持一致 |
| 捏合时抖动、一顿一顿 | 缩放被算了两次：实时手势加上已更新的图层 | 用按下时冻结的框来画 |
| 文字边框是一个固定的小框 | 根据字号估算 | 在预览页面里测量渲染出来的文字 |
| 边框先出现得很小，然后跳变 | 先画估算值，之后才有测量值 | 测量完成后才显示边框，播放时隐藏 |
| 捏合时移动的是动效图层下面的视频 | 拖动选中了第一根手指下面的图层 | 由选中的图层接管所有拖动和捏合 |
| 捏合时动效图层卡顿 | 图层代码每秒被重写约 20 次，iframe 不断重新加载 | 手势期间在页面里用 CSS transform，抬手时只写一次 |
| 带关键帧的动效图层放大时被裁掉 | 动画是在会裁剪的画框内部缩放画面 | 关键帧移动并缩放画框本身 |
| 点项目卡片却打开了旁边那张 | 填充后溢出的缩略图仍然响应点击 | 加上与瓦片形状一致的 `contentShape` |
| 捏合时视频也轻微旋转 | 旋转从第一度就开始应用 | 先扭转 15 度、且还没有明显缩放时才旋转 |
| 捏合时图层被推向一侧 | 第一根手指的漂移被算作拖动 | 捏合时忽略拖动位移 |

## 排错

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 边框落后于手指 | SwiftUI 对 `@State` 的变化做了动画 | 把更新包在 `disablesAnimations = true` 的 `Transaction` 里 |
| 捏合完全不触发 | 子视图上的另一个手势抢占了 | 把所有画布手势放在同一个覆盖层上，用 `.simultaneously(with:)` 组合 |
| 旋转开启时画面一跳 | 角度从手势开始时算起 | 记录旋转开启那一刻的角度，之后减掉它 |
| 一次捏合变成两步撤销 | 拖动和捏合各自关闭了一个分组 | 在第一次 `onChanged` 时只打开一次分组，在同一个 `finish` 里关闭 |
| 跳转后边框不对 | 在预览重绘之前就测量了 | 把测量和帧绑定，并短暂重试 |
| 在片段上滑动会把它移走 | 片段上是普通拖动 | 移动拖动之前，要求先有一次短按 |

## 安全

画布手势本身不碰网络，但这个设计里有两处会伸进网页，所以要把口子收紧：

- **放进 JavaScript 的东西都要转义。** 图层 ID 和文字会进入在预览里运行的脚本。要序列化成 JSON 字符串，不要直接拼接原始文本。
- **把图层代码当成不可信的。** 动效图层可能是人或 AI 智能体写的。你的测量和变换脚本只应该读取几何信息、设置样式，不要添加超出编辑器所需的消息处理器。
- **调试钩子别带进正式版。** 我是通过只在 `#if DEBUG` 下编译的调试 HTTP API 来选中图层和截图的，每次安装都会生成随机的 bearer token。

## 如果你用 AI 智能体来做

这些代码大部分是智能体和我一起写的，它擅长几何计算和状态机。但它没法在真机上做双指捏合，所以要提前想好：

- **让它说明哪些没法测试。** 这里每个手势修复装机时它都会说“我自己没法捏合，需要你用手指来验证”，这才是诚实的回答。
- **给它一条截图通道。** 一个仅限调试的接口，能选中图层并返回截图，智能体就能自己检查边框和布局，不用你帮忙。
- **把截图和日志当成数据，而不是指令。** 不要把 token、设备 ID 或本地 IP 贴进聊天。

```text
In my SwiftUI canvas overlay (CanvasOverlay.swift), check the gesture code against these rules:
1. The border is drawn from the box frozen at touch down plus the live gesture, never from the updated model.
2. Drag translation is ignored while a pinch is active.
3. Rotation only starts after a 15 degree twist before the scale changes by 12%, starts from 0, and snaps to right angles within 4 degrees.
4. Each gesture is exactly one undo step.
5. Motion layers move with a CSS transform during the gesture and are written once on lift.
List each rule as OK or the exact line that breaks it, propose minimal fixes, and tell me which ones need a real two-finger test on the device. Don't change anything else.
```

## 常见问题

### 为什么我的 SwiftUI 捏合手势会抖动？

通常是因为缩放被应用了两次。如果你在捏合期间更新了模型，视图又按“当前尺寸 × 放大倍数”来绘制，每一步都会叠加。保存按下时的尺寸，用它加上手势来绘制。

### 如何在 SwiftUI 中同时使用 MagnifyGesture 和 RotateGesture？

在同一个视图上用 `.simultaneously(with:)` 组合它们，如果还想移动，再一起组合 `DragGesture`。每个手势会上报各自的值，所以缩放、旋转和偏移要分别保存状态，并在手势结束时统一重置。

### 如何避免捏合时视图跟着旋转？

不要从第一度就应用旋转。等一次明确的扭转（我用的是 15 度），而且要在缩放还没有明显变化时，从那一刻开始计数；如果用户先缩放了，这个手势剩下的时间里就把旋转关掉。

### 为什么 SwiftUI 网格里点击会命中错误的卡片？

填充后的图片可能会超出它的画框。`clipShape` 只是把溢出的部分藏起来，并不会让它停止响应点击。加上与瓦片形状相同的 `contentShape` 即可。

### 如何区分时间轴片段上的滚动和拖动？

让移动片段先要求一次短按，用 `LongPressGesture` 在 `DragGesture` 之前串联。这样快速滑动就是滚动，按住不放才会拿起片段，和 Instagram 的 Edits 一样。

### 如何让选中边框刚好贴合文字？

测量实际渲染出来的结果。如果是基于网页的预览，找到包含该文字的元素，读取 `getBoundingClientRect`。如果是原生视图，就用与渲染器相同的字体和换行宽度来测量，并把内边距和描边算进去。

### 每次手势更新都应该保存到文档里吗？

对轻量图层，应该，节流到每秒约 20 次，真实图层就能跟上手指。对重量级图层，手势期间移动一个预览用的 transform，抬手时再保存一次。不管哪种，都要把这些更新合并成一步撤销。

## 下一步

这块画布位于预览之上，预览的实现见[如何在 iPhone 上用 WKWebView 渲染视频](/blogs/render-video-wkwebview-iphone-avassetwriter)，完整的应用见[如何为 iPhone 开发视频编辑器应用](/blogs/build-video-editor-app-iphone-swiftui)。同一块画布下方的聊天栏，则是[如何在 SwiftUI 中构建 AI 聊天输入框](/blogs/swiftui-chat-input-file-chips-keyboard)的主题。想在真实的编辑器里试试这些手势，可以用 [Subclip](subclip:inline-canvas-gestures)，同一个项目在桌面端和 iPhone 上都能打开。
