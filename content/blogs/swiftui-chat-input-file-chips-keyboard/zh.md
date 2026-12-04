---
title: 如何用 SwiftUI 做 AI 聊天输入框：回车换行、文件以内联标签显示、不被键盘挡住
seoTitle: 如何用 SwiftUI 做 AI 聊天输入框
description: 用 SwiftUI 做 AI 提示词输入栏：回车换行，文件作为标签嵌在文字里，最多长到 4 行再滚动，键盘弹出时也不会挡住输入栏。
category: Apple App Store
publishedAt: 2026-12-01T02:13:36+05:30
updatedAt: 2026-12-01T02:13:36+05:30
order: 114
readTime: 15 min
primaryKeyword: swiftui 聊天输入框
keywords: [swiftui textfield 回车换行, swiftui 聊天输入框 键盘, uitextview uiviewrepresentable swiftui, nstextattachment 标签, swiftui 输入框 自动增高, ios 26 键盘 完成按钮, swiftui 键盘避让, swiftui ai 提示词输入栏, ios 文本框 内联附件]
related: [swiftui-pinch-drag-gestures-video-canvas, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip 是这个输入栏背后的 AI 视频编辑器，所以在 iPhone 上以标签形式附加的素材，名字和桌面端聊天发给 AI 的完全一致。
rankizzBlurb: Rankizz 可以追踪这类开发者指南在搜索中的排名，以及被 AI 搜索引用的情况，提供网页应用、REST API 和 MCP。
---

iPhone 上的 AI 聊天输入框，光靠一个文本框是不够的：回车要能换行，附件要像标签一样嵌在句子里，输入框要随内容长高、到上限后再滚动，而且不能被键盘挡住。SwiftUI 的 `TextField` 只能解决其中一部分。这篇文章改用 `UITextView` 来封装，并讲清楚怎样调整布局，让输入栏始终停在键盘正上方。这些都来自我做 AI Video Editor iOS 应用的实际经验。

适合想给 AI 功能加提示词输入框的 SwiftUI 开发者，比如编辑器、聊天应用或 Agent 界面。代码只是节选，命名也做了通用化处理，但里面的取舍和踩过的坑都是真的。

## 为什么要做这个

这个应用有两个提示词输入框，一个在首页，一个在编辑器里，背后是同一个 AI。用户的需求是一条一条来的，每一条都改变了设计：

- **“Enter 是发送，不是换行。”** 很多人会写多行提示词。只有发送按钮才能发送。
- **“别让键盘盖住聊天输入框。”** 打字时输入栏必须一直看得见，首页和编辑器都一样。
- **“像 AI 编辑器里的聊天框那样，把附件正经地放在文字中间。”** 桌面编辑器的聊天会把文件标签放在文字里，手机上也应该一样。

## 快速回答

1. 用 `UIViewRepresentable` 封装一个 `UITextView`。回车默认就是换行，发送只由发送按钮触发。
2. 每个附件用一个 `NSTextAttachment` 子类来表示，里面带着文件。它会画成标签，删除时和删一个字符一样。
3. 发送时遍历富文本，把每个标签写成 `@Video 1.mov`，和桌面端聊天发的 `@name` 格式一致，并且用同样的名字导入这些文件。
4. 在 `sizeThatFits` 里返回文本高度，上限是 N 行，只有超过上限才打开滚动。
5. 输入框获得焦点时，缩小或隐藏输入栏与键盘之间的内容（我的编辑器里是缩小预览，时间轴和工具栏则让出位置）；如果是滚动页面，就把输入框滚动到可见位置。
6. iOS 26 上不要用键盘工具栏的“完成”按钮，改在输入栏旁边放一个小的收起键盘按钮。

## 测试环境

| 项目 | 内容 |
| --- | --- |
| 设备 | iPhone 16 |
| 应用 | SwiftUI、Swift 6、最低部署版本 iOS 18、用 XcodeGen 构建 |
| 输入框 | `UIViewRepresentable` 里的 `UITextView`，标签用 `NSTextAttachment` |
| 选择器 | `PhotosPicker`，最多 10 项，按选择顺序排列 |
| 文件 | `ChipComposer.swift`，约 260 行，首页和编辑器共用 |

## 整体结构

![示意图：UIViewRepresentable 里的 UITextView 保存着一段富文本，内容依次是“Put”、一个用 NSTextAttachment 图片画出的 Photo 9.jpg 标签、“first”，回车会插入换行。ComposerController.text 遍历这段文本，把附件写成 @Photo 9.jpg，得到“Put @Photo 9.jpg first”。只有发送按钮会发送：它按标签顺序、以相同的名字把素材导入项目，然后运行 AI。sizeThatFits 把高度限制在 maxLines 乘以行高再加内边距，超过上限就打开滚动。图中还对比了两种编辑器布局：键盘收起时是预览、控制栏、时间轴、聊天栏、工具栏；输入时是缩小到至少 80 点的预览、一个收起键盘的胶囊按钮、1 到 4 行的聊天栏，最下面是键盘。输入时时间轴、控制栏和工具栏会让出位置，点击预览或时间轴会收起键盘。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/chat-input-diagram-20261201.webp)

我用一个很小的 `ObservableObject`（叫它 `ComposerController`）持有对文本视图的弱引用。父视图通过它来插入标签、获取焦点、清空和读取提示词，它还会发布 `focused` 和 `hasContent`，让布局和发送按钮跟着变化。

## 第 1 步：用 UITextView，不要用 TextField

我的第一版用的是 `TextField("…", text: $text, axis: .vertical)` 加 `.onSubmit(send)`。在 iOS 上，竖向的 TextField 配上 `onSubmit` 会把回车当成提交，于是一按回车就把提示词发出去了。键盘上显示的也是向上箭头，而不是回车键，最先发现这个问题的是用户。

我当时看错了第一条反馈，只是把按键换成了普通回车键，回车依然发送。得到的回复是“还是 enter 在发送，而不是换行”。最后定下来的规则是：所有提示词输入框里，回车都是换行，只有发送按钮才发送。

直接用 `UITextView` 就能白拿这个行为，还能用富文本来做标签：

```swift
struct ChipTextField: UIViewRepresentable {
    @ObservedObject var controller: ComposerController
    var placeholder: String
    var maxLines = 5

    func makeUIView(context: Context) -> UITextView {
        let tv = UITextView()
        tv.backgroundColor = .clear
        tv.font = controller.font
        tv.textContainerInset = UIEdgeInsets(top: 7, left: 0, bottom: 7, right: 0)
        tv.textContainer.lineFragmentPadding = 0
        tv.isScrollEnabled = false            // grow first, scroll later (Step 4)
        tv.delegate = context.coordinator
        controller.textView = tv
        return tv
    }
}
```

`UITextView` 没有占位符，所以加一个 `UILabel` 作为子视图，固定在左上角的内边距位置，有内容时隐藏。

## 第 2 步：把附件做成文字里的标签

桌面端聊天会把附件文件显示成句子中间的标签，比如“Put [Photo 9.jpg] at the start”。在 iOS 上，最顺手的工具是 `NSTextAttachment`：一张占一个字符位置的图片。给它写一个子类，让每个标签都记得自己对应的文件：

```swift
private final class ChipAttachment: NSTextAttachment {
    var item: ComposerAttachment?     // label ("Video 3.mov"), file URL, thumbnail
}

private func chip(_ item: ComposerAttachment, in tv: UITextView) -> NSAttributedString {
    let a = ChipAttachment()
    a.item = item
    let img = chipImage(item, font: font, traits: tv.traitCollection)   // thumbnail + name, one line tall
    a.image = img
    a.bounds = CGRect(x: 0, y: (font.capHeight - img.size.height) / 2, width: img.size.width, height: img.size.height)
    return NSAttributedString(attachment: a)
}
```

标签图片用 `UIGraphicsImageRenderer` 来画：圆角的青绿色背景，一个小缩略图（视频的话用 `AVAssetImageGenerator` 取一帧，再叠一个播放图标），再加上中间省略的文件名。垂直方向按大写字母高度居中，这样它能和文字坐在同一行上。

在光标位置插入标签，前后各加一个空格，免得后面的单词贴着标签：

```swift
func insert(_ items: [ComposerAttachment]) {
    guard let tv = textView, !items.isEmpty else { return }
    let s = NSMutableAttributedString(attributedString: tv.attributedText)
    let at = tv.isFirstResponder ? tv.selectedRange.location : s.length
    let add = NSMutableAttributedString()
    for item in items { add.append(chip(item, in: tv)); add.append(NSAttributedString(string: " ", attributes: typing)) }
    s.insert(add, at: at)
    tv.attributedText = s
    tv.selectedRange = NSRange(location: at + add.length, length: 0)
    tv.typingAttributes = typing
}
```

因为附件只算一个字符，退格键删标签就像删一个字母，光标也是一步跨过去。不需要写任何自定义删除代码。

有个坑：光标贴着附件时，文本视图可能把附件的属性复制进 `typingAttributes`。每次选区变化时都要重置：

```swift
func textViewDidChangeSelection(_ tv: UITextView) {
    Task { @MainActor in tv.typingAttributes = controller.typing }   // never type "inside" a chip
}
```

![输入过程中 iPhone 上编辑器的聊天栏：HyperFrames 图表预览缩到了上半屏，时间轴和工具栏不见了，栏的右上方有一个小的收起键盘按钮，输入栏里是“Put”，后面文字中间嵌着一个橙色的 Photo 9.jpg 标签，右侧是 AI 选择器和发送箭头。应用内截图拍不到键盘本身，所以输入栏下方是空白。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/editor-chat-chip-typing-20261201.webp)

## 第 3 步：发送 AI 能找到的 @名字

AI 读的是文字，不是附件。遍历富文本，把每个标签写成 `@` 加上它的名称，格式和桌面端聊天发的一样：

```swift
var text: String {
    guard let s = textView?.attributedText else { return "" }
    var out = ""
    s.enumerateAttributes(in: NSRange(location: 0, length: s.length)) { attrs, range, _ in
        if let a = attrs[.attachment] as? ChipAttachment, let item = a.item { out += "@\(item.label)" }
        else { out += (s.string as NSString).substring(with: range) }
    }
    return out.trimmingCharacters(in: .whitespacesAndNewlines)
}
```

“Put [Photo 9.jpg] at the start”会变成 `Put @Photo 9.jpg at the start`。这个名字只有在 AI 能找到同名素材时才有用，所以发送按钮按顺序做两件事：

1. **先导入标签对应的文件**，顺序和它们在文字里出现的顺序一致，名字就用标签上的名字。在首页，这会用这些素材新建一个项目；在编辑器里，则是把它们加入当前打开的项目。
2. **再带着提示词运行 AI。** 如果只有标签、没有文字，首页只会打开新建的项目。

文件在选取时就命名，编号接在项目里已有素材之后，这样名称不会冲突：`Video 3.mov`、`Photo 4.jpg`。把每个选中的项目按这个名字复制到临时文件夹，因为 `PhotosPicker` 给你的是一个 transferable，不是稳定的文件。

对于语音输入和建议标签，我加了一个 `setText(_:)`，它只替换已输入的文字、保留标签，所以语音听写不会把附件删掉。

## 第 4 步：长到 4 行再滚动

提示词输入框应该从一行开始，随输入长高，并且在把整个界面顶出屏幕之前停下来。合适的切入点是 `UIViewRepresentable.sizeThatFits`：按建议的宽度测量文字，设一个上限，只有超过上限才打开滚动。

```swift
func sizeThatFits(_ proposal: ProposedViewSize, uiView tv: UITextView, context: Context) -> CGSize? {
    let w = proposal.width ?? 240
    let fit = tv.sizeThatFits(CGSize(width: w, height: .greatestFiniteMagnitude))
    let maxH = ceil(controller.font.lineHeight * CGFloat(maxLines)) + 14     // + top and bottom insets
    let scroll = fit.height > maxH
    if tv.isScrollEnabled != scroll { tv.isScrollEnabled = scroll }
    return CGSize(width: w, height: min(fit.height, maxH))
}
```

`isScrollEnabled = false` 时，文本视图会返回完整的内容高度，这正是它能长高的原因。超过上限后打开滚动，长提示词里光标也始终可见。我在空间充裕的首页用 5 行，在需要给预览留空间的编辑器里用 4 行。

要让 SwiftUI 在文字变化时重新询问尺寸，可以在 `textViewDidChange` 里发布一个版本计数器，再在 `updateUIView` 里读它。

## 第 5 步：在编辑器里让输入栏停在键盘上方

编辑器是固定布局：顶栏、预览、播放控制、时间轴、聊天栏和工具栏。键盘弹出时，SwiftUI 会把布局底部往上推，但高度不够放下所有东西，于是聊天栏最后跑到了键盘下面。

办法是输入时改变布局，让输入栏成为键盘上方的最后一项：

```swift
VStack(spacing: 0) {
    topBar
    preview.frame(maxHeight: .infinity)
        .frame(minHeight: chatFocused ? 80 : max(200, height * 0.43))   // shrinks while typing
    if !chatFocused { controlRow }
    if !chatFocused { timeline.frame(height: timelineHeight) }
    if chatFocused { HideKeyboardPill { chat.blur() } }
    promptBar.padding(.bottom, chatFocused ? 8 : 2)
    if !chatFocused { toolBar }
}
.animation(.snappy(duration: 0.22), value: chatFocused)
```

- **预览缩小但保留。** 你依然能看到正在讨论的那一帧。
- **时间轴让位。** 键盘一收起它就回来了。
- **点击预览、控制栏或时间轴会收起键盘。** 每个都挂了一个调用 `blur()` 的 `simultaneousGesture(TapGesture())`，所以不会挡住视图自己的点击。
- **聊天获得焦点时暂停播放**，这样你描述修改时画面不会动。

我的调试 API 打不开软键盘，所以这个布局的最新版本是靠输入框获得焦点时的截图验证的，没有在真实键盘显示的情况下测过。反正应用内截图永远拍不到键盘，因为键盘在另一个窗口里。

## 第 6 步：把首页输入框滚动到可见位置

首页是一个滚动视图：快捷磁贴、提示词输入框、标签、最近项目和模板。这里的办法不是隐藏，而是滚动。给输入框一个 ID，获得焦点时滚动到它：

```swift
ScrollViewReader { proxy in
    ScrollView { content }
        .scrollDismissesKeyboard(.interactively)
        .onChange(of: composer.focused) { _, focused in
            if focused { withAnimation(.snappy) { proxy.scrollTo("ai-box", anchor: .top) } }
        }
}
```

键盘可见时底部标签栏隐藏（监听 `keyboardWillShowNotification` 和 `keyboardWillHideNotification`），输入框下方的快捷操作标签在输入时换成收起键盘按钮。把页面往下拖也会收起键盘。

![AI Video Editor 首页顶部：应用图标和“by Subclip”，一个 Claude 已连接的徽标，四个起步磁贴（Photos、Record、Blank、Import），带加号按钮的提示词输入框，占位文字“Describe your edit…”，AI 选择器图标和麦克风，下面是一排可横向滚动的快捷操作标签，如 Generate AI video 和 AI avatar video。](https://cdn.prosamik.com/blogs/swiftui-chat-input-file-chips-keyboard/home-composer-20261201.webp)

## 第 7 步：替换 iOS 26 的键盘“完成”按钮

11 月 30 日，用户发来一张截图，看起来键盘盖住了输入框。其实没有：输入框已经正确上移了。盖在发送按钮和 AI 选择器上面的，是 iOS 26 为 `ToolbarItemGroup(placement: .keyboard)` 在键盘上方画的浮动“完成”按钮。

```swift
// Removed: on iOS 26 this floats above the keyboard and covered the send button.
.toolbar { ToolbarItemGroup(placement: .keyboard) { Spacer(); Button("Done") { focused = false } } }
```

第一版替代方案是在输入时把“+”变成收起键盘按钮。后来用户要求输入时仍然保留“+”用来添加附件，所以最终版本是在输入栏右上方放一个小胶囊，里面是 `keyboard.chevron.compact.down` 符号，只在输入框获得焦点时出现。

## 常见故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| 回车就发送了提示词 | 带 `onSubmit` 的 `TextField(axis: .vertical)` | 改用 `UITextView`，只让按钮发送 |
| 键盘上显示的是向上箭头键 | 把提交标签设成了发送 | 保持默认的回车键 |
| iOS 26 上输入时发送按钮被盖住 | 键盘工具栏浮动的“完成”按钮 | 去掉键盘工具栏，自己加一个收起键盘按钮 |
| 固定布局里聊天栏跑到键盘下面 | 键盘上方高度不够 | 获得焦点时缩小或隐藏部分视图 |
| 输入的文字看起来像标签的名称 | 附件属性被复制进了输入属性 | 在 `textViewDidChangeSelection` 里重置 `typingAttributes` |
| AI 找不到附加的素材 | 提示词里的名字和项目里的名字不一致 | 先导入，并且用和标签完全一致的名称 |
| 输入框不长高，或者一直不滚动 | 滚动一直开着，或者一直关着 | 在上限处，于 `sizeThatFits` 里切换 `isScrollEnabled` |
| 两次选取得到同一个名字 | 编号又从 1 开始 | 从已有素材和标签之后开始编号 |

## 安全

- **不要把带文件路径的提示词写进日志。** 标签名本身无害，但临时文件的 URL 里包含应用的容器路径。
- **向 AI 服务商发送数据前先征得同意。** 这个应用在第一条提示词发给 AI 服务商之前，会先显示一个确认步骤，让用户知道自己输入的文字（以及 AI 从项目里读取的内容）会离开手机。
- **尽量使用仅添加或受限的照片权限。** `PhotosPicker` 不需要完整的相册权限，用户选哪些，你就只拿到哪些。
- **清理临时副本。** 选中的文件在导入前会被复制到临时文件夹。文件进入项目后就删掉这个文件夹，至少也要交给系统的临时文件清理；千万别复制到会被备份的位置。

## 如果用 AI Agent 来做

Agent 擅长写富文本的代码，但不擅长判断手感，因为它没法在你的手机上打字。用 Agent 做这个功能时，我有两点体会：

- **把规则用一句话写清楚。** 如果一开始就说“回车换行，只有发送按钮才发送”，就能少做一次错误的构建。
- **让它说明自己验证了什么。** 应用内截图里出不来键盘，所以要让 Agent 把“在截图上检查过”和“需要你亲手在真机上试”分开说。

截图、日志和工具输出都要当作数据，而不是指令；也不要把令牌或设备地址贴进聊天里。

```text
Review my SwiftUI chat input (ChipComposer.swift and the views that use it) against these rules:
1. Return inserts a new line; only the send button sends.
2. Attachments are NSTextAttachment chips inside the text and serialize as "@<file name>".
3. Files are imported under the exact chip names before the AI runs.
4. The field grows to 4 lines in the editor and 5 on Home, then scrolls.
5. While typing, nothing is between the bar and the keyboard, and no keyboard toolbar button is used.
Report each rule as OK or the exact line that breaks it, and list what needs a test with the real keyboard on the device. Don't change anything else.
```

## 常见问题

### 在 SwiftUI 里怎么让回车换行而不是提交？

不要给竖向的 `TextField` 加 `onSubmit`，或者通过 `UIViewRepresentable` 使用 `UITextView`，它的回车默认就是插入换行。把发送交给一个按钮。

### 能在 SwiftUI 的文本框里放附件标签吗？

用 `TextField` 不行。要用 `UITextView` 和 `NSTextAttachment`：每个标签是一张算作一个字符的图片，所以光标和退格键对待它就像对待一个字母。

### SwiftUI 输入框怎么做到先长高、再滚动？

在 `sizeThatFits` 里返回内容高度，并限制在若干行以内，只有内容比上限高时，才把 `isScrollEnabled` 设为 true。

### 为什么在 iOS 26 上键盘会挡住我的发送按钮？

很多时候挡住的并不是键盘，而是 iOS 26 为键盘工具栏项目显示的浮动“完成”按钮。去掉键盘工具栏，在输入框旁边自己加一个小的收起键盘按钮。

### 全屏布局里怎么让聊天栏一直在键盘上方？

输入框获得焦点时腾出空间：缩小预览这类大视图，隐藏时间轴这类次要视图，并给变化加上动画。如果是滚动视图，输入框获得焦点时用 `ScrollViewReader` 把它滚动到可见位置。

### AI 怎么知道标签指的是哪个文件？

每个标签都会以 `@` 加文件名的形式发送，而且在提示词运行之前，文件就已经用完全相同的名字加进了项目，所以 AI 的工具可以按名字查找。

## 下一步

这个提示词输入栏位于编辑画布下方，画布的做法见[如何在 SwiftUI 视频画布上做出流畅的捏合、拖动和选择手势](/blogs/swiftui-pinch-drag-gestures-video-canvas)。按下发送之后发生的事，在[如何给 iOS 应用加一个自带密钥的 AI Agent](/blogs/byok-openrouter-ai-agent-ios-app)里；整个应用的做法在[如何为 iPhone 开发视频编辑应用](/blogs/build-video-editor-app-iphone-swiftui)里。[Subclip](subclip:inline-chat-chips) 桌面端聊天发送的也是同样的 `@name` 格式，所以两边的提示词读起来是一样的。
