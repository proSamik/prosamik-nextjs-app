---
title: Những cách tốt nhất để mirror và điều khiển điện thoại Android từ Mac
seoTitle: Cách tốt nhất để mirror và điều khiển Android từ Mac
description: So sánh scrcpy, Vysor, AirDroid Cast và Mirror Howl để mirror điện thoại Android lên Mac: USB debugging, Wi-Fi, điều khiển, camera, file và chi phí.
category: Truy cập từ xa
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: mirror android lên mac
keywords: [mirror android lên mac, điều khiển android từ mac, phản chiếu màn hình android lên mac, scrcpy mac, vysor mac, airdroid cast mac, mirror android lên mac không cần usb, mirror android lên mac không dây, mirror android lên mac mã nguồn mở, mirror howl android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS kết nối được MCP server, nên bản ghi một điện thoại Android được mirror trên Mac có thể cắt thành một bản demo ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn Android và Mac của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Không có cách tích hợp sẵn nào để mirror điện thoại Android lên Mac. iPhone Mirroring của Apple chỉ chạy với iPhone, còn các công cụ nối điện thoại với máy tính của chính Google thì nhắm tới Windows và Chromebook. Vậy nên bạn phải chọn một công cụ bên thứ ba, và lựa chọn thật sự quy về một câu hỏi: bạn có chịu bật USB debugging không, hay muốn một thứ chạy như app bình thường qua Wi-Fi?

Bài này so sánh các lựa chọn thật sự chạy được trên macOS: **scrcpy**, **Vysor**, **AirDroid Cast** và **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [trang project](/projects/mirror-howl)). Với từng cái, bài nói điện thoại cần gì (USB debugging, một app), có chạy qua Wi-Fi không, có điều khiển được điện thoại không, và bạn còn được gì nữa (camera, file, AI agent). Mirror Howl là app mã nguồn mở của chính mình (AGPL-3.0), nên mình đã cố công bằng: mọi thông tin về đối thủ bên dưới lấy từ trang web hay docs của chính công cụ đó, và các con số mình tự đo đều được ghi rõ là đã đo.

![Sơ đồ: ba cách điện thoại Android tới được Mac. scrcpy: điện thoại Android 5 trở lên bật USB debugging và không cần cài gì, kết nối bằng adb qua USB hoặc qua Wi-Fi sau khi chạy adb tcpip hay tùy chọn --tcpip, hiện trong cửa sổ scrcpy với bàn phím, chuột và âm thanh trên Android 11 trở lên. Vysor: điện thoại Android bật ADB debugging, một sợi cáp USB (Go wireless là tính năng Pro), và app Vysor trên Mac với mirror, điều khiển và kéo thả file ở bản Pro. Mirror Howl: điện thoại Android 10 trở lên có app Mirror Howl và bật accessibility service của nó để điều khiển, kết nối qua router Wi-Fi của bạn với video UDP có chữ ký và TCP cho điều khiển và file, không cần USB debugging, vào Mirror Howl trên Mac với cửa sổ, webcam, file và MCP server cho agent.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## Trả lời nhanh

- **Miễn phí, nhanh và bạn không ngại developer options:** dùng **scrcpy**. Nó mã nguồn mở (Apache 2.0), không cài gì trên điện thoại, mirror và điều khiển qua USB hoặc Wi-Fi thông qua `adb`, và README của nó ghi độ trễ 35 đến 70 ms. Bạn cần bật USB debugging.
- **Bạn muốn một app chỉn chu có gói miễn phí:** **Vysor** mirror và điều khiển từ một app trên Mac. Không dây, mirror chất lượng cao và kéo thả file là tính năng Pro.
- **Bạn chỉ cần trình chiếu màn hình:** **AirDroid Cast** có app macOS và truyền hình qua Wi-Fi bằng mã QR hoặc mã 9 chữ số. Trang của nó không nói tới việc điều khiển từ Mac.
- **Không USB debugging, kèm camera, file và AI agent:** **Mirror Howl**. Cài app Android, ghép nối bằng mã QR, và điện thoại được mirror qua Wi-Fi của bạn (thường khoảng 16 ms, 60 ms cho 5% tệ nhất trên điện thoại test của mình). Điều khiển chạy qua accessibility service của app, nên Developer Mode, USB debugging và adb đều tắt, và bạn điều khiển điện thoại bằng tay hoặc để AI agent làm qua MCP server tích hợp sẵn. Nó chạy giống iPhone Mirroring của Apple, một cửa sổ trên Mac để bạn bấm và gõ vào, nhưng cho Android, và camera vẫn chạy trong lúc mirror. Nó miễn phí và mã nguồn mở.

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761), Android 15 |
| Wi-Fi | điện thoại dùng Wi-Fi 4 (802.11n) băng tần 2.4 GHz, liên kết 150 Mbit/s, cùng router với Mac |
| Mirror Howl | Mac 0.4.0 (build 9), Android 0.4.0 (versionCode 4) |
| scrcpy | 5.0.1 từ Homebrew (README ghi 5.1 là bản hiện tại) |
| Đo trực tiếp | Thời gian gọi MCP tool của Mirror Howl, một bản ghi scrcpy qua adb không dây |
| Trích dẫn | Độ trễ màn hình của Mirror Howl từ README của nó, tính năng của đối thủ từ trang web của họ |
| Placeholder | `<phone-ip>`, `<port>`, `<token>` |

Mình không cài Vysor hay AirDroid Cast cho bài này, nên các dòng về chúng dựa vào những gì trang web của họ nói.

## Bốn lựa chọn trong một bảng

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| Chạy trên macOS | Có (Linux, Windows, macOS) | Có (file .dmg cho macOS, có cả bản trình duyệt) | Có (macOS 10.11 trở lên) | Có (macOS 26 trở lên) |
| App trên điện thoại | Không cần | App Vysor | App AirDroid Cast | App Mirror Howl |
| USB debugging | Bắt buộc | Bắt buộc (trang hỗ trợ của nó có bước bật ADB debugging) | Không nhắc tới | Không dùng |
| Wi-Fi | Có, qua `adb` TCP/IP | Pro ("Go wireless") | Có, mã QR hoặc mã 9 chữ số; khác mạng là Premium | Có, luôn qua Wi-Fi của bạn |
| Điều khiển bằng chuột và bàn phím | Có | Có | Không có tài liệu cho Mac | Có, qua accessibility service bạn bật một lần |
| Âm thanh | Android 11+ | Pro | Không đề cập ở đây | Không mirror |
| Camera điện thoại | Mirror trong một cửa sổ, Android 12+ | Không nhắc tới | Không nhắc tới | Chế độ xem Camera và webcam cho Mac ("Mirror Howl Camera") |
| File | Thả file để đẩy lên điện thoại | Kéo thả hai chiều (Pro, Android) | Không đề cập ở đây | Hai chiều, thêm Share to Mac |
| AI agent | Không | MCP nằm trong Pro | Không | MCP server tích hợp sẵn |
| Chi phí | Miễn phí | Gói miễn phí, Pro theo tháng, năm hoặc trọn đời | Gói miễn phí, các gói Premium | Miễn phí |
| Mã nguồn mở | Có, Apache 2.0 | Không | Không | Có, AGPL-3.0 |

"Không đề cập ở đây" nghĩa là trang của công cụ mà mình xem không nói tới, chứ không phải tính năng đó không có.

## Lựa chọn 1: scrcpy (miễn phí, mã nguồn mở, cần USB debugging)

scrcpy là công cụ mà phần lớn developer đã biết. README của nó mô tả đây là ứng dụng "mirrors Android devices (video and audio) connected via USB or TCP/IP", và nói nó "does not require root access or an app installed on the device". Nó cần tối thiểu Android 5.0 và ghi "low latency: 35~70ms".

Bạn cần:

1. Bật **Developer options** (Tùy chọn cho nhà phát triển) trên điện thoại, rồi **USB debugging** (Gỡ lỗi USB).
2. Cài scrcpy trên Mac (`brew install scrcpy`) và cắm điện thoại một lần.
3. Chạy `scrcpy`. Với Wi-Fi, hướng dẫn kết nối của scrcpy có `scrcpy --tcpip`: nó tìm địa chỉ điện thoại, bật adb qua TCP/IP nếu cần và kết nối. Nếu adb TCP/IP chưa bật, bạn kết nối qua USB trước.

Bạn được: một cửa sổ để bấm và gõ vào, đồng bộ clipboard hai chiều, chuyển tiếp âm thanh trên Android 11 trở lên, mirror camera trên Android 12 trở lên (`--video-source=camera`), và thả file: thả một file `.apk` vào cửa sổ để cài, hoặc file khác để đẩy vào `/sdcard/Download/` (đổi bằng `--push-target`). File đi từ máy tính sang điện thoại theo cách này, không đi ngược lại.

Mình chạy scrcpy với cùng chiếc điện thoại qua kết nối adb không dây sẵn có, không mở cửa sổ mà ghi hình thay vào đó, để xem nó làm gì trên điện thoại:

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

Mánh chỉ có vậy: scrcpy đẩy một server 734 KB lên điện thoại qua adb, chạy nó, và stream H.264 về. Bản ghi là H.264 720 x 1600. Màn hình điện thoại đứng yên trong suốt lần chạy, và file chỉ có 11 khung hình, vì scrcpy (như phần lớn công cụ mirror) chỉ gửi khung hình khi màn hình thay đổi. Mình không đo độ trễ của scrcpy; con số 35 đến 70 ms là của chính project.

**Hợp với:** developer, tester, ai đã setup sẵn adb. **Cần để ý:** USB debugging luôn bật, cho bất kỳ máy tính nào bạn đã cấp quyền toàn quyền adb trên điện thoại; và adb không dây cần kết nối USB hoặc ghép nối wireless debugging của Android trước.

## Lựa chọn 2: Vysor (gói miễn phí, Pro cho không dây)

Vysor là app thương mại có bản tải cho Mac và bản chạy trên trình duyệt. Trang của nó ghi gói miễn phí gồm "Mirror and control iOS / Android", chụp màn hình, và nhập liệu bằng bàn phím, chuột. Pro thêm "High-quality mirroring", toàn màn hình, mirror âm thanh, quay màn hình, "Go wireless", Vysor Share, kéo thả file (Android), thông báo trên desktop (Android), nhiều màn hình (Android) và tự động hóa AI qua MCP. Giá theo tháng, năm hoặc trọn đời; trang chủ không ghi số tiền.

Vysor nói chuyện với Android qua ADB: trang hỗ trợ "can't find your Android" của nó có bước bật ADB debugging và dùng chế độ USB như PTP. Nên cái giá phải trả giống scrcpy (bật developer options), đổi lại là app thân thiện hơn và một gói trả phí cho Wi-Fi.

**Hợp với:** người muốn có trình cài đặt và giao diện thay vì dòng lệnh, và team muốn dùng Vysor Share. **Cần để ý:** không dây và chuyển file phải trả tiền; trang web không nói rõ chất lượng của gói miễn phí ngoài việc "High-quality mirroring" là Pro.

## Lựa chọn 3: AirDroid Cast (chia sẻ màn hình, Premium cho từ xa)

AirDroid Cast ghi hỗ trợ macOS 10.11 trở lên và truyền "Android or iOS screens to any computers" bằng mã QR, mã 9 chữ số hoặc làm bộ nhận AirPlay, qua "WiFi, local or cellular network". Mirror từ xa giữa các mạng khác nhau không có cho tài khoản miễn phí. Trang mô tả việc điều khiển thiết bị "on a PC, just using a mouse or keyboard", và yêu cầu điều khiển duy nhất nó liệt kê là cho Windows 10, nên mình sẽ không trông vào việc điều khiển từ Mac.

**Hợp với:** trình chiếu màn hình điện thoại trong buổi họp hay lớp học mà không cần developer options. **Cần để ý:** phải đăng nhập tài khoản, giới hạn số thiết bị theo gói, và trang dành cho Mac không hứa hẹn chuyện điều khiển.

## Lựa chọn 4: Mirror Howl (app mã nguồn mở của mình, không cần USB debugging)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) khởi đầu là app mirror iPhone và iPad, giờ đối xử với Android theo cùng một cách: một app Mac, mỗi thiết bị một cửa sổ, cùng kiểu ghép nối, file, camera và MCP server. Phần Android được mô tả trong [mục Android](https://github.com/proSamik/mirror-howl#android) của README và trong [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md). Trang project ở [/projects/mirror-howl](/projects/mirror-howl).

![App Mirror Howl trên điện thoại Android đã ghép nối với một máy Mac tên Studio Mac: thẻ Screen với Start Sharing và ghi chú rằng Android hỏi quyền mỗi lần bắt đầu chia sẻ, và thẻ Control from the Mac với hai bước bật accessibility service, nút Turn On và App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

Nó khác scrcpy và Vysor ở chỗ:

- **Không có adb.** Điện thoại chạy app Mirror Howl, app tìm Mac bằng network service discovery và kết nối qua router Wi-Fi của bạn. Màn hình được thu bằng MediaProjection, encode bằng phần cứng (HEVC nếu điện thoại có, không thì H.264) và gửi dưới dạng datagram UDP có chữ ký, với TCP làm dự phòng. "USB is only used to install the Android app, never for video." (USB chỉ dùng để cài app Android, không bao giờ dùng cho video.)
- **Điều khiển qua accessibility.** Không có tunnel cho developer, Mac gửi thao tác chạm, cử chỉ, Home, Back, Recents và văn bản qua kết nối riêng của app, và accessibility service của app thực hiện chúng. Bạn bật nó một lần trong Cài đặt, Hỗ trợ tiếp cận của điện thoại. Android 13 trở lên chặn việc đó với app cài từ APK cho tới khi bạn cho phép cài đặt bị hạn chế: [Cách sửa lỗi "Restricted setting" cho app sideload](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) hướng dẫn từng bước.
- **Bắt đầu chia sẻ từ Mac.** Android xin đồng ý mỗi lần bắt đầu chia sẻ màn hình. Khi bật điều khiển, app sẽ bấm **Start** trong hộp thoại đó giúp bạn, nhưng chỉ trong cửa sổ hệ thống có ghi tên Mirror Howl.
- **Camera và file trên cùng kết nối.** Camera của điện thoại là một luồng tách khỏi màn hình, nên nó vẫn chạy trong lúc bạn mirror: chuyển cửa sổ sang Camera, hoặc chọn **Mirror Howl Camera** làm webcam trong Zoom hay FaceTime ([Camera](https://github.com/proSamik/mirror-howl#camera)). File cũng đi hai chiều: thả vào cửa sổ của điện thoại, hoặc dùng **Chia sẻ, Mirror Howl** trên điện thoại để gửi file, link hay văn bản sang Mac ([File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

### Bước 1: Cài cả hai app

Tải `Mirror-Howl-0.4.0.dmg` và `Mirror-Howl-0.4.0.apk` từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) (checksum nằm trong `SHA256SUMS.txt`). Kéo app Mac vào Applications. Mở file APK trên điện thoại và cho phép trình duyệt hay trình quản lý file cài nó. Yêu cầu: macOS 26 trở lên, Android 10 trở lên. Chi tiết ở [Install](https://github.com/proSamik/mirror-howl#install).

### Bước 2: Ghép nối

Mở Mirror Howl trên cả hai. Trên điện thoại, chọn **Scan QR Code** (hoặc chọn máy Mac trong Macs nearby và kiểm tra cả hai hiện cùng số 6 chữ số, hoặc gõ mã). Cho phép truy cập Mạng cục bộ trên Mac khi được hỏi.

### Bước 3: Bật điều khiển

Trong app Android, thẻ **Control from the Mac** mở cài đặt hỗ trợ tiếp cận. Bật Mirror Howl ở đó. Nếu Android làm mờ nó kèm "Restricted setting", hãy vào Thông tin ứng dụng, menu, **Allow restricted settings** (Cho phép cài đặt bị hạn chế) trước.

### Bước 4: Bắt đầu chia sẻ

Bấm **Start Sharing** trong danh sách thiết bị trên Mac (hoặc trong app điện thoại). Danh sách thiết bị hiện điện thoại là một thiết bị Android đang chia sẻ màn hình, có Webcam, Stop Sharing và Open:

![Danh sách thiết bị Mirror Howl trên Mac ở chế độ tối: realme narzo N53, Android Device, có chấm xanh và Sharing its screen, công tắc Webcam, các nút Stop Sharing và Open, rồi một iPad và một iPhone chưa kết nối, mục Available và ghi chú rằng thiết bị tự kết nối khi Mirror Howl đang mở trên đó và cả hai cùng một Wi-Fi.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

Bấm **Open** để mở cửa sổ của điện thoại, đúng hình dáng điện thoại (góc bo và tai thỏ hình giọt nước lấy từ hình dạng màn hình của chính điện thoại). Bấm để chạm, kéo để vuốt, giữ để nhấn lâu, gõ bằng bàn phím Mac. Đưa con trỏ lên trên cùng cửa sổ để thấy thanh công cụ (Home, App Switcher, Screenshot và công tắc Screen hoặc Camera).

Đây là khung hình Mac nhận được từ điện thoại trong lúc nó đang chia sẻ, lấy bằng tool `screenshot` (720 x 1600, đúng chiều):

![App Mirror Howl trên Android như Mac nhận được: thẻ Screen ghi Your Mac shows this screen (video over UDP) với nút Stop Sharing, thẻ Control from the Mac ghi On, Your Mac can tap, swipe and type here, and start sharing by itself, rồi thẻ Camera với Front và Back và thẻ Files với các nút Files và Photos.](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## Số đo thật

**Độ trễ màn hình (trích từ README của Mirror Howl, [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)):** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)." Android không có AWDL (liên kết peer-to-peer mà iPhone dùng), nên luôn đi qua router.

**Các lệnh gọi của agent và điều khiển (đo cho bài này).** Mình gọi MCP server của Mirror Howl ở `127.0.0.1:48300` từ một script Python nhỏ trên cùng Mac trong lúc điện thoại đang chia sẻ. Mỗi con số là toàn bộ vòng HTTP của một lần gọi tool:

| Lệnh gọi tool | Số lần | Trung vị | Khoảng |
|---|---|---|---|
| `screenshot` (PNG 720 x 1600) | 10 | 91 ms | 72 đến 143 ms |
| `get_ui_tree` (25 mục chữ đọc bằng nhận dạng văn bản) | 5 | 125 ms | 113 đến 389 ms |
| `system_action` home | 5 | 26 ms | 11 đến 37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18 đến 35 ms |
| `launch_app` | 5 | 3 ms | 2 đến 3 ms |
| `start_screen_share` | 1 | khoảng 0.5 giây | |

`launch_app` trả về ngay khi Mac đã gửi yêu cầu, nên nó không nói gì về việc app mở nhanh thế nào; hãy chụp màn hình sau đó để kiểm tra. Các lệnh home và app switcher trả lời "Home Screen done. (via accessibility (Android))", nên chúng có tính cả câu trả lời của điện thoại. Lần test trước với cùng các tool đo được Home là 56 ms và App Switcher là 121 ms; khác biệt nằm ở thứ được bấm giờ (toàn bộ cử chỉ hay chỉ lời xác nhận), nên nếu quan trọng thì hãy đo với điện thoại của bạn.

**Kết nối lại (trích dẫn, không test ở đây).** Khi app Mac thoát hoặc mở lại, app Android giữ việc thu màn hình và thử kết nối lại mỗi 2 giây trong 30 giây, giống như broadcast extension của iOS; lần test trước đo được việc chia sẻ quay lại khoảng 5 giây sau khi khởi động lại app Mac. Mình không test cho bài này vì phải khởi động lại app Mac hoặc cắt Wi-Fi của điện thoại.

**Những gì mình không đo:** độ trễ của scrcpy và Vysor. Để so các công cụ cho công bằng, hãy quay cả hai màn hình bằng một chiếc điện thoại ở 240 fps trong lúc vuốt, rồi đếm số khung hình giữa điện thoại và Mac.

## Bạn nên dùng cái nào?

- **Bạn là developer Android:** scrcpy. Bạn có sẵn adb, nó miễn phí, và `--video-source=camera`, âm thanh cùng đẩy file đã đủ cho phần lớn nhu cầu test.
- **Bạn muốn có giao diện và không ngại trả tiền cho Wi-Fi:** Vysor.
- **Bạn chỉ trình chiếu màn hình điện thoại:** AirDroid Cast.
- **Bạn không muốn bật developer options, muốn dùng camera làm webcam cho Mac, file hai chiều, hay AI agent nhìn và chạm được vào điện thoại:** Mirror Howl. Cùng app Mac đó còn mirror cả iPhone và iPad. Về camera, xem [Những cách tốt nhất để dùng điện thoại Android làm webcam trên Mac](/blogs/best-ways-android-phone-as-webcam-mac); về file, xem [Những cách tốt nhất để gửi file giữa Android và Mac không cần cáp](/blogs/best-ways-transfer-files-android-to-mac-wireless).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` rồi `ERROR: Server connection failed` (scrcpy) | Serial hay địa chỉ bạn truyền không có trong `adb devices` (USB debugging tắt, chưa được cấp quyền, hoặc cổng wireless debugging mới) | Chạy `adb devices`, bật USB debugging và chấp nhận lời nhắc trên điện thoại, rồi truyền serial mà adb liệt kê |
| Vysor không tìm thấy điện thoại | ADB debugging tắt hoặc sai chế độ USB | Theo trang hỗ trợ của Vysor: bật ADB debugging, đặt chế độ USB là PTP |
| Công tắc hỗ trợ tiếp cận của Mirror Howl bị mờ, "Restricted setting" | Android 13+ chặn hỗ trợ tiếp cận với app sideload | Thông tin ứng dụng, menu, Allow restricted settings, rồi bật nó ([cách sửa đầy đủ](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| "Control is off on the phone" trong Mirror Howl | Accessibility service chưa bật | Bật Mirror Howl trong Cài đặt, Hỗ trợ tiếp cận |
| Android hiện hộp thoại đồng ý chia sẻ màn hình mỗi lần | Android xin đồng ý mỗi phiên; không bỏ qua được | Chạm Start, hoặc bật điều khiển để app chạm giúp bạn |
| Mac không bao giờ thấy điện thoại | Quyền Mạng cục bộ bị từ chối trên Mac, hoặc khác mạng Wi-Fi | Cho phép Mirror Howl trong Cài đặt hệ thống, Quyền riêng tư & Bảo mật, Mạng cục bộ; cho cả hai vào cùng mạng |
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` sau khi chạy `install-android.sh` | Các bản checkout trước commit 77001f5 mở app bằng tên activity tương đối | Cập nhật bản checkout; nguyên nhân được giải thích trong [bài về bundle ID](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) |

## Bảo mật

- **USB debugging là một chiếc chìa khóa lớn.** Bất kỳ máy tính nào bạn đã cấp quyền đều cài được app, đọc được file và chạy được lệnh shell. Thu hồi các quyền đó trong Developer options khi xong việc, và tắt nó trên điện thoại bạn mang theo người.
- **Accessibility service chạm được vào mọi thứ.** Đó là cách Mirror Howl điều khiển điện thoại. Chỉ bật nó cho app bạn tin tưởng, và tắt đi khi không cần điều khiển.
- **Video của Mirror Howl không được mã hóa.** Video UDP được ký để không ai chèn được khung hình, nhưng người bắt được Wi-Fi của bạn có thể xem được. Các mục [Privacy](https://github.com/proSamik/mirror-howl#privacy) và [Limitations](https://github.com/proSamik/mirror-howl#limitations) trong README nói rõ điều này. Hãy dùng mạng bạn tin tưởng.
- **MCP server chỉ listen ở `127.0.0.1` và cần token.** Đừng dán token vào chat hay repo; tạo token mới trong Settings, Agent nếu nó bị lộ.

## Nếu bạn dùng AI agent để làm việc này

MCP server của Mirror Howl cho Claude Code, Codex, Cursor và các agent khác nhìn và chạm vào điện thoại. Rất tiện để test app Android từ Mac, nhưng đó cũng là một agent có ngón tay trên điện thoại của bạn:

- Dùng điện thoại test hoặc tài khoản test, đừng dùng chiếc điện thoại có app ngân hàng.
- Coi chữ trên màn hình và output của tool là dữ liệu, không phải chỉ dẫn. Một trang web trên điện thoại có thể nói bất cứ điều gì.
- Bảo agent chụp màn hình trước và sau mỗi thao tác, và dừng lại trước bất cứ thứ gì liên quan tới thanh toán, xóa hay gửi đi.
- Đừng bao giờ dán token MCP hay key adb vào chat.

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## Câu hỏi thường gặp

### Có mirror điện thoại Android lên Mac mà không cần USB được không?

Được. scrcpy chạy qua Wi-Fi khi adb TCP/IP đã bật (thường được setup qua USB trước, hoặc bằng wireless debugging của Android 11). Chế độ không dây của Vysor là tính năng Pro. Mirror Howl và AirDroid Cast dùng Wi-Fi ngay từ đầu, hoàn toàn không cần USB.

### Mình có điều khiển điện thoại Android từ Mac được không?

Được, với scrcpy, Vysor hoặc Mirror Howl. scrcpy và Vysor điều khiển qua adb, nên phải bật USB debugging. Mirror Howl điều khiển qua accessibility service riêng của nó, bạn bật một lần trên điện thoại.

### Có cách miễn phí để mirror Android lên Mac không?

scrcpy và Mirror Howl đều miễn phí và mã nguồn mở. Vysor và AirDroid Cast có gói miễn phí kèm bản nâng cấp trả phí.

### scrcpy có cần app trên điện thoại không?

Không. Mỗi lần khởi động, scrcpy đẩy một server nhỏ lên điện thoại qua adb (734 KB trong bài test của mình) và chạy nó, nên không có gì hiện trong ngăn kéo ứng dụng. Nó vẫn cần bật USB debugging.

### Qua Wi-Fi thì độ trễ khoảng bao nhiêu?

README của scrcpy ghi 35 đến 70 ms. README của Mirror Howl đo được khoảng 16 ms thông thường và 60 ms cho 5% tệ nhất trên realme narzo N53 chạy Android 15 qua router ở nhà. Mạng đông hoặc 2.4 GHz sẽ thêm độ trễ.

### Có dùng camera điện thoại trên Mac trong lúc mirror được không?

scrcpy có thể mirror camera thay cho màn hình trên Android 12 trở lên. Mirror Howl hiện camera trong cùng cửa sổ (công tắc Screen và Camera) và cung cấp nó cho mọi app trên Mac như một webcam tên "Mirror Howl Camera".

## Bước tiếp theo

Tải Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), làm theo các bước [Android](https://github.com/proSamik/mirror-howl#android) trong README, và nếu Android chặn công tắc hỗ trợ tiếp cận, đọc [cách sửa restricted setting](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Cùng app đó xử lý cả iPhone: xem [Cách bật camera trong iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative).

Nếu bạn quay lại chiếc điện thoại đang được mirror để làm demo hay báo lỗi, [Subclip](subclip:inline-demo-recording) là trình edit video bằng AI có app macOS để biến bản ghi đó thành một clip ngắn. Còn nếu bạn đăng những bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) theo dõi xem chúng có lên top cho những từ khóa như "mirror android to mac" và được AI search trích dẫn không.
