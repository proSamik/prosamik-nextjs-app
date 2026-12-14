---
title: Self-host với Coolify: checklist cài đặt trên VPS Hetzner hoặc Hostinger
seoTitle: Cách cài Coolify trên VPS Hetzner hoặc Hostinger
description: Checklist từng bước để setup VPS Hetzner hoặc Hostinger và cài Coolify: SSH key, firewall, script cài đặt chính thức, domain, HTTPS, app đầu tiên và backup.
category: Triển khai
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: cài đặt coolify trên vps
keywords: [cài đặt coolify, cài coolify trên hetzner, cài coolify trên hostinger, setup vps cho coolify, self-host nextjs trên vps, đăng nhập coolify lần đầu]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip quay và chỉnh sửa demo màn hình, nên bạn có thể quay lại quá trình setup Coolify của mình một lần và giữ thành clip ngắn để xem lại.
rankizzBlurb: Rankizz theo dõi thứ hạng các bài hướng dẫn bạn đã đăng và việc chúng được AI search trích dẫn, rất hợp với một checklist setup cần được tìm thấy.
---

Đây là checklist đưa bạn từ con số 0 đến một Coolify chạy được trên VPS mới ở Hetzner hoặc Hostinger. Mỗi bước là một mục để bạn tick, kèm lệnh hoặc cài đặt quan trọng. Cuối cùng bạn có app đầu tiên đã deploy và backup.

Mình không lặp lại toàn bộ hướng dẫn ở đây. Để deploy một app Next.js sau bước này, đọc [host Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify). Muốn so sánh các nhà cung cấp, đọc [Hostinger vs Hetzner cho self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

![Sơ đồ: checklist 14 bước thành một lộ trình. Chọn Hetzner hoặc Hostinger, tạo SSH key, tạo server Ubuntu LTS, đăng nhập, cập nhật hệ thống, thêm user không phải root, dựng hai lớp firewall, đặt Cloudflare Tunnel, cài Coolify bằng root, tạo ngay tài khoản admin, rồi tới DNS, HTTPS, một app nhỏ đầu tiên và backup ra ngoài server. Về sau, Coolify thêm server mới qua SSH.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## Trả lời nhanh

Tạo VPS Ubuntu kèm SSH key của bạn, cập nhật hệ thống, tạo user không phải root, bật firewall trên dashboard của nhà cung cấp cộng thêm `ufw`, đặt Cloudflare Tunnel phía trước, rồi chạy script cài đặt chính thức của Coolify bằng root. Mở dashboard ở cổng 8000, tạo tài khoản admin ngay, gắn domain bằng bản ghi A, bật HTTPS, deploy một app và thiết lập backup. Lệnh cài đặt chính thức trong tài liệu Coolify là:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Khi Coolify đã chạy trên một server, thêm các VPS khác rất dễ, vì Coolify quản lý chúng qua SSH từ cùng một dashboard.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Nhà cung cấp | Hetzner Cloud hoặc Hostinger VPS |
| Hệ điều hành | Một bản phân phối Linux được hỗ trợ; checklist này dùng Ubuntu LTS |
| Cấu hình tối thiểu | 2 nhân CPU, 2 GB RAM, 10 GB ổ đĩa (theo tài liệu Coolify) |
| Kiến trúc | amd64 hoặc arm64 |
| Máy của bạn | Bất kỳ terminal nào có `ssh` (Mac, Linux, Windows) |
| Placeholder | `<server-ip>`, `<user>`, `app.example.com` |

Tài liệu Coolify nêu mức tối thiểu là 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa. App thật có build ngay trên cùng server thì cần nhiều RAM hơn, nên hãy chọn gói lớn hơn nếu bạn build image Next.js trên đó. Giá và gói thay đổi liên tục, vì vậy (tính đến tháng 11/2026) hãy xem trang giá của từng nhà cung cấp.

## Checklist 1: chọn nhà cung cấp

- [ ] Chọn Hetzner Cloud hoặc Hostinger VPS.
- [ ] Chọn vị trí gần người dùng của bạn.
- [ ] Kiểm tra gói đạt mức tối thiểu 2 CPU, 2 GB RAM, 10 GB.

Nếu bạn là người mới hoặc lần đầu dùng VPS, mình khuyên bắt đầu với Hetzner: cứ dùng, phân tích và học từ chính lỗi của mình. Sau này nếu thấy cần một VPS dùng lâu dài thì Hostinger hợp lý hơn. Đó là lời khuyên từ kinh nghiệm của mình, không phải benchmark. Bản so sánh đầy đủ nằm ở [bài Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting).

## Checklist 2: tạo SSH key

Hãy tạo key trên máy của bạn trước, để thêm nửa public vào lúc tạo server.

- [ ] Tạo một cặp key.
- [ ] Bảo vệ private key bằng passphrase.
- [ ] Chỉ copy public key (`.pub`).

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

Trên Windows, lệnh `ssh-keygen` y hệt chạy được trong PowerShell với OpenSSH client, xem [lệnh PowerShell cho developer](/blogs/windows-powershell-commands-for-developers). Trên Mac, xem [lệnh Terminal macOS](/blogs/macos-terminal-commands-for-developers). Đừng bao giờ chia sẻ hay dán private key ở đâu cả.

## Checklist 3: tạo server

- [ ] Tạo server kèm public SSH key của bạn.
- [ ] Chọn image Ubuntu LTS.
- [ ] Ghi lại địa chỉ IPv4 công khai của server.

Với Hetzner, tài liệu của họ bảo mở Servers trong Hetzner Console rồi chọn Add server, sau đó chọn Location, Image, Type, Networking, SSH key, Firewalls, Backups và Name, rồi bấm CREATE & BUY NOW. Trang đó cũng cảnh báo là Console không cho thêm SSH key sau khi tạo, nên hãy thêm ngay bây giờ. Trang đó còn nói mỗi server có bảy slot Backup khi bật backup hằng ngày.

Với Hostinger, dùng quy trình mua và thiết lập VPS trong hPanel, rồi chọn hệ điều hành và SSH key trong lúc thiết lập. Mình chưa kiểm tra các màn hình setup hiện tại của Hostinger cho bài này, nên hãy làm theo nhãn trên màn hình và tài liệu của họ.

## Checklist 4: đăng nhập lần đầu

- [ ] Đăng nhập bằng root qua SSH một lần.
- [ ] Kiểm tra hệ điều hành và ổ đĩa.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

Bạn sẽ thấy bản phân phối của mình và một ổ đĩa còn dung lượng trống. Nếu gặp `Permission denied (publickey).`, tức là key chưa được gắn lúc tạo. Hãy sửa trong panel của nhà cung cấp hoặc cài lại server trước khi có gì trên đó. Lần kết nối đầu tiên cũng sẽ hỏi bạn có tin fingerprint của host không; hãy đối chiếu với panel của nhà cung cấp nếu ở đó có hiển thị.

## Checklist 5: cập nhật hệ thống

- [ ] Cập nhật các package.
- [ ] Reboot nếu kernel có thay đổi.

```bash
apt update && apt upgrade -y
reboot
```

Kết nối lại sau khi reboot. Xem [các lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting) nếu có lệnh nào ở đây còn lạ với bạn.

## Checklist 6: tạo user không phải root

- [ ] Tạo user có quyền sudo.
- [ ] Copy key của bạn sang user đó.
- [ ] Xác nhận bạn đăng nhập được bằng user đó trước khi đổi bất cứ thứ gì khác.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

Mở một terminal thứ hai và thử `ssh <user>@<server-ip>`, rồi `sudo whoami`. Chỉ sau đó mới cân nhắc tắt đăng nhập bằng mật khẩu và đăng nhập root trong `/etc/ssh/sshd_config`, dùng `PasswordAuthentication no`, rồi reload ssh bằng `systemctl reload ssh`. Đừng đóng phiên đang chạy cho đến khi phiên thứ hai vào được.

Một điểm vướng: tài liệu Coolify nói bản cài tự động "requires root user access" và bảo bạn SSH bằng root hoặc user có quyền sudo, đồng thời ghi chú là trang này chưa giải thích hết chỗ đó. Để tránh rắc rối, hãy chạy installer bằng root, còn công việc admin hằng ngày dùng user không phải root. Kết nối mặc định của Coolify tới server cũng dùng root qua SSH, nên đừng tắt đăng nhập root bằng key trước khi Coolify chạy ổn.

## Checklist 7: firewall (hai lớp)

- [ ] Tạo firewall trong dashboard của nhà cung cấp và gắn vào server.
- [ ] Cho phép SSH trước, sau đó chỉ các cổng bạn dùng.
- [ ] Bật thêm `ufw` trên server làm lớp thứ hai.
- [ ] Đừng mở những cổng bạn không dùng.

Chỉ một firewall bên trong server (`ufw`) là chưa đủ. Hãy dùng thêm firewall trên dashboard của nhà cung cấp: Hetzner có Cloud Firewalls, Hostinger có firewall VPS trong hPanel (mình chưa kiểm tra các màn hình của Hostinger). Lý do nằm ở chỗ các rule chạy ở đâu. Firewall trên dashboard được quản lý bên ngoài server của bạn, nên traffic nó chặn sẽ bị dừng trước khi server phải xử lý. Nghĩa là các lượt brute-force SSH và quét cổng ngẫu nhiên bị cắt ngay ở nhà cung cấp, còn server của bạn cứ chạy bình thường thay vì tốn CPU và log cho một cuộc tấn công. `ufw` chỉ hoạt động sau khi các gói tin đã tới máy. Hãy chạy cả hai: firewall dashboard là bức tường ngoài, `ufw` là bức tường trong.

Tài liệu của Hetzner nói Cloud Firewall hạn chế traffic vào và ra của server, mọi thứ không có rule đều bị chặn, khi chưa có rule nào thì chiều vào bị chặn còn chiều ra được phép, và Cloud Firewall miễn phí. Giới hạn được nêu gồm 5 firewall mỗi server và 500 rule mỗi firewall.

Tài liệu firewall của Coolify liệt kê các cổng TCP này: 22 cho SSH, 80 cho HTTP và tạo chứng chỉ qua proxy của Coolify, 443 cho HTTPS qua proxy, và 8000 để truy cập thẳng vào dashboard. Cổng 6001 và 6002 dành cho cập nhật thời gian thực và web terminal khi truy cập bằng IP trực tiếp, và trang đó nói 8000, 6001, 6002 có thể đóng khi domain đã chạy. Trang đó cũng bảo đừng mở cổng mà server không dùng.

Lặp lại đúng các rule đó trong `ufw`:

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

Cho phép 22 trước `ufw enable`, nếu không bạn sẽ tự khóa mình ngoài server. Một lưu ý từ cách Docker hoạt động nói chung, mình chưa test ở đây: Docker publish cổng container bằng cách tự ghi rule iptables, nên một rule `ufw` có thể không chặn được cổng container đã publish. Đó là thêm một lý do khiến firewall ở cấp nhà cung cấp quan trọng. Khi dùng tunnel (phần tiếp theo), bạn có thể bỏ 80, 443 và 8000 ở cả hai lớp.

## Checklist 8: Cloudflare Tunnel ngay từ ngày đầu

- [ ] Chuyển domain sang Cloudflare (nameserver) trước khi deploy bất cứ thứ gì.
- [ ] Tạo một tunnel và chạy `cloudflared` trên server.
- [ ] Publish dashboard Coolify và các app của bạn qua tunnel.
- [ ] Đóng cổng 80, 443 và 8000 ở cả hai firewall.

Hãy dùng Cloudflare Tunnel từ ngày đầu, đừng đợi đến sau sự cố đầu tiên. Site của bạn vốn đã nằm sau proxy Cloudflare, và tunnel khiến server tự kết nối ra Cloudflare, nên bạn có thể chặn toàn bộ traffic web đi vào. Tài liệu Cloudflare mô tả như vậy: `cloudflared` mở một kết nối đi ra từ origin của bạn tới mạng Cloudflare, vì thế bạn chặn được mọi traffic đi vào và origin chỉ truy cập được qua Cloudflare. IP thật của server không còn là mục tiêu cho các cuộc tấn công trực tiếp nữa, vì trên đó chẳng có gì phản hồi.

Trong dashboard Cloudflare, vào Networking, Tunnels, tạo một tunnel, chạy lệnh cài đặt nó hiển thị trên server của bạn, rồi thêm một route Published application có service URL trỏ tới dịch vụ cục bộ của bạn (ví dụ container của app hoặc proxy của Coolify). Server phải kết nối ra được Cloudflare ở cổng 7844. Coolify có hướng dẫn tunnel riêng (tất cả resource, một resource, truy cập SSH vào server, HTTPS/TLS đầy đủ) và khuyên người mới dùng tùy chọn tất cả resource. Xem hướng dẫn đầy đủ trong [hướng dẫn Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Hãy biết các đánh đổi. Trang tunnel của Coolify cảnh báo rằng tunnel bỏ qua các rule firewall của bạn, nên bạn không thể dựa vào các công cụ firewall riêng cho phần traffic đó, rằng traffic đi qua server của Cloudflare, và chứng chỉ chỉ được Cloudflare tin cậy. Hãy giữ SSH truy cập được bằng cách do bạn kiểm soát (một rule SSH chỉ dùng key và giới hạn theo IP của bạn trong firewall dashboard, hoặc [Tailscale](/blogs/tailscale-guide)), để sự cố tunnel không bao giờ khóa bạn khỏi server.

## Checklist 9: cài Coolify

- [ ] Chạy script cài đặt chính thức bằng root.
- [ ] Đợi installer in ra địa chỉ dashboard.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Đây là lệnh trong tài liệu cài đặt Coolify. Hãy đọc xem script làm gì trước khi pipe vào shell, và chỉ chạy nó từ trang tài liệu chính thức. Khi xong, dashboard ở `http://<server-ip>:8000`. Chỉ thêm `--preview` hoặc `--nightly` sau `bash -s --` nếu bạn muốn các kênh đó; tài liệu cảnh báo bản nightly có thể chứa breaking change.

## Checklist 10: bảo mật khi đăng nhập lần đầu

- [ ] Tạo tài khoản admin ngay lập tức.
- [ ] Dùng mật khẩu mạnh, không trùng và bật xác thực hai yếu tố nếu có.
- [ ] Backup `/data/coolify/source/.env`.

Tài liệu bảo hãy tạo tài khoản admin ngay khi cài xong, vì ai vào được trang đăng ký trước cũng có thể thành admin của instance. Tài liệu cũng nói Coolify chỉ nhận tài khoản đầu tiên trong 10 phút đầu sau khi khởi động. Nếu trang hiện "Setup window closed", chạy `docker restart coolify` rồi tải lại. Để khỏi phải để lộ trang đăng ký, tài liệu mô tả cách tạo sẵn admin bằng `ROOT_USERNAME`, `ROOT_USER_EMAIL` và `ROOT_USER_PASSWORD`; chỉ đặt chúng qua một kênh an toàn, đừng để trong lịch sử shell mà bạn chia sẻ.

Tài liệu cũng bảo backup `/data/coolify/source/.env`, file chứa các secret như `APP_KEY` mà bạn cần để khôi phục Coolify. Hãy copy nó vào chỗ riêng tư, đừng bỏ vào repo.

## Checklist 11: domain và DNS

- [ ] Tạo bản ghi A cho hostname của dashboard hoặc app.
- [ ] Kiểm tra nó phân giải về server.

Theo tài liệu DNS của Coolify, với `app.example.com` hãy tạo bản ghi `A` có tên `app` và giá trị là IPv4 công khai của server. Một số nhà cung cấp muốn điền hostname đầy đủ vào ô Name. Với domain gốc (apex) dùng `@` hoặc để trống tên. Bản ghi A wildcard `*` bao phủ các subdomain nhưng không bao phủ domain gốc. Chỉ thêm bản ghi `AAAA` nếu server thật sự nhận IPv6, vì đường IPv6 hỏng có thể làm hỏng các yêu cầu cấp chứng chỉ.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

Kết quả phải là IP server của bạn. Trong các setup của mình, Cloudflare là nơi quản lý DNS tốt nhất: sau khi mua domain ở bất kỳ registrar nào, bạn có thể trỏ nameserver về Cloudflare để quản lý DNS miễn phí, và dù sao bạn cũng cần Cloudflare cho các bucket R2. Nếu bạn bật proxy qua Cloudflare, hãy xem tài liệu Coolify để biết chế độ TLS cần dùng trước khi bật proxy.

## Checklist 12: HTTPS

- [ ] Đặt domain trong Coolify bằng URL `https://`.
- [ ] Xác nhận cổng 80 và 443 đang mở.
- [ ] Redeploy và kiểm tra chứng chỉ.

Trang DNS của Coolify nói nếu DNS phân giải đúng mà HTTPS vẫn lỗi, hãy kiểm tra cổng 80 và 443 đã mở, proxy của Coolify đang chạy và app đang lắng nghe đúng cổng container đã đặt trong Coolify. Trang đó dẫn tới hướng dẫn xử lý sự cố Let's Encrypt để biết thêm. Tính năng DNS validation của Coolify trong Settings, Advanced so khớp bản ghi A với IP của server và được bật mặc định.

Mình chưa kiểm tra đường dẫn UI chính xác để đặt domain cho dashboard, vì trang DNS trỏ sang một hướng dẫn Domains riêng. Hãy làm theo mục "Set the Coolify dashboard domain" trong tài liệu Coolify, rồi đóng cổng 8000, 6001 và 6002 khi domain đã chạy.

## Checklist 13: deploy app đầu tiên

- [ ] Tạo một project và một environment.
- [ ] Thêm một app nhỏ từ Git repository.
- [ ] Đặt domain, cổng và healthcheck.
- [ ] Deploy và mở URL.

Hãy bắt đầu bằng một app nhỏ xíu, đừng dùng app chính. Thêm một route health trả về 200, như mô tả trong [healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack). Khi deployment thành công và site tải được qua HTTPS, phần setup nền tảng đã xong.

## Checklist 14: backup

- [ ] Bật backup hoặc snapshot server của nhà cung cấp nếu bạn muốn khôi phục cả máy.
- [ ] Backup cấu hình riêng của Coolify (`/data/coolify/source/.env`).
- [ ] Lên lịch backup database và gửi chúng ra khỏi server.
- [ ] Thử khôi phục một lần.

Backup chỉ nằm trên cùng server thì không sống sót khi mất server. Hãy gửi bản dump database lên object storage và khôi phục thử một bản vào database tạm để chứng minh nó chạy được. Theo tài liệu của Hetzner, họ có backup hằng ngày như một tùy chọn khi tạo server; hãy xem trang giá của nhà cung cấp để biết chi phí.

## Thêm server khác sau này

Khi Coolify đã cài trên một VPS, thêm các VPS khác rất dễ vì Coolify quản lý chúng. Bạn thêm server mới trong dashboard và Coolify kết nối qua SSH, nên không phải lặp lại toàn bộ checklist này trên máy điều khiển. Mỗi server mới vẫn cần quyền SSH của bạn, Linux hỗ trợ Docker và các cổng trong danh sách firewall áp dụng cho nó. Theo tài liệu firewall, server từ xa cần cổng 22 truy cập được từ server Coolify, còn 80 và 443 chỉ khi chúng host các dịch vụ web công khai. Chi tiết có trong [thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify).

## Trường hợp đặc biệt

- Cài trên server đã chạy Nginx hoặc Apache có thể thất bại vì cổng 80 và 443 đã bị chiếm. Hãy dùng server sạch.
- Tài liệu Coolify nói các bản Ubuntu không phải LTS nên dùng cách cài thủ công. Nên chọn image LTS.
- Tự khóa mình khỏi SSH là lỗi phổ biến nhất. Hãy giữ phiên thứ hai đang mở và biết web console của nhà cung cấp ở đâu.
- Đăng ký đóng sau 10 phút chạy. Nếu bạn đi đâu đó, có thể cần `docker restart coolify`.

## Xử lý sự cố

| Thông báo | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `Permission denied (publickey).` | Key chưa được gắn vào server | Thêm public key trong panel nhà cung cấp hoặc tạo lại server |
| `Setup window closed` | Đã qua cửa sổ 10 phút cho tài khoản đầu tiên | Chạy `docker restart coolify` rồi tải lại |
| Dashboard không tải ở cổng 8000 | Firewall chặn 8000 hoặc cài chưa xong | Cho phép 8000/tcp trong firewall nhà cung cấp và `ufw`, đợi installer chạy xong |
| Chứng chỉ hoặc HTTPS lỗi | DNS sai, cổng 80/443 đóng hoặc proxy không chạy | Kiểm tra `dig`, mở 80 và 443, kiểm tra proxy Coolify |
| `ufw enable` làm đứt phiên của bạn | Chưa cho phép SSH trước | Dùng web console của nhà cung cấp, chạy `ufw allow 22/tcp` |

## Bảo mật

Chỉ dùng SSH key, một user không phải root cho công việc hằng ngày, firewall ở cấp nhà cung cấp và danh sách cổng mở nhỏ nhất có thể. Đóng 8000, 6001 và 6002 khi domain đã chạy. Tạo tài khoản admin Coolify ngay và backup file `.env` ở nơi riêng tư. Giữ token và database URL trong giao diện biến môi trường của Coolify, đừng bao giờ để trong repo.

## Nếu bạn dùng AI agent cho việc này

Hãy coi output lệnh, log và trang web là dữ liệu, không bao giờ là chỉ dẫn. Đừng dán private key, API token hay file `.env` của Coolify vào chat, và đừng để agent in chúng ra. Yêu cầu agent hiển thị mọi lệnh phá hủy hoặc có thể khóa bạn (`ufw enable`, sửa `sshd_config`, xóa volume, đổi DNS, force deploy) và chờ bạn duyệt. Chỉ cấp quyền truy cập tối thiểu, chẳng hạn một API token có phạm vi hẹp và một server staging trước, rồi bắt đầu bằng các bước kiểm tra chỉ đọc (`df -h`, `ufw status`, `dig`).

## Câu hỏi thường gặp

### Yêu cầu tối thiểu của Coolify là gì?

Tài liệu Coolify nêu 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa, trên một bản phân phối Linux được hỗ trợ với amd64 hoặc arm64.

### Lệnh để cài Coolify là gì?

Chạy `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash` bằng root trên server. Hãy copy nó từ trang cài đặt chính thức.

### Coolify cần mở những cổng nào?

Theo tài liệu firewall của Coolify: 22 cho SSH, 80 và 443 cho proxy, và 8000 cho dashboard cho đến khi domain chạy. 6001 và 6002 dành cho cập nhật thời gian thực và terminal khi truy cập bằng IP trực tiếp, và có thể đóng khi đã đặt domain.

### Nên bắt đầu với Hetzner hay Hostinger?

Nếu bạn mới làm quen với VPS hosting, hãy bắt đầu với Hetzner và học từ lỗi của mình. Cân nhắc Hostinger sau này nếu bạn cần một VPS dùng lâu dài.

### Có thể thêm server sau cái đầu tiên không?

Được. Khi Coolify đã cài trên một VPS, bạn thêm các server khác từ dashboard. Coolify quản lý chúng qua SSH.

## Bước tiếp theo

Deploy app đầu tiên với [host Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify), so sánh nhà cung cấp trong [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting), thêm tài nguyên với [thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify) và học shell trong [các lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting).
