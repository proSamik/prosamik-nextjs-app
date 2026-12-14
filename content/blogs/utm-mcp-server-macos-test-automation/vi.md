---
title: Dùng UTM MCP server để tự động test app macOS trong máy ảo
seoTitle: UTM MCP server: tự động test app macOS trong VM
description: Chạy macOS guest trong UTM, bật SSH, cài macOS MCP server bên trong, cấp quyền thủ công một lần rồi để agent trên máy host chạy test app cho bạn.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm macos vm, máy ảo macos trên mac, utm macos guest, macos mcp trong vm, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI, kết nối được MCP server và có app macOS, tiện khi bạn muốn biến bản ghi một lần agent chạy test thành clip ngắn đúng bước bị lỗi.
rankizzBlurb: Rankizz giúp bạn theo dõi một bài hướng dẫn kỹ thuật có lên top cho từ khóa như "utm macos vm" không và AI search trích dẫn nó ra sao, qua web app, REST API và MCP.
---

Bài này hướng dẫn bạn chạy macOS trong UTM trên Mac Apple Silicon, cài một macOS MCP server vào máy guest đó, rồi để agent trên máy host test một app bên trong. Agent sẽ click trong một macOS dùng một lần, chứ không đụng tới desktop thật của bạn.

Mình chưa chạy đúng setup này. Các chi tiết về UTM, Apple và MCP server lấy từ tài liệu upstream, kiểm tra ngày 2026-11-17. Còn bản Windows của workflow này thì mình đã test (host macOS, UTM, guest Windows 11 ARM64), và cách nối host với guest cũng cùng một ý tưởng. Câu chuyện đó nằm trong bài [UTM MCP server để test tự động trên Windows](/blogs/utm-mcp-server-windows-test-automation).

![Sơ đồ: sáu bước biến máy khách macOS trong UTM thành VM sẵn sàng cho agent. Tạo VM bằng Virtualization cho macOS 12+, thêm một user dùng tạm có bật Remote Login, rồi chạy macos-mcp qua SSH trên localhost. Cấp Accessibility và Screen Recording một lần trong giao diện của máy khách, vì SSH không làm được. Chụp snapshot hoặc clone VM làm bản gốc, rồi tunnel cổng 8000 từ máy chủ và thêm macos-vm vào Claude Code.](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo một VM macOS trong UTM (Virtualization, macOS 12+) và để UTM tải IPSW mới nhất.
2. Cài đặt xong, tạo một user dùng thử và bật **Remote Login** trong System Settings > General > Sharing.
3. Tìm IP của guest (Shared Network, thường là `192.168.x.x`) rồi SSH vào từ host.
4. Cài `uv` trong guest và chạy `uvx macos-mcp serve`.
5. Trong giao diện đồ họa của chính guest, cấp **Accessibility** và **Screen Recording** cho app khởi chạy server. Bước này không bỏ qua được và cũng không làm qua SSH được.
6. Snapshot VM, đăng ký server vào agent trên host rồi chạy một prompt test.

## Bạn cần gì

| Mục | Yêu cầu |
|---|---|
| Host | Mac Apple Silicon. Theo tài liệu UTM, guest macOS cần host Apple Silicon chạy macOS 12 trở lên |
| Hypervisor | UTM, dùng backend Apple Virtualization (guest macOS không được giả lập) |
| Guest | macOS, UTM tải về dưới dạng IPSW |
| Ổ đĩa | Dự trù vài chục GB. Một base image macOS của Tart nặng khoảng 25 GB, đây là mốc so sánh khá hữu ích |
| MCP server trong guest | `macos-mcp` (CursorTouch). Cần Python 3.11+ và uv |
| Client trên host | Claude Code hoặc Cursor |

Kiểm tra các giới hạn trước khi bắt tay vào làm:

- **Hai VM cùng lúc.** Giấy phép của Apple cho phép tối đa hai bản macOS bổ sung trên mỗi Mac để phát triển và test. Một kỹ sư Apple DTS nói trên diễn đàn developer rằng Virtualization framework chặn cứng ở hai VM macOS và VM thứ ba sẽ không khởi động được. Mình chưa tự kiểm tra nội dung giấy phép hiện tại.
- **Giới hạn tính năng của UTM.** Theo tài liệu UTM về guest macOS: chia sẻ clipboard cần macOS 15+, độ phân giải màn hình động cần 14+, save state cần 14+, còn snapshot và disposable mode cần macOS 27+. Nếu host cũ hơn, hãy tính đến việc dùng clone.
- **Chưa kiểm chứng:** GPU passthrough (cứ coi là không có, guest dùng đồ họa paravirtualized của Apple) và cách đăng nhập iCloud trong guest. Hãy test với tài khoản local và bỏ qua Apple ID.

## Tạo VM macOS trong UTM

Tạo bằng tùy chọn Virtualization, không phải Emulate. Trong UTM, chọn Create a New Virtual Machine, rồi Virtualization, rồi macOS 12+. Nếu không thấy hai tùy chọn này, UTM sẽ báo hệ thống của bạn không hỗ trợ guest macOS.

Nếu bạn không chọn IPSW, UTM tự tải bản macOS tương thích mới nhất, và tài liệu cũng khuyên làm vậy. Bạn có thể tự đưa IPSW từ trang bên thứ ba, nhưng UTM không bảo đảm cho các file đó.

Đặt RAM và CPU, khởi động VM rồi đi qua phần cài đặt macOS. Cuối cùng bạn sẽ vào tới desktop. Tạo một user dùng thử (ví dụ `testuser`) và bỏ qua Apple ID.

## Bật Remote Login và tìm IP

Remote Login là SSH server của macOS. Bật nó trong guest, rồi SSH từ host để chạy lệnh mà không cần click.

Trong guest: System Settings > General > Sharing > Remote Login, bật lên và cho phép user test của bạn.

Tìm địa chỉ trong terminal của guest:

```bash
ipconfig getifaddr en0
```

Trên Shared Network mà UTM dùng, guest thường nhận địa chỉ dạng `192.168.x.x`. Sau đó, từ host:

```bash
ssh testuser@<vm-ip>
```

Sau khi chấp nhận host key, bạn sẽ thấy shell prompt. Copy key sang để agent không cần mật khẩu:

```bash
ssh-copy-id testuser@<vm-ip>
```

Để so sánh, bản cho Windows và Linux nằm trong [SSH vào máy ảo Windows từ Mac](/blogs/ssh-into-windows-vm-from-mac) và [SSH vào máy ảo Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac).

## Cài macOS MCP server trong guest

Cài uv rồi chạy server qua stdio trước để xác nhận nó khởi động được. Các lệnh này lấy từ README của `macos-mcp`.

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

Bạn sẽ thấy tiến trình chạy lên rồi đứng chờ. Để host truy cập được, hãy chạy nó qua streamable HTTP trên loopback của guest:

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

Cứ để nó ở `localhost` và đi vào qua SSH tunnel từ host, đừng mở cổng 8000 ra mạng:

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

Rồi trên host, kiểm tra endpoint. Với Windows-MCP, `curl -v http://<ip>:8000/mcp` trả về `400 Bad Request: Missing session ID`, chứng tỏ endpoint truy cập được. Mình đoán một endpoint MCP streamable HTTP cũng trả về mã 4xx tương tự, nhưng chưa thấy phản hồi chính xác của `macos-mcp`.

```bash
curl -v http://localhost:8000/mcp
```

## Cấp Accessibility và Screen Recording một lần trong GUI

Đây mới là cái bẫy thật sự. macOS không cho script tự cấp hai quyền này, nên bạn phải cấp một lần qua desktop đồ họa của guest.

Mở cửa sổ VM trong UTM (hoặc chia sẻ màn hình vào), rồi vào System Settings > Privacy & Security và bật:

- **Accessibility** cho app khởi chạy server (Terminal nếu bạn chạy từ đó, cộng thêm Python và uv theo README upstream).
- **Screen Recording** cho đúng app đó.

Khởi động lại terminal sau khi cấp. Theo upstream, từ `macos-mcp` v0.3.10 trở lên, lúc khởi động sẽ có lời nhắc xin quyền Accessibility, nên hộp thoại hiện trong GUI của guest chứ không phải trong phiên SSH của bạn.

Vì sao chuyện này phiền khi chạy headless: các quyền TCC nằm trong một database được bảo vệ. Công cụ doanh nghiệp có thể duyệt trước một số quyền qua management profile, nhưng theo các nguồn mình tìm được, Screen Recording nhìn chung không thể cấp âm thầm kiểu đó và cần người dùng đồng ý. Một VM thường không có quản lý thiết bị thì không có đường đó. Mình không tìm thấy cách nào được hỗ trợ để cấp hai quyền này bằng dòng lệnh, nên hãy tính trước một lượt thủ công cho mỗi image VM. `tccutil reset` chỉ xóa quyền đã cấp, không thêm quyền.

Cấp xong thì snapshot hoặc clone VM để không phải làm lại. Bài tiếp theo nói về [golden image trên nhiều hypervisor](/blogs/virtual-machine-mcp-server-macos-test-automation).

## Snapshot hoặc clone VM

Snapshot sau khi đã cấp quyền và guest đang rảnh. Tài liệu UTM về guest macOS chỉ liệt kê snapshot và disposable mode từ macOS 27, nên trên host cũ hơn hãy clone VM từ menu VM của UTM. Dùng bản clone để chạy test và giữ bản gốc làm golden copy.

## Chạy test app macOS từ agent trên host

Đăng ký endpoint đã tunnel vào client trên host, đặt tên theo thứ nó điều khiển. Bên Windows mình đặt là `windows-vm`, ở đây bạn dùng `macos-vm`.

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

Flag `--transport http` là cách chuẩn của Claude Code để thêm một MCP server qua HTTP, còn URL chính là tunnel ở trên. Sau đó giao cho agent một bài test có phạm vi rõ ràng:

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

Bạn sẽ thấy app mở ra trong cửa sổ VM trong khi máy host vẫn nguyên vẹn. Nếu muốn quay lại lượt chạy, [Subclip](subclip:inline-test-recording) là trình edit video bằng AI, kết nối được MCP server và có app macOS, nên bản ghi cửa sổ UTM có thể thành một clip ngắn về bước bị lỗi.

## Xử lý lỗi

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Không có tùy chọn "Virtualization" hoặc "macOS 12+" trong UTM | Host không phải Apple Silicon hoặc quá cũ | Theo tài liệu UTM: dùng Mac Apple Silicon chạy macOS 12+ |
| VM macOS thứ ba không khởi động | Giới hạn hai VM của Virtualization framework | Tắt một VM macOS khác trước |
| `ssh: connect to host ... port 22: Connection refused` | Remote Login đang tắt | Bật trong Sharing ở guest |
| `Permission denied (publickey,...)` | User chưa được cho phép hoặc chưa copy key | Cho phép user trong Remote Login, chạy `ssh-copy-id` |
| Screenshot trống | Chưa cấp Screen Recording trong guest | Cấp trong GUI của guest, khởi động lại terminal |
| Click không có tác dụng | Chưa cấp Accessibility | Cấp cho Terminal, Python và uv |
| Bước kiểm tra quyền báo lỗi vô cớ | Tiến trình cha đã có quyền truy cập | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` (README) |
| `curl: (7) Failed to connect to localhost port 8000` | Tunnel hoặc server chưa chạy | Chạy server trước, rồi mới tới tunnel `ssh -L` |
| Không có snapshot | UTM chỉ hỗ trợ từ macOS 27 | Clone VM thay thế |

## Bảo mật

VM chính là ranh giới an toàn, nên hãy giữ nó như vậy. Agent có Accessibility và Screen Recording điều khiển được mọi thứ trong guest đó.

- Snapshot hoặc clone trước mỗi lần chạy, và bỏ đi sau đó.
- Dùng một user local dùng thử. Đừng đăng nhập Apple ID của bạn hay thêm tài khoản thật.
- Tuyệt đối không mở cổng MCP ra ngoài. Bind vào `localhost` trong guest và dùng SSH tunnel.
- Đừng mount thư mục của host hay chia sẻ clipboard nếu bài test không cần.
- Chỉ cho user test dùng Remote Login, và dùng xác thực bằng key.
- Dặn agent dừng lại khi gặp hộp thoại mật khẩu hoặc xác thực. Dù sao các server này cũng không thao tác được với chúng.

## Câu hỏi thường gặp

### Tôi có chạy được VM macOS trong UTM trên Apple Silicon không?
Được. Chọn Virtualization và macOS 12+ trong trình hướng dẫn tạo VM mới. UTM có thể tải IPSW mới nhất cho bạn. Host phải là Apple Silicon.

### Chạy được bao nhiêu VM macOS cùng lúc?
Hai. Giấy phép của Apple cho phép hai bản bổ sung trên mỗi Mac để phát triển và test, và theo một kỹ sư Apple DTS trên diễn đàn developer, Virtualization framework chặn cứng ở hai.

### Có cấp Accessibility và Screen Recording qua SSH được không?
Mình không tìm thấy cách nào được hỗ trợ. Hãy cấp một lần trong GUI của guest ở Privacy & Security, rồi snapshot hoặc clone VM để giữ lại các quyền đã cấp.

### UTM có hỗ trợ snapshot cho guest macOS không?
Theo tài liệu UTM, snapshot và disposable mode cho guest macOS cần macOS 27 trở lên. Phiên bản cũ hơn thì có thể clone VM thay thế.

### Có nên mở cổng MCP trên mạng của VM không?
Không. Chạy server trên `localhost` trong guest và tunnel bằng `ssh -L`. Ai truy cập được cổng đó là điều khiển được VM.

## Bước tiếp theo

Thử cùng quy trình này với các guest khác: [Windows](/blogs/utm-mcp-server-windows-test-automation) và [Linux](/blogs/utm-mcp-server-linux-test-automation). Về phía host, xem [cách thiết lập macOS MCP server](/blogs/macos-mcp-server-computer-use). Khi bạn đăng bài viết của riêng mình, [Rankizz](rankizz:inline-guide-tracking) sẽ theo dõi xem nó có lên top cho "utm macos vm" và được AI search trích dẫn hay không.
