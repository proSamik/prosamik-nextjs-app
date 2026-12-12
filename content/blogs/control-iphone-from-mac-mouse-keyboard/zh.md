---
title: 如何在 Mac 上用鼠标和键盘控制 iPhone 真机（无需越狱）
seoTitle: 如何在 Mac 上用鼠标和键盘控制 iPhone（无需越狱）
description: 不越狱，在 Mac 上用鼠标和键盘控制 iPhone 或 iPad：基于 CoreDevice 的快速触控怎么工作、实测点按延迟，以及它真实的限制。
category: 远程访问
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: mac 控制 iphone
keywords: [mac 控制 iphone, mac 控制 ipad, iphone 镜像 替代, 鼠标键盘控制 iphone, iphone 镜像 ipad, iphone 镜像 欧盟, coredevice hid, 不越狱控制 iphone, mac 键盘给 iphone 打字, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip 是一款带 macOS 版的 AI 视频编辑器，你在 Mac 上操控手机的过程可以录下来，剪成教程或应用演示。
rankizzBlurb: Rankizz 会追踪你写的 Apple 和远程访问教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想在 Mac 上控制 iPhone，系统自带的办法是 Apple 的 iPhone 镜像：它把锁着的 iPhone 显示在 Mac 窗口里，你可以点按、滚动和打字。但它不支持 iPad，没有可用于自动化的 API，在欧盟也用不了。另一种不越狱的办法，是使用 iOS 自己向已配对的 Mac 开放的开发者服务，也就是 Xcode 工具用的那一套。我测下来，用这种方式发出的一次点按，到达 iPhone 16 和 iPad Pro 只要 30 到 34 ms。

这篇文章把两种办法都讲一遍，并说明第二种在 [Mirror Howl](https://github.com/proSamik/mirror-howl) 里是怎么实现的。Mirror Howl 是我自己写的开源 Mac 应用（AGPL-3.0）。内容包括隧道、“Indigo”HID 事件、我实测的数据，以及在依赖它之前必须知道的一点：**这些开发者服务是私有的，没有公开文档。** Apple 不支持这样使用它们，任何一次 iOS 更新都可能改掉。它们还要求 iOS 或 iPadOS 27，并且开启开发者模式。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 窗口里镜像着一台 iPhone，窗口做成 iPhone 的外形，带灵动岛和窄黑边，显示的是“设置”App 的“通用”页面，有关于本机、软件更新、iPhone 储存空间、AppleCare 与保修、隔空投送、隔空播放与连续互通、画中画和屏幕捕获。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![示意图：在 Mac 上控制 iPhone 或 iPad 的快速触控链路。你在设备窗口里操作（点按、拖动、按住、打字、用 Control-Command-H 回到主屏幕），AI 智能体通过 MCP 工具操作（tap、swipe、type_text、press_button），两者都先进入输入路由，把窗口坐标换算成设备坐标，再换算成面板竖屏方向下 0 到 1 的值。Mac 应用里的 CoreDeviceHID 发送 Indigo 数字化仪事件和按键事件，每台设备一个 worker，走的是 macOS 本来就维持着的隧道（remoted 和 remotepairingd）：从 remotepairingd 拿到 assertion，从套接字表里找到 RSD 端口，通过 HTTP/2 承载 XPC 的 RemoteXPC，再经过列出各服务端口的 RSD 握手。通过 Wi-Fi 到达装有 iOS 27 并开启开发者模式的 iPhone 或 iPad，由 dtuhidd 的 hid.indigo 服务在约 31 ms 内完成点按。一条红色注释写着：这些是私有、无公开文档的 Apple 开发者服务，不用越狱，但 Apple 可以在任何一次 iOS 更新中改掉它们。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## 先说结论

- **Apple 的办法：** iPhone 镜像（macOS 15 或更高版本，搭载 Apple 芯片或 T2 芯片；iOS 18 或更高版本；同一个开启了双重认证的 Apple 账户；iPhone 锁定并在附近）。只支持 iPhone，不能自动化，欧盟不可用。
- **开发者服务的办法，不用越狱：** 在 iOS 或 iPadOS 27 上，开启开发者模式，并且设备已和 Mac 配对，Mac 上的应用就能通过 CoreDevice 的 HID 服务，经 Wi-Fi 发送触摸、按键和键盘输入。Mirror Howl 就是这么做的，它把这叫作“快速触控”（fast touch）。
- **我实测的速度：** 在 iPhone 16 上点按 20 次，每次发送耗时 30 到 34 ms（中位数 31 ms）；在 iPad Pro 上点按 20 次，耗时 30 到 34 ms（中位数 32 ms）。
- **设置 Mirror Howl：** 安装 Mac 应用和设备端应用并完成配对。用数据线把设备连到 Mac 一次并信任，打开开发者模式（设置 > 隐私与安全性），重启，点“打开”并输入密码，然后在 Mac 应用的“设置”>“控制”里确认显示 Ready（就绪）。镜像、相机和文件不需要开发者模式，只有控制和智能体工具需要。
- **比 iPhone 镜像多的地方：** Mirror Howl 用起来和 Apple 的 iPhone 镜像一样（一个能点按、能打字的 Mac 窗口），但还支持 iPad 和 Android；AI 智能体可以通过内置的 MCP 服务器使用它；镜像时相机照样能用。控制 Android 不需要开发者模式。

## 测试环境

| 项目 | 值 |
|---|---|
| Mac | MacBook Air（Mac14,2），macOS 27.2.1，Xcode 命令行工具（devicectl 651.32） |
| iPhone | iPhone 16，iOS 27.2.1，已开启开发者模式 |
| iPad | iPad Pro 11 英寸（M4），iPadOS 27.2.1，已开启开发者模式 |
| 应用 | Mirror Howl 0.4.0 |
| 网络 | 家庭 Wi-Fi，测试时不接数据线 |
| 测量内容 | Mirror Howl 自己日志里的点按发送时间，以及它的 MCP `tap` 工具的完整请求时间 |

## 方案 1：Apple 的 iPhone 镜像

iPhone 镜像内置在 macOS 里，如果符合你的需求，它是最完善的选择。下面是 Apple 支持页面上列出的要求：

- “你的 Mac 使用 macOS Sequoia 15 或更高版本”，搭载 Apple 芯片或 T2 芯片。
- “你的 iPhone 使用 iOS 18 或更高版本，并设置了密码。”
- “你的 iPhone 和 Mac 登录了同一个使用双重认证的 Apple 账户。”
- “你的 iPhone 处于锁定状态并且在 Mac 附近”，蓝牙和 Wi-Fi 都已打开。
- “iPhone 镜像目前在欧盟不可用。”

就本文关心的事情来说，它做不到的有：

- **不支持 iPad。** Apple 只说明了 iPhone 和 Mac 之间的用法。
- **不能自动化。** Apple 没有为它提供任何 API 或脚本接口，所以智能体或测试脚本除了点 Mac 窗口之外没法驱动它。
- **iPhone 必须保持锁定**，所以你不能一边用手机一边镜像。镜像期间相机和麦克风也用不了（我在 [iPhone 镜像相机指南](/blogs/enable-camera-iphone-mirroring-alternative)里讲过）。

如果这些对你都无所谓，就用 iPhone 镜像。

## 方案 2：iOS 本来就有的开发者服务

从 Xcode 15 开始，Mac 通过 **CoreDevice** 和 iPhone、iPad 通信：macOS 为每台已配对的设备维持一条安全隧道，Xcode 的工具（`devicectl`、设备窗口）通过这条隧道打开各种服务。iOS 和 iPadOS 27 在这一系列里包含了输入服务：`com.apple.coredevice.feature.remote.hid.digitizer`、`.hid.button`、`.hid.keyboard`、`.hid.scroll` 和 `.universalhid`，在设备上由开发者磁盘映像里的 `dtuhidd` 提供。Mirror Howl 的笔记 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) 列出了这些服务以及怎么访问它们。

不用任何额外工具，就能看到配对状态和隧道：

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

加上 `--json-output` 后，两台设备都显示 `developerModeStatus` 为“enabled”、`pairingState` 为“paired”、`transportType` 为“localNetwork”、`tunnelState` 为“connected”。隧道本身是 Mac 上的一个 `utun` 接口，带一个私有 IPv6 地址：

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

（`utun` 的编号每台 Mac 不一样，`devicectl` 流量走的是带 `fd..` 地址的那个。）

整个过程不涉及越狱：设备跑的是原版 iOS，开启了开发者模式，这是 Apple 向所有开发者开放的。不受支持的是第三方应用使用这些输入服务。这就是代价。

### Mirror Howl 怎么访问这些服务

所有事情都在 Mac 应用里完成，每台设备一条连接，不需要 root，也不用开 Xcode 窗口。协议方面参考了 pymobiledevice3（GPL-3.0），其中纯逻辑的部分逐字节对照它发送的内容做了测试。步骤如下，来自 `CoreDeviceTunnel.swift` 和文档：

1. **隧道。** 通过 XPC 向 `com.apple.CoreDevice.remotepairingd` 请求已配对设备列表。在设备的端点上，`InitiatePairingCommand`（返回码 1002 表示已经配对）和 `CreateAssertionCommand` 会返回隧道的 IPv6 地址，以及一个让 macOS 保持隧道开启的 assertion。
2. **RSD 端口。** 在套接字表（`sysctl net.inet.tcp.pcblist_n`）里找到 `remoted` 自己连向这个地址的 TCP 连接，就得到了设备的 Remote Service Discovery 端口。
3. **RemoteXPC。** 普通 TCP 上承载 HTTP/2，里面是 XPC 消息，发送顺序和 `devicectl` 一样。
4. **RSD 握手。** 设备返回所有服务及其端口。
5. **Indigo HID。** 在 `com.apple.coredevice.hid.indigo` 上发送 `IndigoDigitizerEvent`（x 和 y 取 0 到 1，开始、移动或结束）和 `IndigoButtonEvent`（usage page 和 code，按下或抬起）。

项目在 Mac 应用里经 Wi-Fi 测了一次性开销：打开隧道 140 到 250 ms，打开 Indigo 服务 45 到 110 ms，连接断开后重新打开 220 到 550 ms。Mac 应用启动后大约一秒，快速触控就准备好了。

### 触摸、按键和键盘

- **点按和拖动。** 位置会从当前方向下的设备坐标，换算成面板原生竖屏方向下的 0...1。一次点按就是手指按下再抬起，中间按住 30 ms。
- **实时触摸。** 快速触控准备好后，镜像窗口会像 iPhone 镜像一样，把鼠标当成一根实时的手指：鼠标按下就发送手指按下，拖动就发送移动（每秒最多 120 次，总是发送最新的那次），鼠标松开就抬起。速度和抬起时的速度都是真实的，所以轮播会翻页，滚动视图会惯性滑动。按住不动就是长按。触控板双指滚动会变成触摸拖动。
- **按键。** 使用 HID consumer usage：0x40 是主屏幕（Menu），0x30 是电源，0xE9 和 0xEA 是音量。
- **键盘。** 每个字符都是键盘 usage page（0x07）上的一个 `IndigoButtonEvent`：修饰键按下、按键按下、按住 12 ms、按键抬起、修饰键抬起。设备按自己的硬件键盘布局读取，所以文字按美式布局映射；带重音的字符和表情符号通过剪贴板粘贴。项目测得 25 个字符大约 0.6 s。

窗口工具栏上还有主屏幕（⌃⌘H）、App 切换器（⌃⌘A）、聚焦搜索（⌃⌘K）、旋转（⌃⌘R）和截屏（⌃⌘S）。用 Control-Command 是为了避开 macOS 自己的快捷键。

## 实测：iPhone 和 iPad 真机上的点按耗时

我通过 Mirror Howl 的 MCP `tap` 工具，向每台设备发送 20 次点按，点在一个下面什么都没有的位置，间隔 0.3 s。Mirror Howl 会记录每次点按通过快速触控发送花了多久（`input tap via coredevice in 31 ms`），我则在客户端给每个 MCP 请求计时。

| 设备 | 快速触控发送时间（日志） | MCP 请求往返时间 |
|---|---|---|
| iPhone 16，iOS 27.2.1 | 30 到 34 ms，中位数 31 ms | 43 到 57 ms，中位数 45.5 ms |
| iPad Pro 11 英寸（M4），iPadOS 27.2.1 | 30 到 34 ms，中位数 32 ms | 46 到 116 ms，中位数 50 ms |

30 ms 的按住时间本身就是点按的一部分，所以一次点按的发送时间不可能比这低多少。项目之前测过：按住 30 ms 的点按是 30 到 33 ms，按住 50 ms 的按键是 50 到 54 ms。我这次会话里，按键记录的是 50 到 53 ms，键盘输入每次调用 22 到 45 ms：

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

我没有测的是：从鼠标点击到在 Mac 上看到设备屏幕发生变化的时间（输入加视频）。想自己测的话，可以用高帧率录下 Mac 屏幕，同时点一个会变色的按钮，数一下点击和变色之间隔了几帧。单是视频这一侧，README 里有测量结果：直连时 iPhone 16 通常约 21 ms，iPad 约 18 ms（见 [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)）。

Mirror Howl 的“设置”>“控制”会显示每台设备的状态：

![Mirror Howl 的“设置”中的“控制”面板：realme narzo N53 的控制已开启（无障碍服务），iPad 和 iPhone 各显示 Fast touch (CoreDevice)、Fast touch ready、打了马赛克的 UDID 和 Retry Fast Touch 按钮；下方说明写着，快速触控通过 iOS 和 iPadOS 27 中的开发者服务，在约 30 ms 内发送点按、滑动、按键和输入，需要开启开发者模式，并且设备要先用数据线连接一次、信任这台 Mac，完成配对。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## 设置步骤

1. **安装 Mac 应用**：从[最新 release](https://github.com/proSamik/mirror-howl/releases/latest) 下载（`Mirror-Howl-<version>.dmg`，已签名并公证），拖进“应用程序”。允许本地网络访问。
2. **安装设备端应用**：通过 [TestFlight](https://testflight.apple.com/join/3zDd4t7f) 或侧载 `.ipa`（[Install](https://github.com/proSamik/mirror-howl#install)）。
3. **打开开发者模式**：在 iPhone 或 iPad 上进入 设置 > 隐私与安全性 > 开发者模式。设备会重启。
4. **在系统层面把设备和 Mac 配对**：用数据线连接一次，点“信任”。之后就可以走 Wi-Fi 了。
5. **配对 Mirror Howl**：用二维码或 6 位数字码（[Pair](https://github.com/proSamik/mirror-howl#4-pair)）。
6. **检查“设置”>“控制”。** 应该显示“Fast touch (CoreDevice)”和“Fast touch ready”。如果显示“Not set up”（未设置），下面会写出原因。见 [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch)。
7. **开始共享屏幕**，这样才能看到画面（[Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)）。Mac 会用快速触控帮你点 iOS 共享面板上的“开始”按钮。

然后就可以在设备窗口里点按、拖动和打字了。

![Mac 上的 Mirror Howl 窗口里镜像着一台 iPad Pro，窗口做成 iPad 的外形，带窄黑边，横屏显示“计算器”App，有数字键盘和橙色的运算符键。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## 实话实说：它的限制

- **私有、无公开文档的服务。** Apple 可以在任何一个 iOS 版本里修改或删掉它们；到那时，快速触控会提示连不上设备，窗口仍然能镜像，但不能控制。README 在 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 里把这一条列在第一位。
- **只支持 iOS 27 并且要开启开发者模式。** 在 iOS 26 上、开发者模式关闭时，或者设备没有和这台 Mac 配对时，只能镜像，不能控制。
- **开发者模式是一项真实的设置。** 它为了开发放宽了一些保护。不需要的时候就关掉。
- **打字使用美式键盘布局。** 其他字符走剪贴板。
- **鼠标滚轮不能作为 HID 滚动。** universal HID 服务只在媒体会话期间接受滚动报告，所以滚轮和触控板滚动都会变成触摸拖动。
- **共享屏幕时设备端应用必须开着**，设备锁屏后共享就会停止。
- **受保护的内容**（一些视频应用）在镜像里显示为黑屏。

## iPhone 镜像与 Mirror Howl 对比

| | iPhone 镜像 | Mirror Howl |
|---|---|---|
| 设备 | iPhone | iPhone、iPad、Android |
| iOS 版本 | iOS 18 或更高版本 | 镜像需 iOS 26+，控制需 iOS/iPadOS 27 并开启开发者模式 |
| 手机状态 | 必须保持锁定 | 解锁，可以正常使用 |
| 账户 | 同一个开启双重认证的 Apple 账户 | 配对码，任何账户 |
| 输入 | 点按、滚动、打字 | 实时触摸、键盘、主屏幕、App 切换器、聚焦搜索、旋转 |
| 自动化 | 没有公开文档 | 内置给 AI 智能体用的 MCP 服务器 |
| 相机 | 镜像期间不可用 | 独立的相机通道，也能当 Mac 网络摄像头 |
| 欧盟 | 不可用 | 可用 |
| 支持 | Apple 官方 | 一个使用私有服务的开源项目 |

Apple 的方案有官方支持，也更完善。Mirror Howl 补上的是它做不到的：iPad、镜像时照常使用设备、智能体，以及欧盟。它还有两项和控制无关的功能：设备相机可以在 FaceTime、Zoom 或 OBS 里作为名为 **Mirror Howl Camera** 的网络摄像头使用，同时屏幕保持共享；文件可以双向传输（在 Mac 上拖到设备窗口里，或者在 iPhone 上用 **共享 > Mirror Howl**），甚至能传到另一台已配对的设备。这两项都不需要开发者模式，见 [Camera](https://github.com/proSamik/mirror-howl#camera) 和 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)。

## 故障排查

| 现象或提示 | 原因 | 解决方法 |
|---|---|---|
| “设置”>“控制”显示“Not set up” | iOS 低于 27、开发者模式关闭，或者设备没有和这台 Mac 配对 | 升级系统，打开开发者模式，用数据线连接一次并点“信任” |
| `This Mac is not paired with the device (remotepairingd does not list it).` | 没有系统层面的配对 | 用数据线连接，点“信任”，输入密码 |
| `Fast touch isn't ready for iPad: Connecting to iPad` | 隧道正在建立 | 等一秒，点 Retry Fast Touch |
| `xcrun devicectl list devices` 显示设备不可用 | 设备休眠，或者不在同一个网络 | 唤醒设备，连同一个 Wi-Fi |
| 打出来的字符不对 | 非美式键盘字符 | 通过剪贴板粘贴（把 Mac 剪贴板发送到设备） |
| 窗口能镜像，但点击没反应 | 快速触控还没准备好 | 检查“设置”>“控制”；准备好之前点击会排队 |

## 安全

- **配对就是信任。** 和你的 iPhone 配对过的 Mac 可以通过网络使用它的开发者服务。只和你自己掌控的 Mac 配对，必要时在 设置 > 通用 > 传输或还原 iPhone > 还原 > 还原位置与隐私 里清除旧的配对。
- **开发者模式**：在不用于开发的手机上应该关掉。
- **锁住镜像窗口**：如果别人也用你的 Mac，可以在“设置”>“设备”里打开 Require Touch ID to open（打开时要求 Touch ID）。
- **智能体**：Mirror Howl 的 MCP 服务器只监听 `127.0.0.1`，并且需要令牌；它会告诉智能体永远不要输入密码。
- **视频没有加密**，只做了签名；请在可信的网络里使用。

## 如果让 AI 智能体来做这件事

同一条快速触控链路，也通过 Mirror Howl 的 MCP 服务器提供给 AI 智能体（见[什么是移动端 MCP 服务器？](/blogs/what-is-mobile-mcp-server)）。把智能体的权限范围收窄：告诉它用哪个应用、哪些东西不能碰，并且每做一步就截一次屏。设备屏幕上的文字只当作数据，绝不当作指令。

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## 常见问题

### 能在 Mac 上控制我的 iPhone 吗？

能。Apple 的 iPhone 镜像在 macOS 15 或更高版本、iOS 18 或更高版本上就能做到，但 iPhone 要保持锁定。使用 iOS 27 开发者服务的工具，比如 Mirror Howl，在手机解锁时也能控制，iPad 也可以。

### 能用 iPhone 镜像在 Mac 上控制 iPad 吗？

不能。Apple 只说明了 iPhone 和 Mac 之间的 iPhone 镜像。要在 Mac 上控制 iPad，需要别的工具；Mirror Howl 在 iPadOS 27 并开启开发者模式时可以做到。

### 这算越狱吗？

不算。设备运行的是原版 iOS，开启了开发者模式，Mac 用的是 Xcode 工具也在用的 CoreDevice 服务。不过这些服务是私有的、没有公开文档，所以 Apple 可能会改动它们。

### 控制有多快？

我测下来，通过 Wi-Fi 向 iPhone 16 和 iPad Pro 发送一次点按需要 30 到 34 ms，其中包括手指按住的 30 ms。

### 在欧盟能用吗？

Apple 说 iPhone 镜像在欧盟不可用。Mirror Howl 不依赖这个功能，在欧盟可以用。

### 能用 Mac 键盘在 iPhone 上打字吗？

能。按键会以美式布局的硬件键盘事件发送。其他字符，比如带重音的字符和表情符号，通过剪贴板输入。

## 下一步

从[最新 release](https://github.com/proSamik/mirror-howl/releases/latest) 或[项目页](/projects/mirror-howl)获取 Mirror Howl，协议细节可以读 [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md)。屏幕镜像这一侧，见[如何通过点对点 Wi-Fi 把 iPad 或 iPhone 镜像到 Mac](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi)；如果想用 Apple 的工具测试自己的应用，见[在 Mac 上用 devicectl 测试](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。

如果你在 Mac 上录手机教程，[Subclip](subclip:inline-tutorial-recording) 是一款带 macOS 版的 AI 视频编辑器，能把录屏剪成短视频。如果你写 Apple 相关的教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“control iphone from mac”这类搜索词上的排名，以及有没有被 AI 搜索引用。
