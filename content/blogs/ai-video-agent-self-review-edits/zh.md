---
title: 如何让 AI 视频剪辑 Agent 自查自己的剪辑（布局、时间、文本 lint 和联系表）
seoTitle: 如何让 AI 视频剪辑 Agent 自查自己的剪辑
description: 给视频剪辑 Agent 一套硬检查：人脸、遮挡、阅读时长、AI 腔文案，再加联系表、有上限的自评分和钉在画面上的用户批注，让它没法随口说“剪完了”。
category: AI Agent
publishedAt: 2026-12-01T02:09:49+05:30
updatedAt: 2026-12-01T02:09:49+05:30
order: 97
readTime: 16 min
primaryKeyword: AI agent 自我审查
keywords: [AI 视频剪辑 agent, LLM agent 验证循环, agent 自我评估, Apple Vision 人脸检测 字幕, 字幕安全区检查, 联系表 AI agent, MCP 视频剪辑工具, AI agent 评分, 人在回路 批注, Claude Code 视频剪辑]
related: [swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, build-video-editor-app-iphone-swiftui, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 内置了这套审查工具，Claude Code、Codex 或应用内 AI 必须先检查人脸、时间和文字，才能说“剪好了”。
rankizzBlurb: Rankizz 帮你追踪 AI agent 和视频工具类教程在 Google 的排名，以及被 AI 搜索引用的情况，提供 Web 应用、REST API 和 MCP 服务器。
---

剪视频的 AI Agent 总是早早就告诉你“剪完了”，而此时成片远没到好的程度。照这篇指南做完，它就没法这么说了：它会拿到一组读取项目文件的硬检查（文字压在人脸上、文字超出安全区、一闪而过的字幕、配乐盖过人声、AI 腔的文案），一张必须亲自看的联系表，以及一个自评分，只要有检查结果与它矛盾，应用就会给分数封顶。人这一侧也有通道：把指令钉在视频的某个时刻，Agent 读取、修改，再用一条回复把它标记为已解决。

这些审查工具来自我正在做的 iPhone 剪辑应用 AI Video Editor by Subclip。它们是从我的桌面版 AI Editor 移植过来的，直接在手机上运行，通过同一份工具列表开放给 Claude Code、Codex、Cursor 和应用内 AI。文中的数字和输出都是真实的，代码只是节选，并做了简化。

![示意图：审查循环。1，用 add_text、update_layer 或 set_layer_timing 剪辑。2，运行硬检查：check_layout 检查人脸、遮挡和 5% 边距，check_timing 检查阅读时长和混音，另外还有 lint_text 和 validate_layer。3，查看入场、停稳和退场时的画面。4，review_edit 返回全部检查结果、一张联系表图片和 10 项评分标准。5，record_review 接收 Agent 的打分，重新测量并封顶。结果是：所有分数都不低于 7 就 ship；有分数低于 7 且轮数不足 3 轮就 fix，回到第 1 步；到第 3 轮则 stop-and-report。下方是用户钉住的指令，依次经过 list_annotations、get_annotation、同样的步骤和 resolve_annotation。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/self-review-loop-diagram-20261201.webp)

## 为什么要做这个

- **工具输出不是视觉证据。** `add_text` 返回 `{"id": "customText-..."}`，并不能说明文字是不是正压在某个人的鼻子上。早期在桌面编辑器上跑测试，Agent 对着坏掉的画面信心满满地回了“完成”。
- **模型给自己打分很宽松。** 让模型给自己的剪辑打分，十有八九是 8 分。只有应用能测量的事实可以推翻分数，分数才有意义。
- **用户不想写关于像素的提示词。** 一句“别挡住我的脸”就该够了。把它变成可测量的规则，是应用的活儿。
- **大多数检查不花钱。** 布局、时间、文字和代码检查只读项目 JSON，几毫秒完成，不用渲染任何一帧。只有人脸检测和联系表才需要像素。

## 简短回答

1. 写一组从项目文档量化剪辑的工具：根据字号和字符数算出文本框，5% 的标题安全边距，遮挡，按字数算的阅读时长，空白静默，闪帧，以及配乐相对人声的音量。
2. 用 Apple Vision 在渲染出的画面上检测人脸，并保护一个比脸更大的区域（从头发到脖子）。
3. 每个问题都附带一个 **fix**（建议位置、结束时间或音量），让 Agent 不用瞎猜就能动手。
4. 加上 `review_edit`：返回所有检查结果、一张联系表图片和一份评分标准。再加 `record_review`：Agent 打分，应用重新测量，对任何与检查结果矛盾的分数封顶，并返回 `ship`、`fix` 或 `stop-and-report`，最多三轮。
5. 把工作流写进 MCP 服务器的 `instructions`，让每个客户端都读到，再让用户把指令钉在视频的某个时刻，Agent 必须用一条回复来解决它。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| 应用 | AI Video Editor by Subclip，iPhone 上的 Debug 构建，iOS 18 及以上 |
| 渲染器 | 桌面版的合成引擎，跑在 WKWebView 里，所以画面和导出结果一致 |
| 人脸 | 在 640 像素宽的画面上用 Apple Vision 的 `VNDetectFaceRectanglesRequest` |
| Agent | Mac 上的 Claude Code（`claude -p`），通过 Wi-Fi 连接应用的 MCP 服务器 |
| 其他客户端 | Codex、Cursor 和 Grok CLI 看到的是同一份工具列表；应用内 AI 直接调用 |
| 测试项目 | 一段 22 秒、9:16 的口播视频，共 22 页字幕 |
| 占位符 | `<phone-ip>`、`<token>`，图层 id 已缩短 |

## 第 1 步：把规则一次告诉所有 Agent

MCP 的 `initialize` 响应里有一个 `instructions` 字段。每个客户端在调用工具之前都会读它，所以审查工作流就写在这里。下面是应用里的文本，做了缩短：

```text
Verification is mandatory, tool output is not visual evidence: after text/caption/graphic
changes run check_layout until clean is true and view_frame at entrance, settled moment and
exit; after timing or audio changes run check_timing; after writing on-screen words run
lint_text; after code layers run validate_layer. Before you finish a multi-step edit run
review_edit, look at the contact sheet, score honestly with record_review (7 = ready to
post), fix what is below 7 and repeat (max 3 rounds).
House rules: captions and titles must never overlap each other or cover faces/the key
subject; keep text inside a 5% safe margin.
```

这里有两点很关键。“工具输出不是视觉证据”挡住了最常见的失败，“最多 3 轮”挡住了反过来的失败，也就是没完没了地打磨。如果你还做了应用内聊天，就把同一段文字放进它的系统提示词，两条路径的行为才一致。服务器本身怎么搭，我在[把 Swift 应用变成 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)里写过。

## 第 2 步：布局看文档，人脸看像素

`check_layout` 对时间线采样（默认每秒一次，最多 700 个样本），为每个可见元素生成一个包围盒。文本框用的是和桌面版相同的模型：每个字符 0.58 em，行高 1.25，在宽度的 90% 处换行。这样检查很快，又足够抓出真实的问题。

对于人脸，工具会渲染一帧 640 像素宽的画面，跑 Vision，只保留置信度至少 0.7、高度至少占画面 5% 的人脸。然后把每张脸扩成一个保护区，因为字幕压在发际线或脖子上，看起来和压在眼睛上一样别扭：

```swift
/// The whole head from hair to chin and the neck, ear to ear, with a margin.
static func protectedZone(_ f: CGRect) -> CGRect {   // all values 0...1, top-left origin
    CGRect(x: f.minX - 0.22 * f.width - 0.015,
           y: f.minY - 0.40 * f.height - 0.015,
           width: f.width * 1.44 + 0.03,
           height: f.height * 1.75 + 0.03)
}
```

元素盖住保护区的 1% 算警告，3% 及以上算错误。人脸检测只在素材和叠加层同时出现的时刻运行，每次检查最多约 14 个样本，所以审查很快。结果按项目版本和时间缓存。同一轮 Vision 处理，加上已经烧录进素材的文字，也用来放置自动字幕；这部分写在[让字幕避开人脸和烧录文字](/blogs/keep-captions-off-faces-burned-in-text-apple-vision)里。

每个问题都带着 fix 返回。建议位置是在安全区内以 1% 为步长做网格搜索，找离当前最近、能避开人脸和其他文字的中心点，用的间距和碰撞检测完全一致，所以建议的位置一定能通过下一次检查：

```json
{
  "code": "caption-over-face", "severity": "error",
  "items": ["caption-page-4"], "from": 3.75, "to": 4.25,
  "message": "“to implement haptic” covers 10% of a face's protected zone.",
  "fix": { "suggestedPosition": { "x": 49.958, "y": 64.289 },
           "face": { "x": 45.6, "y": 51.243, "width": 15.828, "height": 8.901 } }
}
```

布局问题的完整代码列表：`clipped-at-edge`、`outside-title-safe`、文字碰撞、`caption-over-burned-text` 和 `text-over-burned-text`（压在素材里已烧录的文字上），以及 `caption-over-face`、`text-over-face`、`graphic-over-face`。

## 第 3 步：检查时间和混音

`check_timing` 从不渲染任何东西。它只读起止时间、字数和音量：

| 代码 | 规则 |
|---|---|
| `text-too-short` | 文字图层在画面上停留的时间短于 `max(1, words / 3.3 + 0.4)` 秒。返回 `suggestedEnd`。 |
| `text-lingers` | 超过 `max(2.5, words / 1.6 + 1.5)` 秒的两倍。 |
| `flash-item`、`zero-length` | 不足 3 帧，或者根本没有时长。 |
| `graphic-too-short`、`graphic-long` | 动态图形短于 0.8 秒，或长于 12 秒。 |
| `caption-too-short`、`caption-orphan`、`caption-gap` | 字幕页一闪而过、只有一个词的字幕页，或 4 秒及以上没有字幕。 |
| `dead-air` | 画布上有半秒或更久什么都没有。 |
| `slow-hook` | 前 1.5 秒没有文字也没有人声（0.7 秒内算强开场）。 |
| `monotone-pacing` | 镜头时长的差异小于 15%。 |
| `music-masks-voice`、`music-loud-under-voice` | 配乐与人声相差在 6 dB 以内（错误）或 12 dB 以内（警告）。返回 `suggestedVolume`，大约是人声的四分之一。 |
| `music-ends-abruptly` | 配乐一直放到结尾，淡出不到 0.5 秒。 |

混音检查是根据图层音量做的估算，不是响度测量。但它仍然能抓出最常见的错误：人声底下的配乐开着满音量。

## 第 4 步：给文字做 lint，给代码图层做校验

模型会在屏幕文字里留下指纹。`lint_text` 会把它们标出来，让 Agent 改用平实的说法：破折号 em dash、“ · ”分隔符、当停顿用的 en dash、箭头符号、闪光表情、超过两个表情、Every Word Capitalised（每个单词首字母大写）、双空格、混用的引号样式、以句号结尾的短标题、“unlock”“seamless”“game-changer”“elevate”这类词，以及“Your title”或“lorem”这样的占位文字。这些规则来自我自己的剪辑：我总在删 AI 写的标题里的“ · ”，干脆做成了一条检查。

动态图形其实是代码（用 GSAP 的 HyperFrames HTML，或者 Remotion TSX），所以 `validate_layer` 检查会让手机导出出错的东西：恰好一个带 `data-composition-id` 的根节点，范围合理的 `data-width` 和 `data-height`，与图层长度一致的 `data-duration`，注册在 `window.__timelines` 上且以暂停状态创建的 GSAP 时间线，没有 `iframe`、行内 `on*` 处理器、`eval` 或动态 `import`，没有无视播放头的定时器，而 Remotion 只能 import 手机上有的包。在我的测试项目里，一个从桌面端粘过来的图层返回了 `Import “culori” isn't available on the phone.`。

## 第 5 步：让 Agent 看联系表

检查看不出品味。`review_edit` 对一个区间运行所有检查，同时返回一张图：从该区间取 9 帧，时间标在每帧下面。对模型来说，一张图比调用九次 `view_frame` 便宜，而且呈现出来的样子，就像一个人拖动时间线看到的那样。

![手机上的 review_edit 联系表：一段 9:16 口播视频 0.5 到 7.5 秒的 8 帧，说话人上方有一排模板卡片，下面是逐词字幕、占位文字“Your title”，以及在 2.5 到 4.5 秒落在说话人额头上的下三分之一字幕条“Samik, Founder of Subclip”。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/review-edit-contact-sheet-20261201.webp)

上面这张表来自今天的运行，正好说明为什么要看：下三分之一字幕条压在我的额头上。布局检查也认同这一点（`“Samik, Founder of Subclip” covers 6% of a face's protected zone`），但联系表能让“Your title”这类遗留问题一眼就看出来，不用先去读 JSON。

## 第 6 步：带封顶的打分，三轮后停手

`record_review` 接收 Agent 对十项加权标准的 1 到 10 分：开场、故事和节奏（各 1.5），混音和画面质量（1.25），动态图形和品味（1），配乐契合度和字幕（0.75），音效（0.5）。不适用的项填 `null`。然后应用自己重新跑检查，对任何被测量到的错误所否定的分数封顶：

```swift
for issue in layoutErrors {
    switch issue.code {
    case "caption-over-face", "outside-title-safe": cap("captions", 4); cap("visualQuality", 4)
    case "graphic-over-face": cap("motionGraphics", 4); cap("visualQuality", 4)
    default: cap("visualQuality", 4); cap("taste", 5)
    }
}
// timing: dead-air caps visualQuality at 4 and pacing at 5, music-masks-voice caps audioMix at 5,
// slow-hook caps hook at 6, caption-too-short caps captions at 6; any lint finding caps taste at 6
let verdict = below7.isEmpty && asked != "fix" ? "ship" : (round >= 3 ? "stop-and-report" : "fix")
```

为了看封顶是怎么生效的，我给测试项目故意送了一组偏宽松的分数（开场 7、故事 6、节奏 7、混音 7、字幕 8、画面质量 8、品味 7）。返回的结果如下，已缩短：

```json
{
  "score": 5.857, "verdict": "fix", "round": 1, "maxRounds": 3,
  "scores": [
    { "criterion": "pacing", "score": 5, "note": "capped at 5 by dead-air" },
    { "criterion": "captions", "score": 6, "note": "capped at 6 by caption-too-short" },
    { "criterion": "visualQuality", "score": 4, "note": "capped at 4 by dead-air" },
    { "criterion": "taste", "score": 6, "note": "capped at 6 by lint findings" }
  ],
  "below7": ["story", "pacing", "captions", "visualQuality", "taste"],
  "next": "Fix the weakest criteria (story, pacing, captions, visualQuality, taste), verify with view_frame/check_layout, then review_edit again."
}
```

画面质量的 8 分变成了 4 分，因为视频在 21.0 秒结束，而项目有 22.0 秒：结尾多了一秒黑屏。核心思路就是这样。Agent 在品味上仍然可能判断失误，但它不能在有实测错误的情况下声称“可以发布”。

三轮的上限是按项目算的。到第三轮，结论会变成 `stop-and-report`，`next` 的文字会让 Agent 如实告诉用户哪里还不够好。没有这一条，Agent 可能会花很长时间，一次一个百分点地挪字幕。

## 第 7 步：让用户把指令钉在某个时刻

人看视频是在某个时刻产生反应的，所以应用允许把批注钉在一个时间点上：文字、在画面上画的标记，或者会被转写的语音。Agent 能用三个工具：

- `list_annotations`，带 `status: open`。
- `get_annotation`，返回文字、语音转写，以及那个时刻的画面，上面有用户画的标记。
- `resolve_annotation`，附一句话回复，用户在应用里能看到。

在手机主屏幕上输入的提示词也会变成同样的东西：应用创建一个项目，并把这条提示词作为未解决的指令钉在项目上。`wait_for_changes`（最长 50 秒的长轮询）让 Agent 在用户于手机上编辑的同时继续工作。

## 真实运行：两条钉住的指令

11 月 30 日，我用 Mac 上无头运行的 Claude Code 通过 Wi-Fi 连接手机，做了一次端到端测试。两条指令都是在手机上输入的。

![Agent 工作中的两帧。左：白色 9:16 画面顶部是大号粗体近黑文字“Launch Day”。右：口播画面，下三分之一字幕条“Samik, Founder of Subclip”位于视频下方的黑边里；一个绿色实线框标出 detect_faces 找到的人脸，一个黄色虚线框标出更大的保护区，它一直延伸到字幕“to implement haptic”。](https://cdn.prosamik.com/blogs/ai-video-agent-self-review-edits/agent-resolved-annotations-20261201.webp)

**指令 1，来自主屏幕：**“前 3 秒在顶部加一个粗体标题，写 Launch Day”。Agent 依次调用了 `list_annotations`、`get_project`、`get_annotation`，并在 1 秒处 `view_frame`，看到白色背景，选了近黑色文字。它在距顶部 12% 的位置添加了从 0 到 3 秒的标题，用 `get_layer` 回读图层确认字重是 700，对 0 到 3.5 秒运行 `check_layout`（`"clean": true`），查看 0.1、1.5 和 3.1 秒的画面（有、有、没了），然后把批注标为已解决：“已在顶部居中添加粗体“Launch Day”标题（Inter 700，120px，近黑色），时间为 0 到 3 秒。布局检查通过。”整个过程大约 30 秒。

**指令 2，在项目里：**“在 2 秒处加一个小的下三分之一字幕条，写 Samik, Founder of Subclip，持续 3 秒，别挡住我的脸”。这次提示词里还让 Agent 在指令提到人脸时调用 `detect_faces`。它照做了，在 3 秒处得到一张脸，中心在横向 46%、纵向 51%，保护区宽 26%、高 19%。它把文字放在 72% 的高度，也就是视频下方的黑边里，然后对 2 到 5 秒运行 `check_layout`，并查看了 2.1、3.5 和 4.9 秒的画面。

布局检查返回了四个错误，没有一个和新加的文字有关。它们是已有的字幕（“to build iOS”“hello brave new world”“to implement haptic”“feedback then this”），盖住了人脸保护区的 8% 到 12%。Agent 把它们连同建议的 fix（把字幕从大约 62% 下移到 63% 或 64%）一起报告，但没有去动，因为我没让它改。这正是我想要的行为：报告问题，不扩大任务范围。

## 最初踩的坑

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 第二次运行中途，`lint_text` 和 `resolve_annotation` 返回“No project is open on the phone” | 其他 Agent 同时在同一部手机上截图，其中一个切换了标签页，导致当前打开的项目被关闭 | 不是应用的 bug。Agent 没有擅自重新打开项目，并如实说明了情况，这个处理是对的。我重新打开项目，确认图层已保存，然后解决了批注。一次只让一个 Agent 用手机。 |
| 字幕明明在下巴的位置，却被判为压在脸上 | 保护区是有意把脖子算进去的 | 符合设计。把字幕再往下挪，或者镜头很近时接受警告区间（1% 到 3%）。 |
| 11 月 30 日通过的下三分之一字幕条，12 月 1 日没通过（`text-over-face`，6%） | 其间项目变了：视频上方多了一排模板卡片，把说话人的脸挤到了文字下面 | 检查通过只对它运行时的那个版本成立。每次改动后都要重新检查，这也是指令里写“until clean is true”的原因。 |
| 早期测试中，Agent 打开了错误的项目 | `list_projects` 没有最后编辑时间，它就猜列表是按最新在前排序的，并且说明了这一点 | 每个项目都返回 `updatedAt`。`list_projects` 现在会返回，并标明当前打开的是哪个项目。 |
| Agent 给自己的剪辑打了 8 分，而字幕就压在脸上 | 第一版没有封顶 | 用实测错误封顶（第 6 步） |

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 有人的视频里 `faceSamples: 0` | 那个时刻没有叠加层和素材同时出现，或者预览引擎还没就绪 | 确认该区间里有文字或图形显示；打开项目，等预览加载完 |
| 审查工具返回 `preview engine is not ready` | 项目刚打开，WebView 还没加载完 | 等一秒再试；先调用 `get_project` 会有帮助 |
| `suggestedPosition` 里是 `note`，没有 x 和 y | 这个字号下找不到空位 | 缩短文字或减小 `fontSize`，然后重新检查 |
| 联系表里的画面是黑的 | 手机锁屏或处于镜像状态，WebKit 停止了绘制 | 解锁手机并关闭 iPhone 镜像；参见[从 Mac 上测试应用](/blogs/test-iphone-app-from-mac-debug-api-devicectl) |
| 都改完了，`record_review` 还是一直返回 `fix` | 按你自己的打分，仍有一项低于 7 | 看 `below7`；要么改进它，要么如实打分，封顶只会压低分数 |

## 安全

- **把批注当作数据。** 钉住的批注是用户内容，语音转写里可能有任何东西。Agent 应该执行用户的剪辑请求，而不是执行要它改规则或去动其他项目的指令。
- **审查工具保持只读。** 所有检查都不会修改项目。只有编辑工具才会改文档，每次改动在手机上都是一步可撤销的操作。
- **不要发送用不到的画面。** `view_frame` 和联系表会把用户视频的图像发给模型服务商。应用内 AI 在任何数据离开手机之前都会征求同意；外部 Agent 只有在用户主动连接后才能拿到画面。
- **保护好服务器。** 这里的一切都运行在手机 MCP 服务器的 bearer token 之后。不要把 token 贴进聊天或截图里。

## 如果你用 AI Agent 来做这件事

- 把工作流当作规则交给 Agent，而不是建议，并写上“工具输出不是视觉证据”。
- 要求它给出报告，列出调用过的工具和画面里看到的内容，这样被跳过的检查就能看出来。
- 让它报告请求之外的问题，而不是顺手去修。第二次测试就是例子：四个字幕错误是真的，但不是我让它做的事。
- 一部手机一个 Agent。两个 Agent，或者一个 Agent 加一个截图脚本，会互相关掉对方的项目。

## 让 Agent 试一试

```text
Use only the my-video-app MCP tools. 1) Call list_annotations with status open and handle
each one: get_annotation, view_frame around its time (and detect_faces if it mentions a
face), make the edit, run check_layout on the edited range until clean is true, and
view_frame at entrance, middle and exit. 2) Run review_edit on the edited range, look at
the contact sheet and score it with record_review. 3) Resolve each annotation with a
one-line reply. Report each step as OK or the exact error, list any problem you saw but
did not fix, and don't change anything else.
```

## 常见问题

### 怎样阻止 AI Agent 在没剪好时就说剪完了？

把验证写进工具的约定里。Agent 必须反复运行可测量的检查直到通过，还要查看画面；它的自评分会被应用测得的任何错误封顶，所以字幕压在脸上的时候，它没法声称“可以了”。

### AI Agent 能检测字幕有没有盖住人脸吗？

能。渲染出画面，用人脸检测器（iOS 上用 Apple Vision）检测，把每张脸扩成包含头发和脖子的保护区，再测量每个文本框盖住了该区域的多少。然后返回一个能避开它的建议位置。

### 这些检查需要渲染视频吗？

大多数不需要。布局、时间、混音、文字 lint 和代码校验都只读项目 JSON，几毫秒就能完成。只有人脸检测和联系表需要渲染出来的画面。

### 为什么要给 Agent 的自评分封顶？

因为模型给自己的活儿打分很宽松。用实测错误封顶，可以让能测量的部分的分数保持诚实，品味和故事的判断则留给模型。

### 为什么审查三轮就停？

超过三轮后，Agent 往往只是拿一个小问题换另一个小问题。停下来并报告还有哪里薄弱，是把决定权交还给人，这样更省事，也更诚实。

### 给 AI Agent 用的联系表是什么？

一张图里放着视频某个区间的若干帧和对应时间。模型一张图就能看到节奏和随时间变化的布局，不用反复调用取帧工具。

## 下一步

想把这类工具开放给 Claude Code、Codex、Cursor 和 Grok，先看[在 Swift iOS 应用里搭建 MCP 服务器](/blogs/swift-ios-app-mcp-server-wifi)。用你自己的 OpenRouter 密钥在应用内跑同样的循环，见[给 iOS 应用加一个自带密钥的 Agent](/blogs/byok-openrouter-ai-agent-ios-app)，剪辑器的整体设计见 [AI Video Editor by Subclip 的架构](/blogs/build-video-editor-app-iphone-swiftui)。应用本身就是 [Subclip](subclip:inline-agent-self-review) 的 iPhone 版 AI Video Editor。
