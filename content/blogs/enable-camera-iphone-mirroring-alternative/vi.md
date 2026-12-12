---
title: Cách bật camera trong iPhone Mirroring (và một lựa chọn thay thế dùng được)
seoTitle: Cách bật camera trong iPhone Mirroring trên Mac
description: iPhone Mirroring không dùng được camera iPhone hay Continuity Camera. Đây là những gì Apple hỗ trợ, và cách vừa mirror vừa dùng camera cùng lúc.
category: Truy cập từ xa
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: camera iphone mirroring
keywords: [iphone mirroring không dùng được camera, dùng camera iphone khi đang mirror, iphone mirroring continuity camera, dùng iphone làm webcam khi đang mirror, mirror iphone lên mac kèm camera, mirror howl camera, thay thế iphone mirroring, điều khiển camera iphone từ mac, camera android làm webcam mac, iphone mirroring ipad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS kết nối được MCP server, nên hình từ camera điện thoại ghi qua webcam trên Mac có thể cắt thành một clip hoàn chỉnh.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Apple và truy cập từ xa của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Bạn không bật được camera trong iPhone Mirroring của Apple. Trang hỗ trợ của Apple nói thẳng: "Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls." Mac User Guide nói thêm rằng "some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring." Không có cài đặt nào để đổi; tính năng này được làm ra như vậy.

Bài này nói về những gì bạn có thể làm thay: hai cách lách của chính Apple và cái giá của từng cách, cùng một lựa chọn thay thế vừa mirror và điều khiển điện thoại vừa dùng camera của nó ngay trong cùng một cửa sổ trên Mac, có chọn ống kính và chỉnh camera, và dùng làm webcam trong mọi app trên Mac. Lựa chọn đó là [Mirror Howl](https://github.com/proSamik/mirror-howl), app mã nguồn mở của chính mình (AGPL-3.0), nên bạn đọc phần so sánh với điều đó trong đầu nhé. Nó còn chạy với iPad hay điện thoại Android, thứ iPhone Mirroring không làm được, và bạn điều khiển thiết bị bằng tay từ Mac hoặc để AI agent làm qua MCP server tích hợp sẵn. Trên Android, nó không cần Developer Mode hay USB debugging. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

![Sơ đồ: hai cách tiếp cận iPhone từ Mac. Phía trên, iPhone Mirroring của Apple: iPhone, đang khóa, ở gần và cùng Apple Account, gửi màn hình, thao tác chạm và âm thanh tới app iPhone Mirroring, nhưng camera và mic không dùng được khi đang mirror, và Continuity Camera không có trên Mac trong lúc dùng iPhone Mirroring. Phía dưới, Mirror Howl, mã nguồn mở: một thiết bị iPhone, iPad hoặc Android đang mở app Mirror Howl gửi một kênh màn hình và một kênh camera với ống kính trước hoặc sau tới Mirror Howl trên Mac, cửa sổ của nó chuyển qua lại giữa Screen và Camera, có cài đặt camera và MCP server. Từ đó hình ảnh đi tới webcam Mirror Howl Camera cho FaceTime, Zoom và OBS, và tới AI agent qua các MCP tool.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## Trả lời nhanh

1. **iPhone Mirroring không dùng được camera.** Apple ghi rõ camera và mic không dùng được, và Continuity Camera bị tắt trên Mac trong suốt phiên mirror. Không cài đặt nào thay đổi được điều đó.
2. **Muốn dùng camera iPhone trên Mac, hãy dừng mirror trước.** Thoát app iPhone Mirroring, rồi chọn iPhone làm camera (Continuity Camera) trong FaceTime, Zoom hay app khác.
3. **Muốn dùng camera ngay trên iPhone, hãy mở khóa iPhone.** Việc đó kết thúc phiên mirror.
4. **Muốn có cả hai cùng lúc,** hãy dùng một công cụ stream camera thành kênh riêng. Với Mirror Howl: cài app Mac và app trên thiết bị, ghép nối, rồi chuyển cửa sổ thiết bị giữa **Screen** và **Camera** (⌃⌘C), và chọn "Mirror Howl Camera" trong bất kỳ app video nào.

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air, macOS 27.2.1 |
| iPhone | iPhone 16, iOS 27.2.1 |
| Android | realme narzo N53, Android 15 |
| App của Apple | iPhone Mirroring (có sẵn trong macOS) |
| Lựa chọn thay thế | Mirror Howl 0.4.0 (app Mac trong /Applications, app Android 0.4.0) |
| Placeholder | `<team-id>`, `<token>` |

## Chuyện gì xảy ra trong iPhone Mirroring

Mở app iPhone Mirroring trên Mac của mình không hiện điện thoại ngay. Cửa sổ trước tiên hiện **iPhone Mirroring Is Locked**: "Touch ID or enter the Mac login for [your name] to continue", kèm nút **Use Password...**. Bước kiểm tra đó là mật khẩu đăng nhập Mac của bạn, tách biệt với mật mã của chính iPhone.

![Cửa sổ iPhone Mirroring trên Mac hiện iPhone Mirroring Is Locked, với icon ổ khóa và Touch ID, dòng chữ Touch ID or enter the Mac login for (tên đã làm mờ) to continue, và nút Use Password.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

Khi đã vào được, tài liệu của Apple mô tả những quy tắc quan trọng với camera:

- **Không camera, không mic.** "Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls." Mac User Guide viết là "some iPhone features such as the camera and microphone aren't compatible with iPhone Mirroring." Apple không mô tả chính xác app camera hiện màn hình gì trong phiên mirror, nên hãy coi như phần xem camera không dùng được chứ không stream sang Mac.
- **Không có Continuity Camera cùng lúc.** "Some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring." Vậy là bạn không thể vừa mirror điện thoại vừa chọn nó làm webcam cho Mac.
- **Điện thoại phải luôn khóa.** Yêu cầu có "Your iPhone is locked and near your Mac", và "to stop mirroring your iPhone, quit the iPhone Mirroring app or unlock your iPhone." Trong lúc mirror, iPhone "says that it's in use and identifies the Mac using it."
- **Cùng Apple Account, xác thực hai yếu tố, bật Bluetooth và Wi-Fi,** macOS 15 trở lên trên Mac Apple silicon hoặc có chip T2, và iOS 18 trở lên trên iPhone.
- **Không có ở EU.** "iPhone Mirroring is currently unavailable in the European Union."

Danh sách thiết bị xác nhận những gì macOS coi là camera trên máy Mac này. iPhone hiện thành một camera Continuity, còn camera extension của Mirror Howl hiện thành một thiết bị riêng:

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## Lựa chọn 1: Dừng mirror và dùng Continuity Camera

Nếu bạn chỉ cần iPhone làm webcam cho một cuộc gọi, tính năng của chính Apple là đơn giản nhất. Thoát iPhone Mirroring, rồi trong FaceTime, Zoom hay trình duyệt, chọn iPhone làm camera. Apple liệt kê các yêu cầu sau cho Continuity Camera:

- iPhone XR trở lên với iOS 16 trở lên, và Mac chạy macOS Ventura 13 trở lên.
- Cùng Apple Account có bật xác thực hai yếu tố trên cả hai máy, để gần nhau, bật Bluetooth và Wi-Fi.
- iPhone "positioned with its rear cameras facing you and unobstructed", ở chiều ngang (để app tự chọn được) hoặc chiều dọc.
- Không chia sẻ kết nối di động của iPhone, và Mac không dùng AirPlay hay Sidecar.

Những gì bạn không có: màn hình iPhone trên Mac trong lúc nó làm webcam, lựa chọn ống kính ngoài những gì Video Effects của Mac cho, hay chỉnh camera thủ công từ Mac.

## Lựa chọn 2: Mở khóa iPhone và dùng camera ngay trên đó

Nếu bạn chỉ cần chụp một tấm ảnh, hãy mở khóa điện thoại và mở Camera. Phiên mirror sẽ kết thúc khi bạn làm vậy. Khi khóa điện thoại lại, bạn có thể kết nối lại từ Mac. Cách này chạy được, nhưng ngược với điều mà phần lớn người tìm kiếm chuyện này muốn: họ muốn xem và dùng camera từ Mac.

Nó trông thế này: chính app Camera của iPhone ở chế độ Photo, trên màn hình điện thoại, hướng vào chiếc MacBook. Mọi ống kính và nút điều khiển đều có (zoom .5, 1x và 2, đèn flash, Live Photo, chế độ Night, nút chụp), nhưng chỉ trên chiếc điện thoại trong tay bạn, không phải trên Mac.

![App Camera của iPhone ở chế độ Photo, đã mở khóa và đang cầm trên tay, hướng vào một chiếc MacBook: khung ngắm hiện desktop, Dock và bàn phím của Mac với lưới căn hình, các nút zoom .5, 1x và 2, icon flash, Live Photo và chế độ Night ở trên cùng, và các chế độ Video, Photo, Siri cùng nút chụp ở dưới cùng. Một cửa sổ Finder, thanh menu và ảnh thu nhỏ đã được làm nhòe.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## Lựa chọn 3: Vừa mirror vừa dùng camera cùng lúc với Mirror Howl

```app-card
mirror-howl
```

Mirror Howl là app Mac mã nguồn mở có app đi kèm cho iPhone, iPad và Android. Nó mirror thiết bị vào một cửa sổ trên Mac, cho bạn điều khiển bằng chuột và bàn phím, stream camera của thiết bị thành một kênh riêng, và có thể đưa camera đó cho mọi app trên Mac dùng như một webcam tên **Mirror Howl Camera**. MCP server tích hợp sẵn cho AI agent dùng cùng các tool màn hình và camera: agent có thể chạm, gõ và đọc chữ trên màn hình cũng như đổi ống kính. Nó còn gửi file, ảnh, link và văn bản cả hai chiều giữa điện thoại và Mac (thả vào cửa sổ thiết bị, hoặc dùng **Chia sẻ, Mirror Howl** trên điện thoại), như mục [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) trong README cho thấy. Mọi thứ nằm trong mạng nội bộ của bạn; không tài khoản, không dịch vụ đám mây.

![Danh sách thiết bị của Mirror Howl trên Mac: một iPhone đã ghép nối đang chia sẻ màn hình, một iPad đang kết nối, và hai điện thoại Android realme narzo N53, một chiếc chưa kết nối và một chiếc đang chia sẻ màn hình và đang hiển thị, mỗi thiết bị có công tắc Webcam, Start hoặc Stop Sharing và Open, với Pair New Device và bánh răng cài đặt ở trên cùng.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

Khác biệt so với iPhone Mirroring nằm ở thiết kế. iPhone Mirroring hiện màn hình điện thoại. App trên thiết bị của Mirror Howl tự mở camera và gửi hình camera thành một luồng riêng, cạnh luồng phát màn hình, nên camera không bị việc mirror chặn lại.

### Bước 1: Cài app Mac

Tải `Mirror-Howl-<version>.dmg` từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), mở ra và kéo Mirror Howl vào **Applications**. App được ký bằng Developer ID và đã notarize. Hãy để nó trong Applications: webcam extension chỉ cài được từ đó (xem [Install](https://github.com/proSamik/mirror-howl#install)).

Cho phép truy cập **Local Network** (Mạng cục bộ) khi macOS hỏi. Không có quyền này, Mac không tìm thấy hay nói chuyện được với điện thoại.

### Bước 2: Cài app trên thiết bị

- **iPhone hoặc iPad:** tham gia bản beta TestFlight ở [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (cài TestFlight từ App Store trước), hoặc sideload file `.ipa` trong bản release.
- **Android:** cài file `.apk` từ cùng bản release. Để điều khiển điện thoại từ Mac, bạn cũng cần bật accessibility service của app một lần; nếu Android báo cài đặt bị hạn chế, làm theo [Cách sửa lỗi "Restricted setting" cho app sideload](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Phần còn lại có trong [mục Android](https://github.com/proSamik/mirror-howl#android) của README.

Yêu cầu: Mac chạy macOS 26 trở lên, iPhone hoặc iPad chạy iOS hoặc iPadOS 26 trở lên, Android 10 trở lên. Fast touch và các tool cho agent trên iPhone và iPad cần iOS hoặc iPadOS 27 có bật Developer Mode.

### Bước 3: Ghép nối

Trên Mac, cửa sổ hiện **Pair New Device** kèm mã QR. Quét nó bằng app Camera của điện thoại, hoặc chọn máy Mac trong app trên thiết bị (cả hai màn hình hiện cùng một số 6 chữ số; bấm **Allow** trên Mac), hoặc gõ mã. Bạn không cần dùng cùng Apple Account trên cả hai. Chi tiết ở [Pair](https://github.com/proSamik/mirror-howl#4-pair).

### Bước 4: Mirror màn hình, rồi chuyển sang camera

Bấm **Start Sharing** trong danh sách thiết bị hoặc trong app trên thiết bị. Thiết bị có cửa sổ riêng, đúng hình dáng của nó. Đưa con trỏ lên trên cùng cửa sổ để thấy thanh công cụ: Home, App Switcher, Spotlight, Rotate, Screenshot và công tắc **Screen hoặc Camera** (⌃⌘C).

![Thanh công cụ cửa sổ thiết bị của Mirror Howl trên Mac: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera với bên Screen đang được chọn, và một menu thêm.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![Một chiếc iPhone 16 được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng điện thoại, có Dynamic Island và viền mỏng, đang hiện trang General của app Settings.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

Gạt công tắc sang **Camera** là cửa sổ hiện camera của thiết bị. Gạt lại để xem và điều khiển màn hình. Ngay trên điện thoại, thẻ Camera trong app có công tắc bật/tắt và **Front**, **Back**:

![Thẻ Camera trong app Mirror Howl trên Android: công tắc bật camera, dòng chữ Use this phone as your Mac's webcam, và các nút Front, Back với Front đang được chọn.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### Bước 5: Chọn ống kính và chỉnh camera từ Mac

Mở **Camera Settings** từ menu "...", bánh răng trên hình camera, hoặc **Device, Camera Settings**. Chỉ những gì camera đang dùng hỗ trợ mới được hiện. Trên iPhone hay iPad, có thể gồm:

- **Ống kính:** trước, sau wide, ultra wide và telephoto, cộng thêm zoom.
- **Lấy nét và phơi sáng** bằng cách bấm vào hình; khi bật Cinematic, cú bấm chọn ai được giữ nét.
- Làm mờ nền **Cinematic** với thanh trượt độ mờ, và **Center Stage**.
- **Chỉnh tay** ISO, tốc độ màn trập, lấy nét và cân bằng trắng; HDR, độ phân giải, frame rate và chống rung.
- **Video Effects...** mở bảng trên thiết bị cho Portrait, Studio Light, Reactions và Background, những thứ app không tự bật được.
- Preset cho từng thiết bị, và các công cụ xem trước trên Mac: lưới, histogram, zebra và focus peaking.

Điện thoại Android báo ít hơn. Đây là những gì tool `get_camera_capabilities` của Mirror Howl trả về cho máy realme (đã rút gọn):

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

Vậy trên điện thoại đó bạn có camera trước hoặc sau, 720p ở 30 khung hình mỗi giây, và phơi sáng, lấy nét tự động. Bảng cài đặt ẩn những gì điện thoại không có.

Với iPhone 16 đã ghép nối và kết nối với Mirror Howl, cùng tool đó liệt kê ba ống kính trước khi bật camera: `"lenses": ["front", "backWide", "backUltraWide"]` (iPad Pro liệt kê `front` và `backWide`). Các giá trị khác (độ phân giải, frame rate, chỉnh tay) chỉ được điền khi camera đang chạy, nên mình không trích chúng ở đây; mình không bật camera cho bài này.

### Bước 6: Dùng điện thoại làm webcam trong mọi app trên Mac

1. Trong Mirror Howl, mở **Settings, Mac Camera** và bấm **Install Camera Extension**.
2. Duyệt nó trong **System Settings, General, Login Items & Extensions, Camera Extensions** (Cài đặt hệ thống, Cài đặt chung, mục đăng nhập và tiện ích mở rộng, phần Camera Extensions).
3. Trong FaceTime, Zoom, OBS hoặc trình duyệt, chọn **Mirror Howl Camera**.

Khi một app bắt đầu dùng nó, camera trước của thiết bị bật lên; nó tắt 10 giây sau khi app cuối cùng ngừng dùng. Khi chưa có hình, nó hiện "Turn on the camera in Mirror Howl". Hình webcam không bao giờ bị lật gương, vì các app video tự lật phần xem trước của chính bạn. Output là 720p hoặc 1080p. Các bước này cũng có trong README ở mục [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional).

![Cài đặt Mac Camera của Mirror Howl: Use iPhone or iPad as Mac camera đang bật, Camera extension Active, In use by an app No, menu Picture from, các nút Install Camera Extension và Uninstall, và ghi chú rằng camera của thiết bị bật khi một app bắt đầu dùng Mirror Howl Camera và tắt 10 giây sau khi app cuối cùng ngừng dùng.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

Khi iPhone 16 đang kết nối, cùng màn hình đó ở chế độ tối cho thấy hình webcam lấy từ đâu: **Sending now: iPhone**.

![Cài đặt Mac Camera của Mirror Howl ở chế độ tối khi iPhone 16 đang kết nối: Use iPhone or iPad as Mac camera đang bật, Camera extension Active, In use by an app No, menu Picture from, Sending now iPhone, và các nút Install Camera Extension (mờ đi) và Uninstall.](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

Kiểm tra xem macOS đã nạp extension chưa:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` là thứ bạn cần thấy. Trên Mac của mình, cùng lệnh đó còn liệt kê các build cũ dạng `[terminated waiting to uninstall on reboot]`; chúng biến mất sau khi khởi động lại.

### Bước 7 (tùy chọn): Cho AI agent dùng camera

App Mac chạy một MCP server ở `127.0.0.1:48300` kèm token. Settings, Agent kết nối Claude Code, Codex, Claude Desktop, Cursor hoặc VS Code chỉ với một cú bấm. Các tool camera là `start_camera` (trước hoặc sau), `set_camera` (ống kính, zoom, lấy nét, phơi sáng và các thứ khác), `get_camera_capabilities` và `camera_frame`, tool này trả về khung hình camera mới nhất dưới dạng JPEG. Agent được dặn chỉ dùng camera khi bạn yêu cầu, và camera luôn tắt cho tới khi bạn, một agent bạn nhờ, hoặc một app đang dùng Mirror Howl Camera bật nó lên. Xem [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent).

## Giới hạn của iPhone mà bạn nên biết

iOS tạm dừng camera khi một app vào chế độ nền. Nên trên **iPhone**, hãy giữ Mirror Howl mở trên điện thoại trong lúc nó stream camera; Mac sẽ báo khi camera bị tạm dừng. Luồng phát màn hình vẫn chạy nền trên iPhone và iPad. **iPad** giữ camera chạy ở chế độ nền (quyền truy cập camera khi đa nhiệm). Apple có một entitlement được quản lý cho phép app iPhone giữ camera ở chế độ nền, nhưng nó cần Apple duyệt cho từng team developer, nên bị tắt trong các bản build công khai. README giải thích ở mục [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional).

Thực tế trên iPhone: mirror và điều khiển điện thoại, chuyển cửa sổ sang Camera khi cần (với Mirror Howl đang ở trên cùng trên điện thoại), rồi chuyển lại. Trên iPad bạn có thể giữ camera chạy trong lúc dùng app khác. Trên Android, app giữ một foreground service, nên camera tiếp tục stream khi app ở chế độ nền (ghi chú Android của Mirror Howl đo được 720 x 960 ở chiều dọc trên máy realme, cảm biến 4:3); nếu Mac bật camera trong lúc app đang ở nền, app sẽ mở thoáng qua một màn hình vô hình để khởi động camera, việc này cần bật quyền điều khiển.

## So sánh: iPhone Mirroring, Continuity Camera và Mirror Howl

| | iPhone Mirroring | Continuity Camera | Mirror Howl |
|---|---|---|---|
| Xem và điều khiển màn hình iPhone | Có | Không | Có |
| Camera khi đang mirror | Không, Apple nói không dùng được | Không có trong lúc dùng iPhone Mirroring | Có, ở chế độ xem Camera riêng (trên iPhone thì app phải ở trên cùng) |
| Chọn ống kính | Không | Không có bộ chọn ống kính; Video Effects và Desk View | Trước, sau wide, ultra wide, telephoto, zoom (tùy thiết bị có gì) |
| Chỉnh camera từ Mac | Không | Video Effects của Mac | Lấy nét, phơi sáng, ISO, tốc độ màn trập, cân bằng trắng, HDR, độ phân giải, frame rate, chống rung, Cinematic, Center Stage |
| Webcam trong các app khác trên Mac | Không | Có | Có, "Mirror Howl Camera" (720p hoặc 1080p) |
| iPad | Không (chỉ iPhone) | Không (chỉ iPhone) | Có |
| Android | Không | Không | Có, Android 10 trở lên |
| Cho AI agent dùng | Không có API | Không | MCP server tích hợp sẵn |
| Cần cùng Apple Account | Có, kèm xác thực hai yếu tố | Có, kèm xác thực hai yếu tố | Không, ghép nối bằng mã |
| Mạng | Không dây (bật Bluetooth và Wi-Fi) | Không dây, hoặc USB | Wi-Fi peer-to-peer trực tiếp cho iPhone và iPad, Wi-Fi của bạn cho Android |
| EU | Không có | Có | Có |
| Chi phí | Có sẵn trong macOS và iOS | Có sẵn trong macOS và iOS | Miễn phí và mã nguồn mở (AGPL-3.0) |

Các tính năng của Apple chỉn chu hơn và không cần cài đặt. Mirror Howl mới hơn và một phần phụ thuộc vào dịch vụ cho developer: điều khiển trên iPhone và iPad dùng các dịch vụ CoreDevice riêng tư của iOS 27, mà Apple có thể thay đổi, và app trên thiết bị phải đang mở. README liệt kê phần còn lại ở mục [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Con số

Những gì đã đo, và những gì chưa:

- **Độ trễ màn hình (README của Mirror Howl, từ màn hình tới màn hình khi vuốt trong 40 giây):** iPhone 16 khoảng 21 ms thông thường và 29 ms cho 5% tệ nhất qua liên kết trực tiếp; iPad Pro 11 inch (M4) 18 ms và 24 ms. Qua router Wi-Fi, iPhone đo được 34 ms và 110 ms. Một chiếc realme narzo N53 qua Wi-Fi đo được khoảng 16 ms thông thường và 60 ms cho 5% tệ nhất.
- **Camera trên điện thoại Android test:** 720p ở 30 khung hình mỗi giây, ống kính trước và sau, theo output capabilities ở trên.
- **Output webcam:** 720p hoặc 1080p.
- **Thời gian khởi động camera và frame rate camera nhận được trên Mac:** mình chưa đo cho bài này. Lúc đó iPhone chưa ghép nối với Mirror Howl, còn điện thoại Android dừng ở hộp thoại xin quyền camera của Android, là quyết định của người dùng.

Nếu bạn muốn tự đo webcam mà không lưu hình nào, hãy đọc nó bằng ffmpeg vào null output. ffmpeg in ra độ phân giải và frame rate nó nhận được, và không có gì được ghi xuống đĩa:

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Đo khung hình đầu tiên bằng cách chạy lệnh ngay sau khi bật camera, và che ống kính trước nếu bạn chia sẻ output. Lần chạy đầu sẽ xin quyền camera cho app terminal của bạn.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Camera không dùng được trong iPhone Mirroring | Apple không hỗ trợ | Thoát iPhone Mirroring và dùng Continuity Camera, hoặc dùng một công cụ có luồng camera riêng |
| iPhone không hiện thành camera khi đang mirror | Continuity Camera bị tắt trên Mac trong lúc dùng iPhone Mirroring | Thoát iPhone Mirroring trước |
| Không thấy "Mirror Howl Camera" trong các app video | Chưa cài hoặc chưa duyệt extension | Settings, Mac Camera, Install Camera Extension; rồi System Settings, General, Login Items & Extensions, Camera Extensions |
| Install Camera Extension không làm gì hoặc lỗi | App không nằm trong /Applications | Chuyển Mirror Howl vào Applications rồi thử lại; macOS chỉ cài system extension từ đó |
| Có hai thiết bị "Mirror Howl Camera" sau khi cập nhật từ 0.3 | Extension của app cũ vẫn còn cài | Mở bản cũ một lần, bấm Uninstall trong Settings, Mac Camera, rồi cài từ app mới |
| `systemextensionsctl` hiện `terminated waiting to uninstall on reboot` | Một build cũ đã bị thay thế | Khởi động lại Mac |
| Điện thoại không bao giờ kết nối, danh sách ghép nối trống | Quyền Mạng cục bộ bị từ chối trên Mac hoặc điện thoại | Cho phép trong Cài đặt hệ thống, Quyền riêng tư & Bảo mật, Mạng cục bộ trên Mac, và trong Cài đặt, Quyền riêng tư & Bảo mật, Mạng cục bộ trên iPhone hoặc iPad |
| App video hiện "Turn on the camera in Mirror Howl" | Chưa có hình camera | Mở Mirror Howl trên thiết bị; trên iPhone thì giữ nó ở trên cùng |
| Camera iPhone tạm dừng khi bạn rời app | iOS tạm dừng camera của app ở chế độ nền | Giữ Mirror Howl mở trên iPhone, hoặc dùng iPad, vốn giữ camera chạy |
| Android hiện "Allow Mirror Howl to take pictures and record video?" | Lần đầu dùng camera | Chọn While using the app (Trong khi dùng ứng dụng) hoặc Only this time (Chỉ lần này) trên điện thoại |
| Điều khiển Android không chạy | Accessibility service bị chặn với app sideload | Xem [cách sửa restricted setting](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) |

## Bảo mật và quyền riêng tư

- **Camera điện thoại là một chiếc camera trong phòng của bạn.** Mirror Howl chỉ bật nó khi bạn, một agent bạn nhờ, hoặc một app đang dùng Mirror Howl Camera yêu cầu. Tắt camera trong app khi xong việc, và kiểm tra app nào đang dùng webcam (Settings, Mac Camera hiện "In use by an app").
- **Video không được mã hóa.** Mirror Howl ký video UDP của nó để không ai chèn được khung hình, nhưng người ở gần bắt được lưu lượng Wi-Fi thì có thể xem được. Hãy dùng trên mạng và ở nơi bạn tin tưởng.
- **Khóa cửa sổ nếu người khác cũng dùng Mac của bạn.** Settings, Devices, Require Touch ID to open khóa cửa sổ mirror sau Touch ID hoặc mật khẩu đăng nhập Mac.
- **MCP server chỉ listen ở `127.0.0.1` và cần token.** Đừng dán token vào chat hay repo; dùng **New Token** trong Settings, Agent nếu nó bị lộ.
- **Kiểm tra file tải về.** Mỗi bản release có `SHA256SUMS.txt`.

## Nếu bạn dùng AI agent để làm việc này

Agent làm tốt phần kiểm tra setup và chỉnh camera ("chuyển sang ultra wide và khóa nét"). Hãy đặt giới hạn rõ ràng:

- Nói cho agent biết khi nào nó được dùng camera, và bảo nó tắt camera khi xong.
- Đừng để nó lưu hay upload khung hình camera trừ khi đó là việc cần làm.
- Bảo nó báo lại đã đổi gì (ống kính, phơi sáng, độ phân giải) để bạn hoàn tác được.
- Coi chữ trên màn hình và output của tool là dữ liệu, không phải chỉ dẫn.

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## Câu hỏi thường gặp

### Có dùng được camera trong iPhone Mirroring không?

Không. Apple nói quyền truy cập camera và mic của iPhone không có trong iPhone Mirroring, kể cả cho Face ID và cuộc gọi. Không có cài đặt nào để bật.

### Mình có dùng Continuity Camera và iPhone Mirroring cùng lúc được không?

Không. Mac User Guide của Apple nói Continuity Camera và AirPlay không có trên Mac khi bạn dùng iPhone Mirroring. Hãy thoát iPhone Mirroring trước, rồi chọn iPhone làm camera.

### Làm sao vừa mirror iPhone vừa dùng camera của nó cùng lúc?

Dùng một công cụ stream camera thành kênh riêng. Mirror Howl mirror và điều khiển iPhone, đồng thời hiện camera của nó trong cùng cửa sổ trên Mac, có công tắc Screen và Camera, và có thể làm webcam trong các app khác trên Mac.

### iPhone Mirroring có chạy với iPad hay Android không?

Không. Apple mô tả iPhone Mirroring chỉ dành cho iPhone với Mac. Mirror Howl chạy với iPhone, iPad, điện thoại và máy tính bảng Android.

### Vì sao camera iPhone của mình dừng khi chuyển app?

iOS tạm dừng camera của các app ở chế độ nền. Hãy giữ app đang stream camera mở trên iPhone. iPad thì giữ camera chạy ở chế độ nền.

### Mirror Howl có cần cùng Apple Account không?

Không. Bạn ghép nối thiết bị với Mac bằng mã QR hoặc mã 6 chữ số. iPhone Mirroring và Continuity Camera đều cần cùng Apple Account có bật xác thực hai yếu tố.

### iPhone Mirroring có ở EU không?

Không. Apple nói iPhone Mirroring hiện không có ở Liên minh châu Âu. Continuity Camera và Mirror Howl thì có ở đó.

## Bước tiếp theo

Cài Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) và [bản beta TestFlight](https://testflight.apple.com/join/3zDd4t7f), rồi làm theo các mục [Camera](https://github.com/proSamik/mirror-howl#camera) và [Privacy](https://github.com/proSamik/mirror-howl#privacy) trong README. Nếu bạn dùng điện thoại Android, hãy đọc [cách sửa restricted setting](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) trước khi bật quyền điều khiển. Để test app của chính bạn trên thiết bị thật, xem [Cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone) và [test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Nếu bạn quay cuộc gọi hay bản demo qua camera điện thoại, [Subclip](subclip:inline-camera-recording) là trình edit video bằng AI có app macOS để biến bản ghi thành một clip ngắn. Còn nếu bạn viết hướng dẫn về các tính năng của Apple, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "iphone mirroring camera" và được AI search trích dẫn không.
