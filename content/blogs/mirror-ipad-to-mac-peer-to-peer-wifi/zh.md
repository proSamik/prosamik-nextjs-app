---
title: 如何像 iPhone 镜像和隔空投送那样，通过点对点 Wi-Fi 把 iPad 或 iPhone 镜像到 Mac
seoTitle: 如何通过点对点 Wi-Fi 把 iPad 或 iPhone 镜像到 Mac
description: 通过 AWDL（隔空投送使用的点对点 Wi-Fi）把 iPad 或 iPhone 镜像到 Mac：ReplayKit 视频链路、真实的 awdl0 输出，以及实测延迟。
category: 远程访问
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: ipad 镜像到 mac
keywords: [ipad 镜像到 mac, iphone 镜像到 mac, awdl 点对点 wifi, 不用路由器把 ipad 镜像到 mac, ipad 屏幕镜像 mac app, replaykit 广播扩展 mac, 低延迟 ipad 屏幕镜像, airplay ipad 到 mac 替代, 随航和镜像的区别, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器，镜像到 Mac 上的 iPad 或 iPhone 屏幕可以录下来，剪成 App 演示视频。
rankizzBlurb: Rankizz 会追踪你的 Apple 教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

要把 iPad 镜像到 Mac，可以用隔空播放到 Mac（控制中心 > 屏幕镜像 > 选择这台 Mac），也可以用一个把屏幕当作视频发送的 App。这类 App 最快的路径，就是隔空投送和连续互通用的那条：AWDL，Apple 的点对点 Wi-Fi 链路，从 iPad 直达 Mac，不经过路由器。在同样的设备上，和走路由器相比，它把镜像画面最坏情况下的延迟缩短了大约 4 倍。

这篇文章用 [Mirror Howl](https://github.com/proSamik/mirror-howl) 来讲这是怎么实现的。Mirror Howl 是我自己写的开源 Mac 应用（AGPL-3.0），用起来像 Apple 的 iPhone 镜像（一个可以点击和输入的 Mac 窗口），但也支持 iPad 和 Android，能通过内置的 MCP 服务器让 AI 智能体操作设备，并且镜像时摄像头照样能用。内容包括 iPad 上的 ReplayKit 广播扩展、AWDL 链路以及怎么在 Mac 上用 `ifconfig` 看到它、项目 README 里的实测延迟，还有我在一台真实 iPad Pro 上看到的情况，包括它悄悄停留在路由器上的那段时间。[Mirror Howl 项目页](/projects/mirror-howl)集中放了截图、功能介绍和所有下载。

```app-card
mirror-howl
```

![Mac 上的 Mirror Howl 窗口镜像着一台 iPhone，窗口形状和 iPhone 一样，带灵动岛和细黑边框，显示“设置”App 的“通用”页面：关于本机、软件更新、iPhone 储存空间、AppleCare 与保修、隔空投送、隔空播放与连续互通、画中画和屏幕捕获。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![示意图：三条网络路径。直连（默认）：点对点 Wi-Fi 一跳，从 iPhone 或 iPad 的广播扩展经 AWDL（隔空投送用的链路）直达 Mac 上的 Mirror Howl；iPad 典型 18 ms，最差 5% 为 24 ms；iPhone 典型 21 ms，最差 5% 为 29 ms。路由器：两跳，先通过无线到达 Wi-Fi 路由器，路由器会排队和重传，并且被其他所有设备共享，然后再通过无线到达 Mac；iPad 典型 24 ms，最差 5% 为 98 ms；iPhone 典型 34 ms，最差 5% 为 110 ms。Android：因为 Android 没有 AWDL，总是经过路由器两跳；realme narzo N53，Android 15，UDP：典型约 16 ms，最差 5% 约 60 ms。旁注说明，走路由器时每一帧都要在空中传两次，还要在路由器队列里等待，所以最差的那些帧会晚大约 4 倍；直连 3 秒内没准备好时以路由器兜底，并且每分钟重试一次直连。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## 先说结论

1. **不装任何东西：** 在 iPad 上打开控制中心，点“屏幕镜像”，选择你的 Mac（隔空播放到 Mac）。适合展示；没法从 Mac 控制。
2. **能控制，但只限 iPhone：** Apple 的 iPhone 镜像（macOS 15 或更高，iOS 18 或更高，iPhone 需锁屏）。不支持 iPad。
3. **iPad 或 iPhone，点对点，能控制：** Mirror Howl。从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)安装 Mac 应用，从 [TestFlight](https://testflight.apple.com/join/3zDd4t7f) 安装设备端 App，配对，点 **Start Sharing**。把 Settings 里的 Connection 保持为 **Direct**（默认），两台设备都打开 Wi-Fi；视频不要求两者在同一个网络里，但配对和控制要用到它。

在 iPad Pro 11 英寸（M4）上通过直连实测：滑动时从屏幕到屏幕，典型 18 ms，最差 5% 为 24 ms。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（Mac14,2），macOS 27.2.1 |
| iPad | iPad Pro 11 英寸（M4），iPadOS 27.2.1 |
| iPhone | iPhone 16，iOS 27.2.1（只看了连接路径） |
| App | Mirror Howl 0.4.0 |
| 网络 | 家用 Wi-Fi 路由器，2.4/5 GHz，上面还连着其他设备 |
| 延迟数据 | 来自 Mirror Howl 的 README（[Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)）；日志和 `ifconfig` 输出来自我这次的测试 |

## 说实话，AWDL 是什么

AWDL（Apple Wireless Direct Link）是 Apple 自己的点对点 Wi-Fi。两台 Apple 设备通过各自的 Wi-Fi 射频直接通信，不需要接入点，同时各自仍连着平常的 Wi-Fi 网络。Apple 的平台安全指南说隔空投送使用低功耗蓝牙和 "Apple-created peer-to-peer Wi-Fi technology"（Apple 开发的点对点 Wi-Fi 技术）；隔空播放的点对点模式和连续互通功能用的也是同类链路。

有几件事是真的，但常被误解：

- **它没有作为协议公开文档。** Apple 没有发布 AWDL 规范。研究人员对它做了逆向（Open Wireless Link 项目），但 App 自己从来不直接讲 AWDL。
- **App 通过 Network 框架用上它。** App 在自己的 Bonjour 浏览器、监听器或连接上设置 `includePeerToPeer = true`，系统就可能使用 AWDL。Mirror Howl 的 Mac 监听器正是这么做的（"Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"，即也像连续互通一样通过点对点 Wi-Fi（AWDL）广播和接受连接）；在 iPad 上，Direct 设置会禁止视频连接使用任何非点对点的接口，这样 iOS 就没法改走路由器。
- **射频是共用的。** AWDL 和你平常的 Wi-Fi 连接用的是同一块 Wi-Fi 射频，所以 AWDL 活跃时它们要分享空中时间（研究过它的人描述说它会按计划切换信道）。这也是为什么两台设备都得打开 Wi-Fi，即使没有加入任何网络。
- **它只属于 Apple。** Android 没有类似的东西，所以 Android 总是经过路由器。

### 在 Mac 上看到 AWDL

在 Mac 上，AWDL 就是 `awdl0` 这个网络接口。下面是我的，MAC 和地址已隐藏：

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` 表示链路已启用。它只有一个 IPv6 链路本地地址（`fe80::`），所以设备之间是靠 Bonjour 互相发现，而不是靠 IP。较新的 macOS 版本还会在旁边显示一个 `llw0` 接口。

接口的字节计数能看出有没有东西用过它：

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

自上次开机以来，我的 Mac 通过 `awdl0` 收到了大约 7.5 GB 数据，大部分是镜像视频。

Mirror Howl 的日志会写明每个连接用的是哪个接口。我在 iPad 上打开 App 并开始共享时：

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

（在 zsh 里要用 `/usr/bin/log`：单写 `log` 会调用 shell 的内建命令。）

## 视频是怎么从 iPad 到 Mac 的

![示意图：视频链路。在 iPhone 或 iPad 上，广播扩展拿到一帧 ReplayKit 屏幕画面，用硬件编码器编码（HEVC，H.264 兜底，实时，无 B 帧），切成数据报并用 HMAC-SHA256 给每个数据报签名，然后通过 AWDL 用 UDP 发送。在 Mac 上，UDP 接收端校验每个签名并重组帧，VideoToolbox 用硬件解码，最新一帧立即显示，迟到的帧直接丢弃。数据丢失时会请求一个关键帧，Mac 每秒报告一次丢包情况，让码率随之调整，这些都走一条始终开着的 TCP 控制连接，它还负责配对、设备信息和时钟同步。Android 走同样的流程：MediaProjection、在静止画面时每秒重绘 4 次上一帧的 OpenGL 渲染器，以及 MediaCodec，经过 Wi-Fi 路由器。兜底机制：没有 UDP 就通过 TCP 传视频；直连 3 秒内没准备好就走路由器，并每分钟重试直连；积压超过 3 MB 就丢帧，直到下一个关键帧。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

README 的 [video path](https://github.com/proSamik/mirror-howl#the-video-path) 一节，简单概括如下：

1. **ReplayKit 广播扩展。** 点 Start Sharing 会打开 iOS 的共享面板（“屏幕上的所有内容，包括通知，都将被录制”），并启动 Mirror Howl 的广播扩展。这是一个在共享屏幕期间由 iOS 运行的小进程，即使你切换 App 它也在。它能拿到 iOS 选定尺寸的每一帧屏幕画面。在测试用的 iPad 上是 1918 x 1322，不是屏幕面板的 2420 x 1668，而且只有屏幕变化时才会来帧。
2. **硬件编码器。** 实时 HEVC，无 B 帧（HEVC 启动不了时用 H.264），低延迟，自适应码率。屏幕不再变化时，它会把最后一帧作为清晰的关键帧再发一次，这样静止画面就不会一直模糊。
3. **签名的 UDP 数据报。** 每一帧被切成数据报，每个都签名（HMAC-SHA256），这样网络上的其他人就没法注入画面。视频本身没有加密。
4. **Mac 端。** 校验签名、重组、用 VideoToolbox 硬件解码，立即显示最新一帧，丢掉迟到的帧。数据丢失时会补发一个新的关键帧，码率则跟随 Mac 每秒报告的丢包情况调整。
5. **旁边的 TCP。** 一条 TCP 连接一直开着，负责配对、设备信息和控制消息，UDP 不通时也用它传视频。

广播扩展很轻：Mirror Howl 的日志在 iPad 上刚启动时报告 "broadcast extension memory 10 MB, peak 10 MB"，之后是 11 MB，峰值 15 MB。

![Mirror Howl 共享屏幕时 iPad 上的屏幕共享面板：提示屏幕上的所有内容（包括通知）都将被录制，一个红色录制图标、屏幕共享、带 00:39 计时的 Mirror Howl，以及“停止共享”。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## 实测延迟：直连 vs 路由器

下面来自 README，在同样的设备和网络上，连续滑动 40 秒，从屏幕到屏幕测量（直连数据为 0.4 版本重新测量；路由器数据来自更早的测量）：

| 设备 | 直连，典型（p50） | 直连，最差 5%（p95） | 路由器，典型（p50） | 路由器，最差 5%（p95） |
|---|---|---|---|---|
| iPad Pro 11 英寸（M4） | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

用 README 的原话说："Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready."（走路由器时典型延迟高约 1.5 倍，最差的帧晚约 4 倍，滚动时表现为卡顿。直连没准备好时，路由器仍然是兜底方案。）

作为对比，"A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)."（一台 Android 15 的 realme narzo N53 通过 UDP 测得典型约 16 ms，最差 5% 约 60 ms；按 5 秒窗口算分别是 11 到 18 ms 和 51 到 98 ms。）这台手机总是走路由器，因为 Android 没有 AWDL。

要看的是最差 5% 这个数字。典型帧走哪条路都快；让滚动卡顿的，是那些卡在路由器队列里、排在其他流量后面的帧。

### 我这次看到的情况

这些不算基准测试（屏幕大多是静止的，不是 40 秒滑动测试），但能看出真实网络上两条路径的表现：

- **直连（awdl0），iPad，轻度操作：** 5 秒日志窗口显示 p50 为 11 到 13 ms，p95 为 13 到 18 ms，偶尔会跳到 p95 155 到 179 ms。
- **路由器（en0），iPad，Mac 应用重启之后：** 几分钟内 p50 为 13 到 15 ms，p95 为 22 到 34 ms。

第二行才是值得知道的部分。我测试期间 Mac 应用更新并重新启动后，iPad 的广播通过路由器重新连上了，大约 15 分钟后还在路由器上，而 iPhone 是通过直连连上的。设置里的 Devices 面板写得清清楚楚：

![Mirror Howl 设置里的 Devices 面板：realme narzo N53 显示 Connected Wi-Fi router，iPad 显示 Connected Wi-Fi router，iPhone 显示 Connected Direct (peer-to-peer)；下面有 Pair New Device 按钮、Appearance 为 System、Connection 为 Direct (recommended)，并注明 Direct 像隔空投送一样通过点对点 Wi-Fi 把设备连到这台 Mac，Router 则经过你的 Wi-Fi 网络；“设备首次连接时开始共享”的开关已打开。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

README 说，直连 3 秒内没准备好时，设备会退回到路由器，并每分钟重试一次直连。如果你的设备长时间显示 "Wi-Fi router"，就停止再重新开始共享，这样会建立一个优先尝试直连的新连接。

## 一步步来：用 Mirror Howl 把 iPad 镜像到 Mac

### 1. 安装

- **Mac：** 从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)下载 `Mirror-Howl-<version>.dmg`，拖进“应用程序”。它用 Developer ID 签名并经过公证。允许访问本地网络。
- **iPad 或 iPhone：** 加入 [TestFlight 测试版](https://testflight.apple.com/join/3zDd4t7f)，或者侧载 `Mirror-Howl-<version>-sideload.ipa`（[Install](https://github.com/proSamik/mirror-howl#install)）。弹出提示时允许访问本地网络。

要求：macOS 26 或更高，镜像需要 iOS 或 iPadOS 26 或更高，两台设备都打开 Wi-Fi。

### 2. 配对

Mac 上会显示带二维码的 **Pair New Device**。用 iPad 的相机扫码，或者在 App 里选择这台 Mac 并确认两边显示同一个 6 位数字，或者手动输入代码。详见 [Pair](https://github.com/proSamik/mirror-howl#4-pair)。不需要登录同一个 Apple 账户。

### 3. 开始共享

在 iPad App 里点 **Start Sharing**，或者在 Mac 的设备列表里点它。iOS 总会弹出共享面板；有了快速触控（iPadOS 27 且打开开发者模式），Mac 会替你点面板上的开始按钮。设备第一次连接时，Mac 也会自动开始共享一次，除非你关掉了这个选项（[Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)）。

### 4. 使用窗口

iPad 会得到一个和它形状一样的窗口，带真实的圆角和细黑边框，按实际尺寸显示（1 个 Mac 点对应 1 个设备点），或者按能放下的最大尺寸显示。设备旋转时窗口也跟着转。

![Mac 上的 Mirror Howl 窗口镜像着一台 iPad Pro，窗口形状和 iPad 一样，横屏显示计算器 App。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

把指针移到顶部会出现工具栏：主屏幕（⌃⌘H）、App 切换器（⌃⌘A）、Spotlight（⌃⌘K）、旋转（⌃⌘R）、截屏（⌃⌘S），以及屏幕与摄像头切换（⌃⌘C）。从 Mac 控制 iPad 是另一个话题：[如何从 Mac 控制一台真实的 iPhone](/blogs/control-iphone-from-mac-mouse-keyboard)。

### 5. 检查路径

设置里的 Devices 面板会为每台设备显示 "Direct (peer-to-peer)" 或 "Wi-Fi router"。Debug 版本还有一个叠加层（⌥⌘D），显示编码、尺寸、帧率、码率、解码时间、延迟 p50 和 p95、路径和传输方式。在正式版本里，上面那些日志行每 5 秒给出同样的数字。

## 把 iPad 画面放到 Mac 上的其他方法

| | 隔空播放到 Mac | 随航 | iPhone 镜像 | Mirror Howl |
|---|---|---|---|---|
| 方向 | iPad 或 iPhone 到 Mac | Mac 到 iPad（iPad 当第二块显示器） | iPhone 到 Mac | iPad、iPhone 或 Android 到 Mac |
| iPad | 支持 | 它是目标，不是来源 | 不支持 | 支持 |
| 从 Mac 控制 | 不能 | 不适用 | 能 | 能（iOS/iPadOS 27，开发者模式） |
| 安装 | 不用 | 不用 | 不用 | Mac 应用和设备端 App |
| 网络 | 隔空播放，点对点或局域网 | 无线或 USB | 无线 | AWDL 直连，路由器兜底 |
| 自动化 | 不支持 | 不支持 | 不支持 | 内置 MCP 服务器 |

搜索结果里经常推荐随航，但它干的是反方向的事：把 Mac 的屏幕扩展到 iPad 上。如果你想在 Mac 上看到 iPad 自己的屏幕，选择是隔空播放到 Mac、Mirror Howl 这样的 App，或者接线后用 QuickTime 的影片录制（它会把 iPhone 或 iPad 的屏幕当作摄像头来源显示）。

Mirror Howl 也不只是镜像屏幕。iPad 的摄像头会作为单独的一路流和屏幕一起发送，所以镜像时你可以把窗口切到摄像头，或者在 FaceTime、Zoom 里选择 **Mirror Howl Camera** 作为网络摄像头（[Camera](https://github.com/proSamik/mirror-howl#camera)）。文件、链接和文字可以通过同一个配对双向传输，Mac 不在时 iPhone 和 iPad 甚至可以通过点对点 Wi-Fi 互传（[File sharing](https://github.com/proSamik/mirror-howl#file-sharing)）；打开开发者模式后，你或 AI 智能体可以从 Mac 上点按、输入和读取 iPad 的屏幕。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 设置的 Devices 显示 "Wi-Fi router" 而不是 "Direct (peer-to-peer)" | 直连 3 秒内没准备好，或者设备通过路由器重新连上了 | 等一分钟让它重试，或者停止再重新开始共享 |
| `ifconfig awdl0` 显示 `status: inactive` | Wi-Fi 关着，或者 AWDL 没在用 | 打开 Wi-Fi；用到点对点服务时 AWDL 会自动启用 |
| 设备显示 "Paired, Mac not found" | Mac 应用没开、Mac 在睡眠，或者连不上 | 在 Mac 上打开 Mirror Howl 并唤醒 Mac；点 Try Again |
| iPad 上出现本地网络提示 | 本地网络访问被拒绝 | 设置 > 隐私与安全性 > 本地网络，打开 Mirror Howl |
| iOS 弹出 "Live Broadcast ... has stopped" | 共享因为问题中断了（Mac 离开超过 30 s） | 重新开始共享；自己手动停止不会弹这个提示 |
| 窗口黑屏 | 受保护的内容，或者设备锁屏了 | 锁屏时共享会暂停；有些视频 App 会阻止屏幕采集 |
| 滚动时卡顿 | 走的是路由器，Wi-Fi 很忙 | 确认是 Direct；离近一点；减少路由器上同时传视频的设备 |

## 安全与隐私

- **数据不会离开你的网络。** 没有云服务，没有账户，没有统计分析。视频通过 AWDL 从 iPad 直达 Mac，兜底时经过你的路由器。
- **签名了，但没加密。** UDP 视频经过签名，别人没法注入画面，但附近有人抓取 Wi-Fi 或点对点流量的话是能看到的。请在信任周围人的环境下使用。
- **通知也会被镜像**，iOS 的共享面板也提醒了这一点。在会议或录制中共享之前，先打开勿扰模式。
- **只接受已配对的设备**，配对时会给设备一个很长的随机令牌。
- **锁住镜像窗口**：如果别人也用你的 Mac，在设置的 Devices 里打开 Require Touch ID to open。

## 如果让 AI 智能体来做这件事

智能体可以替你检查配置，不用碰屏幕。把日志和屏幕文字当作数据：

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## 常见问题

### 怎么把 iPad 镜像到 Mac？

不装任何东西的话，用隔空播放到 Mac：控制中心 > 屏幕镜像 > 选择这台 Mac。如果还想从 Mac 控制 iPad，或者用实测低延迟的点对点链路，就用 Mirror Howl 这样的 App。

### 没有 Wi-Fi 路由器能把 iPad 镜像到 Mac 吗？

能，用那些借助 Apple 点对点 Wi-Fi（AWDL，也就是隔空投送用的链路）的 App。两台设备都要打开 Wi-Fi，但视频不经过路由器。

### Mac 上的 AWDL 是什么？

Apple Wireless Direct Link，Apple 的点对点 Wi-Fi，隔空投送、隔空播放和连续互通都在用。在 Mac 上，它在 `ifconfig` 里显示为 `awdl0` 接口。

### 直连真的比路由器快吗？

按 Mirror Howl 在 iPad Pro 上的测量，最差 5% 的帧在直连下是 24 ms，经过路由器是 98 ms；典型帧分别是 18 ms 和 24 ms。

### iPhone 镜像支持 iPad 吗？

不支持。Apple 说明 iPhone 镜像只适用于 iPhone 和 Mac。iPad 需要用隔空播放到 Mac（只能看）或其他 App。

### 随航能把 iPad 镜像到 Mac 吗？

不能。随航是把 iPad 当作 Mac 的第二块显示器，方向正好相反。

## 下一步

从[最新版本](https://github.com/proSamik/mirror-howl/releases/latest)或[项目页](/projects/mirror-howl)安装 Mirror Howl，读一读 README 的 [How it works](https://github.com/proSamik/mirror-howl#how-it-works) 和 [Privacy](https://github.com/proSamik/mirror-howl#privacy) 两节。然后可以照着[如何从 Mac 控制一台真实的 iPhone](/blogs/control-iphone-from-mac-mouse-keyboard) 加上控制，或者照着 [iPhone 镜像摄像头指南](/blogs/enable-camera-iphone-mirroring-alternative)用上摄像头。Android 的话，见[从 Mac 镜像和控制 Android 手机的最佳方法](/blogs/best-ways-mirror-control-android-phone-from-mac)。如果你想用 iPad Pro 直播 Mac 屏幕，我的另一个 App [Panda Stream](/projects/panda-stream)（[GitHub](https://github.com/proSamik/panda-stream)）就是干这个的。

如果你用镜像的 iPad 录 App 演示，[Subclip](subclip:inline-demo-recording) 是一款带 macOS 应用的 AI 视频编辑器，能把录像剪成短视频。如果你写 Apple 相关教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“mirror ipad to mac”这类搜索词上的排名，以及有没有被 AI 搜索引用。
