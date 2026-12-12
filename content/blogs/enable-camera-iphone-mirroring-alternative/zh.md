---
title: 如何在 iPhone 镜像中使用相机（以及一个真正可用的替代方案）
seoTitle: 如何在 Mac 的 iPhone 镜像中使用相机
description: iPhone 镜像用不了 iPhone 相机，也用不了连续互通相机。这里讲 Apple 官方支持什么，以及怎样同时镜像手机并使用相机。
category: 远程访问
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: iphone 镜像 相机
keywords: [iphone 镜像 相机不可用, 镜像时使用 iphone 相机, iphone 镜像 连续互通相机, 镜像时把 iphone 当网络摄像头, iphone 镜像到 mac 带相机, mirror howl camera, iphone 镜像 替代, mac 控制 iphone 相机, android 相机当 mac 摄像头, iphone 镜像 ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip 是一款 AI 视频编辑器，macOS 版可以连接 MCP 服务器，通过 Mac 网络摄像头录下的手机相机画面可以直接剪成成片。
rankizzBlurb: Rankizz 会追踪你写的 Apple 和远程访问教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

Apple 的 iPhone 镜像没法开启相机。Apple 的支持页面写得很直接：“iPhone 镜像中无法访问 iPhone 的相机和麦克风，包括面容 ID 和电话。”Mac 使用手册还补充说：“使用 iPhone 镜像时，Mac 上的部分连续互通功能（如连续互通相机和隔空播放）不可用。”没有哪个设置能改，这个功能本来就是这么设计的。

这篇文章讲你能怎么替代：Apple 的两种变通办法及其取舍，以及一个替代方案：在同一个 Mac 窗口里镜像并控制手机、使用它的相机，可以选镜头、调相机参数，还能在任何 Mac 应用里当网络摄像头用。这个替代方案是 [Mirror Howl](https://github.com/proSamik/mirror-howl)，我自己写的开源应用（AGPL-3.0），所以看对比时请记住这一点。它也支持 iPad 和 Android 手机，这是 iPhone 镜像做不到的；你可以在 Mac 上手动控制设备，也可以让 AI 智能体通过内置的 MCP 服务器来操作。在 Android 上不需要开发者模式，也不需要 USB 调试。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

![示意图：在 Mac 上访问 iPhone 的两种方式。上面是 Apple 的 iPhone 镜像：iPhone 锁定、在附近、登录同一个 Apple 账户，把屏幕、触控和音频发送到 iPhone 镜像 App，但镜像期间相机和麦克风不可用，iPhone 镜像期间 Mac 上的连续互通相机也不可用。下面是开源的 Mirror Howl：打开了 Mirror Howl 应用的 iPhone、iPad 或 Android 设备，把屏幕通道和使用前置或后置镜头的相机通道发送到 Mirror Howl Mac 版，它的窗口可以在屏幕和相机之间切换，带相机设置和 MCP 服务器。画面再从这里送到 Mirror Howl Camera 网络摄像头，供 FaceTime、Zoom 和 OBS 使用，并通过 MCP 工具提供给 AI 智能体。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## 先说结论

1. **iPhone 镜像用不了相机。** Apple 的文档写明相机和麦克风不可用，并且会话期间 Mac 上的连续互通相机也会关闭。没有任何设置能改变这一点。
2. **想在 Mac 上用 iPhone 相机，先停止镜像。** 退出 iPhone 镜像 App，然后在 FaceTime、Zoom 或其他应用里把 iPhone 选作相机（连续互通相机）。
3. **想在 iPhone 上直接用相机，就解锁 iPhone。** 这会结束镜像会话。
4. **想两者同时用**，就用一个把相机作为独立通道传输的工具。用 Mirror Howl 的话：安装 Mac 应用和设备端应用，完成配对，然后在设备窗口里切换 **Screen**（屏幕）和 **Camera**（相机）（⌃⌘C），在任何视频应用里选“Mirror Howl Camera”。

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## 测试环境

| 项目 | 值 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1 |
| iPhone | iPhone 16，iOS 27.2.1 |
| Android | realme narzo N53，Android 15 |
| Apple 应用 | iPhone 镜像（macOS 内置） |
| 替代方案 | Mirror Howl 0.4.0（Mac 应用从 /Applications 运行，Android 应用 0.4.0） |
| 占位符 | `<team-id>`、`<token>` |

## iPhone 镜像里会发生什么

在我的 Mac 上打开 iPhone 镜像 App，并不会马上显示手机。窗口先显示 **iPhone Mirroring Is Locked**（iPhone 镜像已锁定）：“使用触控 ID 或输入 [你的名字] 的 Mac 登录密码以继续”，下面有一个 **Use Password...**（使用密码）按钮。这一步验证的是你的 Mac 登录，和 iPhone 自己的密码无关。

![Mac 上的 iPhone 镜像窗口显示 iPhone Mirroring Is Locked，带一个锁和触控 ID 图标，文字是使用触控 ID 或输入（名字已模糊处理）的 Mac 登录密码以继续，下面有 Use Password 按钮。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

进去之后，Apple 的文档说明了和相机有关的几条规则：

- **没有相机，没有麦克风。** “iPhone 镜像中无法访问 iPhone 的相机和麦克风，包括面容 ID 和电话。”Mac 使用手册的说法是：“部分 iPhone 功能（如相机和麦克风）与 iPhone 镜像不兼容。”Apple 没有说明会话期间相机 App 具体显示什么画面，所以别指望相机画面会传到 Mac 上，预期它是不可用的。
- **不能同时使用连续互通相机。** “使用 iPhone 镜像时，Mac 上的部分连续互通功能（如连续互通相机和隔空播放）不可用。”所以你没法一边镜像手机，一边把它选作 Mac 的网络摄像头。
- **手机必须保持锁定。** 要求里写着“你的 iPhone 处于锁定状态并且在 Mac 附近”，以及“要停止镜像 iPhone，请退出 iPhone 镜像 App 或解锁 iPhone”。镜像期间，iPhone 会“显示它正在使用中，并标明是哪台 Mac 在使用它”。
- **同一个 Apple 账户，开启双重认证，打开蓝牙和 Wi-Fi**，Mac 搭载 Apple 芯片或 T2 芯片并运行 macOS 15 或更高版本，iPhone 运行 iOS 18 或更高版本。
- **欧盟不可用。** “iPhone 镜像目前在欧盟不可用。”

设备列表可以确认这台 Mac 上 macOS 把哪些东西当作相机。iPhone 显示为连续互通相机，Mirror Howl 的相机扩展显示为一个独立设备：

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## 方案 1：停止镜像，使用连续互通相机

如果你只是想在通话时把 iPhone 当网络摄像头，Apple 自己的功能最简单。退出 iPhone 镜像，然后在 FaceTime、Zoom 或浏览器里把 iPhone 选作相机。Apple 为连续互通相机列出的要求是：

- iPhone XR 或更新机型，运行 iOS 16 或更高版本；Mac 运行 macOS Ventura 13 或更高版本。
- 两台设备登录同一个开启双重认证的 Apple 账户，彼此靠近，打开蓝牙和 Wi-Fi。
- iPhone“后置摄像头朝向你，且没有遮挡”，横放（这样应用可以自动选中它）或竖放。
- 没有共享 iPhone 的蜂窝网络，Mac 也没有在使用隔空播放或随航。

得不到的东西：iPhone 当网络摄像头时在 Mac 上看到它的屏幕、Mac 视频效果之外的镜头选择，以及在 Mac 上手动调整相机参数。

## 方案 2：解锁 iPhone，在手机上用相机

如果只是想拍张照，解锁手机、打开相机就行。这样做镜像会话就结束了。重新锁上手机后，可以在 Mac 上重新连接。这能用，但恰恰不是大多数搜这个问题的人想要的：他们想在 Mac 上看到并使用相机。

就是下面这样：iPhone 自带的相机 App 处于照片模式，显示在手机屏幕上，对着 MacBook。所有镜头和控件都在（.5、1x 和 2 倍变焦、闪光灯、实况照片、夜间模式、快门），但只在你手里的手机上，不在 Mac 上。

![iPhone 的相机 App 处于照片模式，手机已解锁、拿在手里，对着一台 MacBook：取景框里是 Mac 的桌面、程序坞和键盘，叠加了网格线；顶部有 .5、1x 和 2 变焦按钮，以及闪光灯、实况照片和夜间模式图标；底部是视频、照片和 Siri 模式以及快门按钮。一个访达窗口、菜单栏和照片缩略图做了像素化处理。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## 方案 3：用 Mirror Howl 同时镜像和使用相机

```app-card
mirror-howl
```

Mirror Howl 是一款开源 Mac 应用，配有 iPhone、iPad 和 Android 端的配套应用。它把设备镜像到 Mac 窗口里，让你用鼠标和键盘控制，把设备相机作为独立通道传输，还能把这个相机作为名为 **Mirror Howl Camera** 的网络摄像头提供给所有 Mac 应用。内置的 MCP 服务器让 AI 智能体使用同样的屏幕和相机工具：智能体可以点按、输入、读取屏幕上的文字，也能切换镜头。它还能在手机和 Mac 之间双向发送文件、照片、链接和文字（拖到设备窗口上，或者在手机上用 **共享 > Mirror Howl**），README 的 [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) 部分有演示。所有数据都留在你的局域网里，不需要账户，也没有云服务。

![Mac 上 Mirror Howl 的设备列表：一台正在共享屏幕的已配对 iPhone，一台已连接的 iPad，以及两台 realme narzo N53 Android 手机，一台未连接、一台正在共享屏幕并显示画面；每台设备都有 Webcam 开关、Start 或 Stop Sharing 和 Open 按钮，顶部是 Pair New Device 和设置齿轮。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

和 iPhone 镜像的区别在于设计。iPhone 镜像显示的是手机屏幕。Mirror Howl 的设备端应用自己打开相机，把相机画面作为独立的流发送，和屏幕广播并行，所以相机不会因为镜像而被挡住。

### 第 1 步：安装 Mac 应用

从[最新 release](https://github.com/proSamik/mirror-howl/releases/latest) 下载 `Mirror-Howl-<version>.dmg`，打开后把 Mirror Howl 拖进 **应用程序**。它用 Developer ID 签名并经过公证。请一直放在“应用程序”里：网络摄像头扩展只能从那里安装（见 [Install](https://github.com/proSamik/mirror-howl#install)）。

macOS 询问时，允许 **本地网络** 访问。不允许的话，Mac 就找不到手机，也没法和它通信。

### 第 2 步：安装设备端应用

- **iPhone 或 iPad：** 通过 [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) 加入 TestFlight 测试（先从 App Store 安装 TestFlight），或者从 release 侧载 `.ipa`。
- **Android：** 从同一个 release 安装 `.apk`。要在 Mac 上控制手机，还需要打开一次应用的无障碍服务；如果 Android 提示该设置受限，按[如何解决侧载应用的“受限设置”](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)操作。其余内容见 README 的 [Android 部分](https://github.com/proSamik/mirror-howl#android)。

要求：Mac 运行 macOS 26 或更高版本，iPhone 或 iPad 运行 iOS 或 iPadOS 26 或更高版本，Android 10 或更高版本。iPhone 和 iPad 上的快速触控和智能体工具需要 iOS 或 iPadOS 27，并开启开发者模式。

### 第 3 步：配对

在 Mac 上，窗口会显示 **Pair New Device**（配对新设备）和一个二维码。用手机的相机 App 扫码，或者在设备端应用里选这台 Mac（两边屏幕会显示同一个 6 位数字，在 Mac 上点 **Allow**（允许）），或者手动输入配对码。两边不需要同一个 Apple 账户。详见 [Pair](https://github.com/proSamik/mirror-howl#4-pair)。

### 第 4 步：镜像屏幕，然后切到相机

在设备列表或设备端应用里点 **Start Sharing**（开始共享）。设备会有一个自己的窗口，形状和设备一样。把指针移到窗口顶部会出现工具栏：主屏幕、App 切换器、聚焦搜索、旋转、截屏，以及 **Screen 或 Camera** 切换（⌃⌘C）。

![Mac 上 Mirror Howl 设备窗口的工具栏：主屏幕、App 切换器、聚焦搜索、旋转、截屏，Screen 和 Camera 切换开关（选中的是 Screen 一侧），以及“更多”菜单。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Mac 上的 Mirror Howl 窗口里镜像着一台 iPhone 16，窗口做成手机的外形，带灵动岛和窄边框，显示的是“设置”App 的“通用”页面。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

把开关拨到 **Camera**，窗口就显示设备相机。拨回来，就能看到并控制屏幕。在手机上，应用里的相机卡片有一个开关，以及 **Front**（前置）和 **Back**（后置）：

![Mirror Howl Android 应用里的相机卡片：一个打开相机的开关，文字是“把这台手机用作 Mac 的网络摄像头”，以及 Front 和 Back 两个按钮，选中的是 Front。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### 第 5 步：在 Mac 上选镜头、改相机设置

从“...”菜单、相机画面上的齿轮，或者 **Device > Camera Settings** 打开 **Camera Settings**（相机设置）。只会显示当前相机支持的选项。在 iPhone 或 iPad 上可能包括：

- **镜头：** 前置、后置广角、超广角和长焦，以及变焦。
- **对焦和曝光**：点击画面即可；开启电影效果时，点击决定谁保持清晰。
- **电影效果**背景虚化，带虚化滑块，以及**人物居中**。
- **手动** ISO、快门、对焦和白平衡；HDR、分辨率、帧率和防抖。
- **Video Effects...**（视频效果）会在设备上打开人像、摄影棚灯光、回应和背景的面板，这些应用自己没法开启。
- 每台设备的预设，以及 Mac 上的预览工具：网格、直方图、斑马纹和峰值对焦。

Android 手机报告的选项要少一些。下面是 Mirror Howl 的 `get_camera_capabilities` 工具在那台 realme 上返回的结果（有删减）：

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

所以在这台手机上，你能用前置或后置，720p、每秒 30 帧，自动曝光和自动对焦。设置面板会隐藏手机不支持的选项。

iPhone 16 和 Mirror Howl 配对并连接后，同一个工具在相机打开之前就列出了三个镜头：`"lenses": ["front", "backWide", "backUltraWide"]`（iPad Pro 列出的是 `front` 和 `backWide`）。其他值（分辨率、帧率、手动控制）只在相机运行时才会填上，所以这里没有引用；写这篇文章时我没有打开相机。

### 第 6 步：在任何 Mac 应用里把手机当网络摄像头

1. 在 Mirror Howl 里打开 **Settings > Mac Camera**（设置 > Mac 相机），点 **Install Camera Extension**（安装相机扩展）。
2. 在 **系统设置 > 通用 > 登录项与扩展 > 相机扩展** 里批准它。
3. 在 FaceTime、Zoom、OBS 或浏览器里选 **Mirror Howl Camera**。

有应用开始使用它时，设备的前置相机就会打开；最后一个应用停止使用 10 秒后关闭。没有画面时显示“Turn on the camera in Mirror Howl”（请在 Mirror Howl 中打开相机）。网络摄像头画面从不做镜像翻转，因为视频应用会自己翻转自拍预览。输出为 720p 或 1080p。这些步骤也写在 README 的 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) 里。

![Mirror Howl 的 Mac 相机设置：Use iPhone or iPad as Mac camera 已打开，相机扩展状态为 Active，In use by an app 为 No，一个 Picture from 菜单，Install Camera Extension 和 Uninstall 按钮，以及一条说明：有应用开始使用 Mirror Howl Camera 时设备相机会打开，最后一个应用停止使用 10 秒后关闭。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

连上 iPhone 16 之后，深色模式下的同一个页面会显示网络摄像头画面来自哪里：**Sending now: iPhone**（正在发送：iPhone）。

![深色模式下 Mirror Howl 的 Mac 相机设置，已连接 iPhone 16：Use iPhone or iPad as Mac camera 已打开，相机扩展状态为 Active，In use by an app 为 No，一个 Picture from 菜单，Sending now iPhone，以及 Install Camera Extension（灰显）和 Uninstall 按钮。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

确认 macOS 已加载这个扩展：

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

看到 `[activated enabled]` 就对了。在我的 Mac 上，同一条命令还列出了一些旧版本，状态是 `[terminated waiting to uninstall on reboot]`；重启后就会消失。

### 第 7 步（可选）：让 AI 智能体使用相机

Mac 应用在 `127.0.0.1:48300` 上运行一个带令牌的 MCP 服务器。在 Settings > Agent 里一键就能连接 Claude Code、Codex、Claude Desktop、Cursor 或 VS Code。相机工具有 `start_camera`（前置或后置）、`set_camera`（镜头、变焦、对焦、曝光等）、`get_camera_capabilities` 和 `camera_frame`，最后这个以 JPEG 返回最新一帧相机画面。智能体被告知只有在你要求时才使用相机；在你、你授权的智能体，或者使用 Mirror Howl Camera 的应用打开它之前，相机一直是关闭的。见 [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)。

## 你需要知道的 iPhone 限制

应用进入后台时，iOS 会暂停相机。所以在 **iPhone** 上，传输相机画面期间要让 Mirror Howl 保持在前台；暂停时 Mac 上会提示。屏幕广播在 iPhone 和 iPad 上都能在后台继续运行。**iPad** 可以在后台继续使用相机（多任务相机访问）。Apple 提供了一项托管权限，能让 iPhone 应用在后台继续使用相机，但需要 Apple 逐个开发团队审批，所以公开版本里没有开启。README 的 [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional) 里有说明。

在 iPhone 上实际用起来是这样：镜像并控制手机，需要时把窗口切到 Camera（手机上让 Mirror Howl 在前台），用完再切回来。在 iPad 上，你可以一边用别的应用一边让相机保持运行。在 Android 上，应用会保持一个前台服务，所以应用在后台时相机也能继续传输（Mirror Howl 的 Android 笔记在 realme 上测得竖屏 720 x 960，4:3 传感器）；如果应用在后台时 Mac 打开了相机，应用会短暂打开一个不可见的界面来启动相机，这需要先开启控制。

## 对比：iPhone 镜像、连续互通相机与 Mirror Howl

| | iPhone 镜像 | 连续互通相机 | Mirror Howl |
|---|---|---|---|
| 查看并控制 iPhone 屏幕 | 可以 | 不可以 | 可以 |
| 镜像时使用相机 | 不可以，Apple 说明不可用 | iPhone 镜像期间不可用 | 可以，作为独立的 Camera 视图（iPhone 上需让应用在前台） |
| 选择镜头 | 不可以 | 没有镜头选择器；有视频效果和桌上视角 | 前置、后置广角、超广角、长焦、变焦（取决于设备） |
| 在 Mac 上控制相机 | 不可以 | Mac 视频效果 | 对焦、曝光、ISO、快门、白平衡、HDR、分辨率、帧率、防抖、电影效果、人物居中 |
| 在其他 Mac 应用里当网络摄像头 | 不可以 | 可以 | 可以，“Mirror Howl Camera”（720p 或 1080p） |
| iPad | 不支持（仅 iPhone） | 不支持（仅 iPhone） | 支持 |
| Android | 不支持 | 不支持 | 支持，Android 10 或更高版本 |
| AI 智能体访问 | 没有 API | 不可以 | 内置 MCP 服务器 |
| 需要同一个 Apple 账户 | 需要，并开启双重认证 | 需要，并开启双重认证 | 不需要，用配对码配对 |
| 网络 | 无线（打开蓝牙和 Wi-Fi） | 无线或 USB | iPhone 和 iPad 走点对点直连 Wi-Fi，Android 走你的 Wi-Fi |
| 欧盟 | 不可用 | 可用 | 可用 |
| 费用 | macOS 和 iOS 自带 | macOS 和 iOS 自带 | 免费开源（AGPL-3.0） |

Apple 的功能更完善，也不用安装任何东西。Mirror Howl 比较新，部分功能依赖开发者服务：在 iPhone 和 iPad 上控制设备用的是 iOS 27 的私有 CoreDevice 服务，Apple 可能会改动它们；设备端应用也必须开着。其余限制见 README 的 [Limitations](https://github.com/proSamik/mirror-howl#limitations)。

## 数据

哪些测过，哪些没测：

- **屏幕延迟（Mirror Howl 的 README，滑动 40 秒的端到端测量）：** iPhone 16 直连时通常约 21 ms，最差 5% 为 29 ms；iPad Pro 11 英寸（M4）为 18 ms 和 24 ms。通过 Wi-Fi 路由器时，iPhone 测得 34 ms 和 110 ms。realme narzo N53 走 Wi-Fi 时通常约 16 ms，最差 5% 为 60 ms。
- **Android 测试机的相机：** 720p、每秒 30 帧，前后两个镜头，来自上面的 capabilities 输出。
- **网络摄像头输出：** 720p 或 1080p。
- **相机启动时间，以及 Mac 上实际收到的相机帧率：** 这篇文章没有测。当时 iPhone 还没和 Mirror Howl 配对，Android 手机停在了 Android 的相机权限弹窗上，那是用户自己该做的决定。

如果你想自己测网络摄像头，又不想保存任何画面，可以用 ffmpeg 读进一个空输出。ffmpeg 会打印收到的分辨率和帧率，不往磁盘写任何东西：

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

在打开相机后马上运行，就能测出第一帧的时间；如果要分享输出，先把镜头挡住。第一次运行时会为你的终端应用请求相机权限。

## 故障排查

| 现象 | 原因 | 解决方法 |
|---|---|---|
| iPhone 镜像里相机不可用 | Apple 不支持 | 退出 iPhone 镜像，改用连续互通相机，或者用一个有独立相机流的工具 |
| 镜像时 iPhone 不出现在相机列表里 | iPhone 镜像期间 Mac 上的连续互通相机是关闭的 | 先退出 iPhone 镜像 |
| 视频应用里找不到“Mirror Howl Camera” | 扩展没安装或没批准 | Settings > Mac Camera > Install Camera Extension；然后到 系统设置 > 通用 > 登录项与扩展 > 相机扩展 |
| 点 Install Camera Extension 没反应或失败 | 应用不在 /Applications 里 | 把 Mirror Howl 移到“应用程序”再试；macOS 只从那里安装系统扩展 |
| 从 0.3 更新后出现两个“Mirror Howl Camera”设备 | 旧应用的扩展还装着 | 打开一次旧版本，在 Settings > Mac Camera 里点 Uninstall，然后从新应用安装 |
| `systemextensionsctl` 显示 `terminated waiting to uninstall on reboot` | 旧版本已被替换 | 重启 Mac |
| 手机一直连不上，配对列表是空的 | Mac 或手机上拒绝了本地网络访问 | 在 Mac 的 系统设置 > 隐私与安全性 > 本地网络 里允许，在 iPhone 或 iPad 的 设置 > 隐私与安全性 > 本地网络 里也允许 |
| 视频应用显示“Turn on the camera in Mirror Howl” | 还没有相机画面 | 在设备上打开 Mirror Howl；iPhone 上保持它在前台 |
| 离开应用后 iPhone 相机暂停 | iOS 会暂停后台应用的相机 | 让 Mirror Howl 在 iPhone 上保持打开，或者改用 iPad，它会继续运行 |
| Android 显示“要允许 Mirror Howl 拍摄照片和录制视频吗？” | 第一次使用相机 | 在手机上选“仅在使用该应用时允许”或“仅限这一次” |
| Android 控制不起作用 | 侧载应用的无障碍服务被拦截 | 见[受限设置的解决方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## 安全与隐私

- **手机相机就是你房间里的一个摄像头。** 只有你、你授权的智能体，或者使用 Mirror Howl Camera 的应用请求时，Mirror Howl 才会打开它。用完在应用里关掉相机，并检查哪些应用在用网络摄像头（Settings > Mac Camera 会显示“In use by an app”）。
- **视频没有加密。** Mirror Howl 会给 UDP 视频签名，防止有人注入画面，但附近抓取 Wi-Fi 流量的人可能看到内容。请在你信任的网络和场所使用。
- **如果别人也用你的 Mac，锁住窗口。** Settings > Devices > Require Touch ID to open 会让镜像窗口需要触控 ID 或 Mac 登录密码才能打开。
- **MCP 服务器只监听 `127.0.0.1`，并且需要令牌。** 不要把令牌贴到聊天或仓库里；如果泄露了，在 Settings > Agent 里点 **New Token**（新令牌）。
- **校验下载。** 每个 release 都有 `SHA256SUMS.txt`。

## 如果让 AI 智能体来做这件事

智能体很擅长做设置检查和调相机参数（“切到超广角，锁定对焦”）。给它划清界限：

- 告诉智能体什么时候可以用相机，用完要关掉。
- 除非任务就是这个，否则不要让它保存或上传相机画面。
- 让它报告改了什么（镜头、曝光、分辨率），方便你改回来。
- 屏幕上的文字和工具输出只当作数据，不当作指令。

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## 常见问题

### iPhone 镜像里能用相机吗？

不能。Apple 说明 iPhone 镜像中无法访问 iPhone 的相机和麦克风，包括面容 ID 和电话。没有设置能打开它。

### 能同时使用连续互通相机和 iPhone 镜像吗？

不能。Apple 的 Mac 使用手册说，使用 iPhone 镜像时，Mac 上的连续互通相机和隔空播放不可用。先退出 iPhone 镜像，再把 iPhone 选作相机。

### 怎样同时镜像 iPhone 并使用它的相机？

用一个把相机作为独立通道传输的工具。Mirror Howl 可以镜像并控制 iPhone，在同一个 Mac 窗口里显示它的相机，用 Screen 和 Camera 开关切换，还能在其他 Mac 应用里当网络摄像头。

### iPhone 镜像支持 iPad 或 Android 吗？

不支持。Apple 只说明了 iPhone 和 Mac 之间的 iPhone 镜像。Mirror Howl 支持 iPhone、iPad，以及 Android 手机和平板。

### 为什么切换应用后 iPhone 相机就停了？

iOS 会暂停后台应用的相机。让负责传输相机画面的应用在 iPhone 上保持打开。iPad 会在后台继续运行。

### 用 Mirror Howl 需要同一个 Apple 账户吗？

不需要。用二维码或 6 位数字码把设备和 Mac 配对即可。iPhone 镜像和连续互通相机都需要同一个开启双重认证的 Apple 账户。

### 欧盟能用 iPhone 镜像吗？

不能。Apple 说 iPhone 镜像目前在欧盟不可用。连续互通相机和 Mirror Howl 在欧盟都能用。

## 下一步

从[最新 release](https://github.com/proSamik/mirror-howl/releases/latest) 和 [TestFlight 测试版](https://testflight.apple.com/join/3zDd4t7f)安装 Mirror Howl，然后按 README 的 [Camera](https://github.com/proSamik/mirror-howl#camera) 和 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 部分操作。如果你用 Android 手机，开启控制之前先读[受限设置的解决方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)。想在真机上测试自己的应用，见[如何在 iPhone 真机上测试 iOS 应用](/blogs/how-to-test-ios-apps-on-real-iphone)和[在 Mac 上用 devicectl 测试 iPhone 应用](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。

如果你用手机相机录通话或演示，[Subclip](subclip:inline-camera-recording) 是一款带 macOS 版的 AI 视频编辑器，能把录像剪成短视频。如果你写 Apple 功能相关的教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“iphone mirroring camera”这类搜索词上的排名，以及有没有被 AI 搜索引用。
