---
title: Cách cài Windows MCP server trên Mac (máy ảo Windows 11 trong UTM)
seoTitle: Cài Windows MCP server trên Mac bằng UTM
description: Biến máy ảo Windows 11 ARM trong UTM thành Windows MCP server để agent trên Mac điều khiển qua HTTP. Có lệnh chính xác, lỗi build mình gặp và cách sửa.
category: MCP server
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp server
keywords: [windows mcp, windows mcp server, mcp server cho windows, máy ảo windows utm, windows-mcp mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, nên bạn có thể biến một lượt test của agent trên máy ảo Windows thành clip ngắn quay đúng bước bị lỗi.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn bạn đăng có lên thứ hạng và được AI search trích dẫn hay không, qua web app, REST API và MCP server.
---

Làm xong bài này, agent trên Mac của bạn (mình dùng Claude Code) sẽ chụp màn hình được máy ảo Windows 11 chạy trong UTM, click, gõ phím và mở app trong đó, còn server thì tự chạy mỗi khi Windows đăng nhập. Bạn cần một chiếc Mac, UTM đã cài sẵn Windows 11 và khoảng hai mươi phút. Cách làm dưới đây là đúng những gì mình đã chạy, kể cả hai lỗi build ngốn của mình phần lớn thời gian.

Windows MCP server là một chương trình chạy bên trong Windows và đưa các thao tác trên desktop ra thành MCP tool. Agent không bao giờ đụng trực tiếp vào Windows. Nó gọi các tool như `Screenshot`, `Click` và `Type` qua mạng, rồi server thực hiện. Server mình dùng là [Windows-MCP](https://github.com/CursorTouch/Windows-MCP), một dự án mã nguồn mở.

![Sơ đồ: trên Mac, mục windows-vm trong Claude Code gửi HTTP tới cổng 8000 /mcp. Trong VM Windows 11 ARM chạy bằng UTM, request đi qua rule của Windows Firewall cho TCP 8000 rồi tới windows-mcp serve, thứ điều khiển desktop Windows. Scheduled task windows-mcp-server khởi động server khi đăng nhập. Lệnh curl trả về 400 Missing session ID chứng tỏ Mac đã kết nối được.](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## Trả lời nhanh

Trên máy ảo Windows, theo thứ tự:

1. Đặt chế độ mạng của UTM là Shared Network rồi khởi động Windows.
2. Cài uv: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`, sau đó mở một PowerShell mới.
3. Chạy server: `uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. Cho phép cổng 8000 qua firewall (PowerShell chạy bằng quyền Administrator).
5. Lấy IP của máy ảo bằng `ipconfig`, rồi chạy `curl -v http://<ip>:8000/mcp` trên Mac. Nếu nhận được `400 Bad Request: Missing session ID` là chạy được rồi.
6. Thêm `http://<ip>:8000/mcp` vào agent trên Mac như một HTTP MCP server.
7. Chạy `windows-mcp install` để server tự chạy khi đăng nhập.

Hãy đọc mục Bảo mật trước khi làm bước 3. Server này không có xác thực.

## Môi trường mình dùng

| Mục | Giá trị |
|---|---|
| Máy chủ | MacBook, macOS |
| Hypervisor | UTM, chế độ mạng Shared Network |
| Máy khách | Windows 11 ARM64 |
| IP máy khách | Một địa chỉ trong dải `192.168.x.x` (xem IP của bạn bằng `ipconfig`) |
| uv | 0.13.9, cài bằng trình cài đặt PowerShell chính thức |
| windows-mcp | 0.8.9 (phụ thuộc fastmcp) |
| Agent trên Mac | Claude Code, server đặt tên `windows-vm` |

Upstream ghi Windows-MCP cần Python 3.14 trở lên. Mình chạy trên Python 3.12 qua uv và vẫn được, nên hãy coi yêu cầu đó là mặc định chứ không phải mức tối thiểu bắt buộc trên ARM64. Trên Windows x86 kết quả có thể khác.

## Bước 1: Đặt UTM sang Shared Network

Shared Network là chế độ nên dùng. Theo tài liệu UTM, máy chủ định tuyến lưu lượng và máy khách dùng chung mạng với Mac, nên hai bên thấy nhau mà không cần cấu hình thêm. Mở phần cài đặt của máy ảo trong UTM, vào Network, chọn Shared Network rồi khởi động Windows. Máy mình đã để sẵn như vậy nên không phải đổi gì. Các chế độ còn lại và khi nào nên chọn chúng nằm trong [bài về tự động hóa test với UTM](/blogs/utm-mcp-server-windows-test-automation).

## Bước 2: Cài uv trên Windows

Máy ảo của mình không có `pip`, nên `pip install uv` báo lỗi `The term 'pip' is not recognized`. Bạn không cần đến nó. Chạy trình cài đặt chính thức trong PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Mình thấy output như sau:

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

Sau đó hãy mở cửa sổ PowerShell mới. Nếu không mở được, thêm uv vào PATH cho cửa sổ hiện tại:

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## Bước 3: Chạy server (và né lỗi build trên ARM64)

Lệnh đơn giản trong README, `uvx windows-mcp serve`, không chạy được trên máy ảo của mình. uv chọn Python 3.15, không tìm thấy gói dựng sẵn cho Windows ARM64 của `pyyaml`, nên cố tự biên dịch:

```text
Microsoft Visual C++ 14.0 or greater is required
```

Cố định Python 3.12 thì `pyyaml` ổn, nhưng `cryptography` 50.0.2 lại lỗi. Nó cần Rust và linker của MSVC, thứ mà bản Windows mới cài không có (thiếu `link.exe`). Mình thử cài Visual Studio Build Tools bằng winget. Nó chỉ cài launcher chứ không cài workload C++, nên linker vẫn thiếu. Mình dừng ở đó. Cách có hiệu quả là bảo uv đừng build `cryptography`, dùng gói dựng sẵn:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

Cứ để cửa sổ đó mở. `--host 0.0.0.0` khiến server lắng nghe trên mọi interface, thứ mà Mac cần. `--allow-insecure-remote` là flag phiên bản của mình yêu cầu để bind vào địa chỉ không phải localhost mà không cần xác thực. README upstream không có flag này, thay vào đó nó mô tả `--auth-key`. Xem mục Bảo mật.

## Bước 4: Mở cổng 8000 trong Windows Firewall

Nếu Mac không kết nối được thì hãy cho phép cổng này. Trong PowerShell chạy bằng quyền Administrator:

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## Bước 5: Kiểm tra từ Mac

Lấy IP của máy khách từ `ipconfig` trong Windows (dòng IPv4). Với UTM Shared Network, IP của mình nằm trong dải `192.168.x.x`. Rồi trên Mac chạy:

```bash
curl -v http://<vm-ip>:8000/mcp
```

Output mong đợi (đã rút gọn):

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

Lỗi này lại là tin tốt. Một GET thông thường không phải request MCP hợp lệ nên server từ chối, và điều đó chứng tỏ Mac đã gọi tới được server. Nếu `curl` bị treo thì server chưa chạy hoặc firewall đang chặn. Xem mục Xử lý sự cố.

## Bước 6: Kết nối agent trên Mac

Thêm máy ảo như một HTTP MCP server. Trong Claude Code, theo tài liệu của Claude Code:

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

Hoặc trong `.mcp.json`:

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

Các client khác dùng key khác cho transport, nhưng phần quan trọng là URL. Chạy `/mcp` trong Claude Code để xem server đã kết nối chưa.

### Agent có những tool nào

README upstream liệt kê 21 tool, gồm `Click`, `Type`, `Scroll`, `Shortcut`, `Screenshot`, `Snapshot`, `App`, `PowerShell`, `FileSystem`, `Clipboard`, `Process` và `Registry`. `Snapshot` trả về mô tả giao diện mà agent có thể thao tác. `PowerShell` và `Registry` là hai tool nguy hiểm. README nói bạn có thể giới hạn danh sách bằng `--exclude-tools`. Mình chưa tự chạy flag này.

## Bước 7: Tự chạy khi đăng nhập

Mình không muốn để một cửa sổ PowerShell mở mãi. Windows-MCP có lệnh `install` tạo một scheduled task theo từng người dùng tên là `windows-mcp-server`. Mình đã chạy:

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

Lần đầu mình có thêm `--allow-insecure-remote`, và `install` từ chối flag đó, nên bạn cứ bỏ nó đi. Không có nó vẫn chạy, và lệnh curl kiểm tra trả về cùng phản hồi 400. Lệnh này tạo ra:

- scheduled task `windows-mcp-server`
- một wrapper ở `C:\Users\<user>\.windows-mcp\start-server.cmd`
- log `server.log` và `server.error.log` trong cùng thư mục

Kiểm tra và quản lý:

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

Muốn gỡ, chạy lại lệnh `uvx ... windows-mcp uninstall`. Task chạy khi đăng nhập chỉ chạy sau khi có người đăng nhập, nên với máy ảo test chạy không người trông, bạn còn cần cho Windows tự đăng nhập. Phần này mình chưa thiết lập.

## Xử lý sự cố

| Bạn thấy gì | Nguyên nhân | Cách sửa |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Chưa cài Python và pip | Bỏ qua pip. Dùng trình cài đặt uv cho PowerShell. |
| Không tìm thấy `uv` ngay sau khi cài | Trình cài đặt đã đổi PATH nhưng shell đang mở chưa nạp lại | Mở PowerShell mới, hoặc đặt `$env:Path` như ở trên. |
| `Microsoft Visual C++ 14.0 or greater is required` khi build `pyyaml` | uv chọn Python 3.15, chưa có gói dựng sẵn cho ARM64 | Thêm `--python 3.12`. |
| Build lỗi ở `cryptography` 50.0.2, maturin, thiếu `link.exe` | Windows chưa có toolchain Rust hoặc MSVC | Thêm `--no-build-package cryptography`. |
| `curl` từ Mac bị treo | Server chưa chạy, hoặc cổng 8000 bị chặn | Kiểm tra cửa sổ server, rồi thêm rule firewall. |
| `400 Bad Request: Missing session ID` | Không phải lỗi. GET thông thường không phải lời gọi MCP hợp lệ | Hãy kết nối bằng một MCP client. |
| `install` từ chối `--allow-insecure-remote` | Ở phiên bản của mình flag này chỉ dùng cho `serve` | Bỏ nó khỏi lệnh `install`. |

## Bảo mật

`--allow-insecure-remote` nghĩa là ai chạm tới cổng 8000 cũng điều khiển được máy ảo mà không cần mật khẩu. Họ có thể click, gõ phím, đọc màn hình và, nếu tool được bật, chạy PowerShell. Hãy coi nó như việc bạn để mở một remote desktop.

Những gì mình làm và khuyên bạn làm:

- Giữ máy ảo ở UTM Shared Network. Đừng forward cổng 8000 qua router hay tunnel.
- Dùng một user Windows dùng một lần, không có tài khoản cá nhân, phiên trình duyệt hay secret nào.
- Chụp snapshot UTM trước mỗi lượt chạy agent để còn rollback.
- Upstream có tài liệu về `--auth-key` (bearer token), `--ip-allowlist`, `--tools` và `--exclude-tools`. Thông tin này lấy từ README. Mình chưa chạy thử, nên hãy tự test trước khi dựa vào. Lưu ý README không nhắc flag xác thực nào cho `install`.
- Để dừng: `Stop-ScheduledTask -TaskName "windows-mcp-server"`, hoặc chạy `windows-mcp uninstall`, rồi đóng rule firewall bằng `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"`.

## Thử với agent

Dán đoạn này vào agent trên Mac khi server đã kết nối. Hãy dùng tên app thật và một snapshot mà bạn rollback được.

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

Nếu một lượt chạy bị lỗi, quay màn hình bước bị lỗi sẽ đỡ phải giải thích rất nhiều. [Subclip](subclip:inline-test-recording) là trình edit video bằng AI có thể kết nối MCP server, nên bạn cắt gọn clip đó mà không phải rời khỏi workflow với agent.

## Câu hỏi thường gặp

### Windows MCP server là gì?

Đó là chương trình chạy trên Windows, đưa các thao tác desktop như chụp màn hình, click, gõ phím và mở app ra thành MCP tool. Một agent trên máy khác gọi chúng qua stdio hoặc HTTP.

### Mình chạy nó trên Mac mà không cần máy ảo được không?

Không. Nó điều khiển desktop Windows mà nó đang chạy trên đó, nên cần có Windows. Trên Apple Silicon, nghĩa là một máy ảo như UTM, hoặc một máy Windows riêng.

### Mình có cần cài Python không?

Mình thì không. uv tự tải Python 3.12 khi mình truyền `--python 3.12`. Mình chưa từng tự cài Python hay pip.

### Tại sao server build lỗi trên máy ảo ARM64 của mình?

Một số dependency, ở mình là `pyyaml` và `cryptography`, không có gói dựng sẵn cho Windows ARM64 với phiên bản Python mà uv chọn, nên uv cố biên dịch chúng khi không có toolchain C++. Hãy cố định Python 3.12 và dùng `--no-build-package cryptography`.

### `--allow-insecure-remote` có an toàn không?

Chỉ khi dùng trong mạng cô lập với một máy ảo dùng xong bỏ. Nó bỏ hẳn xác thực. Nếu cần hơn thế, hãy dùng `--auth-key` và kiểm tra xem nó chạy được không trước.

## Bước tiếp theo

UTM có sẵn các chế độ mạng, snapshot và điều khiển bằng dòng lệnh, những thứ trở nên quan trọng khi bạn chạy test theo lịch. Phần đó nằm trong [Cách dùng UTM MCP server để tự động hóa test Windows](/blogs/utm-mcp-server-windows-test-automation). Để khởi động lại server hoặc đọc log mà không cần mở cửa sổ máy ảo, hãy thiết lập [SSH vào máy ảo Windows](/blogs/ssh-into-windows-vm-from-mac). Làm tương tự cho các máy khách khác: [macOS](/blogs/macos-mcp-server-computer-use) và [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control).
