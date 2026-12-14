---
title: Cách dùng Cloudflare Tunnel: đưa app local, máy tính ở nhà và Coolify ra internet
seoTitle: Cloudflare Tunnel: đưa app local và Coolify lên mạng
description: Cài Cloudflare Tunnel với cloudflared để public app local, máy tính ở nhà hay server Coolify mà không cần mở port, kèm rule Access và các giới hạn cần biết.
category: Triển khai
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, public localhost ra internet, truy cập server tại nhà không mở port, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn chỉ cần quay phần cài tunnel một lần rồi gửi cho đồng đội như một video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt trích dẫn của bài viết trên AI search, rất hữu ích khi site tự host sau tunnel bắt đầu có traffic.
---

Cloudflare Tunnel cho phép một máy public web app, SSH server hay remote desktop ra internet mà không cần mở bất kỳ port inbound nào. Một chương trình nhỏ tên `cloudflared` chạy trên máy của bạn và tự tạo kết nối outbound tới Cloudflare, rồi Cloudflare đưa khách truy cập quay lại qua chính kết nối đó. Trong bài này mình sẽ chỉ cách dùng nó cho dev server trên laptop, máy tính ở nhà và server Coolify trên VPS.

Bạn cần một domain đã trỏ nameserver về Cloudflare, một tài khoản Cloudflare miễn phí và một máy có thể tạo kết nối outbound.

![Sơ đồ: trên máy của bạn, dù là laptop, PC ở nhà hay VPS, cloudflared chạy như một service và mở kết nối đi ra qua port 7844 tới mạng Cloudflare. Khách truy cập app.example.com, Cloudflare lo HTTPS, bản ghi DNS và chính sách Access, rồi gửi traffic ngược qua tunnel tới service local ở http://localhost:3000. Firewall chặn toàn bộ traffic đi vào.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## Trả lời nhanh

Trong dashboard Cloudflare, vào Networking, Tunnels, tạo tunnel, chạy lệnh cài đặt mà dashboard hiện ra trên máy của bạn, rồi thêm một route Published application để map hostname tới một địa chỉ local như `http://localhost:3000`. Khi kết nối xong, tunnel sẽ hiện Healthy. Bạn không cần mở gì trên router hay firewall của VPS.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Phần mềm tunnel | `cloudflared`, daemon connector |
| Quản lý qua | Dashboard Cloudflare (tunnel quản lý từ xa) |
| Domain | Đã thêm vào Cloudflare, nameserver trỏ về Cloudflare |
| Đích | App chạy ở `localhost`, máy tính ở nhà, VPS chạy Coolify |
| Yêu cầu outbound | Máy phải kết nối được tới Cloudflare qua port 7844 |

## Cách hoạt động

Theo tài liệu của Cloudflare, `cloudflared` tạo một kết nối outbound từ origin của bạn, đi qua firewall, tới mạng toàn cầu của Cloudflare, rồi traffic chạy hai chiều qua chính kết nối đó. Nhờ vậy bạn có thể chặn toàn bộ traffic inbound mà origin vẫn truy cập được thông qua Cloudflare. Đa số firewall vốn đã cho phép traffic outbound, nên cách này chạy được cả sau router gia đình hay CGNAT của nhà mạng, những nơi không thể port forward.

Tunnel là một object tồn tại lâu dài, và bạn có thể chạy nhiều connector cho một tunnel. Mỗi connector gửi traffic tới data center gần nó nhất của Cloudflare. Một tunnel có thể public HTTP server, SSH server, remote desktop và các giao thức khác.

## Vì sao nên dùng ngay từ đầu

- **Không mở port.** IP thật của server không còn là mục tiêu, vì không có gì phản hồi ở port 80 hay 443.
- **Chạy được sau NAT.** Máy tính ở nhà hay laptop vẫn serve được site mà không cần sửa router hay IP tĩnh.
- **HTTPS miễn phí** ở edge của Cloudflare, cộng thêm caching, WAF và rule rate limit trong cùng một tài khoản.
- **DNS gói gọn một chỗ.** Hostname được tạo sẵn khi bạn thêm route.

Đánh đổi cũng có thật. Traffic đi qua Cloudflare, bạn có thêm một thứ để phụ thuộc (Cloudflare hoặc connector sập thì site cũng sập), và với upload lớn hay streaming thì phải tuân theo điều khoản sử dụng của Cloudflare. Hãy đọc các điều khoản đó trước khi đưa video hay file hosting qua tunnel.

## Bước 1: tạo tunnel

1. Trong dashboard Cloudflare, vào **Networking > Tunnels** và chọn **Create a tunnel**.
2. Đặt tên theo thứ nó kết nối tới, ví dụ `home-lab` hoặc `vps-apps`.
3. Chọn hệ điều hành rồi chạy lệnh cài đặt mà dashboard hiển thị ngay trên máy đó. Hãy dùng đúng lệnh của dashboard, vì nó chứa secret token của tunnel và cú pháp service chính xác.
4. Chờ kết nối xong rồi làm tiếp.

Đừng bao giờ dán token này vào repo, chat hay cho AI agent. Hãy coi nó như mật khẩu: ai có token là chạy được connector cho tunnel của bạn. Nếu bị lộ, hãy xóa tunnel và tạo lại.

## Bước 2: cài cloudflared (theo từng OS)

| OS | Cách làm |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Package repository của Cloudflare, hoặc file `.deb` / `.rpm` từ bản release mới nhất trên GitHub |
| Windows | File `.msi` từ bản release mới nhất trên GitHub (Windows không tự cập nhật nên bạn phải update thủ công) |

Sau đó chạy lệnh từ dashboard. Lệnh này cài `cloudflared` thành một service, để tunnel tự chạy khi khởi động máy và tự kết nối lại sau khi mất mạng. Kiểm tra:

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

Trên dashboard, tunnel phải hiện `Healthy`. Nếu thấy `Inactive`, `Down` hoặc `Degraded`, việc đầu tiên là kiểm tra xem máy có kết nối được tới Cloudflare qua port outbound 7844 không.

## Bước 3: public một app

1. Mở **Networking > Tunnels**, chọn tunnel của bạn rồi vào **Routes**.
2. Chọn **Add route**, sau đó chọn **Published application**.
3. Nhập subdomain và chọn domain, ví dụ `app` và `example.com`.
4. Đặt **Service URL**, ví dụ `http://localhost:3000` cho dev server Next.js.
5. Lưu lại rồi mở `https://app.example.com`.

Cloudflare tự tạo DNS record cho bạn. Path bạn thêm vào route sẽ không bị cắt, nên app nhận được path đầy đủ. Subdomain nhiều cấp thì cần có Advanced Certificate trước.

## Trường hợp 1: dev server trên laptop

Chạy `npm run dev`, public `http://localhost:3000` rồi chia sẻ URL để review nhanh hoặc test webhook. Xong việc thì tắt tunnel. Nếu cần link dùng một lần mà không phải setup gì, `cloudflared tunnel --url http://localhost:3000` sẽ mở một quick tunnel với địa chỉ ngẫu nhiên (xem giới hạn trong tài liệu Cloudflare, vì nó chỉ dành để test).

## Trường hợp 2: máy tính hoặc server ở nhà

Một máy tính ở nhà sau router thông thường vẫn có thể truy cập từ bất kỳ đâu:

- Web app: một route Published application tới port local.
- SSH: public `ssh://localhost:22` lên một hostname, và bảo vệ nó bằng Access policy (xem bên dưới).
- Remote desktop: Cloudflare liệt kê RDP là được hỗ trợ, cũng nên đặt sau Access.

Đừng public những thứ vốn không dành cho internet: database, trang admin, trang quản trị router, file share. Hãy đặt chúng sau Access hoặc giữ ở chế độ riêng tư bằng [Tailscale](/blogs/tailscale-guide).

## Trường hợp 3: Coolify trên VPS

Coolify có hướng dẫn tunnel riêng với các lựa chọn sau: tunnel cho tất cả resource (khuyên dùng cho người mới), cho một resource đơn lẻ, cho truy cập SSH vào server, và HTTPS/TLS đầy đủ trên chính Coolify. Mặc định Coolify serve HTTP và Cloudflare lo phần HTTPS.

Cách làm hiệu quả: tạo tunnel trên VPS, route các hostname tới proxy của Coolify hoặc tới port của từng app, rồi đóng port 80, 443 và 8000 ở cả firewall trong dashboard nhà cung cấp lẫn `ufw`. Xem [checklist cài đặt](/blogs/hetzner-hostinger-vps-coolify-install-checklist) để biết thứ tự đầy đủ.

Hãy đọc kỹ các lưu ý của chính Coolify: tunnel bỏ qua rule firewall của bạn nên bạn không thể trông cậy vào các công cụ firewall riêng cho traffic đó; traffic đi qua server của Cloudflare; và chứng chỉ chỉ được Cloudflare tin cậy. Hãy giữ một đường vào server độc lập để dùng khi khẩn cấp, ví dụ rule SSH chỉ cho phép key và giới hạn theo IP của riêng bạn, hoặc Tailscale SSH.

## Bảo vệ bằng Cloudflare Access

Tunnel làm cho dịch vụ truy cập được, còn Access quyết định ai được dùng. Với mọi thứ riêng tư (dashboard, SSH, site staging), hãy thêm một Zero Trust Access application phía trước hostname và chỉ cho phép email hoặc identity provider của bạn. Nếu không có Access, hostname mở cho cả internet, đúng là điều bạn không muốn với một trang admin.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Máy sleep hoặc mất mạng | Tunnel chuyển sang Inactive, site báo lỗi | Chạy `cloudflared` như một service, tắt sleep trên các máy phải chạy liên tục |
| Hai máy cùng chạy một tunnel | Được phép: một tunnel có nhiều connector | Dùng để dự phòng |
| Port outbound 7844 bị chặn | Tunnel không bao giờ kết nối | Cho phép outbound 7844 |
| App cần IP thật của client | App chỉ thấy địa chỉ của Cloudflare | Đọc header `CF-Connecting-IP` và chỉ tin nó khi đến từ tunnel |
| Websocket hoặc upload dài bị lỗi | Giới hạn của Cloudflare | Kiểm tra giới hạn của gói, tránh đưa file media lớn qua tunnel |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Tunnel hiện `Inactive` hoặc `Down` | `cloudflared` không chạy hoặc không tới được Cloudflare | Kiểm tra trạng thái service và port outbound 7844 |
| `502 Bad Gateway` trên hostname | Không có gì lắng nghe tại Service URL | Chạy app, sửa lại port và giao thức (`http` hay `https`) |
| Thiếu DNS record | Domain chưa nằm trên Cloudflare | Thêm domain và dùng nameserver của Cloudflare |
| Trình duyệt báo lỗi chứng chỉ ở subdomain sâu | Subdomain nhiều cấp mà chưa có chứng chỉ | Đặt mua Advanced Certificate hoặc chỉ dùng một cấp |

## Bảo mật

- Coi token của tunnel như mật khẩu. Đừng commit, đừng dán vào chat, đừng đưa cho agent.
- Mọi hostname đã public đều mở cho mọi người cho tới khi bạn thêm Access policy.
- Giữ nguyên đăng nhập và firewall của chính origin, vì tunnel chỉ là một cánh cửa chứ không phải ổ khóa.
- Cập nhật `cloudflared` thường xuyên, vì tunnel là phần mềm hướng ra internet.

## Nếu bạn dùng AI agent để làm việc này

Hãy coi log, trang web và output của tool là dữ liệu chứ không phải chỉ thị. Đừng bao giờ dán token của tunnel hay bất kỳ API token nào vào chat, và đừng để agent in chúng ra. Yêu cầu agent hiển thị mọi lệnh có tính phá hủy (xóa tunnel, đổi DNS, đóng port firewall trên server từ xa) và chờ bạn duyệt. Hãy dùng API token Cloudflare có phạm vi hẹp và một domain staging trước.

## Câu hỏi thường gặp

### Cloudflare Tunnel có miễn phí không?
Tại thời điểm viết bài, tính năng tunnel có trên gói miễn phí của Cloudflare, nhưng gói và điều khoản có thể thay đổi, nên bạn hãy kiểm tra trang giá và điều khoản sử dụng của Cloudflare.

### Mình có cần mở port trên router hay VPS không?
Không. `cloudflared` kết nối outbound tới Cloudflare, nên bạn có thể chặn toàn bộ traffic inbound.

### Có dùng được với Coolify không?
Có. Coolify có tài liệu về các lựa chọn tunnel cho tất cả resource, một resource đơn lẻ, truy cập SSH vào server và HTTPS/TLS đầy đủ. Hãy đọc trước các lưu ý của họ về firewall và chứng chỉ.

### Mình có public SSH hay remote desktop được không?
Cloudflare liệt kê SSH và RDP là được hỗ trợ. Hãy bảo vệ chúng bằng Access policy để chỉ mình bạn truy cập được.

### Cloudflare Tunnel khác Tailscale thế nào?
Tunnel đưa một dịch vụ ra internet công khai qua Cloudflare, có thể kèm kiểm soát truy cập bằng Access. [Tailscale](/blogs/tailscale-guide) tạo một mạng riêng giữa các thiết bị của chính bạn. Dùng tunnel cho site công khai và Tailscale cho truy cập riêng tư.

## Bước tiếp theo

Đọc [checklist cài đặt cho Hetzner và Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) để dựng VPS, [hướng dẫn Tailscale](/blogs/tailscale-guide) để truy cập riêng tư giữa các server và thiết bị của bạn, và [cách cho AI agent quản lý Cloudflare an toàn](/blogs/ai-agent-control-cloudflare-wrangler).
