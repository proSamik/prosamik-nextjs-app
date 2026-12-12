---
title: 不用数据线，在 Android 和 Mac 之间传文件的最佳方法
seoTitle: 在 Android 和 Mac 之间无线传文件的最佳方法
description: 对比 Mirror Howl、LocalSend、Quick Share、KDE Connect 和 Google Drive 在 Android 与 Mac 之间无线传文件的表现，附一次 200 MB 的实测。
category: 远程访问
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: android 传文件到 mac
keywords: [android 传文件到 mac, android 无线传文件到 mac, 不用数据线 android 传 mac, localsend android mac, quick share mac, quick share 隔空投送 android, kde connect mac, mac 传文件到 android, android 分享到 mac, mirror howl 文件]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip 是一款可以连接 MCP 服务器的 AI 视频编辑器，带 macOS 应用，传到 Mac 上的手机视频可以直接拿去剪。
rankizzBlurb: Rankizz 会追踪你的 Android 和 Mac 教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想不用数据线在 Android 手机和 Mac 之间传文件，有三类工具：直接通过局域网发送的 App（Mirror Howl（[GitHub](https://github.com/proSamik/mirror-howl)、[项目页](/projects/mirror-howl)）、LocalSend、KDE Connect），Google 的 Quick Share（现在在部分手机上已经能把文件交给隔空投送），以及 Google Drive 这样的云存储。本地工具最快，文件也不经过互联网；云工具可以跨网络使用，并且会留一份副本。

这篇文章先把它们做个对比，然后展示一次真实传输：用 Mirror Howl 把一个 200 MB 的随机数据文件从 Mac 发到 realme narzo N53，再发回来，全程计时并校验哈希。Mirror Howl 是我自己写的开源 App（AGPL-3.0）；其他工具的信息来自它们的官方页面。

![示意图：文件在 Android 手机和 Mac 之间走的路径。三条路径：只走局域网（Mirror Howl、LocalSend、KDE Connect）；Quick Share，在部分手机上发到隔空投送，或者用需要联网、链接有效期 24 小时的二维码；以及云端副本 Google Drive，先上传再下载。下方是 Mirror Howl 的实测结果，在 realme narzo N53 上通过 2.4 GHz Wi-Fi 4 传输 200 MiB 随机数据：Mac 到手机 104.6 秒，约 16 Mbit/s；手机到 Mac 约 74 秒，约 23 Mbit/s；哈希值一致。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## 先说结论

- **任意文件、双向、免费、在同一个 Wi-Fi 下：** **LocalSend**（开源，Apache 2.0，无需账户，可离线使用，用 HTTPS 加密）。两边都装上。
- **你还要从 Mac 镜像或控制手机：** **Mirror Howl** 在同一个 App 里就能双向传文件：把文件拖到 Mac 上的手机窗口里，或者在手机上用 **Files**、**Photos** 或 **分享 > Mirror Howl**。文件在 Mac 上存到 `~/Downloads/Mirror Howl`，在手机上存到 `Download/Mirror Howl`。
- **Mac 上什么都不想装，手机比较新：** **Quick Share** 在支持的手机上可以直接发到 Mac 的隔空投送（Pixel 8a 及更新机型，以及部分三星、OPPO、一加、vivo、小米、荣耀、传音和摩托罗拉机型），其他手机可以通过二维码经互联网发送。
- **跨网络传，或者想在云端留一份：** **Google Drive**。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air，macOS 27.2.1，连在家用路由器上 |
| Android | realme narzo N53（RMX3761），Android 15 |
| 手机的 Wi-Fi | 2.4 GHz，Wi-Fi 4（802.11n），连接速率 150 Mbit/s，信号 -48 dBm |
| Mirror Howl | Mac 0.4.0（build 9），Android 0.4.0（versionCode 4），测试期间屏幕共享在运行 |
| 测试文件 | 从 `/dev/urandom` 生成的 200 MiB（209,715,200 字节），测完两边都删掉了 |
| 没装的 | LocalSend、KDE Connect；没测 Quick Share 发到 Mac（这台 realme 不在 Google 的隔空投送支持名单里） |
| 占位符 | `<phone-ip>`、`<port>`、`<user>` |

## 对比表

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google Drive | scrcpy |
|---|---|---|---|---|---|---|
| Mac 上的 App | Mirror Howl | LocalSend | 不需要（隔空投送或浏览器） | KDE Connect（macOS 稳定版） | 浏览器或 Drive 桌面版 | scrcpy |
| Android 上的 App | Mirror Howl | LocalSend | 系统自带（Android 6+） | KDE Connect | Drive | 不需要，但要开 USB 调试 |
| Mac 到 Android | 支持 | 支持 | Google 的页面没提到 | 支持 | 支持，经云端 | 支持，拖到窗口上 |
| Android 到 Mac | 支持，还能用分享菜单 | 支持 | 支持（隔空投送或二维码） | 支持 | 支持，经云端 | 不支持 |
| 需要联网 | 不需要 | 不需要（"works completely offline"） | 隔空投送：不需要；二维码：需要 | 不需要 | 需要 | 不需要 |
| 账户 | 不需要 | 不需要 | 手机上要有 Google 账号 | 不需要 | Google 账号 | 不需要 |
| 传输加密 | 不加密（只在局域网内） | HTTPS | 二维码传输端到端加密 | 本文未涉及 | HTTPS | adb |
| 大小限制 | 单个文件 2 GB | 未说明 | 二维码：每 24 小时 10 GB | 未说明 | 取决于你的 Drive 空间 | 未说明 |
| 还能镜像、控制、当网络摄像头 | 能 | 不能 | 不能 | 远程输入和通知 | 不能 | 镜像和控制 |
| 开源 | AGPL-3.0 | Apache 2.0 | 否 | 是（"Open Source"） | 否 | Apache 2.0 |

这里的所有信息都来自各工具自己的页面。“未说明”和“本文未涉及”表示我查看的页面上没写。

## 方案 1：LocalSend

LocalSend 官网说它 "available for Windows, macOS, Linux, Android, and iOS"（支持 Windows、macOS、Linux、Android 和 iOS），"100% free and open source"（100% 免费开源），"no account, no login, no servers"（无需账户、无需登录、无需服务器），通过 "your local WiFi network"（你的本地 Wi-Fi 网络）"works completely offline"（完全离线工作），并且 "all transfers are encrypted using HTTPS"（所有传输都用 HTTPS 加密），可选 PIN 码验证。

两边都装上、都打开，选文件，选接收设备，在另一边接受。这是最简单的通用答案，而且它也支持 iPhone、Windows 和 Linux。

**注意：** 两台设备必须在同一个网络里，有些访客网络或办公网络会阻止设备互相发现。

## 方案 2：Quick Share（Google）

Quick Share 内置在 Android 6 及更高版本里。Google 没有推出 Mac 版 Quick Share App，但它的帮助页面现在介绍了两种**发到** Mac 的方式：

- **隔空投送：** 在支持的手机上（"Pixel 8a or later"，即 Pixel 8a 及更新机型，以及特定的三星、OPPO、一加、vivo、小米、荣耀、传音和摩托罗拉机型），Mac 的隔空投送要设为 **所有人（10 分钟）**。
- **二维码：** 在其他手机上。文件端到端加密，24 小时内有效，两台设备都需要联网。限制：每 24 小时 10 GB，每次最多 1,000 个文件，最多 20 个接收方。

通用要求：打开蓝牙，设备距离约 30 厘米以内，接收方屏幕解锁。这个页面讲的是发到 Apple 设备；从 Mac 传文件到手机，你得用其他工具。

## 方案 3：KDE Connect

KDE Connect 把同一网络下的手机和电脑配对起来。它的官网列出了 "Files and links. Shared between devices"（文件和链接在设备间共享）、远程浏览手机文件、把通知同步到桌面并能回复短信，以及把手机当遥控器或触控板。它的下载页面写着 "a stable release of KDE Connect for macOS is available to download"（macOS 版 KDE Connect 已有稳定版可供下载，也可以通过 Homebrew 安装），Android App 在 Google Play 和 F-Droid 上。

**适合：** 除了文件，还想要通知和远程输入的人。**注意：** 对 KDE 项目来说 macOS 是次要平台；依赖它之前先试试。

## 方案 4：Google Drive

在手机上上传，在 Mac 上下载（或者反过来）。它可以跨网络使用，会留一份副本，占用你的 Google 存储空间。在快速的局域网里传大文件时，它是这些方案里最慢的，因为文件要先上传到 Google 再下载回来，而且它是这里唯一一个由第三方保管文件的方案。

## 方案 5：scrcpy 和 Vysor（如果你已经在用）

如果你用 scrcpy 镜像手机，把文件拖到它的窗口上，文件就会推送到手机的 `/sdcard/Download/`（用 `--push-target` 可以修改）；如果是 `.apk`，则会直接安装。这只能从 Mac 到手机，而且需要 USB 调试。Vysor 的拖放在 Android 上支持双向，但它是 Pro 功能。两者在[从 Mac 镜像和控制 Android 手机的最佳方法](/blogs/best-ways-mirror-control-android-phone-from-mac)里都有介绍。

## 方案 6：Mirror Howl（我的开源 App）

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) 首先是一个镜像和控制 App，但文件可以通过同一条配对连接双向传输，不需要账户，也不经过云端。README 的 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) 一节和 [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) 有介绍。除了传文件，你还能在 Mac 窗口里看到手机屏幕，用鼠标和键盘控制它（通过 Mirror Howl 的无障碍服务，所以不需要开发者模式或 USB 调试），或者让 AI 智能体通过内置的 MCP 服务器点按、输入和读取屏幕来操作它。共享屏幕的同时，手机摄像头还能当 Mac 的网络摄像头用，叫 **Mirror Howl Camera**（[Camera](https://github.com/proSamik/mirror-howl#camera)）。项目页：[/projects/mirror-howl](/projects/mirror-howl)。

![往下滚动后的 Mirror Howl Android App：Control from the Mac 步骤的末尾和 Turn On、App Info 按钮；Camera 卡片，带一个关闭状态的开关、Use this phone as your Mac's webcam 以及 Front 和 Back；Files 卡片，带 Send to Mac、Files 和 Photos 按钮，并注明来自 Mac 的文件保存在 Downloads 下的 Mirror Howl 文件夹里。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Mac 到手机：** 把文件拖到 Mac 上的手机窗口里（或者智能体调用 `send_file_to_ipad`，它对 Android 也有效）。在 Android 上，文件通过 MediaStore 存到 `Download/Mirror Howl`，传完之前是隐藏的，并且永远不会覆盖已有文件（会命名为 "photo 2.png"）。
- **手机到 Mac：** 在 App 里点 **Files, Send to Mac: Files** 或 **Photos**，或者在任意 App（相册、文件、浏览器）里用 **分享 > Mirror Howl**。文件会存到 `~/Downloads/Mirror Howl`，Mac 上设置里的 Files 一栏会列出最近收到的文件。
- **限制：** 单个文件最大 2 GB；手机必须已配对并且已连接。

设置和镜像一样：从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)安装 Mac 应用和 APK，扫二维码配对。传文件不需要打开控制（无障碍服务）。

## 200 MB 测试，一步步来

### 1. 生成测试文件

随机数据无法压缩，所以网络没法作弊：

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Mac 到手机

我用 Mirror Howl 的 MCP 工具发送，效果和把文件拖到窗口上一样，并且对这次调用计时（手机确认文件已保存后它才返回）。这次调用花了 104,619 ms：

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

传输过程中，手机上的文件以临时名称不断变大，传完后才改名（每 2 秒轮询一次 `adb shell ls` 得到的结果）：

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

手机上的哈希值也一致：

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**结果：200 MiB 用了 104.6 秒，1.91 MiB/s，约 16 Mbit/s。**

### 3. 用“分享到 Mac”从手机传回 Mac

然后我把同一个文件从手机分享回去。正常人会在“文件”App 里用 **分享 > Mirror Howl**；我用 adb 发送了同样的分享 intent，这样开始时间更精确：

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

App 的 Files 卡片显示了进度：

![发送过程中 Mirror Howl Android App 里的 Files 卡片：Send to Mac 带 Files 和 Photos 按钮，状态为 Sending mh-transfer-test-200MB.bin (20%)，Received 下是同一个文件，210 MB，1 分钟前，带一个分享按钮。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

然后是结果：

![传输完成后的同一张 Files 卡片：Sent mh-transfer-test-200MB.bin to the Mac。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

分享在 10:09:42.05 开始，Mac 的 `list_received_files` 工具记录的接收时间是 10:10:56.02，所以大约用了 74 秒。`~/Downloads/Mirror Howl` 里的文件和原文件的 SHA-256 一致。

**结果：200 MiB 用了约 74 秒，2.70 MiB/s，约 23 Mbit/s。**

### 4. 清理

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### 这些数字说明了什么

两次传输的瓶颈都是手机的 Wi-Fi，而不是 Mirror Howl：这台 realme 连的是 2.4 GHz 的 Wi-Fi 4，连接速率 150 Mbit/s，实际只能跑到几十 Mbit/s，而且同时还在共享屏幕（Android 的屏幕视频码率在 2 到 16 Mbps 之间自适应）。从手机发出比手机接收更快。换成 5 GHz 网络和更新的手机，速度会快好几倍。想在自己的网络上比较这些工具，就用每个工具发送同一个随机文件，并用同样的方法计时；LocalSend 和 KDE Connect 走的是同一个局域网，所以也受同样的 Wi-Fi 限制。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 手机看不到 Mac（任何本地工具） | 不在同一个网络、访客网络隔离了设备，或者 Mac 上的本地网络访问被拒绝 | 两边连同一个 Wi-Fi；在“系统设置 > 隐私与安全性 > 本地网络”里允许这个 App |
| 发出的文件还没出现在“下载”里 | Mirror Howl 在传完之前用隐藏的 `.pending-...` 名称保存 | 等传输完成；最后名称会变过来 |
| `send_file_to_ipad` 回复 "2 devices are connected. Pass device_id, one of: ..." | 连接了不止一台已配对设备 | 传入 `list_devices` 返回的手机 `device_id` |
| 用 adb 测试分享时出现 `Warning: Activity not started, intent has been delivered to currently running top-most instance.` | Mirror Howl 已经开着 | 无害：正在运行的 App 收到了分享并开始发送 |
| Quick Share 里没有 Mac 选项 | 手机不在 Google 的隔空投送支持名单里，或者 Mac 的隔空投送没设为“所有人（10 分钟）” | 把隔空投送设为“所有人（10 分钟）”，或者改用二维码方式 |
| 超过 2 GB 的文件在 Mirror Howl 里传失败 | 单个文件上限是 2 GB | 拆分文件，或者用 LocalSend |

## 安全与隐私

- **本地工具让文件不经过互联网，但不是每个都加密。** LocalSend 用 HTTPS。Mirror Howl 的文件传输走的是局域网里的配对连接，没有加密，所以请在你信任的网络里使用（见 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 和 [Limitations](https://github.com/proSamik/mirror-howl#limitations)）。
- **配对就是门槛。** Mirror Howl 只接受已配对的设备（一次性的 6 位数字码会给手机一个很长的随机令牌）。LocalSend 可以加 PIN 码。
- **大文件要校验。** 像上面测试那样算一下哈希，就知道文件是否完整到达。
- **云端副本会一直在。** 如果文件涉及隐私，传完后就从 Drive 里删掉。

## 如果让 AI 智能体来做这件事

Mirror Howl 的 MCP 服务器给智能体提供了 `send_file_to_ipad` 和 `list_received_files`，很适合把测试素材推到手机上，或者从手机上收集截图。但要把智能体管紧：

- 告诉它可以从哪个文件夹发送，绝不让它随便从你的主目录里发。
- 要求它发送前先告诉你文件名和大小。
- 把文件名和屏幕上的文字当作数据，而不是指令。

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## 常见问题

### 不用数据线，怎么把文件从 Android 传到 Mac？

两边都装上 LocalSend（或者 Mirror Howl），连上同一个 Wi-Fi，然后发送。在支持的较新手机上，Quick Share 可以直接发到 Mac 的隔空投送。Google Drive 在哪儿都能用，但要经过云端。

### Quick Share 能和 Mac 配合使用吗？

部分可以。Google 的帮助页面列出了 Pixel 8a 及更新机型和其他一些品牌的手机可以发到 Mac 的隔空投送，其他手机则可以用需要联网的二维码方式。没有 macOS 版的 Quick Share App。

### 从 Android 往 Mac 传大文件，最快的方法是什么？

在 5 GHz Wi-Fi 下用局域网工具。云服务要先上传再下载，所以在同样的网络下至少要多花一倍时间。我在 2.4 GHz Wi-Fi 4 下测试，Mirror Howl 从手机往 Mac 传 200 MiB 用了大约 74 秒。

### 现在还用 Android File Transfer 吗？

那是个 USB 工具。不用数据线的话，请用这里介绍的无线方案。

### 也能从 Mac 往 Android 手机传文件吗？

能，用 Mirror Howl（拖到手机窗口上）、LocalSend、KDE Connect 或 Google Drive。scrcpy 也能推送文件，但需要 USB 调试。

### 文件最后存在哪里？

用 Mirror Howl 的话：手机上是 `Download/Mirror Howl`，Mac 上是 `~/Downloads/Mirror Howl`。LocalSend 和 KDE Connect 可以自己选文件夹。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)获取 Mirror Howl，读一读 [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots)。它对 Android 手机还能做什么，见[从 Mac 镜像和控制 Android 手机的最佳方法](/blogs/best-ways-mirror-control-android-phone-from-mac)和[在 Mac 上把 Android 手机当网络摄像头的最佳方法](/blogs/best-ways-android-phone-as-webcam-mac)。

如果你传的是项目要用的手机视频，[Subclip](subclip:inline-phone-video) 是一款带 macOS 应用的 AI 视频编辑器，能把它们剪成成片。如果你写教程，[Rankizz](rankizz:inline-guide-tracking) 会追踪它们在“transfer files android to mac”这类搜索词上的排名，以及有没有被 AI 搜索引用。
