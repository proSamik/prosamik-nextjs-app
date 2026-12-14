---
title: Cách dùng UTM MCP server để tự động test app Windows
seoTitle: UTM MCP server: tự động test app Windows
description: Dùng UTM làm môi trường test cho Windows MCP server do agent điều khiển: chọn network mode, tìm IP, reset bằng snapshot và điều khiển UTM từ Mac.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: utm mcp server
keywords: [utm mcp server, tự động test windows trên utm, utmctl, snapshot utm, utm shared network, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip là trình edit video AI có thể kết nối MCP server, tiện khi bạn muốn một clip ngắn về lượt test trên UTM thay vì cả đống screenshot.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn bạn đã đăng có lên hạng và được AI search trích dẫn không, qua web app, REST API và MCP server.
---

Bài này hướng dẫn biến một VM Windows trong UTM thành môi trường test lặp lại được cho agent: chọn đúng network mode, tìm IP của guest cho chắc, đưa VM về trạng thái sạch trước mỗi lượt chạy và điều khiển chính UTM từ dòng lệnh trên Mac. Mình giả định Windows MCP server đã chạy sẵn trong VM. Nếu chưa, bạn làm [bài hướng dẫn cài đặt](/blogs/windows-mcp-server-for-mac-utm-vm) trước. Ở đây chỉ nói về UTM, không nói về server.

Phần guest Windows 11 ARM, Shared Network và MCP server là mình đã tự chạy. Phần `utmctl` và AppleScript bên dưới lấy từ tài liệu của UTM, mình chưa chạy đúng những lệnh đó. Chỗ nào quan trọng mình sẽ nói rõ.

![Sơ đồ: trước mỗi lần test Windows có một vòng lặp sáu bước. utmctl dừng VM, khôi phục snapshot clean-with-mcp rồi khởi động lại. Sau đó bạn tìm IP của máy khách bằng utmctl ip-address hoặc arp -a, dùng curl hỏi cổng 8000 tới khi trả về 400, rồi để agent chạy prompt test. Snapshot chỉ chụp một lần, lúc Windows đã đăng nhập, MCP server đang chạy và app chưa bị đụng tới.](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## Trả lời nhanh

1. Cứ dùng Shared Network, trừ khi bạn có lý do khác. Mac sẽ truy cập guest qua địa chỉ dạng `192.168.x.x`.
2. Tạo snapshot cho VM sạch, đã đăng nhập và đang chạy Windows MCP server.
3. Trước mỗi lượt test, restore snapshot đó, bật VM, tìm IP rồi kiểm tra `curl http://<ip>:8000/mcp` trả về `400 Bad Request: Missing session ID`.
4. Trỏ agent tới `http://<ip>:8000/mcp` và chạy prompt test.
5. Trên Apple Silicon hãy dùng Windows 11 ARM. Windows x86 giả lập chậm hơn nhiều.
6. Cho UTM tự mở khi bạn đăng nhập Mac và để Windows tự đăng nhập, như vậy VM luôn sẵn sàng mà bạn không phải làm gì.

## Môi trường mình đã test

| Mục | Giá trị |
|---|---|
| Host | MacBook (macOS), Apple Silicon |
| Hypervisor | UTM, Shared Network |
| Guest | Windows 11 ARM64, Shared Network (địa chỉ `192.168.x.x`) |
| MCP server | windows-mcp 0.8.9, streamable HTTP trên port 8000 |

## Chọn network mode của UTM

Shared Network là lựa chọn mặc định hợp lý, vì Mac và guest có đường đi thẳng tới nhau. Tài liệu UTM mô tả bốn mode:

| Mode | Cách hoạt động | Khi nào dùng |
|---|---|---|
| Shared Network | Host định tuyến traffic, guest và host truy cập được nhau mà không cần cấu hình. UTM khuyên dùng cho VM mới. | Agent trên Mac, server trong VM. Đây là cái mình dùng. |
| Host Only | Giống Shared nhưng guest không ra được internet. | Bạn muốn cô lập tối đa và app không cần internet. |
| Bridged | Bridge layer 2 tới một interface bạn chọn, guest nhận địa chỉ trong mạng LAN của bạn. | Bạn muốn máy khác truy cập được VM. Tài liệu lưu ý Wi-Fi cần làm thêm. |
| Emulated VLAN | Mạng riêng trong user-space cho từng VM, traffic trông như đến từ tiến trình UTM. | Bạn không cần truy cập vào từ Mac. Không hợp với trường hợp này. |

Với MCP server không có xác thực, Shared hoặc Host Only giữ port không lộ ra LAN. Bridged thì đưa nó ra LAN. Host Only có một vướng mắc: Windows không tải được app hay bản cập nhật, và theo tài liệu thì Host Only không có DHCP trên mạng host riêng, nên có thể bạn phải tự đặt IP. Mình chưa thử Host Only.

## Tìm IP của guest mà không cần mở cửa sổ VM

IP có thể đổi giữa các lần boot, nên hãy tìm lại ở mỗi lượt chạy. Trong Windows, `ipconfig` sẽ cho bạn thấy. Từ Mac, theo tài liệu UTM thì `utmctl ip-address` liệt kê địa chỉ của một VM:

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

Mình chưa chạy các lệnh này. Tài liệu nói `exec` cần guest agent, còn hướng dẫn Windows nói SPICE guest tools có sẵn driver mạng, nên hãy cài guest tools trước. Nếu `ip-address` không trả về gì, bạn dùng `arp -a` trên Mac và tìm dòng `192.168.x.x`, hoặc đặt IP cố định cho VM.

Sau đó kiểm tra server đã lên chưa trước khi agent bắt đầu. Đây là một chốt chặn chứ không phải cho đẹp, vì một lượt test không kết nối được server thì chẳng nói lên điều gì về app:

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

Trên máy mình, GET thường trả về `400`. Ở đây `400` nghĩa là kết nối được. Bất kỳ kết quả nào khác, hoặc timeout, nghĩa là dừng lại và sửa môi trường test.

## Reset trạng thái test bằng snapshot

Snapshot giúp mỗi lượt chạy bắt đầu từ cùng một bản Windows. Tạo một lần khi Windows đã đăng nhập, MCP server đang chạy và app của bạn đã cài nhưng chưa đụng tới. UTM có thể tạo snapshot từ menu của VM. Tài liệu còn liệt kê lệnh `snapshot` trong `utmctl` với `create`, `list`, `restore`, `overwrite`, `rename`, `delete` và `scan`, kèm các ví dụ này cho VM tên "Ubuntu":

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

Bạn thay bằng tên VM của mình. Mình chưa chạy trên Windows, và các lệnh con của snapshot còn phụ thuộc phiên bản UTM, nên hãy chạy `utmctl help snapshot` trước. Tài liệu cảnh báo `delete` không hỏi xác nhận.

Một vòng lặp cho mỗi lượt chạy sẽ như sau:

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

Restore snapshot chụp lúc VM đang chạy có thể đưa luôn trạng thái đang chạy trở lại, khi đó server đã lên sẵn. VM của bạn tiếp tục hay boot lạnh còn tùy cách bạn chụp snapshot, nên hãy thử một lần. Vì scheduled task trong bài cài đặt chạy khi đăng nhập, boot lạnh chỉ hoạt động nếu Windows tự đăng nhập.

## Điều khiển UTM từ host

Theo tài liệu, `utmctl` là lớp bọc dòng lệnh quanh giao diện AppleScript của UTM. Các lệnh mình đọc được trong tài liệu là `list`, `status`, `start` (có `--disposable` để bỏ thay đổi), `suspend`, `stop`, `ip-address`, `exec` và `snapshot`. VM được xác định bằng tên hoặc UUID. Tài liệu cũng nói không phải tính năng nào cũng dùng được qua automation.

`start --disposable` đáng để biết. Nó chạy VM mà không lưu thay đổi, tức là thêm một cách để có trạng thái sạch. Mình chưa thử với Windows.

## Chọn ARM64 hay x86 trên Apple Silicon

Hãy dùng image Windows 11 ARM64. Hướng dẫn Windows của UTM nói arm64 dành cho Apple Silicon còn amd64 dành cho Intel. Giả lập x86 trên Apple Silicon vẫn chạy được, nhưng hướng dẫn lưu ý mặc định chỉ có một core, vì nhiều core giả lập chạy trên một core thật, ép thêm có thể gây crash kỳ lạ. Mọi thứ trong bài này, kể cả cài server, mình đều làm trên ARM64.

Giới hạn nằm ở app của bạn. Bản build ARM64 native chạy tốt nhất. Windows 11 ARM chạy được nhiều app x86 nhờ lớp giả lập riêng, nhưng app nào chạy được thì mình chưa test, nên hãy thử app của bạn sớm. Nếu nó cần driver chỉ có bản x86, VM ARM không phải môi trường phù hợp.

## Cho VM sẵn sàng test ngay khi đăng nhập

Có hai thứ cần tự khởi động: VM và server bên trong.

- Trong Windows, scheduled task `windows-mcp-server` từ bài cài đặt sẽ bật server khi đăng nhập. Điều đó đòi hỏi Windows tự đăng nhập. Mình chưa cài tự đăng nhập. Đây là một thiết lập của Windows và nó lưu thông tin đăng nhập, nên hãy dùng tài khoản dùng một lần.
- Trên Mac, thêm UTM vào Login Items, rồi bật VM bằng `utmctl start "Windows 11"` từ launch agent hoặc script đăng nhập. Mình chưa làm cái này. Với các lệnh ở trên thì không khó, nhưng hãy test.

Đừng dùng cách này trên laptop bạn hay mang đi, vì VM chiếm RAM cả ngày.

## Xử lý sự cố

| Bạn thấy gì | Nguyên nhân | Cách sửa |
|---|---|---|
| `curl` tới IP guest bị treo sau khi restore | Guest còn đang boot hoặc server task chưa chạy | Poll bằng vòng lặp `until` kèm timeout. |
| `curl` treo dù VM đã chạy | Port 8000 bị chặn | Thêm inbound firewall rule như trong bài cài đặt. |
| Hôm nay IP của guest khác | DHCP lease đã đổi | Tra lại ở mỗi lượt chạy (`ipconfig`, `utmctl ip-address`). |
| `utmctl ip-address` hoặc `exec` không trả về gì | Thiếu guest agent hoặc SPICE tools | Cài SPICE guest tools trong Windows. |
| `Microsoft Visual C++ 14.0 or greater is required` khi chạy server lần đầu | Không có package ARM64 build sẵn | Dùng `--python 3.12 --no-build-package cryptography`, xem bài cài đặt. |
| Thiết bị khác trong LAN truy cập được port 8000 | Đang dùng Bridged | Chuyển sang Shared hoặc Host Only. |

## Bảo mật

Shared Network giữ cho MCP port không xác thực chỉ truy cập được từ Mac và guest. Đó là lý do chính để dùng nó. Bridged mở port ra cả LAN, còn server chạy với `--allow-insecure-remote` thì không có xác thực. Luôn restore snapshot sau mỗi lượt chạy có cài đặt hay thay đổi gì. Dùng user Windows dùng một lần và đừng để secret trong VM. Tuyệt đối không port-forward port 8000. Để tắt server, chạy `Stop-ScheduledTask -TaskName "windows-mcp-server"` trong Windows hoặc `utmctl stop` từ Mac.

## Test thử với agent

Chạy cái này sau vòng lặp reset, với server được kết nối dưới tên `windows-vm`:

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

Khi cần cho người khác xem một lỗi, một đoạn quay màn hình ngắn hơn hẳn mười tấm screenshot. [Subclip](subclip:inline-test-recording) có thể kết nối MCP server ngay trong trình edit video AI, nên cắt đoạn quay đó về đúng bước bị lỗi khá nhanh.

## Câu hỏi thường gặp

### UTM có MCP server không?

Mình không thấy. Trong cách làm này, MCP server chạy bên trong Windows còn UTM là host VM mà bạn điều khiển bằng `utmctl` hoặc AppleScript. "UTM MCP server" ở đây nghĩa là một Windows MCP server chạy trong VM của UTM.

### Nên dùng network mode nào của UTM cho MCP?

Shared Network. Mac và guest truy cập được nhau mà không cần cấu hình, và port không lộ ra LAN. Chỉ dùng Bridged khi máy khác cần truy cập VM.

### Có reset VM giữa các lượt test được không?

Được, bằng snapshot. Tạo một cái khi VM sạch và server đang chạy, rồi restore trước mỗi lượt. Tài liệu UTM có `utmctl snapshot restore`, nhưng mình chưa chạy trên Windows.

### Trên Apple Silicon nên dùng Windows 11 ARM hay x86?

ARM64. Hướng dẫn của chính UTM nói arm64 dành cho Apple Silicon, còn giả lập x86 mặc định chỉ dùng một core. Mình cài và test trên ARM64.

### UTM có tự bật VM được không?

Mình chưa cài. Tài liệu có `utmctl start`, nên script đăng nhập hoặc launch agent chạy lệnh đó là hướng khả dĩ. Windows cũng cần tự đăng nhập để task của server chạy.

## Về loạt bài này

Mình code trên Mac, nhưng các app mình phát hành cũng phải chạy được trên Windows và Linux. Test tay nghĩa là bật VM, bấm lại đúng luồng cũ và cầu mong mình nhớ đủ từng bước. Một MCP server chạy bên trong máy ảo UTM cho AI agent trên Mac một màn hình, một con chuột và một bàn phím, nên agent có thể mở app, làm theo kịch bản test và báo lại những gì nó thấy. Loạt bài này kể mình đã dựng hệ thống đó thế nào, kèm đúng các lệnh đã chạy và những lỗi đã gặp.

Mình bắt đầu với Windows vì đó là lỗ hổng trong việc test của chính mình, và nó đã chạy trọn vẹn: một VM Windows 11 trên Mac của mình khởi động MCP server lúc đăng nhập, và Mac kết nối tới nó qua mạng nội bộ. Không phải chỉ một lệnh là xong. Bản Python mặc định cố build package từ mã nguồn trên Windows ARM và thất bại, rồi một package thứ hai lỗi vì thiếu C++ linker. Ghim Python 3.12 thì xong, nhưng trước đó mình mất khoảng một tiếng build lỗi liên tục. Khi OpenSSH Server mãi không cài xong, mình đổ lỗi cho câu lệnh; đáng lẽ phải kiểm tra trước xem Windows có kết nối được Windows Update không.

Hai bài học đã định hình loạt bài này. Chạy server dưới dạng scheduled task khởi động lúc đăng nhập là thứ biến một bản demo thành thứ bạn có thể tin cậy. Và một agent điều khiển được desktop thì mạnh đúng như nghe: server không có xác thực, nên hãy giữ VM ở Shared Network, chụp snapshot trước mỗi lượt chạy, dùng tài khoản dùng một lần và tuyệt đối không port-forward. Bài cho Linux và macOS được viết dựa trên tài liệu chính thức, và mình chưa tự chạy các thiết lập đó.

Đọc loạt bài theo thứ tự:

1. Windows: chính bài này, sau [bài cài Windows MCP server](/blogs/windows-mcp-server-for-mac-utm-vm).
2. Linux: [Linux trong UTM](/blogs/utm-mcp-server-linux-test-automation), cùng với [bài thiết lập Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control).
3. macOS: [macOS trong UTM](/blogs/utm-mcp-server-macos-test-automation), cùng với [bài thiết lập macOS MCP server](/blogs/macos-mcp-server-computer-use).

## Bước tiếp theo

Nếu bạn dùng nhiều hơn một hypervisor, hoặc muốn đưa việc này vào CI, hãy đọc [Cách thiết lập virtual machine MCP server để tự động test Windows](/blogs/virtual-machine-mcp-server-windows-test-automation). Bản Linux và macOS của môi trường này là [Linux trong UTM](/blogs/utm-mcp-server-linux-test-automation) và [macOS trong UTM](/blogs/utm-mcp-server-macos-test-automation). Phần cài Windows nằm trong [bài hướng dẫn chính](/blogs/windows-mcp-server-for-mac-utm-vm).
