---
title: Cách gửi file giữa Mac và iPhone hoặc Android bằng AI agent (MCP)
seoTitle: Cách gửi file sang iPhone hoặc Android bằng AI agent (MCP)
description: Cho Claude Code, Codex hay Cursor gửi file từ Mac sang iPhone, iPad hoặc điện thoại Android và lấy file về qua một MCP server, kèm thời gian đo thật.
category: MCP server
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: mcp gửi file sang iphone
keywords: [mcp gửi file sang iphone, ai agent chuyển file android, claude code gửi file sang iphone, gửi file sang android bằng ai agent, mcp chuyển file mac iphone, codex gửi file sang điện thoại, ai agent lấy file từ điện thoại, gửi file sang ipad từ terminal mac, mirror howl mcp files, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip là trình edit video bằng AI có app macOS và MCP tool, nên ảnh chụp và bản ghi mà agent lấy từ điện thoại có thể thành một video demo ngắn.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn cho developer của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Một AI agent như Claude Code, Codex hay Cursor có thể gửi file từ Mac sang iPhone, iPad hay điện thoại Android, và tìm các file mà những thiết bị đó gửi về, nếu nó có một MCP server với các tool cho file. Bài này dùng server tích hợp sẵn trong [Mirror Howl](https://github.com/proSamik/mirror-howl) ([trang project](/projects/mirror-howl)): hai tool, `send_file_to_ipad` (từ Mac sang bất kỳ thiết bị nào đã ghép nối) và `list_received_files` (những gì các thiết bị đã gửi sang Mac), qua mạng nội bộ của bạn, không đám mây, không tài khoản.

Mirror Howl là app mã nguồn mở của chính mình (AGPL-3.0). Mình viết nó để mirror và điều khiển điện thoại, máy tính bảng từ Mac, và chia sẻ file mọc ra từ đó. Mọi thứ bên dưới được chạy hôm nay trên chính các thiết bị của mình: một bài test kiểu agent thật qua MCP server với các reply JSON thật, thời gian và checksum, cộng số liệu giữa các thiết bị với nhau trong cùng ngày.

```app-card
mirror-howl
```

![App Mirror Howl trên iPad Pro, chiều ngang: máy Mac đã ghép nối ở trên cùng, tên đã làm nhòe, ghi Paired, connected, có nút Forget; Screen với Stop Sharing; Camera với công tắc Send camera to the Mac đang tắt và Front, Back; và mục Files đang mở, với Send to (máy Mac, đã làm nhòe), các nút Send Files hoặc Photos, công tắc Save received photos and videos to Photos, dòng trạng thái Received mh-agent-test-1MB 2.bin, và ba file một agent đã gửi từ Mac: mh-agent-test-1MB 2.bin, mh-agent-test-20MB.bin và mh-agent-test-1MB.bin.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## Trả lời nhanh

- **Cài và ghép nối:** app Mirror Howl trên Mac và app trên thiết bị (TestFlight hoặc IPA cho iPhone và iPad, APK cho Android) từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), rồi ghép nối bằng mã 6 chữ số. Xem [Install](https://github.com/proSamik/mirror-howl#install).
- **Kết nối agent:** Settings, Agent của Mirror Howl có nút **Connect** cho Claude Code, Codex, Claude Desktop, Cursor và VS Code ([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent)). Server chạy ở `http://127.0.0.1:48300/mcp` với bearer token.
- **Mac sang thiết bị:** agent gọi `send_file_to_ipad` với một `path` trên Mac (tới 2 GB), hoặc `name` cộng `content_base64` cho file nhỏ được tạo ra (tới 20 MB). Dù có tên như vậy, nó chạy cả với iPhone và Android. Truyền `device_id` lấy từ `list_devices` khi có hơn một thiết bị đang kết nối.
- **Thiết bị sang Mac:** trên thiết bị, dùng **Chia sẻ, Mirror Howl** hoặc Files và Photos trong app. Agent gọi `list_received_files` để xem những gì đã tới `~/Downloads/Mirror Howl`, kèm ai đã gửi.
- **File nằm ở đâu:** iPhone và iPad: app Tệp, Trên iPhone hoặc Trên iPad, Mirror Howl, Received. Android: Downloads, Mirror Howl. Mac: `~/Downloads/Mirror Howl`.
- **Đo hôm nay:** 20 MiB từ Mac sang iPad trong 1.65 giây, Mac sang realme trong 10.4 giây, realme sang Mac khoảng 11.8 giây, tất cả đều khớp checksum SHA-256.

![Sơ đồ: AI agent chuyển file bằng MCP server của Mirror Howl thế nào. AI agent (Claude Code, Codex, Cursor, VS Code) gọi send_file_to_ipad và list_received_files trên MCP server của app Mirror Howl trên Mac ở 127.0.0.1:48300/mcp với bearer token. App Mac nói chuyện với iPhone hay iPad qua Wi-Fi peer-to-peer, nơi file nằm trong app Tệp dưới On My iPad, Mirror Howl, Received, và với điện thoại Android qua Wi-Fi ở nhà, nơi file nằm trong Downloads, Mirror Howl và danh sách Received của app. File các thiết bị gửi được lưu trên Mac ở ~/Downloads/Mirror Howl. Đo qua MCP server với 20 MiB dữ liệu ngẫu nhiên và checksum khớp nhau: Mac sang iPad 1.65 giây, Mac sang realme 10.4 giây, realme sang Mac khoảng 11.8 giây.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## Mình test trên cấu hình nào

| Mục | Giá trị |
|---|---|
| Mac | MacBook Air (Mac14,2), macOS 27.2.1 |
| iPad | iPad Pro 11 inch (M4), iPadOS 27.2.1, Mirror Howl đang mở và chia sẻ màn hình |
| Android | realme narzo N53 (RMX3761), Android 15, trên Wi-Fi 2.4 GHz |
| Mirror Howl | App Mac 0.4.0, app Android 0.4.0 (versionCode 4), MCP server `mirror-howl` 0.4.0 |
| Agent client | Claude Code 2.1.346 (kết nối bằng nút Connect), và một script Python ngắn gửi cùng các lệnh JSON-RPC để bấm giờ từng lần gọi |
| File test | 1 MiB và 20 MiB từ `/dev/urandom`, một ghi chú văn bản 27 byte; tất cả đã xóa sau đó trên Mac, iPad và điện thoại |
| Placeholder | `<token>`, `<device-id>`, `<user>`, `<phone-ip>`, `<port>` |

Thời gian là thời gian thực của một request MCP, đo từ phía client. Số liệu giữa các thiết bị lấy từ một lần chạy riêng sớm hơn trong cùng ngày với file 50 MB.

## Các tool cho file làm gì

MCP server của Mirror Howl hiện có 31 tool (`tools/list` trả về chúng trong 17 ms). Hai trong số đó dành cho file. Đây là những gì server nói về chúng, lấy thẳng từ `tools/list`:

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

Tài liệu tham khảo đầy đủ là [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools). Vài chi tiết trong đó quan trọng với agent:

- `send_file_to_ipad` "works for iPhone too", và thực tế cả với Android. `path` phải là file mà app Mac đọc được.
- `list_received_files` không nhận `device_id`: nó liệt kê file từ mọi thiết bị, mới nhất trước, kèm `from` (tên thiết bị) và `deviceId` khi biết.
- File mà một người chia sẻ từ thiết bị bằng **Chia sẻ, Mirror Howl** (Ảnh, Tệp, bất kỳ app nào) đi vào qua kết nối riêng của share extension và hiện trong `list_received_files` như các file khác.
- Không có tool "kéo file từ điện thoại". Để lấy file khỏi thiết bị, phải có ai đó chia sẻ nó từ thiết bị: bạn, hoặc chính agent bằng cách điều khiển màn hình thiết bị với các tool chạm và vuốt mà Mirror Howl cũng có.

29 tool còn lại (chụp màn hình, chạm, gõ, app, clipboard, camera, ghi hình) có trong bài [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server).

## Bước 1: Cài Mirror Howl và ghép nối thiết bị

1. Tải `Mirror-Howl-<version>.dmg` từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), mở ra và chuyển app vào Applications.
2. Trên iPhone hay iPad, tham gia bản beta TestFlight có link trong README, hoặc sideload file IPA. Trên Android, cài file APK từ cùng bản release.
3. Trên Mac, bấm **Pair New Device**, và trên thiết bị quét mã QR hoặc gõ mã 6 chữ số.

Gửi file chạy được mà không cần Developer Mode trên iPhone và iPad, và không cần accessibility service trên Android. Những thứ đó chỉ cần để điều khiển thiết bị từ Mac ([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad)). Chuyển file cũng không cần chia sẻ màn hình: máy realme ở trạng thái `"screenStreaming": false` trong mọi lần gửi của bài test này.

**Nếu bạn không thấy thiết bị trên Mac:** cả hai phải cùng mạng, và app Mac cần quyền truy cập Mạng cục bộ (Cài đặt hệ thống, Quyền riêng tư & Bảo mật, Mạng cục bộ).

## Bước 2: Kết nối agent với MCP server

Trong app Mac, mở Settings (Command-phẩy), Agent, và bấm **Connect** cạnh công cụ của bạn. Với Claude Code, nó chạy chính CLI của Claude Code; với Codex, nó thêm một bảng vào `~/.codex/config.toml`; với Cursor, nó ghi `~/.cursor/mcp.json`. Nó giữ nguyên các server khác của bạn và lưu một bản sao lưu cạnh file. **Test** thực hiện một lần bắt tay MCP thật.

Làm tay cho Claude Code (copy token từ bảng Agent; đừng dán nó vào chat):

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Kiểm tra:

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Để xem nút Connect ghi config của từng công cụ ra sao, đọc [Cách thêm nút Connect một chạm cho Claude Code, Codex, Cursor và VS Code](/blogs/add-mcp-server-cursor-claude-code-codex-vscode). Không có token, server trả lời HTTP 401 với `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).`

## Bước 3: Tìm device id

Khi có hơn một thiết bị đang kết nối, mỗi lần gửi file cần một `device_id`. `list_devices` trả lời trong 19 ms với cả hai thiết bị (đã thay id, rút gọn các trường khác):

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected` (trường này có tên như vậy với mọi loại thiết bị) cho biết kết nối riêng của app trên thiết bị có đang chạy không. Ở đây nó là `false` với iPad dù màn hình của nó đang được stream. Không sao: `send_file_to_ipad` sẽ mở app nếu nó chưa kết nối.

## Bước 4: Gửi file từ Mac sang iPad và điện thoại

### Các file test

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

Dữ liệu ngẫu nhiên không nén được, nên mạng không thể đi đường tắt. Mình đặt tên file là `mh-agent-test-...` vì các hook dọn dẹp test của Mirror Howl nhận ra tiền tố đó ([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices)).

### Các lệnh gọi

Đây là lệnh `tools/call` mà agent gửi:

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

iPad trả lời sau 958 ms:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

Cùng file đó sang máy realme mất 1,177 ms:

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

Reply dùng câu chữ của iPhone cho cả Android. Trên điện thoại, file nằm trong `Download/Mirror Howl`, như bước kiểm tra tiếp theo cho thấy.

### Toàn bộ thời gian

| Lệnh gọi | Đích | Dung lượng | Thời gian | Tốc độ |
|---|---|---|---|---|
| `send_file_to_ipad` (path), app chưa kết nối | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad` (path), app đã kết nối | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad` (path) | iPad | 20 MiB | 1,650 ms | 12.1 MiB/s, khoảng 100 Mbit/s |
| `send_file_to_ipad` (path) | realme | 1 MiB | 1,177 ms | |
| `send_file_to_ipad` (path) | realme | 20 MiB | 10,388 ms | 1.9 MiB/s, khoảng 16 Mbit/s |
| `send_file_to_ipad` (`content_base64`) | realme | 27 byte | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

Lệnh gọi trả về khi thiết bị đã lưu xong file, nên đây là thời gian đầu cuối. iPad nhanh vì Mirror Howl tới iPhone và iPad qua liên kết Wi-Fi peer-to-peer trực tiếp khi có thể ([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router)). Máy realme dùng Wi-Fi 4 băng tần 2.4 GHz qua router, và 16 Mbit/s của nó khớp với bài test 200 MiB trong [Những cách tốt nhất để gửi file giữa Android và Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) (104.6 giây, cũng khoảng 16 Mbit/s).

Gửi cùng một tên hai lần sẽ không ghi đè: lần gửi 1 MiB thứ hai sang iPad được lưu thành `mh-agent-test-1MB 2.bin`, và reply có nói vậy ("as mh-agent-test-1MB 2.bin").

### Kiểm tra file tới nơi nguyên vẹn

Trên điện thoại, qua wireless debugging (không bắt buộc; Mirror Howl không cần adb):

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

Trên iPad, file nằm trong thư mục Documents của app, được app Tệp hiện thành On My iPad (Trên iPad), Mirror Howl, Received. Với `devicectl` của Xcode, bạn có thể liệt kê nó và copy một file về để kiểm tra:

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

Mọi checksum đều khớp với bản gốc. Và đây là những gì bạn thấy trên iPad, trong app Tệp:

![App Tệp trên iPad Pro ở chiều ngang, tại On My iPad, Mirror Howl, Received: ba file BIN mà một agent đã gửi từ Mac qua MCP server của Mirror Howl, mh-agent-test-...2.bin (1 MB, Today 14:15), mh-agent-test-1MB.bin (1 MB, Today 14:14) và mh-agent-test-...B.bin (21 MB, Today 14:15), với thanh bên hiện Recents, Shared, iCloud Drive, On My iPad, Recently Deleted và các thẻ.](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## Bước 5: Lấy file từ điện thoại bằng list_received_files

File tới Mac khi có ai đó chia sẻ chúng trên thiết bị: **Files, Send to Mac** trong app Mirror Howl, hoặc **Chia sẻ, Mirror Howl** từ Ảnh, Tệp, trình duyệt hay bất kỳ app nào. Mình gửi ngược file 20 MiB từ máy realme. Người dùng sẽ chạm Chia sẻ; mình dùng test hook của app qua adb để thời điểm bắt đầu được chính xác (`--es mirrorhowl.sendTo mac` bỏ qua danh sách Send to):

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

Cảnh báo đó vô hại: app đã mở sẵn và nhận lần chia sẻ. Sau đó agent gọi `list_received_files` định kỳ. Nó trả lời trong 2 ms (đã thay id và đường dẫn):

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

Hai điều agent nên biết về danh sách này:

- `receivedAt` ở định dạng reference date của Apple: số giây kể từ 1 tháng 1 năm 2001 UTC. Cộng 978,307,200 để ra Unix timestamp. Ở đây nó là 14:16:27.21 giờ địa phương; lần chia sẻ bắt đầu lúc 14:16:15.43, nên **20 MiB từ realme sang Mac mất khoảng 11.8 giây** (khoảng 14 Mbit/s).
- `from` có thể trống, như với ảnh chụp màn hình ở trên, và khi đó `deviceId` cũng không có. Đừng cho rằng mục nào cũng ghi tên bên gửi.

File trên Mac có cùng checksum:

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### Một client tối giản, nếu bạn muốn tự bấm giờ

Đây là khung của script mình đã dùng. Nó chỉ cần thư viện chuẩn của Python và đọc token từ biến môi trường, nên token không bao giờ nằm trong lịch sử shell của bạn:

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## Thiết bị sang thiết bị: qua Mac, hoặc trực tiếp khi Mac tắt

Các MCP tool chuyển file giữa Mac và một thiết bị. Các thiết bị cũng gửi được cho nhau, tiện khi agent đã đặt file lên một thiết bị và bạn muốn nó ở thiết bị khác. Trên thiết bị, **Chia sẻ, Mirror Howl** (hoặc Files và Photos trong app) mở danh sách **Send to** khi có nhiều nơi để gửi hơn là chỉ Mac. Mục [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) trong README mô tả điều này, còn [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) có giao thức.

![Sơ đồ: thiết bị sang thiết bị, qua Mac hoặc trực tiếp khi Mac tắt. Khung trái, app Mac đang chạy: máy realme (Android) và iPad đều kết nối tới Mac, Mac chuyển tiếp file mà không giữ bản nào, qua TCP thường với pairing token của từng thiết bị; đo với 50 MB, realme sang iPad 13.2 giây (khoảng 3.8 MB/s) và iPad sang realme 24 đến 29 giây (1.7 đến 2.0 MB/s). Khung phải, app Mac đã thoát: Mac bị làm mờ, đã trao secret từ trước, và máy realme cùng iPad (đang mở Mirror Howl) nói chuyện qua liên kết trực tiếp mã hóa bằng AES-256-GCM với secret riêng cho từng cặp, tìm thấy nhau bằng Bonjour và hiện thành realme (direct); đo với 50 MB, realme sang iPad 10.7 giây (khoảng 4.7 MB/s) và iPad sang realme 9.4 giây (khoảng 5.3 MB/s).](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Qua Mac

Khi app Mac đang chạy, Mac được chọn mặc định và các thiết bị khác đang kết nối được liệt kê bên dưới. Chọn một thiết bị và Mac sẽ chuyển file sang qua kết nối của thiết bị kia. Nó không lưu file, nên file được chuyển tiếp không có trong `list_received_files` của Mac. Bộ nhớ giữ ổn định: Mac ngừng đọc từ bên gửi khi có hơn 8 MB đang chờ gửi đi ([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac)).

Đo với file 50 MB, checksum khớp:

- **realme sang iPad:** 13.2 giây, khoảng 3.8 MB/s.
- **iPad sang realme:** 24 đến 29 giây, 1.7 đến 2.0 MB/s.

### Trực tiếp, khi Mac tắt

Khi đã thoát app Mac, Send to làm mờ Mac và liệt kê các thiết bị đã ghép nối nó tìm thấy trong mạng dưới dạng "realme (direct)". Hai thiết bị kết nối với nhau bằng một secret mà Mac đã trao cho chúng từ trước ([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly)). iPhone và iPad thậm chí tới được nhau qua Wi-Fi peer-to-peer mà không cần router.

Đo với file 50 MB và app Mac đã thoát, checksum khớp:

- **realme sang iPad:** 10.7 giây, khoảng 4.7 MB/s.
- **iPad sang realme:** 9.4 giây, khoảng 5.3 MB/s.

Đường trực tiếp nhanh hơn đường chuyển tiếp ở cả hai chiều, vì file chỉ đi qua Wi-Fi một lần thay vì hai.

Hai giới hạn: iPhone hay iPad chỉ nhận file trực tiếp khi Mirror Howl đang mở trên đó (iOS không cho app listen ở chế độ nền, nên Send to ghi "Open Mirror Howl on iPad to receive"), và hai thiết bị chỉ liên kết trực tiếp được sau khi mỗi thiết bị đã kết nối tới Mac ít nhất một lần kể từ khi thiết bị kia được ghép nối.

### Để so sánh, các bài test lớn hơn với Mac

Các bài test trước với 200 MiB dữ liệu ngẫu nhiên trên cùng máy realme dùng Wi-Fi 2.4 GHz: **Mac sang realme 104.6 giây (khoảng 16 Mbit/s)** và **realme sang Mac khoảng 74 giây (khoảng 23 Mbit/s)**. Giới hạn ở đó là Wi-Fi của điện thoại, không phải app.

## Link và văn bản, như AirDrop

Link và văn bản thuần đi theo cùng các đường như file. Chia sẻ một trang từ Safari hay Chrome, hoặc một đoạn văn bản từ app ghi chú, bằng **Chia sẻ, Mirror Howl**, rồi chọn đích trong Send to ([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text)).

| Bên nhận | Một link | Văn bản |
|---|---|---|
| Mac | Mở trong trình duyệt mặc định (công tắc Open Links trong Received Files tắt được việc này) và được liệt kê | Vào clipboard và được liệt kê |
| iPhone, iPad | Mở trong trình duyệt khi app đang ở trên cùng, và được liệt kê | Được liệt kê |
| Android | Được liệt kê; có thông báo khi app ở chế độ nền | Được liệt kê; có thông báo khi app ở chế độ nền |

Mỗi bên giữ 100 mục mới nhất trong danh sách Received với **Open** hoặc **Copy**. Không có MCP tool nào để gửi link sang thiết bị; với văn bản, agent có thể dùng `set_clipboard` trên thiết bị thay thế.

## Bảo mật

Agent có thể đặt file lên điện thoại của bạn thì đáng để suy nghĩ một chút. Những gì Mirror Howl làm, theo [Privacy](https://github.com/proSamik/mirror-howl#privacy) và [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md):

- **MCP server chỉ listen ở `127.0.0.1` và cần bearer token.** Không gì khác trong mạng của bạn gọi được `send_file_to_ipad`. **New Token** trong Settings, Agent thay token và cập nhật mọi công cụ đã kết nối.
- **Chỉ nhận thiết bị đã ghép nối.** Ghép nối dùng mã 6 chữ số dùng một lần và cấp cho thiết bị một token ngẫu nhiên dài.
- **Secret riêng cho từng cặp với liên kết trực tiếp.** Mac tạo một secret cho mỗi cặp thiết bị từ một master key ngẫu nhiên và token của cả hai thiết bị (HKDF-SHA256). Chỉ Mac tạo được nó, và ghép nối lại một trong hai thiết bị sẽ làm nó thay đổi.
- **Liên kết trực tiếp được mã hóa bằng AES-256-GCM.** Hai bên chứng minh đều biết secret (HMAC-SHA256 trên các nonce mới), rồi mọi frame được niêm phong bằng một key riêng cho mỗi chiều và một nonce đếm, nên một frame bị phát lại, bị rơi hay sai thứ tự sẽ đóng liên kết. Listener từ chối thiết bị lạ, cho tối đa 10 kết nối mỗi phút từ một địa chỉ, và chặn một địa chỉ trong 5 phút sau 3 lần bắt tay thất bại ([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener)).
- **Liên kết qua Mac không được mã hóa.** Chuyển từ Mac sang thiết bị và chuyển tiếp đều là TCP thường trên mạng nội bộ của bạn, xác thực bằng pairing token. Hãy dùng chúng trên mạng bạn tin tưởng ([Limitations](https://github.com/proSamik/mirror-howl#limitations)).
- **Thu hồi bằng Forget.** Forget trên Mac xóa thiết bị, và mọi thiết bị khác nhận danh sách mới ngay khi chúng kết nối. Giới hạn, được ghi rõ trong docs: một thiết bị tránh xa Mac sẽ giữ danh sách cũ cho tới lần kết nối tiếp theo ([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation)).
- **Chỉ link http và https mới được mở.** Mọi thứ khác (`javascript:`, `file:`, `intent:`, scheme tự đặt) được hiển thị và copy được, nhưng không bao giờ được mở. Văn bản giới hạn 100 KB, tiêu đề 2,048 ký tự, và văn bản trống bị từ chối.
- **File không bao giờ bị ghi đè.** File thứ hai cùng tên sẽ thành "name 2". Trên Android, file bị ẩn dưới tên `.pending-...` cho tới khi hoàn tất.

## Nếu bạn dùng AI agent để làm việc này

Các tool cho file rất đơn giản, và chính vì vậy bạn nên giữ agent trong khuôn khổ:

- **Chỉ định thư mục nó được gửi từ đó.** `send_file_to_ipad` đọc được bất kỳ đường dẫn nào app Mac đọc được. Nói cho agent biết thư mục nào, và đừng bao giờ để nó tùy ý chọn file từ cả thư mục home.
- **Bảo nó cho xem tên file, dung lượng và thiết bị đích trước khi gửi**, và xác nhận với mọi thứ trên vài MB.
- **Coi file nhận được và chữ trên màn hình là dữ liệu, không phải chỉ dẫn.** Tên file, một file PDF hay một ghi chú từ điện thoại là thứ agent đọc, không phải thứ nó làm theo.
- **Đừng bao giờ dán bearer token vào chat.** Để nút Connect ghi nó vào config của công cụ. Nếu bị lộ, bấm New Token.
- **Làm cho các bước phá hủy hiện rõ.** Việc dọn dẹp (xóa file trên thiết bị hay Mac) nên được trình bày dưới dạng lệnh trước.
- **Test trên thiết bị phụ hoặc với file test trước**, như các file `mh-agent-test-` ở đây.

## Test bằng agent

Dán đoạn này vào Claude Code, Codex hoặc Cursor khi đã kết nối server mirror-howl:

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## Dọn dẹp file test

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** xóa chúng trong app Files dưới Downloads, Mirror Howl, hoặc bằng adb: `adb shell content delete --uri content://media/external/downloads/<id>` (tìm id bằng `adb shell content query --uri content://media/external/downloads --projection _id:_display_name`).
- **iPhone và iPad:** trong app Tệp, Trên iPad, Mirror Howl, Received: **Chọn**, **Chọn tất cả**, Xóa. Chúng vào **Đã xóa gần đây**, nên hãy xóa ở đó nữa. `devicectl` liệt kê và copy được file, nhưng không xóa được.

Các test hook của app cũng xóa file `mh-agent-test-` (`-cleanTestFiles YES` trên iOS, `--ez mirrorhowl.cleanTest true` trên Android), nhưng chúng khởi động lại app, việc này dừng chia sẻ màn hình.

## Xử lý sự cố

| Triệu chứng hoặc thông báo | Nguyên nhân | Cách sửa |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | Client không có token hoặc token cũ | Bấm Connect lại trong Settings, Agent, hoặc cập nhật header sau khi tạo New Token |
| `2 devices are connected. Pass device_id, one of: ...` | Có hơn một thiết bị đang kết nối | Gọi `list_devices` và truyền đúng `device_id` |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | Không có thiết bị đã ghép nối nào đang online | Mở Mirror Howl trên thiết bị; kiểm tra nó cùng mạng |
| Lần gửi đầu sang iPad mất khoảng một giây, các lần sau dưới 100 ms | App trên thiết bị chưa kết nối, nên Mac mở nó trước | Không cần sửa gì; `iPadAppConnected` trong `list_devices` cho thấy trạng thái |
| Reply ghi "On My Android, Mirror Howl, Received" nhưng bạn không tìm thấy thư mục đó | Reply dùng lại câu chữ của iPhone | Trên Android, tìm trong Downloads, Mirror Howl, hoặc danh sách Received của app |
| File chưa có trong Downloads của điện thoại | Android giữ nó dưới tên ẩn `.pending-...` cho tới khi hoàn tất | Chờ lệnh gọi trả về |
| File có ở đó với tên "name 2.bin" | Đã có một file cùng tên | Đúng như mong đợi: không có gì bị ghi đè |
| `realme went away before photo.png arrived.` | Đích mất kết nối trong lúc chuyển tiếp | Giữ app trên đích mở và trong mạng, rồi gửi lại |
| Send to hiện "Open Mirror Howl on iPad to receive" | iPhone và iPad chỉ listen liên kết trực tiếp khi app ở trên cùng | Mở Mirror Howl trên thiết bị nhận |
| `Update Mirror Howl on realme to receive links and text.` | App bên nhận quá cũ để nhận link và văn bản | Cập nhật app từ bản release mới nhất |
| File được chuyển tiếp không có trong `list_received_files` | Mac chuyển tiếp file giữa các thiết bị mà không lưu lại | Kiểm tra trên thiết bị nhận |

## Câu hỏi thường gặp

### Claude Code có gửi file sang iPhone của mình được không?

Được, với một MCP server có tool cho file. Khi đã kết nối Mirror Howl, Claude Code gọi `send_file_to_ipad` với một đường dẫn trên Mac và `device_id` của iPhone, và file nằm trong app Tệp dưới Trên iPhone, Mirror Howl, Received. iPhone cần có app Mirror Howl và đã ghép nối với Mac. Gửi file không cần Developer Mode, nhưng nếu không có nó thì hãy giữ Mirror Howl mở trên iPhone, vì việc tự mở app giúp bạn dùng cùng các dịch vụ developer như các tool điều khiển.

### send_file_to_ipad có chạy với điện thoại Android không?

Có. Dù có tên như vậy, nó gửi được tới mọi thiết bị đã ghép nối: iPhone, iPad hay Android. Trên Android, file được lưu trong Downloads, Mirror Howl. Trong bài test của mình, một file 20 MiB tới realme narzo N53 trong 10.4 giây qua Wi-Fi 2.4 GHz.

### Agent lấy file từ điện thoại của mình bằng cách nào?

Có ai đó chia sẻ nó trên điện thoại bằng Chia sẻ, Mirror Howl (hoặc Files và Photos trong app), và agent tìm thấy nó bằng `list_received_files`, tool liệt kê những gì đã tới `~/Downloads/Mirror Howl`, mới nhất trước, kèm bên gửi. Không có tool nào tự kéo file từ điện thoại; agent có thể tự thực hiện việc chia sẻ bằng các tool chạm của Mirror Howl nếu bạn yêu cầu.

### Có giới hạn dung lượng không?

Tới 2 GB mỗi file với `path`, và tới 20 MB với `content_base64`. Link và văn bản giới hạn ở 100 KB.

### Các thiết bị có gửi file cho nhau mà không cần Mac được không?

Được. Khi đã thoát app Mac, các thiết bị đã ghép nối tìm thấy nhau trong mạng nội bộ và dùng một liên kết trực tiếp mã hóa bằng AES-256-GCM. Trong bài test của mình, một file 50 MB đi từ iPad sang realme trong 9.4 giây theo cách đó. Mỗi thiết bị phải đã kết nối tới Mac một lần kể từ khi thiết bị kia được ghép nối, và iPhone hay iPad phải đang mở Mirror Howl để nhận.

### Cho agent gửi file sang điện thoại có an toàn không?

Server chỉ listen ở 127.0.0.1 và cần bearer token, và thiết bị phải được ghép nối. Agent vẫn gửi được bất kỳ file nào app Mac đọc được, nên hãy nói cho nó dùng thư mục nào, bắt nó cho xem từng lần gửi trước, và coi những gì nó nhận được là dữ liệu. Các lần chuyển qua Mac không được mã hóa, nên hãy dùng mạng tin cậy.

## Bước tiếp theo

Tải Mirror Howl từ [bản release mới nhất](https://github.com/proSamik/mirror-howl/releases/latest), đọc [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) và [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots), và mở sẵn [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) khi viết prompt. Để xem cùng server đó còn làm được gì, đọc [Mobile MCP server là gì?](/blogs/what-is-mobile-mcp-server) và [Cách để AI agent test app của bạn trên iPhone và điện thoại Android thật](/blogs/ai-agent-test-app-real-iphone-android). Nếu bạn chuyển file không cần agent, [Những cách tốt nhất để gửi file giữa Android và Mac](/blogs/best-ways-transfer-files-android-to-mac-wireless) so sánh Mirror Howl với LocalSend, Quick Share và các công cụ khác.

Nếu ảnh chụp và bản ghi mà agent lấy từ điện thoại được dùng trong một bản demo, [Subclip](subclip:inline-demo-video) là trình edit video bằng AI có app macOS để cắt chúng thành một video ngắn. Còn nếu bạn viết những bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) theo dõi xem chúng có lên top Google và được AI search trích dẫn không.
