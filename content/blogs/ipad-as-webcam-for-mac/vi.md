---
title: Cách dùng iPad làm webcam cho Mac
seoTitle: Cách dùng iPad làm webcam cho Mac (Continuity Camera không làm được)
description: Continuity Camera chỉ chạy với iPhone. Đây là cách dùng iPad làm webcam cho Mac với Mirror Howl hoặc Camo, và chuyện gì đã xảy ra với EpocCam.
category: Truy cập từ xa
publishedAt: 2026-12-12T11:10:00+05:30
updatedAt: 2026-12-12T11:10:00+05:30
order: 174
readTime: 12 min
primaryKeyword: dùng ipad làm webcam cho mac
keywords: [ipad làm webcam cho mac, dùng camera ipad trên mac, ipad continuity camera, ipad làm webcam zoom mac, ipad làm webcam facetime mac, camo ipad webcam, epoccam ngừng hỗ trợ, mirror howl camera, ipad camera extension mac, app webcam ipad miễn phí]
related: [enable-camera-iphone-mirroring-alternative, ipad-app-app-store-guide, test-iphone-app-from-mac-debug-api-devicectl, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip là trình chỉnh sửa video bằng AI có app macOS, nên cuộc gọi hay bản demo quay qua webcam iPad có thể được cắt thành một clip ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Apple và truy cập từ xa của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Bạn không dùng được iPad với Continuity Camera của Apple: yêu cầu của Apple chỉ liệt kê các đời iPhone (iPhone XR trở lên với iOS 16). Để dùng iPad làm webcam cho Mac, bạn cần một app stream camera của iPad sang Mac và thêm một camera ảo ở đó. Hai app chạy được hiện nay là Mirror Howl ([GitHub](https://github.com/proSamik/mirror-howl), [trang project](/projects/mirror-howl)), app này cài một thiết bị "Mirror Howl Camera" trên Mac mà app nào cũng chọn được, và Camo, app gửi camera iPad sang Camo Studio trên Mac. EpocCam, từng là câu trả lời quen thuộc, đã bị Elgato khai tử.

Mirror Howl là app mã nguồn mở của chính mình (AGPL-3.0), nên bạn đọc phần so sánh với điều đó trong đầu nhé. Ngoài webcam, nó còn mirror iPad lên Mac để bạn điều khiển bằng chuột và bàn phím hoặc qua AI agent, và camera vẫn chạy trong lúc màn hình đang được mirror, thứ mà iPhone Mirroring của Apple không cho phép trên iPhone. Mình viết bài này với một chiếc iPad Pro đang kết nối với Mac qua chính app đó, và mình chỉ ghi về Camo và EpocCam những gì trang web và trang trợ giúp của họ nói.

![Sơ đồ: những công cụ nào dùng được camera iPad làm webcam cho Mac. Từ camera trước của iPad: Continuity Camera, không, chỉ dành cho iPhone; app Mirror Howl trên iPad tới camera extension của nó trên Mac; Camo Camera trên iPad tới Camo Studio trên Mac; và EpocCam, đã bị Elgato khai tử. Mirror Howl và Camo dẫn tới FaceTime, Zoom, Meet và OBS, nơi bạn chọn Mirror Howl Camera hoặc Camo.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/ipad-webcam-paths-20261212.webp)

## Trả lời nhanh

1. **Continuity Camera không làm được.** Nó chỉ dành cho iPhone. Không có cài đặt nào trên iPad để bật cả.
2. **Với Mirror Howl (miễn phí, mã nguồn mở):** cài app Mac từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), cài app iPad từ [TestFlight](https://testflight.apple.com/join/3zDd4t7f), ghép đôi chúng, rồi trong app Mac mở **Settings, Mac Camera, Install Camera Extension** và chấp thuận trong Cài đặt hệ thống. Chọn **Mirror Howl Camera** trong FaceTime, Zoom, Meet hoặc OBS. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi link tải ở một chỗ.
3. **Với Camo:** cài Camo Camera trên iPad và Camo Studio trên Mac, kết nối qua USB hoặc Wi-Fi, rồi chọn Camo làm camera. Gói miễn phí tối đa 720p.
4. **Giữ app iPad mở trong lúc stream,** dựng iPad lên, và cắm sạc cho những cuộc gọi dài.

## Mình đã test trên gì

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (M2), macOS 27.2.1 |
| iPad | iPad Pro (`iPad16,3`), iPadOS 27.2.1, app Mirror Howl đã ghép đôi và đang kết nối |
| App Mac | Mirror Howl 0.4.0 (build 9), camera extension `com.prosamik.mirrorhowl.mac.camera` 0.4.0 |
| Cũng có trên Mac | FaceTime HD Camera (tích hợp), OBS Virtual Camera |
| Mình không tự test | Camo, EpocCam (thông tin lấy từ trang chính thức của họ) |

Mình không chụp hay giữ lại hình ảnh camera nào cho bài này; ảnh chụp màn hình chỉ hiện màn hình app.

## Vì sao iPad không phải là Continuity Camera

Trang Continuity Camera của Apple liệt kê yêu cầu là iOS 16 trở lên, "iPhone XR or later (all iPhone models introduced in 2018 or later)", và macOS Ventura 13 trở lên. Không có mẫu iPad nào trong danh sách, và tính năng này không có bản iPadOS.

Bạn có thể thấy điều đó ngay trên Mac. Với chiếc iPad Pro đặt trên bàn, đang kết nối với Mac qua Mirror Howl, đây là mọi camera mà macOS biết:

```bash
system_profiler SPCameraDataType | grep -E "^    [A-Za-z].*:$|Model ID"
```

```text
    FaceTime HD Camera:
      Model ID: FaceTime HD Camera
    OBS Virtual Camera:
      Model ID: OBS Camera Extension
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

Không có "iPad Camera". Camera của iPad chỉ tới được các app Mac qua một camera ảo, ở đây là Mirror Howl Camera. (Khi có một iPhone đủ điều kiện ở gần, Continuity Camera thêm một mục kiểu `iPhone Camera`; ở lần chạy này iPhone không có trong danh sách.)

Sidecar cũng không giúp được: nó dùng iPad làm màn hình phụ cho Mac, không phải làm camera, và trang Continuity Camera của Apple nói Mac của bạn không được đang dùng Sidecar khi dùng Continuity Camera không dây.

## Cách 1: Mirror Howl (mã nguồn mở)

```app-card
mirror-howl
```

Mirror Howl là một app Mac đi kèm các app cho iPhone, iPad và Android. Nó mirror thiết bị vào một cửa sổ trên Mac, cho bạn điều khiển nó, và stream camera của thiết bị thành một kênh riêng. Trên Mac, một camera extension Core Media IO biến luồng đó thành một webcam tên **Mirror Howl Camera** mà app nào cũng chọn được. Ngoài lúc gọi, cùng app đó cho bạn thao tác iPad từ Mac bằng cú click và gõ phím, hoặc giao nó cho một AI agent qua MCP server để chạm, gõ và đọc những gì trên màn hình (điều khiển cần bật Developer Mode trên iPad, xem [Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad); webcam thì không cần), và nó chuyển file theo cả hai chiều: thả file lên cửa sổ của iPad, hoặc dùng **Share, Mirror Howl** trên iPad để gửi sang Mac. Mọi thứ nằm trong mạng nội bộ của bạn: iPhone và iPad kết nối với Mac qua một đường Wi-Fi peer-to-peer trực tiếp (đường mà AirDrop dùng), không cần tài khoản và không qua cloud.

![Một chiếc iPad Pro được mirror lên Mac trong một cửa sổ Mirror Howl có hình dạng của iPad, viền đen mỏng, đang hiện app Máy tính ở chế độ ngang, và thanh công cụ của cửa sổ ở góc trên bên phải: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera cùng một menu thêm.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

Yêu cầu theo README: một máy Mac chạy macOS 26 trở lên, và một iPad chạy iPadOS 26 trở lên. Để app Mac trong /Applications: macOS chỉ cài system extension từ đó.

### Bước 1: Cài app Mac

Tải `Mirror-Howl-<version>.dmg` từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), mở nó và kéo Mirror Howl vào **Applications**. App được ký bằng Developer ID và được Apple notarize. Cho phép truy cập **Local Network** (Mạng cục bộ) khi được hỏi. Mục [Install](https://github.com/proSamik/mirror-howl#install) trong README có chi tiết và checksum.

### Bước 2: Cài app iPad và ghép đôi

Tham gia bản beta TestFlight trên iPad tại [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) (cài TestFlight từ App Store trước), hoặc sideload file `.ipa` từ cùng bản release. Mở app, rồi ghép đôi: quét mã QR trong cửa sổ **Pair New Device** trên Mac, hoặc chạm vào Mac của bạn trong app rồi bấm **Allow** trên Mac sau khi kiểm tra hai bên hiện cùng một con số. Xem [Pair](https://github.com/proSamik/mirror-howl#4-pair).

Khi đã ghép đôi, app iPad hiện Mac là đã kết nối và có một thẻ **Camera** với **Send camera to the Mac** cùng **Front** và **Back**:

![App Mirror Howl trên iPad Pro, chế độ tối: Mac đã ghép đôi (tên được làm mờ) hiện là Paired, connected, kèm Forget; một mục Screen với Stop Sharing; một mục Camera với Send camera to the Mac đang tắt và các nút Front và Back, Front đang được chọn; ghi chú The camera streams only while this app is open; một dòng Files; và Everything stays on your local network.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-ipad-app-live-20261212.webp)

Bạn không cần bật camera ở đây để dùng webcam: Mac sẽ yêu cầu khi một app video bắt đầu dùng Mirror Howl Camera.

### Bước 3: Cài camera extension trên Mac

1. Trong Mirror Howl, mở **Settings** (⌘,), rồi **Mac Camera**, và bấm **Install Camera Extension**.
2. Chấp thuận trong **Cài đặt hệ thống, Cài đặt chung, Login Items & Extensions, Camera Extensions** (mục đăng nhập và tiện ích mở rộng, phần tiện ích camera).
3. Kiểm tra xem nó đã được load chưa:

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/9)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
```

`[activated enabled]` mới là dòng quan trọng. Mình đã cắt bớt danh sách: Mac của mình còn hiện sáu build cũ từ trước khi app đổi ID, tất cả đều `terminated waiting to uninstall on reboot`, và chúng biến mất sau khi khởi động lại.

Trang cài đặt hiện trạng thái, và thiết bị nào đang gửi hình:

![Cài đặt Mac Camera của Mirror Howl ở chế độ tối: Use iPhone or iPad as Mac camera đang bật, Camera extension Active, In use by an app No, một menu Picture from để chọn thiết bị, Sending now iPhone, và các nút Install Camera Extension (bị làm mờ) và Uninstall, kèm ghi chú rằng camera của thiết bị bật khi một app bắt đầu dùng Mirror Howl Camera và tắt 10 giây sau khi app cuối cùng ngừng dùng.](https://cdn.prosamik.com/blogs/ipad-as-webcam-for-mac/mirror-howl-mac-camera-live-20261212.webp)

Trên Mac của mình nó ghi **Sending now: iPhone**, vì lúc đó cũng có một chiếc iPhone đang kết nối. Khi có nhiều thiết bị, hãy chọn iPad trong **Picture from**. Nếu chỉ có iPad kết nối, nó sẽ được dùng.

### Bước 4: Chọn Mirror Howl Camera trong app video

Trong FaceTime, chọn **Video** trên thanh menu rồi chọn **Mirror Howl Camera**. Trong Zoom, Meet, Teams hoặc trình duyệt, chọn nó trong phần cài đặt camera của app; trong OBS, thêm một source Video Capture Device. README mô tả chuyện gì xảy ra tiếp theo ở mục [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional):

- Khi một app bắt đầu dùng Mirror Howl Camera, camera trước của iPad bật lên.
- Nó tắt 10 giây sau khi app cuối cùng ngừng dùng.
- Khi chưa có hình, webcam hiện "Turn on the camera in Mirror Howl".
- Hình không bao giờ bị lật gương, vì các app video tự lật phần xem trước của bạn.
- Đầu ra là 720p hoặc 1080p.

### Bước 5: Đổi ống kính và cài đặt camera từ Mac

Cửa sổ Camera Settings của Mirror Howl (từ menu "..." của cửa sổ thiết bị, hoặc **Device, Camera Settings**) chỉ hiện những gì camera đang dùng hỗ trợ. Trước khi mình bật bất cứ thứ gì, MCP tool `get_camera_capabilities` liệt kê các ống kính của iPad Pro là `"front"` và `"backWide"`; các giá trị khác được điền vào trong lúc camera chạy, nên mình không trích ở đây. Mục [Camera](https://github.com/proSamik/mirror-howl#camera) trong README liệt kê các điều khiển xuất hiện khi camera hỗ trợ: lấy nét và phơi sáng bằng cách click vào hình, ISO, tốc độ màn trập, cân bằng trắng, làm mờ Cinematic, Center Stage, và một nút **Video Effects...** mở bảng của chính iPad cho Portrait, Studio Light, Reactions và Background (app không tự bật mấy thứ này được).

### Giữ app luôn mở

Chính ghi chú trong app iPad nói "The camera streams only while this app is open." Nên khi gọi, hãy để Mirror Howl ở phía trước trên iPad, hoặc kiểm tra trước khi trông cậy vào nó chạy nền. Trong cuộc gọi, dùng Mac cho mọi việc khác.

## Cách 2: Camo

Camo, của Reincubate, là app webcam thương mại nổi tiếng nhất. Theo trang web của họ, Camo Camera "runs on iOS, Android, iPadOS and visionOS devices, and forwards video from their cameras to Camo Studio," và FAQ của họ nói Camo Camera "runs on iPhone and iPad with iOS 15.6 or later." Camo Studio cần macOS 12.3 trở lên (hoặc Windows 10). Bạn có thể "plug in or go wireless".

Về các gói, trang giá của Camo liệt kê:

- **Free:** "720p (HD) and below", với "no watermark, no ads, no spam".
- **Pro:** đầu ra tối đa 4K và tối đa 120 fps, lấy nét thủ công, làm mờ và thay nền, trên tối đa 2 máy tính.

Mình chưa tự test Camo, nên không đưa cho bạn số liệu độ trễ hay chất lượng của nó được. Điểm mạnh của nó thì rõ qua danh sách tính năng: kết nối USB, một app Mac chỉn chu với các điều khiển hình ảnh, hỗ trợ Windows, và độ phân giải cao hơn ở gói Pro.

## Chuyện gì đã xảy ra với EpocCam

EpocCam được Corsair mua lại năm 2020 và trở thành một phần của Elgato. Trung tâm trợ giúp của Elgato giờ ghi EpocCam là không còn được cung cấp, không có cập nhật hay hỗ trợ gì thêm, xếp app EpocCam vào danh sách sản phẩm cũ, và chỉ những ai muốn tìm lựa chọn thay thế sang Camo. Các bản đã cài có thể vẫn chạy được một thời gian, nhưng hôm nay mình sẽ không bắt đầu với nó.

## So sánh

| | Continuity Camera | Mirror Howl | Camo | EpocCam |
|---|---|---|---|---|
| iPad làm camera | Không, chỉ iPhone | Có | Có | Đã khai tử |
| Yêu cầu Mac | macOS 13 trở lên | macOS 26 trở lên | macOS 12.3 trở lên | Sản phẩm cũ |
| Yêu cầu thiết bị | iPhone XR trở lên, iOS 16 | iPadOS hoặc iOS 26 trở lên; Android 10 trở lên | iOS 15.6 trở lên (iPhone và iPad); Android | |
| App nhìn thấy nó là | "iPhone Camera" | "Mirror Howl Camera" (extension Core Media IO) | Camo | |
| Kết nối | Không dây (hoặc USB) | Wi-Fi peer-to-peer trực tiếp cho iPhone và iPad | USB hoặc không dây | |
| Độ phân giải | Do hệ thống quyết định | 720p hoặc 1080p | Free tối đa 720p; Pro tối đa 4K | |
| Ống kính và điều khiển thủ công từ Mac | Video Effects, Desk View | Ống kính, lấy nét, phơi sáng, ISO, tốc độ màn trập, cân bằng trắng và hơn nữa, khi được hỗ trợ | Điều khiển hình ảnh; lấy nét thủ công ở gói Pro | |
| Mirror và điều khiển luôn cả thiết bị | Không | Có, cộng thêm MCP server cho AI agent | Không | Không |
| Cần cùng Apple Account | Có, với xác thực hai yếu tố | Không, ghép đôi bằng mã | Không | |
| Chi phí | Có sẵn trong macOS và iOS | Miễn phí và mã nguồn mở (AGPL-3.0) | Có gói miễn phí; Pro trả phí | |

Tính năng của Apple là chỉn chu nhất, nhưng không giúp gì cho người dùng iPad. Camo là sản phẩm thương mại trưởng thành với USB và độ phân giải cao hơn. Mirror Howl mới hơn, miễn phí, và làm được nhiều hơn webcam (mirror, điều khiển, chuyển file, tool cho agent), nhưng nó đang là bản beta: app iPad lấy từ TestFlight hoặc sideload, còn app Mac lấy từ GitHub. README liệt kê phần còn lại ở mục [Limitations](https://github.com/proSamik/mirror-howl#limitations).

## Mẹo để có hình webcam iPad đẹp

- **Dùng camera trước ngang tầm mắt.** Các đời iPad gần đây đặt camera trước ở cạnh dài, nên bạn sẽ nằm giữa khung hình khi iPad dựng ngang trên giá.
- **Cắm sạc cho iPad.** Stream camera và Wi-Fi ngốn pin trong những cuộc gọi dài.
- **Chiếu sáng từ phía trước.** Một cửa sổ hay cây đèn phía sau màn hình hiệu quả hơn bất kỳ cài đặt nào.
- **Đóng các app camera khác trên iPad.** Mỗi lúc chỉ một app được dùng camera.
- **Kiểm tra hình trong Photo Booth hoặc FaceTime trước** khi vào cuộc họp.

## Cách tự đo setup của bạn

Mình chưa đo độ trễ hay frame rate của webcam iPad cho bài này. README của Mirror Howl có số liệu độ trễ màn hình cho cùng chiếc iPad Pro qua đường kết nối trực tiếp (thường khoảng 18 ms, 24 ms với 5% tệ nhất), nhưng đường đi của camera khác, nên mình không dùng lại chúng. Để đo webcam mà không lưu hình nào, đọc nó bằng ffmpeg vào một output null:

```bash
ffmpeg -hide_banner -f avfoundation -list_devices true -i ""
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

Lệnh đầu liệt kê tên các camera; lệnh thứ hai in ra độ phân giải và frame rate ffmpeg nhận được trong 10 giây và không ghi gì xuống ổ đĩa. App terminal của bạn sẽ xin quyền camera ở lần đầu. Hãy che camera lại nếu bạn chia sẻ output.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| iPad không hiện làm camera trong FaceTime | Continuity Camera không hỗ trợ iPad | Dùng một app camera ảo như Mirror Howl hoặc Camo |
| "Mirror Howl Camera" không có trong các app video | Extension chưa được cài hoặc chưa được chấp thuận | Settings, Mac Camera, Install Camera Extension; rồi chấp thuận trong Cài đặt hệ thống, Cài đặt chung, Login Items & Extensions, Camera Extensions |
| Install Camera Extension không làm gì cả | App không nằm trong /Applications | Chuyển Mirror Howl vào Applications rồi thử lại |
| `systemextensionsctl` liệt kê các build cũ là `terminated waiting to uninstall on reboot` | Các phiên bản cũ đã bị thay thế | Khởi động lại Mac |
| Webcam hiện "Turn on the camera in Mirror Howl" | Chưa có hình từ thiết bị | Mở Mirror Howl trên iPad và giữ nó ở phía trước |
| Webcam hiện iPhone thay vì iPad | Một thiết bị khác đang là nguồn | Chọn iPad trong Settings, Mac Camera, Picture from |
| iPad không bao giờ kết nối được | Quyền Mạng cục bộ bị từ chối | Cho phép trên Mac (Cài đặt hệ thống, Quyền riêng tư & Bảo mật, Mạng cục bộ) và trên iPad (Cài đặt, Quyền riêng tư & Bảo mật, Mạng cục bộ) |

## Bảo mật và quyền riêng tư

- **Webcam là một chiếc camera trong phòng bạn.** Mirror Howl chỉ bật camera iPad khi một app dùng Mirror Howl Camera, khi bạn tự bật, hoặc khi một agent bạn nhờ làm việc đó. Settings, Mac Camera hiện "In use by an app".
- **Video không được mã hóa.** Mirror Howl ký các gói video UDP để không ai chèn khung hình giả vào được, nhưng ai đó ở gần bắt được lưu lượng vẫn có thể xem được. Hãy dùng nó trên mạng và trong phòng bạn tin tưởng (mục [Privacy](https://github.com/proSamik/mirror-howl#privacy) trong README).
- **Gỡ những gì bạn không dùng.** Gỡ camera extension từ cài đặt của app hoặc từ Cài đặt hệ thống, Camera Extensions, nếu bạn không dùng nữa.

## Nếu bạn dùng AI agent cho việc này

MCP server của Mirror Howl cho phép agent kiểm tra setup và đổi cài đặt camera ("chuyển sang camera sau") giúp bạn. Hãy giữ nó trong khuôn khổ:

- Nói rõ khi nào nó được dùng camera, và bảo nó tắt camera khi xong việc.
- Đừng để nó lưu hay upload khung hình camera, trừ khi đó chính là nhiệm vụ.
- Coi chữ trên màn hình và output của tool là dữ liệu, không phải chỉ dẫn.

```text
Using the mirror-howl MCP server, check my iPad webcam setup without using the camera picture:
1. list_devices and report the iPad's family, system version and whether it is connected.
2. get_camera_capabilities for the iPad and list its lenses.
3. Run systemextensionsctl list and check that Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame. Tell me anything that isn't ready and how to fix it.
```

## Câu hỏi thường gặp

### Mình có dùng iPad làm webcam bằng Continuity Camera được không?

Không. Yêu cầu của Continuity Camera chỉ liệt kê các đời iPhone, từ iPhone XR trở lên với iOS 16 trở lên. iPad không được hỗ trợ, nên bạn cần một app bên thứ ba.

### Cách miễn phí tốt nhất để dùng iPad làm webcam cho Mac là gì?

Mirror Howl miễn phí, mã nguồn mở và thêm một thiết bị Mirror Howl Camera vào Mac. Gói miễn phí của Camo cũng chạy với iPad, tối đa 720p. Mình là người làm Mirror Howl, nên nếu được thì bạn cứ thử cả hai.

### EpocCam còn chạy với iPad không?

Elgato đã khai tử EpocCam: trung tâm trợ giúp của họ nói nó không còn được cung cấp, không có cập nhật hay hỗ trợ, và chỉ sang Camo như một lựa chọn thay thế.

### Webcam iPad có chạy trong Zoom, Teams và Google Meet không?

Có, nếu app thêm một camera hệ thống. Mirror Howl Camera là một camera extension Core Media IO, nên nó hiện trong mọi app Mac có danh sách camera, gồm FaceTime, Zoom, Meet trên trình duyệt, và OBS.

### Mình có cần cùng Apple Account trên iPad và Mac không?

Với Mirror Howl thì không: bạn ghép đôi bằng mã QR hoặc mã 6 chữ số. Continuity Camera, vốn chỉ hỗ trợ iPhone, thì cần cùng Apple Account với xác thực hai yếu tố.

### Có dùng camera sau của iPad làm webcam được không?

Được, với Mirror Howl: chọn Back trong thẻ Camera của app iPad hoặc trong Camera Settings trên Mac. Mặc định webcam bật camera trước.

### App Mirror Howl có phải luôn mở trên iPad không?

Có. Chính ghi chú trong app iPad nói camera chỉ stream khi app đang mở, nên hãy để nó ở phía trước trong suốt cuộc gọi, với iPad đặt trên giá và cắm sạc.

## Bước tiếp theo

Tải [bản release Mirror Howl](https://github.com/proSamik/mirror-howl/releases/latest) và [bản beta TestFlight](https://testflight.apple.com/join/3zDd4t7f), rồi đọc mục [Camera](https://github.com/proSamik/mirror-howl#camera) trong README và [trang project](/projects/mirror-howl). Nếu bạn cũng có iPhone, bài [Cách bật camera trong iPhone Mirroring](/blogs/enable-camera-iphone-mirroring-alternative) nói về Continuity Camera và các giới hạn của nó. Nếu bạn muốn stream từ iPad thay vì vào cuộc gọi, [Panda Stream](https://github.com/proSamik/panda-stream) (app mã nguồn mở khác của mình, [trang project](/projects/panda-stream)) biến một chiếc iPad Pro thành studio livestream với màn hình Mac làm một scene.

Nếu bạn quay cuộc gọi hay bản demo qua camera iPad, [Subclip](subclip:inline-camera-recording) là trình chỉnh sửa video bằng AI có app macOS. Còn [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem những bài hướng dẫn như thế này có lên top cho "ipad as webcam for mac" và được AI search trích dẫn không.
