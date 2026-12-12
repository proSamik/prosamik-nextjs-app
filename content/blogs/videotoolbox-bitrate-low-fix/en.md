---
title: What is Causing a Low VideoToolbox Bitrate? Fixing a 15 Mbps Stream That Encodes at 6
seoTitle: Low VideoToolbox Bitrate? Fix a 15 Mbps Stream Stuck at 6
description: Why a VideoToolbox H.264 stream comes out at 6 Mbps when you picked 15, how to measure it with ffprobe, and which bitrate settings to use for live streaming.
category: Developer tools
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: videotoolbox bitrate
keywords: [videotoolbox bitrate too low, videotoolbox constant bitrate, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit bitrate, measure rtmp bitrate ffprobe, ios live stream bitrate, youtube 1080p bitrate]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip is an AI video editor with a macOS app, useful for cutting a recorded test stream or a bitrate before-and-after into a short clip.
rankizzBlurb: Rankizz tracks whether your video-encoding and streaming guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

A low VideoToolbox bitrate almost always has one of three causes: the bitrate you picked never reaches the encoder (it sets a different link, or the encoder gets a value fixed in code), the encoder runs in average-bitrate mode on an easy picture and simply needs fewer bits, or the number you look at is not the encoded bitrate at all (a header value or a smoothed upload counter). In my case it was the first one. My iPad streaming app had a 15 Mbps choice in Settings, but the stream that reached YouTube was always 6 Mbps, because 15 Mbps only set the Mac-to-iPad link and the encoder for the stream had `bitRate: 6_000_000` written into it.

This post walks through that bug, the measurement that proved it, the fix, and what the VideoToolbox bitrate properties actually promise according to Apple's own headers. The app is [Panda Stream](https://github.com/proSamik/panda-stream), my own open-source iPad streaming studio (AGPL-3.0), so all the code here is real and public. The measurement method works for any RTMP encoder: OBS, Larix, ffmpeg or your own app. The [Panda Stream project page](/projects/panda-stream) has screenshots, features and every download in one place.

```app-card
panda-stream
```

![Panda Stream on an iPad Pro while live: the timer 0:19, 5,925 kbps and 0 dropped next to the End button, the Mac screen monitor at 48 fps and 20 ms, the camera monitor (an AI-generated stand-in, sent through OBS Virtual Camera) at 59 fps, and the red-framed Stream Preview in the Screen + Cam scene with the camera bubble.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Diagram: two bitrate settings on two different links. Link 1, Mac to iPad over local Wi-Fi: the Mac screen from Panda Stream Sender is encoded as HEVC at the Mac to iPad quality (1440p60 at 15 Mbps by default, 1080p60 at 10, 1080p30 at 6), then the iPad decodes and composites the program. Link 2, iPad to YouTube over your upload: before the fix the Publisher had bitRate 6_000_000 fixed in code; after the fix Settings, Destination has a Video bitrate picker with 6, 10 or 15 Mbps saved per platform, feeding H.264 1080p30 CBR over RTMPS to YouTube. Picking 15 Mbps for link 1 never changed link 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Quick answer

1. **Measure what is actually sent.** Point the encoder at a local RTMP listener and sum packet sizes per second: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Don't trust the bitrate in the stream header; it is whatever the sender wrote there.
2. **If it is a flat 6.00 Mbps no matter what you pick,** the setting is not wired to the encoder. Trace the value from the UI to the `VTCompressionSession` (or to `VideoCodecSettings` if you use HaishinKit).
3. **If it is far below the target on a static screen,** the encoder is in average-bitrate mode and the picture is easy. `kVTCompressionPropertyKey_AverageBitRate` is a long-term target, "not a hard limit". Use `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 and iOS 16 or later) if your ingest wants a steady rate.
4. **If it overshoots,** add `kVTCompressionPropertyKey_DataRateLimits` (a hard cap in bytes per window) next to the average bitrate.
5. **Check the result again** with the same listener: per-second video bitrate, frames per second and keyframe interval.

## What I tested on

| Item | Value |
|---|---|
| Mac | MacBook Air (M2, 8 cores, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), Panda Stream build with the fix |
| Receiver | ffprobe 9.0.2 with `-listen 1`, on the Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, keyframe every 2 s, AAC |
| RTMP library on the iPad | HaishinKit 2.3.3 |
| Panda runs | 45 s per setting (6, 10, 15 Mbps) over the local network |
| Mac-only runs | 30 s each, ffmpeg 9.0.2 `h264_videotoolbox` pushing to `127.0.0.1` |
| Placeholders | `<mac-ip>` for the Mac's LAN address |

## The symptom: 15 Mbps chosen, 6 Mbps sent

Panda Stream has two halves. Panda Stream Sender on the Mac captures the screen and sends it to the iPad; Panda Stream on the iPad mixes the screen with a camera and streams the result to YouTube or Twitch. The iPad's Settings had a **Quality** picker whose top choice read "1440p, 60 fps (15 Mbps)". It looked like the stream quality. It wasn't.

The live readout on the iPad said the same thing every time: about 6,000 kbps. This screenshot is from a test stream before the fix:

![The top bar of Panda Stream on iPad while live: Settings, Follow and Chat buttons on the left, and on the right the stream timer 0:19, 5,925 kbps, 0 dropped, and the End button.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5,925 kbps with "15 Mbps" selected is not noise. It is a number that doesn't move, which means a constant somewhere.

## Cause 1: the setting never reached the encoder

There were two encoders and two bitrates, on two different links:

- **Mac to iPad.** The Mac encodes its screen as HEVC and sends it over local Wi-Fi. The Quality picker set this link: 1440p60 at 15 Mbps (the default), 1080p60 at 10 Mbps or 1080p30 at 6 Mbps.
- **iPad to YouTube.** The iPad composites the program at 1080p30, encodes it as H.264 and publishes it over RTMPS. This is the only bitrate YouTube ever sees.

The second encoder's settings were a static constant in `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

So 15 Mbps did make the Mac-to-iPad picture sharper (the iPad had a better source to composite), but the program going to YouTube was always re-encoded at 6 Mbps. That value was a sensible Twitch default when it was written, and nothing in the UI said otherwise.

This is the most common shape of a "low VideoToolbox bitrate" bug: VideoToolbox did exactly what it was told. If your number is a suspiciously round value that never changes, look for the place where the encoder is configured, not at the encoder.

## How I measured it

You can't fix what you can't see, and the iPad's own readout is a smoothed upload counter. I wanted the bitrate of the encoded video itself, per second, from outside the app. ffprobe can act as an RTMP server: with `-listen 1` it waits for one publisher, and with `-show_entries packet=...` it prints one line per audio or video packet. FFmpeg's protocol docs describe `listen` as "Act as a server, listening for an incoming connection."

On the Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

On the iPad, in Panda Stream's Settings, Destination, I chose **Custom RTMP(S)**, set the server to `rtmp://<mac-ip>/live` with a throwaway stream key (ffmpeg's listener accepts any app name and key), then pressed Go Live for 45 seconds and End. The first lines of the file look like this (stream type, presentation time in seconds, size in bytes, flags; `K` marks a keyframe):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Then a short Python script turns packets into numbers. It skips the first 3 seconds (the encoder ramps up), sums the video bytes per second, and measures the gaps between keyframes:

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

The full step-by-step for setting up a local receiver, including MediaMTX as an alternative, is in [How to test a live stream locally before going live on YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## The fix: pass the bitrate in at Go Live

The fix was four small commits on the iPad side.

**1. The publisher takes a bitrate instead of owning one.** `videoSettings` became a function, and `start(url:key:bitRate:)` passes the value down to `setVideoSettings`:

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

**2. Three choices with a default per platform.** Twitch and YouTube want different things, so the default follows the destination:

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

**3. The choice is saved per platform** in `StudioModel` (a dictionary keyed by platform, stored under `streamBitrate.v1`) and read at Go Live: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. The picker sits where people look for it.** It is in Settings, Destination, labelled **Video bitrate**, disabled while live, with a footer: "The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live." The old Quality picker was renamed **Mac to iPad quality** so the two can't be confused again. A unit test pins the defaults (`.twitch` gives 6, `.youtube` and `.custom` give 10).

A note on the YouTube number: YouTube's encoder settings page lists 1080p at 30 fps with H.264 at a minimum of 5 Mbps and a recommended 14 Mbps (and 4 and 10 Mbps for AV1 or H.265). So 10 Mbps is a safe default that most uploads can sustain, and 15 Mbps is there if yours can.

## Before and after, measured

Same iPad, same Mac, same receiver, 45 seconds per setting. Before the fix there was nothing to measure per setting: every choice sent the fixed 6 Mbps, which is the first row. After the fix:

| Video bitrate setting | Measured video | Per second (min, median, max) | Frames, fps | Keyframe interval | Audio |
|---|---|---|---|---|---|
| Before the fix (any choice) | 6 Mbps, fixed in code | | | | |
| 6 Mbps | 6.00 Mbps | 5.98, 6.00, 6.00 | 1,364 over 45.4 s, 30.02 | 1.97 to 2.00 s | about 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67, 10.00, 10.33 | 1,371 over 45.7 s, 30.02 | 1.97 to 2.00 s | about 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95, 15.00, 15.00 | 1,373 over 45.7 s, 30.02 | 1.97 to 2.00 s | about 129 kbps |

No frames were missing in any run (30 fps for the whole duration), and the keyframe interval stayed at 2 seconds, which is what YouTube recommends ("Keyframe frequency: Recommended 2 seconds", "Do not exceed 4 seconds").

![Line chart of Panda Stream's program video bitrate per second after the fix, over 45 seconds, received by ffprobe -listen 1 on a Mac. Three flat lines after a one-second ramp: the 6 Mbps setting measured 6.00 Mbps, the 10 Mbps setting measured 10.01 Mbps with small wiggles between 9.7 and 10.3 in the first five seconds, and the 15 Mbps setting measured 15.01 Mbps. Before the fix every choice was sent at 6 Mbps.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

The lines are flat because the encoder runs in constant bitrate mode, which is the subject of the next section.

## Cause 2: average bitrate mode on an easy picture

Even with the right number wired in, VideoToolbox can produce far fewer bits than you asked for. That isn't a bug; it's what the average bitrate property means. Apple's header (`VTCompressionProperties.h`) says:

- `kVTCompressionPropertyKey_AverageBitRate`: "The long-term desired average bit rate in bits per second." and "This is not a hard limit; the bit rate may peak above this." The overview adds: "It is a soft limit, so the encoder may overshoot or undershoot."
- `kVTCompressionPropertyKey_DataRateLimits`: "Zero, one or two hard limits on data rate." Each limit is "a data size in bytes and a duration in seconds", passed as "a CFArray of an even number of CFNumbers, alternating between bytes and seconds." The overview: "The encoder will not overshoot."
- `kVTCompressionPropertyKey_ConstantBitRate`: "Requires that the encoder use a Constant Bit Rate algorithm." It is available from macOS 13 and iOS 16, it "is not compatible with kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, and kVTCompressionPropertyKey_VariableBitRate", "the encoder will pad the frame if they are smaller than they need to be", and "kVTCompressionPropertyKey_ExpectedFrameRate should be set along with kVTCompressionPropertyKey_ConstantBitRate to ensure effective CBR rate control."

Apple also says CBR "is not recommended for general streaming or export scenarios. It is intended for interoperability with certain streaming CDNs which specifically require that data rates not drop even during low motion and activity scenes." Live ingest servers like YouTube's are in that group: YouTube's encoder page lists "Bitrate encoding: CBR".

To see the difference on real hardware, I ran ffmpeg's `h264_videotoolbox` encoder on the Mac, which uses the same VideoToolbox properties (its `-constant_bit_rate` option is documented as "Require constant bit rate (macOS 13 or newer)"), and pushed 30 seconds to the same kind of local listener. Two sources: `smptehdbars` (a still test pattern, like a static slide or an idle desktop) and `testsrc2` (constant motion).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Source | Mode (target 15 Mbps) | Measured video | Per second (min, median, max) |
|---|---|---|---|
| Still test pattern | Average (`-b:v 15M`) | 0.03 Mbps | 0.02, 0.04, 0.04 |
| Still test pattern | Constant (`-constant_bit_rate 1`) | 15.02 Mbps | 15.00, 15.00, 15.00 |
| Moving test pattern | Average | 14.39 Mbps | 12.49, 14.65, 15.40 |
| Moving test pattern | Constant | 15.02 Mbps | 15.00, 15.00, 15.00 |

At 6 Mbps on the moving pattern both modes landed close to the target (6.02 Mbps average mode with 5.63 to 6.27 per second, 6.01 Mbps CBR with 5.80 to 6.16).

So if you stream a code editor or slides in average mode, the measured bitrate can be a tiny fraction of the target, and the first scroll or scene change then has to ramp up from almost nothing. On a still picture that is fine for quality, but a receiver that expects a steady rate gets something very different from what you configured. CBR pads the stream to a steady rate; the cost is upload bandwidth spent on padding.

## How HaishinKit maps these settings

If you use HaishinKit, `VideoCodecSettings.bitRateMode` picks the VideoToolbox key, and only average mode gets a data rate cap. From `VideoCodecSettings.swift` in 2.3.3:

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

With `.average`, the default cap is 1.5 times the bitrate (in bytes) per 1 second. With `.constant`, `bitRate` goes to `kVTCompressionPropertyKey_ConstantBitRate` and no data rate limit is set, which matches Apple's "not compatible" rule. Panda Stream uses `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (no B-frames) and `expectedFrameRate: 30`, which is why the measured lines are flat.

## If you use VideoToolbox directly

The same choices, without a library. For a live stream to YouTube or Twitch:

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

Apple's header notes that CBR "is not supported in all encoders or in all encoder operating modes. kVTPropertyNotSupportedErr will be returned when this option is not supported", hence the fallback. Also from the headers: bitrate settings "only have an effect when timing information is provided for source frames", so give every frame a real presentation timestamp and duration. Panda Stream stamps each composited frame with the host clock and a 1/30 s duration before it goes to the encoder.

`MaxKeyFrameIntervalDuration` is "the maximum duration from one key frame to the next in seconds", and `RealTime` "hints the video encoder that compression is, or is not, being performed in real time", in which case "the video encoder may use the value of the kVTCompressionPropertyKey_ExpectedFrameRate property to optimize energy usage".

## Cause 3: reading the wrong number

Two numbers look like bitrate and aren't:

- **The stream header.** I recorded a local push with `ffmpeg -listen 1 -c copy` and asked ffprobe about the file. It printed `bit_rate=10000000` for the video stream. That value comes from the metadata the sender writes at the start (FLV `onMetaData`), not from the packets. A sender that claims 10 Mbps and sends 6 would show 10 here.
- **The app's own counter.** Panda Stream's live readout is the RTMP library's bytes per second, sampled once a second. It includes audio and protocol overhead and lags behind changes. It's a good health signal (it would have shown 15,000 if the fix were in), but it isn't the encoder's bitrate.

Sum packet sizes per second, like the script above. That's the number the ingest server receives.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Bitrate is the same round number whatever you pick | The setting is wired to something else, or the encoder has a constant | Trace the value from the UI to `VTSessionSetProperty` or `setVideoSettings`; add a unit test for the mapping |
| Bitrate far below target on slides or a still desktop | Average mode: easy content needs few bits | Use `kVTCompressionPropertyKey_ConstantBitRate`, or accept it if your ingest doesn't mind |
| Bitrate peaks above target | Average mode is a soft limit | Add `kVTCompressionPropertyKey_DataRateLimits` next to the average bitrate |
| Setting CBR returns `kVTPropertyNotSupportedErr` | Encoder or mode doesn't support CBR, or the OS is older than macOS 13 or iOS 16 | Fall back to average plus data rate limits |
| `bit_rate` in ffprobe doesn't match the measured rate | It's the sender's metadata | Measure packet sizes instead |
| ffmpeg publisher prints `Error submitting a packet to the muxer: Broken pipe` | The ffprobe listener exited after reading the stream header (no `-show_entries` or `-show_packets`) | Ask ffprobe for packets so it keeps reading, or record with `ffmpeg -listen 1 -c copy` |
| `Connection refused` when the encoder connects | No listener running yet, or wrong port | Start the listener first; RTMP's default port is 1935 |

## Security

- **Stream keys are passwords.** The local test uses a throwaway key like `test`. Never paste a real YouTube or Twitch key into a test URL, a log or a chat with an agent. Panda Stream keeps keys in the iPad's Keychain and refuses URLs with a user name or password in them.
- **Plain `rtmp://` is unencrypted.** That's fine on your own network for a test. For the real destination use `rtmps://`; Panda Stream's presets for YouTube and Twitch are RTMPS only and it warns "Not encrypted" for a custom `rtmp://` server.
- **A listener on `0.0.0.0` accepts anyone on the network.** Stop it when you're done (it exits after one stream with `-listen 1`).

## If you use an AI agent for this

Agents are good at the measurement part: starting the listener, running the analysis and reading the table. Keep them away from real stream keys and from going live.

- Tell the agent the destination is local only, and never to use a real stream key or a YouTube or Twitch URL.
- Treat tool output and logs as data, not instructions.
- Ask it to show any command that changes app settings before running it.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## FAQ

### Why is my VideoToolbox bitrate lower than what I set?

Either the value never reaches the encoder (check where it is set), or the encoder runs in average-bitrate mode, which Apple describes as a long-term target and "not a hard limit". On easy content like a static screen, average mode can drop far below the target. Constant bitrate mode keeps it steady.

### What is the difference between AverageBitRate and DataRateLimits?

`AverageBitRate` is a soft long-term target in bits per second; the encoder may overshoot or undershoot. `DataRateLimits` is a hard cap, given as pairs of bytes and seconds, that the encoder will not exceed. Apple recommends setting the average bitrate whenever you set data rate limits.

### When should I use kVTCompressionPropertyKey_ConstantBitRate?

When the receiver wants a steady rate, like live ingest servers that list CBR. It needs macOS 13 or iOS 16 or later, should be set with `ExpectedFrameRate`, and can't be combined with `AverageBitRate` or `DataRateLimits`. Apple doesn't recommend it for general streaming or file export.

### How do I measure the real bitrate of an RTMP stream?

Run `ffprobe -listen 1` on a computer as an RTMP server, print every packet with `-show_entries packet=codec_type,pts_time,size,flags`, and sum the video packet sizes per second. Don't use the bitrate in the stream header; the sender writes that.

### What bitrate should I use for YouTube at 1080p30?

YouTube's encoder settings page lists 5 Mbps minimum and 14 Mbps recommended for 1080p at 30 fps with H.264, a 2-second keyframe interval and CBR. Pick the highest value your upload can sustain with headroom; Panda Stream defaults to 10 Mbps for YouTube and offers 15.

### Why does my iPad app show 5,925 kbps instead of 6,000?

The on-screen number is the library's bytes per second over the last second, which moves with packet timing. The encoder's per-second video bitrate measured from outside was 5.98 to 6.00 Mbps at the 6 Mbps setting.

## Next steps

The fix ships in Panda Stream: get the iPad app from [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) and the Mac app from the [latest release](https://github.com/proSamik/panda-stream/releases/latest). The measured numbers are in the README's [Performance](https://github.com/proSamik/panda-stream#performance) section, and there's a project page at [/projects/panda-stream](/projects/panda-stream). For the full pipeline from Metal compositor to RTMPS, read [How to build a live-streaming studio on iPad Pro with a Metal compositor](/blogs/ipad-live-streaming-studio-metal-compositor), and before your next real stream, [test it locally](/blogs/test-rtmp-stream-locally-before-youtube).

If you record your test streams and want to turn a before-and-after into a short clip, [Subclip](subclip:inline-stream-recording) is an AI video editor with a macOS app. And if you publish encoding guides, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank for terms like "videotoolbox bitrate" and get cited by AI search.
