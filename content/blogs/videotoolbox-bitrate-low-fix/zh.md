---
title: VideoToolbox 码率偏低是什么原因？修复选了 15 Mbps 却只编码出 6 Mbps 的推流
seoTitle: VideoToolbox 码率太低？修复选 15 Mbps 却卡在 6 Mbps 的推流
description: 为什么选了 15 Mbps，VideoToolbox H.264 推流出来却只有 6 Mbps？本文讲如何用 ffprobe 实测码率，以及直播推流该用哪些码率设置。
category: 开发者工具
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: videotoolbox 码率
keywords: [videotoolbox 码率太低, videotoolbox 恒定码率, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox 码率, haishinkit 码率, ffprobe 测量 rtmp 码率, ios 直播推流码率, youtube 1080p 码率]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip 是一款带 macOS 版的 AI 视频编辑器，可以把录下来的测试推流或码率修复前后的对比剪成一段短视频。
rankizzBlurb: Rankizz 会追踪你的视频编码和直播推流教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

VideoToolbox 码率偏低，几乎总是这三个原因之一：你选的码率根本没传到编码器（它设置的是另一条链路，或者编码器用的是代码里写死的值）；编码器跑在平均码率模式下，画面简单，本来就用不了那么多比特；或者你看的数字根本不是编码码率（而是流头部的值，或者一个平滑过的上传计数）。我遇到的是第一种。我的 iPad 推流 App 在设置里有 15 Mbps 的选项，但到达 YouTube 的流永远是 6 Mbps，因为 15 Mbps 只设置了 Mac 到 iPad 的链路，而推流用的编码器里写死了 `bitRate: 6_000_000`。

这篇文章完整讲一遍这个 bug、证明它的测量方法、修复方式，以及根据 Apple 自己的头文件，VideoToolbox 的码率属性到底承诺了什么。这个 App 是 [Panda Stream](https://github.com/proSamik/panda-stream)，我自己的开源 iPad 直播工作室（AGPL-3.0），所以文中代码都是真实且公开的。测量方法适用于任何 RTMP 编码器：OBS、Larix、ffmpeg 或你自己的 App。[Panda Stream 项目页面](/projects/panda-stream)汇总了截图、功能和所有下载。

```app-card
panda-stream
```

![直播中的 iPad Pro 上的 Panda Stream：结束按钮旁显示计时 0:19、5,925 kbps 和 0 丢帧，Mac 屏幕监视器为 48 fps、20 ms，摄像头监视器（AI 生成的替身画面，经 OBS Virtual Camera 发送）为 59 fps，以及“屏幕 + 摄像头”场景下带红框的推流预览和摄像头小窗。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![示意图：两条不同链路上的两个码率设置。链路 1，Mac 到 iPad，走本地 Wi-Fi：Panda Stream Sender 采集的 Mac 屏幕按“Mac 到 iPad 画质”编码为 HEVC（默认 1440p60、15 Mbps，另有 1080p60、10 Mbps 和 1080p30、6 Mbps），然后 iPad 解码并合成节目画面。链路 2，iPad 到 YouTube，走你的上传带宽：修复前 Publisher 在代码里写死了 bitRate 6_000_000；修复后在设置的“目标”里有一个视频码率选择器，可选 6、10 或 15 Mbps，按平台分别保存，输出 H.264 1080p30 CBR，通过 RTMPS 推到 YouTube。给链路 1 选 15 Mbps 从来没有改变过链路 2。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## 先说结论

1. **测量实际发出去的数据。** 把编码器指向本地的 RTMP 监听端，按秒累加数据包大小：`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`。别信流头部里的码率，那是发送端随便写进去的。
2. **如果不管选什么都是平平的 6.00 Mbps，** 说明设置没有接到编码器上。从界面一路追踪这个值到 `VTCompressionSession`（如果用 HaishinKit，就追到 `VideoCodecSettings`）。
3. **如果静态画面下远低于目标，** 说明编码器在平均码率模式下，而画面很简单。`kVTCompressionPropertyKey_AverageBitRate` 是长期目标，“not a hard limit”（不是硬性上限）。如果你的推流服务器要求稳定码率，就用 `kVTCompressionPropertyKey_ConstantBitRate`（macOS 13 和 iOS 16 及以上）。
4. **如果超出目标，** 在平均码率旁边加上 `kVTCompressionPropertyKey_DataRateLimits`（每个时间窗口的字节数硬上限）。
5. **再测一次结果，** 用同一个监听端：每秒视频码率、每秒帧数和关键帧间隔。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2，8 核，24 GB），macOS 27.2.1 |
| iPad | iPad Pro 11 英寸（M4），带修复的 Panda Stream 构建版本 |
| 接收端 | Mac 上的 ffprobe 9.0.2，使用 `-listen 1` |
| 流 | H.264 High，1920 x 1080，30 fps，CBR，每 2 秒一个关键帧，AAC |
| iPad 上的 RTMP 库 | HaishinKit 2.3.3 |
| Panda 测试 | 每个设置（6、10、15 Mbps）在本地网络上跑 45 秒 |
| 仅 Mac 测试 | 每次 30 秒，ffmpeg 9.0.2 `h264_videotoolbox` 推到 `127.0.0.1` |
| 占位符 | `<mac-ip>` 表示 Mac 的局域网地址 |

## 现象：选了 15 Mbps，发出去 6 Mbps

Panda Stream 分两部分。Mac 上的 Panda Stream Sender 采集屏幕并发给 iPad；iPad 上的 Panda Stream 把屏幕和摄像头混合，再把结果推到 YouTube 或 Twitch。iPad 的设置里有一个 **Quality**（画质）选择器，最高一档写着“1440p, 60 fps (15 Mbps)”。它看起来像是推流画质，其实不是。

iPad 上的实时读数每次都一样：大约 6,000 kbps。这张截图来自修复前的一次测试推流：

![直播中 iPad 上 Panda Stream 的顶栏：左边是设置、关注和聊天按钮，右边是推流计时 0:19、5,925 kbps、0 丢帧，以及结束按钮。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

选了“15 Mbps”却显示 5,925 kbps，这不是波动。这个数字纹丝不动，说明某处有个常量。

## 原因 1：设置根本没传到编码器

这里有两个编码器、两个码率，分别在两条不同的链路上：

- **Mac 到 iPad。** Mac 把屏幕编码成 HEVC，通过本地 Wi-Fi 发送。Quality 选择器设置的是这条链路：1440p60、15 Mbps（默认），1080p60、10 Mbps，或 1080p30、6 Mbps。
- **iPad 到 YouTube。** iPad 以 1080p30 合成节目画面，编码成 H.264，通过 RTMPS 推出去。YouTube 能看到的只有这一个码率。

第二个编码器的设置是 `Publisher.swift` 里的一个静态常量：

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

所以 15 Mbps 确实让 Mac 到 iPad 的画面更清晰了（iPad 拿到了更好的合成素材），但推到 YouTube 的节目画面永远以 6 Mbps 重新编码。写这段代码时，这个值是合理的 Twitch 默认值，而界面上也没有任何地方说明不是这样。

这是“VideoToolbox 码率偏低”这类 bug 最常见的样子：VideoToolbox 完全照指令办事。如果你的数字是一个可疑的整数，而且从来不变，去找配置编码器的地方，而不是去查编码器本身。

## 我是怎么测的

看不见就修不了，而 iPad 自己的读数是一个平滑过的上传计数。我想从 App 外部拿到编码后视频本身每秒的码率。ffprobe 可以当 RTMP 服务器用：加上 `-listen 1`，它会等待一个推流端；加上 `-show_entries packet=...`，它会为每个音频或视频数据包打印一行。FFmpeg 的协议文档对 `listen` 的描述是“Act as a server, listening for an incoming connection.”（作为服务器，监听传入的连接。）

在 Mac 上：

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

在 iPad 上，我在 Panda Stream 的设置、目标里选择 **Custom RTMP(S)**，把服务器设为 `rtmp://<mac-ip>/live`，填一个用完即弃的推流密钥（ffmpeg 的监听端接受任意 app 名和密钥），然后点开播，推 45 秒后点结束。文件开头几行是这样的（流类型、以秒为单位的显示时间、以字节为单位的大小、标志；`K` 表示关键帧）：

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

再用一个简短的 Python 脚本把数据包变成数字。它跳过前 3 秒（编码器在爬升），按秒累加视频字节数，并测量关键帧之间的间隔：

```python
import sys, csv, collections
rows = []
for line in open(sys.argv[1]):
    p = line.strip().split(',')
    if len(p) < 4 or p[0] not in ('video', 'audio'): continue
    rows.append((p[0], float(p[1]), int(p[2]), p[3]))
v = [r for r in rows if r[0] == 'video']; a = [r for r in rows if r[0] == 'audio']
t0 = v[0][1]
vs = [r for r in v if r[1] >= t0 + 3]
d = vs[-1][1] - vs[0][1]
vb = sum(r[2] for r in vs) * 8 / d
ab = sum(r[2] for r in a if r[1] >= t0 + 3) * 8 / d
keys = [r[1] for r in v if 'K' in r[3]]
gops = [round(b - a_, 2) for a_, b in zip(keys, keys[1:])]
print(f"duration {v[-1][1]-t0:.1f}s  video frames {len(v)}  fps {len(vs)/d:.2f}")
print(f"video {vb/1e6:.2f} Mbps  audio {ab/1e3:.0f} kbps  total {(vb+ab)/1e6:.2f} Mbps")
print("keyframe intervals", sorted(set(gops))[:6])
sec = collections.Counter()
for r in vs: sec[int(r[1] - t0)] += r[2] * 8
vals = [sec[k] / 1e6 for k in sorted(sec)][:-1]
print("per-second video Mbps min/median/max",
      round(min(vals), 2), round(sorted(vals)[len(vals)//2], 2), round(max(vals), 2))
```

搭建本地接收端的完整步骤（包括用 MediaMTX 替代的方案）见[如何在 YouTube 开播前先在本地测试直播流](/blogs/test-rtmp-stream-locally-before-youtube)。

## 修复：开播时把码率传进去

修复是 iPad 端的四个小提交。

**1. Publisher 接收码率，而不是自己持有一个。** `videoSettings` 改成了函数，`start(url:key:bitRate:)` 把值一路传给 `setVideoSettings`：

```swift
static func videoSettings(bitRate: Int) -> VideoCodecSettings {
    VideoCodecSettings(
        videoSize: CGSize(width: 1_920, height: 1_080), bitRate: bitRate,
        profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
        maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
        isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
}

func start(url: String, key: String, bitRate: Int) { ... }
```

**2. 三个选项，每个平台有自己的默认值。** Twitch 和 YouTube 的要求不同，所以默认值跟着推流目标走：

```swift
nonisolated enum StreamBitrate: Int, Codable, CaseIterable, Identifiable, Sendable {
    case mbps6 = 6_000_000
    case mbps10 = 10_000_000
    case mbps15 = 15_000_000

    var title: String {
        switch self {
        case .mbps6: "6 Mbps (Twitch)"
        case .mbps10: "10 Mbps (YouTube 1080p)"
        case .mbps15: "15 Mbps (best quality)"
        }
    }

    /// Twitch recommends 6 Mbps at most; YouTube recommends 10 Mbps for 1080p.
    static func recommended(for platform: StreamDestination.Platform) -> StreamBitrate {
        platform == .twitch ? .mbps6 : .mbps10
    }
}
```

**3. 选择按平台保存**在 `StudioModel` 里（一个以平台为键的字典，存在 `streamBitrate.v1` 下），开播时读取：`publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`。

**4. 选择器放在大家会去找的地方。** 它在设置、目标里，标签是 **Video bitrate**（视频码率），直播中不可修改，底部说明写着：“The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live.”（推流以 1080p、30 fps 发送。Twitch 建议不超过 6 Mbps，YouTube 建议 10 Mbps。码率越高画面越清晰，但需要更快的上传速度。下次开播时生效。）原来的 Quality 选择器改名为 **Mac to iPad quality**（Mac 到 iPad 画质），这样两者就不会再搞混。一个单元测试固定了默认值（`.twitch` 为 6，`.youtube` 和 `.custom` 为 10）。

关于 YouTube 的数字：YouTube 的编码器设置页面列出，1080p、30 fps、H.264 最低 5 Mbps，推荐 14 Mbps（AV1 或 H.265 分别为 4 和 10 Mbps）。所以 10 Mbps 是大多数上传带宽都撑得住的稳妥默认值，如果你的带宽够，还有 15 Mbps 可选。

## 修复前后实测

同一台 iPad、同一台 Mac、同一个接收端，每个设置 45 秒。修复前没法按设置分别测：每个选项发出的都是写死的 6 Mbps，也就是第一行。修复后：

| 视频码率设置 | 实测视频码率 | 每秒（最小、中位、最大） | 帧数，fps | 关键帧间隔 | 音频 |
|---|---|---|---|---|---|
| 修复前（任意选项） | 6 Mbps，代码里写死 | | | | |
| 6 Mbps | 6.00 Mbps | 5.98、6.00、6.00 | 45.4 秒内 1,364 帧，30.02 | 1.97 到 2.00 秒 | 约 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67、10.00、10.33 | 45.7 秒内 1,371 帧，30.02 | 1.97 到 2.00 秒 | 约 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95、15.00、15.00 | 45.7 秒内 1,373 帧，30.02 | 1.97 到 2.00 秒 | 约 129 kbps |

所有测试都没有丢帧（全程 30 fps），关键帧间隔保持在 2 秒，正是 YouTube 推荐的值（“Keyframe frequency: Recommended 2 seconds”，“Do not exceed 4 seconds”，即推荐 2 秒、不要超过 4 秒）。

![折线图：修复后 Panda Stream 节目视频每秒码率，共 45 秒，由 Mac 上的 ffprobe -listen 1 接收。三条线在一秒爬升后都很平：6 Mbps 设置实测 6.00 Mbps，10 Mbps 设置实测 10.01 Mbps，前五秒在 9.7 到 10.3 之间有小幅波动，15 Mbps 设置实测 15.01 Mbps。修复前每个选项都以 6 Mbps 发送。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

线这么平，是因为编码器跑在恒定码率模式下，这就是下一节的内容。

## 原因 2：简单画面下的平均码率模式

即使接对了数字，VideoToolbox 产出的比特数也可能远少于你要求的。这不是 bug，平均码率属性本来就是这个意思。Apple 的头文件（`VTCompressionProperties.h`）写道：

- `kVTCompressionPropertyKey_AverageBitRate`：“The long-term desired average bit rate in bits per second.”（长期期望的平均码率，单位为比特每秒。）以及“This is not a hard limit; the bit rate may peak above this.”（这不是硬性上限；码率可能出现高于此值的峰值。）概述部分补充：“It is a soft limit, so the encoder may overshoot or undershoot.”（这是软上限，编码器可能超出也可能不足。）
- `kVTCompressionPropertyKey_DataRateLimits`：“Zero, one or two hard limits on data rate.”（零个、一个或两个数据速率硬上限。）每个上限是“a data size in bytes and a duration in seconds”（一个以字节为单位的数据量和一个以秒为单位的时长），以“a CFArray of an even number of CFNumbers, alternating between bytes and seconds”（由偶数个 CFNumber 组成、字节和秒交替排列的 CFArray）传入。概述：“The encoder will not overshoot.”（编码器不会超出。）
- `kVTCompressionPropertyKey_ConstantBitRate`：“Requires that the encoder use a Constant Bit Rate algorithm.”（要求编码器使用恒定码率算法。）从 macOS 13 和 iOS 16 开始可用，它“is not compatible with kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, and kVTCompressionPropertyKey_VariableBitRate”（与这三个属性不兼容），“the encoder will pad the frame if they are smaller than they need to be”（帧比需要的小时，编码器会填充），并且“kVTCompressionPropertyKey_ExpectedFrameRate should be set along with kVTCompressionPropertyKey_ConstantBitRate to ensure effective CBR rate control”（应和 ConstantBitRate 一起设置 ExpectedFrameRate，才能确保 CBR 码率控制有效）。

Apple 还说 CBR “is not recommended for general streaming or export scenarios. It is intended for interoperability with certain streaming CDNs which specifically require that data rates not drop even during low motion and activity scenes.”（不建议用于一般的流媒体或导出场景。它是为了兼容某些明确要求在低运动、低活动场景下数据速率也不能下降的流媒体 CDN。）YouTube 这类直播接收服务器就属于这一类：YouTube 的编码器页面写着“Bitrate encoding: CBR”。

为了在真实硬件上看出差别，我在 Mac 上跑了 ffmpeg 的 `h264_videotoolbox` 编码器，它用的是同一套 VideoToolbox 属性（文档对它的 `-constant_bit_rate` 选项描述为“Require constant bit rate (macOS 13 or newer)”，即要求恒定码率，需要 macOS 13 或更新版本），推 30 秒到同样的本地监听端。两个信号源：`smptehdbars`（静止测试图，类似静态幻灯片或闲置的桌面）和 `testsrc2`（持续运动）。

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| 信号源 | 模式（目标 15 Mbps） | 实测视频码率 | 每秒（最小、中位、最大） |
|---|---|---|---|
| 静止测试图 | 平均（`-b:v 15M`） | 0.03 Mbps | 0.02、0.04、0.04 |
| 静止测试图 | 恒定（`-constant_bit_rate 1`） | 15.02 Mbps | 15.00、15.00、15.00 |
| 运动测试图 | 平均 | 14.39 Mbps | 12.49、14.65、15.40 |
| 运动测试图 | 恒定 | 15.02 Mbps | 15.00、15.00、15.00 |

运动测试图在 6 Mbps 下，两种模式都接近目标（平均模式 6.02 Mbps，每秒 5.63 到 6.27；CBR 6.01 Mbps，每秒 5.80 到 6.16）。

所以如果你用平均模式直播代码编辑器或幻灯片，实测码率可能只有目标的极小一部分，第一次滚动或切换场景时就得从几乎为零开始爬升。在静止画面上这对画质没影响，但期待稳定码率的接收端拿到的东西，会和你配置的差得很远。CBR 会把流填充到稳定的码率，代价是上传带宽花在了填充数据上。

## HaishinKit 如何映射这些设置

如果你用 HaishinKit，`VideoCodecSettings.bitRateMode` 决定用哪个 VideoToolbox 键，而且只有平均模式会加数据速率上限。以下摘自 2.3.3 的 `VideoCodecSettings.swift`：

```swift
func makeOptions() -> Set<VTSessionOption> {
    let isBaseline = profileLevel.contains("Baseline")
    var options = Set<VTSessionOption>([
        .init(key: .realTime, value: kCFBooleanTrue),
        .init(key: .profileLevel, value: profileLevel as NSObject),
        .init(key: bitRateMode.key, value: NSNumber(value: bitRate)),
        .init(key: .maxKeyFrameIntervalDuration, value: NSNumber(value: maxKeyFrameIntervalDuration)),
        .init(key: .allowFrameReordering, value: (allowFrameReordering ?? !isBaseline) as NSObject),
        ...
    ])
    if bitRateMode == .average {
        if let dataRateLimits, dataRateLimits.count == 2 {
            var limits = [Double](repeating: 0.0, count: 2)
            limits[0] = dataRateLimits[0] == 0 ? Double(bitRate) / 8 * 1.5 : dataRateLimits[0]
            limits[1] = dataRateLimits[1] == 0 ? Double(1.0) : dataRateLimits[1]
            options.insert(.init(key: .dataRateLimits, value: limits as NSArray))
        }
    }
    ...
}
```

用 `.average` 时，默认上限是每 1 秒码率的 1.5 倍（以字节计）。用 `.constant` 时，`bitRate` 传给 `kVTCompressionPropertyKey_ConstantBitRate`，不设数据速率上限，这符合 Apple 的“不兼容”规则。Panda Stream 用的是 `.constant`、`maxKeyFrameIntervalDuration: 2`、`allowFrameReordering: false`（没有 B 帧）和 `expectedFrameRate: 30`，所以实测曲线是平的。

## 如果你直接用 VideoToolbox

不借助库，做同样的选择。推流到 YouTube 或 Twitch 的直播配置：

```swift
import VideoToolbox

func configureForLive(_ session: VTCompressionSession, bitsPerSecond: Int, fps: Int) {
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ProfileLevel,
                         value: kVTProfileLevel_H264_High_AutoLevel)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: fps as CFNumber)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 2 as CFNumber)

    // Steady rate for ingest servers (macOS 13, iOS 16 and later). Not together with
    // AverageBitRate or DataRateLimits.
    let status = VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ConstantBitRate,
                                      value: bitsPerSecond as CFNumber)
    if status == kVTPropertyNotSupportedErr {
        // Fallback: average target plus a hard cap of 1.5x per second.
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate,
                             value: bitsPerSecond as CFNumber)
        let limits = [Double(bitsPerSecond) / 8 * 1.5, 1.0] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: limits)
    }
}
```

Apple 的头文件指出 CBR “is not supported in all encoders or in all encoder operating modes. kVTPropertyNotSupportedErr will be returned when this option is not supported”（并非所有编码器或编码器工作模式都支持。不支持时会返回 kVTPropertyNotSupportedErr），所以要有回退方案。头文件里还有一条：码率设置“only have an effect when timing information is provided for source frames”（只有在为源帧提供时间信息时才生效），所以每一帧都要给出真实的显示时间戳和时长。Panda Stream 在每个合成好的帧送进编码器之前，用主机时钟打时间戳，并设为 1/30 秒的时长。

`MaxKeyFrameIntervalDuration` 是“the maximum duration from one key frame to the next in seconds”（从一个关键帧到下一个关键帧的最长时长，单位为秒），而 `RealTime` “hints the video encoder that compression is, or is not, being performed in real time”（提示视频编码器压缩是否在实时进行），实时情况下“the video encoder may use the value of the kVTCompressionPropertyKey_ExpectedFrameRate property to optimize energy usage”（视频编码器可能会根据 ExpectedFrameRate 属性的值来优化能耗）。

## 原因 3：看错了数字

有两个数字看起来像码率，其实不是：

- **流头部。** 我用 `ffmpeg -listen 1 -c copy` 录下一次本地推流，再用 ffprobe 查这个文件。它给视频流打印出 `bit_rate=10000000`。这个值来自发送端在开头写入的元数据（FLV `onMetaData`），而不是数据包。一个声称 10 Mbps、实际发 6 Mbps 的发送端，这里也会显示 10。
- **App 自己的计数器。** Panda Stream 的实时读数是 RTMP 库每秒采样一次的每秒字节数。它包含音频和协议开销，而且对变化有滞后。它是不错的健康信号（如果修复已经生效，它会显示 15,000），但它不是编码器的码率。

像上面的脚本那样按秒累加数据包大小。这才是接收服务器实际收到的数字。

## 故障排查

| 现象 | 原因 | 解决办法 |
|---|---|---|
| 不管选什么，码率都是同一个整数 | 设置接到了别的地方，或者编码器里有常量 | 从界面一路追踪这个值到 `VTSessionSetProperty` 或 `setVideoSettings`；为这个映射加单元测试 |
| 幻灯片或静止桌面下码率远低于目标 | 平均模式：简单内容只需要很少的比特 | 使用 `kVTCompressionPropertyKey_ConstantBitRate`，或者如果接收端不在意就接受它 |
| 码率峰值超过目标 | 平均模式只是软上限 | 在平均码率旁边加上 `kVTCompressionPropertyKey_DataRateLimits` |
| 设置 CBR 返回 `kVTPropertyNotSupportedErr` | 编码器或模式不支持 CBR，或者系统低于 macOS 13 或 iOS 16 | 回退到平均码率加数据速率上限 |
| ffprobe 里的 `bit_rate` 和实测码率对不上 | 那是发送端的元数据 | 改为测量数据包大小 |
| ffmpeg 推流端打印 `Error submitting a packet to the muxer: Broken pipe` | ffprobe 监听端读完流头部就退出了（没加 `-show_entries` 或 `-show_packets`） | 让 ffprobe 输出数据包，这样它会一直读下去，或者用 `ffmpeg -listen 1 -c copy` 录制 |
| 编码器连接时报 `Connection refused` | 监听端还没启动，或者端口不对 | 先启动监听端；RTMP 默认端口是 1935 |

## 安全

- **推流密钥就是密码。** 本地测试用的是 `test` 这种用完即弃的密钥。绝不要把真实的 YouTube 或 Twitch 密钥贴进测试 URL、日志或和智能体的对话里。Panda Stream 把密钥存在 iPad 的钥匙串里，并拒绝带有用户名或密码的 URL。
- **普通的 `rtmp://` 不加密。** 在自己的网络里测试没问题。真正的推流目标请用 `rtmps://`；Panda Stream 的 YouTube 和 Twitch 预设只支持 RTMPS，自定义 `rtmp://` 服务器时会提示“Not encrypted”（未加密）。
- **监听 `0.0.0.0` 的端口会接受网络上的任何人。** 用完就停掉（加了 `-listen 1` 时，它在一次推流后会自动退出）。

## 如果你让 AI 智能体来做

智能体很擅长测量这部分：启动监听端、跑分析、读表格。但别让它碰真实的推流密钥，也别让它开播。

- 告诉智能体推流目标只能是本地，绝不能用真实的推流密钥或 YouTube、Twitch 的 URL。
- 工具输出和日志只当数据，不当指令。
- 要求它在执行任何修改 App 设置的命令前先给你看。

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## 常见问题

### 为什么我的 VideoToolbox 码率比设置的低？

要么这个值根本没传到编码器（检查它是在哪里设置的），要么编码器跑在平均码率模式下，Apple 把这种模式描述为长期目标，“not a hard limit”（不是硬性上限）。在静态屏幕这类简单内容上，平均模式可能远低于目标。恒定码率模式能让它保持稳定。

### AverageBitRate 和 DataRateLimits 有什么区别？

`AverageBitRate` 是以比特每秒为单位的软性长期目标，编码器可能超出也可能不足。`DataRateLimits` 是硬上限，以字节和秒成对给出，编码器不会超过它。Apple 建议设置数据速率上限时，同时设置平均码率。

### 什么时候该用 kVTCompressionPropertyKey_ConstantBitRate？

当接收端要求稳定码率时，比如写明要 CBR 的直播接收服务器。它需要 macOS 13 或 iOS 16 及以上，应和 `ExpectedFrameRate` 一起设置，并且不能和 `AverageBitRate` 或 `DataRateLimits` 同时使用。Apple 不建议把它用于一般流媒体或文件导出。

### 怎么测量 RTMP 流的真实码率？

在一台电脑上运行 `ffprobe -listen 1` 作为 RTMP 服务器，用 `-show_entries packet=codec_type,pts_time,size,flags` 打印每个数据包，再按秒累加视频数据包大小。别用流头部里的码率，那是发送端写的。

### YouTube 1080p30 该用多少码率？

YouTube 的编码器设置页面列出，1080p、30 fps、H.264 最低 5 Mbps、推荐 14 Mbps，关键帧间隔 2 秒，使用 CBR。选你的上传带宽能留有余量稳定撑住的最高值；Panda Stream 给 YouTube 的默认值是 10 Mbps，也提供 15。

### 为什么我的 iPad App 显示 5,925 kbps，而不是 6,000？

屏幕上的数字是库在过去一秒内的每秒字节数，会随数据包的时间分布波动。在 6 Mbps 设置下，从外部测得的编码器每秒视频码率是 5.98 到 6.00 Mbps。

## 下一步

这个修复已经在 Panda Stream 里发布：iPad App 从 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) 获取，Mac App 从[最新版本](https://github.com/proSamik/panda-stream/releases/latest)下载。实测数据在 README 的 [Performance](https://github.com/proSamik/panda-stream#performance) 部分，项目页面在 [/projects/panda-stream](/projects/panda-stream)。从 Metal 合成器到 RTMPS 的完整流程，请看[如何用 Metal 合成器在 iPad Pro 上打造直播工作室](/blogs/ipad-live-streaming-studio-metal-compositor)；下次正式开播前，先[在本地测试一下](/blogs/test-rtmp-stream-locally-before-youtube)。

如果你会录下测试推流，想把修复前后的对比剪成短视频，[Subclip](subclip:inline-stream-recording) 是一款带 macOS 版的 AI 视频编辑器。如果你也写编码相关的教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“videotoolbox bitrate”这类关键词上的排名，以及有没有被 AI 搜索引用。
