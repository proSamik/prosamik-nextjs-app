---
title: Điều gì gây ra bitrate VideoToolbox thấp? Sửa stream chọn 15 Mbps mà chỉ encode ở 6
seoTitle: Bitrate VideoToolbox thấp? Sửa stream 15 Mbps bị kẹt ở 6
description: Vì sao stream H.264 VideoToolbox chỉ ra 6 Mbps khi bạn chọn 15, cách đo bằng ffprobe, và nên dùng cài đặt bitrate nào cho livestream.
category: Công cụ cho developer
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: videotoolbox bitrate
keywords: [videotoolbox bitrate quá thấp, videotoolbox constant bitrate, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox bitrate, haishinkit bitrate, đo bitrate rtmp bằng ffprobe, bitrate livestream ios, bitrate youtube 1080p]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, hữu ích để cắt một stream test đã ghi hay một đoạn trước và sau khi sửa bitrate thành clip ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về encode video và streaming của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Bitrate VideoToolbox thấp gần như luôn có một trong ba nguyên nhân: bitrate bạn chọn không bao giờ tới được encoder (nó đặt cho một đường khác, hoặc encoder nhận một giá trị cố định trong code), encoder chạy ở chế độ bitrate trung bình với một hình ảnh dễ nên đơn giản là cần ít bit hơn, hoặc con số bạn nhìn vào hoàn toàn không phải bitrate đã encode (một giá trị trong header hay một bộ đếm upload đã làm mượt). Trường hợp của mình là nguyên nhân đầu tiên. App stream từ iPad của mình có lựa chọn 15 Mbps trong Settings, nhưng stream tới YouTube luôn là 6 Mbps, vì 15 Mbps chỉ đặt cho đường Mac sang iPad, còn encoder của stream thì có `bitRate: 6_000_000` viết cứng trong đó.

Bài này đi qua lỗi đó, phép đo đã chứng minh nó, cách sửa, và những gì các thuộc tính bitrate của VideoToolbox thật sự hứa hẹn theo chính header của Apple. App là [Panda Stream](https://github.com/proSamik/panda-stream), studio stream trên iPad mã nguồn mở của mình (AGPL-3.0), nên mọi đoạn code ở đây đều thật và công khai. Cách đo dùng được cho mọi encoder RTMP: OBS, Larix, ffmpeg hay app của chính bạn. [Trang project Panda Stream](/projects/panda-stream) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
panda-stream
```

![Panda Stream trên iPad Pro khi đang live: đồng hồ 0:19, 5,925 kbps và 0 dropped cạnh nút End, màn hình theo dõi Mac ở 48 fps và 20 ms, màn hình theo dõi camera (một hình người thay thế tạo bằng AI, gửi qua OBS Virtual Camera) ở 59 fps, và Stream Preview viền đỏ ở scene Screen + Cam với bong bóng camera.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![Sơ đồ: hai cài đặt bitrate trên hai đường khác nhau. Đường 1, Mac sang iPad qua Wi-Fi nội bộ: màn hình Mac từ Panda Stream Sender được encode HEVC ở chất lượng Mac sang iPad (mặc định 1440p60 ở 15 Mbps, 1080p60 ở 10, 1080p30 ở 6), rồi iPad giải mã và ghép bản phát. Đường 2, iPad lên YouTube qua đường upload của bạn: trước khi sửa, Publisher có bitRate 6_000_000 cố định trong code; sau khi sửa, Settings, Destination có ô chọn Video bitrate với 6, 10 hoặc 15 Mbps lưu riêng cho từng nền tảng, cấp cho H.264 1080p30 CBR qua RTMPS lên YouTube. Chọn 15 Mbps cho đường 1 không bao giờ thay đổi đường 2.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## Trả lời nhanh

1. **Đo thứ thật sự được gửi đi.** Trỏ encoder vào một RTMP listener trên máy và cộng kích thước packet theo từng giây: `ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`. Đừng tin bitrate trong header của stream; đó là bất cứ thứ gì bên gửi ghi vào.
2. **Nếu nó phẳng lì 6.00 Mbps dù bạn chọn gì,** cài đặt chưa được nối tới encoder. Lần theo giá trị từ UI tới `VTCompressionSession` (hoặc tới `VideoCodecSettings` nếu bạn dùng HaishinKit).
3. **Nếu nó thấp hơn mục tiêu rất nhiều khi màn hình đứng yên,** encoder đang ở chế độ bitrate trung bình và hình ảnh dễ. `kVTCompressionPropertyKey_AverageBitRate` là mục tiêu dài hạn, "not a hard limit". Dùng `kVTCompressionPropertyKey_ConstantBitRate` (macOS 13 và iOS 16 trở lên) nếu server ingest muốn tốc độ ổn định.
4. **Nếu nó vượt quá,** thêm `kVTCompressionPropertyKey_DataRateLimits` (một giới hạn cứng tính bằng byte trên mỗi khoảng thời gian) cạnh bitrate trung bình.
5. **Kiểm tra lại kết quả** với cùng listener: bitrate video theo từng giây, số khung hình mỗi giây và keyframe interval.

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2, 8 nhân, 24 GB), macOS 27.2.1 |
| iPad | iPad Pro 11 inch (M4), bản build Panda Stream đã có bản sửa |
| Bộ nhận | ffprobe 9.0.2 với `-listen 1`, trên Mac |
| Stream | H.264 High, 1920 x 1080, 30 fps, CBR, keyframe mỗi 2 giây, AAC |
| Thư viện RTMP trên iPad | HaishinKit 2.3.3 |
| Các lần chạy Panda | 45 giây cho mỗi mức (6, 10, 15 Mbps) qua mạng nội bộ |
| Các lần chạy chỉ trên Mac | mỗi lần 30 giây, ffmpeg 9.0.2 `h264_videotoolbox` đẩy tới `127.0.0.1` |
| Placeholder | `<mac-ip>` cho địa chỉ LAN của Mac |

## Triệu chứng: chọn 15 Mbps, gửi đi 6 Mbps

Panda Stream có hai nửa. Panda Stream Sender trên Mac thu màn hình và gửi sang iPad; Panda Stream trên iPad trộn màn hình với camera và stream kết quả lên YouTube hay Twitch. Settings trên iPad có ô chọn **Quality** với lựa chọn cao nhất ghi "1440p, 60 fps (15 Mbps)". Nó trông như chất lượng stream. Nhưng không phải.

Phần hiển thị trực tiếp trên iPad lần nào cũng báo cùng một thứ: khoảng 6,000 kbps. Ảnh chụp màn hình này là từ một stream test trước khi sửa:

![Thanh trên cùng của Panda Stream trên iPad khi đang live: các nút Settings, Follow và Chat bên trái, và bên phải là đồng hồ stream 0:19, 5,925 kbps, 0 dropped, và nút End.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

5,925 kbps khi đang chọn "15 Mbps" không phải nhiễu. Đó là một con số không nhúc nhích, nghĩa là có một hằng số ở đâu đó.

## Nguyên nhân 1: cài đặt không bao giờ tới được encoder

Có hai encoder và hai bitrate, trên hai đường khác nhau:

- **Mac sang iPad.** Mac encode màn hình thành HEVC và gửi qua Wi-Fi nội bộ. Ô chọn Quality đặt cho đường này: 1440p60 ở 15 Mbps (mặc định), 1080p60 ở 10 Mbps hoặc 1080p30 ở 6 Mbps.
- **iPad lên YouTube.** iPad ghép bản phát ở 1080p30, encode thành H.264 và phát qua RTMPS. Đây là bitrate duy nhất YouTube từng thấy.

Cài đặt của encoder thứ hai là một hằng số static trong `Publisher.swift`:

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

Vậy 15 Mbps đúng là làm hình Mac sang iPad nét hơn (iPad có nguồn tốt hơn để ghép), nhưng bản phát đi YouTube luôn bị encode lại ở 6 Mbps. Giá trị đó là mặc định hợp lý cho Twitch vào lúc được viết, và không có gì trên UI nói khác đi.

Đây là dạng phổ biến nhất của lỗi "bitrate VideoToolbox thấp": VideoToolbox làm đúng y những gì nó được bảo. Nếu con số của bạn là một giá trị tròn đáng ngờ và không bao giờ thay đổi, hãy tìm chỗ encoder được cấu hình, đừng nhìn vào encoder.

## Mình đã đo như thế nào

Bạn không sửa được thứ bạn không thấy, và phần hiển thị của chính iPad là một bộ đếm upload đã làm mượt. Mình muốn bitrate của chính video đã encode, theo từng giây, đo từ bên ngoài app. ffprobe có thể làm RTMP server: với `-listen 1` nó chờ một bên publish, và với `-show_entries packet=...` nó in một dòng cho mỗi packet audio hay video. Docs giao thức của FFmpeg mô tả `listen` là "Act as a server, listening for an incoming connection."

Trên Mac:

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

Trên iPad, trong Settings, Destination của Panda Stream, mình chọn **Custom RTMP(S)**, đặt server là `rtmp://<mac-ip>/live` với một stream key dùng xong bỏ (listener của ffmpeg nhận app name và key bất kỳ), rồi bấm Go Live trong 45 giây và End. Những dòng đầu tiên của file trông thế này (loại stream, thời điểm hiển thị tính bằng giây, kích thước tính bằng byte, cờ; `K` đánh dấu keyframe):

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

Sau đó một script Python ngắn biến packet thành con số. Nó bỏ qua 3 giây đầu (encoder đang tăng tốc), cộng số byte video theo từng giây, và đo khoảng cách giữa các keyframe:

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

Toàn bộ các bước để setup một bộ nhận trên máy, kể cả MediaMTX làm phương án thay thế, có trong bài [Cách test livestream ngay trên máy trước khi phát trực tiếp lên YouTube](/blogs/test-rtmp-stream-locally-before-youtube).

## Cách sửa: truyền bitrate vào lúc Go Live

Bản sửa gồm bốn commit nhỏ ở phía iPad.

**1. Publisher nhận bitrate thay vì tự giữ một giá trị.** `videoSettings` trở thành một hàm, và `start(url:key:bitRate:)` truyền giá trị xuống `setVideoSettings`:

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

**2. Ba lựa chọn với mặc định theo từng nền tảng.** Twitch và YouTube muốn những thứ khác nhau, nên mặc định đi theo đích:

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

**3. Lựa chọn được lưu riêng cho từng nền tảng** trong `StudioModel` (một dictionary theo khóa nền tảng, lưu dưới `streamBitrate.v1`) và được đọc lúc Go Live: `publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`.

**4. Ô chọn nằm đúng chỗ người ta tìm.** Nó ở Settings, Destination, có nhãn **Video bitrate**, bị khóa khi đang live, với chú thích: "The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live." Ô chọn Quality cũ được đổi tên thành **Mac to iPad quality** để hai thứ không bị nhầm nữa. Một unit test chốt các giá trị mặc định (`.twitch` cho 6, `.youtube` và `.custom` cho 10).

Một ghi chú về con số của YouTube: trang cài đặt encoder của YouTube ghi 1080p ở 30 fps với H.264 tối thiểu 5 Mbps và khuyến nghị 14 Mbps (4 và 10 Mbps với AV1 hoặc H.265). Nên 10 Mbps là mặc định an toàn mà phần lớn đường upload giữ được, và 15 Mbps có sẵn nếu đường upload của bạn kham nổi.

## Trước và sau, có số đo

Cùng iPad, cùng Mac, cùng bộ nhận, 45 giây cho mỗi mức. Trước khi sửa thì không có gì để đo theo từng mức: lựa chọn nào cũng gửi 6 Mbps cố định, đó là dòng đầu tiên. Sau khi sửa:

| Cài đặt Video bitrate | Video đo được | Theo từng giây (min, trung vị, max) | Khung hình, fps | Keyframe interval | Audio |
|---|---|---|---|---|---|
| Trước khi sửa (chọn gì cũng vậy) | 6 Mbps, cố định trong code | | | | |
| 6 Mbps | 6.00 Mbps | 5.98, 6.00, 6.00 | 1,364 trong 45.4 giây, 30.02 | 1.97 đến 2.00 giây | khoảng 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67, 10.00, 10.33 | 1,371 trong 45.7 giây, 30.02 | 1.97 đến 2.00 giây | khoảng 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95, 15.00, 15.00 | 1,373 trong 45.7 giây, 30.02 | 1.97 đến 2.00 giây | khoảng 129 kbps |

Không lần chạy nào thiếu khung hình (30 fps suốt cả thời lượng), và keyframe interval giữ ở 2 giây, đúng như YouTube khuyến nghị ("Keyframe frequency: Recommended 2 seconds", "Do not exceed 4 seconds").

![Biểu đồ đường của bitrate video bản phát Panda Stream theo từng giây sau khi sửa, trong 45 giây, nhận bằng ffprobe -listen 1 trên Mac. Ba đường phẳng sau một giây tăng tốc: mức 6 Mbps đo được 6.00 Mbps, mức 10 Mbps đo được 10.01 Mbps với dao động nhỏ giữa 9.7 và 10.3 trong năm giây đầu, và mức 15 Mbps đo được 15.01 Mbps. Trước khi sửa, lựa chọn nào cũng được gửi ở 6 Mbps.](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

Các đường phẳng vì encoder chạy ở chế độ bitrate cố định, chủ đề của phần tiếp theo.

## Nguyên nhân 2: chế độ bitrate trung bình với một hình ảnh dễ

Kể cả khi đã nối đúng con số, VideoToolbox vẫn có thể tạo ra ít bit hơn nhiều so với yêu cầu. Đó không phải lỗi; đó là ý nghĩa của thuộc tính bitrate trung bình. Header của Apple (`VTCompressionProperties.h`) ghi:

- `kVTCompressionPropertyKey_AverageBitRate`: "The long-term desired average bit rate in bits per second." và "This is not a hard limit; the bit rate may peak above this." Phần tổng quan thêm: "It is a soft limit, so the encoder may overshoot or undershoot."
- `kVTCompressionPropertyKey_DataRateLimits`: "Zero, one or two hard limits on data rate." Mỗi giới hạn là "a data size in bytes and a duration in seconds", truyền vào dưới dạng "a CFArray of an even number of CFNumbers, alternating between bytes and seconds." Phần tổng quan: "The encoder will not overshoot."
- `kVTCompressionPropertyKey_ConstantBitRate`: "Requires that the encoder use a Constant Bit Rate algorithm." Nó có từ macOS 13 và iOS 16, nó "is not compatible with kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, and kVTCompressionPropertyKey_VariableBitRate", "the encoder will pad the frame if they are smaller than they need to be", và "kVTCompressionPropertyKey_ExpectedFrameRate should be set along with kVTCompressionPropertyKey_ConstantBitRate to ensure effective CBR rate control."

Apple cũng nói CBR "is not recommended for general streaming or export scenarios. It is intended for interoperability with certain streaming CDNs which specifically require that data rates not drop even during low motion and activity scenes." Các server ingest cho livestream như của YouTube thuộc nhóm đó: trang encoder của YouTube ghi "Bitrate encoding: CBR".

Để thấy khác biệt trên phần cứng thật, mình chạy encoder `h264_videotoolbox` của ffmpeg trên Mac, dùng cùng các thuộc tính VideoToolbox đó (tùy chọn `-constant_bit_rate` của nó được ghi là "Require constant bit rate (macOS 13 or newer)"), và đẩy 30 giây tới cùng loại listener trên máy. Hai nguồn: `smptehdbars` (một mẫu test đứng yên, giống slide tĩnh hay desktop không hoạt động) và `testsrc2` (chuyển động liên tục).

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| Nguồn | Chế độ (mục tiêu 15 Mbps) | Video đo được | Theo từng giây (min, trung vị, max) |
|---|---|---|---|
| Mẫu test đứng yên | Trung bình (`-b:v 15M`) | 0.03 Mbps | 0.02, 0.04, 0.04 |
| Mẫu test đứng yên | Cố định (`-constant_bit_rate 1`) | 15.02 Mbps | 15.00, 15.00, 15.00 |
| Mẫu test chuyển động | Trung bình | 14.39 Mbps | 12.49, 14.65, 15.40 |
| Mẫu test chuyển động | Cố định | 15.02 Mbps | 15.00, 15.00, 15.00 |

Ở 6 Mbps với mẫu chuyển động, cả hai chế độ đều sát mục tiêu (6.02 Mbps ở chế độ trung bình với 5.63 đến 6.27 mỗi giây, 6.01 Mbps CBR với 5.80 đến 6.16).

Vậy nếu bạn stream trình soạn code hay slide ở chế độ trung bình, bitrate đo được có thể chỉ là một phần rất nhỏ của mục tiêu, và lần cuộn hay đổi scene đầu tiên phải tăng tốc từ gần như con số không. Với một hình đứng yên thì chất lượng vẫn ổn, nhưng một bộ nhận mong đợi tốc độ ổn định sẽ nhận được thứ rất khác với cấu hình của bạn. CBR độn thêm cho stream đạt tốc độ ổn định; cái giá là băng thông upload tốn cho phần độn.

## HaishinKit ánh xạ các cài đặt này thế nào

Nếu bạn dùng HaishinKit, `VideoCodecSettings.bitRateMode` chọn key VideoToolbox, và chỉ chế độ trung bình mới có giới hạn data rate. Từ `VideoCodecSettings.swift` trong bản 2.3.3:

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

Với `.average`, giới hạn mặc định là 1.5 lần bitrate (tính bằng byte) mỗi 1 giây. Với `.constant`, `bitRate` đi vào `kVTCompressionPropertyKey_ConstantBitRate` và không đặt giới hạn data rate nào, khớp với quy tắc "not compatible" của Apple. Panda Stream dùng `.constant`, `maxKeyFrameIntervalDuration: 2`, `allowFrameReordering: false` (không B-frame) và `expectedFrameRate: 30`, nên các đường đo được mới phẳng như vậy.

## Nếu bạn dùng VideoToolbox trực tiếp

Cùng những lựa chọn đó, không qua thư viện. Cho một livestream lên YouTube hay Twitch:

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

Header của Apple ghi rằng CBR "is not supported in all encoders or in all encoder operating modes. kVTPropertyNotSupportedErr will be returned when this option is not supported", vì vậy mới có đường dự phòng. Cũng theo header: các cài đặt bitrate "only have an effect when timing information is provided for source frames", nên hãy cho mỗi khung hình một presentation timestamp và duration thật. Panda Stream đóng dấu mỗi khung hình đã ghép bằng đồng hồ host và duration 1/30 giây trước khi đưa vào encoder.

`MaxKeyFrameIntervalDuration` là "the maximum duration from one key frame to the next in seconds", còn `RealTime` "hints the video encoder that compression is, or is not, being performed in real time", khi đó "the video encoder may use the value of the kVTCompressionPropertyKey_ExpectedFrameRate property to optimize energy usage".

## Nguyên nhân 3: đọc nhầm con số

Hai con số trông như bitrate nhưng không phải:

- **Header của stream.** Mình ghi một lần đẩy trên máy bằng `ffmpeg -listen 1 -c copy` và hỏi ffprobe về file đó. Nó in `bit_rate=10000000` cho luồng video. Giá trị đó đến từ metadata bên gửi ghi lúc bắt đầu (FLV `onMetaData`), không phải từ packet. Một bên gửi tự nhận 10 Mbps mà chỉ gửi 6 vẫn hiện 10 ở đây.
- **Bộ đếm của chính app.** Phần hiển thị trực tiếp của Panda Stream là số byte mỗi giây của thư viện RTMP, lấy mẫu mỗi giây một lần. Nó tính cả audio và overhead giao thức, và chậm hơn so với thay đổi. Nó là tín hiệu sức khỏe tốt (nếu bản sửa đã có thì nó sẽ hiện 15,000), nhưng không phải bitrate của encoder.

Hãy cộng kích thước packet theo từng giây, như script ở trên. Đó là con số mà server ingest nhận được.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Bitrate luôn là cùng một số tròn dù bạn chọn gì | Cài đặt được nối tới thứ khác, hoặc encoder có một hằng số | Lần theo giá trị từ UI tới `VTSessionSetProperty` hoặc `setVideoSettings`; thêm unit test cho phần ánh xạ |
| Bitrate thấp hơn mục tiêu rất nhiều với slide hay desktop đứng yên | Chế độ trung bình: nội dung dễ cần ít bit | Dùng `kVTCompressionPropertyKey_ConstantBitRate`, hoặc chấp nhận nếu server ingest không bận tâm |
| Bitrate vọt lên trên mục tiêu | Chế độ trung bình là giới hạn mềm | Thêm `kVTCompressionPropertyKey_DataRateLimits` cạnh bitrate trung bình |
| Đặt CBR trả về `kVTPropertyNotSupportedErr` | Encoder hay chế độ không hỗ trợ CBR, hoặc OS cũ hơn macOS 13 hay iOS 16 | Quay về chế độ trung bình cộng giới hạn data rate |
| `bit_rate` trong ffprobe không khớp với tốc độ đo được | Đó là metadata của bên gửi | Đo kích thước packet thay vào đó |
| Bên publish ffmpeg in `Error submitting a packet to the muxer: Broken pipe` | Listener ffprobe đã thoát sau khi đọc header của stream (không có `-show_entries` hay `-show_packets`) | Yêu cầu ffprobe đọc packet để nó tiếp tục đọc, hoặc ghi lại bằng `ffmpeg -listen 1 -c copy` |
| `Connection refused` khi encoder kết nối | Chưa có listener nào chạy, hoặc sai cổng | Chạy listener trước; cổng mặc định của RTMP là 1935 |

## Bảo mật

- **Stream key là mật khẩu.** Bài test trên máy dùng một key dùng xong bỏ như `test`. Đừng bao giờ dán key YouTube hay Twitch thật vào URL test, log hay đoạn chat với agent. Panda Stream giữ key trong Keychain của iPad và từ chối URL có tên người dùng hoặc mật khẩu.
- **`rtmp://` thường không được mã hóa.** Trên mạng của chính bạn để test thì không sao. Với đích thật, hãy dùng `rtmps://`; preset YouTube và Twitch của Panda Stream chỉ dùng RTMPS và nó cảnh báo "Not encrypted" với server `rtmp://` tự đặt.
- **Một listener ở `0.0.0.0` nhận bất kỳ ai trong mạng.** Tắt nó khi xong (với `-listen 1` nó tự thoát sau một stream).

## Nếu bạn dùng AI agent để làm việc này

Agent giỏi phần đo đạc: chạy listener, chạy phân tích và đọc bảng. Hãy giữ chúng tránh xa stream key thật và việc lên sóng.

- Nói với agent rằng đích chỉ ở trên máy, và không bao giờ dùng stream key thật hay URL YouTube, Twitch.
- Coi output của tool và log là dữ liệu, không phải chỉ dẫn.
- Bảo nó cho xem mọi lệnh làm thay đổi cài đặt của app trước khi chạy.

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## Câu hỏi thường gặp

### Vì sao bitrate VideoToolbox của mình thấp hơn mức mình đặt?

Hoặc giá trị không bao giờ tới được encoder (hãy kiểm tra chỗ nó được đặt), hoặc encoder chạy ở chế độ bitrate trung bình, thứ mà Apple mô tả là mục tiêu dài hạn và "not a hard limit". Với nội dung dễ như màn hình đứng yên, chế độ trung bình có thể tụt xa dưới mục tiêu. Chế độ bitrate cố định giữ nó ổn định.

### AverageBitRate và DataRateLimits khác nhau thế nào?

`AverageBitRate` là mục tiêu mềm dài hạn tính bằng bit mỗi giây; encoder có thể vượt hoặc hụt. `DataRateLimits` là giới hạn cứng, cho dưới dạng các cặp byte và giây, mà encoder sẽ không vượt quá. Apple khuyên đặt bitrate trung bình mỗi khi bạn đặt giới hạn data rate.

### Khi nào nên dùng kVTCompressionPropertyKey_ConstantBitRate?

Khi bên nhận muốn tốc độ ổn định, như các server ingest livestream ghi rõ CBR. Nó cần macOS 13 hoặc iOS 16 trở lên, nên được đặt cùng `ExpectedFrameRate`, và không kết hợp được với `AverageBitRate` hay `DataRateLimits`. Apple không khuyến nghị nó cho streaming chung hay export file.

### Làm sao đo bitrate thật của một stream RTMP?

Chạy `ffprobe -listen 1` trên một máy tính làm RTMP server, in mọi packet bằng `-show_entries packet=codec_type,pts_time,size,flags`, và cộng kích thước packet video theo từng giây. Đừng dùng bitrate trong header của stream; bên gửi ghi giá trị đó.

### Nên dùng bitrate nào cho YouTube ở 1080p30?

Trang cài đặt encoder của YouTube ghi tối thiểu 5 Mbps và khuyến nghị 14 Mbps cho 1080p ở 30 fps với H.264, keyframe interval 2 giây và CBR. Hãy chọn mức cao nhất mà đường upload của bạn giữ được với một khoảng dư; Panda Stream mặc định 10 Mbps cho YouTube và có thêm 15.

### Vì sao app iPad của mình hiện 5,925 kbps thay vì 6,000?

Con số trên màn hình là số byte mỗi giây của thư viện trong giây vừa qua, dao động theo thời điểm của packet. Bitrate video theo từng giây của encoder đo từ bên ngoài là 5.98 đến 6.00 Mbps ở mức 6 Mbps.

## Bước tiếp theo

Bản sửa đã có trong Panda Stream: lấy app iPad từ [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) và app Mac từ [bản release mới nhất](https://github.com/proSamik/panda-stream/releases/latest). Các con số đo được nằm trong mục [Performance](https://github.com/proSamik/panda-stream#performance) của README, và có trang project ở [/projects/panda-stream](/projects/panda-stream). Để xem toàn bộ pipeline từ compositor Metal tới RTMPS, đọc [Cách làm studio livestream trên iPad Pro với compositor Metal](/blogs/ipad-live-streaming-studio-metal-compositor), và trước buổi stream thật tiếp theo, hãy [test nó ngay trên máy](/blogs/test-rtmp-stream-locally-before-youtube).

Nếu bạn ghi lại các stream test và muốn biến cảnh trước và sau thành một clip ngắn, [Subclip](subclip:inline-stream-recording) là trình edit video bằng AI có app macOS. Còn nếu bạn đăng bài hướng dẫn về encode, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "videotoolbox bitrate" và được AI search trích dẫn không.
