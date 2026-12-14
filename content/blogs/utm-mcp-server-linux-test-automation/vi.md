---
title: Dùng UTM MCP server để tự động test app Linux trên máy ảo Ubuntu
seoTitle: UTM MCP server: tự động test app Linux trên Mac
description: Chạy Ubuntu ARM64 trong UTM trên Apple Silicon, cài MCP server điều khiển desktop vào máy ảo và để agent trên Mac test một ứng dụng Linux có giao diện.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp server
keywords: [utm mcp, cài ubuntu trên utm, utm linux guest, ubuntu trên apple silicon, utmctl snapshot, tự động test linux vm trên mac]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip là trình dựng video AI có thể kết nối MCP server, nên bản quay màn hình một lần chạy test UTM bị lỗi có thể được cắt thành clip ngắn để đính kèm bug report.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn UTM và MCP của bạn có lên top và được AI search trích dẫn không, có web app, REST API và MCP.
---

Sau bài này, bạn có thể khởi động một máy ảo Ubuntu trong UTM trên Mac Apple Silicon, chạy MCP server điều khiển desktop bên trong, rồi để một agent trên Mac mở app Linux có giao diện của bạn, click qua một luồng và báo pass hay fail. Bài này dành riêng cho UTM. Phần cài server nói chung và danh sách các lựa chọn MCP cho Linux nằm ở [bài về Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control), bạn nên đọc trước. Nếu dùng hypervisor khác, xem [bài về máy ảo](/blogs/virtual-machine-mcp-server-linux-test-automation).

Đây là bài hướng dẫn dựa trên tài liệu, không phải câu chuyện thực chiến. Các lệnh lấy từ tài liệu của UTM và README của `computer-use-linux`, mình kiểm tra ngày 17/11/2026. Mình chưa chạy thử bản Linux này. Mình đã chạy bản Windows: máy ảo Windows 11 ARM64 trong UTM dùng Shared Network (địa chỉ `192.168.x.x`), với `windows-mcp` ở cổng 8000. Quy trình Linux bên dưới theo đúng khuôn đó.

![Sơ đồ: trên Mac, mục linux-vm trong Claude Code kèm bearer token đi qua tunnel ssh -N -L ở cổng 5200. Trong UTM, với backend QEMU và Shared Network, nó tới computer-use-linux đang lắng nghe ở 127.0.0.1:5200. Server này điều khiển MyApp trong phiên Ubuntu on Xorg, bên dưới là guest tools và Ubuntu 24.04 ARM64. Sau mỗi lần chạy, utmctl khôi phục snapshot clean-mcp-ready.](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo máy ảo Ubuntu 24.04 ARM64 trong UTM với Shared Network.
2. Cài `spice-vdagent`, `openssh-server`, `xdotool`, `wmctrl` và `x11-utils`.
3. Đăng nhập bằng "Ubuntu on Xorg".
4. Cài `@agent-sh/computer-use-linux` và chạy `computer-use-linux mcp --listen 127.0.0.1:5200` kèm token.
5. Chụp snapshot máy ảo bằng `utmctl`.
6. Từ Mac, mở tunnel bằng `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` rồi trỏ client tới `http://127.0.0.1:5200/mcp`.

## Cần quyết định gì trước khi tạo máy ảo

Trên Apple Silicon, hãy dùng image Ubuntu ARM64 và ảo hóa nó thay vì giả lập x86. UTM vẫn chạy được chế độ giả lập, nhưng chậm hơn nhiều, mà test giao diện vốn đã đủ chậm rồi. Nếu app của bạn chỉ có bản x86, hãy test bản ARM64 trước.

UTM có hai backend. Đây là so sánh theo tài liệu UTM và phản hồi từ cộng đồng:

| Backend | Phù hợp với | Lưu ý |
|---|---|---|
| QEMU | Tùy chọn màn hình, công cụ SPICE, USB, nhiều tính năng nhất | Cài đặt phức tạp hơn một chút |
| Apple Virtualization | Cài đơn giản, tốc độ gần như native | UTM ghi chú là thử nghiệm; các cài đặt thiết bị riêng của QEMU không áp dụng |

Mình sẽ bắt đầu với QEMU. Trang về Linux guest của UTM nói SPICE agent bật độ phân giải động trên QEMU, còn clipboard dùng chung thì có ở cả hai backend. Một benchmark mình tìm được cho thấy tốc độ boot Ubuntu và CPU tương đương trên cả hai, nhưng chỉ từ một phòng lab, nên chỉ xem như gợi ý.

File ISO Ubuntu Desktop ARM64 khác nhau tùy bản phát hành. Nếu không tìm thấy ISO cho bản bạn muốn, cách thường gặp là dùng ISO ARM64 Server rồi chạy `sudo apt install xfce4`. Mình chưa kiểm tra xem mỗi bản phát hành có ISO Desktop ARM64 hiện hành hay không.

## Bước 1: Tạo máy ảo Ubuntu

Tạo máy ảo trong UTM, gắn ISO ARM64, cấp ít nhất 4 GB RAM và 40 GB ổ đĩa, rồi chạy xong trình cài đặt. Dùng một username dùng-một-lần, ví dụ `testuser`. Ở mục Network, để nguyên chế độ Shared Network.

Trang về mạng của UTM nói Shared Network cho phép host định tuyến traffic trực tiếp, nên dịch vụ của guest và host truy cập được nhau, và khuyên dùng cho máy ảo mới. Trang đó không nêu dải IP. Thực tế guest nhận địa chỉ `192.168.x.x`, cùng dải với máy ảo Windows của mình.

## Bước 2: Cài công cụ cho guest

Trong guest, cài SPICE agent và SSH server:

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` là gói UTM nêu cho việc chia sẻ clipboard. `qemu-guest-agent` thêm đồng bộ giờ và hỗ trợ script, còn `utmctl exec` cần có guest agent. Sau đó khởi động lại một lần. Thử clipboard bằng cách copy chữ trên Mac rồi dán vào guest.

## Bước 3: Chọn Ubuntu on Xorg khi đăng nhập

Đăng xuất, bấm vào tên người dùng, bấm biểu tượng bánh răng và chọn "Ubuntu on Xorg". Rồi kiểm tra:

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10 trở đi đã bỏ phiên GNOME Xorg, nên menu bánh răng sẽ không có mục này. Hãy dùng Ubuntu 24.04 LTS, hoặc cài XFCE rồi chọn phiên đó.

## Bước 4: Tìm IP của máy ảo

Chạy trong guest, hoặc từ Mac bằng `utmctl`:

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

Bạn sẽ thấy địa chỉ dạng `192.168.x.x/24`. Tài liệu UTM có liệt kê `ip-address` nhưng không có ví dụ output, nên hãy đối chiếu với `ip -br addr`. Địa chỉ có thể đổi sau khi khởi động lại, vì vậy hãy giữ cố định hoặc kiểm tra lại.

## Bước 5: Cài và chạy MCP server

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Chạy nó trong một terminal bên trong phiên desktop, kèm file token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Theo README, endpoint là `/mcp`, và client không có bearer token sẽ nhận 401. Mình bind vào loopback rồi tunnel thay vì bind `0.0.0.0`, vì cổng này chỉ là HTTP thường. Nếu bạn vẫn bind vào địa chỉ của máy ảo, README yêu cầu thêm `--allowed-host` cho từng tên client.

## Bước 6: Chụp snapshot trước khi test

Tài liệu scripting của UTM mô tả các lệnh `utmctl` này:

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

Chụp snapshot sau khi server chạy ổn và trước khi agent đụng vào bất cứ thứ gì. Khôi phục sau mỗi lần chạy. Nếu bản UTM của bạn không có `utmctl snapshot`, hãy dùng tính năng Snapshots trong cửa sổ UTM hoặc clone máy ảo. Hỗ trợ snapshot khác nhau giữa các backend, mình chưa kiểm tra, nên hãy thử khôi phục một lần trước khi tin vào nó.

## Bước 7: Kết nối từ Mac

Mở tunnel từ Mac. Cách cài SSH có trong bài [SSH vào máy ảo Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac).

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

Bạn sẽ thấy `401`. Trên bản Windows của mình, bằng chứng tương đương là `400 Bad Request: Missing session ID`. Sau đó thêm client, đặt tên `linux-vm`:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## Bước 8: Chạy test cho một app Linux có giao diện

Cài app của bạn vào guest trước. Rồi dán prompt này:

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

Chạy ba lần, khôi phục snapshot giữa các lần. Nếu kết quả khác nhau thì test đang flaky, không phải lỗi của agent.

Để lưu bằng chứng, bạn có thể dùng [Subclip](subclip:inline-test-run-clip): trình dựng AI của nó kết nối được MCP server, và cắt một lần chạy lỗi thành clip ngắn bằng trình dựng video AI là cách khá hợp lý.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Dịch vụ `ssh` chưa cài hoặc chưa chạy | `sudo apt install openssh-server`, rồi `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | Sai IP hoặc máy ảo đang bị tạm dừng | Chạy lại `ip -br addr` trong guest |
| Clipboard không đồng bộ | `spice-vdagent` chưa cài hoặc không chạy | Cài rồi khởi động lại |
| Độ phân giải bị kẹt ở mức nhỏ | Độ phân giải động cần SPICE agent trên QEMU | Cài `spice-vdagent`; thử card màn hình có tăng tốc GPU |
| Không có "Ubuntu on Xorg" trong menu bánh răng | Ubuntu 25.10+ đã bỏ phiên GNOME Xorg | Dùng 24.04 LTS hoặc XFCE |
| `utmctl exec` lỗi | Không có guest agent | Cài `qemu-guest-agent` |
| `401` từ curl | Không có bearer token | Bình thường; client phải gửi token |
| Desktop hiển thị lỗi | UTM không hỗ trợ Vulkan cho desktop Linux | Dùng driver VirGL theo tài liệu UTM |

## Bảo mật

Agent có thể click, gõ phím và đọc mọi thứ trên desktop của guest. Máy ảo chính là sandbox, nên hãy giữ nó đúng vai trò đó.

- Chụp snapshot trước và khôi phục sau mỗi lần chạy.
- Dùng một user dùng-một-lần. Đừng để SSH key, phiên trình duyệt hay token nào trong guest.
- Đừng bật `COMPUTER_USE_LINUX_ENABLE_SHELL`. Nó chạy với đầy đủ quyền của user chạy server, và ở chế độ HTTP server sẽ từ chối khởi động nếu biến này đang bật.
- Giữ server ở loopback bên trong guest và tunnel vào. Đừng bao giờ forward cổng ra router hay mạng LAN.
- Thư mục chia sẻ và đồng bộ clipboard làm mờ ranh giới. Tắt những thư mục chia sẻ bạn không cần.

## Câu hỏi thường gặp

### UTM có MCP server không?
Bản thân UTM không kèm sẵn. Bạn chạy một MCP server điều khiển desktop như `computer-use-linux` bên trong Linux guest và kết nối tới nó từ Mac. `utmctl` lo việc bật, tắt và snapshot từ phía host.

### Nên dùng QEMU hay Apple Virtualization cho Ubuntu?
Bắt đầu với QEMU vì có công cụ SPICE và nhiều tùy chọn màn hình. Apple Virtualization đơn giản và nhanh, nhưng UTM ghi chú là thử nghiệm và các cài đặt riêng của QEMU không áp dụng.

### Máy ảo Ubuntu sẽ có IP nào?
Với Shared Network, thường là `192.168.x.x`. Xác nhận bằng `ip -br addr` trong guest hoặc `utmctl ip-address`.

### Có chạy được app Linux x86 trên Mac Apple Silicon không?
UTM giả lập được x86 nhưng chậm hơn. Nên dùng guest ARM64 và bản build ARM64 của app.

### Làm sao reset máy ảo giữa các lần test?
Tạo snapshot hoặc bản clone, rồi khôi phục bằng `utmctl snapshot restore`. Hãy thử khôi phục một lần trước khi dựa vào nó.

## Bước tiếp theo

Đọc [bài về Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control) để xem các lựa chọn server, và [bài về máy ảo](/blogs/virtual-machine-mcp-server-linux-test-automation) để thiết kế test. Quy trình tương tự cho Windows là [UTM MCP server để tự động test Windows](/blogs/utm-mcp-server-windows-test-automation), và cho macOS là [UTM MCP server để tự động test macOS](/blogs/utm-mcp-server-macos-test-automation).

Muốn biết một bài hướng dẫn như thế này có lên top và được trích dẫn trong câu trả lời của AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
