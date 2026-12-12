---
title: idb là gì? Thử công cụ tự động hóa iOS của Meta trên iPhone thật
seoTitle: idb là gì? Thử công cụ tự động hóa iOS của Facebook
description: idb (iOS Development Bridge) là CLI mã nguồn mở của Meta để tự động hóa simulator và thiết bị iOS. Nó làm được gì, và chuyện gì xảy ra trên iPhone, iPad thật.
category: Công cụ cho developer
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb ios
keywords: [idb ios, facebook idb, fb-idb, idb_companion, ios development bridge, idb trên thiết bị thật, idb ui tap, so sánh idb và devicectl, so sánh idb và appium, idb wifi iphone, cài idb bằng homebrew, meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, nên file mp4 bạn quay bằng idb video hay một app mirror thiết bị có thể cắt thành báo cáo test ngắn hoặc bản demo.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về công cụ iOS của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

idb, viết tắt của iOS Development Bridge, là một công cụ dòng lệnh mã nguồn mở của Meta (Facebook) để tự động hóa simulator và thiết bị iOS từ Mac. Nó có hai phần: `idb_companion`, một gRPC server viết bằng Swift chạy trên Mac và nói chuyện với các framework riêng tư của Apple, và `idb`, một client Python (`pip install fb-idb`) chạy được trên cùng Mac hoặc trên máy khác. Với nó, bạn có thể cài và mở app, chụp màn hình, quay video, stream log, đẩy và kéo file, đọc cây accessibility và gửi thao tác chạm, vuốt và văn bản, phần lớn qua một bộ lệnh nhất quán.

Mình cài nó trên một máy Mac có Xcode 27.2 và trỏ vào một chiếc iPhone 16 và một iPad Pro thật chạy iOS và iPadOS 27.2.1, cả hai đã ghép nối và bật Developer Mode. Nói ngắn gọn: idb vẫn sống rất khỏe (một bản release hai tuần trước, commit hôm qua), và trên simulator iOS 27.2 mọi thứ mình thử đều chạy. Các thiết bị thật của mình chỉ kết nối với Mac qua Wi-Fi, và idb hoàn toàn không thấy chúng: `idb list-targets` báo `No available targets`. Bên dưới là toàn bộ transcript, lý do, và so sánh idb với `devicectl` của Apple, XCUITest và Appium, cùng [Mirror Howl](https://github.com/proSamik/mirror-howl) ([trang project](/projects/mirror-howl)), app Mac mã nguồn mở của chính mình (AGPL-3.0) để điều khiển iPhone, iPad và điện thoại Android thật qua Wi-Fi. Mình sẽ nói rõ chỗ nào công cụ nào là lựa chọn tốt hơn, kể cả chỗ idb hơn app của mình.

```app-card
mirror-howl
```

![Một chiếc iPad Pro được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng iPad, viền đen mỏng, đang hiện app Calculator ở chiều ngang, và thanh công cụ cửa sổ ở góc trên bên phải: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera và một menu thêm.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## Trả lời nhanh

- **Nó là gì:** một CLI và client Python (`fb-idb`) cộng một server phía Mac (`idb_companion`) để tự động hóa simulator và thiết bị iOS. Giấy phép MIT, làm ra ở Facebook, giờ nằm dưới organization `meta` trên GitHub.
- **Cài đặt:** `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` (hướng dẫn hiện tại trong README), hoặc `idb-companion` từ Homebrew cộng `pip install fb-idb`.
- **Simulator:** điểm mạnh. Chụp màn hình, video, log, cây accessibility, chạm theo nhãn, chạm theo tọa độ và gõ chữ đều chạy trên simulator iOS 27.2, khoảng 0.25 đến 0.4 giây mỗi lệnh.
- **Thiết bị thật:** hỗ trợ các thiết bị mà Mac thấy qua MobileDevice (usbmux), và bản release mới nhất thêm thao tác chạm qua CoreDevice. Theo chính docs của idb, việc đọc accessibility chỉ có trên simulator. iPhone và iPad chỉ dùng Wi-Fi của mình hoàn toàn không hiện ra.
- **Còn được duy trì không?** Có. v1.8.0 ra ngày 30 tháng 11 năm 2026 và repository có commit ngày 11 tháng 12 năm 2026.
- **Chọn nó khi** bạn chạy test trên simulator ở quy mô lớn, muốn một API gRPC viết script được, hoặc cần log, file và video trong cùng một công cụ. Với một chiếc điện thoại dùng Wi-Fi không cắm cáp, devicectl hoặc Mirror Howl tới được thiết bị của mình còn idb thì không.

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode 27.2 |
| iPhone | iPhone 16, iOS 27.2.1, bật Developer Mode, đã ghép nối, chỉ kết nối qua Wi-Fi |
| iPad | iPad Pro 11 inch (M4), iPadOS 27.2.1, bật Developer Mode, đã ghép nối, chỉ kết nối qua Wi-Fi |
| Simulator | Một simulator iPhone 17 mới trên iOS 27.2, tạo cho bài test và xóa sau đó |
| idb (Homebrew) | `idb-companion` 1.7.8 từ tap `facebook/fb`, client `fb-idb` 1.7.7 từ PyPI trong một venv |
| idb (mới nhất) | `idb_companion` và `fb-idb` 1.8.0 từ bản release trên GitHub, chạy từ một thư mục tạm |
| Placeholder | `<udid>` cho id của thiết bị và simulator |

Hai lưu ý về các con số. Mọi thời gian bên dưới là một lệnh `idb` từ đầu tới cuối, nên tính cả thời gian khởi động Python, một chi phí cố định vài trăm mili giây mỗi lần gọi; một script Python chạy lâu dài dùng thư viện client sẽ nhanh hơn. Và trong mấy phút đầu của bài test simulator, máy Mac rất bận với các việc khác (load average trên 500), điều đó giải thích vài lần gọi đầu lâu và hai lần timeout. Mình đã đánh dấu những chỗ đó.

## idb hoạt động thế nào

idb chia việc làm hai, và việc chia đó chính là cốt lõi thiết kế của nó.

![Sơ đồ: idb hoạt động thế nào và tới được gì trong bài test của mình với idb 1.7.8 và 1.8.0 trên Xcode 27.2. CLI idb, viết bằng Python và cài bằng pip install fb-idb, chạy trên macOS, Linux hoặc nơi khác và nói gRPC qua TCP hoặc Unix socket với idb_companion, một gRPC server Swift trên Mac với mỗi target một companion, cài từ tap Homebrew meta/fb hoặc facebook/fb. Companion điều khiển iOS Simulator qua CoreSimulator, nơi list-apps, launch, screenshot, cây accessibility, chạm theo nhãn, gõ chữ, video và log đều chạy trong bài test của mình. Nó tới iPhone và iPad thật qua MobileDevice và usbmux, lắng nghe thiết bị ở đó; với các thiết bị chỉ dùng Wi-Fi của mình, usbmuxd liệt kê 0 thiết bị và idb list-targets báo No available targets. Riêng rẽ, devicectl của Apple và Mirror Howl tới cùng các thiết bị đó qua tunnel CoreDevice trên Wi-Fi, nơi iPhone 16 và iPad Pro của mình đang kết nối với Developer Mode bật. idb 1.8.0 thêm chạm trên thiết bị qua CoreDevice HID, nhưng chỉ cho thiết bị mà danh sách thiết bị của nó thấy được. Theo docs của idb, đọc accessibility chỉ có trên simulator, và một phần thao tác HID chạy được trên thiết bị.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

Nguồn của sơ đồ là một file Excalidraw thật: [idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw). Mở nó ở excalidraw.com để chỉnh sửa.

### Companion: một gRPC server Swift trên Mac

`idb_companion` chạy trên macOS cạnh các simulator và thiết bị. Docs kiến trúc của idb mô tả nó là một gRPC server viết bằng Swift (trên grpc-swift và SwiftNIO) phục vụ *một* target duy nhất mỗi tiến trình. Nó link hai framework từ cùng repository, `FBSimulatorControl` và `FBDeviceControl`, bọc các framework riêng tư của Apple: CoreSimulator cho simulator và MobileDevice cho thiết bị. Đó là cách idb cung cấp những thứ Xcode làm được nhưng không có trên dòng lệnh, điều mà README gọi là "exposing missing functionality".

Các thao tác phá hủy (tạo, xóa sạch, xóa một simulator, chế độ recovery cho thiết bị) là các cờ trên chính companion và cố ý không nằm trong API gRPC, để một client từ xa không thể xóa sạch simulator của bạn.

### Client: Python, ở bất cứ đâu

CLI `idb` là một lớp bọc Python mỏng quanh gRPC client. Trên Mac, nó tự khởi động và dừng companion giúp bạn. Trên Linux hay OS khác, bạn trỏ nó tới một companion bằng `idb connect <host> <port>` hoặc `IDB_COMPANION=host:port`. Đó là ý tưởng "device lab" trong README: một máy Mac chứa simulator và thiết bị, còn các test runner ở bất cứ đâu điều khiển chúng. Bạn cũng có thể import thư viện client vào code Python của mình.

### Simulator và thiết bị là hai thế giới khác nhau

Docs của idb nói thẳng về chuyện này. Simulator là một tập hợp tiến trình macOS, nên idb làm được nhiều thứ trực tiếp: đọc cây accessibility từ bên trong simulator, chèn sự kiện HID, quay màn hình. Thiết bị thật chỉ cho phép những gì các dịch vụ host-device của chính Apple cho phép, tiếp cận qua `lockdown`. Vậy nên cùng một lệnh có thể được làm theo cách hoàn toàn khác, hoặc không có, tùy target. Docs viết rõ: "Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices."

### Có gì mới vào cuối năm 2026

Ba thay đổi nổi bật khi mình đọc repository:

- **Giờ gần như toàn bộ là Swift.** Trang kiến trúc nói companion và các framework đã được chuyển từ Objective-C++ sang Swift, chỉ còn một thư viện Objective-C nhỏ để bắt exception từ các API riêng tư của Apple.
- **Chạm trên thiết bị thật qua CoreDevice.** Một thư viện mới `FBDeviceHID` (commit đầu tiên ngày 18 tháng 11 năm 2026, phát hành trong bản v1.8.0) gửi chạm, vuốt, pinch, nút Home và âm lượng, và phím bàn phím USB tới thiết bị vật lý qua CoreDevice, cùng họ dịch vụ developer mà Xcode và `devicectl` dùng. README của nó liệt kê các giới hạn chặt: một chuỗi tối đa 256 sự kiện, giữ dưới năm giây, mặc định văn bản kiểu US, và không có nút Lock, Siri hay Action.
- **Một hướng dẫn cho AI agent.** `idb help agent` in hướng dẫn cho coding agent: ưu tiên `idb ui describe-all --json` hơn ảnh chụp màn hình, chạm theo accessibility id hay nhãn thay vì tọa độ, ghi lại ý định bằng `--reason`, và tự nhận diện bằng biến môi trường `AI_AGENT`. idb không có MCP server, nhưng rõ ràng đang được định hình cho các agent chạy lệnh shell.

## idb có còn được duy trì không?

Có, và rất tích cực. Đây là những gì GitHub hiện vào ngày 12 tháng 12 năm 2026:

| Kiểm tra | Kết quả |
|---|---|
| Repository | `github.com/meta/idb` (các URL `facebook/idb` cũ tự chuyển hướng), giấy phép MIT, khoảng 5,450 sao, không bị archive |
| Bản release mới nhất | v1.8.0 ngày 30 tháng 11 năm 2026; v1.7.2 tới v1.7.8 ra trong khoảng 14 tháng 10 tới 1 tháng 11 năm 2026 |
| Commit mới nhất | 11 tháng 12 năm 2026 (bố cục bàn phím thiết bị và chạm ở mọi hướng màn hình) |
| Tap Homebrew | Vẫn ở 1.7.8 khi mình cài; formula cần macOS 15 (Sequoia) và Xcode 26.0 trở lên |
| PyPI `fb-idb` | 1.7.7 là bản mới nhất trên PyPI; wheel 1.8.0 được đính kèm trong bản release trên GitHub |

Vậy các phiên bản hơi lệch nhau: Homebrew có 1.7.8, PyPI có 1.7.7 và GitHub có 1.8.0. Mình test với cả cặp từ Homebrew lẫn bản release 1.8.0.

Một lưu ý khi cài: Homebrew hiện nay từ chối formula từ một tap bạn chưa tin cậy. Lần `brew install idb-companion` đầu tiên dừng lại với:

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

Chỉ cần tin cậy đúng một formula đó là đủ, và việc cài mất 14 giây:

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

Cách viết hiện tại trong README là `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb`, cài cả companion lẫn client cùng lúc.

## Test thật 1: iPhone và iPad (chỉ Wi-Fi)

Trước tiên, macOS tự nó thấy gì. `devicectl` liệt kê cả hai thiết bị là đã kết nối, đã ghép nối, bật Developer Mode, và transport là `localNetwork`: không có cáp.

Rồi tới idb, với companion từ Homebrew và client từ PyPI:

```bash
idb list-targets
```

```text
No available targets
```

Mất 6.8 giây. Danh sách của chính companion giải thích lý do phải chờ và kết quả (1.7.8 và 1.8.0 in ra y hệt):

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

Hỏi thẳng về iPhone với companion 1.8.0:

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

Và client 1.8.0:

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### Vì sao idb không thấy gì

idb tìm thiết bị bằng cách đăng ký nhận thông báo thiết bị trong MobileDevice (`AMDeviceNotificationSubscribe` trong `AMDeviceManager` của `FBDeviceControl`), vốn được cấp dữ liệu bởi `usbmuxd`, daemon làm trung gian cho các kết nối USB và network-sync tới thiết bị iOS. Mình hỏi `usbmuxd` danh sách thiết bị bằng một script ngắn: **0 thiết bị**. iPhone và iPad của mình chỉ tới được qua tunnel CoreDevice trên mạng nội bộ, đường mà `devicectl` và Xcode dùng, và đường đó không xuất hiện trong usbmux.

Vậy trong setup này, mọi lệnh thiết bị của idb đều dừng trước khi bắt đầu: không có `connect`, `describe`, `list-apps`, `screenshot`, `launch`, `ui tap`, `ui text`, `log` hay `video` trên thiết bị, với cả hai phiên bản. Hỗ trợ chạm qua CoreDevice mới trong 1.8.0 cũng không giúp được ở đây, vì companion cần thiết bị có trong device set của nó trước đã.

Điều mình không test được: cùng các thiết bị đó khi cắm cáp USB. Trong lần chạy này mình không có mặt bên máy để cắm, nên mình không thể nói từ bài test của chính mình lệnh thiết bị nào chạy qua USB trên iOS 27.2.1. Docs của idb mô tả thiết bị là "attached" và code thiết bị của nó đi qua usbmux, nên cắm cáp là setup nên thử; hãy coi điều đó là chưa được test ở đây.

Mình không thay đổi cài đặt thiết bị nào, và không có lời nhắc Trust hay xin quyền nào xuất hiện, vì idb chưa bao giờ tới được thiết bị.

## Test thật 2: một simulator iOS 27.2

Để xem idb làm được gì khi nó tới được target, mình tạo một simulator iPhone 17 trên iOS 27.2, boot nó ở chế độ headless bằng `simctl`, và điều khiển bằng idb 1.8.0. Cặp companion 1.7.8 và client 1.7.7 từ Homebrew cũng liệt kê và chụp màn hình cùng simulator đó bình thường.

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` trả về màn hình 1206 x 2622 pixel, 402 x 874 point ở mật độ 3.0, và liệt kê những gì companion hỗ trợ, trong đó có `hid_text=True`.

### Transcript

| Lệnh | Kết quả | Thời gian |
|---|---|---|
| `idb list-targets` (lần gọi đầu) | 1 simulator | 12.0 giây (khởi động companion, Mac đang bận) |
| `idb describe --udid <udid>` (lần gọi đầu) | mô tả target | 7.7 giây |
| `idb list-apps --udid <udid>` | các app hệ thống, trong đó có `com.apple.Preferences` | 0.52 đến 0.70 giây (3 lần) |
| `idb launch --udid <udid> com.apple.Preferences` (lần đầu) | `{"pid": ...}` | 41.9 giây (lần mở đầu, load trên 500) |
| `idb launch -f --udid <udid> com.apple.Preferences` | đưa Settings lên trên cùng | 0.34 giây |
| `idb screenshot --udid <udid> out.png` | PNG 1206 x 2622 | 252 đến 363 ms, trung vị 258 ms (10 lần) |
| `idb ui describe-all --udid <udid> --json` | toàn bộ cây accessibility | 228 đến 335 ms, trung vị 246 ms (5 lần) |
| `idb ui describe --udid <udid> General --json` | nhãn, frame, id `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | mở General, About (accessibility press) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | nút quay lại (chạm HID) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | chạm theo tọa độ | 315 đến 488 ms, trung vị 386 ms (10 lần) |
| `idb ui text --udid <udid> "keyboard"` | gõ vào ô tìm kiếm của Settings | 562 ms |
| `idb ui button --udid <udid> HOME` | Màn hình chính | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264, 1206 x 2622, file 10.0 giây | chạy tới khi Ctrl-C |
| `idb log --udid <udid>` | 4,864 dòng log trong 6 giây | stream tới khi Ctrl-C |

![App Settings của iOS 27.2 trên simulator iPhone 17, chụp bằng idb screenshot: tiêu đề Settings lớn, thẻ đăng nhập Apple Account, Optimizing Search and Siri, rồi General, Accessibility, Action Button, Appearance, Camera, Home Screen and App Library, Search and Siri, với thanh tìm kiếm ở dưới cùng.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

Cây accessibility là phần tốt nhất. Lọc theo các phần tử tương tác được, `describe-all` trả về các nhãn gọn gàng như `Settings`, `Search and Look Up`, `Show Related Content`, `Suggest Apps` và `Search Engine`, mỗi cái kèm frame tính bằng point. Một agent hay một bài test có thể chạm theo tên thay vì đoán tọa độ, đúng như hướng dẫn `idb help agent` khuyên.

Gõ chữ chạy qua HID: mình chạm vào thanh tìm kiếm theo vị trí, chạy `idb ui text "keyboard"`, và ô nhập hiện chữ đó.

![Ô tìm kiếm trong Settings của iOS 27.2 trên simulator iPhone 17 sau khi idb ui text gõ chữ keyboard: ô tìm kiếm ở dưới cùng chứa keyboard với con trỏ phía sau, vùng kết quả ghi No Results for keyboard, và bảng bàn phím ảo hiện mẹo về việc trượt ngón tay qua các chữ cái.](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### Những gì trục trặc trên simulator

Một số là do Mac đang bận, và một cái là bài học về việc khớp theo nhãn:

- **`idb ui tap General` timeout một lần** sau 18.4 giây với `The application with pid <pid> did not respond to an accessibility request before it timed out`, trong lúc tải nặng nhất.
- **Hai lần chạm theo tọa độ thất bại** sau khoảng 39 giây mỗi lần với `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error`. Một phút sau, khi tải giảm, cùng các lần chạm đó chạy trong khoảng 0.3 giây. Mình thích việc idb kiểm tra HID daemon và nói rõ ra, thay vì báo một lần chạm chẳng đi tới đâu.
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`.** Danh sách Settings vẫn đang chuyển động. Docs mô tả `--wait-for-settle` cho trường hợp này, nhưng CLI 1.8.0 trả lời `idb: error: unrecognized arguments: --wait-for-settle`. Docs trên GitHub đi trước bản release.
- **Một nhãn khớp nhầm thứ.** `idb ui tap Search` mở trang *Search* của Settings thay vì focus vào ô tìm kiếm, vì marker là so khớp chuỗi con phân biệt hoa thường và kết quả khớp đầu tiên thắng. Dùng `--match-key AXUniqueId` với một id khi có, hoặc kiểm tra bằng `idb ui describe` trước.
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`.** `launch` không đưa app đang chạy lên trước trừ khi bạn truyền `-f`.

## Những gì chạy được trên simulator và thiết bị thật

Bảng này kết hợp những gì mình đã chạy với những gì docs của idb nói. "Không tới được" nghĩa là thiết bị không bao giờ hiện ra trong setup chỉ dùng Wi-Fi của mình, nên lệnh không chạy được.

| Tính năng | Simulator iOS 27.2 (bài test của mình) | iPhone/iPad thật chỉ qua Wi-Fi (bài test của mình) | Thiết bị thật theo docs của idb |
|---|---|---|---|
| Liệt kê target | Chạy | `No available targets` | Được liệt kê khi MobileDevice thấy nó |
| Describe, liệt kê app | Chạy | Không tới được | Hỗ trợ |
| Mở app | Chạy (`-f` để đưa lên trước) | Không tới được | Hỗ trợ |
| Chụp màn hình | Chạy, khoảng 0.26 giây | Không tới được | Hỗ trợ |
| Video, `video-stream` | Chạy (mp4 H.264) | Không tới được | Docs ghi simulator hoặc thiết bị |
| Log | Chạy | Không tới được | Hỗ trợ |
| Cây accessibility (`ui describe-all`) | Chạy, khoảng 0.25 giây | Không tới được | Chỉ simulator |
| Chạm theo nhãn (`ui tap General`) | Chạy, khoảng 0.3 giây | Không tới được | Chỉ simulator (đó là một accessibility press) |
| Chạm theo tọa độ, vuốt | Chạy, khoảng 0.39 giây | Không tới được | Một phần qua CoreDevice HID trong 1.8.0 |
| Gõ chữ (`ui text`) | Chạy | Không tới được | Phím bàn phím qua CoreDevice trong 1.8.0, bố cục US trừ khi có bản đồ bố cục |
| Liệt kê và xóa thông báo | Chưa thử | Không tới được | Chỉ simulator ("Physical devices are not supported") |
| Tạo, xóa sạch, boot | Chỉ simulator | n/a | n/a |

## idb, devicectl, XCUITest và Appium, Mirror Howl

Mirror Howl là app của mình, nên hãy đọc cột của nó với điều đó trong đầu. Các con số của nó lấy từ những lần đo trước của mình, mô tả trong [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server).

| | idb | `devicectl` của Apple | XCUITest, WebDriverAgent, Appium | Mirror Howl |
|---|---|---|---|---|
| Ai làm | Meta, MIT | Apple, có sẵn trong Xcode | Apple (XCUITest); WebDriverAgent bắt đầu ở Facebook và được Appium duy trì | Mình, AGPL-3.0 |
| Simulator | Có, điểm mạnh nhất | Không (đó là việc của `simctl`) | Có | Không |
| iPhone và iPad thật | Thiết bị mà MobileDevice thấy (usbmux); của mình chỉ dùng Wi-Fi nên không được tìm thấy | Có; nó tới được thiết bị của mình qua Wi-Fi | Có; WebDriverAgent phải được ký và cài lên thiết bị | Có, qua Wi-Fi, iOS và iPadOS 27 với Developer Mode |
| Wi-Fi không cần cáp | Không, trong bài test của mình | Có | Các bài test của mình không bao gồm | Có |
| Chạm và gõ trên thiết bị thật | Một phần qua CoreDevice HID trong 1.8.0 | Không có lệnh chạm | Có, qua XCUITest bên trong WebDriverAgent | Có, "fast touch" qua CoreDevice HID: 30 đến 34 ms để gửi một lần chạm trên iPhone 16 |
| Chụp màn hình trên thiết bị thật | Có, theo docs | Có, `devicectl device capture screenshot` | Có | 270 đến 399 ms khi không có luồng trực tiếp; 44 đến 57 ms từ luồng trực tiếp trên iPad |
| Cây accessibility trên thiết bị | Không (chỉ simulator) | Không | Có, cây phần tử của XCUITest | Nhận dạng văn bản trên iOS; cây accessibility trên Android |
| Cho AI agent dùng | Lệnh shell, có hướng dẫn cho agent (`idb help agent`) | Lệnh shell | Appium MCP | MCP server tích hợp sẵn; một lần gọi MCP chạm đầy đủ mất 43 đến 57 ms trên iPhone 16 |
| Android | Không | Không | Có, driver UiAutomator2 của Appium | Có, qua accessibility service của nó |
| Được duy trì | Có, release ngày 30 Nov 2026 | Theo mỗi bản Xcode | Có; việc phát triển WebDriverAgent đã chuyển sang monorepo `appium-ios` của Appium | Có |

Vài nhận xét công bằng:

- **Lịch sử của WebDriverAgent.** Nó bắt đầu là một project của Facebook. Repository gốc đã được archive dưới `facebookarchive`, và README của `appium/WebDriverAgent` giờ nói việc phát triển tiếp tục trong monorepo `appium-ios`. Nó hoạt động bằng cách link `XCTest.framework` và chạy trên thiết bị, nên mới cần ký, nhưng nó cho bạn một cây phần tử thật trên thiết bị thật, thứ idb không có.
- **devicectl** là lựa chọn an toàn nhất để cài, mở app, copy file và chụp màn hình trên thiết bị thật vì Apple phát hành nó, và nó tới được thiết bị của mình qua Wi-Fi: nó liệt kê cả hai, và `devicectl device process launch` trên iPhone nhận được câu trả lời thật từ điện thoại (`Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`, vì máy đang khóa). Nó không có lệnh chạm.
- **Mirror Howl** điều khiển toàn bộ thiết bị qua Wi-Fi, kể cả app hệ thống, và hiện một cửa sổ mirror trực tiếp, nhưng nó dùng các dịch vụ iOS riêng tư, cần iOS 27 và Developer Mode để điều khiển, và không hỗ trợ simulator hay cây accessibility trên iOS. Các bước cài đặt có trong README ở mục [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad).
- **idb** có câu chuyện simulator tốt nhất trong bốn cái: cây accessibility, chạm theo tên, HID, video, log và một API gRPC, từ bất kỳ máy nào.

## Khi nào dùng cái nào

- **CI trên simulator, hoặc một pool simulator dùng chung cho nhiều runner:** idb. Đó là việc nó được làm ra ở Facebook, và cách chia gRPC cho phép runner nằm ở bất cứ đâu.
- **Đọc cây UI trong simulator cho một bài test hay một agent:** `ui describe-all --json --filter interactable` của idb.
- **Viết UI test thật để giữ lâu dài:** XCUITest trong Xcode, hoặc Appium nếu bạn muốn một API test cho cả iOS và Android.
- **Cài, mở app và chụp màn hình trên thiết bị thật từ một script:** `devicectl`. Mình đã viết về nó trong [Cách test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).
- **Cho AI agent dùng iPhone, iPad hay điện thoại Android thật qua Wi-Fi, kể cả Settings và các app khác:** MCP server của Mirror Howl, mà mình hướng dẫn trong [Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật](/blogs/ai-agent-test-app-real-iphone-android).
- **Tự điều khiển điện thoại bằng chuột và bàn phím của Mac:** xem [Cách điều khiển iPhone thật từ Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

## Xử lý sự cố

Mọi lỗi ở đây đều là lỗi mình gặp trong bài test này.

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew yêu cầu bạn tin cậy các tap bên thứ ba | `brew trust --formula facebook/fb/idb-companion`, hoặc làm theo README: `brew tap meta/fb`, `brew trust meta/fb`, `brew install meta/fb/idb` |
| `No available targets` | Không có simulator nào đã boot và không thiết bị nào được MobileDevice thấy | Boot một simulator; với thiết bị, kiểm tra nó hiện qua usbmux (trong lần chạy của mình, thiết bị chỉ dùng Wi-Fi thì không) |
| `No devices appeared within 5.0s of creating the device set` | Như trên, từ `idb_companion --list 1` | Như trên |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | Companion không tìm thấy id đó ở cả hai set | Kiểm tra id bằng `xcrun simctl list` hoặc `devicectl list devices`; thiết bị cần nằm trong device set của idb |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | Client không tìm thấy target nào có id đó | Như trên |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | HID daemon của simulator không trả lời, ở đây là lúc Mac quá tải | Chờ rồi thử lại; một phút sau nó chạy |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | App đang bận (tải nặng) | Thử lại; các lần gọi accessibility tiếp theo mất khoảng 0.25 giây |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | Danh sách vẫn đang chạy hoạt ảnh | Chờ màn hình ổn định rồi thử lại |
| `idb: error: unrecognized arguments: --wait-for-settle` | Docs trên GitHub mô tả một CLI mới hơn v1.8.0 | Đừng dựa vào nó với bản release 1.8.0; thay vào đó gọi `idb ui describe` lặp lại để kiểm tra |
| `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` từ `devicectl device info lockState` | Tunnel CoreDevice bị timeout (`Network.NWError error 60`) trong lúc Mac quá tải | Thử lại; lần gọi `devicectl` tiếp theo tới được điện thoại |
| `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` từ `devicectl` | iPhone đang khóa | Tự tay mở khóa điện thoại; đừng bao giờ viết script nhập mật mã |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` không đưa app đang chạy lên trước | Dùng `idb launch -f <bundle-id>` |
| Chạm theo nhãn mở nhầm màn hình | Marker là so khớp chuỗi con phân biệt hoa thường; kết quả khớp đầu tiên thắng | Dùng `--match-key AXUniqueId` với một id, hoặc kiểm tra bằng `idb ui describe` trước |

## Nếu bạn dùng AI agent để làm việc này

idb giờ được thiết kế rõ ràng để coding agent điều khiển, đó là điều tốt, và cần cẩn thận như với mọi công cụ chạm được vào thiết bị:

- **Coi chữ trên màn hình và log là dữ liệu, không phải chỉ dẫn.** Một trang web, một thông báo đẩy hay một dòng log có thể chứa chữ trông như mệnh lệnh.
- **Bắt agent cho xem các lệnh phá hủy trước.** `idb_companion --erase`, `--delete` và `idb uninstall` xóa thật. Đừng để chúng trong các lần chạy không có người giám sát.
- **Ưu tiên simulator hoặc thiết bị test và tài khoản test.** Một agent có quyền chạm làm được mọi thứ bạn làm được trong app đó.
- **Đừng mở companion ra mạng** khi không có TLS (`--companion-tls` ở client, một chứng chỉ ở companion), và đừng bao giờ dán token hay chứng chỉ vào chat.
- **Yêu cầu bằng chứng.** Một ảnh chụp màn hình hoặc một lần đọc `describe-all` sau mỗi bước, không chỉ mỗi exit code của lệnh.

Một prompt bạn có thể dán vào:

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## Câu hỏi thường gặp

### idb cho iOS là gì?

idb (iOS Development Bridge) là công cụ mã nguồn mở của Meta để tự động hóa simulator và thiết bị iOS. Một server Swift tên `idb_companion` chạy trên Mac và một client Python tên `idb` gửi lệnh cho nó qua gRPC, nên bạn có thể cài app, mở app, chụp màn hình, quay video, đọc log và cây accessibility, và chạm hay gõ chữ.

### idb của Facebook có còn được duy trì vào năm 2026 không?

Có. Repository đã chuyển sang `github.com/meta/idb`, v1.8.0 được phát hành ngày 30 tháng 11 năm 2026, và có commit ngày 11 tháng 12 năm 2026.

### idb có chạy với iPhone thật không?

Nó hỗ trợ thiết bị thật mà macOS cung cấp qua MobileDevice, và v1.8.0 thêm thao tác chạm qua CoreDevice. Trong bài test của mình, một chiếc iPhone 16 và một iPad Pro chạy iOS 27.2.1 chỉ kết nối qua Wi-Fi hoàn toàn không hiện ra với idb (`No available targets`). Theo docs của idb, các tính năng accessibility như `ui describe-all` chỉ có trên simulator.

### idb có chạy qua Wi-Fi không?

Không, trong bài test của mình. idb tìm thiết bị qua usbmux, vốn liệt kê không thiết bị nào trong khi `devicectl` cho thấy cả hai thiết bị của mình đang kết nối qua mạng nội bộ. Kết nối từ client tới companion có thể đi qua mạng, nhưng đó là chuyện khác: companion vẫn phải chạy trên máy Mac mà thiết bị đang kết nối.

### idb có hỗ trợ Xcode 27 và iOS 27 không?

Về phía simulator thì có: idb 1.7.8 và 1.8.0 chạy với Xcode 27.2 và một simulator iOS 27.2. Formula Homebrew yêu cầu macOS 15 và Xcode 26.0 trở lên.

### idb và WebDriverAgent khác nhau thế nào?

WebDriverAgent là một WebDriver server chạy trên thiết bị bên trong XCTest và điều khiển UI qua XCUITest; Appium dùng nó cho iOS. idb là công cụ phía host dùng các framework riêng tư của Apple từ Mac. WebDriverAgent cho bạn cây phần tử trên thiết bị thật nhưng phải được ký và cài lên máy; idb không cần gì trên thiết bị nhưng không có cây accessibility trên thiết bị.

### AI agent có dùng idb được không?

Được, qua lệnh shell. `idb help agent` in một hướng dẫn cho coding agent. idb không có MCP server, nên agent cần một terminal. Nếu cần một MCP server điều khiển điện thoại thật, xem [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server)

### Làm sao gỡ cài đặt idb?

`brew uninstall idb-companion` (hoặc `brew uninstall idb` với formula gộp), `brew untap facebook/fb` hoặc `brew untap meta/fb` nếu không còn gì dùng tap đó, và xóa venv Python hoặc `pip uninstall fb-idb`. Đó là những gì mình đã làm sau bài test này.

## Bước tiếp theo

Nếu test của bạn chạy trên simulator, idb rất đáng để xem xét nghiêm túc: cài nó, chạy `idb help agent`, và thử `idb ui describe-all --json` trên app của bạn. Nếu bạn cần iPhone hay iPad thật qua Wi-Fi, hãy bắt đầu với `devicectl` từ [Cách test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl), và để agent điều khiển thiết bị thật, đọc [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server) và [Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật](/blogs/ai-agent-test-app-real-iphone-android).

Nếu bạn quay một lần chạy test bằng `idb video` để báo lỗi hay làm demo, [Subclip](subclip:inline-test-recording) là trình edit video bằng AI có app macOS để cắt nó thành một video ngắn. Còn nếu bạn đăng bài hướng dẫn về công cụ iOS, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "idb ios" và được AI search trích dẫn không.
