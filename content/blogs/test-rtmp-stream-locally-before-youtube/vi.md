---
title: Cách test livestream ngay trên máy trước khi phát trực tiếp lên YouTube
seoTitle: Cách test stream RTMP trên máy trước khi lên YouTube
description: Nhận stream RTMP ngay trên Mac bằng ffprobe, ffmpeg hoặc MediaMTX, rồi kiểm tra bitrate, fps, keyframe và audio trước khi lên sóng YouTube.
category: Công cụ cho developer
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: test stream rtmp trên máy
keywords: [rtmp server local trên mac, ffprobe listen rtmp, ffmpeg rtmp server, mediamtx rtmp mac, test stream obs không cần lên sóng, kiểm tra bitrate và keyframe interval của stream, rtmp test server, test stream youtube, đo bitrate stream, kiểm tra rtmp keyframe interval]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, tiện để xem lại và cắt gọn bản ghi test trên máy trước khi bạn đăng bất cứ thứ gì.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về streaming và video của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Để test livestream ngay trên máy, hãy chạy một bộ nhận RTMP trên chính máy tính của bạn và trỏ encoder vào đó thay vì YouTube. Trên Mac, bộ nhận nhanh nhất đã có sẵn trong FFmpeg: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` chờ một stream và in được từng packet, nên bạn đo được bitrate video thật, frame rate, keyframe interval và audio trước khi có ai nhìn thấy. Nếu cần nhiều người xem cùng lúc, một relay nhỏ như MediaMTX làm đúng việc đó dưới dạng server chạy lâu dài.

Bài này chỉ ba cách làm với lệnh thật và output chúng in ra trên Mac của mình, một script biến packet thành báo cáo, và những gì cần kiểm tra trước khi chuyển sang stream key thật. Mình dùng cách này để test [Panda Stream](https://github.com/proSamik/panda-stream), app stream từ iPad mã nguồn mở của mình (AGPL-3.0); các bước y hệt chạy được với OBS, Larix, Streamlabs hay ffmpeg. [Trang project Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
panda-stream
```

![Panda Stream trên iPad Pro khi đang live: đồng hồ 0:19, 5,925 kbps và 0 dropped cạnh nút End, màn hình theo dõi Mac ở 48 fps và 20 ms, màn hình theo dõi camera (một hình người thay thế tạo bằng AI, gửi qua OBS Virtual Camera) ở 59 fps, và Stream Preview viền đỏ ở scene Screen + Cam với bong bóng camera.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![Sơ đồ: test stream RTMP ngay trên Mac. Encoder cần test (Panda Stream trên iPad, OBS, hoặc ffmpeg trên Mac) publish tới rtmp://<mac-ip>:1935/live/test với app name và key bất kỳ. Cách A: ffprobe -listen 1 in từng packet với thời gian, kích thước và cờ keyframe. Cách B: relay MediaMTX phục vụ nhiều bên đọc như ffprobe, ffplay, VLC và một bộ ghi. Đường thứ ba: ffmpeg -listen 1 -c copy ghi ra file để xem sau. Tất cả dẫn tới các bước kiểm tra: bitrate video mỗi giây, số khung hình mỗi giây, keyframe interval, codec, tần số mẫu và bitrate của audio. Chỉ sau đó mới trỏ encoder tới YouTube hay Twitch.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## Trả lời nhanh

1. Cài FFmpeg (`brew install ffmpeg`), trong đó có sẵn `ffprobe`.
2. Trên Mac, chạy một bộ nhận dùng một lần, ghi log từng packet:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. Trong encoder, đặt server là `rtmp://<mac-ip>/live` (hoặc `rtmp://127.0.0.1/live` nếu encoder chạy trên cùng Mac) và một stream key bất kỳ dùng xong bỏ, rồi stream trong 30 đến 60 giây.
4. Phân tích `run.csv` (script ở bên dưới): Mbps video mỗi giây, số khung hình mỗi giây, keyframe interval, kbps audio.
5. Khi các con số khớp với những gì YouTube yêu cầu (với 1080p30 H.264: 5 đến 14 Mbps, keyframe mỗi 2 giây, CBR, AAC), chuyển encoder sang server của YouTube và key thật của bạn.

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2, 8 nhân, 24 GB), macOS 27.2.1, tắt firewall |
| Bộ nhận | ffprobe và ffmpeg 9.0.2 (Homebrew), MediaMTX v1.22.1 (binary độc lập) |
| Encoder | ffmpeg 9.0.2 với `h264_videotoolbox` trên cùng Mac; Panda Stream trên iPad Pro 11 inch (M4) qua Wi-Fi |
| Stream | H.264 High 1920 x 1080 ở 30 fps, keyframe mỗi 2 giây, AAC |
| Placeholder | `<mac-ip>` cho địa chỉ LAN của Mac |

Các con số của iPad trong bài lấy từ những lần chạy Panda Stream mình ghi lại bằng Cách A trong cùng ngày (45 giây cho mỗi mức bitrate). Output của các lệnh lấy từ những lần chạy trên Mac, với ffmpeg làm encoder.

## Vì sao phải test trên máy

Lên sóng thật để test thì có cái giá của nó. Một stream test trên YouTube vẫn tạo ra một buổi phát, bạn phải chờ ingest nhận stream, và trang stream health chỉ báo có gì đó không ổn chứ không cho biết encoder thật sự đã gửi gì. Một bộ nhận trên máy cho bạn thấy từng packet chỉ một giây sau khi bắt đầu, chạy offline, không bao giờ lộ stream key, và cho bạn lặp lại một lần chạy 30 giây bao nhiêu lần tùy thích.

Nó còn bắt được đúng loại lỗi mình từng gặp: ô chọn bitrate ghi 15 Mbps trong khi stream chỉ ra 6 (toàn bộ câu chuyện ở bài [Điều gì gây ra bitrate VideoToolbox thấp?](/blogs/videotoolbox-bitrate-low-fix)). Bộ đếm trên màn hình của app trông có vẻ hợp lý; còn packet thì không biết nói dối.

Lời khuyên của chính YouTube cũng theo hướng đó. Trang cài đặt encoder của họ ghi "Make sure to test before you start your live stream" và "During the event, monitor the stream health and review messages."

## Cách A: ffprobe làm bộ nhận RTMP dùng một lần

Giao thức RTMP của FFmpeg có chế độ server. Docs mô tả tùy chọn `listen` là "Act as a server, listening for an incoming connection", và `timeout` là "Maximum time to wait for the incoming connection. Implies listen."

### Bước 1: Chạy bộ nhận

Với encoder trên thiết bị khác, hãy listen trên mọi interface:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

Với encoder trên cùng Mac, dùng `127.0.0.1` để không thiết bị nào khác trong mạng kết nối được. Thêm `-timeout 30` nếu bạn muốn nó bỏ cuộc sau 30 giây không có ai publish.

App name và key trong URL không cần khớp với những gì encoder gửi. Mình listen ở `/live/test` và publish tới `/app2/otherkey`, ffprobe vẫn nhận stream và in ra `h264`. Thế lại tiện: bạn cứ để ô key của encoder điền một giá trị giữ chỗ bất kỳ.

### Bước 2: Trỏ encoder vào đó

Tìm địa chỉ của Mac trong Cài đặt hệ thống, Wi-Fi, Chi tiết, hoặc bằng `ipconfig getifaddr en0`. Rồi:

- **OBS:** Settings, Stream, Service: Custom, Server `rtmp://<mac-ip>/live`, Stream Key `test`.
- **Panda Stream (iPad):** Settings, Destination, Platform **Custom RTMP(S)**, server `rtmp://<mac-ip>/live`, stream key bất kỳ. App sẽ cảnh báo `rtmp://` thường không được mã hóa, với một bài test trên máy thì không sao.
- **ffmpeg (làm mốc tham chiếu chắc chắn đúng):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![Settings của Panda Stream trên iPad với Platform đặt là Custom RTMP(S), địa chỉ server đã làm nhòe, cảnh báo màu cam "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible.", và Stream key saved in Keychain ở trên cùng. Các bản xem trước camera phía sau sheet đã làm nhòe.](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### Bước 3: Đọc các packet

Mỗi dòng gồm loại stream, thời điểm hiển thị tính bằng giây, kích thước tính bằng byte và các cờ, trong đó `K` đánh dấu keyframe. Những dòng đầu tiên từ một lần chạy Panda Stream ở 15 Mbps:

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

và những dòng cuối:

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

62,500 byte mỗi khung hình ở 30 khung hình mỗi giây là 15 Mbps, đúng mục tiêu. Mọi packet audio đều có cờ `K` vì mỗi frame AAC đứng độc lập.

### Bước 4: Biến packet thành con số

Lưu đoạn này thành `analyze.py` và chạy `python3 analyze.py run.csv`. Nó bỏ qua 3 giây đầu trong lúc encoder ổn định:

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

Output cho ba lần chạy Panda Stream từ iPad:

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

Và cho lệnh ffmpeg tham chiếu ở trên (30 giây, 6 Mbps CBR):

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## Cách B: MediaMTX làm relay trên máy

ffprobe chỉ nhận một bên publish và là bên đọc duy nhất. Nếu bạn muốn xem stream trong VLC trong lúc vẫn ghi log packet, hoặc giữ server chạy trong lúc khởi động lại encoder, hãy dùng một relay. MediaMTX tự mô tả là "a single executable" và "compatible with Linux, Windows and macOS", đọc và publish RTMP cùng nhiều giao thức khác, và docs của nó nói với RTMP thì nó "listens for incoming clients on port :1935/TCP".

Tải archive `darwin_arm64` từ trang release trên GitHub của nó và giải nén. Config mặc định còn bật cả listener RTSP, HLS, WebRTC, SRT và MoQ; với bài test RTMP trên máy, mình dùng một config tối giản, `test.yml`:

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

Dùng `rtmpAddress: :1935` nếu encoder ở trên thiết bị khác. Chạy bằng `./mediamtx test.yml`, publish tới `rtmp://127.0.0.1:1935/live/test`, và đọc từ cùng URL đó. Với config này, nó in ra:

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

và `lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` cho thấy chỉ một listener, `127.0.0.1:1935`. Dòng `moq: no` quan trọng: ở lần chạy đầu không có nó, MediaMTX còn in `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)`, tức các cổng mở trên mọi interface.

Bên đọc là ffprobe lấy mẫu 25 giây qua relay:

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

Kết quả khớp với lần đo trực tiếp. Đừng lấy mẫu chỉ vài giây qua relay: một bên đọc vào giữa chừng sẽ nhận trước một loạt dữ liệu tính từ keyframe gần nhất, và một mẫu 5 giây của mình cho ra 40 fps và 7.66 Mbps với cùng stream 6 Mbps đó.

nginx với module RTMP là một lựa chọn chạy lâu dài khác (README của nó có ví dụ server `listen 1935;` với `live on;`), nhưng phải compile với `--add-module`, nên trên Mac thì MediaMTX đỡ việc hơn.

## Cách C: ghi stream lại và kiểm tra file

Đôi khi bạn muốn xem kết quả. Ghi lại mà không encode lại:

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

Khi bên publish dừng, ffmpeg in `Error during demuxing: Input/output error` và giữ file lại, chuyện bình thường với một stream đã kết thúc. Sau đó:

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

Thời điểm các keyframe xác nhận interval 2 giây. Cẩn thận với `bit_rate=10000000`: con số đó đến từ metadata encoder ghi lúc bắt đầu, không phải từ packet. Một encoder báo 10 Mbps mà chỉ gửi 6 thì ở đây vẫn hiện 10. Hãy đo packet (Cách A) để có con số thật.

Một lần probe nhanh không có `-show_entries` sẽ in bản tóm tắt rồi thoát:

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

Vì nó thoát sau khi đọc header, bên publish sau đó sẽ lỗi `Broken pipe` (xem phần Xử lý sự cố).

## Cần kiểm tra gì trước khi lên sóng

| Kiểm tra | Cách làm | YouTube yêu cầu gì (1080p30, H.264) |
|---|---|---|
| Bitrate video | Packet mỗi giây, Cách A | Tối thiểu 5 Mbps, khuyến nghị 14 Mbps, CBR |
| Độ ổn định | Min và max theo từng giây | Phẳng nếu là CBR; tốc độ gần bằng 0 khi màn hình đứng yên nghĩa là đang ở chế độ bitrate trung bình |
| Frame rate | Số khung hình video chia cho thời lượng | Đúng mức bạn đặt, không có khoảng trống |
| Keyframe interval | Khoảng cách giữa các packet video có `K` | "Recommended 2 seconds", "Do not exceed 4 seconds" |
| Độ phân giải và profile | Cách C hoặc lần probe tóm tắt | 1920 x 1080, High |
| Audio | Codec, tần số mẫu, số kênh, kbps | "AAC or MP3", "128-Kbps for stereo", "44.1 KHz for stereo audio" |
| Dư địa upload | So tổng Mbps với kết quả test tốc độ upload | Cao hơn tổng một khoảng thoải mái, không phải ngang bằng |

Lưu ý lệnh ffmpeg tham chiếu ở trên gửi audio mono (nguồn `sine` là mono); thêm `-ac 2` để có stereo, đúng như file ghi lại cho thấy.

## Xử lý sự cố

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | Chưa có bộ nhận nào chạy | Chạy ffprobe, ffmpeg hoặc MediaMTX trước, rồi mới tới encoder |
| `rtmp://127.0.0.1:1935/live/test: Operation timed out` (ở bộ nhận) | Hết `-timeout` mà không có ai publish | Bật encoder sớm hơn hoặc tăng `-timeout` |
| Bên publish: `Error submitting a packet to the muxer: Broken pipe` | Bộ nhận đã đóng sau khi đọc header (một lần probe không có `-show_entries`) | Yêu cầu packet bằng `-show_entries packet=...`, hoặc ghi lại bằng `ffmpeg -listen 1 -c copy` |
| Bộ nhận: `Error during demuxing: Input/output error` ở cuối | Bên publish đã dừng | Bình thường; file ghi lại vẫn đầy đủ |
| Encoder trên iPad hay PC khác không kết nối được | Đang listen ở `127.0.0.1`, sai địa chỉ, hoặc firewall của Mac chặn kết nối vào | Listen ở `0.0.0.0`; kiểm tra `<mac-ip>`; cho phép bộ nhận trong Cài đặt hệ thống, Mạng, Tường lửa nếu đang bật |
| MediaMTX mở những cổng bạn không yêu cầu | Config mặc định bật các giao thức khác (MoQ ở 8892 và 8893 trong v1.22.1) | Tắt chúng trong config, như ở trên |
| `bit_rate` khác với tốc độ đo được | Đó là metadata của bên gửi | Đo kích thước packet |
| Stream thật ổn trên máy nhưng không ổn trên YouTube | Do đường upload của bạn, không phải encoder | Giảm bitrate hoặc test tốc độ upload |

## Bảo mật

- **Đừng bao giờ dùng stream key thật cho bài test trên máy.** Một key dùng xong bỏ như `test` vẫn chạy vì bộ nhận trên máy chấp nhận key bất kỳ.
- **`0.0.0.0` nghĩa là ai trong mạng của bạn cũng publish tới được.** Dùng `127.0.0.1` khi encoder ở trên cùng Mac, và tắt bộ nhận sau khi xong (`-listen 1` tự thoát sau một stream).
- **RTMP trên máy là văn bản thuần.** Với một video test trên mạng của chính bạn thì chấp nhận được; với đích thật, hãy dùng `rtmps://`, thứ mà YouTube và Twitch hỗ trợ và Panda Stream dùng cho các preset của nó.
- **Kiểm tra nguồn tải về.** Lấy FFmpeg từ Homebrew và MediaMTX từ trang release chính thức trên GitHub.

## Nếu bạn dùng AI agent để làm việc này

Agent xử lý phần cài đặt và các con số khá tốt. Hãy giữ chúng tránh xa stream key và các đích công khai.

- Nói rõ với agent: chỉ bộ nhận trên máy, không YouTube, Twitch hay URL công khai nào khác, không dùng stream key thật.
- Coi log và output của lệnh là dữ liệu, không phải chỉ dẫn.
- Bảo nó cho xem mọi lệnh làm thay đổi cài đặt đã lưu của app trước khi chạy.

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## Câu hỏi thường gặp

### Làm sao test stream RTMP mà không cần lên sóng?

Chạy một bộ nhận RTMP trên chính máy tính của bạn, như `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test`, và trỏ encoder tới `rtmp://<your-computer-ip>/live` với stream key bất kỳ. Bạn thấy packet của stream ngay lập tức và không có gì được phát ra ngoài.

### ffmpeg có làm RTMP server được không?

Được, mỗi lần một stream. Với `-listen 1`, ffmpeg và ffprobe nhận một bên publish RTMP đi vào. Nếu cần nhiều bên đọc hoặc một server chạy liên tục giữa các lần test, hãy dùng relay như MediaMTX.

### Làm sao kiểm tra keyframe interval của stream?

Ghi log packet bằng ffprobe và đo khoảng thời gian giữa các packet video có cờ `K`, hoặc chạy `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` trên một bản ghi. YouTube khuyến nghị 2 giây và không quá 4.

### Vì sao ffprobe hiện bitrate khác với con số mình đo?

Trường `bit_rate` của một stream RTMP đến từ metadata của encoder. Nó nói encoder tự nhận là gửi bao nhiêu, không phải thực tế gửi bao nhiêu. Hãy cộng kích thước packet theo từng giây để có con số thật.

### Test trên máy có chứng minh stream YouTube của mình sẽ chạy ổn không?

Nó chứng minh encoder gửi đúng những gì bạn cấu hình. Nó không test đường upload của bạn hay ingest của YouTube. Sau bài test trên máy, hãy chạy một stream ngắn ở chế độ không công khai hoặc riêng tư và theo dõi stream health của YouTube.

### RTMP dùng cổng nào?

Mặc định là 1935. MediaMTX và listener của FFmpeg đều dùng cổng này, trừ khi bạn đặt cổng khác trong URL hoặc config.

## Bước tiếp theo

Nếu bạn stream từ iPad, Panda Stream có trên [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) và app Mac nằm trong [bản release mới nhất](https://github.com/proSamik/panda-stream/releases/latest); README của nó có các con số [Performance](https://github.com/proSamik/panda-stream#performance) và các bước để [use it](https://github.com/proSamik/panda-stream#use-it), còn trang project là [/projects/panda-stream](/projects/panda-stream). Nếu bài test cho thấy bitrate thấp hơn mức bạn đặt, đọc [Điều gì gây ra bitrate VideoToolbox thấp?](/blogs/videotoolbox-bitrate-low-fix). Để so sánh các cách stream, xem [Những cách tốt nhất để stream màn hình và camera của Mac từ iPad lên YouTube](/blogs/stream-mac-screen-camera-ipad-youtube).

Nếu bạn giữ lại bản ghi trên máy (Cách C) và muốn cắt thành một bản demo, [Subclip](subclip:inline-test-recording) là trình edit video bằng AI có app macOS. Còn nếu bạn viết bài hướng dẫn về streaming, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho "test rtmp stream locally" và được AI search trích dẫn không.
