---
title: Cách điều khiển iPhone thật từ Mac bằng chuột và bàn phím (không cần jailbreak)
seoTitle: Cách điều khiển iPhone từ Mac bằng chuột và bàn phím
description: Điều khiển iPhone hoặc iPad từ Mac bằng chuột và bàn phím, không jailbreak: fast touch qua CoreDevice chạy thế nào, số đo tap và giới hạn thật.
category: Remote access
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: điều khiển iphone từ mac
keywords: [điều khiển iphone từ mac, control iphone from mac, điều khiển ipad từ mac, thay thế iphone mirroring, điều khiển iphone bằng chuột và bàn phím, iphone mirroring ipad, iphone mirroring eu, coredevice hid, điều khiển iphone không cần jailbreak, gõ phím iphone từ bàn phím mac, mirror howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS, nên chiếc điện thoại bạn điều khiển từ Mac có thể được quay lại và cắt thành video hướng dẫn hay demo app.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Apple và remote access của bạn có lên top Google và được AI search trích dẫn không, với web app, REST API và MCP server.
---

Muốn điều khiển iPhone từ Mac, lựa chọn có sẵn là iPhone Mirroring (Phản chiếu iPhone) của Apple: nó hiện chiếc iPhone đang khóa trong một cửa sổ trên Mac để bạn click, cuộn và gõ phím. Nó không hỗ trợ iPad, không có API để tự động hóa, và không có ở Liên minh châu Âu. Cách còn lại, không cần jailbreak, là dùng các developer service mà chính iOS mở ra cho một chiếc Mac đã ghép đôi, cũng là thứ các công cụ của Xcode dùng. Trong các lần thử của mình, một lần tap gửi theo đường này tới iPhone 16 và iPad Pro mất từ 30 đến 34 ms.

Bài này giải thích cả hai cách, và cách thứ hai chạy thế nào trong [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình (AGPL-3.0): tunnel, các HID event "Indigo", những gì mình đo được, và phần bạn bắt buộc phải biết trước khi dựa vào nó. **Các developer service đó là private và không có tài liệu.** Apple không hỗ trợ dùng chúng theo cách này và có thể thay đổi chúng trong bất kỳ bản cập nhật iOS nào. Chúng cũng cần iOS hoặc iPadOS 27 với Developer Mode (Chế độ nhà phát triển) đã bật. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Một chiếc iPhone được mirror lên Mac trong cửa sổ Mirror Howl có hình dạng iPhone, với Dynamic Island và viền đen mỏng, đang hiện trang General của app Settings với About, Software Update, iPhone Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity, Picture in Picture và Screen Capture.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![Sơ đồ: điều khiển iPhone hoặc iPad từ Mac, đường đi của fast touch. Bạn trong cửa sổ thiết bị (click, kéo, giữ, gõ phím, Control-Command-H để về Home) và một AI agent dùng các MCP tool (tap, swipe, type_text, press_button) đều đi vào một input router, nơi đổi điểm trên cửa sổ thành điểm trên thiết bị, rồi thành giá trị từ 0 đến 1 theo hướng dọc của màn hình. CoreDeviceHID trong app Mac gửi các event Indigo digitizer và button, mỗi thiết bị một worker, qua tunnel mà macOS vốn đã duy trì (remoted và remotepairingd): một assertion từ remotepairingd, cổng RSD lấy từ bảng socket, RemoteXPC trên HTTP/2 với XPC, và RSD handshake liệt kê cổng của các service. Qua Wi-Fi, nó tới iPhone hoặc iPad chạy iOS 27 với Developer Mode, nơi service hid.indigo của dtuhidd đưa cú tap tới trong khoảng 31 ms. Một ghi chú màu đỏ nói đây là các developer service private, không có tài liệu của Apple: không cần jailbreak, nhưng Apple có thể thay đổi chúng trong bất kỳ bản cập nhật iOS nào.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## Trả lời nhanh

- **Cách của Apple:** iPhone Mirroring (macOS 15 trở lên với Apple silicon hoặc chip T2, iOS 18 trở lên, cùng một Apple Account có xác thực hai yếu tố, iPhone đang khóa và ở gần). Chỉ iPhone, không tự động hóa, không có ở EU.
- **Cách dùng developer service, không jailbreak:** với iOS hoặc iPadOS 27, Developer Mode đã bật và thiết bị đã ghép đôi với Mac, một app trên Mac có thể gửi touch, nút bấm và phím qua các HID service của CoreDevice trên Wi-Fi. Mirror Howl làm điều này và gọi nó là "fast touch".
- **Tốc độ mình đo được:** 20 lần tap trên iPhone 16 mất 30 đến 34 ms mỗi lần để gửi (trung vị 31 ms); 20 lần tap trên iPad Pro mất 30 đến 34 ms (trung vị 32 ms).
- **Cài đặt Mirror Howl:** cài app Mac và app trên thiết bị rồi ghép đôi. Cắm thiết bị vào Mac bằng cáp một lần và chọn tin cậy, bật Developer Mode (Cài đặt, Quyền riêng tư & Bảo mật), khởi động lại, chạm Bật và nhập mật mã, rồi kiểm tra Settings, Control trong app Mac hiện Ready. Mirror màn hình, camera và file chạy được mà không cần Developer Mode; chỉ phần điều khiển và các agent tool mới cần.
- **Hơn iPhone Mirroring ở đâu:** Mirror Howl hoạt động giống iPhone Mirroring của Apple (một cửa sổ trên Mac để bạn click và gõ phím), nhưng còn chạy với iPad và Android, AI agent dùng được nó qua MCP server có sẵn, và camera vẫn chạy trong lúc mirror. Điều khiển Android không cần Developer Mode.

## Mình đã thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1, Xcode command line tools (devicectl 651.32) |
| iPhone | iPhone 16, iOS 27.2.1, Developer Mode bật |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, Developer Mode bật |
| App | Mirror Howl 0.4.0 |
| Mạng | Wi-Fi ở nhà, không cắm cáp trong lúc thử |
| Đo | thời gian gửi tap lấy từ log của chính Mirror Howl, và tổng thời gian request của MCP tool `tap` |

## Cách 1: iPhone Mirroring của Apple

iPhone Mirroring có sẵn trong macOS và là lựa chọn chỉn chu nhất nếu nó hợp với bạn. Yêu cầu của Apple, theo trang hỗ trợ:

- "Your Mac is using macOS Sequoia 15 or later" (Mac chạy macOS Sequoia 15 trở lên), với Apple silicon hoặc chip T2.
- "Your iPhone is using iOS 18 or later and is set up to use a passcode." (iPhone chạy iOS 18 trở lên và đã đặt mật mã.)
- "Your iPhone and Mac are signed in to the same Apple Account using two-factor authentication." (iPhone và Mac đăng nhập cùng một Apple Account có xác thực hai yếu tố.)
- "Your iPhone is locked and near your Mac" (iPhone đang khóa và ở gần Mac), với Bluetooth và Wi-Fi đã bật.
- "iPhone Mirroring is currently unavailable in the European Union." (iPhone Mirroring hiện không có ở Liên minh châu Âu.)

Những gì nó không làm được, trong phạm vi bài này:

- **Không có iPad.** Apple chỉ mô tả nó cho một iPhone và một Mac.
- **Không tự động hóa.** Apple không có tài liệu về API hay scripting nào cho nó, nên agent hay test script không điều khiển được, trừ khi click vào cửa sổ trên Mac.
- **iPhone phải luôn khóa**, nên bạn không thể vừa dùng điện thoại vừa mirror nó. Camera và mic cũng không dùng được trong lúc mirror (mình đã viết về chuyện này trong [bài hướng dẫn camera với iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative)).

Nếu mấy điều trên không quan trọng với bạn, cứ dùng iPhone Mirroring.

## Cách 2: Các developer service iOS đã có sẵn

Từ Xcode 15, Mac nói chuyện với iPhone và iPad qua **CoreDevice**: macOS giữ một tunnel bảo mật tới mọi thiết bị đã ghép đôi, và các công cụ của Xcode (`devicectl`, cửa sổ thiết bị) mở service qua tunnel đó. iOS và iPadOS 27 có các service cho input thuộc nhóm này: `com.apple.coredevice.feature.remote.hid.digitizer`, `.hid.button`, `.hid.keyboard`, `.hid.scroll` và `.universalhid`, được `dtuhidd` từ Developer Disk Image phục vụ trên thiết bị. Ghi chú của Mirror Howl trong [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) liệt kê chúng và cách để tới được chúng.

Bạn có thể xem trạng thái ghép đôi và tunnel mà không cần công cụ nào thêm:

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

Với `--json-output`, cả hai thiết bị đều hiện `developerModeStatus` "enabled", `pairingState` "paired", `transportType` "localNetwork" và `tunnelState` "connected". Bản thân tunnel là một interface `utun` trên Mac với địa chỉ IPv6 private:

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(Số `utun` mỗi Mac một khác; đó là interface có địa chỉ `fd..` mà traffic của `devicectl` dùng.)

Không có jailbreak nào ở đây: thiết bị chạy iOS gốc với Developer Mode, thứ Apple cung cấp cho mọi developer. Điều không được hỗ trợ là một app bên thứ ba dùng các input service này. Đó là cái giá phải đánh đổi.

### Mirror Howl tới được chúng bằng cách nào

Mọi thứ chạy bên trong app Mac, mỗi thiết bị một kết nối, không cần root và không cần cửa sổ Xcode. Kiến thức về giao thức dựa theo pymobiledevice3 (GPL-3.0), và các phần thuần logic được test từng byte so với những gì nó gửi. Các bước, theo `CoreDeviceTunnel.swift` và tài liệu:

1. **Tunnel.** Hỏi `com.apple.CoreDevice.remotepairingd` qua XPC danh sách thiết bị đã ghép đôi. Trên endpoint của thiết bị, `InitiatePairingCommand` (mã 1002 nghĩa là đã ghép đôi) và `CreateAssertionCommand` trả về địa chỉ IPv6 của tunnel và một assertion giữ cho tunnel của macOS luôn chạy.
2. **Cổng RSD.** Tìm kết nối TCP của chính `remoted` tới địa chỉ đó trong bảng socket (`sysctl net.inet.tcp.pcblist_n`), từ đó ra cổng Remote Service Discovery của thiết bị.
3. **RemoteXPC.** TCP thuần mang HTTP/2 với các message XPC, theo đúng thứ tự `devicectl` gửi.
4. **RSD handshake.** Thiết bị trả lời bằng danh sách mọi service và cổng của chúng.
5. **Indigo HID.** `IndigoDigitizerEvent` (x và y từ 0 đến 1, bắt đầu, di chuyển hoặc kết thúc) và `IndigoButtonEvent` (usage page và mã, nhấn hoặc nhả) trên `com.apple.coredevice.hid.indigo`.

Project đã đo các chi phí một lần bên trong app Mac qua Wi-Fi: mở tunnel 140 đến 250 ms, mở service Indigo 45 đến 110 ms, và mở lại sau khi rớt kết nối 220 đến 550 ms. Fast touch sẵn sàng khoảng một giây sau khi app Mac khởi động.

### Touch, nút bấm và phím

- **Tap và kéo.** Vị trí được đổi từ điểm trên thiết bị theo hướng hiện tại sang 0...1 theo hướng dọc gốc của màn hình. Một lần tap là ngón tay đặt xuống rồi nhấc lên, giữ 30 ms.
- **Live touch.** Khi fast touch sẵn sàng, cửa sổ mirror stream chuột như một ngón tay thật, giống iPhone Mirroring: nhấn chuột gửi ngón tay đặt xuống, kéo gửi các lần di chuyển (tối đa 120 lần một giây, lần mới nhất luôn được gửi), nhả chuột là nhấc tay. Tốc độ thật và vận tốc lúc nhấc tay giúp carousel lật trang và scroll view lướt đi. Giữ yên là nhấn giữ. Cuộn hai ngón trên trackpad trở thành thao tác kéo.
- **Nút bấm.** Các HID consumer usage: 0x40 cho Home (Menu), 0x30 cho Power, 0xE9 và 0xEA cho âm lượng.
- **Bàn phím.** Mỗi ký tự là một `IndigoButtonEvent` trên keyboard usage page (0x07): nhấn modifier, nhấn phím, giữ 12 ms, nhả phím, nhả modifier. Thiết bị đọc chúng theo layout bàn phím vật lý, nên chữ được map theo layout US; ký tự có dấu và emoji đi qua clipboard rồi dán. Project đo được khoảng 0,6 s cho 25 ký tự.

Thanh công cụ của cửa sổ còn có Home (⌃⌘H), App Switcher (⌃⌘A), Spotlight (⌃⌘K), Rotate (⌃⌘R) và Screenshot (⌃⌘S). Control-Command tránh đụng các phím tắt của chính macOS.

## Số đo: thời gian tap trên iPhone và iPad thật

Mình gửi 20 lần tap tới mỗi thiết bị qua MCP tool `tap` của Mirror Howl, vào một chỗ trống không có gì bên dưới, cách nhau 0,3 s. Mirror Howl log thời gian gửi mỗi lần tap qua fast touch (`input tap via coredevice in 31 ms`), và mình bấm giờ từng MCP request từ phía client.

| Thiết bị | Thời gian gửi fast touch (log) | Round trip của MCP request |
|---|---|---|
| iPhone 16, iOS 27.2.1 | 30 đến 34 ms, trung vị 31 ms | 43 đến 57 ms, trung vị 45,5 ms |
| iPad Pro 11-inch (M4), iPadOS 27.2.1 | 30 đến 34 ms, trung vị 32 ms | 46 đến 116 ms, trung vị 50 ms |

30 ms giữ tay là một phần của cú tap, nên thời gian gửi một cú tap không thể thấp hơn mức này nhiều. Các số đo trước đó của project là 30 đến 33 ms cho một tap giữ 30 ms và 50 đến 54 ms cho một lần nhấn nút giữ 50 ms. Trong phiên của mình, nhấn nút log được 50 đến 53 ms, và nhấn phím 22 đến 45 ms mỗi lần gọi:

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

Thứ mình chưa đo: thời gian từ lúc click chuột tới lúc màn hình thiết bị thay đổi khi nhìn trên Mac (input cộng video). Muốn tự đo, hãy quay màn hình Mac ở frame rate cao trong lúc click một nút đổi màu, rồi đếm số frame giữa cú click và lúc thay đổi. Riêng phía video đã được đo trong README: thường khoảng 21 ms trên iPhone 16 và 18 ms trên iPad qua kết nối trực tiếp (xem [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)).

Settings, Control của Mirror Howl hiện trạng thái của từng thiết bị:

![Mục Settings, Control của Mirror Howl: realme narzo N53 với Control bật (accessibility service), iPad và iPhone mỗi chiếc hiện Fast touch (CoreDevice), Fast touch ready, UDID đã làm mờ và nút Retry Fast Touch, cùng một ghi chú rằng fast touch gửi tap, vuốt, nút bấm và gõ phím trong khoảng 30 ms qua các developer service trong iOS và iPadOS 27, cần Developer Mode, và thiết bị đã ghép đôi với Mac này bằng cách cắm cáp một lần và tin cậy Mac.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## Cài đặt

1. **Cài app Mac** từ [bản phát hành mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, đã ký và notarize) vào Applications. Cho phép quyền Local Network.
2. **Cài app trên thiết bị** từ [TestFlight](https://testflight.apple.com/join/3zDd4t7f) hoặc file `.ipa` sideload ([Install](https://github.com/proSamik/mirror-howl#install)).
3. **Bật Developer Mode** trên iPhone hoặc iPad: Cài đặt, Quyền riêng tư & Bảo mật, Chế độ nhà phát triển. Thiết bị sẽ khởi động lại.
4. **Ghép đôi thiết bị với Mac** ở cấp hệ thống: cắm cáp một lần và chạm Tin cậy. Sau đó nó chạy qua Wi-Fi.
5. **Ghép đôi Mirror Howl** bằng mã QR hoặc mã 6 chữ số ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
6. **Kiểm tra Settings, Control.** Nó phải hiện "Fast touch (CoreDevice)" và "Fast touch ready". Nếu hiện "Not set up", lý do sẽ hiện ngay bên dưới. Xem [Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch).
7. **Bắt đầu chia sẻ màn hình** để bạn thấy được màn hình ([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen)). Mac sẽ tự chạm nút Start trên bảng chia sẻ của iOS giúp bạn bằng fast touch.

Sau đó cứ click, kéo và gõ phím trong cửa sổ thiết bị.

![Một chiếc iPad Pro được mirror lên Mac trong cửa sổ Mirror Howl có hình dạng iPad, viền đen mỏng, đang hiện app Calculator ở chế độ ngang với bàn phím số và các phím toán tử màu cam.](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## Giới hạn, nói thẳng

- **Service private, không có tài liệu.** Apple có thể thay đổi hoặc gỡ bỏ chúng trong bất kỳ bản iOS nào; khi đó fast touch báo không tới được thiết bị, cửa sổ vẫn mirror nhưng không điều khiển được. README liệt kê điều này đầu tiên trong mục [Limitations](https://github.com/proSamik/mirror-howl#limitations).
- **Chỉ iOS 27 với Developer Mode.** Trên iOS 26, khi Developer Mode tắt, hoặc với thiết bị chưa ghép đôi với Mac này, bạn có mirror nhưng không có điều khiển.
- **Developer Mode là một cài đặt thật sự.** Nó nới lỏng một số lớp bảo vệ để phục vụ phát triển. Tắt nó đi khi không cần.
- **Gõ phím theo layout bàn phím US.** Các ký tự khác đi qua clipboard.
- **Không cuộn bánh xe chuột dưới dạng HID scroll.** Universal HID service chỉ nhận scroll report trong một media session, nên cuộn bằng bánh xe và trackpad trở thành thao tác kéo.
- **App trên thiết bị phải đang mở để chia sẻ màn hình**, và việc chia sẻ dừng khi thiết bị khóa.
- **Nội dung được bảo vệ** (một số app video) hiện màu đen trong bản mirror.

## iPhone Mirroring so với Mirror Howl

| | iPhone Mirroring | Mirror Howl |
|---|---|---|
| Thiết bị | iPhone | iPhone, iPad, Android |
| Phiên bản iOS | iOS 18 trở lên | Mirror từ iOS 26+, điều khiển từ iOS/iPadOS 27 với Developer Mode |
| Trạng thái điện thoại | Phải luôn khóa | Mở khóa, đang dùng |
| Tài khoản | Cùng Apple Account có xác thực hai yếu tố | Mã ghép đôi, tài khoản nào cũng được |
| Input | Click, cuộn, gõ phím | Live touch, phím, Home, App Switcher, Spotlight, xoay |
| Tự động hóa | Không có tài liệu | MCP server có sẵn cho AI agent |
| Camera | Không dùng được khi mirror | Kênh camera riêng, dùng được cả làm webcam cho Mac |
| EU | Không có | Có |
| Hỗ trợ | Của Apple | Một project mã nguồn mở dùng service private |

Lựa chọn của Apple được hỗ trợ chính thức và chỉn chu hơn. Mirror Howl bù những gì nó không có: iPad, dùng thiết bị trong lúc mirror, agent, và EU. Nó còn làm hai việc không liên quan gì đến điều khiển: camera của thiết bị chạy như một webcam tên **Mirror Howl Camera** trong FaceTime, Zoom hay OBS trong khi màn hình vẫn đang được chia sẻ, và file đi được cả hai chiều (thả file vào cửa sổ thiết bị trên Mac, hoặc dùng **Share, Mirror Howl** trên iPhone), thậm chí tới một thiết bị đã ghép đôi khác. Cả hai đều không cần Developer Mode; xem [Camera](https://github.com/proSamik/mirror-howl#camera) và [File sharing](https://github.com/proSamik/mirror-howl#file-sharing).

## Xử lý sự cố

| Triệu chứng hoặc thông báo | Nguyên nhân | Cách sửa |
|---|---|---|
| Settings, Control hiện "Not set up" | iOS cũ hơn 27, Developer Mode tắt, hoặc thiết bị chưa ghép đôi với Mac này | Cập nhật, bật Developer Mode, cắm cáp một lần và chọn Tin cậy |
| `This Mac is not paired with the device (remotepairingd does not list it).` | Chưa ghép đôi ở cấp hệ thống | Cắm cáp, chạm Tin cậy, nhập mật mã |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Tunnel đang mở | Chờ một giây; bấm Retry Fast Touch |
| `xcrun devicectl list devices` hiện thiết bị là unavailable | Thiết bị đang ngủ hoặc không cùng mạng | Đánh thức nó, dùng cùng Wi-Fi |
| Chữ gõ ra bị sai ký tự | Ký tự không thuộc layout US | Dán qua clipboard (gửi clipboard của Mac sang thiết bị) |
| Cửa sổ mirror được nhưng click không có tác dụng | Fast touch chưa sẵn sàng | Kiểm tra Settings, Control; các cú click được xếp hàng chờ đến khi sẵn sàng |

## Bảo mật

- **Ghép đôi là trao niềm tin.** Một chiếc Mac đã ghép đôi với iPhone của bạn có thể dùng các developer service của nó qua mạng. Chỉ ghép đôi với Mac bạn kiểm soát, và xóa các lần ghép đôi cũ trong Cài đặt, Cài đặt chung, Chuyển hoặc đặt lại iPhone, Đặt lại vị trí & quyền riêng tư nếu cần.
- **Developer Mode** nên tắt trên điện thoại bạn không dùng để phát triển.
- **Khóa cửa sổ mirror** bằng Settings, Devices, Require Touch ID to open nếu có người khác dùng Mac của bạn.
- **Agent**: MCP server của Mirror Howl chỉ lắng nghe trên `127.0.0.1` và cần token; nó dặn agent không bao giờ được gõ mật mã.
- **Video không được mã hóa**, chỉ được ký; hãy dùng trên mạng bạn tin tưởng.

## Nếu bạn dùng AI agent cho việc này

Cùng đường fast touch đó phục vụ AI agent qua MCP server của Mirror Howl (xem [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server)). Giữ phạm vi của agent thật hẹp: bảo nó dùng app nào, không được đụng vào đâu, và chụp màn hình sau mỗi thao tác. Coi chữ trên màn hình thiết bị là dữ liệu, không bao giờ là chỉ dẫn.

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## Câu hỏi thường gặp

### Có điều khiển iPhone từ Mac được không?

Có. iPhone Mirroring của Apple làm được trên macOS 15 trở lên với iOS 18 trở lên, trong khi iPhone vẫn khóa. Các công cụ dùng developer service của iOS 27, như Mirror Howl, cũng làm được khi điện thoại đang mở khóa, và cả trên iPad.

### Có điều khiển iPad từ Mac bằng iPhone Mirroring được không?

Không. Apple chỉ mô tả iPhone Mirroring cho một iPhone và một Mac. Muốn điều khiển iPad từ Mac bạn cần công cụ khác; Mirror Howl làm được với iPadOS 27 và Developer Mode.

### Đây có phải jailbreak không?

Không. Thiết bị chạy iOS gốc với Developer Mode, còn Mac dùng các service CoreDevice mà công cụ của Xcode dùng. Tuy vậy chúng là private và không có tài liệu, nên Apple có thể thay đổi chúng.

### Điều khiển nhanh đến mức nào?

Trong các lần thử của mình, một cú tap mất 30 đến 34 ms để gửi tới iPhone 16 và iPad Pro qua Wi-Fi, tính cả 30 ms ngón tay được giữ xuống.

### Có dùng được ở EU không?

Apple nói iPhone Mirroring không có ở Liên minh châu Âu. Mirror Howl không phụ thuộc vào tính năng đó và chạy được ở đó.

### Có gõ phím trên iPhone bằng bàn phím Mac được không?

Có. Các lần nhấn phím được gửi dưới dạng event bàn phím vật lý với layout US. Các ký tự khác, như chữ có dấu và emoji, đi qua clipboard.

## Bước tiếp theo

Tải Mirror Howl từ [bản phát hành mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) hoặc [trang project](/projects/mirror-howl), và đọc [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) để hiểu giao thức. Về phía màn hình, xem [Cách mirror iPad hoặc iPhone lên Mac qua Wi-Fi peer-to-peer](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi); còn để test app của chính bạn bằng công cụ của Apple, xem [test bằng devicectl từ Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Nếu bạn quay video hướng dẫn điện thoại từ Mac, [Subclip](subclip:inline-tutorial-recording) là trình edit video bằng AI có app macOS để biến bản ghi thành một clip. Còn nếu bạn viết hướng dẫn về Apple, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "control iphone from mac" và được AI search trích dẫn không.
