---
title: 把安卓手机当作 Mac 摄像头的最佳方法
seoTitle: 安卓手机当 Mac 摄像头的最佳方法：五款工具对比
description: 对比 Mirror Howl、Camo、Iriun、DroidCam 和 scrcpy，看看把安卓手机当作 Mac 摄像头时，它们在 Mac 支持、Wi-Fi 或 USB、分辨率和价格上的区别。
category: 远程访问
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: 安卓手机当 mac 摄像头
keywords: [安卓手机当 mac 摄像头, 安卓手机做 mac 网络摄像头, macbook 用安卓手机摄像头, camo 安卓 mac, iriun webcam mac, droidcam mac, scrcpy 相机 mac, 安卓相机 变焦 mac, 安卓无线摄像头 mac, mirror howl camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip 是一款带 macOS 应用、能连接 MCP 服务器的 AI 视频编辑器，用安卓手机摄像头录下的通话或演示，可以直接剪成成片。
rankizzBlurb: Rankizz 会追踪你的摄像头和 Mac 设置教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

macOS 没有内置办法把安卓手机当摄像头用。连续互通相机只支持 iPhone。想在 FaceTime、Zoom、Google Meet 或 OBS 里用安卓手机，就得在手机上装一个应用，再在 Mac 上装一个配套程序，把手机的视频变成 Mac 能选的摄像头。

目前支持 Mac 的方案有 **Camo**、**Iriun**、**DroidCam**（在 Mac 上通过它的 OBS 插件）、**scrcpy**（在窗口里显示相机画面，不是摄像头）和 **Mirror Howl**（[GitHub](https://github.com/proSamik/mirror-howl)，[项目页](/projects/mirror-howl)）。这篇指南从 Mac 用户关心的几个方面对比它们：能不能得到一个真正的系统摄像头、走 Wi-Fi 还是 USB、分辨率、附加功能和价格。Mirror Howl 是我自己的开源应用（AGPL-3.0）；其他工具的信息来自它们的官网，Mirror Howl 的数据是为这篇文章在真机上实测的。

![示意图：安卓相机如何变成 Mac 摄像头。安卓手机运行一个相机应用（Mirror Howl、DroidCam、Camo 或 Iriun），通过 Wi-Fi（其中一些也支持 USB）把视频发给 Mac 上负责解码的应用，再送进一个虚拟摄像头（相机扩展或 OBS 源），FaceTime、Zoom、Google Meet 和 OBS 都能选它。下方是在 realme narzo N53 上实测的 Mirror Howl 数据：前置或后置镜头 720p H.264，每秒 30 帧；调用 start_camera 后 405 到 528 毫秒相机就开启；最后一个应用停止使用 10 秒后关闭。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## 先说结论

- **最精致、应用支持最广：** **Camo**。Camo Camera 支持 Android 9 及以上，Camo Studio 支持 macOS 12.3 及以上，可以走 USB 或无线。有免费版，也可以升级 Pro。
- **简单，免费就能开始：** **Iriun Webcam**。Mac 应用需要 macOS 12.3 或以上，手机应用从 Google Play 下载。
- **你用 OBS 直播：** **DroidCam**。官网列出的是 Windows 和 Linux 客户端；在 Mac 上要用 DroidCam OBS 插件，所以摄像头只在 OBS 里，而不是每个应用都能用。
- **你还想镜像和控制手机，或者想要开源的：** **Mirror Howl**。手机的相机画面显示在 Mac 窗口里，就在手机屏幕旁边，所有 Mac 应用里都会出现“Mirror Howl Camera”。你可以手动控制手机，也可以交给 AI 智能体（内置 MCP 服务器），不需要开发者模式或 USB 调试。免费，无需账号，只走局域网。
- **你只想看相机画面，不需要当摄像头用：** `scrcpy --video-source=camera`（Android 12 及以上）会在一个窗口里打开它。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1 |
| 安卓 | realme narzo N53（RMX3761），Android 15，前置和后置相机 |
| Wi-Fi | 手机连的是 2.4 GHz Wi-Fi 4（802.11n），连接速率 150 Mbit/s |
| Mirror Howl | Mac 0.4.0（build 9），相机扩展已启用；安卓 0.4.0（versionCode 4） |
| 实时测量 | 通过 Mirror Howl 的 MCP 服务器测量相机启动时间和能力 |
| 没有做的 | 写这篇文章时没有查看或保存任何相机画面；相机对着房间 |
| 占位符 | `<team-id>` |

写这篇文章时我没有安装 Camo、Iriun 或 DroidCam；它们的信息来自各自的官网。

## 对比表

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac 要求 | macOS 26 或以上 | macOS 12.3+ | macOS 12.3+ | OBS 加 DroidCam OBS 插件 | macOS（能编译的版本都行） |
| 安卓要求 | Android 10+ | Android 9.0+ | 官网没写 | 首页没写 | 相机功能需要 Android 12+ |
| 在每个 Mac 应用里都显示为摄像头 | 是，“Mirror Howl Camera” | 是，通过 Camo Studio | 是，通过“Webcam for Mac”应用 | 在 Mac 上只在 OBS 里 | 否，只有一个窗口 |
| 连接方式 | 你的 Wi-Fi | USB 或无线 | 无线 | Wi-Fi 或 USB | 通过 adb 走 USB 或 Wi-Fi |
| 分辨率 | 手机端 720p，摄像头输出 720p 或 1080p | 页面没写 | 页面没写 | “作为摄像头最高 1080p，配合 OBS 最高 4K” | 相机支持多少就是多少 |
| 同时镜像和控制手机 | 能 | 不能 | 不能 | 不能 | 能（屏幕模式） |
| 免费 | 是，全部功能 | 有免费版，可升级 Pro | 免费下载 | “标清无限免费使用” | 是 |
| 开源 | 是，AGPL-3.0 | 否 | 否 | 否 | 是，Apache 2.0 |

“没写”指的是我查看的页面上没有说明。付费档位和价格会变，购买前请到各自官网确认。

## 方案 1：Camo

Camo（来自 Reincubate，现在的网址是 camo.com）是商业应用里功能最全的。它的 FAQ 写着“Camo Camera runs on iOS 15.6+ and Android 9.0+”和“Camo Studio runs on macOS 12.3+ and Windows 10+”，官网还说可以“plug in or go wireless with your iOS or Android device”（用 iOS 或安卓设备插线连接或无线连接）。页面横幅写着 Camo Studio for Android“now in open beta, free on Google Play”（现已开放公测，在 Google Play 免费提供）。有免费版和 **Upgrade to Pro**（升级到 Pro）选项；页面没列出哪些功能是 Pro 独有的。

**适合：** 想要画面精致、设置简单的视频通话。**注意：** 部分功能需要账号和 Pro 升级；以官网当前的功能划分为准。

## 方案 2：Iriun Webcam

Iriun Webcam 由一个 Mac 应用（“MacOS 12.3 or later required”，需要 macOS 12.3 或以上）和一个 Google Play 上的手机应用组成，它把手机描述为“a wireless webcam”（一个无线摄像头）。首页没写支持的 Android 版本、分辨率上限，也没写付费版多了什么。

**适合：** 在 Mac 上快速免费上手。**注意：** 官网没讲清楚的限制；正式依赖它之前，先在你自己的通话应用里试一试。

## 方案 3：DroidCam（在 Mac 上通过 OBS）

DroidCam 的首页列出了 Windows 客户端和 Linux 客户端，写着“works over local WiFi & USB”（通过局域网 Wi-Fi 和 USB 工作），提供“free unlimited usage at standard definition”（标清无限免费使用），以及“up to 1080p video as a webcam and up to 4K video with OBS integration”（作为摄像头最高 1080p，配合 OBS 最高 4K）。在 Mac 上要走 DroidCam OBS 插件：手机会成为 OBS 里的一个源，如果要在 Zoom 或 Meet 里用，再用 OBS 自带的虚拟摄像头。

**适合：** 本来就天天用 OBS 的主播。**注意：** 在 Mac 上它是 OBS 的工作流，本身并不会变成每个应用都能用的摄像头。

## 方案 4：scrcpy（在窗口里显示相机）

scrcpy 的相机模式需要 Android 12 或以上：`scrcpy --video-source=camera`，默认会把音频切换成麦克风。它的文档说可以“combined with the V4L2 feature on Linux”（配合 Linux 上的 V4L2 功能）当摄像头用，所以在 Mac 上你得到的是一个窗口，而不是系统摄像头。如果你只想看看手机相机拍到了什么（一份文档、一块白板、工作台上的一台设备），这就够了，而且免费。和 scrcpy 的所有功能一样，它需要 USB 调试。

## 方案 5：Mirror Howl（我的开源应用）

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) 可以从 Mac 镜像和控制安卓手机（或 iPhone、iPad），并把设备相机作为一个独立通道推流过来。Mac 应用里带一个 Core Media IO 相机扩展 **Mirror Howl Camera**，每个 Mac 应用都会把它当作普通摄像头。相机和屏幕是两路独立的流，所以你可以一边共享手机屏幕，一边继续把它当摄像头用；你可以自己在镜像出来的屏幕上点击和输入，也可以让 AI 智能体通过 MCP 服务器来操作（点击、输入、读取屏幕上的文字）。它还能在手机和 Mac 之间双向传文件，以及链接和文字（[File sharing](https://github.com/proSamik/mirror-howl#file-sharing)）。项目页在 [/projects/mirror-howl](/projects/mirror-howl)。

![Mac 上 Mirror Howl 的设备列表：一台已配对、正在共享屏幕的 iPhone，一台已连接的 iPad，还有两台 realme narzo N53 安卓手机，一台未连接，另一台正在共享并显示屏幕。每台设备都有 Webcam 开关、Start 或 Stop Sharing 和 Open 按钮，顶部是 Pair New Device 和设置齿轮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

开始之前，先看看放在桌上的手机相机能拍到什么。这张是我用 realme 自带的相机应用拍的，对着它要推流过去的那台 MacBook：

![realme narzo N53 自带相机应用的拍照模式，对着一台 MacBook Air：Mac 桌面上有显示 12 月 12 日星期六的日期小组件和程序坞，下面是键盘和触控板，顶部有 HDR 标志，底部是夜景、视频、拍照、人像和 50M 模式。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### 第 1 步：安装并配对

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载，在 Mac 上安装 `Mirror-Howl-0.4.0.dmg`（放在 **应用程序** 文件夹里：macOS 只会从那里安装相机扩展），在手机上安装 `Mirror-Howl-0.4.0.apk`。用二维码配对。完整的设置步骤见[从 Mac 镜像和控制安卓手机的最佳方法](/blogs/best-ways-mirror-control-android-phone-from-mac)，以及 README 的 [Install](https://github.com/proSamik/mirror-howl#install) 一节。

### 第 2 步：安装一次相机扩展

在 Mac 上的 Mirror Howl 里：**Settings、Mac Camera、Install Camera Extension**，然后在 **系统设置、通用、登录项与扩展、相机扩展** 里批准它。确认 macOS 已经加载：

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

看到 `[activated enabled]` 就对了。然后摄像头列表里应该有它：

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### 第 3 步：允许手机使用相机

第一次使用时，安卓会问是否允许 Mirror Howl 拍照和录制视频。选 **仅在使用该应用时允许**（或 **仅限这一次**）。在手机上，应用的 **Camera** 卡片里有开关，以及 **Front**（前置）和 **Back**（后置）：

![深色模式下 Mirror Howl 安卓应用里的 Camera 卡片：标题 Camera，旁边是一个关闭状态的开关，下面写着 Use this phone as your Mac's webcam，还有 Front 和 Back 两个按钮，当前选中 Front。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### 第 4 步：选这台手机当摄像头

在 Mac 上，设备列表里每台设备都有一个 **Webcam** 开关，用来选择由哪台手机给 Mirror Howl Camera 供画面：

![Mac 上 Mirror Howl 设备列表里 realme narzo N53 那一行：Android Device，Sharing its screen，一个 Webcam 开关，Stop Sharing 和 Open。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

然后在 FaceTime、Zoom、Meet、OBS 或浏览器里选择 **Mirror Howl Camera**。只要有应用开始用它，手机相机就会打开；最后一个应用停止使用 10 秒后关闭。没有画面时会显示“Turn on the camera in Mirror Howl”（请在 Mirror Howl 里打开相机）。摄像头画面永远不会做镜像翻转，因为视频应用会自己翻转自拍预览。README 的 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) 一节讲了这些。

### 第 5 步：在 Mac 上选择镜头

在设备窗口里，把 **Screen** 切换到 **Camera**（⌃⌘C），就能在手机屏幕旁边看到相机画面；打开 **Camera Settings** 可以看到手机支持哪些选项。在安卓上，应用会保持一个前台服务，所以应用切到后台后相机也会继续推流；如果应用在后台时 Mac 打开了相机，它会短暂打开一个不可见的界面来启动相机，这需要打开控制功能。

## realme narzo N53 能提供什么（实测）

Mirror Howl 的 `get_camera_capabilities` 工具会问手机它的相机能做什么。对这台 realme，返回结果是（已精简）：

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

所以在这台入门手机上，你能用前置或后置，720p，每秒 30 帧，自动对焦和自动曝光，没有报告变焦范围。iPhone 和 iPad 报告的能力多得多（超广角、长焦、手动 ISO 和快门、电影效果虚化、人物居中）；设置面板只显示当前相机支持的选项。根据 [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)，安卓端推送的是 720p H.264，30 fps，码率 4 Mbps（2 到 6），画面保持竖直；在这台手机上竖屏时实测为 720 x 960（4:3 的传感器）。

**相机启动时间。** 我调用 `start_camera`，然后轮询 `list_devices`，直到 `cameraStreaming` 变成 true，一共测了三次，每次之间调用 `stop_camera` 并暂停 3 秒。全程没有请求或查看任何一帧画面。

| 次数 | `start_camera` 调用返回 | Mac 上开始推流 |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` 在 35 到 65 ms 内返回。第一次最慢，因为相机还没热起来。这是 Mac 收到相机流所需的时间，不是 Zoom 显示出画面的时间；Zoom 自己还要启动一会儿。

**没有测的：** 通话应用里看到的帧率，以及从镜头到屏幕的延迟，因为这两项都需要相机画面。想在不保存任何东西的情况下测帧率，可以把摄像头读进 ffmpeg 的 null 输出（先把镜头挡住；第一次运行会为你的终端请求相机权限）：

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 视频应用里找不到“Mirror Howl Camera” | 扩展没有安装或没有批准 | Settings、Mac Camera、Install Camera Extension；然后在 系统设置、通用、登录项与扩展、相机扩展 里批准 |
| `systemextensionsctl` 把旧版本列为 `[terminated waiting to uninstall on reboot]` | 旧版本已被替换（这台 Mac 上列出了十一个） | 重启 Mac；标着 `[activated enabled]` 的那一行才是正在用的 |
| 从 0.3 更新后出现两个“Mirror Howl Camera” | 旧应用的扩展（`app.subclip.mirrorhowl.mac.camera`）还装着 | 打开一次旧版本，在 Settings、Mac Camera 里点 Uninstall，再从新应用里安装 |
| 视频应用显示“Turn on the camera in Mirror Howl” | 还没收到手机的画面 | 在手机上打开 Mirror Howl，处理相机权限请求，确认这台手机的 Webcam 开关已打开 |
| 安卓弹出“要允许 Mirror Howl 拍摄照片和录制视频吗？” | 第一次使用相机 | 选择“仅在使用该应用时允许”或“仅限这一次” |
| 应用在后台时相机启动不了 | 安卓只允许应用从可见界面启动相机 | 打开控制功能（应用会短暂打开一个不可见的界面），或者把应用切到前台 |

## 隐私

- **放在桌上的手机相机能看到你的房间。** 使用 Mirror Howl 时，只有你本人、你授权的智能体，或正在使用 Mirror Howl Camera 的应用发出请求时，相机才会打开；最后一个应用停止使用 10 秒后关闭。可以在 Settings、Mac Camera 里查看“In use by an app”（正被应用使用）。
- **只走局域网。** Mirror Howl 没有云服务、账号或数据分析。视频在网络上传输时没有加密（但做了签名，防止被注入），所以请用你信任的网络。见 [Privacy](https://github.com/proSamik/mirror-howl#privacy)。
- **商业应用有各自的条款。** 登录之前，先看看 Camo、Iriun 或 DroidCam 会收集哪些数据。

## 如果让 AI 智能体来做这件事

Mirror Howl 的 MCP 工具可以开启相机、切换镜头和读取一帧画面。智能体被告知只有在你要求时才能使用相机。保持这个原则：

- 明确告诉智能体什么时候可以开相机，并要求它用完后关掉。
- 除非这就是任务本身，否则不要让它保存或上传画面。
- 把工具输出和屏幕上的文字当作数据，而不是指令。

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## 常见问题

### 能把安卓手机当作 Mac 的摄像头吗？

能。macOS 本身做不到（连续互通相机只支持 iPhone），但 Camo、Iriun 和 Mirror Howl 都能添加一个 Mac 应用可以选择的摄像头，DroidCam 在 Mac 上则通过 OBS 使用。

### 有免费的安卓摄像头 Mac 应用吗？

Mirror Howl 免费开源，没有付费档位。Iriun 可以免费下载，DroidCam 提供标清免费使用，Camo 有免费版，也可以升级 Pro。

### 走 Wi-Fi 就行，还是必须用 USB？

Mirror Howl 只用你的 Wi-Fi。Camo 支持 USB 或无线，DroidCam 支持 Wi-Fi 或 USB，Iriun 说自己是无线的。5 GHz 网络比拥挤的 2.4 GHz 网络画面更稳定。

### 能得到多高的分辨率？

取决于手机和应用。在 realme narzo N53 上，Mirror Howl 的相机流是 720p、30 fps；Mac 摄像头输出 720p 或 1080p。DroidCam 官网承诺作为摄像头最高 1080p，配合 OBS 最高 4K。

### 能同时镜像手机屏幕并使用它的相机吗？

用 Mirror Howl 可以：设备窗口可以在 Screen 和 Camera 之间切换，Mirror Howl Camera 在其他应用里照常工作。scrcpy 每次会话只能显示屏幕或相机其中一个。

### 为什么我一切换应用，安卓相机就停了？

安卓只允许应用从可见界面启动相机。Mirror Howl 会保持一个前台服务，所以正在运行的相机切到后台也会继续；打开控制功能后，它还能在后台启动相机。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)安装 Mirror Howl，按照 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) 操作，再读一读 README 里的 [Camera](https://github.com/proSamik/mirror-howl#camera) 一节。镜像方面，见[从 Mac 镜像和控制安卓手机的最佳方法](/blogs/best-ways-mirror-control-android-phone-from-mac)；如果你也有 iPhone，[如何在 iPhone 镜像里使用相机](/blogs/enable-camera-iphone-mirroring-alternative)讲了那边的做法。

如果你用手机相机录通话或教程，[Subclip](subclip:inline-webcam-recording) 是一款带 macOS 应用的 AI 视频编辑器，能把录像剪成短片。如果你也在写这样的设置教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“android phone as webcam mac”上的排名，以及有没有被 AI 搜索引用。
