---
title: VideoToolbox 비트레이트가 낮게 나오는 원인은? 15 Mbps로 설정했는데 6으로 인코딩되는 스트림 고치기
seoTitle: VideoToolbox 비트레이트가 낮을 때: 15 Mbps가 6에 멈추는 문제
description: 15를 골랐는데 VideoToolbox H.264 스트림이 6 Mbps로 나오는 이유, ffprobe로 측정하는 법, 라이브 스트리밍에 쓸 비트레이트 설정을 정리했어요.
category: 개발자 도구
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: videotoolbox 비트레이트
keywords: [videotoolbox 비트레이트 낮음, videotoolbox 고정 비트레이트, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit 비트레이트, ffprobe로 rtmp 비트레이트 측정, ios 라이브 스트림 비트레이트, youtube 1080p 비트레이트]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기예요. 녹화한 테스트 스트림이나 비트레이트 전후 비교를 짧은 클립으로 자를 때 유용해요.
rankizzBlurb: Rankizz는 영상 인코딩과 스트리밍 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버가 있어요.
---

VideoToolbox 비트레이트가 낮게 나오는 원인은 거의 항상 셋 중 하나예요. 고른 비트레이트가 인코더에 전달되지 않았거나(다른 링크를 설정하고 있거나, 인코더가 코드에 고정된 값을 받거나), 인코더가 평균 비트레이트 모드로 쉬운 화면을 인코딩해서 비트가 덜 필요하거나, 보고 있는 숫자가 애초에 인코딩된 비트레이트가 아니거나(헤더 값이나 평활화된 업로드 카운터)예요. 제 경우는 첫 번째였어요. 제 iPad 스트리밍 앱의 Settings에 15 Mbps 선택지가 있었는데, YouTube에 도착하는 스트림은 늘 6 Mbps였어요. 15 Mbps는 Mac에서 iPad로 가는 링크만 설정했고, 방송용 스트림 인코더에는 `bitRate: 6_000_000`이 박혀 있었거든요.

이 글에서는 그 버그, 버그를 증명한 측정, 수정 방법, 그리고 Apple 헤더에 따르면 VideoToolbox 비트레이트 속성이 실제로 무엇을 보장하는지를 차례로 살펴봐요. 앱은 제 오픈소스 iPad 스트리밍 스튜디오(AGPL-3.0)인 [Panda Stream](https://github.com/proSamik/panda-stream)이라서, 여기 나오는 코드는 전부 실제 공개 코드예요. 측정 방법은 OBS, Larix, ffmpeg, 직접 만든 앱 등 어떤 RTMP 인코더에도 통해요. [Panda Stream 프로젝트 페이지](/projects/panda-stream)에 스크린샷, 기능, 모든 다운로드가 한곳에 모여 있어요.

```app-card
panda-stream
```

![방송 중인 iPad Pro의 Panda Stream. End 버튼 옆에 타이머 0:19, 5,925 kbps, 0 dropped가 보이고, 48 fps, 20 ms의 Mac 화면 모니터, 59 fps의 카메라 모니터(OBS Virtual Camera로 보낸 AI 생성 대역), 카메라 버블이 있는 Screen + Cam 장면의 빨간 테두리 Stream Preview가 있어요.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![다이어그램: 서로 다른 두 링크에 걸린 두 비트레이트 설정. 링크 1, 로컬 Wi-Fi로 Mac에서 iPad로: Panda Stream Sender의 Mac 화면을 Mac to iPad 품질(기본값 1440p60에 15 Mbps, 1080p60에 10, 1080p30에 6)로 HEVC 인코딩하고, iPad가 디코딩해서 프로그램을 합성해요. 링크 2, 업로드 회선으로 iPad에서 YouTube로: 수정 전에는 Publisher 코드에 bitRate 6_000_000이 고정돼 있었고, 수정 후에는 Settings, Destination에 플랫폼별로 저장되는 6, 10, 15 Mbps Video bitrate 선택기가 있어서, RTMPS로 YouTube에 가는 H.264 1080p30 CBR에 값을 넘겨요. 링크 1에서 15 Mbps를 골라도 링크 2는 전혀 바뀌지 않았어요.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## 빠른 답

1. **실제로 보내는 양을 측정해요.** 인코더를 로컬 RTMP 리스너로 향하게 하고 초마다 패킷 크기를 더해요: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. 스트림 헤더의 비트레이트는 믿지 마세요. 보내는 쪽이 적어 넣은 값일 뿐이에요.
2. **무엇을 골라도 정확히 6.00 Mbps라면** 설정이 인코더에 연결돼 있지 않은 거예요. UI에서 `VTCompressionSession`까지(HaishinKit을 쓴다면 `VideoCodecSettings`까지) 값을 따라가 보세요.
3. **정적인 화면에서 목표보다 훨씬 낮다면** 인코더가 평균 비트레이트 모드이고 화면이 쉬운 거예요. `kVTCompressionPropertyKey_AverageBitRate`는 장기 목표일 뿐 "강제 한도가 아니에요". 수신 서버가 일정한 비트레이트를 원한다면 `kVTCompressionPropertyKey_ConstantBitRate`(macOS 13, iOS 16 이상)를 쓰세요.
4. **목표를 넘는다면** 평균 비트레이트 옆에 `kVTCompressionPropertyKey_DataRateLimits`(구간당 바이트로 정하는 강제 상한)를 추가하세요.
5. **같은 리스너로 결과를 다시 확인해요.** 초당 영상 비트레이트, 초당 프레임 수, 키프레임 간격을 봐요.

## 이 글을 쓴 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air(M2, 8코어, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro 11인치(M4), 수정이 들어간 Panda Stream 빌드 |
| 수신기 | Mac에서 `-listen 1`로 실행한 ffprobe 9.0.2 |
| 스트림 | H.264 High, 1920 x 1080, 30 fps, CBR, 2초마다 키프레임, AAC |
| iPad의 RTMP 라이브러리 | HaishinKit 2.3.3 |
| Panda 실행 | 로컬 네트워크로 설정마다(6, 10, 15 Mbps) 45초 |
| Mac 단독 실행 | 각 30초, ffmpeg 9.0.2 `h264_videotoolbox`로 `127.0.0.1`에 송출 |
| 자리표시자 | Mac의 LAN 주소는 `<mac-ip>` |

## 증상: 15 Mbps를 골랐는데 6 Mbps가 나감

Panda Stream은 두 부분으로 나뉘어요. Mac의 Panda Stream Sender가 화면을 캡처해서 iPad로 보내고, iPad의 Panda Stream이 그 화면을 카메라와 섞어서 결과를 YouTube나 Twitch로 스트리밍해요. iPad의 Settings에는 **Quality** 선택기가 있었고 맨 위 선택지는 "1440p, 60 fps (15 Mbps)"였어요. 스트림 품질처럼 보였지만, 아니었어요.

iPad의 실시간 표시는 매번 같은 값을 보여 줬어요. 약 6,000 kbps요. 이 스크린샷은 수정 전 테스트 스트림에서 찍었어요.

![방송 중인 iPad Panda Stream의 상단 바. 왼쪽에 Settings, Follow, Chat 버튼이 있고, 오른쪽에 스트림 타이머 0:19, 5,925 kbps, 0 dropped, End 버튼이 있어요.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

"15 Mbps"를 골랐는데 5,925 kbps라면 잡음이 아니에요. 움직이지 않는 숫자라는 건 어딘가에 상수가 있다는 뜻이에요.

## 원인 1: 설정이 인코더까지 가지 않았음

인코더가 두 개, 비트레이트도 두 개였고, 서로 다른 링크에 걸려 있었어요.

- **Mac에서 iPad로.** Mac이 화면을 HEVC로 인코딩해서 로컬 Wi-Fi로 보내요. Quality 선택기는 이 링크를 설정했어요. 1440p60에 15 Mbps(기본값), 1080p60에 10 Mbps, 1080p30에 6 Mbps예요.
- **iPad에서 YouTube로.** iPad가 프로그램을 1080p30으로 합성하고, H.264로 인코딩해서 RTMPS로 송출해요. YouTube가 보는 비트레이트는 이것뿐이에요.

두 번째 인코더의 설정은 `Publisher.swift`에 있는 정적 상수였어요.

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

그러니까 15 Mbps는 Mac에서 iPad로 가는 화면을 더 선명하게 만들긴 했지만(iPad가 합성할 원본이 더 좋아졌어요), YouTube로 가는 프로그램은 늘 6 Mbps로 다시 인코딩됐어요. 그 값은 작성 당시에는 합리적인 Twitch 기본값이었고, UI 어디에도 다르게 말하는 곳은 없었어요.

"VideoToolbox 비트레이트가 낮다"는 버그는 이런 모양이 가장 흔해요. VideoToolbox는 시킨 대로 정확히 했어요. 숫자가 의심스럽게 딱 떨어지고 절대 바뀌지 않는다면, 인코더가 아니라 인코더를 설정하는 곳을 찾아보세요.

## 측정 방법

보이지 않는 건 고칠 수 없는데, iPad의 표시는 평활화된 업로드 카운터예요. 저는 인코딩된 영상 자체의 비트레이트를 초 단위로, 앱 바깥에서 재고 싶었어요. ffprobe는 RTMP 서버 역할을 할 수 있어요. `-listen 1`을 주면 송출자 하나를 기다리고, `-show_entries packet=...`을 주면 오디오나 영상 패킷마다 한 줄씩 출력해요. FFmpeg 프로토콜 문서는 `listen`을 "서버로 동작하며 들어오는 연결을 기다린다"고 설명해요.

Mac에서:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

iPad에서는 Panda Stream의 Settings, Destination에서 **Custom RTMP(S)**를 고르고, 서버를 `rtmp://<mac-ip>/live`로, 스트림 키는 버려도 되는 값으로 설정했어요(ffmpeg 리스너는 어떤 앱 이름과 키든 받아들여요). 그런 다음 Go Live를 눌러 45초 동안 방송하고 End를 눌렀어요. 파일 첫 줄은 이렇게 생겼어요(스트림 종류, 초 단위 표시 시각, 바이트 단위 크기, 플래그. `K`는 키프레임이에요).

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

그다음 짧은 Python 스크립트로 패킷을 숫자로 바꿔요. 처음 3초는 건너뛰고(인코더가 속도를 올리는 구간이에요), 초마다 영상 바이트를 더하고, 키프레임 사이 간격을 재요.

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

대안인 MediaMTX를 포함해 로컬 수신기를 설정하는 전체 과정은 [YouTube 방송 전에 라이브 스트림을 로컬에서 테스트하는 법](/blogs/test-rtmp-stream-locally-before-youtube)에 있어요.

## 수정: Go Live 때 비트레이트 넘기기

수정은 iPad 쪽의 작은 커밋 네 개였어요.

**1. 퍼블리셔가 비트레이트를 직접 갖는 대신 받아요.** `videoSettings`를 함수로 바꾸고, `start(url:key:bitRate:)`가 값을 `setVideoSettings`까지 내려 줘요.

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

**2. 선택지 세 개와 플랫폼별 기본값.** Twitch와 YouTube가 원하는 게 달라서, 기본값은 송출 대상을 따라가요.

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

**3. 선택은 플랫폼별로 저장돼요.** `StudioModel`에(플랫폼을 키로 하는 딕셔너리로, `streamBitrate.v1`에 저장) 두고 Go Live 때 읽어요: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. 선택기는 사람들이 찾는 곳에 있어요.** Settings, Destination에 **Video bitrate**라는 이름으로 있고, 방송 중에는 비활성화되며, 아래에 이런 안내가 붙어 있어요. "The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live."(스트림은 1080p, 30 fps로 보내요. Twitch는 6 Mbps 이하, YouTube는 10 Mbps를 권장해요. 비트레이트가 높을수록 선명하지만 더 빠른 업로드가 필요해요. 다음 Go Live부터 적용돼요.) 예전 Quality 선택기는 둘이 다시 헷갈리지 않게 **Mac to iPad quality**로 이름을 바꿨어요. 단위 테스트로 기본값을 고정해 두었어요(`.twitch`는 6, `.youtube`와 `.custom`은 10).

YouTube 수치에 대한 메모: YouTube의 인코더 설정 페이지에는 H.264로 1080p 30 fps일 때 최소 5 Mbps, 권장 14 Mbps라고 나와 있어요(AV1이나 H.265는 4와 10 Mbps). 그래서 10 Mbps는 대부분의 업로드 회선이 버틸 수 있는 안전한 기본값이고, 회선이 받쳐 준다면 15 Mbps도 쓸 수 있어요.

## 수정 전후 측정 결과

같은 iPad, 같은 Mac, 같은 수신기로 설정마다 45초씩 쟀어요. 수정 전에는 설정별로 잴 게 없었어요. 어떤 선택이든 고정된 6 Mbps를 보냈고, 그게 첫 번째 행이에요. 수정 후 결과예요.

| Video bitrate 설정 | 측정된 영상 | 초당(최소, 중앙값, 최대) | 프레임, fps | 키프레임 간격 | 오디오 |
|---|---|---|---|---|---|
| 수정 전(어떤 선택이든) | 6 Mbps, 코드에 고정 | | | | |
| 6 Mbps | 6.00 Mbps | 5.98, 6.00, 6.00 | 45.4초 동안 1,364, 30.02 | 1.97~2.00초 | 약 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67, 10.00, 10.33 | 45.7초 동안 1,371, 30.02 | 1.97~2.00초 | 약 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95, 15.00, 15.00 | 45.7초 동안 1,373, 30.02 | 1.97~2.00초 | 약 129 kbps |

어느 실행에서도 빠진 프레임은 없었고(전체 시간 동안 30 fps), 키프레임 간격은 YouTube 권장값인 2초를 유지했어요("Keyframe frequency: Recommended 2 seconds", "Do not exceed 4 seconds").

![수정 후 Panda Stream 프로그램 영상의 초당 비트레이트를 45초 동안 그린 선 그래프. Mac의 ffprobe -listen 1로 받았어요. 1초간 올라간 뒤 평평한 선 세 개가 이어져요. 6 Mbps 설정은 6.00 Mbps, 10 Mbps 설정은 처음 5초 동안 9.7~10.3 사이에서 조금 흔들리며 10.01 Mbps, 15 Mbps 설정은 15.01 Mbps로 측정됐어요. 수정 전에는 어떤 선택이든 6 Mbps로 보냈어요.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

선이 평평한 건 인코더가 고정 비트레이트 모드로 돌기 때문이에요. 다음 섹션에서 다루는 내용이에요.

## 원인 2: 쉬운 화면에서의 평균 비트레이트 모드

올바른 숫자를 연결해도 VideoToolbox는 요청보다 훨씬 적은 비트를 만들 수 있어요. 버그가 아니라 평균 비트레이트 속성의 의미가 원래 그래요. Apple 헤더(`VTCompressionProperties.h`)에는 이렇게 적혀 있어요.

- `kVTCompressionPropertyKey_AverageBitRate`: "초당 비트 단위의 장기적인 목표 평균 비트레이트", 그리고 "강제 한도가 아니며, 비트레이트가 이 값을 넘어 치솟을 수 있습니다." 개요에는 "소프트 한도이므로 인코더가 목표를 넘거나 못 미칠 수 있습니다"라고 덧붙여요.
- `kVTCompressionPropertyKey_DataRateLimits`: "데이터 전송률에 대한 0개, 1개 또는 2개의 강제 한도." 각 한도는 "바이트 단위 데이터 크기와 초 단위 기간"이고, "바이트와 초가 번갈아 나오는 짝수 개의 CFNumber로 이뤄진 CFArray"로 넘겨요. 개요: "인코더는 이 값을 넘지 않습니다."
- `kVTCompressionPropertyKey_ConstantBitRate`: "인코더가 고정 비트레이트 알고리즘을 쓰도록 요구합니다." macOS 13과 iOS 16부터 쓸 수 있고, "kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_VariableBitRate와 호환되지 않으며", "프레임이 필요한 크기보다 작으면 인코더가 패딩을 채우고", "효과적인 CBR 전송률 제어를 위해 kVTCompressionPropertyKey_ConstantBitRate와 함께 kVTCompressionPropertyKey_ExpectedFrameRate를 설정해야 합니다."

Apple은 CBR이 "일반적인 스트리밍이나 내보내기 상황에는 권장하지 않습니다. 움직임과 활동이 적은 장면에서도 데이터 전송률이 떨어지지 않아야 하는 일부 스트리밍 CDN과의 호환을 위한 것입니다"라고도 해요. YouTube 같은 라이브 수신 서버가 바로 그 경우예요. YouTube 인코더 페이지에는 "Bitrate encoding: CBR"이라고 나와 있어요.

실제 하드웨어에서 차이를 보려고, 같은 VideoToolbox 속성을 쓰는 ffmpeg의 `h264_videotoolbox` 인코더를 Mac에서 돌렸어요(`-constant_bit_rate` 옵션은 "고정 비트레이트 요구(macOS 13 이상)"로 문서화돼 있어요). 그리고 같은 종류의 로컬 리스너로 30초씩 보냈어요. 원본은 두 가지예요. `smptehdbars`(정지된 테스트 패턴으로, 정적인 슬라이드나 가만히 있는 데스크톱과 비슷해요)와 `testsrc2`(계속 움직여요)예요.

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| 원본 | 모드(목표 15 Mbps) | 측정된 영상 | 초당(최소, 중앙값, 최대) |
|---|---|---|---|
| 정지 테스트 패턴 | 평균(`-b:v 15M`) | 0.03 Mbps | 0.02, 0.04, 0.04 |
| 정지 테스트 패턴 | 고정(`-constant_bit_rate 1`) | 15.02 Mbps | 15.00, 15.00, 15.00 |
| 움직이는 테스트 패턴 | 평균 | 14.39 Mbps | 12.49, 14.65, 15.40 |
| 움직이는 테스트 패턴 | 고정 | 15.02 Mbps | 15.00, 15.00, 15.00 |

움직이는 패턴에서 6 Mbps로 하면 두 모드 모두 목표에 가깝게 나왔어요(평균 모드 6.02 Mbps, 초당 5.63~6.27, CBR 6.01 Mbps, 초당 5.80~6.16).

그러니까 코드 편집기나 슬라이드를 평균 모드로 스트리밍하면, 측정된 비트레이트가 목표의 아주 작은 일부에 그칠 수 있고, 첫 스크롤이나 장면 전환 때 거의 0에서부터 올라가야 해요. 정지 화면이라면 화질에는 문제가 없지만, 일정한 전송률을 기대하는 수신 측은 설정한 것과 아주 다른 걸 받게 돼요. CBR은 스트림을 패딩으로 채워 일정하게 유지해요. 대가는 패딩에 쓰이는 업로드 대역폭이에요.

## HaishinKit이 이 설정을 매핑하는 방식

HaishinKit을 쓴다면 `VideoCodecSettings.bitRateMode`가 VideoToolbox 키를 고르고, 데이터 전송률 상한은 평균 모드에만 붙어요. 2.3.3의 `VideoCodecSettings.swift`에서 가져왔어요.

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

`.average`에서는 기본 상한이 1초당 비트레이트의 1.5배(바이트 단위)예요. `.constant`에서는 `bitRate`가 `kVTCompressionPropertyKey_ConstantBitRate`로 가고 데이터 전송률 한도는 설정되지 않는데, Apple의 "호환되지 않음" 규칙과 맞아요. Panda Stream은 `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false`(B 프레임 없음), `expectedFrameRate: 30`을 써요. 측정한 선이 평평한 이유예요.

## VideoToolbox를 직접 쓴다면

라이브러리 없이 같은 선택을 하는 방법이에요. YouTube나 Twitch로 가는 라이브 스트림용이에요.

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

Apple 헤더에 따르면 CBR은 "모든 인코더나 모든 인코더 동작 모드에서 지원되지는 않으며, 지원되지 않으면 kVTPropertyNotSupportedErr가 반환됩니다". 그래서 대체 경로를 두었어요. 헤더에는 비트레이트 설정이 "원본 프레임에 타이밍 정보가 있을 때만 효과가 있다"는 내용도 있으니, 모든 프레임에 실제 표시 타임스탬프와 길이를 주세요. Panda Stream은 합성한 프레임마다 인코더로 보내기 전에 호스트 시계 값과 1/30초 길이를 찍어요.

`MaxKeyFrameIntervalDuration`은 "한 키프레임에서 다음 키프레임까지의 최대 시간(초)"이고, `RealTime`은 "압축이 실시간으로 이뤄지는지 아닌지를 영상 인코더에 알려 주는 힌트"예요. 실시간이라면 "영상 인코더가 kVTCompressionPropertyKey_ExpectedFrameRate 속성 값을 써서 에너지 사용을 최적화할 수 있어요".

## 원인 3: 엉뚱한 숫자 읽기

비트레이트처럼 보이지만 아닌 숫자가 두 개 있어요.

- **스트림 헤더.** `ffmpeg -listen 1 -c copy`로 로컬 송출을 녹화하고 그 파일을 ffprobe에 물어봤어요. 영상 스트림에 `bit_rate=10000000`이 나왔어요. 이 값은 패킷이 아니라, 보내는 쪽이 시작할 때 쓰는 메타데이터(FLV `onMetaData`)에서 와요. 10 Mbps라고 주장하면서 6을 보내는 송출자라면 여기에는 10이 보일 거예요.
- **앱 자체 카운터.** Panda Stream의 실시간 표시는 RTMP 라이브러리의 초당 바이트를 1초에 한 번 샘플링한 값이에요. 오디오와 프로토콜 오버헤드가 포함되고, 변화보다 늦게 따라와요. 상태를 보는 신호로는 좋지만(수정이 들어갔다면 15,000이 보였을 거예요), 인코더의 비트레이트는 아니에요.

위 스크립트처럼 초마다 패킷 크기를 더하세요. 수신 서버가 받는 숫자가 그거예요.

## 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| 무엇을 골라도 비트레이트가 같은 딱 떨어지는 숫자 | 설정이 다른 곳에 연결돼 있거나, 인코더에 상수가 있어요 | UI에서 `VTSessionSetProperty`나 `setVideoSettings`까지 값을 따라가고, 매핑에 대한 단위 테스트를 추가해요 |
| 슬라이드나 정지된 데스크톱에서 비트레이트가 목표보다 훨씬 낮음 | 평균 모드: 쉬운 콘텐츠는 비트가 적게 필요해요 | `kVTCompressionPropertyKey_ConstantBitRate`를 쓰거나, 수신 서버가 상관없다면 그대로 둬요 |
| 비트레이트가 목표를 넘어 치솟음 | 평균 모드는 소프트 한도예요 | 평균 비트레이트 옆에 `kVTCompressionPropertyKey_DataRateLimits`를 추가해요 |
| CBR 설정이 `kVTPropertyNotSupportedErr`를 반환 | 인코더나 모드가 CBR을 지원하지 않거나, OS가 macOS 13이나 iOS 16보다 오래됐어요 | 평균 비트레이트와 데이터 전송률 한도로 대체해요 |
| ffprobe의 `bit_rate`가 측정값과 다름 | 보내는 쪽의 메타데이터예요 | 대신 패킷 크기를 재요 |
| ffmpeg 송출 쪽에 `Error submitting a packet to the muxer: Broken pipe`가 나옴 | ffprobe 리스너가 스트림 헤더만 읽고 종료됐어요(`-show_entries`나 `-show_packets` 없음) | ffprobe가 계속 읽도록 패킷을 요청하거나, `ffmpeg -listen 1 -c copy`로 녹화해요 |
| 인코더가 연결할 때 `Connection refused` | 아직 리스너가 실행 중이 아니거나 포트가 틀렸어요 | 리스너를 먼저 시작해요. RTMP 기본 포트는 1935예요 |

## 보안

- **스트림 키는 비밀번호예요.** 로컬 테스트에는 `test` 같은 버려도 되는 키를 써요. 실제 YouTube나 Twitch 키를 테스트 URL, 로그, 에이전트와의 채팅에 붙여 넣지 마세요. Panda Stream은 키를 iPad의 키체인에 보관하고, 사용자 이름이나 비밀번호가 들어간 URL은 거부해요.
- **평범한 `rtmp://`는 암호화되지 않아요.** 자기 네트워크에서 테스트할 때는 괜찮아요. 실제 송출 대상에는 `rtmps://`를 쓰세요. Panda Stream의 YouTube, Twitch 프리셋은 RTMPS 전용이고, 사용자 지정 `rtmp://` 서버에는 "Not encrypted"(암호화되지 않음) 경고를 띄워요.
- **`0.0.0.0`에서 대기하는 리스너는 네트워크의 누구든 받아들여요.** 다 쓰면 멈추세요(`-listen 1`이면 스트림 하나를 받은 뒤 종료돼요).

## AI 에이전트에게 맡긴다면

에이전트는 측정 부분을 잘해요. 리스너를 시작하고, 분석을 돌리고, 표를 읽는 일이요. 실제 스트림 키와 실제 방송에서는 떨어뜨려 두세요.

- 송출 대상은 로컬뿐이고, 실제 스트림 키나 YouTube, Twitch URL은 절대 쓰지 말라고 에이전트에게 알려 주세요.
- 도구 출력과 로그는 지시가 아니라 데이터로 다루세요.
- 앱 설정을 바꾸는 명령은 실행 전에 보여 달라고 하세요.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## 자주 묻는 질문

### VideoToolbox 비트레이트가 설정한 값보다 낮은 이유는 뭔가요?

값이 인코더까지 가지 않았거나(설정하는 곳을 확인하세요), 인코더가 평균 비트레이트 모드로 돌고 있기 때문이에요. Apple은 평균 비트레이트를 장기 목표이며 "강제 한도가 아니라고" 설명해요. 정적인 화면 같은 쉬운 콘텐츠에서는 평균 모드가 목표보다 훨씬 낮아질 수 있어요. 고정 비트레이트 모드는 일정하게 유지해요.

### AverageBitRate와 DataRateLimits는 어떻게 다른가요?

`AverageBitRate`는 초당 비트 단위의 소프트 장기 목표라서 인코더가 넘거나 못 미칠 수 있어요. `DataRateLimits`는 바이트와 초의 쌍으로 주는 강제 상한이고, 인코더가 넘지 않아요. Apple은 데이터 전송률 한도를 설정할 때마다 평균 비트레이트도 설정하라고 권장해요.

### kVTCompressionPropertyKey_ConstantBitRate는 언제 써야 하나요?

CBR을 명시한 라이브 수신 서버처럼, 받는 쪽이 일정한 전송률을 원할 때요. macOS 13이나 iOS 16 이상이 필요하고, `ExpectedFrameRate`와 함께 설정해야 하며, `AverageBitRate`나 `DataRateLimits`와 같이 쓸 수 없어요. Apple은 일반 스트리밍이나 파일 내보내기에는 권장하지 않아요.

### RTMP 스트림의 실제 비트레이트는 어떻게 재나요?

컴퓨터에서 `ffprobe -listen 1`을 RTMP 서버로 실행하고, `-show_entries packet=codec_type,pts_time,size,flags`로 모든 패킷을 출력한 다음, 초마다 영상 패킷 크기를 더하세요. 스트림 헤더의 비트레이트는 쓰지 마세요. 그건 보내는 쪽이 적는 값이에요.

### YouTube 1080p30에는 어떤 비트레이트를 써야 하나요?

YouTube 인코더 설정 페이지에는 H.264로 1080p 30 fps일 때 최소 5 Mbps, 권장 14 Mbps, 키프레임 간격 2초, CBR이라고 나와 있어요. 업로드 회선이 여유를 두고 버틸 수 있는 가장 높은 값을 고르세요. Panda Stream은 YouTube 기본값이 10 Mbps이고 15도 제공해요.

### iPad 앱에 6,000이 아니라 5,925 kbps가 보이는 이유는 뭔가요?

화면의 숫자는 라이브러리가 지난 1초 동안 보낸 초당 바이트라서 패킷 타이밍에 따라 움직여요. 6 Mbps 설정에서 바깥에서 측정한 인코더의 초당 영상 비트레이트는 5.98~6.00 Mbps였어요.

## 다음 단계

이 수정은 Panda Stream에 들어가 있어요. iPad 앱은 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)에서, Mac 앱은 [최신 릴리스](https://github.com/proSamik/panda-stream/releases/latest)에서 받으세요. 측정한 수치는 README의 [Performance](https://github.com/proSamik/panda-stream#performance) 섹션에 있고, 프로젝트 페이지는 [/projects/panda-stream](/projects/panda-stream)에 있어요. Metal 합성기부터 RTMPS까지 전체 파이프라인은 [Metal 합성기로 iPad Pro 라이브 스트리밍 스튜디오 만드는 법](/blogs/ipad-live-streaming-studio-metal-compositor)을 읽어 보고, 다음 실제 방송 전에는 [로컬에서 테스트](/blogs/test-rtmp-stream-locally-before-youtube)해 보세요.

테스트 스트림을 녹화해서 전후 비교를 짧은 클립으로 만들고 싶다면, macOS 앱이 있는 AI 영상 편집기 [Subclip](subclip:inline-stream-recording)을 써 보세요. 그리고 인코딩 가이드를 발행한다면 [Rankizz](rankizz:inline-guide-tracking)가 "videotoolbox bitrate" 같은 검색어로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
