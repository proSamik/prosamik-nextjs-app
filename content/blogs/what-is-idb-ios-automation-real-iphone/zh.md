---
title: 什么是 idb？Meta 的 iOS 自动化工具在真实 iPhone 上的实测
seoTitle: 什么是 idb？Facebook 的 iOS 自动化工具实测
description: idb（iOS Development Bridge）是 Meta 开源的命令行工具，用来自动化 iOS 模拟器和设备。本文讲它能做什么，以及在真实 iPhone 和 iPad 上的实测结果。
category: 开发者工具
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb 真机, idb ui tap, idb 和 devicectl 对比, idb 和 appium 对比, idb wifi iphone, idb homebrew 安装, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器，用 idb video 或设备镜像录下的 mp4，可以剪成简短的测试报告或演示。
rankizzBlurb: Rankizz 会追踪你的 iOS 工具教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

idb 是 iOS Development Bridge 的缩写，是 Meta（Facebook）开源的命令行工具，用来在 Mac 上自动化 iOS 模拟器和设备。它分两部分：`idb_companion`，一个运行在 Mac 上、调用 Apple 私有框架的 Swift gRPC 服务器；以及 `idb`，一个 Python 客户端（`pip install fb-idb`），可以跑在同一台 Mac 上，也可以跑在别的机器上。用它可以安装和启动 App、截图、录屏、查看日志流、推送和拉取文件、读取无障碍树，以及发送点按、滑动和文字，基本都通过一套统一的命令完成。

我在一台装了 Xcode 27.2 的 Mac 上安装了它，然后拿一台真实的 iPhone 16 和一台 iPad Pro 来测，系统分别是 iOS 和 iPadOS 27.2.1，都已配对并打开开发者模式。简单说：idb 还很活跃（两周前刚发过版本，昨天还有提交），在 iOS 27.2 模拟器上我试的功能全都能用。但我的真机只通过 Wi-Fi 连着 Mac，idb 根本看不到它们：`idb list-targets` 显示 `No available targets`。下面是完整的操作记录、原因分析，以及 idb 和 Apple 的 `devicectl`、XCUITest、Appium，还有 [Mirror Howl](https://github.com/proSamik/mirror-howl)（[项目页](/projects/mirror-howl)）的对比。Mirror Howl 是我自己写的开源 Mac 应用（AGPL-3.0），能通过 Wi-Fi 控制真实的 iPhone、iPad 和 Android 手机。每个工具在什么场景下更合适，我都会说清楚，包括 idb 比我的 App 强的地方。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 窗口镜像着一台 iPad Pro，窗口形状和 iPad 一样，带细黑边框，横屏显示计算器 App；窗口右上角的工具栏有主屏幕、App 切换器、Spotlight、旋转、截屏、屏幕与摄像头切换开关，以及“更多”菜单。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## 先说结论

- **它是什么：** 一个命令行工具和 Python 客户端（`fb-idb`），加上一个 Mac 端服务器（`idb_companion`），用来自动化 iOS 模拟器和设备。MIT 许可，出自 Facebook，现在放在 GitHub 的 `meta` 组织下。
- **安装：** `brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb`（README 目前的写法），或者用 Homebrew 装 `idb-companion`，再 `pip install fb-idb`。
- **模拟器：** 这是它的强项。截图、录屏、日志、无障碍树、按标签点按、按坐标点按和输入文字，在 iOS 27.2 模拟器上全部正常，每条命令约 0.25 到 0.4 s。
- **真机：** 支持 Mac 通过 MobileDevice（usbmux）能看到的设备，最新版本还加入了通过 CoreDevice 的触控。按 idb 自己的文档，无障碍读取只支持模拟器。我那台只连 Wi-Fi 的 iPhone 和 iPad 完全没出现。
- **还在维护吗？** 在。v1.8.0 于 2026 年 11 月 30 日发布，仓库在 2026 年 12 月 11 日还有提交。
- **适合在这些时候用：** 大规模在模拟器上跑测试、想要可编程的 gRPC API，或者需要一个工具同时搞定日志、文件和录屏。如果是只连 Wi-Fi、不接线的手机，devicectl 和 Mirror Howl 能连上我的设备，idb 不能。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1，Xcode 27.2 |
| iPhone | iPhone 16，iOS 27.2.1，已开开发者模式，已配对，只通过 Wi-Fi 连接 |
| iPad | iPad Pro 11 英寸（M4），iPadOS 27.2.1，已开开发者模式，已配对，只通过 Wi-Fi 连接 |
| 模拟器 | 为测试新建的 iOS 27.2 iPhone 17 模拟器，测完删除 |
| idb（Homebrew） | `facebook/fb` tap 里的 `idb-companion` 1.7.8，客户端是 venv 里从 PyPI 装的 `fb-idb` 1.7.7 |
| idb（最新版） | GitHub release 里的 `idb_companion` 和 `fb-idb` 1.8.0，在一个临时文件夹里运行 |
| 占位符 | 设备和模拟器 id 用 `<udid>` |

关于数字有两点说明。下文每个耗时都是一条 `idb` 命令从开始到结束的时间，包括启动 Python 的时间，这是每次调用几百毫秒的固定开销；如果用一个常驻的 Python 脚本调用客户端库，会更快。另外，模拟器测试的前几分钟，这台 Mac 正忙着跑别的任务（负载均值超过 500），所以有几次首调用特别慢，还有两次超时，我都标出来了。

## idb 是怎么工作的

idb 把工作拆成两半，这种拆分就是它设计的核心。

![示意图：idb 的工作方式，以及在我用 Xcode 27.2 测试 idb 1.7.8 和 1.8.0 时它能连到什么。idb 命令行用 Python 写成，通过 pip install fb-idb 安装，可运行在 macOS、Linux 或其他系统上，通过 TCP 或 Unix socket 用 gRPC 与 idb_companion 通信；idb_companion 是 Mac 上的 Swift gRPC 服务器，每个目标一个 companion，从 meta/fb 或 facebook/fb 这个 Homebrew tap 安装。companion 通过 CoreSimulator 驱动 iOS 模拟器，list-apps、launch、截图、无障碍树、按标签点按、输入文字、录屏和日志在我的测试里全部正常。它通过 MobileDevice 和 usbmux 连接真实的 iPhone 和 iPad，在那里监听设备；对我那两台只连 Wi-Fi 的设备，usbmuxd 列出 0 台设备，idb list-targets 显示 No available targets。另一边，Apple 的 devicectl 和 Mirror Howl 通过 Wi-Fi 上的 CoreDevice 隧道连接同样的设备，我的 iPhone 16 和 iPad Pro 都在这条路径上处于已连接状态，开发者模式已打开。idb 1.8.0 加入了通过 CoreDevice HID 的设备点按，但只对它设备列表里能看到的设备有效。按 idb 文档，无障碍读取只支持模拟器，HID 输入在设备上只支持一部分。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

这张图的源文件是一个真实的 Excalidraw 文件：[idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw)。在 excalidraw.com 打开就能编辑。

### companion：Mac 上的 Swift gRPC 服务器

`idb_companion` 运行在 macOS 上，和模拟器、设备在同一台机器。idb 的架构文档说它是一个用 Swift 写的 gRPC 服务器（基于 grpc-swift 和 SwiftNIO），每个进程只服务*一个*目标。它链接了同一仓库里的两个框架 `FBSimulatorControl` 和 `FBDeviceControl`，分别封装 Apple 的私有框架：模拟器用 CoreSimulator，设备用 MobileDevice。idb 就是这样把 Xcode 能做、但命令行上没提供的功能暴露出来的，README 管这叫 "exposing missing functionality"（补上缺失的功能）。

破坏性操作（创建、抹掉、删除模拟器，让设备进入恢复模式）是 companion 本身的命令行参数，故意不放进 gRPC API，这样远程客户端就没法清空你的模拟器。

### 客户端：Python，在哪都能跑

`idb` 命令行是 gRPC 客户端外面薄薄一层 Python 封装。在 Mac 上，它会帮你启动和停止 companion。在 Linux 或其他系统上，你用 `idb connect <host> <port>` 或 `IDB_COMPANION=host:port` 指向一个 companion。这就是 README 里说的“设备实验室”思路：一台 Mac 托管模拟器和设备，各处的测试运行器都能来驱动它们。你也可以把客户端库直接导入自己的 Python 代码。

### 模拟器和真机是两个世界

idb 的文档对此说得很坦白。模拟器就是一组 macOS 进程，所以 idb 能直接做很多事：从模拟器内部读取无障碍树、注入 HID 事件、录屏。真机只允许 Apple 自己的主机与设备服务所允许的操作，要经过 `lockdown` 才能访问。所以同一条命令，因目标不同，实现方式可能完全不同，也可能根本没有实现。文档原话是："Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices."（无障碍操作目前只支持 iOS 模拟器。HID 操作在模拟器上可用，在设备上只支持一部分。）

### 2026 年底的新变化

翻仓库时，有三处变化很显眼：

- **现在几乎全是 Swift 了。** 架构页面说 companion 和各个框架已从 Objective-C++ 迁移到 Swift，只剩一个小小的 Objective-C 库，用来捕获 Apple 私有 API 抛出的异常。
- **通过 CoreDevice 在真机上触控。** 新的 `FBDeviceHID` 库（2026 年 11 月 18 日首次提交，随 v1.8.0 发布）通过 CoreDevice 向实体设备发送点按、滑动、双指缩放、主屏幕键和音量键，以及 USB 键盘按键。CoreDevice 和 Xcode、`devicectl` 用的是同一类开发者服务。它的 README 列出了严格的限制：一次最多 256 个事件，按住不超过 5 秒，默认只支持美式文字布局，不支持锁定键、Siri 和操作按钮。
- **给 AI 智能体的指南。** `idb help agent` 会打印给编程智能体的建议：优先用 `idb ui describe-all --json` 而不是截图；按无障碍 id 或标签点按，而不是坐标；用 `--reason` 记录意图；用 `AI_AGENT` 环境变量表明身份。idb 没有 MCP 服务器，但显然正在为会执行 shell 命令的智能体做适配。

## idb 还在维护吗？

在，而且很活跃。下面是 2026 年 12 月 12 日 GitHub 上的情况：

| 检查项 | 结果 |
|---|---|
| 仓库 | `github.com/meta/idb`（旧的 `facebook/idb` 地址会重定向），MIT 许可，约 5,450 个 star，未归档 |
| 最新版本 | 2026 年 11 月 30 日发布 v1.8.0；v1.7.2 到 v1.7.8 发布于 2026 年 10 月 14 日到 11 月 1 日之间 |
| 最新提交 | 2026 年 12 月 11 日（设备键盘布局，以及所有方向下的触控） |
| Homebrew tap | 我安装时仍是 1.7.8；formula 要求 macOS 15（Sequoia）和 Xcode 26.0 或更高版本 |
| PyPI `fb-idb` | PyPI 上最新是 1.7.7；1.8.0 的 wheel 附在 GitHub release 里 |

所以几个渠道的版本有点前后不一：Homebrew 是 1.7.8，PyPI 是 1.7.7，GitHub 是 1.8.0。我既测了 Homebrew 那一套，也测了 1.8.0 release。

关于安装有一点要注意：现在的 Homebrew 会拒绝加载你没有信任过的 tap 里的 formula。第一次 `brew install idb-companion` 就停在了这里：

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

只信任这一个 formula 就够了，安装花了 14 秒：

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

README 目前的写法是 `brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb`，会把 companion 和客户端一起装好。

## 实测 1：iPhone 和 iPad（只连 Wi-Fi）

先看 macOS 自己看到了什么。`devicectl` 显示两台设备都已连接、已配对、开发者模式已打开，传输方式是 `localNetwork`：没有接线。

然后是 idb，用 Homebrew 的 companion 和 PyPI 的客户端：

```bash
idb list-targets
```

```text
No available targets
```

这条命令花了 6.8 s。companion 自己的列表说明了为什么要等、结果又为什么是这样（1.7.8 和 1.8.0 输出一样）：

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

用 1.8.0 的 companion 直接指定 iPhone：

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

再看 1.8.0 的客户端：

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### 为什么 idb 什么都看不到

idb 发现设备的方式，是订阅 MobileDevice 里的设备通知（`FBDeviceControl` 的 `AMDeviceManager` 里的 `AMDeviceNotificationSubscribe`），而这些通知来自 `usbmuxd`，也就是负责中转 iOS 设备 USB 连接和网络同步连接的守护进程。我写了个小脚本向 `usbmuxd` 要设备列表：**0 台设备**。我的 iPhone 和 iPad 只能通过本地网络上的 CoreDevice 隧道访问，`devicectl` 和 Xcode 用的就是这条路，而这条路不会出现在 usbmux 里。

所以在这种环境下，idb 的每条设备命令还没开始就停了：设备上的 `connect`、`describe`、`list-apps`、`screenshot`、`launch`、`ui tap`、`ui text`、`log`、`video` 全都不行，两个版本都一样。1.8.0 新加的 CoreDevice 触控在这里也帮不上忙，因为 companion 得先在自己的设备集合里找到设备。

我没能测的：同样的设备接上 USB 线的情况。这次测试时我没法亲手插线，所以没法根据自己的测试告诉你，在 iOS 27.2.1 上哪些设备命令能通过 USB 工作。idb 的文档把设备描述为 "attached"（已接入），设备相关代码走的是 usbmux，所以接线是值得一试的配置；但请把这一点当作本文未测试。

我没有改动任何设备设置，也没有弹出“信任”或权限提示，因为 idb 根本没连上设备。

## 实测 2：iOS 27.2 模拟器

为了看看 idb 能连上目标时表现如何，我新建了一个 iOS 27.2 的 iPhone 17 模拟器，用 `simctl` 无界面启动，然后用 idb 1.8.0 驱动它。Homebrew 的 1.7.8 companion 和 1.7.7 客户端也能正常列出这个模拟器并截图。

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` 返回的屏幕是 1206 x 2622 像素、402 x 874 点、密度 3.0，并列出了 companion 支持的功能，其中包括 `hid_text=True`。

### 操作记录

| 命令 | 结果 | 耗时 |
|---|---|---|
| `idb list-targets`（首次调用） | 1 个模拟器 | 12.0 s（启动 companion，Mac 很忙） |
| `idb describe --udid <udid>`（首次调用） | 目标描述 | 7.7 s |
| `idb list-apps --udid <udid>` | 系统 App，其中有 `com.apple.Preferences` | 0.52 到 0.70 s（3 次） |
| `idb launch --udid <udid> com.apple.Preferences`（首次） | `{"pid": ...}` | 41.9 s（首次启动，负载超过 500） |
| `idb launch -f --udid <udid> com.apple.Preferences` | 把“设置”切到前台 | 0.34 s |
| `idb screenshot --udid <udid> out.png` | 1206 x 2622 的 PNG | 252 到 363 ms，中位数 258 ms（10 次） |
| `idb ui describe-all --udid <udid> --json` | 完整的无障碍树 | 228 到 335 ms，中位数 246 ms（5 次） |
| `idb ui describe --udid <udid> General --json` | 标签、frame、id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | 打开了“通用 > 关于本机”（无障碍按压） | 310 ms |
| `idb ui tap --udid <udid> 37 83` | 返回按钮（HID 触摸） | 284 ms |
| `idb ui tap --udid <udid> 200 250` | 坐标点按 | 315 到 488 ms，中位数 386 ms（10 次） |
| `idb ui text --udid <udid> "keyboard"` | 在“设置”的搜索框里输入了文字 | 562 ms |
| `idb ui button --udid <udid> HOME` | 回到主屏幕 | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264，1206 x 2622，10.0 s 的文件 | 一直录到按 Ctrl-C |
| `idb log --udid <udid>` | 6 s 内 4,864 行日志 | 持续输出直到按 Ctrl-C |

![用 idb screenshot 截下的 iPhone 17 模拟器上 iOS 27.2 的“设置”App：大标题“设置”、Apple 账户登录卡片、“正在优化搜索与 Siri”，然后是通用、辅助功能、操作按钮、外观、相机、主屏幕与 App 资源库、搜索与 Siri，底部是搜索栏。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

无障碍树是最好用的部分。只筛选可交互元素时，`describe-all` 返回的是干净的标签，比如 `Settings`、`Search and Look Up`、`Show Related Content`、`Suggest Apps` 和 `Search Engine`，每个都带以点为单位的 frame。智能体或测试可以按名字点按，不用猜坐标，这也正是 `idb help agent` 指南推荐的做法。

文字输入通过 HID 实现：我按位置点了搜索栏，运行 `idb ui text "keyboard"`，搜索框里就出现了这个词。

![idb ui text 输入 keyboard 后，iPhone 17 模拟器上 iOS 27.2 的“设置”搜索界面：底部搜索框里是 keyboard，光标在后面；结果区域显示没有 keyboard 的结果；软键盘面板上有一条关于在字母上滑动手指输入的提示。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### 模拟器上出的问题

其中一些是 Mac 太忙导致的，还有一个是按标签匹配的教训：

- **`idb ui tap General` 超时了一次**，在负载最高时，18.4 s 后报 `The application with pid <pid> did not respond to an accessibility request before it timed out`。
- **两次坐标点按失败**，每次大约 39 s 后报 `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`。一分钟后负载降下来，同样的点按约 0.3 s 就成功了。我喜欢 idb 会检查 HID 守护进程并明确报出来，而不是假装点按成功、实际什么都没发生。
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`。** “设置”的列表当时还在滚动。文档里针对这种情况介绍了 `--wait-for-settle`，但 1.8.0 的命令行回复 `idb: error: unrecognized arguments: --wait-for-settle`。GitHub 上的文档跑在了发布版本前面。
- **标签匹配错了对象。** `idb ui tap Search` 打开的是“设置”里的*搜索*页面，而不是聚焦搜索框，因为标记是区分大小写的子串匹配，第一个匹配项胜出。有 id 时就用 `--match-key AXUniqueId` 加 id，或者先用 `idb ui describe` 确认。
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`。** 不加 `-f` 的话，`launch` 不会把已经在运行的 App 切到前台。

## 模拟器和真机上分别能用什么

这张表把我实际跑过的结果和 idb 文档的说法放在一起。“未连上”表示在我只连 Wi-Fi 的环境里设备根本没出现，命令没法执行。

| 功能 | iOS 27.2 模拟器（我的测试） | 只连 Wi-Fi 的真实 iPhone/iPad（我的测试） | 按 idb 文档，真机情况 |
|---|---|---|---|
| 列出目标 | 正常 | `No available targets` | MobileDevice 能看到时会列出 |
| 描述、列出 App | 正常 | 未连上 | 支持 |
| 启动 App | 正常（用 `-f` 切到前台） | 未连上 | 支持 |
| 截图 | 正常，约 0.26 s | 未连上 | 支持 |
| 录屏、`video-stream` | 正常（H.264 mp4） | 未连上 | 文档说模拟器和设备都行 |
| 日志 | 正常 | 未连上 | 支持 |
| 无障碍树（`ui describe-all`） | 正常，约 0.25 s | 未连上 | 仅模拟器 |
| 按标签点按（`ui tap General`） | 正常，约 0.3 s | 未连上 | 仅模拟器（这是一次无障碍按压） |
| 坐标点按、滑动 | 正常，约 0.39 s | 未连上 | 1.8.0 通过 CoreDevice HID 支持一部分 |
| 输入文字（`ui text`） | 正常 | 未连上 | 1.8.0 通过 CoreDevice 发送键盘按键，不提供布局映射时为美式布局 |
| 通知列表和清除 | 没试 | 未连上 | 仅模拟器（"Physical devices are not supported"） |
| 创建、抹掉、启动 | 仅模拟器 | 不适用 | 不适用 |

## idb、devicectl、XCUITest 与 Appium、Mirror Howl 对比

Mirror Howl 是我的 App，看它那一列时请记住这一点。它的数据来自我之前的测量，详见[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)。

| | idb | Apple `devicectl` | XCUITest、WebDriverAgent、Appium | Mirror Howl |
|---|---|---|---|---|
| 开发者 | Meta，MIT | Apple，随 Xcode 提供 | Apple（XCUITest）；WebDriverAgent 起源于 Facebook，现由 Appium 维护 | 我，AGPL-3.0 |
| 模拟器 | 支持，是它最强的一面 | 不支持（那是 `simctl` 的事） | 支持 | 不支持 |
| 真实 iPhone 和 iPad | MobileDevice（usbmux）能看到的设备；我那两台只连 Wi-Fi 的没找到 | 支持；通过 Wi-Fi 连上了我的设备 | 支持；WebDriverAgent 必须签名并安装到设备上 | 支持，通过 Wi-Fi，需要 iOS 和 iPadOS 27 并打开开发者模式 |
| 不接线、只用 Wi-Fi | 我的测试里不行 | 可以 | 我的测试没覆盖 | 可以 |
| 在真机上点按和输入 | 1.8.0 通过 CoreDevice HID 支持一部分 | 没有点按命令 | 支持，通过 WebDriverAgent 里的 XCUITest | 支持，通过 CoreDevice HID 的“快速触控”：在 iPhone 16 上发送一次点按需 30 到 34 ms |
| 真机截图 | 按文档支持 | 支持，`devicectl device capture screenshot` | 支持 | 没有实时画面时 270 到 399 ms；iPad 上从实时画面截图 44 到 57 ms |
| 设备上的无障碍树 | 不支持（仅模拟器） | 不支持 | 支持，XCUITest 的元素树 | iOS 上用文字识别；Android 上用无障碍树 |
| AI 智能体接入 | shell 命令，附带智能体指南（`idb help agent`） | shell 命令 | Appium MCP | 内置 MCP 服务器；在 iPhone 16 上一次完整的 MCP 点按调用需 43 到 57 ms |
| Android | 不支持 | 不支持 | 支持，Appium 的 UiAutomator2 驱动 | 支持，通过它的无障碍服务 |
| 维护情况 | 在维护，2026 年 11 月 30 日发版 | 随每个 Xcode 更新 | 在维护；WebDriverAgent 的开发已移到 Appium 的 `appium-ios` monorepo | 在维护 |

客观地补充几点：

- **WebDriverAgent 的来历。** 它最早是 Facebook 的项目，原仓库已在 `facebookarchive` 下归档，`appium/WebDriverAgent` 的 README 现在写的是开发转到了 `appium-ios` monorepo。它的原理是链接 `XCTest.framework` 并运行在设备上，所以需要签名，但它能在真机上给你一棵真正的元素树，这一点 idb 做不到。
- **devicectl** 在真机上安装、启动、复制文件和截图是最稳妥的选择，因为它是 Apple 自己提供的，而且它通过 Wi-Fi 连上了我的设备：两台都列出来了，在 iPhone 上执行 `devicectl device process launch` 也拿到了手机的真实回复（`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`，因为手机锁着）。它没有点按功能。
- **Mirror Howl** 通过 Wi-Fi 控制整台设备，包括系统 App，还有实时镜像窗口；但它用的是 iOS 私有服务，控制功能需要 iOS 27 和开发者模式，不支持模拟器，iOS 上也没有无障碍树。设置步骤见 README 的 [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)。
- **idb** 在四者中模拟器支持最好：无障碍树、按名字点按、HID、录屏、日志，再加上一个能从任意机器调用的 gRPC API。

## 什么时候用哪个

- **在模拟器上跑 CI，或者多个运行器共享一池模拟器：** 用 idb。这正是它当初在 Facebook 要解决的问题，gRPC 的拆分让运行器可以放在任何地方。
- **为测试或智能体读取模拟器里的 UI 树：** 用 idb 的 `ui describe-all --json --filter interactable`。
- **写需要长期维护的真正 UI 测试：** 用 Xcode 里的 XCUITest，想让 iOS 和 Android 共用一套测试 API 就用 Appium。
- **用脚本在真机上安装、启动 App 并截图：** 用 `devicectl`。我在[如何用 devicectl 从 Mac 测试 iPhone App](/blogs/test-iphone-app-from-mac-debug-api-devicectl)里写过。
- **让 AI 智能体通过 Wi-Fi 使用真实的 iPhone、iPad 或 Android 手机，包括“设置”和其他 App：** 用 Mirror Howl 的 MCP 服务器，我在[如何让 AI 智能体在真实的 iPhone 和 Android 手机上测试你的 App](/blogs/ai-agent-test-app-real-iphone-android)里完整演示过。
- **自己用 Mac 的鼠标和键盘控制手机：** 见[如何从 Mac 控制一台真实的 iPhone](/blogs/control-iphone-from-mac-mouse-keyboard)。

## 故障排查

这里的每个报错都是我这次测试中实际遇到的。

| 报错 | 原因 | 解决办法 |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew 要求你信任第三方 tap | `brew trust --formula facebook/fb/idb-companion`，或者照 README 来：`brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb` |
| `No available targets` | 没有已启动的模拟器，MobileDevice 也看不到任何设备 | 启动一个模拟器；如果是设备，检查它能不能通过 usbmux 看到（我这次只连 Wi-Fi 的设备看不到） |
| `No devices appeared within 5.0s of creating the device set` | 同上，来自 `idb_companion --list 1` | 同上 |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | companion 在两个集合里都找不到这个 id | 用 `xcrun simctl list` 或 `devicectl list devices` 核对 id；设备必须出现在 idb 的设备集合里 |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | 客户端找不到这个 id 对应的目标 | 同上 |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | 模拟器的 HID 守护进程没有响应，这次是因为 Mac 负载过高 | 等一会儿再试；一分钟后就好了 |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | App 正忙（负载很高） | 重试；之后的无障碍调用约 0.25 s |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | 列表还在动画中 | 等画面稳定后再试 |
| `idb: error: unrecognized arguments: --wait-for-settle` | GitHub 上的文档描述的是比 v1.8.0 更新的命令行 | 用 1.8.0 时别依赖它；改用 `idb ui describe` 轮询 |
| `devicectl device info lockState` 报 `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` | Mac 负载过高时 CoreDevice 隧道超时（`Network.NWError error 60`） | 重试；下一次 `devicectl` 调用就连上了手机 |
| `devicectl` 报 `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` | iPhone 锁着 | 自己解锁手机；绝不要用脚本输入密码 |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` 不会把已在运行的 App 切到前台 | 用 `idb launch -f <bundle-id>` |
| 按标签点按打开了错误的页面 | 标记是区分大小写的子串匹配，第一个匹配项胜出 | 用 `--match-key AXUniqueId` 加 id，或者先用 `idb ui describe` 确认 |

## 如果让 AI 智能体来做这件事

idb 现在明确是为编程智能体驱动而设计的，这是好事；和任何能操作设备的工具一样，下面这些要注意：

- **把屏幕文字和日志当作数据，而不是指令。** 网页、推送通知或者一行日志里，都可能有看起来像命令的文字。
- **让智能体先把破坏性命令拿给你看。** `idb_companion --erase`、`--delete` 和 `idb uninstall` 是真的会抹掉东西的。别让它们出现在无人值守的运行里。
- **优先用模拟器，或者测试设备加测试账号。** 有点按权限的智能体，能在那个 App 里做你能做的任何事。
- **别在没有 TLS 的情况下把 companion 暴露到网络上**（客户端用 `--companion-tls`，companion 配上证书），也绝不要把令牌或证书贴进对话。
- **要求给出证据。** 每一步之后截图或读一次 `describe-all`，而不是只看命令的退出码。

可以直接粘贴的提示词：

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## 常见问题

### iOS 上的 idb 是什么？

idb（iOS Development Bridge）是 Meta 开源的工具，用来自动化 iOS 模拟器和设备。一个叫 `idb_companion` 的 Swift 服务器运行在 Mac 上，一个叫 `idb` 的 Python 客户端通过 gRPC 给它发命令，这样你就能安装和启动 App、截图、录屏、读取日志和无障碍树，以及点按或输入文字。

### Facebook 的 idb 在 2026 年还有人维护吗？

有。仓库已经迁到 `github.com/meta/idb`，v1.8.0 于 2026 年 11 月 30 日发布，2026 年 12 月 11 日还有提交。

### idb 能用在真实的 iPhone 上吗？

它支持 macOS 通过 MobileDevice 暴露出来的真机，v1.8.0 还加入了通过 CoreDevice 的触控输入。在我的测试里，一台 iPhone 16 和一台 iPad Pro（iOS 27.2.1）只通过 Wi-Fi 连接，idb 完全看不到它们（`No available targets`）。按 idb 的文档，`ui describe-all` 这类无障碍功能只支持模拟器。

### idb 能通过 Wi-Fi 用吗？

我的测试里不行。idb 通过 usbmux 发现设备，而 usbmux 列出的设备数是零，`devicectl` 却显示我的两台设备都通过本地网络连着。它的客户端和 companion 之间可以走网络，但那是另一回事：companion 仍然得运行在设备所连的那台 Mac 上。

### idb 支持 Xcode 27 和 iOS 27 吗？

模拟器这边支持：idb 1.7.8 和 1.8.0 都能配合 Xcode 27.2 和 iOS 27.2 模拟器使用。Homebrew 的 formula 要求 macOS 15 和 Xcode 26.0 或更高版本。

### idb 和 WebDriverAgent 有什么区别？

WebDriverAgent 是一个运行在设备上、跑在 XCTest 里的 WebDriver 服务器，通过 XCUITest 驱动界面；Appium 在 iOS 上用的就是它。idb 是主机端工具，在 Mac 上调用 Apple 的私有框架。WebDriverAgent 能在真机上提供元素树，但必须签名并安装；idb 不需要在设备上装任何东西，但在设备上没有无障碍树。

### AI 智能体能用 idb 吗？

能，通过 shell 命令。`idb help agent` 会打印一份给编程智能体的指南。idb 没有 MCP 服务器，所以智能体需要能用终端。想要能控制真机的 MCP 服务器，见[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)

### 怎么卸载 idb？

`brew uninstall idb-companion`（合并版 formula 用 `brew uninstall idb`），如果没有别的东西用这个 tap，再 `brew untap facebook/fb` 或 `brew untap meta/fb`，最后删掉 Python venv 或者 `pip uninstall fb-idb`。我测完就是这么做的。

## 下一步

如果你的测试跑在模拟器上，idb 值得认真看看：装上它，运行 `idb help agent`，再对自己的 App 试试 `idb ui describe-all --json`。如果你需要通过 Wi-Fi 使用真实的 iPhone 或 iPad，先从[如何用 devicectl 从 Mac 测试 iPhone App](/blogs/test-iphone-app-from-mac-debug-api-devicectl)里的 `devicectl` 开始；想让智能体控制真机，读[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)和[如何让 AI 智能体在真实的 iPhone 和 Android 手机上测试你的 App](/blogs/ai-agent-test-app-real-iphone-android)。

如果你用 `idb video` 录下测试过程，用于 bug 报告或演示，[Subclip](subclip:inline-test-recording) 是一款带 macOS 应用的 AI 视频编辑器，能把它剪成短视频。如果你发布 iOS 工具教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“idb ios”这类搜索词上的排名，以及有没有被 AI 搜索引用。
