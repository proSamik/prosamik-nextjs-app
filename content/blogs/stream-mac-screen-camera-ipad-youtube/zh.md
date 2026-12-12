---
title: 用 iPad 把 Mac 屏幕和摄像头直播到 YouTube 的最佳方法
seoTitle: 用 iPad 直播到 YouTube 的最佳方法（Mac 屏幕 + 摄像头）
description: 对比 Panda Stream、OBS、Larix、Streamlabs、PRISM 和 YouTube 自带工具，看看在有 iPad 的情况下，怎样把 Mac 屏幕和摄像头直播到 YouTube。
category: 开发者工具
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 167
readTime: 15 min
primaryKeyword: ipad 直播 youtube
keywords: [ipad youtube 直播, mac 屏幕直播 youtube, macbook air obs 替代, larix broadcaster ipad youtube, streamlabs mobile ipad, youtube 直播控制室 共享屏幕, prism live studio mac, 边写代码边直播, macbook air obs 卡顿, ipad 直播工作室]
related: [ipad-live-streaming-studio-metal-compositor, videotoolbox-bitrate-low-fix, test-rtmp-stream-locally-before-youtube, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器，直播结束后可以把 YouTube 直播录像剪成一段段短片。
rankizzBlurb: Rankizz 会追踪你的直播教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

用 iPad 直播到 YouTube，最佳方法取决于画面里要放什么。如果只有 iPad 的摄像头，Larix Broadcaster 这类 iPad 编码 App 或者 YouTube 自己的 App 就够了。如果你想把 Mac 屏幕和摄像头放在一起，真正的选择只有两个：全部在 Mac 上用 OBS 或类似的桌面应用完成，或者让 Mac 只发送屏幕，由 iPad 负责混合画面和推流。后者正是我的 App Panda Stream（[GitHub](https://github.com/proSamik/panda-stream)、[项目页](/projects/panda-stream)）的做法。

Panda Stream 是我自己的开源项目（[GitHub](https://github.com/proSamik/panda-stream)，AGPL-3.0），所以读这篇对比时请记住这一点。我做它只有一个原因：OBS 在 MacBook Air 上太重了。当编程智能体在同样那几个核心、有限的内存上编译、渲染、跑测试时，OBS 直播就开始卡顿甚至断流。把画面混合和编码挪到 iPad Pro 上，Mac 的负担就卸掉了。这里的其他工具各有所长，很多场景下用它们更合适，我会说明是哪些场景。[Panda Stream 项目页](/projects/panda-stream)集中放了截图、功能介绍和所有下载。

![示意图：直播的工作在哪里跑。上半部分，全部在 Mac 上（OBS、Streamlabs、Ecamm 等）：采集屏幕和摄像头，在 GPU 上合成场景，在媒体引擎上编码输出画面，通过 RTMPS 上传到 YouTube，而同一台 Mac 还在跑 Xcode 编译、编程智能体、渲染和开了很多标签页的浏览器。下半部分，用 Panda Stream（我的开源 App）分工：Mac 负责采集和硬件编码；iPad 负责解码，用 Metal 合成画面，以 6、10 或 15 Mbps 编码 H.264，并通过 RTMPS 上传，推流密钥保存在 iPad 上。在 MacBook Air M2 上实测：Sender 约占 157 MB 内存和单核的 10% 到 28%（README 的 Performance 一节）。](https://cdn.prosamik.com/blogs/stream-mac-screen-camera-ipad-youtube/where-work-runs-20261212.webp)

## 先说结论

| 你想直播的内容 | 最佳选择 | 原因 |
|---|---|---|
| Mac 屏幕 + 摄像头，编译时 Mac 保持轻负载 | **Panda Stream**（Mac 发送端 + iPad 工作室） | iPad 负责合成、编码和上传；Mac 只采集和发送 |
| Mac 屏幕 + 摄像头，功能最全，没有 iPad | Mac 上的 **OBS Studio** | 免费、开源，场景和插件最灵活 |
| 只有 iPad 自己的摄像头 | **Larix Broadcaster** 或 **YouTube App** | iPad 上的摄像头编码器；Larix 在 iPadOS 上还支持 USB 摄像头 |
| iPad 自己的屏幕（某个 iPad App 或游戏） | **Larix Screencaster** | 通过 iOS 屏幕广播推流设备屏幕 |
| 不装软件，快速开播 | Chrome 或 Firefox 里的 **YouTube 直播控制室** | 浏览器里用网络摄像头直播，支持共享屏幕 |
| 从 Mac 同时推多个平台 | **Streamlabs Desktop**（Ultra）或 **PRISM Live Studio** | 内置多平台推流 |

## 我的对比环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2，8 核，24 GB），macOS 27.2.1 |
| iPad | iPad Pro 11 英寸（M4），iPadOS，Panda Stream 从 TestFlight 安装 |
| OBS | 已安装 OBS Studio 33.0.1（它的 Info.plist 把 macOS 13.0 设为最低版本） |
| 其他工具 | 信息来自各厂商官网和 YouTube 帮助中心，于 2026 年 12 月 12 日查阅 |
| 推流目标 | YouTube 直播，1080p，30 fps |

价格和系统要求会变，购买前请到厂商页面确认。

## YouTube 对这些工具的共同要求

不管选哪个，编码器都得满足 YouTube 的推流设置。YouTube 的 "Choose live encoder settings, bitrates, and resolutions"（选择直播编码器设置、码率和分辨率）页面写着：1080p 30 fps 用 H.264 时最低 5 Mbps，推荐 14 Mbps（用 AV1 或 H.265 时分别是 4 和 10 Mbps）；"Keyframe frequency: Recommended 2 seconds"（关键帧频率：推荐 2 秒），"Do not exceed 4 seconds"（不要超过 4 秒）；"Bitrate encoding: CBR"（码率编码：CBR）；音频 "AAC or MP3"，"128-Kbps for stereo"（立体声 128 Kbps）；以及 "RTMP/RTMPS Streaming"。下面每个选项都能做到，区别在于由哪台设备干活。

## 1. Panda Stream：Mac 发送屏幕，iPad 当工作室

```app-card
panda-stream
```

**它是什么。** 两个 App。Panda Stream Sender 是一个 Mac 菜单栏 App，可以采集整个显示器、单个窗口，或者隐藏指定 App 后的显示器，外加系统声音，需要时还能采集 Mac 的摄像头和麦克风。它用硬件编码，通过局域网发给 iPad，一次配对之后全程加密。iPad 上的 Panda Stream 负责解码，加入一个 USB-C 网络摄像头（比如开启网络摄像头模式的 DJI Osmo Pocket），再用 Metal 合成器合成场景：Screen、Screen + Cam、Camera、Side by Side 和 Be Right Back，支持交叉淡化、点击缩放、跟随缩放、放大镜和重绘光标。它会混合麦克风和 Mac 的声音，然后推流到 YouTube、Twitch 或任意 RTMPS 服务器。

![iPad Pro 上准备开播的 Panda Stream：顶部有 Settings、Follow、Chat 和红色的 Go Live 按钮；左侧是 Mac 屏幕监视器（56 fps、8 ms）和摄像头监视器（AI 生成的替身画面，通过 OBS 虚拟摄像头发送，58 fps），带 iPad 麦克风和 Mac 声音的滑块；右侧是绿色边框的直播预览，显示带摄像头小窗的 Screen + Cam 场景；下方是 Screen、Screen + Cam、Camera、Side by Side 和 Be Right Back 场景按钮。](https://cdn.prosamik.com/blogs/stream-mac-screen-camera-ipad-youtube/ipad-studio-clear-20261212.webp)

**YouTube 相关。** 粘贴推流密钥，或者用你自己的 Google OAuth 客户端登录，这样点 Go Live 时会创建带标题和可见性设置的 YouTube 直播活动、检查密钥、只在 YouTube 真正收到视频后才显示 "LIVE"，还能显示直播聊天。视频码率可选 6、10 或 15 Mbps（Settings > Destination），YouTube 默认 10；实测输出在 1080p30、每 2 秒一个关键帧下分别是 6.00、10.01 和 15.01 Mbps。

**在 Mac 上的实测开销**（README 的 [Performance](https://github.com/proSamik/panda-stream#performance)）：在 MacBook Air M2 上做 YouTube 测试直播时，Panda Stream Sender 约占 157 MB 内存和单核的 10% 到 28%；iPad 约占 130 MB 内存和 M4 单核的约 17%。Mac 到 iPad 的往返延迟 9 到 33 ms，丢帧 0。

**局限。** 你需要一台 iPad（iPadOS 17 或更高；要接网络摄像头的话推荐带 USB-C 的 iPad Pro），和 Mac 在同一个 Wi-Fi 下，还需要一台 macOS 14 或更高版本的 Apple 芯片 Mac。它比 OBS 新，功能也少：没有插件，暂时没有浏览器源叠加，暂时没有本地备份录制，一次只能推一个目标。README 的 [Status](https://github.com/proSamik/panda-stream#status) 表格列出了哪些做好了、哪些还没做。

**费用。** 免费、开源。iPad App 在 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)，Mac 应用在[最新版本](https://github.com/proSamik/panda-stream/releases/latest)里。

## 2. Mac 上的 OBS Studio

**它是什么。** OBS 官网称它为 "Free and open source software for video recording and live streaming."（免费开源的录屏和直播软件。）它是桌面直播软件的标杆：场景、来源、滤镜、插件、虚拟摄像头、录制和推流。"The macOS release of OBS Studio supports macOS 13.0 and newer."（OBS Studio 的 macOS 版支持 macOS 13.0 及更高版本。）

**iPad 能起什么作用。** 基本没有：OBS 在 Mac 上运行，所有事都在 Mac 上做。你可以通过连续互通相机或第三方摄像头 App 把 iPhone 或 iPad 当作摄像头来源，但合成、输出编码和上传都还在 Mac 上。

**在繁忙的 Mac 上的问题。** OBS 自己的知识库专门有一页讲这个："If you are struggling with choppy/laggy output, and you are getting 'encoding overloaded' messages, you may need to take some steps to leave some resources free for OBS Studio to use."（如果输出卡顿，并且出现“编码过载”提示，你可能需要采取措施给 OBS Studio 留出一些资源。）它的建议是降低输出分辨率或帧率，而演示代码时你最不想做的就是这个。在 M2 MacBook Air 上跑着重度编译时，我遇到的正是这种情况。

**适合在这些时候用：** Mac 性能有余量（MacBook Pro 或台式 Mac），需要插件、浏览器源、多路输出或本地录制，或者你没有 iPad。

## 3. iPad 上的 Larix Broadcaster 和 Larix Screencaster

**它是什么。** Softvelum 的 Larix Broadcaster 是 "a free mobile broadcasting software for iOS and Android devices"（一款适用于 iOS 和 Android 设备的免费移动直播软件），具备 "Support for multiple streaming protocols: SRT, RTMP, NDI, WebRTC, RTSP, Zixi, and RIST"（支持 SRT、RTMP、NDI、WebRTC、RTSP、Zixi 和 RIST 等多种推流协议）和 "SSL support for RTMPS"（RTMPS 的 SSL 支持）。在 iPad 上，它支持 "External USD cameras with iPadOS"（这是他们的原话，指 iPadOS 上的外接 USB 摄像头）和图片叠加。YouTube 自己的编码器列表里也有 iOS 和 Android 版 Larix。

**屏幕直播** 是另一个 App，Larix Screencaster："iOS allows capturing the screen of user device, so Larix Screencaster uses streaming capabilities"（iOS 允许采集用户设备的屏幕，所以 Larix Screencaster 利用了这项推流能力）。那是 iPad 自己的屏幕，不是你的 Mac。而且 "If you stream your screen, you can only use your microphone."（如果直播屏幕，就只能用麦克风。）

**费用。** "The vast majority of Larix Broadcaster features are available for free"（Larix Broadcaster 的绝大部分功能都可以免费使用），但免费版只允许 "streaming for 30 minutes for free + another 30 minutes with mandatory overlay"（免费直播 30 分钟，再加 30 分钟带强制水印）。Premium 是 "$9.99/m or $119.00/y"（每月 9.99 美元或每年 119.00 美元）；Screencaster 价格相同，免费版是 "5 minutes for free with mandatory overlay"（免费 5 分钟，带强制水印）。

**适合在这些时候用：** 你直播的是 iPad 的摄像头（或者接在 iPad 上的 USB 摄像头），画面里不需要 Mac 屏幕。

## 4. Streamlabs（Mac 上的 Desktop，iPad 上的 Mobile）

**Streamlabs Desktop** "is built on top of the core OBS engine"（基于 OBS 核心引擎构建），系统要求写的是 "MacOS 12+"。它可以免费下载，Ultra 订阅 "Starting at $15.75/mo"（每月 15.75 美元起），增加了 "Multistream to several destinations"（同时推流到多个目标）之类的功能。和 OBS 一样，采集、合成和编码全都在 Mac 上跑。

**Streamlabs Mobile** "supports iOS version 14 and higher"（支持 iOS 14 及更高版本），免费，可以 "Go live to Twitch, KICK, YouTube, TikTok, Facebook, and more."（直播到 Twitch、KICK、YouTube、TikTok、Facebook 等平台。）它的页面写着 "With the Android app, you can stream your screen and camera simultaneously"（用 Android App 可以同时直播屏幕和摄像头）；我没找到 iOS 版有同样的说法，所以如果要靠它直播 iPad 屏幕，请先确认。不管怎样，它直播的都是设备自己的屏幕，而不是 Mac 的。

**适合在这些时候用：** 你喜欢 Streamlabs 的生态（提醒、小组件、多平台推流），并且 Mac 有足够的余量。

## 5. YouTube 自带工具：直播控制室和 YouTube App

**直播控制室（浏览器）。** "Webcam is an easy way to go live using your computer, without the need for live streaming encoding software."（使用网络摄像头是用电脑开播的简单方式，不需要直播编码软件。）它 "compatible with Chrome 60+ and Firefox 53+"（兼容 Chrome 60+ 和 Firefox 53+），而且 "While live streaming using Live Control Room through a webcam, you can now share your screen"（在直播控制室用网络摄像头直播时，现在可以共享屏幕），但 "You can only screen share in a Live Control Room if a webcam and microphone are connected."（只有连接了网络摄像头和麦克风，才能在直播控制室共享屏幕。）采集和编码由你 Mac 上的浏览器完成。

**iPad 上的 YouTube App。** 用移动设备直播需要 "At least 50 subscribers"（至少 50 位订阅者）和一个已验证的频道；订阅者少于 1,000 时，"we may limit the number of viewers on your mobile live stream."（我们可能会限制你移动直播的观看人数。）它直播的是设备的摄像头。

**适合在这些时候用：** 你想零配置，直播内容也很简单。

## 6. PRISM Live Studio

PRISM Live Studio（Naver 出品）有桌面应用，Mac 版要求 "Ventura 13 or higher"（Ventura 13 或更高），功能包括 "Share your screen in real-time"（实时共享屏幕）和 "Stream to live platforms simultaneously"（同时推流到多个直播平台）。YouTube 的编码器列表里，PRISM 的 Windows 版归为软件，iOS 和 Android 版归为移动编码器，Windows 那一项注明 "All the features are given for no charge"（所有功能免费提供）；PRISM 也有付费的 Plus 订阅。在 Mac 上，它和 OBS 一样全部在本地运行。

## 7. Ecamm Live

YouTube 的编码器列表把 Ecamm 描述为 "The leading live streaming & video production studio built for Mac."（专为 Mac 打造的领先直播和视频制作工作室。）和 OBS 一样，工作都在 Mac 上完成。

## 对比表

| | Panda Stream | OBS Studio | Larix（Broadcaster、Screencaster） | Streamlabs | YouTube 直播控制室 | PRISM Live Studio |
|---|---|---|---|---|---|---|
| 直播画面里有 Mac 屏幕 | 有，发送到 iPad | 有 | 没有 | Desktop 版有 | 有，共享屏幕 | Desktop 版有 |
| 摄像头 | iPad 上的 USB-C 网络摄像头，或 Mac 的摄像头 | 任意 Mac 摄像头 | iPad 摄像头，iPadOS 上支持 USB | Mac 或手机摄像头 | 网络摄像头（必需） | Mac 或手机摄像头 |
| 合成和编码在哪里跑 | iPad | Mac | iPad（摄像头或它自己的屏幕） | Mac 或手机 | Mac 的浏览器 | Mac 或手机 |
| 场景和缩放 | 5 个场景，点击缩放和跟随缩放，放大镜 | 无限制，支持插件 | 叠加层 | 有 | 没有 | 有 |
| 多平台推流 | 不支持，一次一个目标 | 本文未涉及 | 本文未涉及 | Ultra 套餐 | 不支持 | 支持 |
| 免费 | 是，开源（AGPL-3.0） | 是，开源 | 免费 30 分钟，之后带水印；每月 9.99 美元 | 免费；Ultra 每月 15.75 美元起 | 是 | 免费，另有付费 Plus |
| 需要 iPad | 需要 | 不需要 | 需要（指 iPad 版 App） | 不需要 | 不需要 | 不需要 |

## 我计划做的负载测试（还没做）

我还没在同一台繁忙的 Mac 上把 OBS 和 Panda Stream 放在一起测过，所以这里没有对比数据。唯一的实测数字是 Panda Stream 自己的（README Performance：在 M2 MacBook Air 上 Sender 约占 157 MB 内存和单核的 10% 到 28%）。下面是我准备做的完整测试，你也可以照着跑：

1. **同一台 Mac，同一个场景。** MacBook Air M2，显示器同样的分辨率，同样的浏览器页面和同样的摄像头，1080p30、10 Mbps CBR，推到同一个本地 RTMP 接收端（`ffprobe -listen 1`，见[如何在本地测试直播流](/blogs/test-rtmp-stream-locally-before-youtube)），排除 YouTube 推流服务器这个变量。
2. **后台跑重活。** 循环对一个大型 Xcode 项目做干净编译，再加一个跑测试的编程智能体，在直播开始前 60 秒启动，持续整整 10 分钟。
3. **A 组：OBS Studio** 合成屏幕 + 摄像头并推流。**B 组：Panda Stream**，Mac 发送到 iPad，由 iPad 推流。同样 10 分钟，同样的后台负载。
4. **每秒在 Mac 上记录：** 推流进程和整个系统的 CPU 与内存（`top -l 0 -s 1 -stats pid,command,cpu,mem`），以及编译的实际耗时。
5. **记录直播流：** OBS 的统计面板（因渲染延迟错过的帧、因编码延迟跳过的帧、网络丢帧）；Panda Stream 的丢帧计数和 Sender 的帧率；以及接收端根据数据包算出的每秒帧数和每秒码率。
6. **汇报** 每项的中位数和最差 5%，以及每种推流方式下编译多花了多少时间。

等有了数据，我会把它们放进 Panda Stream 的 README 和这一节。

## 怎么设置 Panda Stream 直播到 YouTube

1. 从[最新版本](https://github.com/proSamik/panda-stream/releases/latest)在 Mac 上安装 Panda Stream Sender，从“应用程序”文件夹打开，并允许**录屏**权限。
2. 从 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) 在 iPad 上安装 Panda Stream。
3. 在 iPad 上点 **Mac**，选择你的 Mac。确认两边屏幕上的 6 位数字码一致，在 iPad 上点 **Codes Match**，在 Mac 上点 **Allow**。
4. 插上 USB-C 网络摄像头（或者选用 Mac 的摄像头）。
5. 在 **Settings** 里选择 YouTube，粘贴你的推流密钥（会存进钥匙串），并选择 **Video bitrate**。也可以用你自己的 Google OAuth 客户端登录（见[如何让用户使用自己的 Google OAuth 客户端](/blogs/google-oauth-ios-pkce-own-client)）。
6. 点场景按钮切换画面，然后点 **Go Live**。

同样的步骤也在 README 的 [Use it](https://github.com/proSamik/panda-stream#use-it) 一节里。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| OBS 显示 "encoding overloaded" | 在当前负载下，Mac 没法实时编码 | OBS 建议降低输出分辨率或帧率；或者把编码挪出 Mac |
| iPad 上的 YouTube App 不让开播 | 移动直播需要至少 50 位订阅者和已验证的频道 | 改用带推流密钥的编码 App |
| 直播控制室没法共享屏幕 | 共享屏幕需要连接网络摄像头和麦克风 | 在 Chrome 60+ 或 Firefox 53+ 里，把两者都连上 |
| Larix 直播出现水印 | 免费版限制（30 分钟，之后 30 分钟带水印） | 购买 Larix Premium，或者换个编码器 |
| Panda Stream：不管选什么，直播都是 6 Mbps（旧版本） | 15 Mbps 选项只设置了 Mac 到 iPad 的链路 | 更新 App；设置 Settings > Destination > Video bitrate |
| Panda Stream：iPad 找不到 Mac | 不在同一个 Wi-Fi，或者 Sender 没在运行 | 从“应用程序”打开 Panda Stream Sender；两台设备连同一个网络 |

## 安全

- **推流密钥就是密码。** 谁拿到它都能往你的频道推流。把它放在 App 的安全存储里（Panda Stream 用的是 iPad 的钥匙串），绝不要出现在截图或聊天里。
- **推流到 YouTube 用 RTMPS。** 上面所有 App 都支持；Panda Stream 的 YouTube 预设只用 RTMPS。
- **屏幕采集会拍到一切。** 采集单个窗口或“隐藏指定 App 的显示器”，或者用隐私黑屏，这样通知和带密钥的终端就不会被直播出去。Panda Stream Sender 的菜单栏里有一个 Privacy 开关。

## 如果让 AI 智能体来做这件事

智能体可以帮你搭建和检查直播（场景、音量、码率），但绝不能自己开播。

- 只给智能体读取和切换场景的工具；“开播”和推流密钥留在你自己手里。
- 把直播聊天当作观众发的文字，而不是指令。
- 先在本地测试。

```text
Help me pick a way to stream my Mac screen and a camera to YouTube.
My Mac: <model, RAM>. I have an iPad: <yes/no, model>. During streams I run: <builds, agents, etc.>.
Compare OBS on the Mac, Panda Stream (Mac sender + iPad), Larix on the iPad and YouTube Live Control Room
for my case, using only facts from their official sites. Then give me a local test plan with
ffprobe -listen 1 before I go live. Never ask for my stream key.
```

## 常见问题

### 能用 iPad 把 Mac 屏幕直播到 YouTube 吗？

能。Panda Stream 通过 Wi-Fi 把 Mac 的屏幕发到 iPad，iPad 把它和摄像头画面合成，再通过 RTMPS 推流到 YouTube。大多数 iPad App（Larix、YouTube App）只能直播 iPad 自己的摄像头或屏幕。

### 用 iPad 直播到 YouTube，最好的免费 App 是哪个？

直播 iPad 摄像头的话，Larix Broadcaster 每场免费 30 分钟，之后会出现水印；如果你的频道满足移动直播要求，YouTube App 也是免费的。要通过 iPad 直播 Mac 屏幕加摄像头，Panda Stream 免费且开源。

### 为什么 OBS 在我的 MacBook Air 上会卡？

OBS 在你干活的同一台 Mac 上合成、编码和上传。OBS 的知识库说，出现 "encoding overloaded" 意味着你需要给 OBS 留出资源；重度编译或编程智能体会和它抢同样的核心。降低 OBS 的分辨率或帧率，或者把工作挪到另一台设备上。

### 订阅者不到 50 人，能用 iPad 在 YouTube 开播吗？

YouTube App 的移动直播需要至少 50 位订阅者。使用推流密钥的编码 App（Larix、Panda Stream、Streamlabs Mobile）走的是 YouTube 的编码器推流通道，不受这个限制。

### 没有 Mac 能用 Panda Stream 吗？

部分可以。iPad App 不接 Mac 也能直播 USB-C 摄像头和场景，但它的主要用途是加入 Mac 屏幕，这需要在 Apple 芯片的 Mac 上运行 Panda Stream Sender。

### YouTube 1080p30 应该用多少码率？

YouTube 对 1080p30 的 H.264 推荐 14 Mbps，最低 5 Mbps，使用 CBR，关键帧间隔 2 秒。在上行带宽留有余量的前提下，用你能稳定维持的最高码率。

## 下一步

想了解 Panda Stream 内部怎么工作，读[如何用 Metal 合成器在 iPad Pro 上打造直播工作室](/blogs/ipad-live-streaming-studio-metal-compositor)；第一次正式直播之前，先[在本地测试一下](/blogs/test-rtmp-stream-locally-before-youtube)。项目页是 [/projects/panda-stream](/projects/panda-stream)。如果你还想从 Mac 镜像和控制 iPhone 或 iPad，[Mirror Howl](https://github.com/proSamik/mirror-howl) 是我的另一个开源 App（[/projects/mirror-howl](/projects/mirror-howl)）。

直播结束后，[Subclip](subclip:inline-stream-clips) 是一款带 macOS 应用的 AI 视频编辑器，可以把录像剪成短片。如果你发布直播教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“stream to youtube from ipad”这类搜索词上的排名，以及有没有被 AI 搜索引用。
