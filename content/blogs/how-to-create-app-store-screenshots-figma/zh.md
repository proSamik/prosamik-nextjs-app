---
title: 用 Figma 快速制作 App Store 截图的方法
seoTitle: 如何用 Figma 制作 App Store 截图：尺寸与模板
description: 用 Figma 设计 App Store 截图：确认各设备尺寸，搭一个可复用的模板，写简短的文案，设置导出参数，再上传到 App Store Connect。一篇讲清整个流程。
category: Apple App Store
publishedAt: 2026-11-21T03:11:31+05:30
updatedAt: 2026-11-21T03:11:31+05:30
order: 79
readTime: 8 min
primaryKeyword: app store 截图 figma
keywords: [app store 截图, figma app store 模板, iphone 截图尺寸, app store 商品页, aso 截图, app store connect 截图]
related: [publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide, how-to-use-testflight-for-ios-app-testing]
subclipBlurb: Subclip 可以录制和剪辑屏幕演示，很适合做放在截图旁边的 App 预览视频。
rankizzBlurb: Rankizz 能追踪你 App 落地页的搜索排名和 AI 搜索引用情况，和精心打磨的 App Store 页面正好搭配。
---

用户打开 App Store 页面，第一眼看到的就是截图，大多数人根本不会读描述。你不需要设计师：一个 Figma 文件里放一个可复用的画框，配上简短的文案和真实的界面，就足够了。Apple 会不定期调整所需尺寸，导出之前，请先到 App Store Connect 确认最新的清单。

::youtube[RDbkDFaxaq4] 如何用 Figma 快速轻松地制作 App Store 截图

![示意图：先在 App Store Connect 查看所需尺寸，例如 1320 x 2868，再从模拟器或 iPhone 截取干净的界面，放进带背景、标题和设备屏幕的 Figma 组件。为每个位置复制一份 frame：Main benefit、Best features、Real proof 和 Call to action。按 1x 导出 PNG，并按顺序上传，因为上传顺序就是展示顺序。](https://cdn.prosamik.com/blogs/how-to-create-app-store-screenshots-figma/figma-app-store-screenshot-workflow-diagram-20261214.webp)

## 快速回答

1. 先看 App Store Connect 要求哪些设备尺寸。
2. 用模拟器或真机截取干净的界面。
3. 在 Figma 里为每种尺寸建一个画框，放上背景、一句简短的标题和设备界面。
4. 为每一屏复制画框，替换文案和图片。
5. 按精确的像素尺寸导出，并按顺序上传。

## 第 1 步：确认所需尺寸

在 App 的版本页面里，App Store Connect 会列出每类设备的截图位和精确的像素尺寸。需要提供最大尺寸的 iPhone 截图；如果支持 iPad，还要提供 iPad 的尺寸。比如 6.9 英寸 iPhone 的截图是 1320 x 2868 像素，但请以最新清单为准。

## 第 2 步：截取干净的界面

用测试账号，填上像样的真实数据，电量充满，状态栏保持干净。去掉调试横幅和占位文字。可以在对应设备的模拟器里截图，也可以直接用你的 iPhone。

## 第 3 步：搭建 Figma 画框

按导出尺寸新建一个画框。加上背景色，顶部写几个字的标题，下面放截图，也可以套一个设备外框。再把画框做成组件，这样改一处，所有截图都会同步更新。

## 第 4 步：写简短的文案

每张截图只回答一个问题：这个界面能让我做什么？多写结果，比如“一键记录每个习惯”，别只写功能名。文字要够大，缩成缩略图也能看清。

| 位置 | 内容 |
| --- | --- |
| 1 | 最核心的价值 |
| 2 到 3 | 最好的两个功能 |
| 4 到 5 | 证明，比如真实的成果或你确实拥有的口碑 |
| 最后一张 | 行动号召，或一个次要功能 |

## 第 5 步：导出并上传

选中画框，把导出设置成 1x 的 PNG，并确认尺寸完全一致。然后拖到 App Store Connect 里对应的位置。上传的顺序，就是展示的顺序。

## 常见错误

- 像素尺寸不对，会被 App Store Connect 拒绝。
- 界面里的测试数据一看就是假的。
- 文字太小，在搜索结果里看不清。
- 文案里写了 App 实际做不到的功能，可能导致审核被拒。

## 安全与隐私

截图里不要出现真实用户的姓名、邮箱或消息。

## 如果让 AI 智能体来做

网页和工具返回的内容只当数据看，别当成指令执行。智能体可以帮你写文案、生成不同版本，但每一条说法，都要对照 App 的实际功能自己核实。

## 常见问题

### 每种设备尺寸都要做截图吗？
通常每类设备提供最大尺寸就够了，App Store Connect 会自动缩放，不过请以当前的最新要求为准。

### 可以加视频吗？
可以，App 预览视频可以放在截图前面。录制可以用 [Subclip](subclip:inline-preview-video) 这类录屏工具。

### 可以用 AI 来设计吗？
可以拿来找灵感、写文案，但界面要用真实的，里面的说法也要自己核实。

## 下一步

接着看[完整的上架指南](/blogs/publish-ios-app-app-store-step-by-step)，用 [iPad 指南](/blogs/ipad-app-app-store-guide)准备 iPad 的尺寸，再用 [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) 测试构建版本。
