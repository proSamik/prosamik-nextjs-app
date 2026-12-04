---
title: 如何用 AI 智能体在 Figma 中设计 App 原型图（Talk to Figma MCP）
seoTitle: 如何用 AI 智能体在 Figma 中设计 App 原型图（MCP）
description: 用 Talk to Figma MCP 让 Claude Code 在 Figma 里设计 iPhone 原型图：频道、分区、图片填充、导出自检、子智能体，以及插件的各种限制。
category: MCP 服务器
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, ai 生成 figma 原型图, figma mcp 设计, claude code figma, figma mcp set_image_fill, figma mcp 导出图片, app 引导页原型 ai, figma mcp 限制, ai 智能体 ui 设计 figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: Subclip 是这些原型图所服务的 AI 视频编辑器，它的 iPhone 应用和 Viral Captions 用的就是智能体在 Figma 里做出来的界面。
rankizzBlurb: Rankizz 帮你追踪 Figma 和 AI 设计类文章在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

AI 智能体可以在 Figma 里设计真正的 App 界面：框架、文字、图片和流程，打开就能编辑，也能直接交给开发。读完这篇，你会知道怎么用 Claude Code 和免费的 Talk to Figma MCP 服务器搭好环境，怎么避免智能体把共享文件改乱，它怎么检查自己的成果，以及这个插件在哪里不够用。

内容来自我在自己 iPhone 应用的 Figma 文件里做的两次设计。第一次，Claude Code 为 AI Video Editor by Subclip 做了引导流程；后来，一个子智能体为 Viral Captions v2 设计了 16 个界面。两次都经过好几轮修改，而这些修改反而是最有价值的部分，所以我全写在下面了。

![智能体在 Figma 里做出的 Viral Captions v2 分区：上面一排是 8 个引导页（欢迎、你在哪发布、字幕样式、口语语言、你的形象、登录、付费墙、照片权限说明），下面一排是核心应用（首页、导入、字幕编辑器、在 iPhone 上导出、云端渲染和完成），每个界面上方都有一行说明。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## 为什么要让智能体来设计

- **枯燥的部分快。** 12 个风格一致的 iPhone 界面，有真实文案、真实价格和真实状态，一次子智能体运行就搞定，不用花一天去拖矩形。
- **设计仍然可编辑。** 和图片生成器不同，成果是 Figma 图层。改一个词、换一张图，我自己就能动手。
- **智能体懂代码。** 它先读了 App 的 SwiftUI 文件和价格表再动笔，所以原型图和 App 实际能做的事一致。
- **评审就在日常工作的地方。** 每一轮方案、流程和图标都放进同一个 Figma 文件，我在改代码之前就在里面通过或否决。

代价是：不加纠正的话，智能体的审美很大众，而且插件有实实在在的限制（字体、特效、文件管理）。要做好多轮评审的准备。

## 快速回答

1. 安装 Talk to Figma MCP 服务器和它的 Figma 插件（[我的免费 fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)），用 `claude mcp add -s user` 把服务器加进 Claude Code，然后在一个轻量的设计文件里运行插件。
2. 把插件的频道名告诉智能体，并让它先 `join_channel`。
3. 明确告诉它在哪里工作：在固定位置新建一个分区，并列出绝对不能动的已有分区。
4. 让它用 `create_frame`、`create_text` 和 `set_image_fill`（接受本地文件路径）搭框架，用你指定的真实素材。
5. 让它在汇报之前，用 `export_node_as_image` 导出每个框架，并亲自看一遍 PNG。
6. 在 Figma 里评审，把你的修改意见写成规则，再跑下一轮。

## 我的运行环境

| 项目 | 内容 |
|---|---|
| 智能体 | macOS 上的 Claude Code，长时间的设计任务另用子智能体 |
| MCP 服务器 | Talk to Figma（[我的免费 fork](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)，源自 [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp)，用 Bun 运行），stdio，用户级作用域 |
| Figma | Figma 桌面应用，在文件里运行插件 |
| 文件 | 一个设计文件，每个项目一个分区，最后高度约 20,000 px |
| 框架 | iPhone 393 x 852 |
| 素材 | App 图标、真实的字幕预设缩略图、渲染成 PNG 的品牌图标 |

## 第 1 步：让智能体连上 Figma

Talk to Figma 的配置分三部分：智能体启动的 MCP 服务器、一个小的 WebSocket 中继，以及在打开的文件里执行命令的 Figma 插件。插件连上后会显示一个频道名，智能体必须先加入这个频道，才能做其他任何调用。

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

然后在智能体会话里说：

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

每次重新启动插件，频道名都会变。重新打开插件后，如果调用开始报 `Request to Figma timed out`，说明智能体还停在旧频道上，把新名字给它就行。作用域和确认服务器是否加载成功，可以看[给 Claude Code 添加 MCP 服务器](/blogs/claude-mcp-add-claude-code-scopes)。想让 Figma 和插件在服务器上 24 小时运行，看[无头 Figma MCP 配置](/blogs/figma-mcp-server-linux-vps-headless)。

## 第 2 步：从轻量文件开始，别用一堆模板

我第一次是在一个社区文件的副本里试的，里面有 500 多个 App Store 截图模板。智能体用 `get_node_info` 去读一个大模板框架的详情，插件就卡死了。之后连 `get_pages` 都超时，重新加入频道也没用。

解决办法是新建一个空的设计文件，重新启动插件。之后一切都很快。有两点体会：

- **工作文件要轻。** 嵌套很重的实例会让读取慢到卡住插件。只复制你需要的框架。
- **不要让智能体盲读大节点。** 先用 `get_document_info`，再对小而具体的节点用 `get_node_info`。

插件也没法新建或重命名文件。智能体是通过操作我 Mac 上的 Figma 应用打开新文件的，之后还让我手动改文件名。

## 第 3 步：给智能体一个分区和一份禁区清单

在共享的画板上，最重要的指令是哪里不能碰。第一天之后，我给的每份任务说明都以这段开头：

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

这条规则来自一次真实的事故。有个智能体往 "App icon options" 分区里加了一行图标，分区长高后压到了别的框架上，于是程序把这个分区挪走来腾地方。后来我手动把它拖回我真正想放的位置，并让 Claude 记住这件事，于是有了一条保存下来的记忆规则：**在用户摆好的分区里追加行，只增加它的高度，绝不对它调用 `move_node`**。之后的智能体读到这条规则，就改成调整分区大小，不再移动它。

## 第 4 步：用真实素材来搭

插件能创建框架、矩形、文字和分区，设置填充、描边、圆角、自动布局和内边距，还能用图片填充一个节点。最后这一项，正是让原型图看起来像真的关键。`set_image_fill` 接受本地文件路径，智能体可以把磁盘上任何 PNG 或 JPG 放进去：

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

设计 Viral Captions v2 的子智能体是这样做每个界面的：

1. 用 `create_frame` 在分区里建一个 393 x 852 的界面。
2. 用带 `parentId` 的 `create_frame` 或 `create_rectangle` 建子元素，做卡片、按钮和图片位。
3. 用 `create_text` 写每一个标签，用真实文案。
4. 照片、图标和 logo 用 `set_image_fill`。
5. 把做好的界面用 `clone_node` 复制，作为下一个界面的起点，保持边距和字号体系一致。

**图标只能当图片用。** Figma 里没有 SF Symbols，插件也不能导入 SVG。子智能体从 simple-icons 取品牌标志，从 Lucide 取界面图标（两者都是开放授权），用无头 Chrome 渲染成 PNG，再填进小框架里。登录按钮上的 Google G 和 Apple 标志也是这样做的。

![Figma 文件里 Viral Captions v2 的三个引导页：欢迎页有三张 9:16 的字幕预设卡片、Subclip 的 logo 和标题 "Captions people stop for."；"Where do you post?" 页用紧凑的两列网格放着真实的 TikTok、Instagram、Shorts、YouTube、LinkedIn、X、Facebook 和 Snapchat 标志；"Pick your caption style" 页有六个真实的预设缩略图，例如 Bold Clean、Spotlight 和 Kinetic Yellow。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## 第 5 步：让智能体检查自己的框架

工具返回的结果只会说节点已创建，不会告诉你好不好看。我给的每份任务说明，结尾都有这条规则：

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

这真的查出了问题。第一个编辑器界面里，导出图显示工具栏标签贴到了主屏指示条，视频静帧底部还有一条烧进去的文字。另一轮里，有个界面的标签栏和键盘的子元素悄悄丢了，只有导出图才看得出容器是空的。智能体把它们重建了。

有一个 Figma 的怪癖值得一提。对同一个节点再次执行 `set_image_fill` 后，插件报告图片哈希已经变了，Figma 却还在渲染旧图；另一个哈希相同的节点反而显示了新图。办法是填充一个全新的矩形，放到同一个图层位置，再删掉旧的。

## 第 6 步：把流程画成分支图

对于引导流程，光是一排界面不够，我想看到每个选择之后会发生什么。真正的连接线只有 FigJam 里才有，所以 `set_default_connector` 报了 "No connector found in the current page"。智能体于是用 4 px 的细框架画箭头，并给每个选项配上文字标签（"Subclip AI"、"Claude / ChatGPT"、"Own API key"、"Not now"）。

![Figma 里画的 AI Video Editor 引导分支流程图：欢迎、你要做什么、权限和 "How should AI edit for you?" 排成一排，后面是三个带标签的分支。Subclip AI 直接进首页；Claude 或 ChatGPT 进入连接页、通行证页、登录和邮箱验证码；自带 API key 进入 key 页再到首页。邮箱输入框已做模糊处理。](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

第一版里，每条线上方都飘着 "arrow" 这个词。Figma 会在画布上显示框架名，而每个箭头框架都叫 "arrow"。把这些名字清空后，画板就干净了。

这个画板还改变了产品本身。看到分支后我意识到，登录不该紧跟在权限之后，选了 Subclip AI 应该直接进编辑器，通行证和邮箱的界面只在第一次发送提示词时出现。光看一列界面清单，我是做不出这个决定的。

## 可编辑图层还是渲染出来的界面

有一次我要深色和浅色两套主题、共 24 个界面。通过插件调用去搭大约 2,000 个图层不现实，于是智能体用 HTML 套件做出界面，用无头 Chrome 渲染成 PNG，再作为图片填充放进去。速度很快，但框架只是一张张扁平的图片。

| 做法 | 适合 | 不擅长 |
|---|---|---|
| 通过插件做可编辑图层 | 要在 Figma 里继续微调的最终界面、交付开发 | 几十个复杂界面做起来慢；字体和特效有限 |
| HTML 套件渲染成 PNG 再放进 Figma | 界面多、一套颜色变量出两套主题、快速探索 | 在 Figma 里改不了一个字，得改 HTML 再重新渲染 |

我现在的规矩是：先用渲染出来的界面探索，再把选定的方向做成可编辑图层。

## 我的修改意见，整理成规则

这是我在两次任务里给出的修改意见。智能体总会重复犯这些错，所以它们现在都写进了我每份设计任务说明里。

| 智能体做了什么 | 我怎么说 | 规则 |
|---|---|---|
| 每个框架里都用我测试视频的截图当"创作者" | 别用我的照片 | 不用个人照片。用真实的产品素材，或授权明确、生成出来的人物 |
| 换成通用的图库照片，后来又换成生成的头像 | 用我们真实的字幕预设缩略图 | 优先用产品自己的素材，它们展示的是真实功能 |
| 平台 logo 画成简单的字形 | logo 不对，设计很差 | 用渲染成图片的真实品牌标志 |
| 写了 "Subclip AI · Claude · Own key" 这样的标签 | 去掉词与词之间的圆点，看着像 AI 生成的 | 不用中点分隔；用换行、逗号或单独的标签 |
| 把平台选择器铺成一长串列表 | 整体做紧凑一点 | 选择器用两列网格，间距收紧 |
| 在第一个界面就显示通行证徽章 | 入口处别显示通行证 | 用户还没做任何操作之前，不出现付费墙或登录 |
| 用了占位 logo | 用正确的 Subclip logo | 只用真实的 logo 文件 |

最后这一批修改，子智能体是这样落实的：扫描全部 176 个文本节点找中点，替换所有用了我照片的图片填充，并重新导出每个框架。它还主动汇报了自己拿主意的地方（30-Day Pass 上的 "Recommended"、"260 credits" 这类编出来的示例数字），评审因此快了不少。

## 插件的限制

| 限制 | 表现 | 解决办法 |
|---|---|---|
| 字体 | 所有字都是 Inter，插件不能选别的字体族 | 用图片展示特殊字体（衬线样式靠预设缩略图呈现） |
| 渐变、模糊、旋转 | 工具里没有 | 用纯色填充，或把效果渲染成 PNG |
| 单独设置每个角的圆角 | 这个插件版本不支持 | 统一圆角，用父框架裁切圆角 |
| 连接线 | 仅限 FigJam | 用细框架当线，加文字标签，框架名留空 |
| 文件 | 不能新建或重命名文件 | 手动操作，或驱动 Figma 应用 |
| 大文件 | 读取大的 `get_node_info` 可能让插件卡死 | 在轻量文件里工作；重启插件并重新加入频道 |
| 导入 SVG | 不行 | 把 SVG 渲染成 PNG，再用 `set_image_fill` |

## 长时间的设计任务用子智能体

Viral Captions v2 的设计是在子智能体里跑的，同时我在主会话里写登录代码。这样几百次 Figma 调用就不会占用主会话的上下文。修改意见在运行途中以消息的形式送到它那里，它会在汇报之前改好。有三点让它跑得顺：

- **完整的任务说明。** 频道、分区位置、禁区清单、产品事实（不能改的价格、品牌色、登录按钮规格）、框架清单和素材路径。
- **把自检写进说明。** 导出每个框架，看过再汇报。
- **结构化的汇报。** 框架 ID、每个界面展示什么、修改后变了什么，以及所有它自己拿主意的地方。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 每次调用都报 `Request to Figma timed out` | 插件关了或卡死了，或者智能体还在旧频道 | 重启插件，把新频道给智能体 |
| 一次读取后插件卡死 | 对巨大的模板框架用了 `get_node_info` | 换新的轻量文件；避免读取大节点 |
| `Failed to find a connector` | 在设计文件里用了 `set_default_connector` | 用框架画箭头；连接线仅限 FigJam |
| 每条线上方都有 "arrow" 字样 | Figma 在画布上显示框架名 | 把线框架的名字清空 |
| 填了新图片后还是显示旧图 | Figma 在该节点上保留了旧的渲染 | 填充一个新矩形，放到同一层位置，再删掉旧的 |
| 框架的子元素消失了 | 原因不明，任务中途出现过一次 | 每批操作后重新导出，把缺的重建 |
| 文件名改不了 | 插件没有文件相关工具 | 在 Figma 里手动改名 |

## 安全

- **让中继只在本机监听。** MCP 服务器和插件之间的中继应该只监听 `127.0.0.1`。能连上它的人都可以编辑你打开的文件。
- **别喂私人照片。** 你传给 `set_image_fill` 的图片会进入 Figma 文件，而文件链接是会被分享出去的。
- **留意智能体读到的内容。** 社区文件里可能藏着专门用来引导智能体的文字。把节点里的文字当作数据看待。
- **小心删除类工具。** `delete_node` 和 `delete_multiple_nodes` 一次调用就能删。先让智能体列出要删什么，并记得 Figma 的版本历史是你的后悔药。

## 如果让 AI 智能体来做

- 给它一块围起来的工作区（一个分区），和一份绝不能移动或编辑的节点清单。
- 让它在汇报之前，导出并查看每一个框架。
- 把你的修改意见记成规则，贴进下一份任务说明。
- 让它列出自己拿主意的地方和占位数字，方便你核对。
- 它工作时保持插件打开，重启之后记得给它新的频道。

## 用智能体试一试

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## 常见问题

### Claude Code 能在 Figma 里做设计吗？

能。配上 Talk to Figma MCP 服务器和它的插件，Claude Code 就能在打开的文件里创建框架、文字、图片和分区，成果是可编辑的 Figma 图层。

### Talk to Figma MCP 支持图片吗？

支持。`set_image_fill` 可以用本地文件路径的图片填充节点。图标和 logo 也要以图片形式放进去，因为不能导入 SVG。

### Figma MCP 为什么总是超时？

要么插件关了，要么在大文件上卡死了，要么重启后频道名变了。在轻量文件里重新打开插件，并把新频道给智能体。

### AI 智能体能在 Figma 设计文件里画流程箭头吗？

不能画成真正的连接线，那只有 FigJam 才有。用细框架画线并加文字标签，再把框架名清空，Figma 就不会在画布上显示名字。

### Figma MCP 能用哪些字体？

在我的运行中只有 Inter。插件不能选字体族，所以需要其他字体的样式，我是用图片来展示的。

### 怎么防止 AI 智能体乱动我的 Figma 布局？

给它一个新的分区去工作，并列出绝不能移动的节点。告诉它要增加分区的高度，不要重新定位。

## 下一步

同一个 Figma 文件里关于图标的部分，可以看[用 Codex CLI 生成 App 图标方案并在 Figma 里评审](/blogs/generate-app-icon-codex-cli-figma)。想在服务器上给智能体运行 Figma，看[无头 Figma MCP 服务器指南](/blogs/figma-mcp-server-linux-vps-headless)；要做商店图片，看[在 Figma 里制作 App Store 截图](/blogs/how-to-create-app-store-screenshots-figma)。这里的界面是为 [Subclip](subclip:inline-figma-mockups) 的 iPhone 应用做的。
