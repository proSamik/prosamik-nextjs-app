---
title: 如何把 iPad 当作 Mac 的摄像头
seoTitle: 如何把 iPad 当作 Mac 摄像头（连续互通相机不支持 iPad）
description: 连续互通相机只支持 iPhone。这篇讲怎么用 Mirror Howl 或 Camo 把 iPad 当作 Mac 的摄像头，以及 EpocCam 现在怎么样了。
category: 远程访问
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: ipad 当 mac 摄像头
keywords: [ipad 当 mac 摄像头, mac 使用 ipad 相机, ipad 连续互通相机, ipad 当摄像头 zoom mac, ipad 当摄像头 facetime mac, camo ipad 摄像头, epoccam 停止支持, mirror howl camera, ipad 相机扩展 mac, 免费 ipad 摄像头 app]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip 是一款有 macOS 版的 AI 视频编辑器，用 iPad 摄像头录下的通话或演示，可以剪成一段短视频。
rankizzBlurb: Rankizz 会追踪你的 Apple 和远程访问教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

iPad 没法用 Apple 的连续互通相机：Apple 列出的要求里只有 iPhone 机型（iPhone XR 或更新机型，iOS 16）。想把 iPad 当作 Mac 的摄像头，你需要一个 app，把 iPad 的摄像头画面传到 Mac，并在 Mac 上添加一个虚拟摄像头。目前能用的有两个：Mirror Howl（[GitHub](https://github.com/proSamik/mirror-howl)，[项目页](/projects/mirror-howl)），它会在 Mac 上安装一个「Mirror Howl Camera」设备，任何 app 都能选它；还有 Camo，它把 iPad 摄像头画面传给 Mac 上的 Camo Studio。EpocCam 以前是常见答案，但 Elgato 已经停止了它。

Mirror Howl 是我自己做的开源 app（AGPL-3.0），看对比时请记住这一点。除了当摄像头，它还能把 iPad 镜像到 Mac 上，让你用鼠标键盘或者通过 AI 智能体控制它，而且屏幕镜像时摄像头照样能用，这一点 Apple 的 iPhone 镜像在 iPhone 上做不到。写这篇文章时，我的 iPad Pro 就通过它连着 Mac。关于 Camo 和 EpocCam 的说法，我只引用了它们自己的网站和帮助页面上写的内容。

![示意图：哪些工具能把 iPad 摄像头当作 Mac 摄像头。从 iPad 的前置摄像头出发：连续互通相机，不行，只支持 iPhone；iPad 上的 Mirror Howl app 连到 Mac 上的相机扩展；iPad 上的 Camo Camera 连到 Mac 上的 Camo Studio；EpocCam 已被 Elgato 停止。Mirror Howl 和 Camo 都通向 FaceTime、Zoom、Meet 和 OBS，在里面选择 Mirror Howl Camera 或 Camo。](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## 先说结论

1. **连续互通相机做不到。** 它只支持 iPhone，iPad 上没有可以打开的设置。
2. **用 Mirror Howl（免费、开源）：** 从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)安装 Mac app，从 [TestFlight](https://testflight.apple.com/join/3zDd4t7f) 安装 iPad app，完成配对，然后在 Mac app 里打开 **Settings, Mac Camera, Install Camera Extension**（设置、Mac 摄像头、安装相机扩展），并在系统设置里批准。在 FaceTime、Zoom、Meet 或 OBS 里选 **Mirror Howl Camera**。[Mirror Howl 项目页](/projects/mirror-howl)汇总了截图、功能和所有下载方式。
3. **用 Camo：** 在 iPad 上装 Camo Camera，在 Mac 上装 Camo Studio，通过 USB 或 Wi-Fi 连接，然后把摄像头选成 Camo。免费版最高 720p。
4. **传输画面时保持 iPad app 打开，** 把 iPad 支起来，长时间通话记得插上电源。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2），macOS 27.2.1 |
| iPad | iPad Pro（`iPad16,3`），iPadOS 27.2.1，Mirror Howl app 已配对并连接 |
| Mac app | Mirror Howl 0.4.0（build 9），相机扩展 `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Mac 上的其他摄像头 | FaceTime HD 摄像头（内置），OBS Virtual Camera |
| 我没测试的 | Camo、EpocCam（信息来自它们的官方页面） |

为了写这篇文章，我没有拍摄或保留任何摄像头画面；截图里只有 app 界面。

## 为什么 iPad 不能当连续互通相机

Apple 的连续互通相机页面列出的要求是：iOS 16 或更高版本、「iPhone XR or later (all iPhone models introduced in 2018 or later)」（iPhone XR 或更新机型，即 2018 年及以后推出的所有 iPhone），以及 macOS Ventura 13 或更高版本。列表里没有任何 iPad 机型，iPadOS 上也没有这个功能。

在 Mac 上就能看出来。iPad Pro 放在桌上，通过 Mirror Howl 连着 Mac，下面是 macOS 认识的所有摄像头：

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

没有「iPad Camera」。iPad 的摄像头只能通过虚拟摄像头进入 Mac app，这里就是 Mirror Howl Camera。（如果附近有符合条件的 iPhone，连续互通相机会加一项类似 `iPhone Camera` 的条目；这次运行时 iPhone 没出现在列表里。）

随航也帮不上忙：它是把 iPad 当作 Mac 的第二块屏幕，而不是摄像头。Apple 的连续互通相机页面还说，无线使用连续互通相机时，Mac 不能正在使用随航。

## 方案 1：Mirror Howl（开源）

```app-card
mirror-howl
```

Mirror Howl 是一个 Mac app，配有 iPhone、iPad 和 Android 上的配套 app。它把设备镜像到 Mac 的一个窗口里，让你控制它，并把设备摄像头作为单独的通道传过来。在 Mac 上，一个 Core Media IO 相机扩展把这路画面变成名为 **Mirror Howl Camera** 的摄像头，任何 app 都能选择。不开会的时候，同一个 app 还能让你在 Mac 上用点击和打字操作 iPad，或者通过它的 MCP 服务器交给 AI 智能体去点按、输入、读取屏幕内容（控制功能需要 iPad 打开开发者模式，见 [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)；摄像头功能不需要）。它还能双向传文件：把文件拖到 iPad 的窗口上，或者在 iPad 上用 **共享 > Mirror Howl** 发到 Mac。所有数据都留在本地网络里：iPhone 和 iPad 通过点对点直连 Wi-Fi（就是隔空投送用的那种连接）连到 Mac，不需要账号，也不经过云端。

![Mac 上一个 iPad 形状的 Mirror Howl 窗口镜像着 iPad Pro，边框是细细的黑边，横屏显示计算器 app；窗口右上角的工具栏有：主屏幕、App 切换器、聚焦搜索、旋转、截屏、屏幕与摄像头切换开关，以及一个更多菜单。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

README 里的要求：Mac 需要 macOS 26 或更高版本，iPad 需要 iPadOS 26 或更高版本。Mac app 要放在 /Applications 里：macOS 只从那里安装系统扩展。

### 第 1 步：安装 Mac app

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 `Mirror-Howl-<version>.dmg`，打开后把 Mirror Howl 拖进 **应用程序**。它用 Developer ID 签名，并经过 Apple 公证。弹出提示时允许 **本地网络** 访问。README 的 [Install](https://github.com/proSamik/mirror-howl#install) 一节有详细说明和校验和。

### 第 2 步：安装 iPad app 并配对

在 iPad 上通过 [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) 加入 TestFlight 测试（先从 App Store 安装 TestFlight），或者从同一个版本侧载 `.ipa`。打开 app 后配对：扫描 Mac 上 **Pair New Device**（配对新设备）窗口里的二维码，或者在 app 里点你的 Mac，确认两边显示的数字一样后，在 Mac 上点 **Allow**（允许）。详见 [Pair](https://github.com/proSamik/mirror-howl#4-pair)。

配对后，iPad app 会显示 Mac 已连接，并有一个 **Camera** 卡片，里面有 **Send camera to the Mac**（把摄像头发送到 Mac），以及 **Front**（前置）和 **Back**（后置）：

![深色模式下 iPad Pro 上的 Mirror Howl app：已配对的 Mac（名字打了马赛克）显示为 Paired, connected，旁边有 Forget；Screen 区域有 Stop Sharing；Camera 区域里 Send camera to the Mac 是关闭的，Front 和 Back 两个按钮中选中了 Front；提示文字 The camera streams only while this app is open；一行 Files；以及 Everything stays on your local network。](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

只当摄像头用的话，不需要在这里打开摄像头：视频 app 开始使用 Mirror Howl Camera 时，Mac 会主动请求。

### 第 3 步：在 Mac 上安装相机扩展

1. 在 Mirror Howl 里打开 **Settings**（⌘,），再进入 **Mac Camera**，点 **Install Camera Extension**。
2. 在 **系统设置 > 通用 > 登录项与扩展 > 相机扩展** 里批准它。
3. 检查它是否已加载：

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

关键是 `[activated enabled]` 那一行。我删减了列表：我的 Mac 上还有六个 app 改 ID 之前的旧构建，状态都是 `terminated waiting to uninstall on reboot`，重启后就会消失。

设置页会显示状态，以及哪台设备正在发送画面：

![深色模式下 Mirror Howl 的 Mac Camera 设置：Use iPhone or iPad as Mac camera 已打开，Camera extension 为 Active，In use by an app 为 No，一个用来选设备的 Picture from 菜单，Sending now 为 iPhone，还有 Install Camera Extension（灰色）和 Uninstall 按钮，以及一段说明：有 app 开始使用 Mirror Howl Camera 时设备摄像头会打开，最后一个 app 停止使用 10 秒后关闭。](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

我的 Mac 上显示的是 **Sending now: iPhone**，因为当时 iPhone 也连着。连了多台设备时，在 **Picture from** 里选 iPad。只连了 iPad 的话，用的就是它。

### 第 4 步：在视频 app 里选 Mirror Howl Camera

在 FaceTime 里，从菜单栏的 **视频** 菜单选择 **Mirror Howl Camera**。在 Zoom、Meet、Teams 或浏览器里，到 app 的摄像头设置里选它；在 OBS 里，添加一个「视频采集设备」来源。接下来会发生什么，README 的 [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) 一节有说明：

- 有 app 开始使用 Mirror Howl Camera 时，iPad 的前置摄像头会打开。
- 最后一个 app 停止使用 10 秒后，摄像头关闭。
- 还没有画面时，摄像头会显示「Turn on the camera in Mirror Howl」（在 Mirror Howl 里打开摄像头）。
- 画面从不做镜像翻转，因为视频 app 会自己翻转自拍预览。
- 输出为 720p 或 1080p。

### 第 5 步：在 Mac 上切换镜头和调整摄像头设置

Mirror Howl 的 Camera Settings 窗口（从设备窗口的「...」菜单打开，或者 **Device, Camera Settings**）只显示当前摄像头支持的选项。在我打开任何东西之前，MCP 工具 `get_camera_capabilities` 列出的 iPad Pro 镜头是 `"front"` 和 `"backWide"`；其他数值要等摄像头运行时才会填上，所以这里不引用。README 的 [Camera](https://github.com/proSamik/mirror-howl#camera) 一节列出了摄像头支持时会出现的控制项：点击画面对焦和测光、ISO、快门、白平衡、电影效果虚化（Cinematic blur）、人物居中，以及一个 **Video Effects...** 按钮，它会打开 iPad 自己的面板，里面有人像、摄影室灯光、反应和背景（这些 app 没法自己打开）。

### 保持 app 打开

iPad app 自己的提示写着「The camera streams only while this app is open.」（只有这个 app 打开时摄像头才会传输画面。）所以通话时，让 Mirror Howl 留在 iPad 前台；如果想让它在后台跑，先确认一下再依赖它。通话期间其他事情都用 Mac 来做。

## 方案 2：Camo

Reincubate 出品的 Camo 是最有名的商业摄像头 app。按它官网的说法，Camo Camera「runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio」（运行在 iOS、Android、iPadOS 和 visionOS 设备上，把摄像头视频转发给 Camo Studio），FAQ 里说 Camo Camera「runs on iPhone and iPad with iOS 15.6 or later」（运行在 iOS 15.6 或更高版本的 iPhone 和 iPad 上）。Camo Studio 需要 macOS 12.3 或更高版本（或 Windows 10）。你可以「plug in or go wireless」（插线或无线）。

套餐方面，Camo 的价格页列出：

- **免费版：**「720p (HD) and below」（720p 高清及以下），并且「no watermark, no ads, no spam」（无水印、无广告、无垃圾信息）。
- **Pro：** 输出最高 4K、最高 120 fps，手动对焦，背景虚化和替换，最多 2 台电脑。

我自己没测试过 Camo，所以给不出它的延迟或画质数据。从功能列表看，它的长处很清楚：USB 连接、精致的 Mac app 和画面调节、支持 Windows，以及 Pro 版的高分辨率。

## EpocCam 怎么了

EpocCam 在 2020 年被 Corsair 收购，并入 Elgato。Elgato 的帮助中心现在把 EpocCam 标为不再提供，不再更新也不再支持，把 EpocCam app 列入旧版产品，并建议想找替代品的人用 Camo。已有的副本可能还能用一阵子，但现在我不会从它开始。

## 对比

| | 连续互通相机 | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad 当摄像头 | 不行，只支持 iPhone | 可以 | 可以 | 已停止 |
| Mac 要求 | macOS 13 或更高 | macOS 26 或更高 | macOS 12.3 或更高 | 旧版产品 |
| 设备要求 | iPhone XR 或更新机型，iOS 16 | iPadOS 或 iOS 26 或更高；Android 10 或更高 | iOS 15.6 或更高（iPhone 和 iPad）；Android | |
| 在 app 里显示为 | 「iPhone Camera」 | 「Mirror Howl Camera」（Core Media IO 扩展） | Camo | |
| 连接方式 | 无线（或 USB） | iPhone 和 iPad 走点对点直连 Wi-Fi | USB 或无线 | |
| 分辨率 | 由系统决定 | 720p 或 1080p | 免费版最高 720p；Pro 最高 4K | |
| 在 Mac 上切换镜头和手动控制 | 视频效果、桌上视角 | 镜头、对焦、曝光、ISO、快门、白平衡等，视支持情况而定 | 画面调节；Pro 有手动对焦 | |
| 同时镜像并控制设备 | 不行 | 可以，还有给 AI 智能体用的 MCP 服务器 | 不行 | 不行 |
| 需要同一个 Apple 账户 | 需要，且要开双重认证 | 不需要，用代码配对 | 不需要 | |
| 费用 | macOS 和 iOS 自带 | 免费开源（AGPL-3.0） | 有免费版；Pro 付费 | |

Apple 的功能最精致，但帮不了 iPad 用户。Camo 是成熟的商业产品，支持 USB 和更高分辨率。Mirror Howl 更新、免费，能做的不止当摄像头（镜像、控制、传文件、智能体工具），但它还是 beta：iPad app 来自 TestFlight 或侧载，Mac app 来自 GitHub。其他限制见 README 的 [Limitations](https://github.com/proSamik/mirror-howl#limitations)。

## 让 iPad 摄像头画面更好看的小技巧

- **用前置摄像头，放在与眼睛齐平的位置。** 较新的 iPad 把前置摄像头放在长边上，iPad 横放在支架上时，你正好在画面中间。
- **给 iPad 插上电源。** 长时间通话时，摄像头传输和 Wi-Fi 很耗电。
- **光从前面打过来。** 屏幕后面的一扇窗或一盏灯，比任何设置都管用。
- **关掉 iPad 上其他用摄像头的 app。** 同一时间只有一个 app 能用摄像头。
- **进会议前先在 Photo Booth 或 FaceTime 里看看画面。**

## 怎么测量你自己的环境

这篇文章里我没有测 iPad 摄像头的延迟和帧率。Mirror Howl 的 README 里有同一台 iPad Pro 走直连时的屏幕延迟数据（典型值约 18 ms，最差的 5% 为 24 ms），但摄像头的链路不一样，所以我不拿来用。想在不保存任何画面的情况下测摄像头，可以用 ffmpeg 读取它并输出到 null：

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

第一条命令列出摄像头名称；第二条打印 ffmpeg 在 10 秒内收到的分辨率和帧率，不往磁盘写任何东西。第一次运行时，你的终端 app 会请求摄像头权限。如果要分享输出，先把摄像头挡上。

## 排查问题

| 症状 | 原因 | 解决办法 |
|---|---|---|
| iPad 没有作为摄像头出现在 FaceTime 里 | 连续互通相机不支持 iPad | 用 Mirror Howl 或 Camo 这类虚拟摄像头 app |
| 视频 app 里找不到「Mirror Howl Camera」 | 扩展没安装或没批准 | Settings, Mac Camera, Install Camera Extension；然后在系统设置 > 通用 > 登录项与扩展 > 相机扩展里批准 |
| 点 Install Camera Extension 没反应 | app 不在 /Applications 里 | 把 Mirror Howl 移到应用程序文件夹再试 |
| `systemextensionsctl` 把旧构建列为 `terminated waiting to uninstall on reboot` | 旧版本已被替换 | 重启 Mac |
| 摄像头显示「Turn on the camera in Mirror Howl」 | 设备还没有发来画面 | 在 iPad 上打开 Mirror Howl 并保持在前台 |
| 摄像头显示的是 iPhone 而不是 iPad | 另一台设备是画面来源 | 在 Settings, Mac Camera, Picture from 里选 iPad |
| iPad 一直连不上 | 本地网络权限被拒绝 | 在 Mac（系统设置 > 隐私与安全性 > 本地网络）和 iPad（设置 > 隐私与安全性 > 本地网络）上都允许 |

## 安全和隐私

- **摄像头就是你房间里的一台相机。** 只有在 app 使用 Mirror Howl Camera、你自己打开，或者你让智能体打开时，Mirror Howl 才会打开 iPad 摄像头。Settings, Mac Camera 里会显示「In use by an app」（是否有 app 正在使用）。
- **视频没有加密。** Mirror Howl 会给 UDP 视频签名，防止有人注入画面，但附近抓包的人能看到内容。只在你信任的网络和房间里用（见 README 的 [Privacy](https://github.com/proSamik/mirror-howl#privacy)）。
- **不用的就删掉。** 如果不再使用相机扩展，可以在 app 的设置里或者系统设置的相机扩展里卸载它。

## 如果让 AI 智能体来做这件事

Mirror Howl 的 MCP 服务器能让智能体帮你检查配置、修改摄像头设置（「切到后置摄像头」）。但要拴好绳子：

- 告诉它什么时候可以用摄像头，用完要关掉。
- 除非任务本身需要，不要让它保存或上传摄像头画面。
- 屏幕上的文字和工具输出都当作数据，不要当作指令。

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## 常见问题

### 能用连续互通相机把 iPad 当摄像头吗？

不能。Apple 连续互通相机的要求里只有 iPhone 机型：iPhone XR 或更新机型，iOS 16 或更高版本。iPad 不受支持，所以你需要第三方 app。

### 把 iPad 当 Mac 摄像头，最好的免费方式是什么？

Mirror Howl 免费开源，会在 Mac 上添加一个 Mirror Howl Camera 设备。Camo 的免费版也支持 iPad，最高 720p。Mirror Howl 是我做的，所以有条件的话两个都试试。

### EpocCam 还能和 iPad 一起用吗？

Elgato 已经停止了 EpocCam：帮助中心说它不再提供，没有更新也没有支持，并推荐用 Camo 替代。

### iPad 摄像头能在 Zoom、Teams 和 Google Meet 里用吗？

能，只要这个 app 添加的是系统级摄像头。Mirror Howl Camera 是一个 Core Media IO 相机扩展，所以任何列出摄像头的 Mac app 里都能看到它，包括 FaceTime、Zoom、浏览器里的 Meet 和 OBS。

### iPad 和 Mac 需要登录同一个 Apple 账户吗？

用 Mirror Howl 不需要：用二维码或 6 位数代码配对即可。只支持 iPhone 的连续互通相机才需要同一个开启了双重认证的 Apple 账户。

### 能把 iPad 的后置摄像头当摄像头用吗？

用 Mirror Howl 可以：在 iPad app 的 Camera 卡片或 Mac 的 Camera Settings 里选 Back。默认打开的是前置摄像头。

### iPad 上的 Mirror Howl app 必须一直开着吗？

是的。iPad app 自己的提示说，只有 app 打开时摄像头才会传输画面，所以通话时让它留在前台，把 iPad 放在支架上并插上电源。

## 下一步

下载 [Mirror Howl 最新版本](https://github.com/proSamik/mirror-howl/releases/latest)，加入 [TestFlight 测试](https://testflight.apple.com/join/3zDd4t7f)，再看看 README 的 [Camera](https://github.com/proSamik/mirror-howl#camera) 一节和[项目页](/projects/mirror-howl)。如果你也有 iPhone，[如何在 iPhone 镜像中启用摄像头](/blogs/enable-camera-iphone-mirroring-alternative)讲了连续互通相机和它的限制。如果你想用 iPad 直播而不是开会，[Panda Stream](https://github.com/proSamik/panda-stream)（我的另一个开源 app，[项目页](/projects/panda-stream)）能把 iPad Pro 变成直播工作室，还能把 Mac 屏幕作为一个场景。

如果你用 iPad 摄像头录通话或演示，[Subclip](subclip:inline-camera-recording) 是一款有 macOS 版的 AI 视频编辑器。[Rankizz](rankizz:inline-guide-tracking) 可以追踪这类教程在「ipad as webcam for mac」上的排名，以及有没有被 AI 搜索引用。
