---
title: Cách thiết lập MCP server máy ảo để tự động hóa test trên Linux
seoTitle: Test Linux bằng MCP server máy ảo: hướng dẫn
description: Chọn hypervisor hoặc máy Ubuntu riêng, thêm desktop và thiết kế test GUI Linux cho agent, có bằng chứng, golden image và cách kiểm soát test chập chờn.
category: Tự động hóa test bằng VM
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: mcp server máy ảo
keywords: [vm mcp server, agent tự động hóa test linux, xvfb mcp, ubuntu headless có desktop, golden image vm test, máy ubuntu riêng mcp]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, giúp biến bản quay các lần chạy test thành clip ngắn để đính kèm vào ghi chú CI bị lỗi.
rankizzBlurb: Rankizz nghiên cứu từ khóa, theo dõi thứ hạng và lượt trích dẫn trên AI search qua web app, REST API và MCP, để bạn biết các bài hướng dẫn về test automation của mình có được tìm thấy hay không.
---

Bài này hướng dẫn bạn thiết lập một máy Linux, ảo hay thật đều được, để AI agent có thể test qua một MCP server điều khiển desktop, và cách thiết kế test sao cho chạy hai lần cho cùng một kết quả. Bài không phụ thuộc vào hypervisor. Muốn xem các bước riêng cho UTM thì đọc [bài về UTM](/blogs/utm-mcp-server-linux-test-automation). Cách cài chính cái server thì có trong [bài về Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control).

Đây là bài được nghiên cứu, đối chiếu với tài liệu upstream vào ngày 2026-11-17. Mình chưa chạy thử bản thiết lập Linux này. Mình có chạy bản tương tự trên Windows (guest UTM Windows 11 ARM64 trên Shared Network (địa chỉ `192.168.x.x`), `windows-mcp` ở cổng 8000), và kiến trúc bên dưới giống hệt.

![Sơ đồ: dù máy đích là VM, máy Ubuntu riêng hay instance trên cloud, trước hết hãy kiểm tra $DISPLAY đã được đặt chưa. Nếu có, dùng phiên X11 sẵn có. Nếu chưa, cài XFCE với xrdp, hoặc thử Xvfb cùng window manager và dbus-run-session. computer-use-linux chạy trong phiên đó ở 127.0.0.1:5200 với token, và agent trên Mac kết nối tới qua SSH tunnel.](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## Trả lời nhanh

1. Chọn mục tiêu: một VM trên Mac, hoặc một máy Ubuntu riêng.
2. Đảm bảo máy đó có phiên desktop X11. Với máy headless, cài thêm XFCE kèm xrdp hoặc dùng màn hình ảo.
3. Cài một MCP server điều khiển desktop (`computer-use-linux`), bind vào loopback và có token.
4. Từ Mac, kết nối tới nó qua SSH tunnel.
5. Snapshot hoặc tạo image cho trạng thái sạch, chạy test bằng agent, thu screenshot rồi khôi phục.

## Các mảnh ghép khớp với nhau thế nào

Agent nằm trên Mac. MCP server chạy trên máy Linux, bên trong phiên đồ họa mà nó điều khiển. Agent nói chuyện với server qua HTTP, thường là qua một tunnel.

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

Cách bố trí này không quan tâm mục tiêu là gì. Vì vậy một bản thiết lập dùng được cho VM, cho một máy desktop dư và cho cả instance trên cloud.

## Chọn mục tiêu

Mục tiêu quyết định cách bạn reset, chứ không phải agent. Mình đã đọc tài liệu của từng lựa chọn về snapshot và mạng, chỗ nào kiểm tra được. Phần Parallels, VMware Fusion và VirtualBox bên dưới là kiến thức chung, mình chưa test.

| Mục tiêu | Reset | Mạng tới Mac | Ghi chú |
|---|---|---|---|
| UTM (miễn phí) | `utmctl snapshot`, clone | Shared Network, `192.168.x.x` | Có trong [bài về UTM](/blogs/utm-mcp-server-linux-test-automation) |
| Parallels, VMware Fusion | Snapshot có sẵn | NAT hoặc host-only | Trả phí; kiểm tra hỗ trợ Ubuntu ARM64 ở phiên bản của bạn |
| VirtualBox | Snapshot | NAT, host-only | Hỗ trợ host Mac ARM64 còn khá mới; nhớ kiểm tra |
| Máy Ubuntu riêng | Disk image hoặc cài lại | Cùng LAN, SSH thông thường | Phần cứng thật, kernel thật, không có snapshot |
| Instance Ubuntu trên cloud | Image hoặc snapshot | IP public, nên chỉ dùng SSH tunnel | Đừng bao giờ mở cổng MCP |

Ngoài Mac, mình có một máy Ubuntu riêng chạy kernel Linux. Máy này hợp để test trên phần cứng thật, nhưng reset tốn công hơn, nên với test có thể phá hỏng dữ liệu thì mình ưu tiên VM.

## Bước 1: Cho máy một desktop

Server điều khiển desktop cần một phiên đồ họa đang chạy. Kiểm tra bằng:

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

Nếu cả hai đều trống thì bạn đang dùng một server headless. Lúc đó có hai lựa chọn.

**Lựa chọn A: XFCE cộng xrdp.** Bạn có một desktop thật và có thể xem thêm qua RDP. XFCE là desktop X11 nhẹ, và hướng dẫn remote desktop cho Ubuntu của chính Microsoft cũng dùng mô hình này.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

Kết nối một lần từ Mac theo các bước trong [RDP từ Mac vào Linux](/blogs/rdp-from-mac-to-linux), rồi chạy MCP server từ một terminal bên trong phiên đó. Phiên do xrdp tạo ra là một X display riêng, nên server phải chạy trong phiên đó, không phải trong SSH.

**Lựa chọn B: màn hình ảo.** Với CI không ai ngồi xem, `Xvfb` hoặc `Xvnc` tạo ra một display không cần màn hình. Ví dụ `Xvfb :99 -screen 0 1280x800x24 &` rồi `export DISPLAY=:99`. Xvfb trần không có window manager, không có D-Bus session và không có AT-SPI. Accessibility tree mà `computer-use-linux` dựa vào lại cần những thứ đó, nên bạn phải chạy thêm một window manager và một session bus (`dbus-run-session`). Mình chưa test tổ hợp này và cũng không xác nhận được upstream có hỗ trợ hay không, nên cứ coi đây là thử nghiệm.

## Bước 2: Cài server và bind an toàn

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Theo README upstream, endpoint là `/mcp`, request cần `Authorization: Bearer <token>`, và bind vào địa chỉ không phải loopback thì cần `--allowed-host`. Hãy chạy `computer-use-linux doctor | jq .readiness` trước và xử lý hết các blocker.

Nếu bạn dùng một server chỉ có stdio, như Hybrid Computer Use của Microsoft, bạn cần thêm bước khởi chạy hoặc cầu nối. `supergateway` có ghi lệnh `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000`. Mình chưa thử với một server desktop.

## Bước 3: Kết nối từ Mac

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

Sau đó đăng ký nó dưới một cái tên nói rõ nó là gì, ví dụ `linux-vm`. Kiến thức SSH cơ bản có trong [SSH vào Linux VM từ Mac](/blogs/ssh-into-linux-vm-from-mac). Cách làm tương tự cho Windows có trong [SSH vào Windows VM từ Mac](/blogs/ssh-into-windows-vm-from-mac).

## Bước 4: Tạo golden image

Golden image là một máy sạch chỉ có hệ điều hành, phiên desktop, MCP server và app của bạn, không có gì khác. Mỗi lần chạy test đều bắt đầu từ nó.

- Cài app cùng các dependency, rồi đăng nhập vào phiên X11 một lần.
- Tắt khóa màn hình, screensaver và thông báo. Khóa màn hình là lý do phổ biến nhất khiến agent mất desktop.
- Cố định độ phân giải, theme và ngôn ngữ. Layout đổi là các cú click theo tọa độ hỏng ngay.
- Snapshot nó, hoặc lưu một disk image nếu dùng máy riêng.
- Tạo lại image mỗi khi app hoặc OS có bản cập nhật, và ghi lại ngày.

## Bước 5: Thiết kế test mà agent chạy được

Agent làm kém với mục tiêu mơ hồ và làm tốt với các bước ngắn, kiểm tra được. Hãy viết test theo kiểu đó.

- Mỗi test một hành vi. "Tạo project rồi lưu" là một test, còn "thử app" thì không.
- Với mỗi bước, nêu rõ bằng chứng mong đợi: tiêu đề cửa sổ, một file trên đĩa, nội dung một hộp thoại.
- Nếu app cho phép, ưu tiên thao tác qua accessibility tree (`perform_action`, `set_value`) hơn là click theo pixel. Server có cả hai.
- Luôn gọi `get_app_state` ở đầu mỗi lượt và dùng `snapshot_id` của nó cho các thao tác trên element. ID cũ sẽ bị từ chối.
- Thêm một dòng đạt hoặc không đạt cho mỗi bước, và bảo agent dừng ngay ở lỗi đầu tiên.

## Bước 6: Thu bằng chứng và kiểm soát test chập chờn

Yêu cầu chụp screenshot sau mỗi bước. Server trả screenshot trực tiếp qua HTTP, vì `screenshot_file_path` bị từ chối ở chế độ HTTP, nên client của agent phải tự lưu chúng.

Để giảm test chập chờn, hãy khôi phục golden image trước mỗi lần chạy, chờ theo cửa sổ hoặc file thay vì sleep, và chạy mỗi test ba lần trước khi tin kết quả. Nếu test chỉ thỉnh thoảng mới đạt thì hãy sửa test: thêm một bước chờ, một selector cụ thể hơn hoặc độ phân giải cố định. Đừng bảo agent cứ thử lại cho tới khi đạt.

Để giữ lại một lần chạy lỗi, [Subclip](subclip:inline-failing-run-clip) là trình edit video bằng AI có thể kết nối MCP server, nên bạn có thể cắt bản quay màn hình thành một clip đính vào issue.

## Thử với một agent

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `Cannot open display` | `DISPLAY` chưa đặt hoặc sai phiên | Chạy server từ một terminal bên trong phiên desktop |
| Đăng nhập xrdp ra màn hình đen | Script khởi động phiên bị lỗi | Xem [RDP từ Mac vào Linux](/blogs/rdp-from-mac-to-linux) |
| `doctor` báo không có AT-SPI | Xvfb trần hoặc không có session bus | Chạy window manager và `dbus-run-session`, hoặc dùng XFCE |
| `404 Session not found` | Phiên không hoạt động quá một giờ | Khởi tạo lại phiên MCP |
| `403` từ server | Thiếu `--allowed-host`, hoặc có header `Origin` | Thêm tên host, hoặc giữ loopback và dùng tunnel |
| Agent mất desktop giữa chừng | Khóa màn hình hoặc screensaver | Tắt cả hai trong golden image |
| Mỗi lần chạy ra một kết quả khác | Không reset giữa các lần chạy | Khôi phục golden image trước |

## Bảo mật

Server có thể click, gõ phím, đọc màn hình và, nếu bật, chạy lệnh shell. Hãy coi như mọi thứ trên máy đều lộ ra cho agent.

- Chạy test bằng một user dùng một lần trong VM hoặc trên máy bạn có thể xóa sạch. Snapshot hoặc tạo image trước.
- Đừng để SSH key, phiên trình duyệt, credential cloud hay token nào trên máy đích.
- Để `COMPUTER_USE_LINUX_ENABLE_SHELL` ở trạng thái chưa đặt.
- Bind vào `127.0.0.1`, bắt buộc dùng bearer token và đi vào qua SSH tunnel. Không bao giờ mở cổng 5200 hay bất kỳ cổng MCP nào ra internet, càng không bao giờ trên địa chỉ public của một instance cloud.
- README của Hybrid Computer Use từ Microsoft khuyên chạy các tác vụ không đáng tin trên một desktop riêng hoặc một VM dùng xong bỏ.

## Câu hỏi thường gặp

### Tôi có cần VM để chạy Linux MCP server không?
Không. Một máy Ubuntu riêng vẫn chạy được nếu nó có phiên đồ họa. VM chủ yếu cho bạn snapshot để reset.

### Tôi có thể dùng Ubuntu server headless không?
Chỉ sau khi bạn thêm desktop. Cài XFCE và xrdp, hoặc một màn hình ảo kèm window manager và session bus, để có thứ để điều khiển.

### Hypervisor nào tốt nhất cho việc này?
Loại nào cho bạn snapshot và một mạng riêng tới Mac đều được. UTM miễn phí và được hướng dẫn ở đây, còn phần thiết lập MCP thì giống nhau trên Parallels, VMware Fusion hay VirtualBox.

### Làm sao để test của agent chạy lặp lại được?
Bắt đầu mỗi lần chạy từ một golden image, cố định độ phân giải và theme, chờ theo điều kiện thay vì timer, và chạy mỗi test nhiều lần.

### Cái này chạy được trong CI không?
Về nguyên tắc là được, với màn hình ảo và một runner do bạn kiểm soát. Mình chưa test, và hướng dùng Xvfb vẫn chưa được xác nhận.

## Bước tiếp theo

Hãy chạy tay một lần theo bài về UTM rồi mới tự động hóa. Xem [bài về UTM](/blogs/utm-mcp-server-linux-test-automation), [bài về Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control) và các bài tương tự cho Windows và macOS: [MCP server máy ảo cho Windows](/blogs/virtual-machine-mcp-server-windows-test-automation) và [cho macOS](/blogs/virtual-machine-mcp-server-macos-test-automation).

Nếu bạn tự đăng các bài viết về test automation, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi thứ hạng và lượt trích dẫn trên AI search cho chúng.
