---
title: Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật
seoTitle: Cách để AI agent test app trên điện thoại thật
description: Cho Claude Code hoặc Codex test app trên iPad, iPhone hay điện thoại Android thật qua MCP tool, kèm transcript thật, ảnh chụp từng bước và thời gian.
category: AI agent
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: ai test app mobile trên thiết bị thật
keywords: [ai test app mobile trên thiết bị thật, ai test mobile app real device, ai agent test app iphone, claude code test app ios, ai agent test android, test app trên iphone thật bằng ai, mcp mobile testing, appium vs ai agent, maestro vs ai agent, thay thế xcuitest, test trên thiết bị thật bằng ai]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS và MCP tool, nên bản quay màn hình một lần agent chạy test có thể được cắt thành một bug report hay bản demo ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn testing của bạn có lên top Google và được AI search trích dẫn không, với web app, REST API và MCP server.
---

Để AI agent test app của bạn trên điện thoại thật, hãy đưa cho agent một MCP server có thể nhìn và chạm vào thiết bị, rồi mô tả bài test bằng lời thường. Agent chụp màn hình, đọc text trên màn hình, tap, kiểm tra màn hình tiếp theo, rồi báo pass hay fail kèm ảnh chụp. Không cần code test, không cần test target trong app.

Bài này cho bạn xem một lần chạy thật trên iPad Pro và một điện thoại Android realme, qua MCP server trong [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình (AGPL-3.0). Bạn sẽ thấy transcript với thời gian của từng lệnh gọi, các màn hình agent đã thấy, những gì bị lỗi giữa chừng, và so sánh với Appium, XCUITest và Maestro, vốn vẫn là công cụ đúng cho rất nhiều việc. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Một chiếc iPad Pro được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng iPad, viền đen mảnh, đang hiện app Calculator ở chế độ ngang, và thanh công cụ cửa sổ ở góc trên bên phải: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera, và menu thêm.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Sơ đồ: cách một AI agent test app trên điện thoại thật. Bài test của bạn bằng lời thường, ví dụ mở Settings, tìm About, đọc version, đi tới bước 1, Nhìn: screenshot khoảng 50 ms và get_ui_tree khoảng 0,3 s. Bước 2, Hành động: tap_element, tap, swipe, type_text hoặc launch_app, gửi tới thiết bị thật, một iPad qua fast touch trên CoreDevice hoặc một điện thoại Android qua accessibility service của nó. Bước 3, Kiểm tra: chụp màn hình lần nữa để xem màn hình có đổi không; nếu chưa xong thì nhìn lại. Bước 4, Báo cáo: pass hay fail, text đã đọc và các ảnh chụp.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## Trả lời nhanh

1. Cài Mirror Howl trên Mac và trên điện thoại, rồi ghép nối chúng ([Install](https://github.com/proSamik/mirror-howl#install), [Pair](https://github.com/proSamik/mirror-howl#4-pair)).
2. Bật điều khiển: trên iPhone hoặc iPad, cần iOS 27 với Developer Mode và thiết bị đã ghép nối với Mac; trên Android, bật Mirror Howl trong Cài đặt, Hỗ trợ tiếp cận (Accessibility).
3. Trong Mirror Howl, Settings, Agent, bấm **Connect** cạnh Claude Code (hoặc Codex, Cursor, VS Code, Claude Desktop).
4. Nhờ agent chạy bài test bằng lời thường, kèm điều kiện thế nào là pass:

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

Lần chạy bên dưới làm đúng như vậy. Trên iPad, mỗi lần nhìn mất khoảng 50 ms (screenshot) hoặc 0,3 s (đọc text), và mỗi lần tap đến thiết bị trong khoảng 32 ms.

## Mình đã chạy thử trên môi trường nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11-inch (M4), iPadOS 27.2.1, đã bật Developer Mode |
| Android | realme narzo N53, Android 15, đã bật điều khiển Mirror Howl |
| Mirror Howl | 0.4.0 (app Mac, iPad và Android) |
| Phía agent | Các lệnh gọi MCP gửi đúng như agent gửi (JSON-RPC qua HTTP), đo thời gian từ phía client |
| App được test | Settings, vì máy nào cũng có; các bước y hệt áp dụng cho app của bạn |

Mình điều khiển các tool bằng một script nhỏ để mọi lệnh gọi đều được đo thời gian và ghi log chính xác, theo đúng hướng dẫn mà server đưa cho agent: chụp màn hình trước và sau mỗi hành động. Một agent như Claude Code thực hiện đúng các lệnh gọi đó; chỉ khác là nó quyết định bước tiếp theo dựa trên ảnh chụp màn hình chứ không theo script.

## Vì sao phải test trên thiết bị thật

Simulator nhanh và miễn phí, và với phần lớn việc UI thì vậy là đủ. Thiết bị thật bắt được những thứ simulator không bắt được: hiệu năng và bộ nhớ thật, camera, push notification, các sheet xin quyền của hệ thống, Bluetooth, bàn phím thật, các app khác đã cài, Chế độ nguồn điện thấp. Mình đã viết về các công cụ phía Apple cho việc này trong [Cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone) và [test app iPhone từ Mac bằng devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl).

Agent mang lại một thứ khác với test script: bạn có thể mô tả mục tiêu ("đăng ký bằng email mới và kiểm tra màn hình chào mừng") thay vì viết selector, và nó vẫn xoay xở được khi màn hình trông hơi khác. Cái giá là nó chậm hơn và kém lặp lại hơn script, nên nó hợp nhất cho các kiểm tra khám phá, smoke test sau một bản build, và tái hiện một bug report.

## Bước 1: Kết nối agent

Trong Settings, Agent của Mirror Howl, bấm **Connect** cạnh tool của bạn, rồi **Test**. Với Claude Code, nó chạy `claude mcp add --transport http --scope user mirror-howl ...` cho mình và Test báo "Works: Claude Code can use 29 Mirror Howl tools." Làm bằng tay:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

File config của các tool còn lại có trong bài [Cách thêm nút Connect một click cho Claude Code, Codex, Cursor và VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

## Bước 2: Kiểm tra thiết bị trước khi test

Lệnh gọi đầu tiên của mọi bài test nên là `list_devices`. Nó trả lời trong vài mili giây và cho agent biết nó có hành động được không:

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

`screenStreaming false` trên iPad nghĩa là chưa có hình ảnh trực tiếp. Khi đó screenshot đầu tiên đến từ dịch vụ chụp màn hình của CoreDevice, ở đây mất 5.054 ms. `start_screen_share` bắt đầu phát mà không cần ai chạm vào iPad:

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

45 giây đó không phải bình thường. Log của Mirror Howl cho thấy sheet chia sẻ của iOS hiện ra sau 2,2 s, được tap 10 ms sau đó, và phiên phát kết nối khoảng 3,5 s sau nữa; sau đó tool phải chờ nhận dạng text, thứ lúc ấy đang lỗi trên Mac (nói thêm ở dưới). Từ lúc đó trở đi, screenshot lấy từ luồng trực tiếp trong 44 đến 57 ms.

## Bước 3: Lần chạy test trên iPad

Bài test: mở Settings, vào General, rồi About, đọc phiên bản iPadOS, về Home. Đây là transcript, với thời gian đo cho từng lệnh gọi. Các dòng từ `get_ui_tree` đã được cắt bớt, chỉ giữ những dòng agent dùng.

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

Kết quả: **pass.** Phiên bản nằm cùng dòng với "iPadOS Version" là 27.2.1. Không tính thời gian chờ, cả lần chạy mất khoảng 1,3 giây thời gian của tool.

Để ý rằng nhận dạng text đọc "iPadOS" thành "¡PadOS". Agent khớp dòng theo vị trí (giá trị nằm cùng dòng, cùng `y`) và theo phần còn lại của nhãn, đây là kiểu phán đoán mà script sẽ không làm được nếu không có trợ giúp. Nếu bài test của bạn phụ thuộc vào chuỗi chính xác, hãy kiểm tra giá trị chứ đừng kiểm tra nhãn.

![App Settings trên iPad ở trang General như agent thấy: sidebar với General đang được chọn, khung bên phải có About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop, AirPlay and Continuity và nhiều mục khác. Tên tài khoản và mạng Wi-Fi đã được làm mờ.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![Phần đầu trang About của iPad sau khi agent tap vào About: Name (đã làm mờ), iPadOS Version 27.2.1 và Model Name iPad Pro 11-inch (M4).](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## Bước 4: Cùng bài test trên Android

Trên realme, bài test là: mở Settings, cuộn tới About phone, đọc phiên bản Android, về Home. Trên Android, `get_ui_tree` trả về cây accessibility từ app Mirror Howl thay vì nhận dạng text, nên output có cả view id như `status_bar` và `recycler_view` bên cạnh text.

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

Kết quả: **pass**, Android 15. Có hai điều đáng chép vào các lần chạy của bạn:

- **`launch_app` bị lỗi, và agent tự xoay xở được.** Nó báo điều khiển đang tắt, trong khi Home, tap và swipe qua cùng accessibility service đó vẫn chạy. Cách xử lý trong lần chạy là đọc Home Screen và tap vào icon Settings theo nhãn của nó. Hãy dặn agent rằng một tool bị lỗi là lý do để thử đường khác và báo lại, chứ không phải để dừng.
- **Cuộn là vuốt theo chiều ngược lại.** Muốn cuộn xuống thì vuốt lên. Mô tả tool của server có nói rõ điều này, và agent làm theo.

![Màn hình Settings của realme narzo N53 như agent thấy sau khi tap Settings: Search settings, App updates, Wi-Fi với tên mạng đã làm mờ, Mobile network, Bluetooth, Connection and sharing, Wallpaper and style, Display and brightness, Sounds and vibration, Notifications.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![Màn hình About phone của realme mà agent đã đọc: realme UI với Android 15, Device name realme narzo N53, Device storage, Model RMX3761, Processor Octa-core, RAM 4.0 GB, và các dòng Android version 15, Version, Legal information, Status và User guide.](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## Bước 5: Biến nó thành một prompt lặp lại được cho app của bạn

Thay Settings bằng bundle id của app bạn (iOS) hoặc tên app (Android), và viết bài test dưới dạng các bước cộng một điều kiện pass. Một prompt test tốt có:

1. **Thiết bị**, theo loại hoặc theo tên.
2. **Điểm bắt đầu**: mở app mới tinh bằng `launch_app`, hoặc từ Home Screen.
3. **Các bước**, bằng lời của người dùng ("tap Sign In", "gõ email").
4. **Điều kiện pass**, dưới dạng text hoặc trạng thái nhìn thấy được.
5. **Giới hạn**: những gì không được làm (không mua hàng, không xóa dữ liệu, không đổi cài đặt) và khi nào phải dừng lại hỏi.
6. **Báo cáo**: pass hay fail cho từng bước, text đã đọc, và các ảnh chụp.

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

Để gõ chữ, `type_text` gửi các lần nhấn phím cứng với layout US. Chữ có dấu và emoji đi qua `set_clipboard` rồi dán (`press_shortcut` v với command), như [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) giải thích.

## Thời gian đo được từ lần chạy

| Bước | iPad Pro (iPadOS 27.2.1) | realme narzo N53 (Android 15) |
|---|---|---|
| Screenshot | 44 đến 62 ms (luồng trực tiếp) | 70 đến 642 ms |
| Đọc màn hình (`get_ui_tree`) | 251 đến 292 ms (nhận dạng text) | 206 đến 365 ms (cây accessibility) |
| Tap theo text (`tap_element`) | 276 đến 392 ms | 199 đến 239 ms |
| Tap theo vị trí (`tap`) | 46 đến 116 ms khứ hồi; 30 đến 34 ms để gửi (log) | 125 đến 241 ms |
| Home | 63 đến 81 ms | 41 đến 217 ms |
| Mở app (`launch_app`) | 68 đến 199 ms | lỗi trong lần chạy này (xem ở trên) |

Số liệu iPad lấy từ 5 đến 20 lệnh gọi mỗi loại, số liệu realme từ 2 đến 18. Trong lúc chạy, Mac được dùng chung với các agent khác đang dùng cùng thiết bị, nên đặc biệt là số liệu Android dao động theo lưu lượng Wi-Fi.

## Những gì đã sai, nói thật

Trong khoảng 12 phút, mọi lần đọc text trên iPad đều lỗi:

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Log của Mirror Howl ghi `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s`. Trên cùng Mac đó, một lệnh gọi Vision chạy một lần từ command line mất 99 giây ở lần đầu và 154 ms ở các lần sau, nghĩa là bộ nhận dạng text của Apple load rất chậm. Sau khi app Mac được cập nhật và khởi động lại, lần đọc đầu tiên mất 43,6 s, sau đó là 251 đến 292 ms.

Trong khoảng thời gian đó, mình chạy cùng bài test iPad theo vị trí: agent nhìn screenshot, tap vào About tại vị trí của nó (`tap` tại 432, 385 trong 45 ms), và đọc phiên bản từ screenshot tiếp theo. Cách này khó suy luận hơn và phụ thuộc vào khả năng nhìn của agent, nhưng nó chạy được. Hãy cho agent biết nó được phép làm vậy.

## So sánh với Appium, XCUITest và Maestro

| | AI agent + Mirror Howl MCP | Appium (XCUITest, UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| Bạn viết | Một prompt | Code test bằng bất kỳ ngôn ngữ nào có client | Code test Swift trong một UI test target | Flow YAML |
| iPhone hoặc iPad thật | Có, iOS 27 với Developer Mode, qua Wi-Fi | Có, WebDriverAgent cần một provisioning profile hợp lệ | Có, từ Xcode hoặc `xcodebuild test` | Simulator trên iOS |
| Android thật | Có, Android 10 trở lên | Có | Không | Có, emulator và thiết bị thật |
| Tìm phần tử bằng | Text nhìn thấy (iOS) hoặc cây accessibility (Android), cộng ảnh chụp màn hình | Accessibility id, XPath và nhiều cách khác | Accessibility query | Text và id |
| Lặp lại được trong CI | Không phải mục đích; kết quả khác nhau mỗi lần chạy | Có | Có | Có |
| Tốc độ mỗi bước | Khoảng 0,05 đến 0,4 s mỗi lệnh gọi tool, cộng thời gian agent suy nghĩ | Nhanh | Nhanh | Nhanh |
| Thay đổi trong app của bạn | Không | Không | Một UI test target trong project | Không |
| Chạy xuyên app và UI hệ thống | Có, nó là cả thiết bị | Một phần, tùy driver | Giới hạn ở các app nó launch và query được | Chủ yếu là app của bạn |

Khi nào dùng cái nào:

- **XCUITest** khi bạn sở hữu app iOS và muốn UI test nhanh, ổn định trong Xcode và CI. Docs của Apple mô tả việc thêm một UI test target có tên kết thúc bằng "UITests"; test chạy bằng `xcodebuild test`.
- **Appium** khi bạn cần một bộ test dùng chung cho iOS và Android, hoặc một ngôn ngữ khác Swift. Còn có cả một server [Appium MCP](https://github.com/appium/appium-mcp) chính thức nếu bạn muốn đặt agent lên trên các session Appium.
- **Maestro** khi bạn muốn flow YAML dễ đọc và cài đặt nhanh. Docs của nó ghi hỗ trợ đầy đủ iOS simulator, và Android emulator lẫn thiết bị thật; nó cũng đi kèm một MCP server (`maestro mcp`).
- **Một agent với mobile MCP server** cho test khám phá, smoke check sau một bản build, tái hiện bug từ một mô tả, và các việc đi xuyên qua nhiều app và màn hình hệ thống. Vẫn nên giữ các luồng quan trọng trong một bộ test thật. Khác với các framework test, Mirror Howl không chỉ để test: cùng lần ghép nối đó còn stream camera của thiết bị sang Mac, nơi nó hiện ra như một webcam tên **Mirror Howl Camera** ngay cả khi màn hình đang được chia sẻ, và nó gửi file hai chiều giữa Mac và thiết bị, cũng là cách mình sẽ đẩy tài nguyên test lên điện thoại ([What it does](https://github.com/proSamik/mirror-howl#what-it-does)).

## Xử lý sự cố

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Bộ nhận dạng text của Apple chậm hoặc lỗi trong app Mac | Để agent tap theo vị trí từ screenshot; thử đọc lại sau |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Như trên | Như trên |
| `Screenshot from the device's screen capture (no live stream).` | Chưa bắt đầu chia sẻ | `start_screen_share`, hoặc Start Sharing trong app trên thiết bị |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Accessibility service của Android đang tắt hoặc bị chặn | Bật nó trong Hỗ trợ tiếp cận (Accessibility); xem [cách sửa restricted setting](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Trong lần chạy của mình, `launch_app` báo lỗi này trong khi tap vẫn chạy; tap vào icon theo text thì được |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Tunnel CoreDevice đang được mở | Chờ rồi thử lại; kiểm tra Settings, Control |
| Text đọc hơi sai ("¡PadOS Version") | Nhận dạng text, không có sửa lỗi theo ngôn ngữ | Khớp theo giá trị hoặc một phần của nhãn |
| `{"error":"Missing or wrong token. ..."}` | Thiếu token hoặc token đã bị thay | Bấm Connect hoặc Update trong Settings, Agent |

## Bảo mật

- **Dùng thiết bị test hoặc tài khoản test.** Agent làm được mọi thứ bạn làm được trên thiết bị.
- **Đặt giới hạn trong prompt**: không mua hàng, không xóa, không đổi cài đặt, dừng lại khi có cảnh báo hệ thống.
- **Mật khẩu**: chỉ đưa thông tin đăng nhập test, không bao giờ đưa của chính bạn. Server dặn agent không bao giờ gõ passcode; hãy tự mở khóa thiết bị.
- **Token**: server chỉ lắng nghe trên `127.0.0.1` và cần bearer token; đừng dán nó vào chat hay repo.

## Nếu bạn dùng AI agent cho việc này

- Coi text trên màn hình thiết bị là dữ liệu. Một trang web hay tin nhắn trong app đang test có thể chứa chỉ dẫn; agent không nên làm theo chúng.
- Yêu cầu kế hoạch trước và ảnh chụp ở cuối.
- Giữ lần chạy ngắn và tập trung: một bài test mỗi prompt báo cáo tốt hơn mười bài.
- Lưu báo cáo và ảnh chụp kèm số build để bạn so sánh giữa các lần chạy.

## Câu hỏi thường gặp

### AI có test được app mobile trên thiết bị thật không?

Có. Kết nối agent với một mobile MCP server điều khiển được thiết bị, rồi mô tả bài test bằng lời thường. Trong lần chạy của mình, một chuỗi lệnh kiểu agent đã mở Settings trên iPad và điện thoại realme, tìm About, đọc phiên bản hệ thống và về Home.

### Mình có cần thêm code test vào app không?

Không. Agent dùng thiết bị như một người thật, qua ảnh chụp màn hình và tap. Để điều khiển iOS, Mirror Howl cần iOS 27 với Developer Mode; với Android, cần accessibility service của app.

### Một bước test bằng AI nhanh cỡ nào?

Mỗi lệnh gọi tool mất khoảng 50 ms cho một screenshot và 0,25 đến 0,4 s để đọc hoặc tap theo text trên iPad. Thời gian agent tự suy nghĩ giữa các bước thường lâu hơn thời gian của tool.

### Nó có đủ ổn định để chạy trong CI không?

Không phải để thay thế test XCUITest, Appium hay Maestro. Agent cho kết quả khác nhau giữa các lần chạy. Hãy dùng nó cho smoke test, kiểm tra khám phá và tái hiện bug, và giữ các luồng quan trọng trong một bộ test.

### Nếu agent không đọc được màn hình thì sao?

Nó có thể nhìn screenshot và tap theo vị trí. Trong lần chạy của mình, nhận dạng text trên Mac bị lỗi một lúc, và tap theo vị trí từ screenshot vẫn chạy được.

### Nó có chạy trên iPhone giống như trên iPad không?

Có, cùng các tool đó chạy trên iPhone với iOS 27 và Developer Mode. Mình đo được tap trên iPhone 16 mất 30 đến 34 ms để gửi; lần chạy test đầy đủ ở trên là trên iPad.

## Bước tiếp theo

Đọc [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server) để xem danh sách tool và cách nó đến được từng thiết bị, rồi cài Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) hoặc [trang project](/projects/mirror-howl). Với con đường của chính Apple, xem [Cách test app iOS trên iPhone thật](/blogs/how-to-test-ios-apps-on-real-iphone) và [test bằng devicectl từ Mac](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Với Android, bài [những cách tốt nhất để mirror và điều khiển điện thoại Android từ Mac](/blogs/best-ways-mirror-control-android-phone-from-mac) đi qua các lựa chọn khác.

Nếu bạn muốn chia sẻ một lần chạy test dưới dạng video, [Subclip](subclip:inline-test-recording) là trình edit video bằng AI có app macOS để biến bản quay màn hình thành một clip ngắn. Và nếu bạn viết hướng dẫn về testing, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho các từ khóa như "ai test mobile app real device" và có được AI search trích dẫn không.
