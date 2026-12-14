---
title: Dùng RDP từ Mac để điều khiển desktop Linux (Ubuntu)
seoTitle: RDP từ Mac sang Linux: cài xrdp với XFCE
description: Cài xrdp với XFCE trên Ubuntu, kết nối từ macOS bằng Windows App, sửa lỗi màn hình đen và biết khi nào GNOME Remote Desktop hay VNC hợp hơn.
category: Truy cập từ xa
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: remote desktop mac sang linux
keywords: [rdp từ mac sang linux, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp màn hình đen, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, nên bạn có thể biến bản ghi một phiên Linux từ xa thành clip demo hoặc clip báo lỗi ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng từ khóa và lượt trích dẫn trên AI search qua web app, REST API và MCP, giúp bạn biết bài hướng dẫn truy cập từ xa có được tìm thấy hay không.
---

Bài này hướng dẫn bạn xem và dùng desktop Ubuntu từ Mac qua RDP: cài `xrdp` và XFCE trên Ubuntu, kết nối bằng Windows App của Microsoft, rồi sửa lỗi màn hình đen quen thuộc. Đây cũng là cách dễ nhất để cho một máy Ubuntu headless có desktop mà agent điều khiển được qua MCP server.

Các lệnh lấy từ tài liệu Ubuntu, xrdp và các bài viết của cộng đồng, kiểm tra ngày 2026-11-17. Mình chưa tự chạy đúng bộ cài này trên Linux. Chỗ nào mình không kiểm chứng được thì có ghi chú rõ.

![Sơ đồ: Windows App trên Mac thêm PC bằng <vm-ip> rồi kết nối qua RDP ở TCP 3389 tới dịch vụ xrdp trên Ubuntu. xrdp đọc ~/.xsession có xfce4-session và mở một phiên X11 XFCE mới cho mỗi lần đăng nhập, nơi có thể chạy một MCP server điều khiển desktop. Ghi chú: khác mạng thì dùng tunnel ssh -N -L 3390:127.0.0.1:3389, còn nếu bị màn hình đen thì dùng XFCE thay vì GNOME và đăng xuất phiên local.](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## Trả lời nhanh

1. Trên Ubuntu: `sudo apt install -y xfce4 xfce4-goodies xrdp`
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. Chỉ mở cổng 3389 nếu `ufw` đang bật: `sudo ufw allow 3389/tcp`
5. Trên Mac, mở Windows App, chọn Add PC, nhập IP của máy Ubuntu rồi đăng nhập bằng username và mật khẩu Ubuntu.
6. Đảm bảo user đó không đồng thời đang đăng nhập ở màn hình vật lý hoặc console.

## Bạn cần gì

Bạn cần một máy Ubuntu có user đã đặt mật khẩu, địa chỉ IP của nó (`ip -br addr`) và một chiếc Mac cùng mạng. Máy ảo UTM ở chế độ Shared Network thường có địa chỉ dạng `192.168.x.x`. Có SSH ([SSH vào VM Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac)) thì cài dễ hơn, vì bạn dán lệnh thẳng từ terminal trên Mac được.

RDP hợp khi bạn muốn một cửa sổ dùng mượt như app thường, có clipboard và độ phân giải động. Còn nếu bạn cần xem đúng phiên đang chạy trên máy, hãy đọc phần VNC bên dưới.

## Bước 1: Cài xrdp và một desktop nhẹ

xrdp là RDP server mã nguồn mở cho Linux. Mỗi lần đăng nhập, nó mở một phiên desktop X11 mới, nên chọn desktop nhẹ như XFCE là ổn định nhất. XFCE đi kèm xrdp cũng là cách mà hướng dẫn remote desktop cho Ubuntu của Microsoft dùng.

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

Nếu trình cài đặt hỏi thì chọn `lightdm` hoặc `gdm3`. Với xrdp thì chọn cái nào cũng được, vì phiên từ xa không dùng login manager.

## Bước 2: Bảo xrdp khởi động XFCE

```bash
echo "xfce4-session" > ~/.xsession
```

Chạy lệnh này bằng user sẽ đăng nhập từ xa, đừng chạy bằng root. `startwm.sh` mặc định của xrdp tìm `~/.xsession` trước tiên. Nếu muốn dùng GNOME, hãy chọn phiên chạy trên Xorg. GNOME trên xrdp là nguồn gây màn hình đen và các hộp thoại lạ phổ biến nhất, nên mình chỉ thử nó sau khi XFCE đã chạy được.

## Bước 3: Sửa quyền chứng chỉ và bật dịch vụ

xrdp đọc một TLS key trong `/etc/ssl/private`. Thêm user `xrdp` vào nhóm `ssl-cert` là cách sửa chuẩn, giống phần lớn hướng dẫn xrdp trên Ubuntu.

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

Bạn sẽ thấy `active (running)`. Server lắng nghe ở TCP 3389.

## Bước 4: Mở firewall nếu đang bật

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

Nếu `ufw` báo `inactive` thì bỏ qua lệnh thứ hai. Nếu được, hãy giới hạn rule cho đúng địa chỉ Mac của bạn bằng `sudo ufw allow from <mac-ip> to any port 3389 proto tcp`. Trên Shared Network của UTM, Mac là phía host của mạng ảo, nhưng mình chưa kiểm tra địa chỉ của nó. Hãy tra địa chỉ thật (ví dụ bằng `ipconfig getifaddr` trên Mac) trước khi dùng.

## Bước 5: Kết nối bằng Windows App trên Mac

Windows App của Microsoft là app macOS thay thế Microsoft Remote Desktop. Trang tổng quan của Microsoft nói Windows App cho macOS có thể kết nối tới một PC từ xa, và bạn dùng được cho PC từ xa mà không cần đăng nhập. Microsoft ghi tài liệu này cho thiết bị Windows. Kết nối tới xrdp trên Linux là cách dùng RDP thông thường nhưng Microsoft không ghi tài liệu, nên hãy coi đây là cách cộng đồng đã xác nhận chứ không phải được hỗ trợ chính thức.

1. Cài Windows App từ Mac App Store.
2. Bấm `+`, rồi Add PC.
3. Nhập IP của máy Ubuntu vào PC name (chính là `<vm-ip>` bạn tìm được bằng `ip -br addr`).
4. Lưu lại, rồi bấm đúp vào mục vừa tạo.
5. Chấp nhận cảnh báo chứng chỉ ở lần kết nối đầu tiên.
6. Ở màn hình đăng nhập của xrdp, chọn `Xorg`, rồi nhập username và mật khẩu Ubuntu.

Bạn sẽ thấy desktop XFCE. Lần đăng nhập đầu có thể mất vài giây.

## Bước 6: Sửa clipboard và độ phân giải

Clipboard và độ phân giải động chạy qua các kênh của RDP. Trong Windows App, hãy xem phần cài đặt thiết bị để bật chuyển tiếp clipboard và một tùy chọn độ phân giải như dynamic resolution. Trang tổng quan của Microsoft liệt kê độ phân giải màn hình tùy chỉnh và độ phân giải động trong các tính năng của Windows App. Nếu clipboard ngừng hoạt động, hãy đăng xuất rồi đăng nhập lại, vì tiến trình hỗ trợ clipboard chạy theo từng phiên.

## Dùng GNOME Remote Desktop thay thế (Ubuntu 24.04 trở lên)

Ubuntu mới có sẵn `gnome-remote-desktop`, dùng để chia sẻ desktop đang chạy hoặc cung cấp đăng nhập từ xa. Đường dẫn trong cài đặt của upstream cho GNOME 46 là Settings, System, Remote Desktop. Tùy chọn Remote Login chạy như một dịch vụ hệ thống và chỉ hoạt động qua RDP.

Đăng nhập từ xa kiểu headless vẫn còn trục trặc. Một bug trên Launchpad của gnome-remote-desktop báo lỗi RDP headless với `mstsc` của Windows kết thúc bằng màn hình đen (LP #2141992), và một bug khác báo màn hình trống trên 24.04 (LP #2089611). Bản cập nhật gói `gnome-remote-desktop 46.3-0ubuntu1.2` vào tháng 1 năm 2026 được cho là đã backport phiên headless bền vững. Mình chưa thử cái nào trong số này. Với server, xrdp cùng XFCE hiện vẫn là đường dễ đoán hơn.

## Khi nào nên dùng VNC

Chọn VNC khi bạn cần thấy đúng những gì đang hiện trên màn hình vật lý, hoặc khi máy đích chạy Wayland mà bạn không đổi được. Với xrdp, mỗi user mặc định có một phiên riêng, còn VNC thường phản chiếu duy nhất một desktop. Mình đã so sánh hai giao thức trong [VNC vs RDP](/blogs/vnc-vs-rdp).

## Thử với một agent

Khi đã đăng nhập được, chính phiên đó có thể chạy một MCP server điều khiển desktop. Hãy khởi động nó từ terminal bên trong phiên xrdp, vì display nằm ở đó ([cài Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control)). Sau đó giao việc cho agent:

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

Nếu muốn quay lại lần chạy để làm báo cáo lỗi, [Subclip](subclip:inline-remote-session-clip) là trình edit video bằng AI có thể kết nối MCP server và cắt bản quay màn hình thành một clip ngắn.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Màn hình đen sau khi đăng nhập, rồi bị ngắt kết nối | Phiên không khởi động được hoặc desktop là GNOME | Dùng XFCE với `~/.xsession`; xem `~/.xsession-errors` và `/var/log/xrdp-sesman.log` |
| Màn hình đen chỉ khi bạn cũng đang đăng nhập tại máy | Cùng user đang đăng nhập sẵn trên console | Đăng xuất phiên local, hoặc dùng user khác |
| Kết nối lỗi hoặc hết thời gian chờ | xrdp không chạy, sai IP hoặc `ufw` chặn 3389 | `systemctl status xrdp`; `sudo ufw allow 3389/tcp` |
| Hiện màn hình đăng nhập nhưng cứ bị lặp lại | Sai mật khẩu, hoặc `~/.xsession` thuộc về user khác | Chạy lại bước `.xsession` bằng đúng user |
| `Oh no! Something has gone wrong` (GNOME) | Phiên GNOME không khởi động được trong môi trường xrdp | Dùng XFCE; dòng lỗi này được báo khá nhiều, mình chưa tái hiện được |
| Liên tục hiện hộp thoại "Authentication required to create a color managed device" | Rule polkit của colord | Gặp nhiều với xrdp trên Ubuntu; một rule polkit sẽ sửa được, mình chưa kiểm chứng |
| Lỗi quyền chứng chỉ hoặc key trong log của xrdp | `xrdp` không đọc được TLS key | `sudo adduser xrdp ssl-cert`, rồi restart xrdp |
| Clipboard không đồng bộ | Tiến trình hỗ trợ của phiên đã dừng | Đăng xuất rồi đăng nhập lại; kiểm tra cài đặt clipboard trong Windows App |

## Bảo mật

RDP mở ra một phiên đăng nhập tương tác đầy đủ, và MCP server điều khiển desktop bên trong có thể click, gõ phím và đọc file. Hãy giữ cả hai ở chế độ riêng tư.

- Dùng một user Ubuntu dùng một lần trên VM có snapshot để khôi phục.
- Đừng bao giờ forward cổng 3389 trên router hay mở nó ra internet. RDP là mục tiêu tấn công phổ biến.
- Nếu cần truy cập qua mạng khác, hãy tunnel: `ssh -N -L 3390:127.0.0.1:3389 user@IP`, rồi kết nối Windows App tới `127.0.0.1:3390`.
- Dùng mật khẩu mạnh và đừng để SSH key, phiên trình duyệt hay token trong VM.
- Bind mọi MCP server trong phiên vào `127.0.0.1`.

## Câu hỏi thường gặp

### Làm sao để remote desktop từ Mac sang Linux?
Cài `xrdp` trên Ubuntu, thiết lập phiên XFCE, rồi kết nối bằng Windows App trên Mac qua IP của máy Ubuntu. Đăng nhập bằng username và mật khẩu Ubuntu.

### Windows App có chạy được với xrdp không?
Windows App kết nối tới PC từ xa qua RDP, và xrdp nói giao thức RDP. Microsoft ghi tài liệu cho đích là Windows, nên việc dùng với Linux là do cộng đồng xác nhận chứ chưa có tài liệu chính thức.

### Tại sao xrdp bị màn hình đen?
Nguyên nhân thường gặp là desktop không khởi động được trong xrdp (hay gặp nhất là GNOME), hoặc cùng user đang đăng nhập tại máy. Hãy dùng XFCE qua `~/.xsession` và đăng xuất khỏi phiên console.

### Nên dùng XFCE hay GNOME cho xrdp?
Bắt đầu với XFCE. Nó nhẹ hơn và dễ đoán hơn dưới xrdp. GNOME chạy được ở một số cấu hình, nhưng lại là nguồn của rất nhiều ca màn hình đen được báo cáo.

### xrdp dùng cổng nào?
TCP 3389. Chỉ mở nó trong `ufw` cho các địa chỉ tin cậy, hoặc tunnel qua SSH.

## Bước tiếp theo

Kết hợp bài này với [SSH vào VM Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac) để truy cập an toàn, và [hướng dẫn Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control) để agent tự điều khiển desktop. Nếu cần một máy test headless, xem [hướng dẫn về máy ảo](/blogs/virtual-machine-mcp-server-linux-test-automation), còn để chọn giao thức thì có [VNC vs RDP](/blogs/vnc-vs-rdp).

Nếu bạn đăng các bài hướng dẫn truy cập từ xa, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi thứ hạng và lượt trích dẫn của chúng trên AI search.
