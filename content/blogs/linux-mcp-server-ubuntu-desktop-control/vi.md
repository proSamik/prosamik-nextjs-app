---
title: Cách cài Linux MCP server để điều khiển desktop Ubuntu
seoTitle: Cài Linux MCP server để điều khiển desktop Ubuntu
description: Cài MCP server điều khiển desktop Linux trên Ubuntu, so sánh các lựa chọn thật, chọn X11 thay vì Wayland và kết nối từ Mac qua SSH tunnel để AI agent làm việc.
category: MCP server
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp server
keywords: [linux mcp, ubuntu mcp server, mcp server cho linux desktop, computer use linux, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, nên bạn có thể dựng một clip gọn cảnh agent điều khiển desktop Linux để đính vào bug report hoặc làm demo.
rankizzBlurb: Rankizz theo dõi thứ hạng từ khóa và các lượt trích dẫn trên AI search qua web app, REST API và MCP, giúp bạn kiểm tra xem một bài hướng dẫn như thế này có được tìm thấy không.
---

Xong bài này, bạn sẽ có một MCP server chạy trên desktop Ubuntu, cho phép AI agent chụp màn hình, đọc accessibility tree, click, gõ phím và focus cửa sổ. Bạn cũng biết cách kết nối tới nó từ Mac một cách an toàn. Bài này dành cho ai đã dùng agent điều khiển Windows hoặc macOS và giờ muốn bản cho Linux.

Nói thật một chút: đây là bài hướng dẫn mình nghiên cứu rồi viết lại. Các lệnh lấy từ README và tài liệu của từng dự án, mình kiểm tra ngày 2026-11-17. Mình chưa chạy đúng bộ cài Linux này. Bản Windows thì mình đã chạy (guest Windows 11 ARM64 trong UTM, `windows-mcp` qua HTTP ở cổng 8000), và bản Linux có cùng hình dạng: agent nằm trên Mac, MCP server nằm trong máy bạn muốn điều khiển. Chỗ nào mình không xác minh được từ nguồn gốc, mình sẽ nói rõ.

![Sơ đồ: trên Mac, Claude Code có mục linux-vm trỏ tới http://127.0.0.1:5200/mcp kèm bearer token. Tunnel ssh -N -L 5200 đi tới computer-use-linux mcp --listen 127.0.0.1:5200, chạy trong phiên desktop Ubuntu on Xorg. Server đọc cây accessibility AT-SPI và dùng xdotool, wmctrl, xprop cho input và cửa sổ để chụp màn hình, click và gõ trong các app desktop. Request không có token nhận 401, chứng tỏ tunnel đã thông. Wayland cần setup nhiều hơn, nên hãy bắt đầu với X11.](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## Quick answer

Đường ngắn nhất đã có tài liệu là `computer-use-linux` trên phiên X11 của Ubuntu, lắng nghe ở localhost và truy cập qua SSH tunnel.

1. Đăng nhập Ubuntu 24.04 bằng "Ubuntu on Xorg" (hoặc dùng XFCE).
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. Tạo file token rồi chạy `computer-use-linux mcp --listen 127.0.0.1:5200` bên trong phiên desktop.
5. Trên Mac: `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP`
6. Thêm `http://127.0.0.1:5200/mcp` vào MCP client của bạn kèm bearer token.

## Linux MCP server điều khiển desktop là gì

MCP server điều khiển desktop cho agent những đầu vào giống như người dùng có: màn hình, chuột, bàn phím và cửa sổ. Nó khác với shell MCP server hay SSH MCP server, loại chạy được lệnh nhưng không nhìn thấy hay click được vào ứng dụng GUI. Muốn test một ứng dụng GUI trên Linux, bạn cần loại đầu. Còn để cài package và đọc log thì loại sau là đủ, và bạn có thể dùng cả hai.

Hầu hết server trên Linux dựa vào ba lớp. AT-SPI cho một cây có cấu trúc gồm nút và ô nhập. Các công cụ X11 như `xdotool` và `wmctrl` gửi input và quản lý cửa sổ. Một đường chụp màn hình lấy ảnh pixel.

## Các lựa chọn thật

Mình đã đối chiếu từng cái với trang gốc của nó. Cột transport rất quan trọng, vì agent của bạn nằm ở máy khác.

| Server | Hỗ trợ Linux | Transport | Ghi chú |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME, KDE, Hyprland, niri, COSMIC, i3, Sway, X11 thông thường | mặc định stdio; HTTP với `--listen` | Rust, MIT, có trên npm và crates.io. X11 chạy được nhưng không phải mục tiêu chính |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | Linux X11 qua AT-SPI2, X11, XTest; cả macOS và Windows | chỉ stdio (theo tài liệu) | MIT. Bạn tự build binary Linux từ mã nguồn Go. README khuyên dùng VM dùng một lần |
| gui-user (Yaskawa-Global) | X11 qua AT-SPI2 và xdotool | chưa kiểm tra | Có trong danh sách của Glama; mình chưa xác minh |
| desktop-mcp | Package cùng tên trên PyPI có vẻ chỉ dành cho Windows | n/a | Mình không xác nhận được bản build Linux nên bỏ ra |

Nếu bạn thấy `desktop-mcp` hay `linux-computer-use` trong các bài tổng hợp khác, hãy coi như chưa được xác minh. Mình không tìm được trang gốc nào xác nhận được cho desktop Linux.

## Chọn X11 trước, đừng chọn Wayland

X11 là đường dễ để bắt đầu, vì `xdotool`, `wmctrl` và XTest click và gõ phím mà không cần xin phép. Trên Wayland, mặc định một ứng dụng không được phép chèn input vào cửa sổ khác. `computer-use-linux` xử lý chuyện này qua `/dev/uinput`, RemoteDesktop portal hoặc một extension của GNOME Shell, nghĩa là cài đặt nhiều hơn và phải đăng xuất rồi đăng nhập lại.

Có một cái bẫy. Ubuntu 25.10 trở lên đã bỏ phiên GNOME Xorg, nên màn hình đăng nhập không còn mục "Ubuntu on Xorg". Ubuntu 22.04 và 24.04 không bị ảnh hưởng. Nếu bạn dùng bản mới hơn, hãy cài Xubuntu hoặc thêm XFCE (`sudo apt install xfce4`) rồi chọn phiên đó.

## Bước 1: Có một phiên desktop X11

Bạn cần một phiên đồ họa đã đăng nhập, không chỉ một shell. Trên Ubuntu 24.04, hãy đăng xuất, bấm vào tên bạn, bấm biểu tượng bánh răng rồi chọn "Ubuntu on Xorg". Kiểm tra lại:

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

Bạn sẽ thấy `x11` và một giá trị như `:0`. Nếu thấy `wayland`, tức là bạn đang ở sai phiên.

Trên máy headless thì chưa có phiên nào cả. Xem [bài hướng dẫn virtual machine MCP server](/blogs/virtual-machine-mcp-server-linux-test-automation) để dựng XFCE với xrdp hoặc màn hình ảo.

## Bước 2: Cài server và các công cụ X11

Cài các công cụ mà README gốc liệt kê cho X11 (`xdotool` để gửi input, `wmctrl` và `xprop` cho cửa sổ). `xprop` nằm trong `x11-utils`.

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

Bạn sẽ thấy danh sách subcommand, trong đó có `mcp`, `doctor` và `setup`. Binary dựng sẵn cần glibc 2.28 trở lên, Ubuntu 22.04 và 24.04 đều có. Còn việc mọi bản phát hành đều có binary ARM64 dựng sẵn hay không thì chưa xác minh. Nếu npm không tìm thấy, `cargo install computer-use-linux` sẽ build từ mã nguồn.

Một câu trả lời chat trước đó còn gợi ý thêm `scrot`, `imagemagick` và `zenity`. README mình đọc không liệt kê chúng là bắt buộc, nên mình bỏ ra khỏi bộ cài cơ bản.

## Bước 3: Chạy kiểm tra readiness

Chạy lệnh này bên trong phiên desktop, bằng đúng user đang đăng nhập:

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

Theo tài liệu gốc, `can_register_mcp_tools`, `can_build_accessibility_tree`, `can_send_development_input` và `can_query_windows` phải là `true`, còn `blockers` phải rỗng. Lệnh `doctor` không chụp màn hình, nên đường chụp màn hình có thể hiện `unverified` cho tới khi agent chụp lần đầu.

## Bước 4: Chạy server để Mac kết nối tới được

`computer-use-linux` mặc định dùng stdio. Với agent ở xa, hãy chạy chế độ HTTP của nó trên loopback kèm token:

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

Theo README, endpoint là `/mcp`, client gửi `Authorization: Bearer <token>`, và thiếu hoặc sai token sẽ trả về 401. Bind vào địa chỉ không phải loopback như `0.0.0.0` còn cần thêm `--allowed-host NAME` cho từng hostname của client. Chế độ HTTP từ chối khởi động nếu đã đặt `COMPUTER_USE_LINUX_ENABLE_SHELL=1`. Cổng này là HTTP thường, nên hãy giữ nó ở loopback và đi qua tunnel.

Hãy khởi động từ một terminal trong phiên desktop. Server cần D-Bus và AT-SPI của phiên đó, thứ mà một lần đăng nhập SSH trần không có.

## Bước 5: Kết nối từ Mac

Có ba đường. Mình liệt kê theo thứ tự mình sẽ thử.

1. **SSH tunnel tới HTTP server (chỉ những phần đã có tài liệu).** Giữ bind ở `127.0.0.1` và forward cổng. Xem [SSH vào Linux VM từ Mac](/blogs/ssh-into-linux-vm-from-mac).
2. **HTTP trực tiếp trong mạng riêng.** Bind vào địa chỉ của VM kèm `--allowed-host` và token. Cách này giống bộ cài Windows của mình, nơi Mac kết nối tới `http://<vm-ip>:8000/mcp`.
3. **stdio qua SSH hoặc một bridge.** Với các server chỉ có stdio như Hybrid Computer Use, có thể chạy kiểu `ssh user@host computer-use-linux mcp` hoặc dùng bridge như `supergateway` hay `mcp-proxy`. Tài liệu gốc của `supergateway` ghi `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` với endpoint ở `/mcp`. `mcp-proxy` ghi `mcp-proxy --port=8080 -- <cmd>` và mặc định bind vào `127.0.0.1`. Mình không xác minh được cái nào trong hai cái này chạy được với một server điều khiển desktop. Cách chạy stdio qua SSH cũng chưa xác minh, và nó còn phải truyền theo `DISPLAY`, `DBUS_SESSION_BUS_ADDRESS` và `XDG_RUNTIME_DIR`.

Với đường 1, mở tunnel trên Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

Rồi kiểm tra. Một request thô không có token sẽ bị từ chối:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Theo README, bạn sẽ thấy `401`. Trên Windows, cùng phép kiểm tra đó trả về `400 Bad Request: Missing session ID`. Dù là lỗi nào, một lỗi HTTP trả về nhanh nghĩa là Mac đã chạm tới server.

## Bước 6: Kết nối agent trên Mac

Với Claude Code, thêm server qua HTTP kèm header token:

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

Các client khác nhận cùng hai giá trị này, một URL và một bearer header. Mình đặt tên mục này là `linux-vm`, khớp với mục `windows-vm` của mình.

## Thử với một agent

Dán đoạn này vào agent. Chỉ chạy trên snapshot của một máy dùng một lần.

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

Server còn có `list_windows`, `click`, `type_text`, `press_key` và `perform_action`. Lưu ý là `get_app_state` nên được gọi đầu tiên ở mỗi lượt, đúng như hướng dẫn của chính server.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `401` từ curl | Không có bearer token | Bình thường. Gửi `Authorization: Bearer <token>` từ client |
| `403` từ server | Host không được phép, hoặc có header `Origin` | Thêm `--allowed-host NAME`; client chạy trong trình duyệt không được hỗ trợ |
| `404 Session not found` | Phiên rảnh bị hết hạn sau một giờ | Khởi tạo lại phiên MCP |
| `doctor` báo blockers | Thiếu AT-SPI hoặc D-Bus, hoặc sai phiên | Chạy `computer-use-linux setup`, khởi động từ phiên desktop |
| Server không chịu khởi động ở chế độ HTTP | Đã đặt `COMPUTER_USE_LINUX_ENABLE_SHELL=1` | Bỏ biến đó, hoặc dùng stdio |
| `can_query_windows` false trên GNOME Wayland | Thiếu Shell extension | Chạy `computer-use-linux setup-window-targeting`, đăng xuất rồi đăng nhập lại, hoặc chuyển sang Xorg |
| Click vào element bị từ chối | `snapshot_id` đã cũ | Gọi lại `get_app_state` và dùng ID mới |

## Bảo mật

Một server điều khiển desktop có thể click, gõ phím, đọc các file đang hiện trên màn hình và, nếu bật, chạy lệnh shell. Hãy coi cái máy đó là máy dùng một lần.

- Dùng một user Ubuntu dùng một lần và một snapshot hoặc bản clone để quay lui.
- Đừng để SSH key, phiên trình duyệt hay API token nào trên máy đó.
- Để `run_shell` ở trạng thái tắt. Nó chạy với toàn quyền của user chạy server.
- Bind vào `127.0.0.1`, dùng bearer token và vào qua tunnel. Đừng bao giờ mở cổng ra internet hay router.
- README của Hybrid Computer Use từ Microsoft nói các tác vụ không đáng tin nên chạy trên một desktop riêng hoặc VM dùng một lần.

Muốn quay lại một lần chạy để đính vào bug report, [Subclip](subclip:inline-agent-run-clip) là trình edit video bằng AI có thể kết nối MCP server, tiện để biến bản quay màn hình agent thành một clip ngắn.

## Câu hỏi thường gặp

### Có MCP server cho Linux không?
Có. `computer-use-linux` và Hybrid Computer Use của Microsoft đều điều khiển được desktop Linux. Cũng có các shell và SSH MCP server, nhưng chúng không nhìn thấy hay click được vào GUI.

### Linux MCP server có chạy trên Wayland không?
`computer-use-linux` hỗ trợ một số desktop Wayland, nhưng input đi qua `/dev/uinput`, một portal hoặc một GNOME Shell extension. X11 cần ít cài đặt hơn, nên hãy bắt đầu từ đó.

### Agent trên Mac có dùng được MCP server chỉ hỗ trợ stdio không?
Về nguyên tắc là được, bằng cách chạy nó qua SSH hoặc bọc bằng một bridge stdio sang HTTP. Mình chưa xác minh đường này với một server điều khiển desktop. `computer-use-linux` tránh được vấn đề này nhờ chế độ HTTP riêng qua `--listen`.

### Nên chọn computer-use-linux hay Hybrid Computer Use?
Chọn `computer-use-linux` nếu bạn muốn cài bằng package và có chế độ HTTP từ xa. Chọn Hybrid Computer Use nếu bạn muốn một MCP server dùng chung cho Linux, macOS và Windows và không ngại build từ mã nguồn cho stdio cục bộ.

### Mình có cần VM không?
Không. Một máy Ubuntu riêng vẫn chạy tốt, miễn là có phiên đồ họa. VM chỉ giúp việc snapshot dễ hơn.

## Bước tiếp theo

Nếu máy Linux của bạn là một guest UTM, hãy làm theo [hướng dẫn UTM](/blogs/utm-mcp-server-linux-test-automation). Muốn một bộ test không phụ thuộc hypervisor, đọc [hướng dẫn virtual machine](/blogs/virtual-machine-mcp-server-linux-test-automation). Bản tương đương cho Windows là [Windows MCP server for Mac](/blogs/windows-mcp-server-for-mac-utm-vm), còn cho macOS là [macOS MCP server computer use](/blogs/macos-mcp-server-computer-use).

Nếu bạn cũng đăng một bài hướng dẫn kiểu này, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem nó có lên top và được AI search trích dẫn không.
