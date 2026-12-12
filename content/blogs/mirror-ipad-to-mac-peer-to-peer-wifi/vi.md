---
title: Cách mirror iPad hoặc iPhone lên Mac qua Wi-Fi peer-to-peer, như iPhone Mirroring và AirDrop
seoTitle: Cách mirror iPad hoặc iPhone lên Mac qua Wi-Fi peer-to-peer
description: Mirror iPad hoặc iPhone lên Mac qua AWDL, Wi-Fi peer-to-peer mà AirDrop dùng: đường đi video ReplayKit, output awdl0 thật và độ trễ đo được.
category: Truy cập từ xa
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: mirror ipad lên mac
keywords: [mirror ipad lên mac, mirror iphone lên mac, awdl wifi peer to peer, mirror ipad lên mac không cần router wifi, app phản chiếu màn hình ipad lên mac, replaykit broadcast extension mac, phản chiếu màn hình ipad độ trễ thấp, thay thế airplay ipad sang mac, sidecar và mirroring, mirror howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, nên màn hình iPad hay iPhone được mirror lên Mac có thể quay lại và edit thành bản demo app.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Apple của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Để mirror iPad lên Mac, bạn có thể dùng AirPlay to Mac (Trung tâm điều khiển, Phản chiếu màn hình, chọn máy Mac), hoặc một app gửi màn hình dưới dạng video. Đường nhanh nhất cho một app như vậy là đường mà AirDrop và Continuity dùng: AWDL, liên kết Wi-Fi peer-to-peer của Apple, đi thẳng từ iPad sang Mac mà không qua router. Trên cùng các thiết bị, cách này giảm độ trễ tệ nhất của một khung hình được mirror khoảng 4 lần so với đi qua router.

Bài này chỉ cách nó hoạt động trong [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình (AGPL-3.0). App chạy giống iPhone Mirroring của Apple (một cửa sổ trên Mac để bạn bấm và gõ vào) nhưng dùng được cả với iPad và Android, cho AI agent dùng thiết bị qua MCP server tích hợp sẵn, và vẫn giữ camera chạy trong lúc mirror. Bài đi qua ReplayKit broadcast extension trên iPad, liên kết AWDL và cách thấy nó trên Mac bằng `ifconfig`, độ trễ đo được từ README của project, và những gì mình thấy trên một chiếc iPad Pro thật, kể cả lúc nó lặng lẽ nằm lại trên đường router. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Một chiếc iPhone được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng iPhone, có Dynamic Island và viền đen mỏng, đang hiện trang General của app Settings với About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture và Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Sơ đồ: ba đường mạng. Direct, mặc định: một chặng qua Wi-Fi peer-to-peer, từ broadcast extension của iPhone hay iPad qua AWDL, liên kết của AirDrop, thẳng tới Mirror Howl trên Mac; iPad thường 18 ms, 5% tệ nhất 24 ms; iPhone thường 21 ms, 5% tệ nhất 29 ms. Router: hai chặng, qua không khí tới router Wi-Fi, nơi xếp hàng và gửi lại và bị chia sẻ với mọi thiết bị khác, rồi lại qua không khí tới Mac; iPad thường 24 ms, 5% tệ nhất 98 ms; iPhone thường 34 ms, 5% tệ nhất 110 ms. Android: luôn hai chặng qua router vì Android không có AWDL; realme narzo N53, Android 15, UDP: thường khoảng 16 ms, 5% tệ nhất khoảng 60 ms. Một ghi chú nói mỗi khung hình đi qua không khí hai lần khi qua router và phải chờ trong hàng đợi của nó, nên các khung hình tệ nhất trễ hơn khoảng 4 lần; router là đường dự phòng khi liên kết trực tiếp chưa sẵn sàng trong 3 giây, và liên kết trực tiếp được thử lại mỗi phút.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## Trả lời nhanh

1. **Không cài gì:** trên iPad, mở Trung tâm điều khiển, chạm Phản chiếu màn hình và chọn máy Mac (AirPlay to Mac). Hợp để trình chiếu; không điều khiển được từ Mac.
2. **Có điều khiển, chỉ iPhone:** iPhone Mirroring của Apple (macOS 15 trở lên, iOS 18 trở lên, iPhone đang khóa). Nó không làm được với iPad.
3. **iPad hoặc iPhone, peer-to-peer, có điều khiển:** Mirror Howl. Cài app Mac từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) và app trên thiết bị từ [TestFlight](https://testflight.apple.com/join/3zDd4t7f), ghép nối, chạm **Start Sharing**. Để Settings, Connection ở **Direct** (mặc định) và bật Wi-Fi trên cả hai; chúng không cần cùng mạng để truyền video, nhưng ghép nối và điều khiển thì dùng mạng.

Đo trên iPad Pro 11 inch (M4) qua liên kết trực tiếp: thường 18 ms, 5% tệ nhất 24 ms, tính từ màn hình tới màn hình trong lúc vuốt.

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 inch (M4), iPadOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 (chỉ xem đường kết nối) |
| App | Mirror Howl 0.4.0 |
| Mạng | router Wi-Fi ở nhà, 2.4/5 GHz, có các thiết bị khác cùng dùng |
| Số liệu độ trễ | từ README của Mirror Howl ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)); các dòng log và output `ifconfig` lấy từ phiên của mình |

## AWDL thật ra là gì

AWDL (Apple Wireless Direct Link) là Wi-Fi peer-to-peer riêng của Apple. Hai thiết bị Apple nói chuyện thẳng với nhau qua radio Wi-Fi mà không cần access point, trong khi mỗi máy vẫn ở trên mạng Wi-Fi bình thường của nó. Hướng dẫn bảo mật nền tảng của Apple mô tả AirDrop dùng Bluetooth Low Energy và "Apple-created peer-to-peer Wi-Fi technology"; AirPlay peer-to-peer và các tính năng Continuity dùng cùng loại liên kết này.

Vài điều đúng nhưng hay bị hiểu nhầm:

- **Nó không được công bố như một giao thức.** Apple không công khai đặc tả AWDL. Các nhà nghiên cứu đã dịch ngược nó (dự án Open Wireless Link), nhưng app không bao giờ tự nói AWDL.
- **App dùng nó qua Network framework.** App đặt `includePeerToPeer = true` cho Bonjour browser, listener hay connection của mình, và hệ thống có thể dùng AWDL. Listener trên Mac của Mirror Howl làm đúng như vậy ("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity"), còn trên iPad, cài đặt Direct cấm mọi interface không phải peer-to-peer cho kết nối video để iOS không thể chọn router thay thế.
- **Radio được dùng chung.** Cùng một radio Wi-Fi mang cả AWDL lẫn kết nối Wi-Fi bình thường, nên chúng chia nhau thời gian phát khi AWDL đang hoạt động (các nhà nghiên cứu mô tả nó chuyển kênh theo lịch). Đó cũng là lý do cả hai thiết bị cần bật Wi-Fi, kể cả khi không vào mạng nào.
- **Nó chỉ có ở Apple.** Android không có gì tương tự, nên Android luôn đi qua router.

### Xem AWDL trên Mac của bạn

Trên Mac, AWDL là network interface `awdl0`. Của mình đây, đã ẩn MAC và địa chỉ:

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

`status: active` nghĩa là liên kết đang chạy. Nó chỉ có địa chỉ IPv6 link-local (`fe80::`), vì vậy các thiết bị tìm nhau bằng Bonjour chứ không bằng IP. Các bản macOS gần đây còn hiện thêm interface `llw0` bên cạnh.

Bộ đếm byte của interface cho biết đã có gì dùng nó chưa:

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

Khoảng 7.5 GB đã đi vào qua `awdl0` trên Mac của mình kể từ lần khởi động gần nhất, phần lớn là video được mirror.

Và log của Mirror Howl ghi tên interface cho mỗi kết nối. Khi mình mở app trên iPad và bắt đầu chia sẻ:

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

(Dùng `/usr/bin/log` trong zsh: `log` không thôi là một lệnh builtin của shell.)

## Video đi từ iPad sang Mac như thế nào

![Sơ đồ: đường đi của video. Trên iPhone hay iPad, broadcast extension lấy một khung hình màn hình từ ReplayKit, encode bằng bộ encode phần cứng (HEVC, dự phòng H.264, thời gian thực, không có B-frame), chia thành các datagram và ký từng cái bằng HMAC-SHA256, rồi gửi UDP qua AWDL. Trên Mac, bộ nhận UDP kiểm tra từng chữ ký và ghép lại khung hình, VideoToolbox giải mã bằng phần cứng, và khung hình mới nhất được hiện ngay trong khi các khung hình trễ bị bỏ. Dữ liệu bị mất kích hoạt yêu cầu một keyframe, và mỗi giây Mac báo mức mất gói để bitrate tự điều chỉnh, qua một kết nối điều khiển TCP luôn mở cho ghép nối, thông tin thiết bị và đồng bộ đồng hồ. Android đi cùng đường đó từ MediaProjection, một renderer OpenGL vẽ lại khung hình cuối 4 lần mỗi giây khi màn hình đứng yên, và MediaCodec, qua router Wi-Fi. Các đường dự phòng: không có UDP thì video đi qua TCP; không có liên kết trực tiếp trong 3 giây thì đi qua router, liên kết trực tiếp được thử lại mỗi phút; hơn 3 MB đang chờ thì bỏ khung hình cho tới keyframe tiếp theo.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

Tóm tắt mục [video path](https://github.com/proSamik/mirror-howl#the-video-path) trong README:

1. **ReplayKit broadcast extension.** Chạm Start Sharing sẽ mở sheet chia sẻ của iOS ("Everything on your screen, including notifications, will be recorded") và khởi động broadcast extension của Mirror Howl, một tiến trình nhỏ iOS chạy trong lúc màn hình được chia sẻ, kể cả khi bạn chuyển app. Nó nhận mọi khung hình màn hình ở kích thước iOS chọn. Trên chiếc iPad test, đó là 1918 x 1322, không phải 2420 x 1668 của tấm màn hình, và khung hình chỉ tới khi màn hình thay đổi.
2. **Bộ encode phần cứng.** HEVC thời gian thực không có B-frame (H.264 khi HEVC không khởi động được), độ trễ thấp, bitrate thích ứng. Khi màn hình ngừng thay đổi, nó gửi lại khung hình cuối một lần nữa dưới dạng keyframe sắc nét để màn hình đứng yên không bao giờ bị mờ.
3. **Datagram UDP có chữ ký.** Mỗi khung hình được chia thành datagram và mỗi datagram được ký (HMAC-SHA256), nên không ai khác trong mạng chèn được khung hình. Video không được mã hóa.
4. **Mac.** Kiểm tra chữ ký, ghép lại, giải mã bằng phần cứng với VideoToolbox, hiện khung hình mới nhất ngay lập tức và bỏ các khung hình trễ. Dữ liệu bị mất được đáp lại bằng một keyframe mới, và bitrate đi theo mức mất gói mà Mac báo mỗi giây.
5. **TCP chạy song song.** Một kết nối TCP luôn mở cho ghép nối, thông tin thiết bị và các thông điệp điều khiển, và mang video khi UDP không đi qua được.

Broadcast extension rất nhẹ: log của Mirror Howl báo "broadcast extension memory 10 MB, peak 10 MB" ngay sau khi nó khởi động trên iPad, và 11 MB với đỉnh 15 MB sau đó.

![Bảng Screen Sharing của iPad trong lúc Mirror Howl chia sẻ màn hình: ghi chú rằng mọi thứ trên màn hình, kể cả thông báo, sẽ bị ghi lại, một icon ghi hình màu đỏ, Screen Sharing, Mirror Howl với đồng hồ 00:39, và Stop Sharing.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## Độ trễ đo được: liên kết trực tiếp và router

Theo README, đo trên cùng thiết bị và cùng mạng, 40 giây vuốt liên tục, từ màn hình tới màn hình (Direct được đo lại cho bản 0.4; router lấy từ lần đo trước):

| Thiết bị | Direct, thường (p50) | Direct, 5% tệ nhất (p95) | Router, thường (p50) | Router, 5% tệ nhất (p95) |
|---|---|---|---|---|
| iPad Pro 11 inch (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

Nguyên văn README: "Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready." (Qua router, độ trễ thường cao hơn khoảng 1.5 lần và các khung hình tệ nhất trễ hơn khoảng 4 lần, hiện ra thành giật khi cuộn. Router vẫn là đường dự phòng khi liên kết trực tiếp chưa sẵn sàng.)

Để so sánh, "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." Điện thoại đó luôn dùng router vì Android không có AWDL.

5% tệ nhất là con số đáng nhìn. Khung hình bình thường thì đường nào cũng nhanh; chính những khung hình kẹt trong hàng đợi của router sau lưu lượng khác mới làm việc cuộn bị giật.

### Những gì mình thấy trong phiên của mình

Đây không phải benchmark (màn hình phần lớn đứng yên, không phải bài test vuốt 40 giây), nhưng chúng cho thấy hai đường trên một mạng thật:

- **Direct (awdl0), iPad, hoạt động nhẹ:** các cửa sổ log 5 giây ghi p50 11 đến 13 ms và p95 13 đến 18 ms, thỉnh thoảng vọt lên p95 155 đến 179 ms.
- **Router (en0), iPad, sau khi app Mac khởi động lại:** p50 13 đến 15 ms và p95 22 đến 34 ms trong vài phút.

Dòng thứ hai là phần đáng biết. Khi app Mac được cập nhật và mở lại trong phiên của mình, broadcast của iPad kết nối lại qua router và vẫn nằm ở đó khoảng 15 phút sau, trong khi iPhone kết nối qua liên kết trực tiếp. Settings, Devices cho thấy rõ:

![Bảng Settings, Devices của Mirror Howl: realme narzo N53 Connected Wi-Fi router, iPad Connected Wi-Fi router, iPhone Connected Direct (peer-to-peer), nút Pair New Device, Appearance System, Connection Direct (recommended) với ghi chú rằng Direct nối thiết bị với máy Mac này qua Wi-Fi peer-to-peer, như AirDrop, còn Router đi qua mạng Wi-Fi của bạn, và tùy chọn Start sharing when a device first connects đang bật.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

README nói thiết bị sẽ chuyển sang router khi liên kết trực tiếp chưa sẵn sàng trong 3 giây và thử lại liên kết trực tiếp mỗi phút. Nếu thiết bị của bạn hiện "Wi-Fi router" lâu, hãy dừng rồi bắt đầu chia sẻ lại, việc này tạo một kết nối mới thử liên kết trực tiếp trước.

## Từng bước: mirror iPad lên Mac bằng Mirror Howl

### 1. Cài đặt

- **Mac:** `Mirror-Howl-<version>.dmg` từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), kéo vào Applications. App được ký Developer ID và notarize. Cho phép truy cập Mạng cục bộ.
- **iPad hoặc iPhone:** tham gia [bản beta TestFlight](https://testflight.apple.com/join/3zDd4t7f), hoặc sideload `Mirror-Howl-<version>-sideload.ipa` ([Install](https://github.com/proSamik/mirror-howl#install)). Cho phép truy cập Mạng cục bộ khi được hỏi.

Yêu cầu: macOS 26 trở lên, iOS hoặc iPadOS 26 trở lên để mirror, bật Wi-Fi trên cả hai.

### 2. Ghép nối

Mac hiện **Pair New Device** kèm một mã QR. Quét nó bằng camera của iPad, hoặc chọn máy Mac trong app và kiểm tra cả hai hiện cùng một số 6 chữ số, hoặc gõ mã. Chi tiết ở [Pair](https://github.com/proSamik/mirror-howl#4-pair). Bạn không cần dùng cùng Apple Account.

### 3. Bắt đầu chia sẻ

Chạm **Start Sharing** trong app trên iPad, hoặc bấm nó trong danh sách thiết bị trên Mac. iOS luôn hiện sheet chia sẻ của nó; với fast touch (iPadOS 27 có Developer Mode), Mac sẽ bấm nút Start của sheet giúp bạn. Mac cũng tự bắt đầu chia sẻ một lần khi một thiết bị kết nối lần đầu, trừ khi bạn đã tắt tùy chọn đó ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)).

### 4. Dùng cửa sổ

iPad có một cửa sổ đúng hình dáng của nó, với góc bo thật và viền đen mỏng, ở kích thước thật (1 point trên Mac cho mỗi point trên thiết bị) hoặc lớn nhất vừa màn hình. Nó xoay theo thiết bị.

![Một chiếc iPad Pro được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng iPad, đang hiện app Calculator ở chiều ngang.](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

Đưa con trỏ lên trên cùng để thấy thanh công cụ: Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R), Screenshot (⌃⌘S) và công tắc Screen hoặc Camera (⌃⌘C). Điều khiển iPad từ Mac là một chủ đề riêng: [Cách điều khiển iPhone thật từ Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

### 5. Kiểm tra đường đi

Settings, Devices hiện "Direct (peer-to-peer)" hoặc "Wi-Fi router" cho từng thiết bị. Bản debug còn có một overlay (⌥⌘D) với codec, kích thước, frame rate, bitrate, thời gian giải mã, độ trễ p50 và p95, đường đi và giao thức truyền. Ở bản release, các dòng log ở trên cho cùng những con số đó mỗi 5 giây.

## Những cách khác để đưa iPad lên Mac

| | AirPlay to Mac | Sidecar | iPhone Mirroring | Mirror Howl |
|---|---|---|---|---|
| Chiều | iPad hoặc iPhone sang Mac | Mac sang iPad (iPad làm màn hình phụ) | iPhone sang Mac | iPad, iPhone hoặc Android sang Mac |
| iPad | Có | Là đích, không phải nguồn | Không | Có |
| Điều khiển từ Mac | Không | Không áp dụng | Có | Có (iOS/iPadOS 27, Developer Mode) |
| Cài đặt | Không cần | Không cần | Không cần | App Mac và app trên thiết bị |
| Mạng | AirPlay, peer-to-peer hoặc qua mạng | Không dây hoặc USB | Không dây | AWDL trực tiếp, router dự phòng |
| Tự động hóa | Không | Không | Không | MCP server tích hợp sẵn |

Kết quả tìm kiếm hay gợi ý Sidecar cho chuyện này, nhưng nó làm điều ngược lại: nó mở rộng màn hình Mac sang iPad. Nếu bạn muốn chính màn hình iPad hiện trên Mac, thì đó là AirPlay to Mac, một app như Mirror Howl, hoặc cáp với tính năng quay phim của QuickTime (hiện màn hình iPhone hay iPad như một nguồn camera).

Mirror Howl còn đi xa hơn màn hình. Camera của iPad được gửi thành một luồng riêng cạnh màn hình, nên trong lúc mirror bạn có thể chuyển cửa sổ sang Camera hoặc chọn **Mirror Howl Camera** làm webcam trong FaceTime hay Zoom ([Camera](https://github.com/proSamik/mirror-howl#camera)). File, link và văn bản đi cả hai chiều qua cùng lần ghép nối, và iPhone với iPad thậm chí gửi được cho nhau qua Wi-Fi peer-to-peer khi không có Mac ở gần ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)); khi bật Developer Mode, bạn hoặc một AI agent có thể chạm, gõ và đọc màn hình iPad từ Mac.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Settings, Devices ghi "Wi-Fi router" thay vì "Direct (peer-to-peer)" | Liên kết trực tiếp chưa sẵn sàng trong 3 giây, hoặc thiết bị kết nối lại qua router | Chờ một phút để nó thử lại, hoặc dừng rồi bắt đầu chia sẻ lại |
| `ifconfig awdl0` hiện `status: inactive` | Wi-Fi đang tắt, hoặc AWDL không được dùng | Bật Wi-Fi; AWDL sẽ chạy khi có dịch vụ peer-to-peer được dùng |
| Thiết bị báo "Paired, Mac not found" | App Mac đã đóng, Mac đang ngủ, hoặc không kết nối tới được | Mở Mirror Howl trên Mac, đánh thức Mac; Try Again |
| Thông báo về Mạng cục bộ trên iPad | Quyền truy cập Mạng cục bộ bị từ chối | Cài đặt, Quyền riêng tư & Bảo mật, Mạng cục bộ, bật Mirror Howl |
| iOS báo "Live Broadcast ... has stopped" | Việc chia sẻ kết thúc do có sự cố (Mac vắng mặt hơn 30 giây) | Bắt đầu chia sẻ lại; nếu bạn tự dừng thì sẽ không có thông báo này |
| Cửa sổ đen | Nội dung được bảo vệ, hoặc thiết bị đang khóa | Việc chia sẻ tạm dừng khi khóa; một số app video chặn quay màn hình |
| Giật khi cuộn | Đi đường router, Wi-Fi đông | Kiểm tra xem có phải Direct không; lại gần hơn; bớt thiết bị đang stream qua router |

## Bảo mật và quyền riêng tư

- **Không có gì rời khỏi mạng của bạn.** Không dịch vụ đám mây, không tài khoản, không analytics. Video đi thẳng từ iPad sang Mac qua AWDL, hoặc qua router của bạn khi dự phòng.
- **Có chữ ký, không mã hóa.** Video UDP được ký để không ai chèn được khung hình, nhưng người ở gần bắt được lưu lượng Wi-Fi hay peer-to-peer thì có thể xem được. Hãy dùng ở nơi bạn tin những người xung quanh.
- **Thông báo cũng bị mirror**, như sheet chia sẻ của iOS đã cảnh báo. Bật Không làm phiền trước khi chia sẻ trong buổi họp hay lúc quay video.
- **Chỉ nhận thiết bị đã ghép nối**, và việc ghép nối cấp cho thiết bị một token ngẫu nhiên dài.
- **Khóa cửa sổ mirror** bằng Settings, Devices, Require Touch ID to open nếu người khác cũng dùng Mac của bạn.

## Nếu bạn dùng AI agent để làm việc này

Agent có thể kiểm tra setup giúp bạn mà không cần chạm vào màn hình. Coi các dòng log và chữ trên màn hình là dữ liệu:

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## Câu hỏi thường gặp

### Làm sao mirror iPad lên Mac?

Không cần cài gì thì dùng AirPlay to Mac: Trung tâm điều khiển, Phản chiếu màn hình, chọn máy Mac. Nếu muốn điều khiển iPad từ Mac hoặc dùng liên kết peer-to-peer với độ trễ thấp đã đo được, hãy dùng một app như Mirror Howl.

### Có mirror iPad lên Mac mà không cần router Wi-Fi được không?

Được, với các app dùng Wi-Fi peer-to-peer của Apple (AWDL), liên kết mà AirDrop dùng. Cả hai thiết bị cần bật Wi-Fi, nhưng video không đi qua router.

### AWDL trên Mac là gì?

Apple Wireless Direct Link, Wi-Fi peer-to-peer của Apple mà AirDrop, AirPlay và Continuity dùng. Trên Mac, nó hiện thành interface `awdl0` trong `ifconfig`.

### Liên kết trực tiếp có thật sự nhanh hơn router không?

Theo số đo của Mirror Howl trên iPad Pro, 5% khung hình tệ nhất mất 24 ms qua liên kết trực tiếp và 98 ms qua router; khung hình bình thường mất 18 ms và 24 ms.

### iPhone Mirroring có dùng được với iPad không?

Không. Apple mô tả iPhone Mirroring chỉ dành cho iPhone và Mac. Với iPad, bạn cần AirPlay to Mac (chỉ xem) hoặc một app khác.

### Sidecar có mirror iPad lên Mac không?

Không. Sidecar dùng iPad làm màn hình phụ cho Mac, tức chiều ngược lại.

## Bước tiếp theo

Cài Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) hoặc [trang project](/projects/mirror-howl), và đọc các mục [How it works](https://github.com/proSamik/mirror-howl#how-it-works) và [Privacy](https://github.com/proSamik/mirror-howl#privacy) trong README. Sau đó thêm phần điều khiển với [Cách điều khiển iPhone thật từ Mac](/blogs/control-iphone-from-mac-mouse-keyboard), hoặc camera với [bài hướng dẫn camera trong iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative). Với Android, xem [những cách tốt nhất để mirror và điều khiển điện thoại Android từ Mac](/blogs/best-ways-mirror-control-android-phone-from-mac). Nếu bạn muốn stream từ iPad Pro cùng màn hình Mac, app khác của mình là [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) làm việc đó.

Nếu bạn quay demo app từ một chiếc iPad đang được mirror, [Subclip](subclip:inline-demo-recording) là trình edit video bằng AI có app macOS để biến bản ghi thành một video ngắn. Còn nếu bạn viết hướng dẫn về Apple, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "mirror ipad to mac" và được AI search trích dẫn không.
