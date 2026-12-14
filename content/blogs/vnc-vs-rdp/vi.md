---
title: VNC vs RDP: khác nhau thế nào, bảo mật ra sao và nên dùng gì từ Mac
seoTitle: VNC vs RDP: nên chọn gì từ Mac (bảo mật, tốc độ)
description: VNC vs RDP: khác nhau về giao thức, port, bảo mật, hiệu năng, kiểu phiên làm việc và nên chọn cái nào từ Mac để vào máy Windows, Linux hoặc macOS.
category: Truy cập từ xa
publishedAt: 2026-11-18T01:30:17+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 13
readTime: 9 min
primaryKeyword: vnc vs rdp
keywords: [rdp vs vnc, vnc viewer cho mac, phần mềm vnc trên mac, vnc vs rdp bảo mật, ssh tunnel vnc, chia sẻ màn hình mac]
related: [rdp-from-mac-to-linux, ssh-into-windows-vm-from-mac, ssh-into-linux-vm-from-mac, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip là trình edit video bằng AI, kết nối được MCP server và có app macOS, tiện khi bạn muốn biến một phiên remote đã quay thành video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng từ khóa và trích dẫn trên AI search, nhờ đó bạn biết một trang so sánh như bài này có được tìm thấy và trích dẫn hay không.
---

VNC và RDP đều cho bạn thấy desktop của một máy ở xa, nhưng cách hoạt động khác nhau. VNC gửi pixel của màn hình và chạy được trên gần như mọi hệ điều hành. RDP là giao thức của Microsoft, gửi lệnh vẽ, thường nhanh hơn và tích hợp với Windows tốt hơn. Trong bài này mình giải thích sự khác biệt, so sánh bảo mật và hiệu năng, rồi chỉ bạn nên dùng cái nào từ Mac.

![Sơ đồ: từ Mac, máy đích quyết định bạn dùng gì. Windows thì dùng RDP qua Windows App ở cổng 3389, có TLS và NLA. macOS thì dùng VNC qua Screen Sharing có sẵn ở cổng 5900. Linux thì dùng VNC, hoặc RDP nếu máy chạy xrdp. AI agent không cần cái nào cả, vì MCP server tự chụp màn hình. Đừng mở cổng nào ra internet, hãy dùng SSH tunnel.](https://cdn.prosamik.com/blogs/vnc-vs-rdp/vnc-vs-rdp-mac-decision-diagram-20261214.webp)

## Trả lời nhanh

- **VNC** (Virtual Network Computing, dựa trên giao thức RFB): đa nền tảng, chia sẻ một màn hình đang hiển thị, port mặc định 5900, thường không mã hóa trừ khi bạn thêm tunnel hoặc TLS.
- **RDP** (Remote Desktop Protocol): giao thức của Microsoft, tạo một phiên đăng nhập riêng trên Windows, port mặc định 3389, dùng TLS và Network Level Authentication (NLA).
- **Từ Mac vào Windows**: dùng RDP với app Windows App.
- **Từ Mac vào macOS**: dùng VNC qua app Chia sẻ màn hình (Screen Sharing) có sẵn.
- **Từ Mac vào Linux**: dùng VNC, hoặc RDP nếu máy Linux chạy xrdp.
- **Với AI agent**: không cần cái nào. MCP server tự chụp màn hình. Chỉ dùng VNC hoặc RDP để bạn xem cho tiện.

## VNC là gì?

VNC là hệ thống remote desktop dựa trên giao thức RFB (Remote Framebuffer). Server gửi nội dung màn hình, dưới dạng các hình chữ nhật pixel, tới viewer. Viewer gửi lại các sự kiện chuột và bàn phím.

Vì chỉ chuyển pixel và sự kiện nhập liệu nên nó không quan tâm ai đang vẽ ra chúng. Đó là lý do VNC chạy được trên Windows, Linux, macOS và nhiều hệ khác. Các bản triển khai phổ biến là TigerVNC, RealVNC và VNC server tích hợp trong Chia sẻ màn hình của macOS.

Số display được ánh xạ sang port. Display `:0` là port 5900, display `:1` là port 5901, cứ thế tiếp. Xác thực VNC kiểu cổ điển chỉ là một lần hỏi mật khẩu ngắn, và lưu lượng của phiên mặc định không được mã hóa.

## RDP là gì?

RDP là Remote Desktop Protocol của Microsoft. Thay vì gửi từng pixel, nó gửi các lệnh vẽ ở mức cao hơn và dùng các kênh riêng cho âm thanh, clipboard, máy in và chuyển hướng ổ đĩa. Client sẽ vẽ ngay trên máy local.

Mặc định nó lắng nghe ở port TCP 3389. Windows đời mới yêu cầu Network Level Authentication, tức xác thực bạn trước khi mở phiên đầy đủ, và mã hóa kết nối bằng TLS.

Trên Windows, RDP thường cho bạn một **phiên đăng nhập riêng**. Người đang ngồi trước màn hình thật sẽ bị khóa ra khi bạn kết nối. Windows Server có thể chạy nhiều phiên cùng lúc nếu có license phù hợp. Trên Linux, server mã nguồn mở xrdp nói được RDP nên client Windows và Mac kết nối vào được. Bạn cũng có thể host RDP trên bản Windows có hỗ trợ, như Pro, nhưng không phải Home.

## So sánh VNC và RDP

| Tiêu chí | VNC | RDP |
|---|---|---|
| Nguồn gốc | Giao thức mở (RFB) | Microsoft, độc quyền |
| Thứ được truyền | Pixel màn hình (framebuffer) | Lệnh vẽ và các kênh |
| Port mặc định | 5900 cộng số display | 3389 |
| Mã hóa mặc định | Thường không có; thêm SSH tunnel hoặc TLS | TLS, kèm NLA |
| Kiểu phiên | Thường chia sẻ màn hình đang có | Phiên đăng nhập riêng trên Windows |
| Mạng chậm | Yếu hơn, tăng theo lượng pixel thay đổi | Được tối ưu tốt hơn |
| Clipboard | Nhiều client hỗ trợ | Có sẵn, qua các kênh |
| Truyền file | Tùy bản triển khai | Chuyển hướng ổ đĩa |
| Âm thanh | Tùy bản triển khai, thường không có | Có sẵn |
| Nhiều màn hình | Hạn chế, tùy bản triển khai | Hỗ trợ |
| Hỗ trợ OS | Windows, Linux, macOS, và các hệ khác | Windows có sẵn; Linux qua xrdp; macOS chỉ có client |

Bảng này chỉ mang tính chung. Từng sản phẩm sẽ khác nhau. Ví dụ RealVNC và TigerVNC không hoạt động giống hệt nhau, và Chia sẻ màn hình của macOS có tính năng riêng.

## So sánh hiệu năng

RDP thường mượt hơn trên đường truyền chậm hoặc độ trễ cao, vì nó gửi chỉ thị và cache đồ họa. VNC phải gửi các pixel đã đổi, nên video toàn màn hình hay animation tốn băng thông hơn.

Trong mạng LAN nhanh hoặc với VM chạy ngay trên Mac của bạn, khác biệt không đáng kể. Cả hai đều ổn để dùng terminal, mở màn hình cài đặt hay xem một lượt chạy test. Còn nếu phải làm việc lâu mỗi ngày trên máy Windows ở xa thì RDP cho trải nghiệm tốt hơn.

## So sánh bảo mật

Không giao thức nào an toàn để mở thẳng ra internet. Hãy đặt cả hai sau SSH tunnel hoặc VPN.

- **VNC:** xác thực bằng mật khẩu kiểu truyền thống và mặc định không mã hóa. Ai nhìn thấy lưu lượng đều thấy được màn hình và phím bạn gõ. Một số server có thêm TLS hoặc xác thực mạnh hơn, bạn nhớ kiểm tra server của mình.
- **RDP:** Windows đời mới mặc định có mã hóa TLS và NLA. Dù vậy đây vẫn là dịch vụ bị nhắm tới rất nhiều: port 3389 mở ra ngoài sẽ hút các đợt brute-force, và trước đây từng có những lỗ hổng nghiêm trọng. Đừng mở nó ra internet.
- **Cả hai:** dùng mật khẩu mạnh và không trùng lặp, giới hạn truy cập theo IP của bạn hoặc VPN, và tắt dịch vụ khi không dùng.

Nếu chạy một trong hai qua SSH tunnel thì port ở máy từ xa không cần mở ra ngoài. Xem phần tunnel ở bên dưới.

## Chọn gì từ Mac

Lựa chọn đúng phụ thuộc vào máy đích.

### Máy đích là Windows: dùng RDP

Dùng **Windows App** của Microsoft (app cho Mac mà Microsoft cung cấp cho Remote Desktop, thay cho app Microsoft Remote Desktop cũ). Bật Remote Desktop trên máy Windows (từ bản Pro trở lên), rồi thêm một PC bằng địa chỉ của nó. RDP xử lý clipboard, âm thanh và nhiều màn hình khá tốt. Nếu máy Windows của bạn là VM, hãy đọc [SSH vào VM Windows từ Mac](/blogs/ssh-into-windows-vm-from-mac) để vào được máy trước.

### Máy đích là macOS: dùng VNC với Chia sẻ màn hình

Trên máy Mac đích, bật Chia sẻ màn hình trong Cài đặt hệ thống > Cài đặt chung > Chia sẻ. Từ Mac của bạn, mở app **Screen Sharing** (Chia sẻ màn hình), hoặc dùng Finder > Đi > Kết nối với máy chủ (Command-K) rồi nhập `vnc://hostname-or-ip`. Đây là thứ gần nhất với một "mac vnc viewer" mà bạn cần, và nó đã được cài sẵn. Với macOS guest trong UTM, xem [cách dùng UTM để tự động hóa test trên macOS](/blogs/utm-mcp-server-macos-test-automation).

### Máy đích là Linux: VNC hoặc RDP

Dùng VNC nếu máy Linux chạy một VNC server như TigerVNC. Dùng RDP nếu nó chạy xrdp, khi đó bạn có trải nghiệm client kiểu Windows với một phiên riêng. Các bước chi tiết cho RDP nằm trong [RDP từ Mac vào Linux](/blogs/rdp-from-mac-to-linux), còn truy cập SSH thì xem [SSH vào VM Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac).

## Kết nối từ macOS

Đây là các cách có sẵn để kết nối từ Mac.

Với VNC, mở Screen Sharing hoặc dùng Finder:

```text
Finder > Go > Connect to Server (Command-K)
vnc://<host-ip>
```

Với RDP, cài Windows App từ Mac App Store, thêm PC rồi đăng nhập bằng tài khoản Windows.

Nếu thích dùng terminal, bạn có thể mở địa chỉ VNC bằng:

```bash
open vnc://<host-ip>
```

macOS sẽ chuyển các link `vnc://` cho Screen Sharing.

## Bảo mật cả hai bằng SSH tunnel

SSH tunnel bọc kết nối remote desktop trong SSH, nên chỉ cần mở port 22. Với VNC:

```bash
ssh -L 5901:localhost:5900 user@host
```

Cứ để lệnh đó chạy, rồi kết nối viewer của bạn tới `vnc://localhost:5901`. Lưu lượng vào port local 5901 sẽ được chuyển qua SSH tới port 5900 trên host từ xa.

Với RDP, làm tương tự với port 3389 và trỏ client tới `localhost:3390`:

```bash
ssh -L 3390:localhost:3389 user@host
```

Nếu dịch vụ VNC hoặc RDP chỉ lắng nghe trên loopback của máy từ xa thì không ai trong mạng truy cập trực tiếp được. Đó là cách thiết lập bạn nên hướng tới.

## Dùng gì với AI agent

Không cần cái nào. Một MCP server điều khiển desktop tự chụp màn hình và gửi input ngay trên máy mà nó đang chạy. Agent không cần VNC hay RDP để nhìn thấy gì cả.

Chỉ dùng VNC hoặc RDP để bạn xem agent đang làm gì, hoặc để làm một bước cần người, như cấp quyền macOS một lần trong giao diện của VM hoặc gõ mật khẩu. Xem [cách dùng UTM để tự động hóa test trên macOS](/blogs/utm-mcp-server-macos-test-automation) để biết bước này nằm ở đâu. Nếu bạn quay lại phiên đang xem, [Subclip](subclip:inline-session-recording) là trình edit video bằng AI, kết nối được MCP server và có app macOS, nên bạn cắt bản quay thành một video hướng dẫn ngắn được.

## Danh sách chọn nhanh

- Máy đích là Windows và bạn muốn trải nghiệm tốt nhất: RDP.
- Máy đích là macOS: VNC qua Chia sẻ màn hình.
- Máy đích là Linux có desktop và bạn muốn đơn giản: VNC.
- Máy đích là Linux và bạn muốn một phiên riêng hoặc cho client Windows kết nối: xrdp qua RDP.
- Cần nhiều người dùng cùng lúc trên một host Windows: RDP trên Windows Server (nhớ kiểm tra license).
- Cần thấy chính xác thứ đang hiện trên màn hình vật lý: VNC.
- Đi qua internet: không dùng trực tiếp cái nào. Dùng SSH tunnel hoặc VPN.
- Điều khiển máy bằng AI agent: không cần cái nào, dùng MCP server.

## Câu hỏi thường gặp

### Khác biệt chính giữa VNC và RDP là gì?
VNC gửi pixel màn hình và chạy được trên nhiều hệ điều hành. RDP gửi lệnh vẽ qua các kênh và là giao thức của Microsoft, nên nhanh và nhiều tính năng hơn trên Windows.

### VNC hay RDP bảo mật hơn?
Mặc định RDP bảo mật hơn, nhờ TLS và NLA. VNC thường không mã hóa theo mặc định. Không cái nào nên mở ra internet, và cả hai đều an toàn hơn khi đặt sau SSH tunnel.

### VNC và RDP dùng port nào?
VNC dùng port 5900 cộng số display (5900 cho display 0, 5901 cho display 1). RDP dùng port TCP 3389.

### Làm sao dùng VNC trên Mac?
Mở app Screen Sharing có sẵn, hoặc dùng Finder > Đi > Kết nối với máy chủ rồi nhập `vnc://host`. Bạn không cần cài thêm viewer nào.

### Có dùng RDP từ Mac được không?
Được. Cài Windows App từ Mac App Store, thêm PC từ xa rồi kết nối qua port 3389. Các host Linux chạy xrdp cũng dùng được.

### AI agent có cần VNC hay RDP không?
Không. MCP server kiểu computer-use tự chụp màn hình và gửi input trực tiếp. Chỉ dùng VNC hoặc RDP khi bạn muốn tự xem.

## Bước tiếp theo

Thiết lập kết nối bạn cần: [RDP từ Mac vào Linux](/blogs/rdp-from-mac-to-linux), [SSH vào VM Windows từ Mac](/blogs/ssh-into-windows-vm-from-mac) hoặc [SSH vào VM Linux từ Mac](/blogs/ssh-into-linux-vm-from-mac). Để biết một bài so sánh như thế này có lên hạng cho từ khóa "vnc vs rdp" và được AI search trích dẫn hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa qua web app, REST API và MCP.
