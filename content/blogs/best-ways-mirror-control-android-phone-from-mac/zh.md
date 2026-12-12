---
title: 从 Mac 镜像和控制 Android 手机的最佳方法
seoTitle: 从 Mac 镜像和控制 Android 手机的最佳方法
description: 对比 scrcpy、Vysor、AirDroid Cast 和 Mirror Howl 把 Android 手机镜像到 Mac 的表现：USB 调试、Wi-Fi、控制、摄像头、文件和价格。
category: 远程访问
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: android 镜像到 mac
keywords: [android 镜像到 mac, mac 控制 android, android 投屏 mac, scrcpy mac, vysor mac, airdroid cast mac, 不用 usb 把 android 镜像到 mac, android 无线镜像到 mac, android 镜像 mac 开源, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，带 macOS 应用，镜像到 Mac 上的 Android 手机录屏可以剪成简短的演示。
rankizzBlurb: Rankizz 会追踪你的 Android 和 Mac 教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

Mac 没有内置把 Android 手机镜像过来的功能。Apple 的 iPhone 镜像只支持 iPhone，而 Google 自己的手机连电脑工具面向的是 Windows 和 Chromebook。所以你只能选第三方工具，而真正的选择归结为一个问题：你愿不愿意打开 USB 调试，还是想要一个像普通 App 一样通过 Wi-Fi 就能用的东西？

这篇文章对比真正能在 macOS 上运行的几个方案：**scrcpy**、**Vysor**、**AirDroid Cast** 和 **Mirror Howl**（[GitHub](https://github.com/proSamik/mirror-howl)、[项目页](/projects/mirror-howl)）。每个方案都会讲手机需要什么（USB 调试、装 App）、能不能走 Wi-Fi、能不能控制手机，以及还附带什么（摄像头、文件、AI 智能体）。Mirror Howl 是我自己写的开源 App（AGPL-3.0），所以我尽量做到公平：下面关于竞品的每一条信息都来自该工具自己的官网或文档，我实测的数字都标明了是实测。

![示意图：Android 手机连到 Mac 的三种方式。scrcpy：Android 5 或更高版本的手机，打开 USB 调试，不用装任何东西，通过 USB 上的 adb 连接，或者在 adb tcpip 或 --tcpip 选项之后通过 Wi-Fi 连接，显示在 scrcpy 窗口里，支持键盘和鼠标，Android 11 或更高版本支持音频。Vysor：打开 ADB 调试的 Android 手机，一根 USB 线（无线是 Pro 功能），Mac 上的 Vysor App，支持镜像、控制，Pro 版支持文件拖放。Mirror Howl：Android 10 或更高版本的手机，装上 Mirror Howl App 并为控制打开它的无障碍服务，通过你的 Wi-Fi 路由器连接，视频走签名的 UDP，控制和文件走 TCP，不需要 USB 调试，连到 Mac 上的 Mirror Howl，提供窗口、网络摄像头、文件，以及给智能体用的 MCP 服务器。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## 先说结论

- **免费、快速，不介意开开发者选项：** 用 **scrcpy**。它是开源的（Apache 2.0），手机上不用装任何东西，通过 `adb` 走 USB 或 Wi-Fi 镜像和控制，README 声称延迟 35 到 70 ms。需要打开 USB 调试。
- **想要一个精致、有免费版的 App：** **Vysor** 用 Mac App 镜像和控制手机。无线、高画质镜像和文件拖放是 Pro 功能。
- **只需要展示屏幕：** **AirDroid Cast** 有 macOS App，通过 Wi-Fi 用二维码或 9 位数字码投屏。它的页面没有说明能从 Mac 控制手机。
- **不用 USB 调试，还要摄像头、文件和 AI 智能体：** **Mirror Howl**。装上 Android App，扫二维码配对，手机就通过你的 Wi-Fi 镜像过来（在我的测试手机上典型约 16 ms，最差 5% 约 60 ms）。控制通过 App 的无障碍服务实现，所以开发者模式、USB 调试和 adb 都可以保持关闭；你可以亲手控制手机，也可以让 AI 智能体通过内置的 MCP 服务器来控制。它用起来就像 Apple 的 iPhone 镜像（一个可以点击和输入的 Mac 窗口），只不过是给 Android 用的，而且镜像时摄像头照样能用。它免费且开源。

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1 |
| Android | realme narzo N53（RMX3761），Android 15 |
| Wi-Fi | 手机连 2.4 GHz Wi-Fi 4（802.11n），连接速率 150 Mbit/s，和 Mac 在同一个路由器下 |
| Mirror Howl | Mac 0.4.0（build 9），Android 0.4.0（versionCode 4） |
| scrcpy | Homebrew 安装的 5.0.1（README 上的当前版本是 5.1） |
| 现场实测 | Mirror Howl MCP 工具的耗时，以及通过无线 adb 的一次 scrcpy 录制 |
| 引用数据 | Mirror Howl 的屏幕延迟来自它的 README，竞品功能来自各自官网 |
| 占位符 | `<phone-ip>`、`<port>`、`<token>` |

写这篇文章时我没有安装 Vysor 和 AirDroid Cast，所以它们那几行依据的是官网说法。

## 四个方案一览

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| 能在 macOS 上运行 | 能（Linux、Windows、macOS） | 能（macOS .dmg，也有浏览器版） | 能（macOS 10.11 及更高） | 能（macOS 26 或更高） |
| 手机上的 App | 不需要 | Vysor App | AirDroid Cast App | Mirror Howl App |
| USB 调试 | 必需 | 必需（它的支持页面列出要打开 ADB 调试） | 没提到 | 不使用 |
| Wi-Fi | 支持，通过 `adb` TCP/IP | Pro（"Go wireless"） | 支持，二维码或 9 位数字码；跨网络需要 Premium | 支持，始终走你的 Wi-Fi |
| 用鼠标和键盘控制 | 支持 | 支持 | Mac 上没有说明 | 支持，通过打开一次的无障碍服务 |
| 音频 | Android 11+ | Pro | 本文未涉及 | 不镜像 |
| 手机摄像头 | 在窗口里镜像，Android 12+ | 没提到 | 没提到 | 摄像头画面，以及 Mac 网络摄像头（"Mirror Howl Camera"） |
| 文件 | 拖放文件推送到手机 | 双向拖放（Pro，Android） | 本文未涉及 | 双向，还能“分享到 Mac” |
| AI 智能体 | 不支持 | Pro 功能里列了 MCP | 不支持 | 内置 MCP 服务器 |
| 价格 | 免费 | 有免费版，Pro 按月、按年或买断 | 有免费版，有 Premium 套餐 | 免费 |
| 开源 | 是，Apache 2.0 | 否 | 否 | 是，AGPL-3.0 |

“本文未涉及”表示我查看的该工具页面上没写，不代表没有这个功能。

## 方案 1：scrcpy（免费、开源、需要 USB 调试）

scrcpy 是大多数开发者都知道的工具。它的 README 说它是一个 "mirrors Android devices (video and audio) connected via USB or TCP/IP"（镜像通过 USB 或 TCP/IP 连接的 Android 设备，包括视频和音频）的应用，并且 "does not require root access or an app installed on the device"（不需要 root 权限，也不需要在设备上安装 App）。它至少需要 Android 5.0，声称 "low latency: 35~70ms"（低延迟：35 到 70 ms）。

你需要：

1. 在手机上打开 **开发者选项**，再打开 **USB 调试**。
2. 在 Mac 上安装 scrcpy（`brew install scrcpy`），把手机插上一次。
3. 运行 `scrcpy`。想走 Wi-Fi，scrcpy 的连接指南里有 `scrcpy --tcpip`：它会找到手机的地址，需要时打开 adb TCP/IP 并连接。如果 adb TCP/IP 还没打开，就得先通过 USB 连接。

你能得到：一个可以点击和输入的窗口，双向剪贴板同步，Android 11 及更高版本的音频转发，Android 12 及更高版本的摄像头镜像（`--video-source=camera`），以及文件拖放：把 `.apk` 拖到窗口上会安装它，其他文件则推送到 `/sdcard/Download/`（用 `--push-target` 修改）。这种方式只能从电脑往手机传，不能反过来。

我用 scrcpy 连了同一台手机，走它现有的无线 adb 连接，不开窗口而是录制，看看它在手机上做了什么：

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

这就是全部的诀窍：scrcpy 通过 adb 把一个 734 KB 的服务端推到手机上运行，再把 H.264 视频流传回来。录下来的是 720 x 1600 的 H.264。测试期间手机屏幕是静止的，文件里只有 11 帧，因为 scrcpy（和大多数镜像工具一样）只在屏幕变化时才发帧。我没有测 scrcpy 的延迟；35 到 70 ms 是项目自己的说法。

**适合：** 开发者、测试人员，以及已经配好 adb 的人。**注意：** USB 调试一直开着，任何你授权过的电脑都对手机拥有完整的 adb 权限；而且无线 adb 需要先通过 USB 连接，或者先用 Android 的无线调试配对。

## 方案 2：Vysor（有免费版，无线要 Pro）

Vysor 是一款商业 App，有 Mac 下载版和浏览器版。它的官网列出的免费版功能是 "Mirror and control iOS / Android"（镜像和控制 iOS/Android）、截图，以及键盘鼠标输入。Pro 增加了 "High-quality mirroring"（高画质镜像）、全屏、音频镜像、录屏、"Go wireless"（无线）、Vysor Share、文件拖放（Android）、桌面通知（Android）、多显示器（Android），以及通过 MCP 的 AI 自动化。价格有按月、按年和买断三种；首页没写具体金额。

Vysor 通过 ADB 和 Android 通信：它的“找不到你的 Android”支持页面列出要打开 ADB 调试，并使用 PTP 这样的 USB 模式。所以它的取舍和 scrcpy 一样（要打开开发者选项），只是 App 更友好，Wi-Fi 要付费。

**适合：** 想要安装包和图形界面而不是命令行的人，以及想用 Vysor Share 的团队。**注意：** 无线和文件传输要花钱；除了写明 "High-quality mirroring" 是 Pro 功能，官网没说明免费版的画质。

## 方案 3：AirDroid Cast（屏幕共享，远程要 Premium）

AirDroid Cast 支持 macOS 10.11 及更高版本，可以用二维码、9 位数字码或作为隔空播放接收端，把 "Android or iOS screens to any computers"（Android 或 iOS 屏幕投到任意电脑），走 "WiFi, local or cellular network"（Wi-Fi、局域网或蜂窝网络）。免费账户不能跨网络远程镜像。页面描述了 "on a PC, just using a mouse or keyboard"（在 PC 上只用鼠标或键盘）控制设备，而列出的唯一控制要求是 Windows 10，所以我不会指望从 Mac 上控制。

**适合：** 在会议或课堂上展示手机屏幕，不想开开发者选项。**注意：** 需要登录账户，每个套餐有设备数量限制，而且 Mac 页面没有承诺控制功能。

## 方案 4：Mirror Howl（我的开源 App，不用 USB 调试）

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) 起初是一个 iPhone 和 iPad 镜像 App，现在用同样的方式对待 Android：一个 Mac 应用，每台设备一个窗口，同样的配对、文件、摄像头和 MCP 服务器。Android 部分的文档在 README 的 [Android 一节](https://github.com/proSamik/mirror-howl#android)和 [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) 里。项目页在 [/projects/mirror-howl](/projects/mirror-howl)。

![Android 手机上的 Mirror Howl App，已与一台名为 Studio Mac 的 Mac 配对：Screen 卡片上有 Start Sharing 按钮，并提示 Android 每次开始共享都会请求权限；Control from the Mac 卡片上列出打开无障碍服务的两个步骤，以及 Turn On 和 App Info 两个按钮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

它和 scrcpy、Vysor 的区别：

- **不用 adb。** 手机上运行 Mirror Howl App，它通过网络服务发现找到 Mac，再经你的 Wi-Fi 路由器连接。屏幕用 MediaProjection 采集，用硬件编码（手机支持就用 HEVC，否则用 H.264），以签名的 UDP 数据报发送，TCP 兜底。"USB is only used to install the Android app, never for video."（USB 只用来安装 Android App，从不用来传视频。）
- **通过无障碍服务控制。** 没有开发者通道，Mac 就通过 App 自己的连接发送触摸、手势、主屏幕、返回、最近任务和文字，由 App 的无障碍服务执行。你只需在手机的“设置 > 无障碍”里打开一次。Android 13 及更高版本会阻止通过 APK 安装的 App 使用无障碍服务，直到你允许受限制的设置：[如何解决侧载 App 的“受限制的设置”](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)一步步讲了怎么做。
- **从 Mac 开始共享。** Android 每次开始屏幕共享都会请求同意。打开控制后，App 会替你点那个对话框里的 **开始**，但只在写明 Mirror Howl 的系统窗口里这么做。
- **摄像头和文件走同一条连接。** 手机摄像头是独立于屏幕的另一路流，所以镜像时它照样能用：把窗口切到摄像头，或者在 Zoom、FaceTime 里选择 **Mirror Howl Camera** 作为网络摄像头（[Camera](https://github.com/proSamik/mirror-howl#camera)）。文件也能双向传：拖到手机窗口上，或者在手机上用 **分享 > Mirror Howl** 把文件、链接或文字发到 Mac（[File sharing](https://github.com/proSamik/mirror-howl#file-sharing)）。

### 第 1 步：安装两个 App

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 `Mirror-Howl-0.4.0.dmg` 和 `Mirror-Howl-0.4.0.apk`（校验和在 `SHA256SUMS.txt` 里）。把 Mac 应用拖进“应用程序”。在手机上打开 APK，允许浏览器或文件管理器安装它。要求：macOS 26 或更高，Android 10 或更高。详见 [Install](https://github.com/proSamik/mirror-howl#install)。

### 第 2 步：配对

两边都打开 Mirror Howl。在手机上点 **Scan QR Code**（或者在 Macs nearby 下选择这台 Mac，确认两边显示同一个 6 位数字，或者手动输入代码）。Mac 弹出提示时允许访问本地网络。

### 第 3 步：打开控制

在 Android App 里，**Control from the Mac** 卡片会打开无障碍设置。在那里打开 Mirror Howl。如果 Android 把它变灰并提示“受限制的设置”，先到应用信息的菜单里点 **允许受限制的设置**。

### 第 4 步：开始共享

在 Mac 的设备列表里点 **Start Sharing**（或者在手机 App 里点）。设备列表会把手机显示为正在共享屏幕的 Android 设备，旁边有 Webcam、Stop Sharing 和 Open：

![深色模式下 Mac 上的 Mirror Howl 设备列表：realme narzo N53，Android Device，绿点和 Sharing its screen，一个 Webcam 开关，Stop Sharing 和 Open 按钮；下面是未连接的 iPad 和 iPhone，一个 Available 分区，以及一条说明：只要设备上打开了 Mirror Howl 并且两者在同一个 Wi-Fi 下，设备就会自动连接。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

点 **Open** 打开手机的窗口，形状和手机一样（圆角和水滴形摄像头刘海都来自手机自己的屏幕形状）。点击就是点按，拖动就是滑动，按住就是长按，用 Mac 键盘输入。把指针移到窗口顶部会出现工具栏（主屏幕、App 切换器、截屏，以及屏幕与摄像头切换）。

下面是共享期间 Mac 从手机收到的一帧，用 `screenshot` 工具取得（720 x 1600，竖屏）：

![Mac 上收到的 Mirror Howl Android App 画面：Screen 卡片写着 Your Mac shows this screen (video over UDP)，带 Stop Sharing 按钮；Control from the Mac 卡片写着 On, Your Mac can tap, swipe and type here, and start sharing by itself；然后是带 Front 和 Back 的 Camera 卡片，以及带 Files 和 Photos 按钮的 Files 卡片。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## 实测数字

**屏幕延迟（引自 Mirror Howl 的 README，[Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)）：** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)."（一台 Android 15 的 realme narzo N53 通过 UDP 测得典型约 16 ms，最差 5% 约 60 ms；按 5 秒窗口算分别是 11 到 18 ms 和 51 到 98 ms。）Android 没有 AWDL（iPhone 用的点对点链路），所以总是经过路由器。

**智能体和控制调用（为本文实测）。** 手机共享屏幕时，我在同一台 Mac 上用一个小 Python 脚本调用 `127.0.0.1:48300` 上的 Mirror Howl MCP 服务器。每个时间都是一次工具调用完整的 HTTP 往返：

| 工具调用 | 次数 | 中位数 | 范围 |
|---|---|---|---|
| `screenshot`（720 x 1600 PNG） | 10 | 91 ms | 72 到 143 ms |
| `get_ui_tree`（用文字识别读出 25 条文字） | 5 | 125 ms | 113 到 389 ms |
| `system_action` home | 5 | 26 ms | 11 到 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 到 35 ms |
| `launch_app` | 5 | 3 ms | 2 到 3 ms |
| `start_screen_share` | 1 | 约 0.5 s | |

`launch_app` 在 Mac 发出请求后就立即返回，所以它说明不了 App 打开得有多快；之后截个图来确认。主屏幕和 App 切换器的调用回复的是 "Home Screen done. (via accessibility (Android))"，所以包含了手机的回应。之前对同样工具的测试测得主屏幕 56 ms、App 切换器 121 ms；差别在于计时的对象不同（完整手势还是确认回复），如果你在意，就用自己的手机测一测。

**重新连接（引用，本文未测）。** Mac 应用退出或重新启动时，Android App 会保留屏幕采集，每 2 秒尝试重连一次，持续 30 秒，和 iOS 广播扩展的做法一样；之前的测试测得 Mac 应用重启约 5 秒后共享恢复。我这次没测，因为那要重启 Mac 应用或切断手机的 Wi-Fi。

**我没测的：** scrcpy 和 Vysor 的延迟。想公平地比较这些工具，就用一台手机以 240 fps 同时拍下两块屏幕，一边滑动一边数手机和 Mac 之间差了多少帧。

## 你该用哪个？

- **你是 Android 开发者：** scrcpy。你本来就有 adb，它免费，`--video-source=camera`、音频和文件推送能覆盖大部分测试需求。
- **你想要图形界面，不介意为 Wi-Fi 付费：** Vysor。
- **你只是展示手机屏幕：** AirDroid Cast。
- **你不想开开发者选项，想把摄像头当 Mac 网络摄像头、双向传文件，或者让 AI 智能体看到并点按手机：** Mirror Howl。同一个 Mac 应用还能镜像 iPhone 和 iPad。摄像头方面，见[在 Mac 上把 Android 手机当网络摄像头的最佳方法](/blogs/best-ways-android-phone-as-webcam-mac)；文件方面，见[不用数据线，在 Android 和 Mac 之间传文件的最佳方法](/blogs/best-ways-transfer-files-android-to-mac-wireless)。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` 然后 `ERROR: Server connection failed`（scrcpy） | 你传入的序列号或地址不在 `adb devices` 里（USB 调试没开、没授权，或者无线调试换了新端口） | 运行 `adb devices`，打开 USB 调试并在手机上接受提示，然后传入 adb 列出的序列号 |
| Vysor 找不到手机 | ADB 调试没开，或者 USB 模式不对 | 按 Vysor 支持页面：打开 ADB 调试，把 USB 模式设为 PTP |
| Mirror Howl 的无障碍开关是灰的，提示“受限制的设置” | Android 13+ 阻止侧载 App 使用无障碍服务 | 应用信息 > 菜单 > 允许受限制的设置，然后打开它（[完整解决办法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)） |
| Mirror Howl 显示 "Control is off on the phone" | 无障碍服务没打开 | 在“设置 > 无障碍”里打开 Mirror Howl |
| Android 每次都弹出屏幕共享同意对话框 | Android 每次会话都要求同意，没法跳过 | 点“开始”，或者打开控制让 App 替你点 |
| Mac 一直看不到手机 | Mac 上本地网络访问被拒绝，或者不在同一个 Wi-Fi 下 | 在“系统设置 > 隐私与安全性 > 本地网络”里允许 Mirror Howl；两台设备连同一个网络 |
| 运行 `install-android.sh` 后报 `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | 77001f5 提交之前的代码用相对的 activity 名称启动 App | 更新代码；原因见[修改 bundle ID 那篇文章](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## 安全

- **USB 调试是一把大钥匙。** 任何你授权过的电脑都能安装 App、读取文件、执行 shell 命令。用完后在开发者选项里撤销授权，随身携带的手机上要把它关掉。
- **无障碍服务能点任何东西。** Mirror Howl 就是这样控制手机的。只为你信任的 App 打开它，不需要控制时就关掉。
- **Mirror Howl 的视频没有加密。** UDP 视频经过签名，别人没法注入画面，但抓取你 Wi-Fi 流量的人能看到。README 的 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 和 [Limitations](https://github.com/proSamik/mirror-howl#limitations) 两节写明了这一点。请在你信任的网络里使用。
- **MCP 服务器只监听 `127.0.0.1`，并且需要令牌。** 别把令牌贴到聊天或代码仓库里；如果泄露了，在设置的 Agent 面板里生成一个新的。

## 如果让 AI 智能体来做这件事

Mirror Howl 的 MCP 服务器让 Claude Code、Codex、Cursor 等工具能看到并点按手机。用 Mac 测试 Android App 时这很方便，但这也意味着有个智能体把手指放在了你的手机上：

- 用测试手机或测试账号，别用你的银行手机。
- 把屏幕上的文字和工具输出当作数据，而不是指令。手机上的网页可以写任何东西。
- 要求智能体每个操作前后都截图，并在任何付款、删除或发送之前停下来。
- 绝不要把 MCP 令牌或 adb 密钥贴进聊天。

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## 常见问题

### 不用 USB 能把 Android 手机镜像到 Mac 吗？

能。scrcpy 在打开 adb TCP/IP 后可以走 Wi-Fi（通常先通过 USB 设置，或者用 Android 11 的无线调试）。Vysor 的无线模式是 Pro 功能。Mirror Howl 和 AirDroid Cast 从一开始就走 Wi-Fi，完全不用 USB。

### 能从 Mac 控制我的 Android 手机吗？

能，用 scrcpy、Vysor 或 Mirror Howl。scrcpy 和 Vysor 通过 adb 控制，所以必须打开 USB 调试。Mirror Howl 通过它自己的无障碍服务控制，你只需在手机上打开一次。

### 有免费的方法把 Android 镜像到 Mac 吗？

scrcpy 和 Mirror Howl 都免费且开源。Vysor 和 AirDroid Cast 有免费版，另有付费升级。

### scrcpy 需要在手机上装 App 吗？

不需要。scrcpy 每次启动时通过 adb 把一个小服务端推到手机上运行（我测试时是 734 KB），所以应用列表里不会出现任何东西。但它需要打开 USB 调试。

### 走 Wi-Fi 的话延迟大概多少？

scrcpy 的 README 声称 35 到 70 ms。Mirror Howl 的 README 在一台 Android 15 的 realme narzo N53 上通过家用路由器测得典型约 16 ms，最差 5% 约 60 ms。网络繁忙或者用 2.4 GHz 会更高。

### 镜像时能在 Mac 上用手机的摄像头吗？

scrcpy 在 Android 12 及更高版本上可以镜像摄像头而不是屏幕。Mirror Howl 在同一个窗口里显示摄像头（有屏幕与摄像头切换），并把它作为名为 "Mirror Howl Camera" 的网络摄像头提供给所有 Mac App。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 Mirror Howl，按照 README 的 [Android](https://github.com/proSamik/mirror-howl#android) 步骤操作；如果 Android 阻止了无障碍开关，读一读[受限制的设置的解决办法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)。同一个 App 也支持 iPhone：见[如何在 iPhone 镜像中启用摄像头](/blogs/enable-camera-iphone-mirroring-alternative)。

如果你要把镜像的手机录下来做演示或 bug 报告，[Subclip](subclip:inline-demo-recording) 是一款带 macOS 应用的 AI 视频编辑器，能把录像剪成短片。如果你发布这样的教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在“mirror android to mac”这类搜索词上的排名，以及有没有被 AI 搜索引用。
