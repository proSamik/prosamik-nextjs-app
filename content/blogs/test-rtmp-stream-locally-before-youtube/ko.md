---
title: YouTube 라이브 전에 로컬에서 방송을 테스트하는 법
seoTitle: YouTube에 올리기 전 로컬에서 RTMP 스트림 테스트하는 법
description: Mac에서 ffprobe, ffmpeg, MediaMTX로 RTMP 스트림을 받아서, YouTube 라이브 전에 비트레이트, fps, 키프레임, 오디오를 확인하는 방법이에요.
category: 개발자 도구
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: rtmp 스트림 로컬 테스트
keywords: [mac 로컬 rtmp 서버, ffprobe listen rtmp, ffmpeg rtmp 서버, mediamtx rtmp mac, 라이브 없이 obs 스트림 테스트, 스트림 비트레이트 키프레임 간격 확인, rtmp 테스트 서버, youtube 스트림 테스트, 스트림 비트레이트 측정, rtmp 키프레임 간격 확인]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip은 macOS 앱이 있는 AI 영상 편집기라서, 뭔가 공개하기 전에 로컬 테스트 녹화본을 확인하고 다듬기에 편해요.
rankizzBlurb: Rankizz는 스트리밍과 영상 가이드가 Google에서 순위를 얻는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

라이브 스트림을 로컬에서 테스트하려면, 내 컴퓨터에 RTMP 수신기를 띄우고 인코더가 YouTube 대신 거기로 보내게 하면 돼요. Mac에서 가장 빠른 수신기는 이미 FFmpeg에 들어 있어요. `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`는 스트림 하나를 기다렸다가 모든 패킷을 출력할 수 있어서, 누가 보기 전에 실제 영상 비트레이트, 프레임 레이트, 키프레임 간격, 오디오를 측정할 수 있어요. 여러 시청자가 동시에 봐야 한다면 MediaMTX 같은 작은 릴레이가 상시 실행 서버로 같은 일을 해요.

이 글에서는 세 가지 방법을 실제 명령어와 제 Mac에서 나온 출력으로 보여 드리고, 패킷을 리포트로 바꾸는 스크립트와, 진짜 스트림 키로 바꾸기 전에 확인할 것들을 정리해요. 저는 이걸로 제 오픈소스 iPad 스트리밍 앱(AGPL-3.0)인 [Panda Stream](https://github.com/proSamik/panda-stream)을 테스트해요. 같은 단계가 OBS, Larix, Streamlabs, ffmpeg에도 통해요. [Panda Stream 프로젝트 페이지](/projects/panda-stream)에서 스크린숏, 기능, 모든 다운로드를 한 곳에서 볼 수 있어요.

```app-card
panda-stream
```

![라이브 중인 iPad Pro의 Panda Stream: End 버튼 옆에 타이머 0:19, 5,925 kbps, 0 dropped, 48 fps와 20 ms의 Mac 화면 모니터, 59 fps의 카메라 모니터(AI로 만든 대역 영상을 OBS Virtual Camera로 보낸 것), 그리고 카메라 버블이 있는 Screen + Cam 장면의 빨간 테두리 Stream Preview.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![다이어그램: Mac에서 RTMP 스트림을 로컬로 테스트하기. 테스트할 인코더(iPad의 Panda Stream, OBS, 또는 Mac의 ffmpeg)가 아무 앱 이름과 키로 rtmp://<mac-ip>:1935/live/test에 송출해요. 방법 A: ffprobe -listen 1이 모든 패킷을 시간, 크기, 키프레임 플래그와 함께 출력해요. 방법 B: MediaMTX 릴레이가 ffprobe, ffplay, VLC, 녹화기 같은 여러 리더에게 스트림을 제공해요. 세 번째 경로: ffmpeg -listen 1 -c copy로 파일에 녹화해서 나중에 살펴봐요. 모두 다음 확인 항목으로 이어져요. 초당 영상 비트레이트, 초당 프레임 수, 키프레임 간격, 오디오 코덱, 샘플레이트, 비트레이트. 그다음에야 인코더를 YouTube나 Twitch로 향하게 해요.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## 빠른 답

1. FFmpeg를 설치해요(`brew install ffmpeg`). `ffprobe`도 함께 들어 있어요.
2. Mac에서 모든 패킷을 기록하는 일회성 수신기를 띄워요.

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. 인코더에서 서버를 `rtmp://<mac-ip>/live`(인코더가 같은 Mac에 있다면 `rtmp://127.0.0.1/live`)로, 스트림 키는 아무 임시 값으로 설정하고 30~60초 동안 송출해요.
4. `run.csv`를 분석해요(아래 스크립트). 초당 영상 Mbps, 초당 프레임 수, 키프레임 간격, 오디오 kbps를 봐요.
5. 숫자가 YouTube 기준(1080p30 H.264라면 5~14 Mbps, 2초마다 키프레임, CBR, AAC)과 맞으면, 인코더를 YouTube 서버와 진짜 키로 바꿔요.

## 테스트한 환경

| 항목 | 값 |
|---|---|
| Mac | MacBook Air (M2, 8코어, 24 GB), macOS 27.2.1, 방화벽 꺼짐 |
| 수신기 | ffprobe와 ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (단독 실행 바이너리) |
| 인코더 | 같은 Mac에서 `h264_videotoolbox`를 쓴 ffmpeg 9.0.2, Wi-Fi로 연결한 iPad Pro 11형 (M4)의 Panda Stream |
| 스트림 | H.264 High 1920 x 1080, 30 fps, 2초마다 키프레임, AAC |
| 자리표시자 | Mac의 LAN 주소는 `<mac-ip>` |

이 글의 iPad 수치는 같은 날 방법 A로 기록한 Panda Stream 실행 결과예요(비트레이트 설정마다 45초). 명령어 출력은 ffmpeg를 인코더로 써서 Mac에서 돌린 결과예요.

## 왜 굳이 로컬에서 테스트할까

테스트하려고 라이브를 켜는 데는 비용이 있어요. YouTube 테스트 스트림도 방송을 하나 만들고, 인제스트가 잡을 때까지 기다려야 하고, 스트림 상태 페이지는 뭔가 이상하다고만 알려 줄 뿐 인코더가 실제로 뭘 보냈는지는 알려 주지 않아요. 로컬 수신기는 시작하고 1초 안에 모든 패킷을 보여 주고, 오프라인에서도 되고, 스트림 키가 새어 나갈 일도 없고, 30초짜리 실행을 원하는 만큼 반복할 수 있어요.

제가 겪은 버그 같은 것도 잡아내요. 비트레이트 선택기는 15 Mbps라고 하는데 스트림은 6으로 나가고 있었거든요(자세한 이야기는 [VideoToolbox 비트레이트가 낮은 원인은?](/blogs/videotoolbox-bitrate-low-fix)에 있어요). 앱 화면의 카운터는 그럴듯해 보였지만, 패킷은 거짓말을 하지 않았어요.

YouTube의 조언도 같은 방향이에요. 인코더 설정 페이지에 "라이브 스트림을 시작하기 전에 꼭 테스트하세요", "이벤트 중에는 스트림 상태를 모니터링하고 메시지를 확인하세요"라고 적혀 있어요.

## 방법 A: ffprobe를 일회성 RTMP 수신기로 쓰기

FFmpeg의 RTMP 프로토콜에는 서버 모드가 있어요. 문서는 `listen` 옵션을 "서버로 동작하며 들어오는 연결을 기다림"으로, `timeout`을 "들어오는 연결을 기다리는 최대 시간. listen을 포함함"으로 설명해요.

### 1단계: 수신기 시작하기

다른 기기의 인코더라면 모든 인터페이스에서 기다려요.

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

같은 Mac의 인코더라면 `127.0.0.1`을 써서 네트워크의 다른 기기가 접속하지 못하게 해요. 송출하는 쪽이 없을 때 30초 후 포기하게 하려면 `-timeout 30`을 추가해요.

URL의 앱 이름과 키는 인코더가 보내는 값과 같지 않아도 돼요. 저는 `/live/test`에서 기다리고 `/app2/otherkey`로 송출했는데, ffprobe가 스트림을 받아들이고 `h264`를 출력했어요. 편하죠. 인코더의 키 칸에는 아무 자리표시자나 넣어 두면 돼요.

### 2단계: 인코더가 수신기를 향하게 하기

Mac 주소는 시스템 설정, Wi-Fi, 세부사항에서 찾거나 `ipconfig getifaddr en0`으로 확인해요. 그다음은 이래요.

- **OBS:** 설정, 방송, 서비스: 사용자 지정, 서버 `rtmp://<mac-ip>/live`, 스트림 키 `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, 서버 `rtmp://<mac-ip>/live`, 스트림 키는 아무거나. 앱이 평문 `rtmp://`는 암호화되지 않는다고 경고하는데, 로컬 테스트라면 괜찮아요.
- **ffmpeg (잘 동작하는 기준용):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Platform이 Custom RTMP(S)로 설정된 iPad의 Panda Stream 설정: 서버 주소는 모자이크 처리, 주황색 경고 "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible.", 위쪽에 Stream key saved in Keychain. 시트 뒤의 카메라 미리보기는 모자이크 처리.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### 3단계: 패킷 읽기

각 줄은 스트림 종류, 초 단위 표시 시간, 바이트 단위 크기, 플래그이고, `K`는 키프레임 표시예요. 15 Mbps로 돌린 Panda Stream의 첫 줄들이에요.

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

그리고 마지막 줄들이에요.

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

프레임당 62,500바이트에 초당 30프레임이면 15 Mbps로, 목표와 같아요. 오디오 패킷은 모두 `K`로 표시되는데, AAC 프레임은 각각 독립적이기 때문이에요.

### 4단계: 패킷을 숫자로 바꾸기

이걸 `analyze.py`로 저장하고 `python3 analyze.py run.csv`로 실행해요. 인코더가 안정되는 처음 3초는 건너뛰어요.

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

iPad에서 돌린 Panda Stream 세 번의 출력이에요.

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

그리고 위의 ffmpeg 기준 명령(30초, 6 Mbps CBR)의 출력이에요.

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## 방법 B: MediaMTX를 로컬 릴레이로 쓰기

ffprobe는 송출자 하나만 받고, 자기 자신이 유일한 리더예요. 패킷을 기록하면서 VLC로 스트림을 보고 싶거나, 인코더를 다시 시작하는 동안에도 서버를 계속 띄워 두고 싶다면 릴레이를 쓰세요. MediaMTX는 스스로를 "Linux, Windows, macOS와 호환되는" "단일 실행 파일"이라고 소개하고, 여러 프로토콜 중 RTMP도 읽고 송출할 수 있어요. 문서에 따르면 RTMP는 "포트 :1935/TCP에서 들어오는 클라이언트를 기다려요".

GitHub 릴리스 페이지에서 `darwin_arm64` 압축 파일을 받아 풀어요. 기본 설정은 RTSP, HLS, WebRTC, SRT, MoQ 리스너도 함께 띄워요. 로컬 RTMP 테스트에는 최소 설정 `test.yml`을 썼어요.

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

인코더가 다른 기기에 있다면 대신 `rtmpAddress: :1935`를 쓰세요. `./mediamtx test.yml`로 시작하고, `rtmp://127.0.0.1:1935/live/test`로 송출하고, 같은 URL에서 읽어요. 이 설정에서는 이렇게 출력됐어요.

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

그리고 `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx`에는 리스너가 `127.0.0.1:1935` 하나만 보였어요. `moq: no` 줄이 중요해요. 이 줄 없이 처음 돌렸을 때 MediaMTX가 `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`도 출력했는데, 이건 모든 인터페이스에 열려 있어요.

리더로는 릴레이를 거쳐 25초를 샘플링하는 ffprobe를 썼어요.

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

직접 측정한 결과와 같아요. 릴레이를 거쳐서 몇 초만 샘플링하지는 마세요. 스트림 중간에 들어온 리더는 먼저 마지막 키프레임부터 한꺼번에 몰아서 받기 때문에, 제가 5초만 샘플링했을 때는 같은 6 Mbps 스트림이 40 fps, 7.66 Mbps로 나왔어요.

RTMP 모듈을 넣은 nginx도 상시 실행 옵션이에요(README에 `live on;`이 있는 `listen 1935;` 서버 예시가 있어요). 하지만 `--add-module`로 컴파일해야 해서, Mac에서는 MediaMTX가 덜 번거로워요.

## 방법 C: 스트림을 녹화해서 파일 살펴보기

결과를 직접 보고 싶을 때도 있어요. 재인코딩 없이 녹화하세요.

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

송출이 멈추면 ffmpeg가 `Error during demuxing: Input/output error`를 출력하고 파일은 남겨 뒀어요. 끝나는 스트림이라면 정상이에요. 그다음은 이래요.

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

키프레임 시각을 보면 2초 간격이 맞아요. `bit_rate=10000000`은 조심하세요. 패킷이 아니라 인코더가 처음에 써 넣은 메타데이터에서 온 값이에요. 10 Mbps라고 알리고 6을 보내는 인코더라면 여기에는 10이 나와요. 진짜 숫자는 패킷을 측정해서(방법 A) 얻으세요.

`-show_entries` 없이 빠르게 조회하면 요약을 출력하고 종료해요.

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

헤더를 읽고 바로 종료하기 때문에, 그 뒤 송출 쪽은 `Broken pipe`로 실패해요(문제 해결 참고).

## 라이브 전에 확인할 것

| 확인 항목 | 방법 | YouTube 기준 (1080p30, H.264) |
|---|---|---|
| 영상 비트레이트 | 초당 패킷, 방법 A | 최소 5 Mbps, 권장 14 Mbps, CBR |
| 안정성 | 초당 최솟값과 최댓값 | CBR이면 평평해야 함. 정지 화면에서 0에 가까워지면 평균 비트레이트 모드 |
| 프레임 레이트 | 영상 프레임 수 나누기 길이 | 설정한 값, 빈틈 없이 |
| 키프레임 간격 | `K` 영상 패킷 사이 간격 | "권장 2초", "4초를 넘지 마세요" |
| 해상도와 프로필 | 방법 C 또는 요약 조회 | 1920 x 1080, High |
| 오디오 | 코덱, 샘플레이트, 채널, kbps | "AAC 또는 MP3", "스테레오는 128Kbps", "스테레오 오디오는 44.1KHz" |
| 업로드 여유 | 전체 Mbps를 업로드 속도 테스트와 비교 | 전체보다 넉넉히 높게, 같은 수준은 안 됨 |

위의 ffmpeg 기준 명령은 모노 오디오를 보냈어요(`sine` 소스가 모노예요). 스테레오로 하려면 `-ac 2`를 추가하세요. 녹화된 파일에 보이는 게 그 설정이에요.

## 문제 해결

| 오류 또는 증상 | 원인 | 해결 |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | 아직 수신기가 실행되지 않음 | ffprobe, ffmpeg, MediaMTX를 먼저 시작한 뒤 인코더 시작 |
| 수신기에서 `rtmp://127.0.0.1:1935/live/test: Operation timed out` | 송출자 없이 `-timeout`이 지남 | 인코더를 더 빨리 시작하거나 `-timeout`을 늘림 |
| 송출 쪽: `Error submitting a packet to the muxer: Broken pipe` | 수신기가 헤더만 읽고 닫힘(`-show_entries` 없는 조회) | `-show_entries packet=...`로 패킷을 요청하거나 `ffmpeg -listen 1 -c copy`로 녹화 |
| 수신기: 마지막에 `Error during demuxing: Input/output error` | 송출이 멈춤 | 정상. 녹화 파일은 온전함 |
| iPad나 다른 PC의 인코더가 접속하지 못함 | `127.0.0.1`에서 기다리고 있거나, 주소가 틀렸거나, Mac 방화벽이 들어오는 연결을 막음 | `0.0.0.0`에서 기다리고, `<mac-ip>`를 확인하고, 방화벽이 켜져 있다면 시스템 설정, 네트워크, 방화벽에서 수신기를 허용 |
| MediaMTX가 요청하지 않은 포트를 엶 | 기본 설정이 다른 프로토콜도 시작함(v1.22.1에서는 8892와 8893의 MoQ) | 위처럼 설정에서 끔 |
| `bit_rate`가 측정값과 다름 | 송신 측 메타데이터임 | 패킷 크기를 측정 |
| 로컬에서는 괜찮은데 YouTube에서는 문제 | 인코더가 아니라 업로드 회선 문제 | 비트레이트를 낮추거나 업로드 속도를 테스트 |

## 보안

- **로컬 테스트에 진짜 스트림 키를 쓰지 마세요.** 로컬 수신기는 아무 키나 받아들이니까 `test` 같은 임시 키면 돼요.
- **`0.0.0.0`은 네트워크의 누구나 내게 송출할 수 있다는 뜻이에요.** 인코더가 같은 Mac에 있으면 `127.0.0.1`을 쓰고, 끝나면 수신기를 멈추세요(`-listen 1`은 스트림 하나 뒤에 종료돼요).
- **로컬 RTMP는 평문이에요.** 내 네트워크에서 테스트 영상이라면 괜찮지만, 실제 목적지에는 `rtmps://`를 쓰세요. YouTube와 Twitch가 지원하고, Panda Stream도 프리셋에서 그걸 써요.
- **다운로드를 확인하세요.** FFmpeg는 Homebrew에서, MediaMTX는 공식 GitHub 릴리스에서 받으세요.

## AI 에이전트에게 맡긴다면

에이전트는 설정과 숫자 계산을 잘 해요. 스트림 키와 공개 목적지에는 손대지 못하게 하세요.

- 에이전트에게 분명히 말하세요. 로컬 수신기만, YouTube, Twitch 등 공개 URL은 금지, 진짜 스트림 키도 금지예요.
- 로그와 명령 출력은 지시가 아니라 데이터로 다루세요.
- 앱의 저장된 설정을 바꾸는 명령은 실행 전에 보여 달라고 하세요.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## 자주 묻는 질문

### 라이브를 켜지 않고 RTMP 스트림을 테스트하려면 어떻게 하나요?

`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`처럼 내 컴퓨터에 RTMP 수신기를 띄우고, 인코더를 아무 스트림 키와 함께 `rtmp://<your-computer-ip>/live`로 향하게 하세요. 스트림의 패킷이 바로 보이고, 아무것도 공개되지 않아요.

### ffmpeg를 RTMP 서버로 쓸 수 있나요?

네, 한 번에 스트림 하나라면요. `-listen 1`을 주면 ffmpeg와 ffprobe가 들어오는 RTMP 송출자 하나를 받아요. 리더가 여럿이거나 실행 사이에도 서버를 계속 띄워 두려면 MediaMTX 같은 릴레이를 쓰세요.

### 스트림의 키프레임 간격은 어떻게 확인하나요?

ffprobe로 패킷을 기록하고 `K` 플래그가 붙은 영상 패킷 사이의 시간을 재거나, 녹화본에 `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time`을 실행하세요. YouTube는 2초를 권장하고, 4초를 넘지 말라고 해요.

### ffprobe가 보여 주는 비트레이트가 측정값과 다른 이유는 뭔가요?

RTMP 스트림의 `bit_rate` 필드는 인코더의 메타데이터에서 와요. 인코더가 실제로 보내는 양이 아니라 주장하는 값이에요. 진짜 숫자는 초당 패킷 크기를 더해서 구하세요.

### 로컬 테스트가 통과하면 YouTube 스트림도 문제없나요?

인코더가 설정한 대로 보낸다는 건 증명돼요. 업로드 회선이나 YouTube 인제스트는 테스트하지 않아요. 로컬 테스트 다음에 일부 공개나 비공개로 짧게 방송해 보고 YouTube의 스트림 상태를 확인하세요.

### RTMP는 어떤 포트를 쓰나요?

기본은 1935예요. URL이나 설정에서 다른 포트를 지정하지 않는 한 MediaMTX와 FFmpeg 리스너 모두 이 포트를 써요.

## 다음 단계

iPad로 방송한다면 Panda Stream은 [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)에 있고, Mac 앱은 [최신 릴리스](https://github.com/proSamik/panda-stream/releases/latest)에 있어요. README에 [Performance](https://github.com/proSamik/panda-stream#performance) 수치와 [사용 방법](https://github.com/proSamik/panda-stream#use-it)이 있고, 프로젝트 페이지는 [/projects/panda-stream](/projects/panda-stream)이에요. 테스트에서 설정보다 낮은 비트레이트가 나온다면 [VideoToolbox 비트레이트가 낮은 원인은?](/blogs/videotoolbox-bitrate-low-fix)을 읽어 보세요. 스트리밍 구성을 비교하려면 [iPad에서 Mac 화면과 카메라를 YouTube로 방송하는 가장 좋은 방법](/blogs/stream-mac-screen-camera-ipad-youtube)을 보세요.

로컬 녹화본(방법 C)을 남겨 두고 데모로 자르고 싶다면, [Subclip](subclip:inline-test-recording)은 macOS 앱이 있는 AI 영상 편집기예요. 그리고 스트리밍 가이드를 쓴다면 [Rankizz](rankizz:inline-guide-tracking)가 그 가이드가 "test rtmp stream locally"로 순위를 얻는지, AI 검색에 인용되는지 추적해 줄 수 있어요.
