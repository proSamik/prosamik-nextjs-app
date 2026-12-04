---
title: 如何用 Codex CLI 生成 App 图标方案，并在 Figma 里挑选
seoTitle: 用 Codex CLI 生成 App 图标，再到 Figma 里对比挑选
description: 用 codex exec 和内置的图像生成工具生成 iOS App 图标方案，分轮修改，在 Figma 里对比挑选，最后把选中的那张装进 Xcode。完整流程都在这里。
category: AI 智能体
publishedAt: 2026-12-01T02:11:06+05:30
updatedAt: 2026-12-01T02:11:06+05:30
order: 111
readTime: 14 min
primaryKeyword: ai 生成 app 图标
keywords: [ai 生成 app 图标, codex cli 生成图片, codex exec 图片, app 图标创意, ios app 图标 1024, ai 图标提示词, figma 对比 app 图标, appiconset 单一尺寸, app 图标 主屏幕 尺寸]
related: [design-app-mockups-figma-ai-agent-mcp, codex-mcp-server-setup, figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma]
subclipBlurb: Subclip 的 iPhone 版 AI Video Editor 用的就是本文里这只坐着的企鹅图标，从 Codex 生成、再到 Figma 里评审的多轮方案中选出来的。
rankizzBlurb: Rankizz 追踪你的 App 和 AI 工具教程在 Google 的排名，以及是否被 AI 搜索引用，提供 Web 应用、REST API 和 MCP 服务器。
---

Codex CLI 可以根据文字需求和一张参考图生成 App 图标方案，再让智能体把所有方案摆到 Figma 里，方便你对比。读完这篇，你就有一套可以重复使用的流程：写需求、用 `codex exec` 生成、在 Figma 里评审、修改最喜欢的一张、检查主屏幕上的显示大小、装进 Xcode。

这是我给 Subclip 的 AI Video Editor 做图标时用的流程。一个下午出了从 A 到 T 的好几轮方案：抽象的播放标志、各种姿势的企鹅吉祥物、“Sub”标志的多种变体，最后是一只坐在弧形视频时间轴后面的企鹅，也就是 App 现在的图标。Claude Code 负责驱动 Codex 和 Figma，我负责挑选和纠正。

![Figma 里的“App icon options”分区：一行行排开的图标候选，从抽象播放标志和早期戴耳机的企鹅，到拿着播放按钮或“AI”三角形的企鹅、六种“Sub”标志变体、拿着 Sub 标志的全身企鹅、手机上显示编辑器的企鹅，再到弧形时间轴后面的 T1 至 T3 坐姿企鹅，还有白底的 T3W 和三个圆角 3D 图层标志。](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/app-icon-options-figma-section-20261201.webp)

## 为什么要出多个方案，而不是只做一个图标

- **没见过的图标，你说不清楚。** 我最早的需求写得不差，结果还是不对。一次看到十个方案，我才知道自己要什么（“第 4 个，但是播放按钮要简单”）。
- **修改成本低。** Codex 可以编辑你附上的图片，“同一只企鹅，换成白底”只是再跑一次，不用重新设计。
- **Figma 会保留历史。** 每一轮都留在画板上，我可以回到三轮之前的方案（K 变成 K2、K3，再变成 T 系列）。
- **没看过的东西不上线。** 我给智能体定的规矩是：装进 App 之前，一定先在 Figma 里给我看方案。

## 快速回答

1. 把需求写进一个文件（`BRIEF.md`）：画什么、确切的文件名、1024 x 1024、铺满的方形、不要透明、以及一份禁止项清单。
2. 运行 `codex exec --skip-git-repo-check -s workspace-write "Read BRIEF.md and do exactly what it says." -i reference.png < /dev/null`。提示词放在 `-i` 前面，并关闭 stdin。
3. 用 `sips` 检查每张 PNG（宽度 1024，`hasAlpha: no`），再用眼睛看一遍。
4. 把所有方案放进 Figma 的同一个分区，做成带说明文字的 450 x 450 图片框，用 `set_image_fill` 配合本地路径填充。
5. 选一个，把它附上，再跑一次 Codex 来修改，然后在 60 到 180 px 下检查。
6. 把胜出的那张复制到 `AppIcon.appiconset/AppIcon-1024.png`，重新构建。

## 我用的环境

| 项目 | 内容 |
|---|---|
| 图像生成 | Codex CLI 0.172（`codex exec`）及其内置图像生成工具（使用内置工具不需要 `OPENAI_API_KEY`） |
| 驱动 | Claude Code，在后台运行 Codex，并把结果放进 Figma |
| Figma | Talk to Figma 的 MCP 和插件，一个“App icon options”分区 |
| App | SwiftUI 的 iPhone App，资源目录里只有一个 1024 x 1024 的 App 图标 |
| 品牌 | 青色 `#26C9D6`、藏青色 `#153592`、白色，以及网站 404 页面上的企鹅吉祥物 |

## 第 1 步：把需求写成文件

很长的提示词直接写在命令行里，会被引号搞坏，在日志里也容易被截断。所以我每一轮都把需求写成输出文件夹里的一个文件，再让 Codex 照着做。第一轮企鹅的需求是这样的（有删减）：

```text
Design 4 iOS app icon options for "AI Video Editor by Subclip" using the SAME mascot
and art style as the attached penguin-404.png: cute soft-3D cartoon penguin, navy back,
white face and belly, orange beak and feet. Must NOT look like Linux Tux.
Use your built-in image_gen tool. Save each as an exact 1024x1024 PNG, full-bleed
square (no rounded corners, no transparency), in this directory.
STRICT: NO headset, NO stars, NO sparkles, NO text. Show "AI" through the ideas below.
Bold simple composition readable at 60px, penguin large and centered.
1. icon-k-penguin-phone-timeline.png: penguin holding a phone showing a tiny timeline.
2. icon-l-penguin-ai-glasses.png: penguin with round glasses whose lenses glow cyan.
3. icon-m-penguin-talk-bubble.png: penguin with a speech bubble holding a play triangle.
4. icon-n-penguin-neural-play.png: penguin next to a play triangle made of nodes.
Do not stop until all 4 PNG files exist. Then list them.
```

让需求奏效的几点：

- **确切的文件名。** 智能体可以等这些文件出现，也不用猜着去放置。
- **“铺满的方形，不要圆角，不要透明。”** 圆角由 iOS 自己加遮罩，而且 App Store 的图标不能有 alpha 通道。
- **一份“STRICT”禁止项清单。** 清单里的每一条，都是我在前几轮里给过的修改意见。
- **“60px 下也能看清”。** 这会促使模型画出大而简单的形状。
- **“没生成完就不要停”。** 没有这句，有时它只描述一下计划就结束了。

## 第 2 步：避开两个坑来运行 codex exec

在放着需求文件和参考图的文件夹里，这条命令可以正常工作：

```bash
codex exec --skip-git-repo-check -s workspace-write -C "$PWD" \
  "Read BRIEF.md in the current directory and do exactly what it says. penguin-404.png is attached." \
  -i penguin-404.png < /dev/null > codex.log 2>&1
```

我路上踩了两个坑：

| 现象 | 原因 | 解决办法 |
|---|---|---|
| Codex 马上退出，提示 `Reading prompt from stdin...` 和 `No prompt provided via stdin.` | `-i` 接收的是文件列表（`-i, --image <FILE>...`）。写成 `-i ref.png "prompt"` 时，提示词被当成第二张图片，Codex 就没有提示词了 | 把提示词放在 `-i` 前面 |
| 在 `Reading additional input from stdin...` 之后一直卡住，没有图片出来 | 放在后台运行时，`codex exec` 一直在等 stdin 的更多输入 | 用 `< /dev/null` 关闭 stdin |

然后等文件生成，而不是靠猜时间：

```bash
until [ $(ls icon-*.png 2>/dev/null | wc -l) -ge 4 ] || ! pgrep -f "codex exec" >/dev/null; do sleep 8; done
for f in icon-*.png; do sips -g pixelWidth -g hasAlpha "$f" | tail -2; done
```

每个文件都应该显示 `pixelWidth: 1024` 和 `hasAlpha: no`。如果图片带 alpha 通道，就让它重新生成，并强调“不要透明”，或者把它合并到背景色上。

日志里还有 Codex 启动时的 MCP 报错（我的 Codex 配置里有些服务器需要登录）。它们不影响图像生成，不过 Codex 配置精简一点，日志会更好读。

## 第 3 步：改最喜欢的那张，而不是从头再来

选中一个方案后，下一轮的需求就附上这张图，只改一处。这样角色和风格在各轮之间都能保持稳定：

```text
Edit the attached icon-n-penguin-neural-play.png with your built-in image_gen tool and
save the result as icon-n2-penguin-play.png (exact 1024x1024 PNG, full-bleed square,
no rounded corners, no transparency).
Keep EVERYTHING the same (same penguin, pose, lighting, cyan background, composition,
size and position) except the object the penguin is holding: replace the neural-network
triangle with a simple, solid, rounded PLAY BUTTON triangle. No nodes, no lines, no stars.
```

关键是“除了……其余一律不变”这个说法。下面是我每一轮的内容，以及我当时说的话：

| 轮次 | 尝试内容 | 我的反馈 |
|---|---|---|
| A 到 D | 抽象的播放标志和第一版吉祥物 | D 用了一阵子 |
| I | 戴耳机的企鹅 | “别用耳机” |
| K 到 N | 拿着手机、戴眼镜、带气泡、神经网络播放按钮的企鹅 | “我喜欢第 4 个，但要用简单的播放按钮” |
| N2 到 N6 | 简单的播放按钮、里面写“AI”、居中、白底和渐变背景 | “企鹅放中间，看着镜头”；“用白色背景” |
| S1 到 S6 | 没有企鹅的“Sub”标志 | “给我看企鹅以外的方案” |
| P1 到 P3 | 拿着 Sub 标志的全身企鹅 | 留作备选 |
| K2、K3 | 回到 K，手机屏幕上换成真实的编辑器 | “用这张图，但换成我们的编辑器界面” |
| T1 到 T3 | 坐在弧形时间轴后面的企鹅，灵感来自我喜欢的一张缩略图 | 装了 T3 |
| T3W | 白底的 T3 | 留作备选 |

从中得出两条规矩：绝不用星星或闪光来表示“AI”（它们看起来和所有其他 AI App 一样），以及图片进 App 之前一定要先看过。

## 第 4 步：把每一轮都摆进 Figma

比起一个文件夹的文件，一个方案网格好用得多。我让 Claude Code 通过 Talk to Figma MCP，把每一轮都放进同一个 Figma 分区，每轮一行：

- 450 x 450 的画框，横向间隔 600 px，行间隔 700 px。
- 每个画框用 `set_image_fill` 配合本地的 `imagePath` 填充，不需要 base64。
- 每个画框下面一行说明（“T3 Timeline, close crop”），每行一个标题（“Full penguin holding Sub logo”），字体 Inter 28。
- 抽象标志加圆角来预览 iOS 的遮罩，企鹅图片不加。
- 每放完一行，就把分区按 0.25 倍导出来看一眼。

比排版更重要的是一条规矩：**智能体绝不移动分区。** 分区的位置是我手动放的，所以新的一行都加在最后一行下面，分区只会变高。这是有一次智能体把它挪走之后我才定下的。智能体在 Figma 里的一般工作方式，见[用 AI 智能体在 Figma 里设计 App 样机](/blogs/design-app-mockups-figma-ai-agent-mcp)。

## 第 5 步：检查主屏幕上的大小

1024 px 的图会掩盖一些问题，到 60 px 才会暴露。这一步我在当时并没有做；是写这篇文章时，用 ImageMagick 和 iOS 风格的圆角遮罩做了下面的对比：

```bash
mk() { magick "$1" -alpha set -resize ${2}x${2} \( -size ${2}x${2} xc:none -fill white \
  -draw "roundrectangle 0,0,$(($2-1)),$(($2-1)),$(($2*225/1000)),$(($2*225/1000))" \) \
  -compose DstIn -composite "$3"; }
for s in 180 120 60; do mk sit-c.png $s t3-$s.png; done
```

![最终候选方案在浅色和深色背景下以 180、120、60 像素显示的对比：K3（拿手机的企鹅）、T1、T2、T3（已安装）和 T3W。在 60 像素下，T1 和 T3 里企鹅的脸和彩色时间轴条仍然清楚，而 K3 里的手机屏幕变成了一团噪点。](https://cdn.prosamik.com/blogs/generate-app-icon-codex-cli-figma/icon-size-check-light-dark-20261201.webp)

结果是：T 系列在 60 px 下仍能看清脸和彩色条，而 K3 的手机屏幕变成一团模糊。T3 的裁切更近，脸最大，所以最好认。T3W 的白底在浅色主屏幕上会融进去。这个检查要在选之前做，而不是选之后。

## 第 6 步：安装胜出的方案

较新的 Xcode 接受单个 1024 x 1024 的 App 图标，并自动生成更小的尺寸。我的 `Contents.json` 只有一项：

```json
{"images":[{"filename":"AppIcon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
 "info":{"author":"xcode","version":1}}
```

安装就是一次复制，并先备份旧图标：

```bash
cd Sources/Assets.xcassets/AppIcon.appiconset
cp AppIcon-1024.png ../../../mockups/icons/previous-installed-icon.png
cp ../../../mockups/icons/v7/sit-c.png AppIcon-1024.png
sips -g hasAlpha -g pixelWidth AppIcon-1024.png   # hasAlpha: no, pixelWidth: 1024
```

我还把一份 256 px 的副本放进单独的图片集（`sips -Z 256`），用在 App 顶部的 logo 上，这样 App 里的吉祥物和主屏幕保持一致。重新构建并安装后，设备上就会出现新图标。如果没有，把手机上的 App 删除一次；主屏幕会缓存图标。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `No prompt provided via stdin.` | 提示词放在了 `-i` 后面，被当成图片 | 先写提示词，再写 `-i file.png` |
| 在 `Reading additional input from stdin...` 处卡住 | stdin 一直开着 | 加上 `< /dev/null` |
| 生成的文件比要求的少 | 运行在一两张图之后就停了 | 加上“没生成完全部 N 个文件就不要停”，并按文件数量来等待 |
| `hasAlpha: yes` | 背景透明 | 要求“不要透明”，或者合并到背景色上 |
| 星星或闪光总是出现 | 这是模型表示“AI”的默认方式 | 每次都把它们写进需求的 STRICT 清单 |
| 角色在各轮之间变了 | 新的提示词没有附参考图 | 用 `-i` 附上最喜欢的那张，并写“除了……其余一律不变” |
| 手机上还是旧图标 | 主屏幕的图标缓存 | 删除 App 后重新安装 |

## 安全

- **不要把私人图片附给云端模型。** 参考图会发到图像服务。用你拥有版权的品牌素材，不要用人物照片。
- **不要放其他公司的 logo。** 我的时间轴灵感来自一张带有剪辑软件品牌 logo 的缩略图，需求里写明只取版式。App Review 和商标法都会管这件事。
- **在窄沙箱里运行 Codex。** `-s workspace-write` 加上指向图标文件夹的 `-C`，可以防止它写到别处。图像任务别用绕过沙箱的参数。
- **保留上一版图标。** 每次安装前先备份，这样一次复制就能回滚。

## 如果你让 AI 智能体来做

- 让它把需求写进文件，并在运行 Codex 之前先把文件给你看。
- 让它把每个方案都放进 Figma，并等你选定。装一个你没看过的图标，等于白构建一次。
- 每一轮都把你之前反馈里的禁止项清单交给它。
- 告诉它 Figma 分区的位置归你，它只能加行、让分区变高。
- 要求它在汇报之前，先检查尺寸、alpha 和 60 px 的预览。

## 让智能体试一遍

```text
In the folder icons/test, write BRIEF.md asking for 2 iOS app icon options for my app
(1024x1024 PNG, full-bleed square, no transparency, no text, no stars or sparkles,
readable at 60px), saved as test-a.png and test-b.png. Show me the brief. Then run
codex exec with the prompt before any -i flag and with < /dev/null, wait until both
files exist, and report each file's pixelWidth and hasAlpha from sips. Don't install
anything. Report each step as OK or the exact error.
```

## 常见问题

### Codex CLI 可以生成图片吗？

可以。`codex exec` 能使用 Codex 内置的图像生成工具。在我的环境里不需要额外的 API key，它还能编辑你用 `-i` 附上的图片。

### 为什么 codex exec 提示 “No prompt provided via stdin”？

因为提示词放在了 `-i` 后面。这个参数接收的是文件列表，提示词就被当成了另一张图片。把提示词放到前面即可。

### 为什么 codex exec 在脚本里会卡住？

它在 stdin 上等待输入。在后台或从另一个智能体里运行时，给命令加上 `< /dev/null`。

### AI 生成的 iOS App 图标应该多大？

1024 x 1024 像素，方形，不要圆角，不要透明。圆角遮罩由 iOS 加上，新版 Xcode 会用这一张图生成更小的尺寸。

### 怎么和团队一起评审 App 图标方案？

把所有方案放进同一个带说明的 Figma 分区，每轮一行。大家可以并排对比、留评论，各轮的历史也一直看得到。

### 怎么让 AI 生成的图标在主屏幕上看得清？

在需求里要求“60px 下也能看清”的大而简单的形状，然后在选定之前，带上圆角遮罩，在浅色和深色背景下实际预览 60 到 180 px 的效果。

## 下一步

同一个文件里的其他设计工作，请看[用 AI 智能体在 Figma 里设计 App 样机](/blogs/design-app-mockups-figma-ai-agent-mcp)。想让 Codex 配合其他工具，见[给 Codex CLI 添加 MCP 服务器](/blogs/codex-mcp-server-setup)；商店图片则看[在 Figma 里制作 App Store 截图](/blogs/how-to-create-app-store-screenshots-figma)。这只企鹅就在 [Subclip](subclip:inline-app-icon) 的 iPhone 版 AI Video Editor 里。
