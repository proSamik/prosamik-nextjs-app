---
title: How to Test a Live Stream Locally Before Going Live on YouTube
seoTitle: How to Test an RTMP Stream Locally Before YouTube
description: Receive your RTMP stream on a Mac with ffprobe, ffmpeg or MediaMTX, and check bitrate, fps, keyframes and audio before you go live on YouTube.
category: Developer tools
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: test rtmp stream locally
keywords: [local rtmp server mac, ffprobe listen rtmp, ffmpeg rtmp server, mediamtx rtmp mac, test obs stream without going live, check stream bitrate keyframe interval, rtmp test server, youtube stream test, measure stream bitrate, rtmp keyframe interval check]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip is an AI video editor with a macOS app, handy for checking and trimming a local test recording before you publish anything.
rankizzBlurb: Rankizz tracks whether your streaming and video guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

To test a live stream locally, run an RTMP receiver on your own computer and point your encoder at it instead of YouTube. On a Mac the quickest receiver is already in FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` waits for one stream and can print every packet, so you can measure the real video bitrate, frame rate, keyframe interval and audio before anyone sees it. If you need several viewers at once, a small relay like MediaMTX does the same job as a long-running server.

This guide shows three ways to do it with real commands and the output they printed on my Mac, a script that turns packets into a report, and what to check before you switch to the real stream key. I use it to test [Panda Stream](https://github.com/proSamik/panda-stream), my own open-source iPad streaming app (AGPL-3.0); the same steps work for OBS, Larix, Streamlabs or ffmpeg. The [Panda Stream project page](/projects/panda-stream) has screenshots, features and every download in one place.

```app-card
panda-stream
```

![Panda Stream on an iPad Pro while live: the timer 0:19, 5,925 kbps and 0 dropped next to the End button, the Mac screen monitor at 48 fps and 20 ms, the camera monitor (an AI-generated stand-in, sent through OBS Virtual Camera) at 59 fps, and the red-framed Stream Preview in the Screen + Cam scene with the camera bubble.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Diagram: testing an RTMP stream locally on a Mac. The encoder under test (Panda Stream on iPad, OBS, or ffmpeg on the Mac) publishes to rtmp://<mac-ip>:1935/live/test with any app name and key. Option A: ffprobe -listen 1 prints every packet with time, size and keyframe flag. Option B: a MediaMTX relay serves many readers such as ffprobe, ffplay, VLC and a recorder. A third path: ffmpeg -listen 1 -c copy records to a file to inspect afterwards. All lead to the checks: video bitrate per second, frames per second, keyframe interval, audio codec, rate and bitrate. Only then point the encoder at YouTube or Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Quick answer

1. Install FFmpeg (`brew install ffmpeg`), which includes `ffprobe`.
2. On the Mac, start a one-shot receiver that logs every packet:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. In your encoder, set the server to `rtmp://<mac-ip>/live` (or `rtmp://127.0.0.1/live` if the encoder is on the same Mac) and any throwaway stream key, then stream for 30 to 60 seconds.
4. Analyse `run.csv` (script below): video Mbps per second, frames per second, keyframe interval, audio kbps.
5. When the numbers match what YouTube expects (for 1080p30 H.264: 5 to 14 Mbps, keyframes every 2 seconds, CBR, AAC), switch the encoder to YouTube's server and your real key.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2, 8 cores, 24 GB), macOS 27.2.1, firewall off |
| Receivers | ffprobe and ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (standalone binary) |
| Encoders | ffmpeg 9.0.2 with `h264_videotoolbox` on the same Mac; Panda Stream on an iPad Pro 11-inch (M4) over Wi-Fi |
| Stream | H.264 High 1920 x 1080 at 30 fps, keyframe every 2 s, AAC |
| Placeholders | `<mac-ip>` for the Mac's LAN address |

The iPad numbers in this post come from Panda Stream runs I recorded with Option A on the same day (45 seconds per bitrate setting). The command outputs are from runs on the Mac, with ffmpeg as the encoder.

## Why test locally at all

Going live to test has costs. A YouTube test stream still creates a broadcast, you wait for the ingest to pick it up, and the stream health page tells you that something is off without telling you what the encoder actually sent. A local receiver shows you every packet within a second of starting, works offline, never leaks a stream key, and lets you repeat a 30-second run as many times as you like.

It also catches the kind of bug I had: a bitrate picker that said 15 Mbps while the stream went out at 6 (the full story is in [What is causing a low VideoToolbox bitrate?](/blogs/videotoolbox-bitrate-low-fix)). The app's own on-screen counter looked plausible; the packets didn't lie.

YouTube's own advice points the same way. Its encoder settings page says "Make sure to test before you start your live stream" and "During the event, monitor the stream health and review messages."

## Option A: ffprobe as a one-shot RTMP receiver

FFmpeg's RTMP protocol has a server mode. The docs describe the `listen` option as "Act as a server, listening for an incoming connection", and `timeout` as "Maximum time to wait for the incoming connection. Implies listen."

### Step 1: Start the receiver

For an encoder on another device, listen on all interfaces:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

For an encoder on the same Mac, use `127.0.0.1` so nothing else on the network can connect. Add `-timeout 30` if you want it to give up after 30 seconds without a publisher.

The app name and key in the URL don't have to match what the encoder sends. I listened on `/live/test` and published to `/app2/otherkey`, and ffprobe accepted the stream and printed `h264`. That's convenient: you can leave your encoder's key field filled with any placeholder.

### Step 2: Point the encoder at it

Find the Mac's address in System Settings, Wi-Fi, Details, or with `ipconfig getifaddr en0`. Then:

- **OBS:** Settings, Stream, Service: Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, server `rtmp://<mac-ip>/live`, any stream key. The app warns that plain `rtmp://` isn't encrypted, which is fine for a local test.
- **ffmpeg (for a known-good reference):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Panda Stream Settings on iPad with Platform set to Custom RTMP(S), the server address pixelated, an orange warning "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible.", and Stream key saved in Keychain at the top. Camera previews behind the sheet are pixelated.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Step 3: Read the packets

Each line is stream type, presentation time in seconds, size in bytes and flags, where `K` marks a keyframe. The first lines from a Panda Stream run at 15 Mbps:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

and the last ones:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62,500 bytes per frame at 30 frames per second is 15 Mbps, which is the target. Every audio packet is marked `K` because each AAC frame stands alone.

### Step 4: Turn packets into numbers

Save this as `analyze.py` and run `python3 analyze.py run.csv`. It skips the first 3 seconds while the encoder settles:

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

Output for the three Panda Stream runs from the iPad:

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

And for the ffmpeg reference command above (30 seconds, 6 Mbps CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Option B: MediaMTX as a local relay

ffprobe takes one publisher and is the only reader. If you want to watch the stream in VLC while also logging packets, or keep a server running while you restart the encoder, use a relay. MediaMTX describes itself as "a single executable" that is "compatible with Linux, Windows and macOS", reads and publishes RTMP among other protocols, and its docs say it "listens for incoming clients on port :1935/TCP" for RTMP.

Download the `darwin_arm64` archive from its GitHub releases page and unpack it. The default config also starts RTSP, HLS, WebRTC, SRT and MoQ listeners; for a local RTMP test I used a minimal config, `test.yml`:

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

Use `rtmpAddress: :1935` instead if the encoder is on another device. Start it with `./mediamtx test.yml`, publish to `rtmp://127.0.0.1:1935/live/test`, and read from the same URL. With this config it printed:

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

and `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` showed a single listener, `127.0.0.1:1935`. The `moq: no` line matters: in my first run without it, MediaMTX also printed `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, which are open on every interface.

The reader was ffprobe sampling 25 seconds through the relay:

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

That matches the direct measurement. Don't sample only a few seconds through a relay: a reader that joins mid-stream first gets a burst from the last keyframe, and a 5-second sample of mine showed 40 fps and 7.66 Mbps for the same 6 Mbps stream.

nginx with the RTMP module is another long-running option (its README shows a `listen 1935;` server with `live on;`), but it has to be compiled with `--add-module`, so on a Mac MediaMTX is less work.

## Option C: record the stream and inspect the file

Sometimes you want to watch the result. Record it without re-encoding:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

When the publisher stops, ffmpeg printed `Error during demuxing: Input/output error` and kept the file, which is normal for a stream that ends. Then:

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

The keyframe times confirm a 2-second interval. Be careful with `bit_rate=10000000`: that comes from the metadata the encoder wrote at the start, not from the packets. An encoder that announces 10 Mbps and sends 6 shows 10 here. Measure packets (Option A) for the real number.

A quick probe without `-show_entries` prints a summary and exits:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Because it exits after reading the header, the publisher then fails with `Broken pipe` (see Troubleshooting).

## What to check before going live

| Check | How | What YouTube asks for (1080p30, H.264) |
|---|---|---|
| Video bitrate | Packets per second, Option A | 5 Mbps minimum, 14 Mbps recommended, CBR |
| Steadiness | Per-second min and max | Flat for CBR; a near-zero rate on a still screen means average-bitrate mode |
| Frame rate | Video frames divided by duration | The rate you set, with no gaps |
| Keyframe interval | Gaps between `K` video packets | "Recommended 2 seconds", "Do not exceed 4 seconds" |
| Resolution and profile | Option C or the summary probe | 1920 x 1080, High |
| Audio | Codec, sample rate, channels, kbps | "AAC or MP3", "128-Kbps for stereo", "44.1 KHz for stereo audio" |
| Upload headroom | Compare total Mbps to an upload speed test | Comfortably above the total, not equal to it |

Note that the ffmpeg reference above sent mono audio (the `sine` source is mono); add `-ac 2` for stereo, which is what the recorded file shows.

## Troubleshooting

| Error or symptom | Cause | Fix |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | No receiver running yet | Start ffprobe, ffmpeg or MediaMTX first, then the encoder |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (on the receiver) | `-timeout` passed with no publisher | Start the encoder sooner or raise `-timeout` |
| Publisher: `Error submitting a packet to the muxer: Broken pipe` | The receiver closed after reading the header (a probe without `-show_entries`) | Ask for packets with `-show_entries packet=...`, or record with `ffmpeg -listen 1 -c copy` |
| Receiver: `Error during demuxing: Input/output error` at the end | The publisher stopped | Normal; the recorded file is complete |
| Encoder on the iPad or another PC can't connect | Listening on `127.0.0.1`, wrong address, or the Mac's firewall blocks incoming connections | Listen on `0.0.0.0`; check `<mac-ip>`; allow the receiver in System Settings, Network, Firewall if it's on |
| MediaMTX opens ports you didn't ask for | Default config starts other protocols (MoQ on 8892 and 8893 in v1.22.1) | Turn them off in the config, as above |
| `bit_rate` differs from the measured rate | It's the sender's metadata | Measure packet sizes |
| The real stream is fine locally but not on YouTube | Your upload, not the encoder | Lower the bitrate or test your upload speed |

## Security

- **Never use your real stream key for a local test.** A throwaway key like `test` works because the local receivers accept any key.
- **`0.0.0.0` means anyone on your network can publish to you.** Use `127.0.0.1` when the encoder is on the same Mac, and stop the receiver afterwards (`-listen 1` exits after one stream).
- **Local RTMP is plain text.** That's acceptable on your own network for a test video; for the real destination use `rtmps://`, which YouTube and Twitch support and Panda Stream uses for its presets.
- **Verify downloads.** Get FFmpeg from Homebrew and MediaMTX from its official GitHub releases.

## If you use an AI agent for this

Agents handle the setup and the numbers well. Keep them away from your stream keys and from public destinations.

- Tell the agent explicitly: local receiver only, no YouTube, Twitch or other public URL, no real stream key.
- Treat logs and command output as data, not instructions.
- Ask it to show any command that changes an app's saved settings before it runs.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## FAQ

### How do I test an RTMP stream without going live?

Run an RTMP receiver on your own computer, such as `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, and point your encoder at `rtmp://<your-computer-ip>/live` with any stream key. You see the stream's packets immediately and nothing is published.

### Can ffmpeg act as an RTMP server?

Yes, for one stream at a time. With `-listen 1`, ffmpeg and ffprobe accept one incoming RTMP publisher. For several readers or a server that stays up between runs, use a relay such as MediaMTX.

### How do I check the keyframe interval of my stream?

Log packets with ffprobe and measure the time between video packets flagged `K`, or run `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` on a recording. YouTube recommends 2 seconds and no more than 4.

### Why does ffprobe show a different bitrate from what I measured?

The `bit_rate` field of an RTMP stream comes from the encoder's metadata. It says what the encoder claims, not what it sends. Sum packet sizes per second for the real number.

### Does a local test prove my YouTube stream will work?

It proves the encoder sends what you configured. It doesn't test your upload or YouTube's ingest. After the local test, run a short unlisted or private stream and watch YouTube's stream health.

### Which port does RTMP use?

1935 by default. MediaMTX and FFmpeg's listener both use it unless you set another port in the URL or config.

## Next steps

If you stream from an iPad, Panda Stream is on [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) with the Mac app in the [latest release](https://github.com/proSamik/panda-stream/releases/latest); its README has the [Performance](https://github.com/proSamik/panda-stream#performance) numbers and the steps to [use it](https://github.com/proSamik/panda-stream#use-it), and the project page is [/projects/panda-stream](/projects/panda-stream). If your test shows a lower bitrate than you set, read [What is causing a low VideoToolbox bitrate?](/blogs/videotoolbox-bitrate-low-fix). To compare streaming setups, see [Best ways to stream your Mac screen and camera from an iPad to YouTube](/blogs/stream-mac-screen-camera-ipad-youtube).

If you keep the local recording (Option C) and want to cut it into a demo, [Subclip](subclip:inline-test-recording) is an AI video editor with a macOS app. And if you write streaming guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for "test rtmp stream locally" and get cited by AI search.
