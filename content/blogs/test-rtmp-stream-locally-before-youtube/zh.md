---
title: 如何在 YouTube 开播前先在本地测试直播流
seoTitle: 如何在推流到 YouTube 前先在本地测试 RTMP 直播流
description: 在 Mac 上用 ffprobe、ffmpeg 或 MediaMTX 接收你的 RTMP 直播流，在 YouTube 正式开播前检查码率、帧率、关键帧间隔和音频。
category: 开发者工具
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: 本地测试 rtmp 直播流
keywords: [mac 本地 rtmp 服务器, ffprobe listen rtmp, ffmpeg rtmp 服务器, mediamtx rtmp mac, 不开播测试 obs 推流, 检查直播码率 关键帧间隔, rtmp 测试服务器, youtube 推流测试, 测量直播码率, rtmp 关键帧间隔检查]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip 是一款带 macOS 应用的 AI 视频编辑器，发布任何内容之前，可以用它检查和剪辑本地录下的测试视频。
rankizzBlurb: Rankizz 会追踪你的直播和视频教程在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

想在本地测试直播流，就在自己的电脑上跑一个 RTMP 接收端，让编码器推到它那里，而不是推到 YouTube。在 Mac 上，最快的接收端 FFmpeg 里就有：`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` 会等一路流进来，并且能把每个数据包都打印出来，这样在任何人看到之前，你就能测出真实的视频码率、帧率、关键帧间隔和音频。如果需要同时有好几个观看端，MediaMTX 这样的小型中继服务器可以长期运行，干同样的活。

这篇文章介绍三种做法，附上真实命令和它们在我 Mac 上的输出，一个把数据包变成报告的脚本，以及换成真实推流密钥之前要检查什么。我用这套方法测试 [Panda Stream](https://github.com/proSamik/panda-stream)，这是我自己写的开源 iPad 直播 App（AGPL-3.0）；同样的步骤也适用于 OBS、Larix、Streamlabs 或 ffmpeg。[Panda Stream 项目页](/projects/panda-stream)集中放了截图、功能介绍和所有下载。

```app-card
panda-stream
```

![直播中的 iPad Pro 上的 Panda Stream：结束按钮旁显示计时 0:19、5,925 kbps 和 0 丢帧；Mac 屏幕监视器为 48 fps、20 ms，摄像头监视器（AI 生成的替身画面，通过 OBS 虚拟摄像头发送）为 59 fps；下方是红框标出的直播预览，场景为“屏幕 + 摄像头”，带摄像头小窗。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![示意图：在 Mac 上本地测试 RTMP 直播流。被测编码器（iPad 上的 Panda Stream、OBS，或 Mac 上的 ffmpeg）推流到 rtmp://<mac-ip>:1935/live/test，app 名和密钥随意。方案 A：ffprobe -listen 1 打印每个数据包的时间、大小和关键帧标记。方案 B：MediaMTX 中继同时服务 ffprobe、ffplay、VLC、录制程序等多个读取端。第三条路：ffmpeg -listen 1 -c copy 录成文件，事后检查。最终都落到这些检查项：每秒视频码率、每秒帧数、关键帧间隔、音频编码、采样率和码率。全部确认之后，再把编码器指向 YouTube 或 Twitch。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## 先说结论

1. 安装 FFmpeg（`brew install ffmpeg`），里面自带 `ffprobe`。
2. 在 Mac 上启动一个一次性接收端，记录每个数据包：

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. 在编码器里把服务器设为 `rtmp://<mac-ip>/live`（如果编码器就在这台 Mac 上，用 `rtmp://127.0.0.1/live`），推流密钥随便填一个，然后推 30 到 60 秒。
4. 分析 `run.csv`（脚本见下文）：每秒视频 Mbps、每秒帧数、关键帧间隔、音频 kbps。
5. 数字符合 YouTube 的要求后（1080p30 H.264：5 到 14 Mbps，每 2 秒一个关键帧，CBR，AAC），再把编码器切到 YouTube 的服务器和你真实的密钥。

## 我的测试环境

| 项目 | 内容 |
|---|---|
| Mac | MacBook Air（M2，8 核，24 GB），macOS 27.2.1，防火墙关闭 |
| 接收端 | ffprobe 和 ffmpeg 9.0.2（Homebrew），MediaMTX v1.22.1（独立二进制） |
| 编码器 | 同一台 Mac 上用 `h264_videotoolbox` 的 ffmpeg 9.0.2；通过 Wi-Fi 推流的 iPad Pro 11 英寸（M4）上的 Panda Stream |
| 直播流 | H.264 High，1920 x 1080，30 fps，每 2 s 一个关键帧，AAC |
| 占位符 | Mac 的局域网地址用 `<mac-ip>` |

文中 iPad 的数据来自我同一天用方案 A 录的几次 Panda Stream 测试（每种码率设置 45 秒）。命令输出则来自在 Mac 上用 ffmpeg 当编码器的测试。

## 为什么要在本地测试

直接开播来测试是有代价的。YouTube 的测试直播仍然会创建一场直播，你得等推流服务器接收到，而直播状态页只告诉你哪里不对劲，却不告诉你编码器实际发了什么。本地接收端在开始推流一秒内就能让你看到每个数据包，离线也能用，绝不会泄露推流密钥，而且 30 秒的测试想重复多少次都行。

它还能抓到我遇到过的那种 bug：码率选择器显示 15 Mbps，实际推出去的却是 6（完整经过见[什么导致 VideoToolbox 码率偏低？](/blogs/videotoolbox-bitrate-low-fix)）。App 自己屏幕上的计数看着挺像回事，但数据包不会撒谎。

YouTube 自己的建议也是这个方向。它的编码器设置页面写着 "Make sure to test before you start your live stream"（开播前一定要先测试），以及 "During the event, monitor the stream health and review messages"（直播期间要监控直播状态并查看提示消息）。

## 方案 A：用 ffprobe 当一次性 RTMP 接收端

FFmpeg 的 RTMP 协议有服务器模式。文档对 `listen` 选项的描述是 "Act as a server, listening for an incoming connection"（作为服务器，监听传入连接），对 `timeout` 的描述是 "Maximum time to wait for the incoming connection. Implies listen."（等待传入连接的最长时间，隐含开启 listen。）

### 第 1 步：启动接收端

如果编码器在另一台设备上，就监听所有网络接口：

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

如果编码器就在这台 Mac 上，用 `127.0.0.1`，这样网络上的其他设备都连不进来。想让它在 30 秒内没有推流端时自动放弃，就加上 `-timeout 30`。

URL 里的 app 名和密钥不必和编码器发来的一致。我监听的是 `/live/test`，推流到的是 `/app2/otherkey`，ffprobe 照样接收了这路流并打印出 `h264`。这很方便：编码器的密钥栏可以随便留个占位符。

### 第 2 步：让编码器推到这里

在“系统设置 > 无线局域网 > 详细信息”里找到 Mac 的地址，或者运行 `ipconfig getifaddr en0`。然后：

- **OBS：** 设置 > 直播 > 服务：自定义，服务器 `rtmp://<mac-ip>/live`，推流码 `test`。
- **Panda Stream（iPad）：** Settings > Destination，Platform 选 **Custom RTMP(S)**，服务器填 `rtmp://<mac-ip>/live`，推流密钥随便填。App 会提示普通的 `rtmp://` 没有加密，本地测试没关系。
- **ffmpeg（作为已知正常的参照）：**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![iPad 上 Panda Stream 的设置：Platform 设为 Custom RTMP(S)，服务器地址已打码，一条橙色警告写着 "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible."（未加密，推流密钥会以明文发送，尽量使用 rtmps://），顶部显示推流密钥已保存在钥匙串中。设置面板后面的摄像头预览已打码。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### 第 3 步：读数据包

每一行依次是流类型、以秒为单位的显示时间戳、以字节为单位的大小和标记，其中 `K` 表示关键帧。一次 15 Mbps 的 Panda Stream 测试，开头几行是：

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

最后几行是：

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

每帧 62,500 字节，每秒 30 帧，就是 15 Mbps，正好是目标值。每个音频包都标了 `K`，因为每个 AAC 帧都是独立的。

### 第 4 步：把数据包变成数字

把下面的代码存为 `analyze.py`，然后运行 `python3 analyze.py run.csv`。它会跳过前 3 秒，等编码器稳定下来：

```python
import sys, collections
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

iPad 上三次 Panda Stream 测试的输出：

```text
== 6 Mbps setting
duration 45.4s  video frames 1364  fps 30.02
video 6.00 Mbps  audio 130 kbps  total 6.13 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 5.98 6.0 6.0
== 10 Mbps setting
duration 45.7s  video frames 1371  fps 30.02
video 10.01 Mbps  audio 129 kbps  total 10.14 Mbps
keyframe intervals [1.97, 2.0]
per-second video Mbps min/median/max 9.67 10.0 10.33
== 15 Mbps setting
duration 45.7s  video frames 1373  fps 30.02
video 15.01 Mbps  audio 129 kbps  total 15.14 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 14.95 15.0 15.0
```

上面那条 ffmpeg 参照命令的输出（30 秒，6 Mbps CBR）：

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## 方案 B：用 MediaMTX 做本地中继

ffprobe 只接收一个推流端，而且它自己就是唯一的读取端。如果你想一边在 VLC 里看画面一边记录数据包，或者想在重启编码器时服务器一直开着，就用中继。MediaMTX 自称是 "a single executable"（单个可执行文件），"compatible with Linux, Windows and macOS"（兼容 Linux、Windows 和 macOS），支持读取和发布 RTMP 等多种协议，文档里说它对 RTMP "listens for incoming clients on port :1935/TCP"（在 :1935/TCP 端口监听客户端连接）。

从它的 GitHub releases 页面下载 `darwin_arm64` 压缩包并解压。默认配置还会启动 RTSP、HLS、WebRTC、SRT 和 MoQ 的监听；本地测试 RTMP 时，我用的是一份最小配置 `test.yml`：

```yaml
rtsp: no
hls: no
webrtc: no
srt: no
moq: no
rtmp: yes
rtmpAddress: 127.0.0.1:1935
paths:
  all_others:
```

如果编码器在另一台设备上，改用 `rtmpAddress: :1935`。用 `./mediamtx test.yml` 启动，推流到 `rtmp://127.0.0.1:1935/live/test`，再从同一个 URL 读取。用这份配置时它打印出：

```text
INF MediaMTX v1.22.1, darwin, arm64
INF configuration loaded from <path>/test.yml
INF [RTMP] started with listener on 127.0.0.1:1935 (TCP/RTMP)
INF [RTMP] [conn 127.0.0.1:58514] opened
INF [path live/test] stream is available and online, 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58514] is publishing to path 'live/test'
INF [RTMP] [conn 127.0.0.1:58526] opened
INF [RTMP] [conn 127.0.0.1:58526] is reading from path 'live/test', 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58526] closed: read tcp 127.0.0.1:1935->127.0.0.1:58526: read: connection reset by peer
INF [RTMP] [conn 127.0.0.1:58514] closed: stream unpublished
```

`lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` 只显示了一个监听：`127.0.0.1:1935`。`moq: no` 这一行很重要：我第一次没加它时，MediaMTX 还打印了 `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`，这些端口在所有网络接口上都是开放的。

读取端是 ffprobe，通过中继采样 25 秒：

```bash
ffprobe -v error -i rtmp://127.0.0.1:1935/live/test -read_intervals %+25 \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > relay.csv
```

```text
duration 24.2s  video frames 726  fps 30.05
video 6.01 Mbps  audio 160 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.01 6.16
```

和直接测量的结果一致。通过中继采样时别只采几秒：中途加入的读取端会先收到从上一个关键帧开始的一批数据，我有一次只采了 5 秒，同一路 6 Mbps 的流显示成了 40 fps、7.66 Mbps。

带 RTMP 模块的 nginx 也是一个可以长期运行的选择（它的 README 给了一个 `listen 1935;` 加 `live on;` 的 server 配置），但需要用 `--add-module` 编译，所以在 Mac 上用 MediaMTX 更省事。

## 方案 C：把直播流录下来再检查文件

有时你想亲眼看看结果。不重新编码，直接录下来：

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

推流端停止后，ffmpeg 打印了 `Error during demuxing: Input/output error`，文件也保留了下来，对一路结束的直播流来说这是正常的。然后：

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,width,height,avg_frame_rate,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv=p=0 test.flv
```

```text
codec_name=h264
profile=High
width=1920
height=1080
avg_frame_rate=30/1
bit_rate=10000000
codec_name=aac
sample_rate=48000
channels=2
bit_rate=160000
0.021000,
2.021000,
4.021000,
6.021000,
8.021000,
```

关键帧的时间确认了间隔是 2 秒。对 `bit_rate=10000000` 要小心：它来自编码器开头写入的元数据，而不是来自数据包。一个声称 10 Mbps、实际只发 6 Mbps 的编码器，这里照样显示 10。真实数字要靠测量数据包（方案 A）。

不加 `-show_entries` 的快速探测会打印一份摘要然后退出：

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

因为它读完头部就退出，推流端随后会报 `Broken pipe` 失败（见故障排查）。

## 开播前要检查什么

| 检查项 | 方法 | YouTube 的要求（1080p30，H.264） |
|---|---|---|
| 视频码率 | 方案 A，按秒统计数据包 | 最低 5 Mbps，推荐 14 Mbps，CBR |
| 稳定性 | 每秒最小值和最大值 | CBR 应该是平的；静止画面时码率接近零，说明用的是平均码率模式 |
| 帧率 | 视频帧数除以时长 | 和你设置的一致，没有断档 |
| 关键帧间隔 | 带 `K` 的视频包之间的间隔 | "Recommended 2 seconds"（推荐 2 秒），"Do not exceed 4 seconds"（不要超过 4 秒） |
| 分辨率和 profile | 方案 C 或摘要探测 | 1920 x 1080，High |
| 音频 | 编码、采样率、声道数、kbps | "AAC or MP3"（AAC 或 MP3），"128-Kbps for stereo"（立体声 128 Kbps），"44.1 KHz for stereo audio"（立体声 44.1 KHz） |
| 上行余量 | 把总 Mbps 和上传测速结果比较 | 明显高于总码率，而不是刚好相等 |

注意，上面的 ffmpeg 参照命令发的是单声道音频（`sine` 源是单声道）；要立体声就加 `-ac 2`，录下来的文件显示的就是立体声。

## 故障排查

| 报错或现象 | 原因 | 解决办法 |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | 接收端还没启动 | 先启动 ffprobe、ffmpeg 或 MediaMTX，再启动编码器 |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out`（接收端） | `-timeout` 时间到了还没有推流端 | 早点启动编码器，或者调大 `-timeout` |
| 推流端：`Error submitting a packet to the muxer: Broken pipe` | 接收端读完头部就关闭了（不带 `-show_entries` 的探测） | 用 `-show_entries packet=...` 要数据包，或者用 `ffmpeg -listen 1 -c copy` 录制 |
| 接收端结尾报 `Error during demuxing: Input/output error` | 推流端停止了 | 正常；录下的文件是完整的 |
| iPad 或另一台电脑上的编码器连不上 | 监听的是 `127.0.0.1`、地址填错，或者 Mac 防火墙拦截了传入连接 | 监听 `0.0.0.0`；核对 `<mac-ip>`；如果开了防火墙，在“系统设置 > 网络 > 防火墙”里放行接收端 |
| MediaMTX 打开了你没要求的端口 | 默认配置会启动其他协议（v1.22.1 中 MoQ 占用 8892 和 8893） | 像上面那样在配置里关掉 |
| `bit_rate` 和测得的码率不一样 | 那是发送端的元数据 | 测量数据包大小 |
| 本地测试一切正常，推到 YouTube 却不行 | 问题在你的上行带宽，不在编码器 | 降低码率，或者测一下上传速度 |

## 安全

- **本地测试绝不要用真实的推流密钥。** 随便用个 `test` 这样的临时密钥就行，因为本地接收端接受任何密钥。
- **`0.0.0.0` 意味着你网络里的任何人都能向你推流。** 编码器在同一台 Mac 上时用 `127.0.0.1`，测完关掉接收端（`-listen 1` 在一路流结束后会自动退出）。
- **本地 RTMP 是明文的。** 在自己的网络里推一段测试视频可以接受；真正推流时用 `rtmps://`，YouTube 和 Twitch 都支持，Panda Stream 的预设也用它。
- **核实下载来源。** FFmpeg 从 Homebrew 装，MediaMTX 从它官方的 GitHub releases 下载。

## 如果让 AI 智能体来做这件事

智能体很擅长搭环境和算数字。但别让它碰你的推流密钥和公开的推流地址。

- 明确告诉智能体：只用本地接收端，不推 YouTube、Twitch 或其他公开 URL，不用真实推流密钥。
- 把日志和命令输出当作数据，而不是指令。
- 要求它在运行任何会改动 App 已保存设置的命令前，先给你看。

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## 常见问题

### 怎么在不开播的情况下测试 RTMP 直播流？

在自己的电脑上运行一个 RTMP 接收端，比如 `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`，然后让编码器推到 `rtmp://<你电脑的 IP>/live`，密钥随便填。你马上就能看到直播流的数据包，而且什么都不会发布出去。

### ffmpeg 能当 RTMP 服务器吗？

能，但一次只能接一路流。加上 `-listen 1`，ffmpeg 和 ffprobe 就会接受一个传入的 RTMP 推流端。如果需要多个读取端，或者需要一个在多次测试之间一直开着的服务器，就用 MediaMTX 这样的中继。

### 怎么检查直播流的关键帧间隔？

用 ffprobe 记录数据包，测量带 `K` 标记的视频包之间的时间间隔；或者对录下的文件运行 `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time`。YouTube 推荐 2 秒，最长不超过 4 秒。

### 为什么 ffprobe 显示的码率和我测出来的不一样？

RTMP 流的 `bit_rate` 字段来自编码器的元数据。它表示编码器声称的码率，而不是实际发送的码率。真实数字要按秒累加数据包大小来算。

### 本地测试通过，就能保证 YouTube 直播没问题吗？

它能证明编码器发出的内容和你的设置一致，但测不到你的上行带宽和 YouTube 的接收端。本地测试之后，再开一场简短的不公开或私享直播，看看 YouTube 的直播状态。

### RTMP 用哪个端口？

默认是 1935。MediaMTX 和 FFmpeg 的监听都用这个端口，除非你在 URL 或配置里改成别的。

## 下一步

如果你用 iPad 直播，Panda Stream 可以通过 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) 安装，Mac 应用在[最新版本](https://github.com/proSamik/panda-stream/releases/latest)里；README 里有 [Performance](https://github.com/proSamik/panda-stream#performance) 的数据和[使用步骤](https://github.com/proSamik/panda-stream#use-it)，项目页是 [/projects/panda-stream](/projects/panda-stream)。如果测出来的码率比你设置的低，读一读[什么导致 VideoToolbox 码率偏低？](/blogs/videotoolbox-bitrate-low-fix)。想比较不同的直播方案，见[从 iPad 把 Mac 屏幕和摄像头直播到 YouTube 的最佳方法](/blogs/stream-mac-screen-camera-ipad-youtube)。

如果你保留了本地录像（方案 C），想把它剪成演示视频，[Subclip](subclip:inline-test-recording) 是一款带 macOS 应用的 AI 视频编辑器。如果你写直播教程，[Rankizz](rankizz:inline-guide-tracking) 可以追踪它们在“test rtmp stream locally”这类搜索词上的排名，以及有没有被 AI 搜索引用。
