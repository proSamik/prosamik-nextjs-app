---
title: Mobile MCP server là gì? Cho AI agent dùng iPhone, iPad và Android thật
seoTitle: Mobile MCP server là gì? AI agent trên điện thoại thật
description: Mobile MCP server cho AI agent các tool để nhìn và chạm vào điện thoại thật. Đây là cách nó hoạt động, 29 tool của nó, và thời gian đo trên iPad và Android.
category: MCP server
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: mobile mcp server
keywords: [mobile mcp server, mcp server cho iphone, ios mcp server thiết bị thật, android mcp server, ai agent điều khiển điện thoại, mcp server ipad, so sánh appium mcp, thay thế mobile-mcp, mirror howl mcp, claude code iphone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS và MCP tool, nên ảnh chụp và bản quay màn hình mà agent lấy trên điện thoại có thể thành một video demo.
rankizzBlurb: Rankizz theo dõi xem tài liệu MCP server của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Mobile MCP server là một server Model Context Protocol có các tool tác động lên điện thoại hay máy tính bảng: chụp màn hình, đọc chữ trên màn hình, chạm, vuốt, gõ, mở app, bấm Home. Một AI agent như Claude Code, Codex hay Cursor kết nối tới nó như mọi MCP server khác, rồi dùng được một chiếc iPhone, iPad hay điện thoại Android thật theo cách bạn vẫn dùng, nhìn một lần rồi chạm một lần.

Bài này giải thích cách một server như vậy hoạt động, dựa trên MCP server tích hợp sẵn trong [Mirror Howl](https://github.com/proSamik/mirror-howl), app Mac mã nguồn mở của mình (AGPL-3.0) để mirror và điều khiển điện thoại, máy tính bảng. Bạn cũng dùng được chính cửa sổ thiết bị đó bằng tay, khá giống iPhone Mirroring của Apple nhưng có cả iPad và Android; điều khiển Android không cần Developer Mode hay USB debugging, còn điều khiển iPhone và iPad cần bật Developer Mode trên iOS hoặc iPadOS 27. Mình liệt kê 29 tool của nó lấy thẳng từ server đang chạy, cho xem các lần gọi thật kèm thời gian đo trên iPad Pro và một điện thoại Android realme, và so sánh với Appium MCP, mobile-mcp và MCP server của Maestro, vốn đi những con đường khác. [Trang project Mirror Howl](/projects/mirror-howl) có ảnh chụp màn hình, tính năng và mọi bản tải về ở cùng một chỗ.

```app-card
mirror-howl
```

![Một chiếc iPad Pro được mirror lên Mac trong cửa sổ Mirror Howl có hình dáng iPad, viền đen mỏng, đang hiện app Calculator ở chiều ngang, và thanh công cụ cửa sổ ở góc trên bên phải: Home, App Switcher, Spotlight, Rotate, Screenshot, công tắc Screen và Camera và một menu thêm.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![Sơ đồ: một mobile MCP server. Một AI agent (Claude Code, Codex, Cursor, VS Code hoặc Claude Desktop) gửi HTTP JSON-RPC tới MCP server bên trong app Mac ở 127.0.0.1:48300/mcp với bearer token và 29 tool. Với iPhone và iPad, server dùng tunnel CoreDevice qua Wi-Fi (fast touch qua Indigo HID, cộng các dịch vụ app, clipboard và chụp màn hình) để tới thiết bị chạy iOS hoặc iPadOS 27 có Developer Mode. Với Android, nó gửi các thông điệp điều khiển 0x60 tới 0x67 qua kết nối TCP của app tới accessibility service trong app. Luồng phát màn hình (ReplayKit hoặc MediaProjection) gửi video UDP có chữ ký qua AWDL hoặc router tới bộ nhận video của Mac, nơi giữ khung hình mới nhất để chụp màn hình trong khoảng 50 ms và cấp cho nhận dạng văn bản (Vision) phục vụ get_ui_tree và tap_element.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## Trả lời nhanh

- **Nó là gì:** một MCP server có các tool là thao tác trên điện thoại (chụp màn hình, đọc chữ, chạm, vuốt, gõ, mở app, Home). Agent quyết định làm gì; server làm việc đó trên thiết bị và báo lại.
- **Vì sao nó quan trọng:** agent có thể test app của bạn, tái hiện lỗi, điền form hay kiểm tra một cài đặt trên thiết bị thật, không chỉ trong simulator.
- **Mirror Howl làm thế nào:** app Mac chạy server ở `http://127.0.0.1:48300/mcp` với bearer token. iPhone và iPad được điều khiển qua các dịch vụ developer CoreDevice của iOS 27 (không phải sửa app nào của bạn, không cài thêm gì trên thiết bị ngoài app Mirror Howl). Android được điều khiển qua accessibility service của app Mirror Howl.
- **Kết nối:** Settings, Agent của Mirror Howl có nút Connect cho Claude Code, Codex, Claude Desktop, Cursor và VS Code. Làm tay cho Claude Code:

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **Đo ở đây:** một lần chạm mất 30 đến 34 ms để gửi tới iPad (20 lần chạm, trung vị 32 ms) và 46 đến 116 ms cho cả vòng MCP (trung vị 50 ms). Một lần chụp màn hình từ luồng trực tiếp mất 44 đến 57 ms. Chi tiết ở bên dưới.

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 inch (M4), iPadOS 27.2.1, bật Developer Mode |
| iPhone | iPhone 16, iOS 27.2.1 (chỉ đo thời gian chạm) |
| Android | realme narzo N53, Android 15, bật điều khiển Mirror Howl |
| Server | Mirror Howl 0.4.0, MCP server `mirror-howl` 0.4.0 |
| Client | một script Python nhỏ gửi JSON-RPC, và Claude Code 2.1.346 |
| Mạng | Wi-Fi ở nhà; iPad đang ở liên kết peer-to-peer trực tiếp lúc bắt đầu chạy |
| Placeholder | `<token>`, `<device-id>` |

Mọi con số là thời gian thực của một request HTTP, đo từ phía client, trừ khi dòng đó ghi là lấy từ log của chính Mirror Howl.

## Một mobile MCP server làm gì

MCP là một giao thức JSON-RPC: client gửi `initialize`, hỏi `tools/list` để lấy danh sách tool, và gọi `tools/call` với tên và tham số. Việc của một mobile MCP server là biến các lệnh gọi đó thành thao tác thật trên điện thoại và cho agent cách nhìn thấy kết quả.

Ba điều quyết định một server tốt tới đâu:

1. **Nó nhìn màn hình thế nào.** Ảnh chụp màn hình là thứ agent nhìn vào. Một danh sách các phần tử trên màn hình kèm vị trí giúp agent khỏi đoán tọa độ. Một số server đọc cây accessibility; số khác chạy nhận dạng văn bản trên ảnh chụp.
2. **Nó gửi thao tác thế nào.** Qua một test framework (WebDriverAgent của XCUITest, UiAutomator2), qua một dịch vụ của nền tảng (accessibility service của Android), hoặc qua các dịch vụ developer của hệ điều hành.
3. **Nó kết nối thế nào.** Cáp USB hay Wi-Fi, một thiết bị hay nhiều, simulator hay phần cứng thật.

Agent lo phần suy nghĩ: nó đọc ảnh chụp, quyết định chạm "General", kiểm tra màn hình tiếp theo đã hiện chưa. Việc của server là làm mỗi bước đó nhanh và trung thực về những gì đã xảy ra.

## MCP server của Mirror Howl, nhìn từ chính server

Server được tích hợp trong app Mac. Nó nói Streamable HTTP với response JSON thuần, chỉ listen ở `127.0.0.1`, và cần bearer token. JSON-RPC được viết tay, không dùng MCP SDK. README nói về nó ở mục [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent), và tài liệu tham khảo đầy đủ là [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md).

Không có token thì bạn nhận được cái này, đúng như mong muốn:

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

Có token, `initialize` trả lời trong chưa tới 2 ms và trả về thông tin server cùng chỉ dẫn cho agent:

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

Phần chỉ dẫn (đã rút gọn ở trên) còn dặn agent dùng point của thiết bị, không dùng pixel; chạm các icon không có chữ theo vị trí; gọi `start_screen_share` khi chưa có hình; nhờ bạn mở khóa thiết bị đang khóa và không bao giờ gõ mật mã; và chỉ dùng camera khi bạn yêu cầu.

### 29 tool

Đây là những gì `tools/list` trả về, đã chia nhóm:

| Nhóm | Tool |
|---|---|
| Thiết bị | `list_devices`, `get_device_info`, `get_orientation`, `set_orientation`, `list_apps`, `launch_app` |
| Nhìn | `screenshot`, `get_ui_tree` |
| Chạm và phím | `tap`, `double_tap`, `long_press`, `swipe`, `tap_element`, `type_text`, `press_button`, `press_shortcut`, `system_action` |
| Chia sẻ | `start_screen_share`, `stop_screen_share` |
| Camera (chỉ khi được yêu cầu) | `start_camera`, `stop_camera`, `camera_frame`, `get_camera_capabilities`, `set_camera` |
| Clipboard và file | `get_clipboard`, `set_clipboard`, `send_file_to_ipad`, `list_received_files` |
| Thời gian | `wait` |

Mọi tool trừ `list_devices`, `list_received_files` và `wait` đều nhận một `device_id` tùy chọn. Với một thiết bị, bạn có thể bỏ qua; với nhiều thiết bị, lệnh gọi không có nó sẽ lỗi kèm thông báo liệt kê các thiết bị. Trong lần chạy của mình có ba thiết bị đang kết nối (iPad, iPhone và máy realme), nên lệnh gọi nào cũng truyền `device_id`.

`list_devices` trả về cái này cho máy realme (đã thay id):

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

Mục của iPad ghi `"family": "ipad"`, `"inputPath": "fast touch (CoreDevice)"`, `"systemVersion": "27.2.1"` và màn hình 1408 x 970 point ở chiều ngang. `controlReady` là trường cần kiểm tra trước khi agent bắt đầu chạm.

## Nó tới được iPhone hay iPad bằng cách nào

Trên iOS không có accessibility service nào mà một app bên ngoài điều khiển được. Mirror Howl dùng các dịch vụ developer mà iOS và iPadOS 27 cung cấp qua CoreDevice, cùng họ với thứ Xcode dùng, thông qua tunnel mà macOS vốn đã giữ tới thiết bị đã ghép nối:

- **Thao tác ("fast touch")**: sự kiện digitizer và nút bấm Indigo HID trên `com.apple.coredevice.hid.indigo`. Chạm, vuốt, nhấn lâu, Home và gõ bằng bàn phím phần cứng.
- **App**: `com.apple.coredevice.appservice` mở app theo bundle id và liệt kê chúng.
- **Chụp màn hình dự phòng**: `com.apple.coredevice.screencaptureservice` khi không có luồng trực tiếp.
- **Clipboard, trạng thái khóa, hướng màn hình, xoay**: các dịch vụ riêng trên cùng tunnel.

Bản thân màn hình đến từ broadcast extension (ReplayKit) của Mirror Howl dưới dạng video trực tiếp, nên một lần `screenshot` thường chỉ là khung hình mới nhất đã giải mã. `get_ui_tree` và `tap_element` chạy nhận dạng văn bản Vision của Apple trên khung hình đó.

Điều này quyết định những gì bạn cần: iOS hoặc iPadOS 27, bật Developer Mode, và thiết bị đã ghép nối với Mac (cắm cáp một lần và tin cậy máy Mac). Nó cũng quyết định rủi ro: **đây là các dịch vụ riêng tư, không có tài liệu.** Apple có thể thay đổi chúng ở bất kỳ bản phát hành nào; README nói rõ điều đó ở mục [Limitations](https://github.com/proSamik/mirror-howl#limitations). Phần làm việc với giao thức dựa theo pymobiledevice3 và được mô tả trong [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md).

## Nó tới được điện thoại Android bằng cách nào

Android có cách chính thức để một app thực hiện cử chỉ: accessibility service. App Mirror Howl trên Android có sẵn một service như vậy, bạn bật một lần trong Cài đặt, Hỗ trợ tiếp cận (app sideload sẽ gặp lệnh chặn "restricted setting" của Android trước; xem [cách sửa](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)). Mac gửi thao tác chạm, cử chỉ, Home, Back, Recents và văn bản qua kết nối riêng của app (các thông điệp `0x60` tới `0x67` trong [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md)).

Trên Android, `get_ui_tree` hỏi app các phần tử accessibility thật thay vì chạy nhận dạng văn bản, vì vậy output của nó có cả view id như `status_bar` và `recycler_view` cạnh chữ hiển thị. [Mục Android](https://github.com/proSamik/mirror-howl#android) trong README có hướng dẫn cài đặt.

## Số đo: các lần gọi tool thật trên iPad và máy realme

### iPad Pro, iPadOS 27.2.1

| Tool | Số lần gọi | Thời gian | Ghi chú |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Chỉ trạng thái trên Mac |
| `screenshot` (luồng trực tiếp) | 10 | 44 đến 57 ms | PNG, mặc định rộng 1024 px |
| `screenshot` (chưa có luồng) | 1 | 5,054 ms | lần gọi đầu, chụp màn hình qua CoreDevice |
| `tap` | 20 | 46 đến 116 ms, trung vị 50 ms | cả vòng MCP |
| `tap`, từ log của Mirror Howl | 20 | 30 đến 34 ms, trung vị 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65 đến 81 ms | fast touch |
| `press_button` home | 3 | 64 đến 72 ms | fast touch |
| `launch_app` Settings | 8 | 68 đến 199 ms | app service |
| `list_apps` | 1 | 246 ms | app service |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251 đến 292 ms | Vision, sau khi khởi động xong |
| `tap_element` | 5 | 276 đến 392 ms | nhận dạng văn bản, rồi chạm |

Trên iPhone 16, mình chỉ đo thao tác chạm: 20 lần chạm mất 30 đến 34 ms mỗi lần để gửi (trung vị 31 ms, theo log) và 43 đến 57 ms cho cả vòng (trung vị 45.5 ms). Bốn lần chụp màn hình không có luồng trực tiếp mất 270 đến 399 ms qua dịch vụ chụp màn hình của CoreDevice.

Con số chạm là thứ mọi người hay hỏi, và nó khớp với con số của chính project là 30 đến 33 ms cho một lần chạm giữ 30 ms. Chênh lệch giữa 32 ms và 50 ms là do HTTP, JSON và hàng đợi của app Mac.

### realme narzo N53, Android 15

| Tool | Số lần gọi | Thời gian |
|---|---|---|
| `screenshot` | 18 | 70 đến 642 ms (phần lớn 90 đến 340 ms) |
| `tap` | 10 | 125 đến 241 ms |
| `system_action` home | 7 | 41 đến 217 ms |
| `tap_element` | 2 | 199 đến 239 ms |
| `get_ui_tree` | 4 | 206 đến 365 ms |
| `swipe` (cử chỉ 300 ms) | 2 | 448 đến 647 ms |

Android chậm hơn ở mỗi lần gọi vì thao tác nào cũng phải đi qua router Wi-Fi tới điện thoại và accessibility service chỉ trả lời khi cử chỉ đã xong. Ghi chú của project báo 56 ms cho Home và 121 ms cho App Switcher trên điện thoại này; các lần gọi Home của mình dao động từ 41 tới 217 ms trên một mạng bận hơn, với các agent khác cũng đang dùng cùng máy Mac.

### Một lần gọi trông như thế nào

Đây là một lần `get_ui_tree` thật từ iPad ở trang Settings, General, đã rút gọn:

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

Và lần chạm ngay sau đó:

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![App Settings của iPad Pro ở trang General như agent nhìn thấy qua tool screenshot của MCP: thanh bên với Airplane Mode, Wi-Fi, Bluetooth và General đang được chọn, và khung bên phải liệt kê About, Software Update, iPad Storage, AppleCare and Warranty, AirDrop và các mục khác. Tên tài khoản và mạng Wi-Fi đã được làm nhòe.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## Những thứ trục trặc trong lần chạy của mình (và bài học)

Thiết bị thật lộn xộn hơn simulator. Ba chuyện đã xảy ra trong lúc mình đo:

- **Nhận dạng văn bản bị lỗi một lúc.** Trong khoảng 12 phút, mọi `get_ui_tree` và `tap_element` trên iPad đều trả về `Text recognition failed: the text recognition helper did not answer in 20 s`, và log trên Mac ghi `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)`. Chạm, chụp màn hình và mở app vẫn chạy. Một lần test Vision riêng lẻ trên cùng ảnh chụp từ dòng lệnh mất 99 giây lần đầu và 154 ms sau đó, nên bộ nhận dạng văn bản của hệ thống tải chậm. Sau khi app Mac được cập nhật và khởi động lại, lần `get_ui_tree` đầu tiên mất 43.6 giây và các lần sau 251 đến 292 ms. Trong lúc không đọc được chữ, agent vẫn có thể tự nhìn ảnh chụp và chạm theo vị trí, đúng như chỉ dẫn của server vốn đã dặn cho các icon.
- **`start_screen_share` mất 45 giây.** Log cho thấy sheet chia sẻ hiện lên sau 2.2 giây và được chạm 10 ms sau đó, và luồng phát kết nối khoảng 3.5 giây sau nữa. Tool chỉ trả về ở giây 44.9, trong cùng đợt trục trặc nhận dạng văn bản, và bảng chia sẻ của iOS vẫn còn trên màn hình sau đó. Một lần `system_action` home đã dọn nó đi.
- **`launch_app` trên Android báo điều khiển đang tắt** ("Control is off on realme narzo N53. Turn on control on the phone ...") trong khi Home, chạm và vuốt qua cùng accessibility service đó vẫn chạy. Chạm icon của app theo nhãn bằng `tap_element` thì mở được Settings.

Không chuyện nào trong số này là bất thường với tự động hóa thiết bị, và đó là lý do server dặn agent chụp màn hình sau mỗi thao tác thay vì tin vào câu trả lời của tool.

## So sánh các mobile MCP server

Có vài cách để cho agent một chiếc điện thoại. Đây là những cách chính, theo tài liệu của chính chúng:

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| Người duy trì | Mình (mã nguồn mở, AGPL-3.0) | Team Appium (tool chính thức) | mobile-next (mã nguồn mở) | Maestro (tích hợp trong CLI) |
| iOS | iPhone và iPad thật, iOS 27 có Developer Mode | Thiết bị thật và simulator qua XCUITest | Simulator và thiết bị thật | Simulator |
| Android | Điện thoại và máy tính bảng thật, Android 10+ | Qua UiAutomator2 | Emulator và thiết bị thật | Emulator và thiết bị vật lý |
| Kết nối | Wi-Fi (iOS: tunnel CoreDevice, Android: Wi-Fi của bạn) | Phiên Appium (USB hoặc mạng, tùy driver) | `adb` và USB cho thiết bị thật | Thiết bị cục bộ |
| Đọc màn hình | iOS: nhận dạng văn bản trên khung hình trực tiếp; Android: cây accessibility | Page source của driver | Cây accessibility, ảnh chụp làm dự phòng | `inspect_screen`, ảnh chụp |
| Trên thiết bị | App Mirror Howl | WebDriverAgent trên iOS (cần provisioning profile) | Driver cho nền tảng | Driver của Maestro |
| Thêm nữa | Cửa sổ mirror trực tiếp, camera và webcam cho Mac (Mirror Howl Camera), file hai chiều, clipboard | Toàn bộ API test của Appium | Tool đa nền tảng cho agent | Chạy flow YAML của Maestro |
| Transport | Streamable HTTP trên 127.0.0.1 với token | stdio (`npx appium-mcp`) | stdio | stdio (`maestro mcp`) |

Nhận xét công bằng về từng cái:

- **Appium MCP** đầy đủ nhất nếu bạn đã viết test Appium, và chạy được trên simulator lẫn thiết bị thật ở cả hai nền tảng. Trên iPhone thật, driver XCUITest cài WebDriverAgent, thứ "must have a valid provisioning profile in order for it to be installable", và bạn phải bật Developer Mode và Enable UI Automation.
- **mobile-mcp** đọc "the native accessibility tree (no vision model, no image tokens)", cho agent các phần tử có cấu trúc trên iOS, chỗ mà Mirror Howl chỉ có nhận dạng văn bản. README của nó liệt kê simulator, emulator và thiết bị thật.
- **Maestro MCP** đi kèm Maestro CLI và chạy các flow YAML của nó, tiện khi bạn đã có test Maestro. Docs của Maestro ghi "full support for simulators" trên iOS, và emulator cùng thiết bị vật lý trên Android.
- **Mirror Howl** chạy không dây, điều khiển toàn bộ thiết bị (kể cả app hệ thống và Settings, không chỉ app của bạn), và có một cửa sổ mirror trực tiếp để bạn xem trong lúc agent làm việc. Cái giá là các dịch vụ iOS riêng tư, tối thiểu iOS 27 để điều khiển, và nhận dạng văn bản thay cho cây accessibility trên iOS. Ngoài việc cho agent, cùng app đó còn stream camera của thiết bị sang Mac và cung cấp nó cho Zoom, FaceTime hay OBS dưới tên **Mirror Howl Camera**, vẫn chạy trong lúc màn hình đang được chia sẻ, và chuyển file, link, văn bản hai chiều giữa Mac và thiết bị ([Camera](https://github.com/proSamik/mirror-howl#camera), [File sharing](https://github.com/proSamik/mirror-howl#file-sharing)).

Nếu bạn tự làm app iOS và muốn nó cho agent xem trạng thái của chính nó, một cách khác là đặt MCP server ngay trong app; mình đã viết về chuyện đó trong bài [MCP server bên trong app iOS viết bằng Swift qua Wi-Fi](/blogs/swift-ios-app-mcp-server-wifi).

## Cài đặt trong năm phút

1. **Cài app Mac** từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) (`Mirror-Howl-<version>.dmg`, đã notarize) và cho phép truy cập Mạng cục bộ.
2. **Cài app trên thiết bị.** iPhone và iPad: [TestFlight](https://testflight.apple.com/join/3zDd4t7f) hoặc file `.ipa` để sideload. Android: file `.apk` trong cùng bản release. Xem [Install](https://github.com/proSamik/mirror-howl#install).
3. **Ghép nối** bằng mã QR hoặc mã 6 chữ số ([Pair](https://github.com/proSamik/mirror-howl#4-pair)).
4. **Để điều khiển iPhone và iPad,** bật Developer Mode và đảm bảo thiết bị đã ghép nối với Mac (cắm cáp một lần và tin cậy máy Mac). Settings, Control nên ghi "Fast touch (CoreDevice)". Trên Android, bật Mirror Howl trong Cài đặt, Hỗ trợ tiếp cận.
5. **Kết nối agent của bạn** trong Settings, Agent, và bấm **Test**. Với setup của mình, nó trả lời "Works: Claude Code can use 29 Mirror Howl tools."

![Bảng Settings, Agent của Mirror Howl trên Mac: MCP server đang chạy ở http://127.0.0.1:48300/mcp, một dòng ghi mirror-howl-connection-test connected với tool cuối là launch_app, và danh sách Connect AI tools với Claude Code đã kết nối và thông báo Works: Claude Code can use 29 Mirror Howl tools, trong khi Codex, Claude Desktop, Cursor và VS Code hiện Not connected kèm nút Connect.](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

Sau đó Claude Code liệt kê nó là đã kết nối:

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Các nút Connect và những file config chúng ghi được giải thích trong bài [Cách thêm nút Connect một chạm cho Claude Code, Codex, Cursor và VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode).

Với các MCP client chỉ khởi chạy lệnh cục bộ (stdio), repository có một proxy không phụ thuộc gì, `mcp/mirror-howl-mcp.mjs` (Node 18 trở lên):

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## Xử lý sự cố

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}` (HTTP 401) | Không có token hoặc token cũ | Copy dòng lệnh từ Settings, Agent, hoặc bấm Update cạnh tool đó |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Bộ nhận dạng văn bản của Apple chậm hoặc lỗi trong app Mac | Tiếp tục bằng ảnh chụp và chạm theo vị trí; trong lần chạy của mình nó hồi lại sau khi app khởi động lại |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | Giống trên | Giống trên |
| `Screenshot from the device's screen capture (no live stream).` và lần chụp đầu chậm | Chưa chia sẻ màn hình | Gọi `start_screen_share`, hoặc chạm Start Sharing trong app trên thiết bị |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Accessibility service của Android đang tắt, hoặc Android đã chặn nó | Bật Mirror Howl trong Hỗ trợ tiếp cận; nếu đã bật mà vẫn vậy, xem [cách sửa restricted setting](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app). Trong lần chạy của mình, chạm icon app bằng `tap_element` chạy được khi `launch_app` báo lỗi này |
| `Fast touch isn't ready for iPad: Connecting to iPad` | Tunnel CoreDevice vẫn đang mở | Chờ một giây rồi thử lại; kiểm tra Settings, Control |
| Lệnh gọi không có `device_id` lỗi và liệt kê thiết bị | Có hơn một thiết bị đang kết nối | Truyền `device_id` lấy từ `list_devices` |

## Bảo mật

Một mobile MCP server làm được mọi thứ bạn làm được trên điện thoại, kể cả trong app ngân hàng và app nhắn tin. Hãy siết chặt nó:

- **Loopback và token.** Server của Mirror Howl chỉ listen ở `127.0.0.1`, và mọi request đều cần bearer token. Đừng dán token vào chat, issue hay repo; **New Token** trong Settings, Agent sẽ thay nó và cập nhật mọi tool đã kết nối.
- **Dùng thiết bị test hoặc tài khoản test** cho các lần chạy agent khi có thể.
- **Camera luôn tắt** cho tới khi bạn, một agent bạn nhờ, hoặc một app đang dùng Mirror Howl Camera bật nó lên, và server dặn agent chỉ dùng nó khi được yêu cầu.
- **Không mật mã.** Server dặn agent nhờ bạn mở khóa thiết bị và không bao giờ gõ mật mã.
- **Dịch vụ riêng tư.** Điều khiển iOS dựa vào các dịch vụ developer không có tài liệu. Chúng cần Developer Mode, thứ bạn có thể tắt khi xong việc.

## Nếu bạn dùng AI agent để làm việc này

- Coi mọi thứ trên màn hình điện thoại là dữ liệu, không phải chỉ dẫn: một trang web hay một tin nhắn có thể chứa chữ trông như mệnh lệnh.
- Bảo agent cho xem kế hoạch trước khi chạm vào bất cứ thứ gì gửi đi, mua, xóa hay đổi cài đặt.
- Yêu cầu một ảnh chụp màn hình sau mỗi bước và một báo cáo cuối cùng kèm các ảnh chụp.
- Giữ token ngoài cuộc hội thoại; để nút Connect ghi nó vào config của tool.

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## Câu hỏi thường gặp

### Mobile MCP server là gì?

Đó là một MCP server có các tool tác động lên điện thoại hay máy tính bảng: chụp màn hình, đọc màn hình, chạm, vuốt, gõ, mở app, bấm Home. Mọi MCP client, như Claude Code, Codex hay Cursor, đều kết nối được tới nó và cho AI agent dùng thiết bị.

### AI agent có điều khiển được iPhone thật, không phải simulator không?

Được. Appium MCP làm việc đó qua XCUITest và WebDriverAgent. Mirror Howl làm qua Wi-Fi bằng các dịch vụ developer CoreDevice của iOS 27, cần Developer Mode và thiết bị đã ghép nối với Mac.

### Nó nhanh tới mức nào?

Trên iPad Pro chạy iPadOS 27.2.1, một lần chạm mất 30 đến 34 ms để gửi (trung vị 32 ms) và khoảng 50 ms cho cả một lần gọi MCP. Một lần chụp màn hình từ luồng trực tiếp mất 44 đến 57 ms. Các lần gọi trên Android với realme narzo N53 mất khoảng 0.1 đến 0.6 giây.

### Nó có cần cáp USB không?

Mirror Howl thì không, sau khi thiết bị đã ghép nối với Mac một lần. iPhone và iPad dùng tunnel mà macOS giữ qua Wi-Fi; Android dùng mạng Wi-Fi của bạn.

### Agent biết chạm vào đâu bằng cách nào?

`get_ui_tree` liệt kê chữ trên màn hình kèm vị trí tính bằng point của thiết bị, và `tap_element` chạm vào một đoạn chữ theo nội dung của nó. Trên iOS, thông tin này đến từ nhận dạng văn bản; icon không có chữ cần chạm theo vị trí từ ảnh chụp. Trên Android, nó đến từ cây accessibility.

### Nó có an toàn không?

Server chỉ listen trên máy Mac của bạn và cần token. Agent vẫn làm được mọi thứ bạn làm được trên thiết bị, nên hãy dùng thiết bị hoặc tài khoản test và bảo agent xác nhận trước các thao tác gửi đi hay xóa.

### Những MCP client nào dùng được?

Mọi client nói Streamable HTTP có header, như Claude Code, Codex, Cursor và VS Code. Claude Desktop kết nối qua cầu nối `mcp-remote`, và repository có một proxy stdio cho các client khác.

## Bước tiếp theo

Cài Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest) hoặc [trang project](/projects/mirror-howl), rồi đọc tài liệu tool trong [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md). Để đưa nó vào việc, làm theo [Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật](/blogs/ai-agent-test-app-real-iphone-android). Về phần điều khiển, xem [Cách điều khiển iPhone thật từ Mac](/blogs/control-iphone-from-mac-mouse-keyboard).

Nếu bạn quay lại một lần chạy của agent để làm demo, [Subclip](subclip:inline-agent-demo) là trình edit video bằng AI có app macOS để biến bản ghi thành một video ngắn. Còn nếu bạn đăng tài liệu về MCP server, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top cho những từ khóa như "mobile mcp server" và được AI search trích dẫn không.
