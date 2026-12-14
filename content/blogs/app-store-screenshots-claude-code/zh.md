---
title: 我用 Claude Code 做了 App Store 截图、产品页头图和搜索结果视频
seoTitle: 用 Claude Code 制作 App Store 截图、头图和搜索视频
description: Claude Code 用 Figma 和 HyperFrames 为四个应用做出 App Store 截图、头图视频和搜索结果视频，再通过 API 上传，全程复盘。
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store 截图生成, app store 截图制作, app store 截图尺寸 2026, app store 产品页头图, app store 搜索结果视频, claude code 做 app store 截图, ai 生成 app store 截图]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip 是一款带 macOS 应用和 MCP 工具的 AI 视频编辑器，agent 可以用它生成 App Store 截图和预览视频需要的 AI 手部、人像和数字人口播视频。
rankizzBlurb: Rankizz 追踪 App Store 关键词排名，以及你的应用相关文章在搜索中的排名和 AI 搜索引用情况，新商店页面上线后正好拿来检验效果。
---

我只给 Claude Code 布置了一个任务：为我的 iOS 应用 Viral Captions（[Subclip](subclip:inline-viral-captions) 出品）的 2.0 版做出整套 App Store 商店素材。具体是 6 张 iPhone 截图、6 张 iPad 截图、新的产品页头图，以及一段 5 秒的搜索结果视频，全部上传到 2.0 草稿里。它在一个终端会话里全部搞定：通过 MCP 服务器操控 Figma，用上应用的真实界面、AI 图片和数字人，再加上 ImageMagick、HyperFrames 和 App Store Connect API。之后我又用同一条流水线做了另外三个应用：AI Video Editor、Mirror Howl 和 Panda Stream，这次每个应用都配了头图视频和搜索结果视频。

这篇按顺序完整记录这次运行，包括出问题的地方。适合想要一个用自己真实应用、而不是套模板的“App Store 截图生成器”，并且乐意让 agent 代劳点点点的独立开发者。你需要一台 Mac、Figma、Claude Code（或其他支持 MCP 的 agent），以及一个 App Store Connect 账号。

![Viral Captions 2.0 最终的六张 iPhone App Store 截图并排放在白色到长春花蓝的渐变背景上。1：Subclip 标志，“Add viral captions in one tap”，其中“in one tap”是藏青色手写体，一只手握着 iPhone，屏幕上是一个男人和字幕“Dynamic Captions”。2：“12 caption styles that keep them watching”，配 Styles 网格，Spotlight 卡片弹出。3：“Every word perfectly timed”，配编辑器、一位穿芥末黄毛衣的女性，字幕时间轴弹出。4：“Captions in 99 languages”，语言标签弹出。5：“Export in 1080p ready for every feed”，导出设置卡片（Size 1080x1920、Frame rate 30 fps、Format MP4、Save to Photos）弹出。6：“Make it yours fonts and colors”，颜色行弹出。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![示意图：八步流水线。1 参考竞品截图板，为 2 通过 Talk to Figma MCP 在 Figma 中设计提供风格，设计产出图层交给 3 应用的真实界面，真实界面填充 Screen 图层，进入 4 清理（9:41、去掉价格）。弹出卡片的裁剪交给 5 AI 数字人和手部，封面页交给 6 3840x1646 的头图，同一套品牌交给 7 1920x1280、5 秒的搜索视频，PNG 和 MP4 文件交给 8 通过网页或 API 上传。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 简短回答

1. 在一个 Figma 文件里收集 5 到 10 套竞品截图，挑一种风格照着做。
2. 用 Talk to Figma MCP 服务器把 Claude Code 连到 Figma，让它把每一页都做成独立图层：背景、屏幕、设备边框、弹出卡片、标题。
3. 在真机上获取应用的真实界面。我推荐用 [Mirror Howl](/projects/mirror-howl) 的 MCP 服务器（[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)，[TestFlight 测试版](https://testflight.apple.com/join/3zDd4t7f)）：agent 自己打开应用、导航、截图。加上只在调试版生效、能直接打开某个界面的启动参数，速度会快很多。
4. 清理每张截图：状态栏改成 9:41，去掉价格、套餐和 credits。
5. 用 AI 生成纯绿幕的人物和手部，再抠掉绿色，把你的真实界面放进去。
6. 用 HyperFrames 制作头图（3840x1646，约 6 秒）和搜索结果视频（1920x1280，5 秒）：展示应用做出来的东西，而不是它的界面；关键文字放在安全框里；每个动作都要无缝循环。
7. 在 App Store Connect 里拖入文件上传，或者用 App Store Connect API：截图走截图组，头图和搜索视频走 App Asset Library。

## 工具配置

| 工具 | 在这次运行中做了什么 |
|---|---|
| Claude Code | agent 本身。在一个终端会话里驱动下面所有工具 |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | 开源的 Figma 插件加 WebSocket MCP 服务器。在 Figma 里搭建和修改每一页 |
| Mirror Howl MCP | 我做的 Mac 应用和 MCP 服务器，用于真实的 iPhone、iPad 和 Android 屏幕：启动、点击、滑动、截图。获取真实界面的推荐方式 |
| [Subclip MCP](subclip:inline-tools-table) | 用 `generate_ai_media` 生成手部和平板图片、一张创作者人像，以及数字人口播视频 |
| HyperFrames | 把 HTML 加 GSAP 逐帧渲染成 MP4，用来做头图视频和搜索结果视频 |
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

Talk to Figma MCP 让 Claude Code 能创建和编辑真正的 Figma 图层：框架、矩形、文本、本地文件图片填充、克隆、设置父级、移动、调整尺寸、填充、描边、圆角、重命名、删除和导出。Claude 加入插件的频道，读取文档，在一个叫 My Apps 的页面上搭了 6 张 1290x2796 的 iPhone 页面和 6 张 2732x2048（横屏）的 iPad 页面，然后给另外三个应用也搭了同样的几行。配置方法我在[用 AI agent 在 Figma 中设计 App 原型图](/blogs/design-app-mockups-figma-ai-agent-mcp)里讲过，不用桌面环境的跑法见[在无头 Linux VPS 上运行 Figma MCP 服务器](/blogs/figma-mcp-server-linux-vps-headless)。

![包含全部四个应用的 Figma My Apps 页面，每个应用一块。最上面是 Viral Captions：六张 iPhone 页面、头图和一张早期的搜索结果设计，以及六张 iPad 页面。接着是 AI Video Editor（“Edit videos with AI, just say what you want”、Edit on a timeline、Animated captions、Style captions、Motion graphics、Motion templates）、Mirror Howl（“Your iPhone on your Mac's screen”、Share your screen、Your camera、Control it、Send files、Stays on your local network）和 Panda Stream（仅 iPad：“Your iPad is the streaming studio”、Five scenes、Auto-zoom clicks、Magnify any detail、Any camera、Light on your Mac）。每块右侧是头图视频和搜索结果视频的封面，并附有可编辑项目的链接。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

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

做这些图的时候，这个 MCP 有几处不顺手的地方。现在我 fork 的 Talk to Figma MCP 已经全部修好，新工具都在它的 [GitHub 最新版本](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)里：`set_rotation`、`set_text_style`、`set_text_range_fill`、`set_hyperlink`、绝对坐标、克隆到指定父级、`pageId`，以及图片自动缩小。下面是每个限制原来的样子，以及现在该用什么：

- **没有旋转工具。** 现在用 `set_rotation` 配合 `nodeId` 和 `degrees`，节点会绕自身中心旋转，倾斜的卡片会留在你放的位置。
- **`create_text` 以前只支持 Inter。** 现在 `create_text` 接受 `fontFamily` 和 `fontStyle`（比如 "Montserrat" 和 "Bold"），`fontWeight` 照样可用。`set_text_style` 可以修改已有文本的字体、字号、`lineHeight`、`letterSpacing` 和 `textAlign`。如果某个字体不可用，会退回到最接近的样式或 Inter，并在结果里说明。
- **图片填充最大 4096 px。** Figma 仍然有这个上限，但 `set_image_fill` 现在会先在服务器端把更大的 PNG 和 JPEG 缩小，保持宽高比，并报告原始尺寸和实际发送的尺寸。超过 4096 px 的 GIF 和 WEBP 仍需先手动缩小。
- **`move_node` 和 `set_parent` 的坐标以前相对于父级。** 加上 `absolute: true`，x 和 y 就是页面坐标，即使在嵌套框架里也一样。
- **`clone_node` 以前会把克隆留在原件的父级里，** 如果原件在模板组里，克隆就会消失在组里。现在 `clone_node` 接受 `parentId`（一个框架或页面 ID）以及 x 和 y，克隆会直接落到你想要的位置。
- **不带 `parentId` 的 `create_text` 以前会落在当前打开的页面上。** 现在 `create_text`、`create_rectangle` 和 `create_frame` 都接受 `pageId`，结果里也总会写明节点落在了哪个页面。
- **不能给部分文字单独设颜色。** 双色文字标识（藏青色 #153591 的“Sub”和青色 #26C9D5 的“clip”）以前是一个组里的两个文本图层。现在是一个文本图层，加一次带 `ranges` 列表的 `set_text_range_fill` 调用。
- **不能给文字加链接。** 现在 `set_hyperlink` 可以给文本图层（或其中一段文字）加上 URL。画板上每个应用的那一块，就是这样链接到它的可编辑视频项目的。

这些改动需要[最新版本](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)里更新后的 MCP 服务器和 Figma 插件，所以更新后要重启服务器，并重新运行插件。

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

截图这一步，我推荐 [Mirror Howl](https://github.com/proSamik/mirror-howl)，这是我开源的 Mac 应用，能共享并控制真实的 iPhone、iPad 或 Android 手机，并通过 MCP 开放给 agent。Mac 应用从 [GitHub 最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载，iPhone 和 iPad 应用从 [TestFlight 公开测试版](https://testflight.apple.com/join/3zDd4t7f)安装。连上之后，agent 可以自己完成整个截图循环：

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

### 另外三个应用，同一条流水线

做完 Viral Captions 之后，我给自己另外三个应用也走了一遍同样的步骤：同样的 Figma 图层结构、真实截图、9:41 清理，封面上也用 AI 生成的手。每个应用有自己的配色和标题，并且只展示应用真正能做的事。

| 应用 | 设备 | 标题（第 1 行 / 第 2 行） |
|---|---|---|
| AI Video Editor | iPhone、iPad | Edit videos with AI / just say what you want；Edit on a timeline / trim, layer and arrange；Animated captions / pick a style, see it live；Style captions / fonts, colors and size；Motion graphics / add them to any video；Motion templates / product demos, titles and more |
| Mirror Howl | iPhone、iPad | Your iPhone / on your Mac's screen；Share your screen / live on your Mac；Your camera / as your Mac's webcam；Control it / from your Mac；Send files / to and from your Mac；Stays on your / local network |
| Panda Stream | 仅 iPad | Your iPad / is the streaming studio；Five scenes / one tap to switch；Auto-zoom clicks / or follow the cursor；Magnify any detail / with a lens on the cursor；Any camera / Mac, iPhone, webcam or iPad；Light on your Mac / the iPad mixes the show |

![AI Video Editor 的六张 iPhone App Store 截图并排放在白色到蓝色的渐变背景上：封面是一只手握着 iPhone，配“Edit videos with AI, just say what you want”；“Edit on a timeline, trim, layer and arrange”，时间轴弹出；“Animated captions, pick a style, see it live”，配字幕样式卡片；“Style captions, fonts, colors and size”，配字体列表；“Motion graphics, add them to any video”，配动态图形面板；“Motion templates, product demos, titles and more”，配模板库。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![AI Video Editor 的六张 iPad App Store 截图，分两行、每行三张：封面是双手握着一台 iPad，屏幕上是带 AI 数字人的编辑器；后面依次是时间轴、动画字幕、字幕样式、动态图形和动态模板页面，每张都在真实的 iPad 界面上方配两行标题。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Mirror Howl 的六张 iPhone App Store 截图并排放在浅灰色渐变背景上：封面是一只手握着 iPhone，配“Your iPhone on your Mac's screen”；然后是“Share your screen live on your Mac”“Your camera as your Mac's webcam”“Control it from your Mac”“Send files to and from your Mac”和“Stays on your local network”，每张都是真实的 Mirror Howl 界面，并有一张卡片弹出。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Mirror Howl 的六张 iPad App Store 截图，分两行、每行三张，深色模式，浅灰色渐变背景：封面是双手握着一台 iPad，配“Your iPad on your Mac's screen”；后面依次是共享屏幕（镜像的计算器弹出）、摄像头、远程控制、发送文件和只在本地网络内传输。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Panda Stream 的六张 iPad App Store 截图，分两行、每行三张，浅灰色渐变背景：封面是双手握着一台 iPad，配“Your iPad is the streaming studio”；然后是“Five scenes, one tap to switch”“Auto-zoom clicks or follow the cursor”“Magnify any detail with a lens on the cursor”“Any camera, Mac, iPhone, webcam or iPad”和“Light on your Mac, the iPad mixes the show”，每张都展示 Panda Stream 的直播工作室，画面里有 Mac 屏幕，摄像头画面是 AI 数字人。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl 和 Panda Stream 都是开源的。想试试的话：Mirror Howl 见 [GitHub releases](https://github.com/proSamik/mirror-howl/releases/latest) 和 [TestFlight 测试版](https://testflight.apple.com/join/3zDd4t7f)，Panda Stream 见 [GitHub releases](https://github.com/proSamik/panda-stream/releases/latest) 和 [TestFlight 测试版](https://testflight.apple.com/join/Yv1tAyzA)。

## 第 6 步：规划头图视频和搜索结果视频

产品页头图和搜索结果素材既可以是静态图片，也可以是短视频。四个应用我都做了视频：6 秒、3840x1646 的头图，以及 5 秒、1920x1280 的搜索结果视频。Viral Captions 最先上线，用的是静态头图加搜索视频；等另外三个应用都有了头图视频，它的静态头图也换成了视频。

### 展示成果，而不是界面

让这些视频成立的原则是：**展示应用做出来的东西，而不是应用的界面。** 我给 AI Video Editor、Mirror Howl 和 Panda Stream 做的第一版都是“UI 卡片”，也就是把应用截图加个边框，飘在渐变背景上。三个我全都否掉了。往下滑两屏，截图里已经有界面了；头图和搜索结果那一格，是用户决定自己想不想要这个结果的地方。所以现在每段视频都展示做好的成果：AI Video Editor 是带字幕的片段和动态图形，Mirror Howl 是一台 Mac 桌面上 agent 正在操控手机，Panda Stream 是直播画面，Viral Captions 是各种字幕样式。

### 尺寸和格式

| | 头图视频 | 搜索结果视频 |
|---|---|---|
| 尺寸 | 3840x1646 | 1920x1280（3:2，最大 3840x2560） |
| 时长 | 约 6 秒 | 5 秒（允许 5 到 30 秒） |
| 帧率 | 30 fps | 30 fps |
| 编码 | H.264，yuv420p | H.264，yuv420p |
| 音频 | 无音轨（`ffmpeg -an`） | 无音轨（`ffmpeg -an`） |
| 必须可见的区域 | 安全框：x 1097 到 2743，y 493 到 1154 | 安全区域 2168x1030，在 3840x2560 下起点 x 836、y 765 |

头图在窄屏上会被裁切，所以应用名、标题和你最想让人看到的那样东西，都要放进安全框（中间的 1646x661）。框外的一切都只是装饰，随时可能消失。两段视频都静音播放，所以我直接去掉了音轨，而不是塞一段静音进去。

### 只用真实内容

这些视频里的每个像素都来自真实的东西：真实应用的截图、AI Video Editor 真实的模板预览和真实导出、Panda Stream 真实的场景布局，唯一出镜的人物是第 5 步里那个 AI 数字人。没有图库人物，没有 AI 生成的应用界面，没有应用不具备的功能，也没有价格。

### 四个应用的成品

Viral Captions 的头图先点一下“tap”，字幕样式随后登场；搜索视频是一面字幕样式墙：

![Viral Captions 头图视频（动图）：Subclip 标志和“Add viral captions in one tap”先在画面中央，一只黄色的 3D 指向手势点一下“tap”这个词，泛起一圈波纹；随后文字滑到顶部，七段竖版创作者字幕样式视频从左到右逐个出现（“building with Subclip”“If your videos”“feel boring”、中间较大卡片里的“Dynamic Captions”、“moments people REMEMBER”“right captions can”“that already look good feel native”），最后所有卡片一起闪光，轻轻放大再复原。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Viral Captions 搜索结果视频（动图）：Subclip 标志和“Add viral captions in one tap”固定在顶部，下面七列真实的字幕样式卡片在滚动，各列交替上下移动，5 秒无缝循环。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor 展示的是输入一句提示词，以及它生成的剪辑成品：

![AI Video Editor 头图视频（动图）：顶部是应用图标、“AI Video Editor”和标语“Edit videos with AI, just say what you want”，下面一排七张竖版卡片（饼图、穿芥末黄毛衣带字幕的 AI 数字人女性、增长曲线图，以及“4 HOOK MISTAKES”配钩子插画、带编号的路线图等动态图形）。提示栏逐字打出“Add captions and a punchy title”，中间那张卡片随即加上“my little SECRET”标题和逐词出现的字幕。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![AI Video Editor 搜索结果视频（动图）：左边是应用图标和“Edit videos with AI, just say what you want”；右边一张大的 AI 数字人卡片，两侧是图表卡片和“4 HOOK MISTAKES”卡片。下方的提示栏逐字打出“Add captions and a punchy title”，发送按钮变成对勾，数字人卡片轻微放大，同时出现“my little SECRET”标题和字幕“I add captions”“in one tap”。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl 展示的是 Mac 上的 agent 操控一台真实设备：

![Mirror Howl 头图视频（动图）：左边一台 iPhone 显示着 AI 数字人，中间是 Mirror Howl 图标和“Your iPhone and iPad live on your Mac's screen”，右边是一台 Mac 桌面，上面有摄像头窗口、日志逐行打出的 agent 面板，以及镜像过来的 iPad 计算器。agent 依次点 9、乘号、8 和等号，显示屏出现 72，接着鼠标指针点 AC，一张照片从 iPhone 飞进 Mac 上的 Mirror Howl 文件夹。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Mirror Howl 搜索结果视频（动图）：左边是显示 AI 数字人的 iPhone，旁边是 Mirror Howl 品牌和“Your iPhone and iPad live on your Mac's screen”，还有一台 Mac 桌面，指针在镜像的计算器上点 9、乘号、8 和等号，显示 72，再点 AC，同时一张照片从 iPhone 飞进 Mac 的 Mirror Howl 文件夹。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream 展示的是 iPad 产出的直播画面：

![Panda Stream 头图视频（动图）：顶部是 Panda Stream 图标和“Your iPad is the streaming studio”，下面一排五个直播画面：AI 数字人的摄像头镜头、Mac 屏幕和摄像头并排的场景、中间一个大的直播画面（在画中画、全屏、摄像头和“Be right back”场景之间切换，点击时自动放大，还有放大镜），最右边是一张“Be right back”卡片。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Panda Stream 搜索结果视频（动图）：左边是 Panda Stream 图标、大字“Your iPad”和“is the streaming studio”；右边两列带红色 LIVE 标记的直播卡片不停向上滚动：角落带摄像头画面的 Mac 屏幕、并排场景、AI 数字人特写、Mac 屏幕上的放大镜，以及“Be right back”卡片。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

想逐帧查看的话，每段也都有一个小 MP4：AI Video Editor 的[头图](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4)和[搜索视频](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4)，Mirror Howl 的[头图](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4)和[搜索视频](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4)，Panda Stream 的[头图](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4)和[搜索视频](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4)，以及 Viral Captions 的[头图](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4)和[搜索视频](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4)。

### 作为可编辑项目打开

每个应用的头图视频和搜索结果视频也都是一个可编辑的 [Subclip](subclip:inline-showcase-projects) 项目，每个 HyperFrames 合成都是独立图层。你可以打开一个，改改标题或换一张卡片，导出属于你自己的版本：

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## 第 7 步：用 HyperFrames 制作视频

HyperFrames 能把一个带暂停状态 GSAP 时间轴的 HTML 页面变成视频：它把时间轴定位到每一帧，截图，再把这些帧编码。每一帧都由时间算出来，所以渲染结果是确定的，同一个文件也能直接在浏览器里打开快速预览。

### 新建项目

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### 合成的骨架

下面是一个精简过但能跑的 `index.html`，对应 1920x1280、5 秒的搜索结果视频：一个带时间属性的合成根节点，一个有自己时间设置的视频片段，以及一个注册到 `window.__timelines` 上、处于暂停状态的 GSAP 时间轴。每个补间到结尾都会回到起点，所以能循环。做头图的话，把尺寸改成 3840x1646，时长改成 6。

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

HyperFrames 依赖这几部分：根节点上的 `data-composition-id`、`data-start`、`data-duration`、`data-width` 和 `data-height`；每个 `<video>` 片段上的 `data-start`、`data-duration`（以及可选的 `data-media-start`），HyperFrames 会自己逐帧定位这些片段（每个 `<video>` 都要有 `id`，否则渲染出来是定格的）；以及一个以 `paused` 状态创建、按合成 ID 注册的时间轴。不要调用 `tl.play()`，也不要用 `setTimeout` 或 CSS 动画：任何不由时间轴驱动的东西都不会出现在渲染结果里。

### 做到无缝循环

App Store 会循环播放这些视频，所以最后一帧必须能自然接上第一帧。三条规则就够了：

1. **每个补间到结尾都回到起点。** 往下飘的卡片要飘回来；推近的缩放要缓缓拉回；出现的文字要在 `D` 之前再次消失（或者回到 t = 0 时的状态）。
2. **滚动正好移动一个周期。** 一列内容如果每 `P` 像素重复一次，就用 `ease: "none"` 在 `D` 秒内正好移动 `P`，这样 `D` 时刻的画面就等于第 0 帧。下面的示意图是 Viral Captions 那面墙：每 5 秒移动一组两张卡片，共 880 px。
3. **卡片里的视频交叉淡化回到自己的第一帧。** 片段本身不会在 5 秒处循环，所以我在最后 0.5 秒叠一份同样的片段在上面，它在源素材里提前 0.5 秒开始，并逐渐淡入。到 `D` 时，这份副本显示的正是主片段在 0 秒时的那一帧。

![示意图：5 秒搜索视频为什么能无缝循环。t = 0 s 时一列在 y = 0。t = 2.5 s 时已线性移动 440 px，即一张卡片。t = 5.0 s 时已移动 880 px，即一组两张卡片。所以 5.0 s 的画面和 0 s 完全一样，循环从 0 s 重新开始。七列各自重复 2 种字幕样式；卡片间距 440 px，一组 880 px；偶数列向上，奇数列向下，ease 为 "none"，时长 5 s。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

6 秒头图里一个片段的交叉淡化做法：

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### 模式 1：先打出提示词，再出现剪辑结果

AI Video Editor 的卖点就是“说出你想要什么”，所以搜索视频正好展示这件事：提示栏逐字打出“Add captions and a punchy title”，按下发送按钮，上方的卡片就变成剪好的视频，带标题和逐词出现的字幕。每个字符都是一个独立的 span，在时间轴上逐个显示；结果紧跟在发送之后出现。

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

头图在一排七张卡片上用了同样的节奏，每张都是真实的模板预览或真实的导出：图表、“4 HOOK MISTAKES”、路线图和数字人。

### 模式 2：字幕和标签永远不挡脸

这里字幕就是产品本身，所以它们必须看起来像应用自己的输出，而字幕压在人的嘴上会显得很别扭。我检查了每个源片段里脸的位置，把文字放在脸的周围：字幕放在下三分之一、下巴下面；标题标签放在头顶上方；提示词胶囊放在卡片下面，而不是盖在上面。

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

如果脸在片段里会移动，就用 `npx hyperframes snapshot` 查看几帧，为这个片段单独挪动文字，而不是给整段视频定一个固定位置。

### 模式 3：字幕行之间硬切

字幕行之间用硬切：上一行在下一行出现的同一帧消失，和真实导出里字幕的表现一样。两行字幕交叉淡化，会让它们在几帧之内都看不清。一行之内的单词仍然按说话的时间点逐个弹出，这些时间来自数字人片段的转写。

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### 模式 4：无限向上滚动的成果卡片

Panda Stream 的搜索视频是两列直播画面，一直向上滚动。每列有 9 张卡片，分 3 种（一列是带跟随缩放的画中画、并排和“Be right back”；另一列是放大镜、摄像头和带点击放大的屏幕），所以内容每 3 张卡片重复一次。每个直播画面都按应用真实的场景几何重建，用的是真实的 Mac 录屏，摄像头画面是数字人，连应用自己的缩放弹簧和 300 ms 交叉淡化都还原了。合成按 3840x2560 搭建，最后再缩放到 1920x1280，这样画面里的小字依然清晰。

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

每列的卡片数量要比可见高度需要的更多，即使移动了一整个周期之后也要够（这里是 3 种卡片放 9 张），否则在循环快结束时底部会露出空隙。再用一个在顶部和底部淡出的 CSS 遮罩，把卡片进出画面的位置藏起来。

### 模式 5：agent 操控设备的桌面场景

Mirror Howl 的卖点是“你的 iPhone 和 iPad 实时显示在 Mac 屏幕上”，最有说服力的成果就是 agent 在用它。头图里有一台 iPhone，以及一台显示着镜像 iPad 计算器的 Mac 桌面：agent 面板一边打出步骤，对应的按键一边闪烁，显示屏先变成 9，再变成 72；然后鼠标接手点了 AC；一张照片从 iPhone 飞进 Mac 上的 Mirror Howl 文件夹。所有画面都来自应用窗口的真实截图，只有时间节奏是编排出来的。

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

最后按 AC 不只是一个好看的节拍：正是它把显示屏重置回第一帧的状态，循环才能接上。

### 模式 6：先点一下，卡片逐个登场，最后一起闪光

Viral Captions 的头图把“in one tap”讲成一个小故事。第一秒，标志和标题停在画面中央，一只手点一下“tap”这个词，泛起一圈波纹。接着文字滑到顶部，七段字幕视频从左到右逐个进场，最后所有卡片一起闪光，轻轻放大再复原。它是一个故事，而不是无缝循环：App Store 再次播放时，会从点击那一下重新开始。

时间轴的精简示意（不是图层的原始代码）：

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

我是在共享的 [Viral Captions 项目](https://www.subclip.app/showcase/o66Hn37)里直接编辑 HyperFrames 图层做出来的。项目是 3840x2160，按 4K 渲染后，再从中间裁出头图那一条：

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### 根据反馈迭代

这些视频没有一个是一次做对的。几轮反馈，每条都只有一句话：

- “UI 卡片”：否掉，只展示成果（见上文）。
- 卡片再大一些。
- 头图里要有标语，不能只有应用名：“Edit videos with AI, just say what you want”“Your iPhone and iPad live on your Mac's screen”“Your iPad is the streaming studio”。
- 左边不要留空白。留出空白带的布局重新调整，让内容填满画面。
- Viral Captions：先是右边一张主卡片，然后是横向轮播，最后是纵向滚动；之后是“把文字往上挪”和“用彩色文字标识”。

每轮改完都看几帧（`npx hyperframes snapshot --at 0,1,2.5,4`），而不是把整段渲染出来。

### 检查、渲染和编码

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

`ffprobe` 那一行应该输出一个视频流（h264、你的尺寸、30/1、yuv420p），没有音频流，时长正好是 5.000000（头图是 6.000000）。

检查提示 Subclip 文字标识里青色的“clip”对比度不够（在白底上约 2:1）。我故意保留了，因为那是品牌色，而且字很大。这类警告要你自己拿主意，别让 agent 悄悄“修复”你的品牌。

### 用数字检查循环

把第一帧和最后一帧并排看，再量一量。先看合成本身：0 时刻和 `D` 时刻的画面应该是同一张图。

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

再看渲染出的文件，第一帧对比最后一帧：

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

我的结果：Panda Stream 在 0 秒和 5 秒的静帧得分是 SSIM 0.987、PSNR 38 dB（唯一的差别是摄像头小窗里正在播放的数字人片段）。渲染文件的第一帧对比最后一帧：Mirror Howl 的头图是 0.997 和 44 dB，搜索视频是 0.991 和 39 dB。最后一帧比循环点早一帧，所以永远不会完全相同；而快速滚动的画面在第二项测试里得分会更低，即使循环本身完美无缺。这种情况下，以静帧测试为准，再把两帧放在一起看看。坏掉的循环，比如一张卡片最后偏了 40 px，或者文字一直没消失，会表现为分数明显下降，一眼就能看出来。

## 第 8 步：通过网页或 API 上传

这些素材可以拖进 App Store Connect 上传，也可以用 App Store Connect API。我用 API，这样 agent 就能替四个应用全部代劳，但两种方法下面都会讲。包含每个请求的完整脚本，见[用 App Store Connect API 上传截图、头图和搜索结果素材](/blogs/app-store-connect-api-screenshots-header-search-assets)。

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

另外三个应用也是同样的流程。后来我重做了几页，脚本会先删掉对应显示类型截图组里的截图，再按文件名顺序上传文件夹里的 PNG，所以文件名（`01-cover.png`、`02-...`）决定了它们在商店里的顺序。

### 在网页上传头图和搜索结果视频

在 iOS 27 时代的 App Store Connect 里，同一个版本页面上有一个创意素材区域，应用侧边栏里还有一个 Asset Library。在那里上传头图（图片或视频）以及搜索结果图片或视频，然后保存。它们会随版本一起审核。

### 用 API 上传头图和搜索结果视频

这些走的是 **App Asset Library**，而不是截图组。接口是我在 App Store Connect OpenAPI 规范（4.6.1 版）里找到的，因为文档页面靠 JavaScript 渲染，agent 只拿到了标题。单个文件的流程如下：

1. `GET /v1/apps/{id}/assetLibrary` 获取应用的素材库。
2. `POST /v1/appAssetLibraryVideos`（静态图片用 `/v1/appAssetLibraryImages`），带上 `category: "CREATIVE_ASSETS"`、文件名、大小和一个 `referenceName`。
3. 把每个分片 `PUT` 到对应的 `uploadOperations` URL，再用 `uploaded: true` 去 `PATCH` 这个素材。
4. 轮询直到状态离开 `AWAITING_UPLOAD` 和 `UPLOAD_COMPLETE`。我的变成了 `PREPARE_FOR_SUBMISSION`；如果是 `FAILED`，会附带 `stateDetails`。
5. 用 `POST /v1/appAssetLibraryPlacements`，`placementType` 填 `PRODUCT_PAGE_HEADER_ASSET` 或 `APP_STORE_SEARCH_RESULTS_ASSET`，放到版本的 en-US `appStoreVersionLocalization` 上。

**替换**之前已经放上去的头图或搜索视频，还要多一步。一个本地化每种类型只能有一个 placement，所以先列出它的 placement，删掉同类型的旧的：`GET /v1/appStoreVersionLocalizations/{id}/placements`，然后 `DELETE /v1/appAssetLibraryPlacements/{id}`。旧素材仍留在素材库里，删掉的只是它的 placement。

**有个坑：**`referenceName` 不能重复使用。我第二次上传用了和第一次相同的名字，结果被拒绝了，所以每次上传都要起个新名字，比如带上版本号和日期，或者加个“v2”。

下面是我给四个应用都跑过的脚本，做了通用化处理。它会找到应用的 iOS 草稿版本，替换 en-US 本地化上同类型的已有 placement，上传文件并放上去：

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

每个文件运行一次：

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

所有 placement 都返回 `ACTIVE`，视频一直停在 `PREPARE_FOR_SUBMISSION`，直到版本送审。规范里的其他 placement 类型还有 `APP_SCREENSHOT`、`APP_PREVIEW`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET` 以及 App 内活动的素材。姊妹篇[用 App Store Connect API 上传截图、头图和搜索结果素材](/blogs/app-store-connect-api-screenshots-header-search-assets)讲得更深：你会看到的各种状态、素材库的其余部分，以及怎么读规范。想用 API 提交整个版本，见[用 App Store Connect API 和 agent 发布 iOS 应用](/blogs/launch-ios-app-app-store-connect-api-agent)。

这次会话里什么都没提交审核。所有东西都留在 2.0 草稿里，等我自己去提交。

## 提交时踩的坑

做视觉素材花了一天。让四个应用（Viral Captions、AI Video Editor、Mirror Howl 和 Panda Stream）在 2026 年 12 月 14 日达到可以送审的状态，又花了一天修各种小问题。下面逐条列出，每条都附上解决办法。背后的 API 调用和脚本，见[App Store Connect API 指南](/blogs/app-store-connect-api-screenshots-header-search-assets)。

### Media Manager 还要一组 6.1 英寸 iPhone 截图

App Store Connect 里新版的 Media Manager，在你只上传了 6.7 英寸截图组（`APP_IPHONE_67`）时，会把“iPhone with Dynamic Island (medium display)”这个位置显示为空。我把同一套页面缩放到 1179x2556，作为 `APP_IPHONE_61` 上传：

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

之后素材库里会出现 `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`、`IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` 和 `IPAD_13_PROFILE` 这几个 placement 组。新的显示类型还没有截图组，所以替换脚本要在截图组不存在时先创建，而不是默认它已经在那里。只支持 iPad 的应用（`TARGETED_DEVICE_FAMILY = 2`，比如 Panda Stream）可以让 iPhone 标签页空着。

### TestFlight：每个构建都要单独过 beta 审核

- 每个构建都需要自己的 Beta App Review 批准。旧构建批过了，新构建也不会自动沿用，而且 TestFlight 构建 90 天后本来就会过期。
- `POST /v1/betaAppReviewSubmissions` 返回 `422 ENTITY_UNPROCESSABLE`，只有一句“Please try again later”，没给原因。常见原因我们都查了：有个构建的“What to Test”是空的，我们补上了；反馈邮箱和联系人都设好了；`usesNonExemptEncryption` 是 false；构建也是用正式版 Xcode 打的。它还是拒绝。
- 新版网页布局里，TestFlight 群组页面上没有 Submit 按钮。先看看有没有待签署协议的横幅，然后到 App Store Connect 网页上提交，那里会显示真正的原因，而不是一个光秃秃的 422。

### Support URL、营销 URL 和 What's New

- **Support URL 不能是 `mailto:` 链接。** PATCH 返回 409。在一个真实网页上放一个写着支持邮箱的 Support 区块（我们给每个应用的 GitHub Pages 站点加了 `#support`），再把 Support URL 指向那里。营销 URL 可以是另一个页面，我们用的是 prosamik.com 上的项目页。
- **首个 1.0 版本不能设置 What's New。** `whatsNew` 返回 `409 STATE_ERROR`。等第一次更新时再填。

### Add for Review 之前要填的字段

点 Add for Review 之前，App Store Connect 会要求填好下面这些，而且每一项都能用 API 设置：

- App Store 版本上的 `copyright`。
- app info 上的主类别和次类别。如果次类别已经占着你想设为主类别的那个，会提示“You may not select the same category twice”，所以要先改次类别。
- 应用上的 `contentRightsDeclaration`。
- 完整的年龄分级声明。大约有 26 个问题，新应用一开始大部分都没填。
- 审核联系人和给 App Review 的备注。我们直接从应用的 TestFlight beta 审核信息里复制了联系人。

### App Privacy 只能在网页上填

App Privacy 的答案没法用 API 设置，只能在 App Store Connect 网页上填：

- 没有分析、也没有服务器的应用：选“Data Not Collected”。
- 接了 PostHog 的应用：在“Analytics”下声明 Email、User ID、Product Interaction 和 Diagnostics，再加上 Coarse Location（来自 GeoIP）和 Device ID（分析用的安装 ID）。全部关联到用户，都不用于跟踪。
- 每种数据类型在你填完它的对话框时就会单独发布，最后没有统一的发布步骤。
- 给一个已经保存的数据类型再加一个用途时，我们遇到“Linked to user”被改回 No 的情况。最后把每种类型都重新打开检查一遍。

### 需要配套应用的审核备注

Mirror Howl 需要配合 Mirror Howl for Mac 使用，控制功能还需要 iOS 27 的开发者模式。审核员不知道这一点就会拒掉，所以 App Review 备注里写了：

- 怎么获取 Mac 应用（附 GitHub releases 链接）；
- 一步一步怎么测试；
- iOS 应用只用了公开 API，控制功能来自 macOS 的开发者设备服务，和 Xcode 用的是同一套；
- 其他功能不开开发者模式也都能用。

Panda Stream 的备注说明了去哪里下载 Mac 端推流程序、怎么配对，以及开播是可选的，因为需要推流密钥。

### 审核风险检查清单

提交前，我把每个应用都按常见的被拒原因过了一遍：

- **把限时通行证当消耗型项目卖。** 会到期的权益应该做成订阅或非续期订阅。
- **关键词里有竞品商标**，比如“tiktok editor”。删掉。
- **App Store 描述里出现“Beta”或 TestFlight。** 商店页面描述的是正式发布的应用。
- **App Store 构建里有 GPL 或 AGPL 代码。** 检查你自己的许可证，以及每个依赖的许可证。
- **提供 Google 登录时，也要提供 Sign in with Apple。**
- **有账号体系的应用，要能在应用内删除账号。**
- **卖任何东西，都要有 Restore Purchases（恢复购买）。**

### 我们自己的两个 bug

**HyperFrames 视频在 Subclip 导出里卡住不动。** HyperFrames 图层里的视频，整段片段都停在第一帧。渲染器只会从公开的 HTTPS 地址拉取视频帧，而项目素材交给它的是一个 `127.0.0.1` 地址。另一条截帧路径（用于片段导出和 `view_frame` 静帧）则根本没有注入视频帧。修复已经写进 AI Editor 代码，会随下一个应用构建发布：把项目视频作为本地文件链接到渲染目录，并改用 HyperFrames 引擎的视频帧注入器。在 HyperFrames 图层里，项目素材这样引用：

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

分享出去的 Subclip 项目，只有当前版本有一份完整导出完成时，展示页上才会播放视频。改完之后要重新导出一次，展示页才会有当前版本的视频。

**iOS 编辑器把项目时长向上取整到整秒。** 一个在 12.03 秒结束的片段，会得到 13 秒的项目。现在时长始终等于最后一个元素的结束时间，拖动时实时变长，松手后吸附回去。不管你的视频是用什么做的，上传前都检查一下真实时长：第 7 步里那行 `ffprobe` 会把它打印出来。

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
| 第二次上传头图或搜索素材时用了同一个 `referenceName`，被拒绝 | 素材库里的参考名称不能重复使用 | 每次上传都用新的 `referenceName`（加上“v2”或日期） |
| 新的头图或搜索视频要替换一个已经放上去的 | 这个本地化已经有同类型的 placement | `GET /v1/appStoreVersionLocalizations/{id}/placements`，`DELETE /v1/appAssetLibraryPlacements/{id}` 删掉同类型的那个，再放上新素材 |
| 视频循环时能看到明显跳变 | 某个补间没有回到起点，或者滚动多走或少走了一个周期 | 每个补间都在起点结束，滚动用 `ease: "none"` 正好移动一个周期，并对比 0 秒和结尾的静帧 |
| 卡片里的片段在循环点跳了一下 | 片段在结尾时不在第一帧 | 在最后 0.5 秒叠一份副本交叉淡化，让它正好落在第一帧 |
| 三段视频的第一版被否掉 | 展示的是应用界面，而不是它做出来的东西 | 展示成果：做好的视频、直播画面、正在被操控的设备 |
| Media Manager 把 6.1 英寸 iPhone 位置显示为空 | 只上传了 6.7 英寸截图组（`APP_IPHONE_67`） | 把 1179x2556 的副本作为 `APP_IPHONE_61` 上传，截图组不存在就先创建 |
| `POST /v1/betaAppReviewSubmissions` 返回 422“Please try again later”| 没给原因；在我们这里，不是 What to Test 为空、联系人或加密设置的问题 | 先看有没有待签署协议的横幅，再到 App Store Connect 网页上提交，查看真正的原因 |
| 保存 Support URL 时返回 409 | 不接受 `mailto:` 链接 | 指向一个带 Support 区块的真实网页 |
| 设置 What's New 时返回 `409 STATE_ERROR` | 这是应用的首个版本 1.0 | 等第一次更新时再填 What's New |
|“You may not select the same category twice”| 次类别已经占着你想设为主类别的那个 | 先改次类别，再改主类别 |
| App Privacy 里“Linked to user”又变回 No | 给已保存的数据类型加用途时被重置了 | 最后重新打开每种数据类型，再设置一次 |
| Subclip 导出里，HyperFrames 图层中的视频停在第一帧 | 旧版应用把项目素材以 `127.0.0.1` 地址交给渲染器 | 更新应用；素材用 `subclip-media://asset/<id>` 引用 |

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

这次用的是：iPhone 截图 1290x2796（6.9 英寸截图组），iPad 截图 2732x2048（13 英寸截图组），头图是 3840x1646（四个应用都用 6 秒视频；Viral Captions 最初用的是 PNG），关键内容放在安全框里（x 1097 到 2743，y 493 到 1154），搜索结果视频是 3:2，1920x1280（最大 3840x2560）。视频都是 H.264、yuv420p、30 fps，没有音轨。导出前先在 App Store Connect 里确认最新要求，因为 Apple 会调整。

### App Store 截图里可以用 AI 生成的人物和手吗？

我用了 AI 生成的人物和手，他们手里的界面是真实的应用。关键在于展示的应用 UI 必须真实，文案不能宣称应用没有的功能。别把 AI 人物包装成真实用户或用户评价。

### 头图和搜索结果素材有什么区别？

头图是 iOS 27 产品页顶部那张宽幅图片（或视频），这里是 3840x1646。搜索结果素材是一张 3:2 的图片或一段视频，在你的应用出现在 App Store 搜索结果里时展示。两者分开上传、各有各的 placement，都随版本一起审核。

### 搜索结果视频可以多长，需要声音吗？

5 到 30 秒，30 或 60 fps。它静音播放，所以我的视频干脆没有音轨（`ffmpeg -an`）。每段搜索结果视频正好 5 秒，每段头图视频约 6 秒，都是 30 fps，做成了无跳变的循环。

### App Store Connect API 能上传头图和搜索结果视频吗？

能。它们走 App Asset Library：在素材库里用一个新的 `referenceName` 创建图片或视频素材，上传字节，再在版本的本地化上创建一个类型为 `PRODUCT_PAGE_HEADER_ASSET` 或 `APP_STORE_SEARCH_RESULTS_ASSET` 的 placement。要替换的话，先删掉同类型的旧 placement。我的返回了 `ACTIVE`。

### 应该上传多少张截图？

我每种设备用了 6 张：一张封面讲核心卖点，之后每页讲一个功能。Apple 允许每种显示尺寸最多 10 张。上传最大的 iPhone 尺寸，Apple 会把它缩放到更小的 iPhone 上，所以我删掉了旧的 6.5 英寸截图组。新版的 Media Manager 仍会把 6.1 英寸的“iPhone with Dynamic Island (medium display)”位置显示为空，所以我还把 1179x2556 的副本作为 `APP_IPHONE_61` 上传了。

### 点 Add for Review 之前，App Store Connect 需要哪些东西？

除了截图和构建，还需要：版权信息、主类别和次类别、内容版权声明、完整的年龄分级问卷、带备注的审核联系人、一个指向真实网页（不是 `mailto:`）的 Support URL，以及 App Privacy 的答案。除了 App Privacy，其余都能用 App Store Connect API 设置；App Privacy 只能在网页上填。

### 能跳过 Figma，直接生成页面吗？

可以，但让 Figma 留在流程里，每一页都能手动修改。有了 MCP，重复的排版交给 agent，你自己改一个标题也只要十秒钟。

## 下一步

如果不想用 agent，可以从[用 Figma 手动制作 App Store 截图](/blogs/how-to-create-app-store-screenshots-figma)开始。走 agent 路线的话，用[Figma MCP 原型图指南](/blogs/design-app-mockups-figma-ai-agent-mcp)配好 Figma，装上 [Mirror Howl](/projects/mirror-howl) 获取真实界面（[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)，[TestFlight](https://testflight.apple.com/join/3zDd4t7f)），用 HyperFrames 制作视频，或者从某个[可编辑的展示项目](https://www.subclip.app/showcase/1QjBf6T)起步，再用[App Store Connect API 上传指南](/blogs/app-store-connect-api-screenshots-header-search-assets)里的上传脚本。准备提交时，[用 App Store Connect API 发布 iOS 应用](/blogs/launch-ios-app-app-store-connect-api-agent)讲了发布的其余部分。
