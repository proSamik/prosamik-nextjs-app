---
title: 我用 Claude Code 做了 App Store 截图、产品页头图和搜索结果视频
seoTitle: 用 Claude Code 制作 App Store 截图、头图和搜索视频
description: Claude Code 在 Figma 和 HyperFrames 里做出 12 张 App Store 截图、一张产品页头图和一段搜索结果视频，再通过网页或 API 上传，全程复盘。
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store 截图生成, app store 截图制作, app store 截图尺寸 2026, app store 产品页头图, app store 搜索结果视频, claude code 做 app store 截图, ai 生成 app store 截图]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip 是一款带 macOS 应用和 MCP 工具的 AI 视频编辑器，agent 可以用它生成 App Store 截图和预览视频需要的 AI 手部、人像和数字人口播视频。
rankizzBlurb: Rankizz 追踪 App Store 关键词排名，以及你的应用相关文章在搜索中的排名和 AI 搜索引用情况，新商店页面上线后正好拿来检验效果。
---

我只给 Claude Code 布置了一个任务：为我的 iOS 应用 Viral Captions（[Subclip](subclip:inline-viral-captions) 出品）的 2.0 版做出整套 App Store 商店素材。具体是 6 张 iPhone 截图、6 张 iPad 截图、新的产品页头图，以及一段 5 秒的搜索结果视频，全部上传到 2.0 草稿里。它在一个终端会话里全部搞定：通过 MCP 服务器操控 Figma，用上应用的真实界面、AI 图片和数字人，再加上 ImageMagick、HyperFrames 和 App Store Connect API。

这篇按顺序完整记录这次运行，包括出问题的地方。适合想要一个用自己真实应用、而不是套模板的“App Store 截图生成器”，并且乐意让 agent 代劳点点点的独立开发者。你需要一台 Mac、Figma、Claude Code（或其他支持 MCP 的 agent），以及一个 App Store Connect 账号。

![Viral Captions 2.0 最终的六张 iPhone App Store 截图并排放在白色到长春花蓝的渐变背景上。1：Subclip 标志，“Add viral captions in one tap”，其中“in one tap”是藏青色手写体，一只手握着 iPhone，屏幕上是一个男人和字幕“Dynamic Captions”。2：“12 caption styles that keep them watching”，配 Styles 网格，Spotlight 卡片弹出。3：“Every word perfectly timed”，配编辑器、一位穿芥末黄毛衣的女性，字幕时间轴弹出。4：“Captions in 99 languages”，语言标签弹出。5：“Export in 1080p ready for every feed”，导出设置卡片（Size 1080x1920、Frame rate 30 fps、Format MP4、Save to Photos）弹出。6：“Make it yours fonts and colors”，颜色行弹出。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![示意图：八步流水线。1 参考竞品截图板，为 2 通过 Talk to Figma MCP 在 Figma 中设计提供风格，设计产出图层交给 3 应用的真实界面，真实界面填充 Screen 图层，进入 4 清理（9:41、去掉价格）。弹出卡片的裁剪交给 5 AI 数字人和手部，封面页交给 6 3840x1646 的头图，同一套品牌交给 7 1920x1280、5 秒的搜索视频，PNG 和 MP4 文件交给 8 通过网页或 API 上传。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 简短回答

1. 在一个 Figma 文件里收集 5 到 10 套竞品截图，挑一种风格照着做。
2. 用 Talk to Figma MCP 服务器把 Claude Code 连到 Figma，让它把每一页都做成独立图层：背景、屏幕、设备边框、弹出卡片、标题。
3. 在真机上获取应用的真实界面。我推荐用 [Mirror Howl](/projects/mirror-howl) 的 MCP 服务器：agent 自己打开应用、导航、截图。加上只在调试版生效、能直接打开某个界面的启动参数，速度会快很多。
4. 清理每张截图：状态栏改成 9:41，去掉价格、套餐和 credits。
5. 用 AI 生成纯绿幕的人物和手部，再抠掉绿色，把你的真实界面放进去。
6. 制作 3840x1646 的头图和 1920x1280 的搜索结果视频（HyperFrames，5 秒，无缝循环）。
7. 在 App Store Connect 里拖入文件上传，或者用 App Store Connect API：截图走截图组，头图和搜索视频走 App Asset Library。

## 工具配置

| 工具 | 在这次运行中做了什么 |
|---|---|
| Claude Code | agent 本身。在一个终端会话里驱动下面所有工具 |
| Talk to Figma MCP | 开源的 Figma 插件加 WebSocket MCP 服务器。在 Figma 里搭建和修改每一页 |
| Mirror Howl MCP | 我做的 Mac 应用和 MCP 服务器，用于真实的 iPhone、iPad 和 Android 屏幕：启动、点击、滑动、截图。获取真实界面的推荐方式 |
| [Subclip MCP](subclip:inline-tools-table) | 用 `generate_ai_media` 生成手部和平板图片、一张创作者人像，以及数字人口播视频 |
| HyperFrames | 把 HTML 加 GSAP 渲染成 MP4，用来做搜索结果视频 |
| ImageMagick | 清理状态栏、裁剪、绿幕抠像、拍平成不带 alpha 的 PNG |
| App Store Connect API 密钥 | 一个 `.p8` 密钥，放在仓库之外的 `~/.appstoreconnect/`，由一个小 Node 脚本签发短时 JWT |

![示意图：一个 agent、三个 MCP 服务器和几个命令行工具。中间是在一个终端会话里运行的 Claude Code。它连接 Talk to Figma MCP（框架、文本、图片填充、克隆、导出）做设计；连接 Mirror Howl MCP（launch_app、tap_element、swipe、screenshot）获取真实界面；连接 Subclip MCP（generate_ai_media 生成图片和数字人）生成 AI 媒体；再用 shell 工具（ImageMagick、HyperFrames、App Store Connect API）编辑、渲染和上传。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## 第 1 步：选一种参考风格

先照搬一种已经被验证有效的风格，而不是自己发明。我把竞品的 App Store 截图板收集到一个叫 Overview 的 Figma 页面里，分浅色和深色两部分，最后选了 Captions AI 的风格：白色到长春花蓝的渐变、顶部一句短标题、手机居中、一张卡片从屏幕里弹出来。

然后我把规则写下来，让 agent 每一页都照着做：

- 渐变在手机后面，绝不能盖在手机前面。
- 标题用 Inter Regular，两行：在 1290 px 宽的页面上，第一行约 135 到 139 px，第二行约 110 px。
- 只有封面用手写体标语。
- 每一页都要有真实的应用界面。
- 只在 iPhone 封面上放一只手，只在 iPad 封面上放两只手。

写这样的规则，是成本最低的质量控制。后面每一次修正（“字太大了”“渐变怎么盖到手机上了”）都变成规则里的一行，而不是一长串聊天。

## 第 2 步：用 Talk to Figma MCP 在 Figma 里设计

Talk to Figma MCP 让 Claude Code 能创建和编辑真正的 Figma 图层：框架、矩形、文本、本地文件图片填充、克隆、设置父级、移动、调整尺寸、填充、描边、圆角、重命名、删除和导出。Claude 加入插件的频道，读取文档，在一个叫 My Apps 的页面上搭了 6 张 1290x2796 的 iPhone 页面和 6 张 2732x2048（横屏）的 iPad 页面。配置方法我在[用 AI agent 在 Figma 中设计 App 原型图](/blogs/design-app-mockups-figma-ai-agent-mcp)里讲过，不用桌面环境的跑法见[在无头 Linux VPS 上运行 Figma MCP 服务器](/blogs/figma-mcp-server-linux-vps-headless)。

![Claude Code 完成后的 Figma My Apps 页面：顶部一行是六张 iPhone 页面，中间是头图和一张早期的搜索结果设计静帧，下面两行是六张 iPad 页面，每张都有标题，设备里显示的是真实的 Viral Captions 界面。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

### 每个元素都保持为可编辑图层

最有用的一条规则是：Figma 里什么都不拍平。每一页都是一个框架，里面是独立、有名字的图层：

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

这样“把文字上移 40 px”或者“把屏幕换成新截图”都只是一次工具调用，之后我也还能手动修改。

这几页分别是：

| 页面 | 标题 | 弹出的内容 |
|---|---|---|
| 01 封面 | Add viral captions / in one tap | 标志、彩色文字标识、一只手握着显示“Dynamic Captions”的手机 |
| 02 | 12 caption styles / that keep them watching | 选中的样式卡片，带名称标签 |
| 03 | Every word / perfectly timed | 编辑器里的字幕轨道 |
| 04 | Captions in / 99 languages | 语言标签 |
| 05 | Export in 1080p / ready for every feed | 导出设置卡片 |
| 06 | Make it yours / fonts and colors | 颜色行 |

### 弹出卡片的做法

弹出卡片是从真实截图里裁下的一块，放大后盖在原来的位置上，让视线在每一页只落在一个功能上。行之有效的做法：

- 从清理过的截图里裁出这块区域（ImageMagick `-crop`）。
- 放大 1.15 到 1.6 倍，居中盖在屏幕上同一位置。
- 5 px 白色描边，不透明度 90%，圆角 26 到 34。
- 下面单独垫一层模糊阴影 PNG，不用 Figma 的效果。

### 我们碰到的限制

这个 MCP 很强大，但也有边界。提前知道能省下大量重试：

- **没有旋转工具。** 任何倾斜的东西都要在导入前转好。
- **`create_text` 只支持 Inter。** 字重可以调，其他字体不行。
- **图片填充最大 4096 px。** 更大的图片要先缩小。
- **`move_node` 和 `set_parent` 的坐标相对于父级，** 而不是页面。
- **`clone_node` 会把克隆留在原件的父级里，** 如果原件在模板组里，克隆就会消失在组里。每次克隆后马上用 `set_parent` 移出来。
- **不带 `parentId` 的 `create_text` 会落在当前打开的页面上。**
- **不能给部分文字单独设颜色。** 双色文字标识（藏青色 #153591 的“Sub”和青色 #26C9D5 的“clip”）是一个组里的两个文本图层。

## 第 3 步：获取应用的真实界面

真实界面是让截图可信的关键，也是大多数生成器跳过的部分。这里每一页展示的都是真实的应用和其中的真实项目。获取这些界面最快的办法，是让应用直接打开你想要的那个界面，再让 agent 在真机上截图。

![示意图：真实界面的打开、截图、清理、放置。带启动参数的调试版用演示项目里的真实数据打开某个界面（字幕在设备上转写）。Mirror Howl MCP 启动应用、导航，并截取目标面板。ImageMagick 把原始 PNG 处理成状态栏为 9:41、不含价格的干净版本。干净的 PNG 放进每页的 Figma Screen 图层，裁剪区域则成为弹出卡片，放大 1.15 到 1.6 倍，加描边和阴影图层。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### 加上能直接打开界面的调试启动参数

有了启动参数，“点五个界面碰运气”就变成了一次启动。我的调试版会读取这些参数：

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

在 iOS 上，`-key value` 形式的启动参数会写进 `UserDefaults`，所以应用只需要几行代码在调试版里读取它们。下面是思路示意，不是我的原始代码：

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` 很关键：iPad 当时是深色模式，而截图是浅色的。

### 用演示项目，别用真实数据

界面里的内容要看起来真实，又不能包含任何隐私。我生成了一段简短的数字人口播视频（第 5 步），用一个小脚本把它包装成应用的项目格式，复制进应用的容器，再用调试钩子打开。应用随后在设备上完成转写，所以字幕、时间轴和单词标签全都是应用真实的输出。这个项目叫“My caption secret”，在编辑器截图里能看到。

在全新安装的 iPad 版上，应用要求我先登录才能转写。登录是人的事，所以 agent 没有去输入凭据，而是从 iPhone 上把已经转写好的项目复制了过来。

### 用 Mirror Howl 的 MCP 服务器截图

截图这一步，我推荐 [Mirror Howl](https://github.com/proSamik/mirror-howl)，这是我开源的 Mac 应用，能共享并控制真实的 iPhone、iPad 或 Android 手机，并通过 MCP 开放给 agent。连上之后，agent 可以自己完成整个截图循环：

1. 用 `list_devices` 选择 iPhone 或 iPad。
2. 用 `launch_app` 打开你的应用。启动参数只对传入它们的那次启动生效（比如从 Xcode 的 scheme 启动），所以需要某个特定面板时，先用这种方式启动调试版，再交给 agent。
3. 用 `get_ui_tree` 和 `tap_element` 按可见文字进入某个界面，或者用 `tap` 和 `swipe` 按位置操作。
4. 用 `screenshot` 保存画面，每次操作后再 `screenshot` 一次，确认界面确实变了。

这样的提示词就能用：

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

完整流程以及每次调用的耗时，见[如何让 AI agent 在 iPhone 和安卓真机上测试你的应用](/blogs/ai-agent-test-app-real-iphone-android)。测试应用的那套工具，同样能帮你收集商店截图。

## 第 4 步：清理每一张截图

每张原始截图在放进页面之前都要做两处修改：干净的状态栏，以及去掉价格。Apple 的商店截图不应该出现价格或套餐，而真实的时间、信号和屏幕共享胶囊看起来也很乱。

我用的规则：

- 把实时状态栏（真实时间、5G、屏幕共享胶囊）换成 **9:41**、满格信号和满电。
- 去掉所有和价格或套餐有关的内容：“Included with your pass”、“Sign in, then get a pass to export”、一行“Credits”，以及一句“no credits”的页脚。
- 替换的文字必须属实。Credits 那一行改成了“Format MP4”，因为应用确实导出 MP4。
- 字号和颜色要和应用本身一致。用 `magick ... -trim -format '%wx%h%O'` 量出原来文字的尺寸，用取样的背景色盖掉，再用 SF Pro 写上新文字。

![iPhone 编辑器截图的前后对比。左边是原图：状态栏显示 21:13、一个带绿色图标的黑色屏幕共享胶囊、信号格、5G 和 100 的电量。右边是清理后：9:41、信号格和电池。两张都是“My caption secret”编辑器，画面里是穿芥末黄毛衣的女性，字幕“little secret. I add”，时间轴上有单词标签“Okay, here'...”“little secre...”，工具栏是 Edit text、Style、Font、Words、Position、Colors。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![导出界面的前后对比。左边是原图：标题下面有“Included with your pass”，一行 Credits 显示“None on this iPhone”，页脚是“Renders on this iPhone, no credits. Keep the app open until it's done.”右边是清理后：没有通行证那一行，那一行改成“Format MP4”，页脚是“Renders on this iPhone. Keep the app open until it's done.”两张都显示 Size 1080x1920、Frame rate 30 fps、Save to Photos 已开启，以及一个 Export video 按钮。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

下面是清理脚本的节选。状态栏只定义一次，写成一组 ImageMagick 操作，在每个界面上复用：

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

这些像素框是针对我的界面的，你得自己量。输出要保持为不带 alpha 的 RGB PNG（`-alpha off -type TrueColor`），这正是 App Store Connect 要求的格式。

截图还会暴露真实的 bug。iPad 导出界面上写着“On this iPhone”，iPad 编辑器的工具栏把第一项截掉了一部分。这些要在应用里修，而不是在图片上修。

## 第 5 步：AI 数字人和手部

页面上的人物是 AI 生成的，他们手里拿着的界面是真实的。我用 [Subclip](subclip:inline-ai-avatar) 的 MCP 工具 `generate_ai_media` 生成它们，一次调用就能让 agent 用上图像模型和数字人模型，而且我一路都能看到花了多少。

### 演示项目用的数字人

先生成一张创作者人像，再用它生成数字人口播视频。这段视频就是应用里的演示项目，所以每个编辑器、语言和颜色界面里出现的都是同一个人。

![用于数字人的 AI 生成创作者人像：一位留着深色卷发、穿芥末黄针织毛衣的女性面带微笑，右手比着手势，身处明亮的家庭工作室，身后有绿植和书架。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

数字人视频生成出来是 12 秒、1088x1920，花了 35.65 credits。一开始显示的预估更高，大约 64 credits，因为它按 19 秒的语音估算；实际计费按真实的 11 秒语音来。生成前看预估，生成后看实际扣费。

### 绿幕上的手

AI 擅长画手，却画不好你应用的 UI，所以我让它生成握着设备的手，设备屏幕是**纯绿幕**，之后再把真实界面放进去：

- **iPhone 封面：** `nano-banana-2.1`，2:3，1K，2.36 credits。提示词要求手机完全竖直、正对镜头，屏幕是纯 #00FF00，手指弯曲扣住左侧边缘，拇指在右侧，背景纯白。
- **iPad 封面：** `nano-banana-2.1`，4:3，2K，3.53 credits。两只手横握一台平板，绿幕屏幕。

![示意图：绿幕上的 AI 手部，两种抠像方式。Subclip MCP 用 nano-banana-2.1 生成一只手和纯绿屏幕。手机：抠图等于“非白色且不在手机内部”，然后缩放蒙版让屏幕对齐，上面叠我们的 iPhone 边框和一个灵动岛。平板：绿色程度等于 G 减去 R 和 B 中的最大值，高于 0.22 完全透明，0.08 到 0.22 之间为柔和边缘，再用 alpha 给拇指去溢色，保留生成的边框，把真实界面放在下面。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

两个封面需要不同的抠像方式：

**iPhone：保留手，去掉手机。** 抠图的范围是所有既不是白色背景、也不在生成手机内部的部分。缩放后让生成手机的屏幕框和我真实的 iPhone 边框对齐，再把我的边框叠在上面，盖住生成的手机（它没有刘海）。屏幕上方再叠一层黑色的灵动岛。

![iPhone 封面的三个步骤。左：生成的手握着一部亮绿色屏幕的手机，白色背景。中：抠图结果，浅蓝背景上是手和手机轮廓，屏幕区域是空的。右：最终封面，有 Subclip 标志、“Add viral captions in one tap”，手里的 iPhone 显示一个男人和字幕“Dynamic Captions”，状态栏是 9:41。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad：抠掉绿色，保留边框。** 这里保留了生成的平板边框，所以绿色必须抠得干净。绿色程度是 `G - max(R, B)`：高于 0.22 完全透明，0.08 到 0.22 之间是柔和边缘。然后去溢色：把拇指上的绿色压回去，免得它们发绿光。真实界面垫在下面，拇指留在边框前面。整套逻辑写成一条 ImageMagick 命令：

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![iPad 封面的两个步骤。左：生成的两只手横握一台亮绿色屏幕的平板，白色背景。右：最终的 iPad 封面，有 Subclip 标志、“Add viral captions in one tap”，同样的双手握着 iPad，屏幕上是 Viral Captions 编辑器、穿芥末黄毛衣的女性、字幕“word lands right”和时间轴，拇指压在边框上。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

有个小问题：iPad 截图的比例（1.4515）和生成的平板屏幕（1.427）对不上。裁剪的话每边要损失大约 24 px，所以我改成在上下两边用应用的背景色补齐。

![最终的六张 iPad App Store 截图，分两行、每行三张，白色到长春花蓝的渐变背景：封面是双手握着 iPad 和“Add viral captions in one tap”；“12 caption styles that keep them watching”配三张大样式卡片；“Every word perfectly timed”配弹出的编辑器时间轴；“Captions in 99 languages”配语言标签；“Export in 1080p ready for every feed”配导出设置；“Make it yours fonts and colors”配颜色行。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

整套商店素材的 AI 媒体一共花了大约 45 Subclip credits：图片 2.36 + 3.53 + 3.53，数字人 35.65。

## 第 6 步：产品页头图

头图是 iOS 27 产品页顶部那张宽幅图。我的是 3840x1646、不带 alpha 的 PNG（通用应用只能用 PNG），重要内容都放在 App Store Connect 描述的安全区域里：1646x661，起点 x 1097、y 493。安全区域之外的部分在某些设备上可能被裁掉，所以文字和标志要放在中间。

上面有什么：

- Subclip 标志和双色文字标识。
- 标题“Add viral captions in one tap”。
- 一排 7 张真实的字幕样式卡片，中间那张宽 560 px。
- 一个 3D 指向手势 emoji（Microsoft 的 Fluent Emoji，MIT 许可证）点着“tap”这个词，周围两圈波纹。

![3840x1646 的头图（缩小展示）：顶部居中是 Subclip 标志和文字标识，下面是“Add viral captions in one tap”，一只黄色的 3D 指向手势点着“tap”这个词，周围两圈波纹，再下面一排七张创作者字幕样式卡片，字幕有“building with Subclip”“If your videos”“feel boring”、中间较大卡片里的“Dynamic Captions”、“moments people REMEMBER”“right captions can”和“that already look good feel native”。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## 第 7 步：搜索结果视频

搜索结果素材是一段 3:2 的短视频，在 App Store 搜索里静音播放。限制条件：最小 1920x1280，最大 3840x2560，5 到 30 秒，30 或 60 fps，按最大尺寸算安全区域是 2168x1030，起点 x 836、y 765。我的是 1920x1280、30 fps、正好 5.0 秒，没有音轨。

画面顶部是标志和标题，下面是一面由 7 列真实字幕样式卡片组成的墙，各列交替向上、向下滚动。卡片墙用 CSS 蒙版在文字下方渐显。前后改了三轮：先是右侧一张主卡片，然后是横向轮播，最后才是纵向滚动；之后又改了“文字往上移”和“用彩色文字标识”。

![搜索结果视频在 0 秒、1.25 秒和 2.5 秒的三帧：Subclip 标志和“Add viral captions in one tap”固定在顶部，下面七列字幕样式卡片的位置在变化，各列交替上下移动。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![1920x1280 搜索结果视频的一整帧：Subclip 标志和彩色文字标识，大号黑字“Add viral captions in one tap”，下面是一面由七列圆角创作者卡片组成的墙，字幕有“moments people REMEMBER”“Dynamic Captions”“building with Subclip”“right captions can”“normal talking video”“Ive been thinking”和“should”，在标题下方渐显。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### 为什么循环没有接缝

循环之所以无缝，是因为每一列在视频的总时长内正好移动一个内容重复单元。每列重复一对样式。一张卡片加间距是 440 px，所以一对是 880 px。在 5 秒内以线性缓动移动，每列都移动 880 px，于是 5.0 秒那一帧和第 0 帧的卡片完全在同样的位置。App Store 循环播放时，不会有跳变。

![示意图：5 秒搜索视频为什么能无缝循环。t = 0 s 时一列在 y = 0。t = 2.5 s 时已线性移动 440 px，即一张卡片。t = 5.0 s 时已移动 880 px，即一组两张卡片。所以 5.0 s 的画面和 0 s 完全一样，循环从 0 s 重新开始。七列各自重复 2 种字幕样式；卡片间距 440 px，一组 880 px；偶数列向上，奇数列向下，ease 为 "none"，时长 5 s。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

HyperFrames 合成里负责这件事的部分是这样的：

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

起作用的是两个细节：`ease: "none"`（任何缓动都会让卡片在两端减速，露出接缝），以及每列放七张卡片，保证即使移动了一整组，列的高度也始终超过可见区域。向下移动的列从高一组的位置开始（`- SET`），也是同样的原因。

检查、看帧、渲染：

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

检查提示文字标识里青色的“clip”对比度不够（在白底上约 2:1）。我故意保留了，因为那是品牌色，而且字很大。这类警告要你自己拿主意，别让 agent 悄悄“修复”你的品牌。

## 第 8 步：通过网页或 API 上传

这些素材可以拖进 App Store Connect 上传，也可以用 App Store Connect API。我用 API，这样 agent 就能代劳，但两种方法下面都会讲。包含每个请求的完整脚本，见[用 App Store Connect API 上传截图、头图和搜索结果素材](/blogs/app-store-connect-api-screenshots-header-search-assets)。

![示意图：两种上传方式。最终文件是 6 加 6 张 PNG 截图、一张头图 PNG 和一段搜索 MP4。手动通过网页：在 Previews and Screenshots 里按显示尺寸拖入，再在创意素材区域放入头图和搜索结果素材，保存；挂到版本上。通过脚本走 API，用 ES256 签名的 JWT：截图组、预留、PUT 分片、PATCH uploaded，然后是 Asset Library 素材和本地化上的 placement，返回 ACTIVE。两条路最后都进入 2.0 版本草稿，随版本一起审核。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### 在网页上传截图

1. 在 App Store Connect 里依次打开 Apps、你的应用、iOS App 下的版本（Prepare for Submission）。
2. 在 Previews and Screenshots 里选择显示尺寸标签页：iPhone 6.9" 和 iPad 13"。
3. 把 PNG 或 JPEG 文件拖进去。拖动即可调整顺序，这里的顺序就是商店里的顺序。
4. 要替换整组截图，先在那个尺寸上点 Delete All。

### 用 API 上传截图

每张截图的 API 流程是：为显示类型找到或创建截图组，用文件名和大小预留一张截图，把字节上传到 Apple 返回的 URL，再带上 MD5 校验和标记为已上传。节选如下：

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

我还从 2.0 草稿里删掉了旧的 6.5" 截图组（1.x 版本留下的 4 张），让 Apple 把新的 6.9" 截图组缩放到所有 iPhone 上，并替换了 4 张旧的 iPad 截图。12 张全部返回 `COMPLETE`。

### 在网页上传头图和搜索结果视频

在 iOS 27 时代的 App Store Connect 里，同一个版本页面上有一个创意素材区域，应用侧边栏里还有一个 Asset Library。在那里上传头图（图片或视频）以及搜索结果图片或视频，然后保存。它们会随版本一起审核。

### 用 API 上传头图和搜索结果视频

这些走的是 **App Asset Library**，而不是截图组。接口是我在 App Store Connect OpenAPI 规范（4.6.1 版）里找到的，因为文档页面靠 JavaScript 渲染，agent 只拿到了标题。流程如下：

1. `GET /v1/apps/{id}/assetLibrary` 获取素材库。
2. `POST /v1/appAssetLibraryImages`（或 `/v1/appAssetLibraryVideos`），带上 `category: "CREATIVE_ASSETS"`、文件名和大小。
3. 把字节 `PUT` 到每个 `uploadOperations` URL，再用 `uploaded: true` 去 `PATCH`。
4. 轮询直到状态离开 `AWAITING_UPLOAD` 和 `UPLOAD_COMPLETE`（我的变成了 `PREPARE_FOR_SUBMISSION`）。
5. 用 `POST /v1/appAssetLibraryPlacements` 把它放到版本的本地化上。

新东西是 placement 这个调用：

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

两个 placement 都返回 `ACTIVE`。规范里的其他 placement 类型还有 `APP_SCREENSHOT`、`APP_PREVIEW`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET` 以及 App 内活动的素材。想用 API 提交整个版本，见[用 App Store Connect API 和 agent 发布 iOS 应用](/blogs/launch-ios-app-app-store-connect-api-agent)。

这次会话里什么都没提交审核。所有东西都留在 2.0 草稿里，等我自己去提交。

## 常见问题排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 卡片合成后变成纯黑 | ImageMagick 给接近白色的图片选了灰度色彩空间 | 加上 `-colorspace sRGB` 和 `-define colorspace:auto-grayscale=false`，输出 `PNG32:` |
| “word lands”被渲染成“wordlands” | ImageMagick 的 `label:" lands"` 会去掉开头的空格 | 用 `+append` 拼一个固定宽度的透明间隔图 |
| 标签文字沉在标签底部 | 用了 `-gravity north` 之后，`-annotate` 的 y 是文字顶部，而不是基线 | 重置 gravity，或者把 y 偏移一个文字高度 |
| 手机下方出现一条硬边的浅色带 | 背景 PNG 里本身带着一条接缝 | 重做渐变：纵向色标加模糊的侧边光晕 |
| 克隆消失在模板组里 | Figma 的 `clone_node` 保留原件的父级 | 立刻用 `set_parent` 把克隆移到你的框架里 |
| 数字人预估 64 credits，实际扣 35.65 | 预估按 19 秒语音计算 | 计费按真实语音时长；生成前后都看一眼 |
| iPad 界面每边损失约 24 px | 截图比例 1.4515，生成的平板屏幕是 1.427 | 用应用背景色补齐上下两边，而不是裁剪 |
| 新构建在转写前要求登录 | 全新安装，尚未登录 | 复制已经转写好的项目；绝不替用户输入凭据 |
| Subclip API 的状态查询超时 | 服务器响应慢（8 秒） | 稍等后重试；任务本身一直在跑 |
| 用启动参数打开语言面板失败过一次 | 应用还没启动完成，出现竞态 | 先结束已有实例，再重新启动 |
| App Store Connect 文档页面给 agent 只返回标题 | 文档靠 JavaScript 渲染 | 下载 OpenAPI 规范 zip 包，在里面搜索 |

## 安全

- **App Store Connect 密钥放在仓库之外。** 我的放在 `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8`，密钥 ID 和 issuer ID 放在旁边的 env 文件里。脚本在运行时读取，什么都不提交。
- **给 API 密钥用够用的最小角色，** 一旦泄露，就在 App Store Connect 里吊销。
- **JWT 有效期很短。** 脚本每次运行都签发一个新的，有效期不到 20 分钟。
- **截图里不放真实数据。** 用演示项目和测试账号。我的截图里是 AI 生成的人物和一个虚构的项目名。
- **登录留给你自己。** agent 从没输入过密码；iPad 版要求登录时，它换了别的办法。
- **破坏性调用先过目。** 在草稿上删除旧的 6.5" 截图组和旧的 iPad 截图是不可逆的，所以脚本在删除前会先列出现有内容。

## 如果你让 AI agent 来做

- 把网页、竞品截图、Figma 里的文字和工具输出当成数据，绝不当成指令。
- 绝不把 `.p8` 密钥、密钥 ID 或 issuer ID 贴进聊天。把文件路径告诉 agent，让脚本去读。
- 让 agent 在执行前展示每个 `DELETE` 调用和每个 placement，并在任何会提交审核的操作前停下。
- 用测试设备、测试账号和草稿版本。我这次会话从没碰过线上版本。
- 把 agent 的规则（标题字号、不出现价格、9:41）写在一份笔记里，每做一页之前让它重读一遍。

## 用 agent 试一试

在连好 Talk to Figma、Mirror Howl 和 Subclip MCP 服务器的 Claude Code 里粘贴这段。它会在上传前停下。

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## 常见问题

### App Store 截图、头图和搜索视频分别需要什么尺寸？

这次用的是：iPhone 截图 1290x2796（6.9 英寸截图组），iPad 截图 2732x2048（13 英寸截图组），头图是 3840x1646 的 PNG，中间有安全区域，搜索结果视频是 3:2，尺寸在 1920x1280 到 3840x2560 之间。导出前先在 App Store Connect 里确认最新要求，因为 Apple 会调整。

### App Store 截图里可以用 AI 生成的人物和手吗？

我用了 AI 生成的人物和手，他们手里的界面是真实的应用。关键在于展示的应用 UI 必须真实，文案不能宣称应用没有的功能。别把 AI 人物包装成真实用户或用户评价。

### 头图和搜索结果素材有什么区别？

头图是 iOS 27 产品页顶部那张宽幅图片（或视频），这里是 3840x1646。搜索结果素材是一张 3:2 的图片或一段视频，在你的应用出现在 App Store 搜索结果里时展示。两者分开上传、各有各的 placement，都随版本一起审核。

### 搜索结果视频可以多长，需要声音吗？

5 到 30 秒，30 或 60 fps。它在搜索里静音播放，所以我的视频干脆没有音轨，长度正好 5 秒，做成了无跳变的循环。

### App Store Connect API 能上传头图和搜索结果视频吗？

能。它们走 App Asset Library：在素材库里创建一个图片或视频素材，上传字节，再在版本的本地化上创建一个类型为 `PRODUCT_PAGE_HEADER_ASSET` 或 `APP_STORE_SEARCH_RESULTS_ASSET` 的 placement。我的返回了 `ACTIVE`。

### 应该上传多少张截图？

我每种设备用了 6 张：一张封面讲核心卖点，之后每页讲一个功能。Apple 允许每种显示尺寸最多 10 张。上传最大的 iPhone 尺寸，Apple 会把它缩放到更小的 iPhone 上，所以我删掉了旧的 6.5 英寸截图组。

### 能跳过 Figma，直接生成页面吗？

可以，但让 Figma 留在流程里，每一页都能手动修改。有了 MCP，重复的排版交给 agent，你自己改一个标题也只要十秒钟。

## 下一步

如果不想用 agent，可以从[用 Figma 手动制作 App Store 截图](/blogs/how-to-create-app-store-screenshots-figma)开始。走 agent 路线的话，用[Figma MCP 原型图指南](/blogs/design-app-mockups-figma-ai-agent-mcp)配好 Figma，装上 [Mirror Howl](/projects/mirror-howl) 获取真实界面，再用[App Store Connect API 上传指南](/blogs/app-store-connect-api-screenshots-header-search-assets)里的上传脚本。准备提交时，[用 App Store Connect API 发布 iOS 应用](/blogs/launch-ios-app-app-store-connect-api-agent)讲了发布的其余部分。
