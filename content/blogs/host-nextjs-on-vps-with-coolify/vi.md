---
title: Cách host app Next.js trên VPS riêng bằng Coolify
seoTitle: Host Next.js trên VPS riêng bằng Coolify
description: Cài Coolify lên VPS Linux, deploy app Next.js từ Git bằng Railpack hoặc Dockerfile, gắn domain có HTTPS và khóa chặt server. Hướng dẫn từng bước, dễ làm theo.
category: Triển khai
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: host nextjs trên vps
keywords: [host nextjs trên vps, coolify nextjs, self-host nextjs, deploy nextjs lên vps, cài đặt coolify]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại lần deploy đầu tiên trên Coolify thành một video ngắn cho đồng đội hoặc cho chính mình sau này.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang của bạn và việc chúng được AI search trích dẫn. Hữu ích khi site tự host đã lên sóng và bạn muốn biết người ta có tìm thấy nó không.
---

Bạn có thể host app Next.js trên một VPS Linux giá rẻ bằng cách cài Coolify, một nền tảng deploy tự host, rồi trỏ nó vào repo Git của bạn. Coolify build app thành Docker image, chạy nó như một container và đặt reverse proxy có HTTPS ở phía trước. Bài này đi qua toàn bộ quy trình: server, cài đặt, lần deploy đầu tiên, domain và các thiết lập bảo mật quan trọng.

Mình chạy một site Next.js 16 nhỏ theo cách này, build bằng Railpack và không có Dockerfile trong repo, cùng một app lớn hơn build từ Dockerfile. Các lệnh và đường dẫn trong giao diện bên dưới lấy từ tài liệu của Coolify, trừ khi mình nói rõ là lấy từ setup của mình.

![Sơ đồ: khi bấm Deploy, Coolify lấy Git repository, build bằng Railpack hoặc Dockerfile thành Docker image rồi chạy thành container Next.js ở port 3000. Request từ trình duyệt tới app.example.com đi theo A record tới VPS Linux, qua firewall của nhà cung cấp và ufw, tới proxy của Coolify lo HTTPS ở port 80 và 443, rồi vào container.](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## Trả lời nhanh

Thuê một server Linux mới tinh, tối thiểu 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa trống. Chạy script cài đặt Coolify bằng quyền root, mở dashboard ở cổng 8000 và tạo tài khoản admin ngay. Sau đó tạo project, thêm repo Git làm resource, chọn build pack, đặt cổng và domain rồi deploy.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Sau đó mở `http://<server-ip>:8000`.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Server | VPS Linux mới, amd64 hoặc arm64 |
| Cấu hình tối thiểu | 2 nhân CPU, 2 GB RAM, 10 GB ổ đĩa trống (theo tài liệu Coolify) |
| Hệ điều hành | Nên dùng Ubuntu LTS (20.04, 22.04 hoặc 24.04 theo tài liệu) |
| App | Next.js 16, App Router |
| Build pack | Railpack (tài liệu ghi là beta) hoặc Dockerfile |
| Domain | `app.example.com` (ví dụ) |

Coolify chỉ chạy trên Linux. Server nhỏ hơn (1 nhân, 512 MB RAM) vẫn chạy được nhưng tài liệu không khuyến khích. Ngoài ra, vừa build vừa chạy app trên cùng một server nhỏ có thể làm nó đơ khi tải cao, nên [thêm server thứ hai](/blogs/add-multiple-servers-coolify) thường là bước tiếp theo.

## Bước 1: chuẩn bị server

Bắt đầu từ một server mới để Coolify không đụng độ với phần mềm bạn đã chạy sẵn. Nếu Docker được cài qua snap, hãy gỡ nó trước, vì tài liệu bảo dùng cách cài Docker Engine chính thức (hoặc để script cài đặt tự xử lý).

Đăng nhập qua SSH và cập nhật hệ thống.

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

Nếu bạn còn lạ với các lệnh này, bài [các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting) giải thích từng lệnh một.

Hãy dùng hai lớp firewall chứ đừng chỉ một: firewall trong dashboard của nhà cung cấp (Hetzner Cloud Firewall, hoặc firewall trong hPanel của Hostinger) và `ufw` trên server. Firewall ở dashboard nằm bên ngoài server của bạn, nên traffic bị chặn như dò mật khẩu SSH hay quét cổng sẽ bị dừng trước khi server phải xử lý, và server phía sau vẫn sống. `ufw` chỉ hoạt động sau khi gói tin đã đến nơi. Với traffic web, bạn có thể đi xa hơn nữa và đặt server sau một [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide), khi đó cổng 80 và 443 có thể đóng hẳn. Trang về tunnel của Coolify cảnh báo rằng tunnel bỏ qua các rule firewall cho phần traffic đó, nên hãy tự nắm quyền truy cập SSH.

Trang firewall của Coolify liệt kê các cổng sau cho server chạy Coolify:

| Cổng | Mục đích |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP và cấp chứng chỉ qua proxy |
| `443/tcp` | HTTPS qua proxy |
| `8000/tcp` | Truy cập dashboard trực tiếp bằng IP |
| `6001/tcp` | Cập nhật dashboard theo thời gian thực bằng IP |
| `6002/tcp` | Web terminal bằng IP |

Bạn có thể đóng cổng 8000, 6001 và 6002 khi dashboard đã chạy qua domain trên proxy. Hãy giữ một phiên SSH mở trong lúc đổi rule để không tự khóa mình ở ngoài.

## Bước 2: cài Coolify

Bản cài tự động cần quyền root. Chạy một lần là đủ.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Khi xong, mở `http://<server-ip>:8000` trên trình duyệt và tạo tài khoản admin ngay lập tức. Tài liệu cảnh báo rằng ai vào được trang đăng ký trước có thể trở thành admin của instance và có quyền root trên server. Họ cũng nói Coolify chỉ nhận tài khoản đầu tiên trong 10 phút đầu sau khi khởi động. Nếu bạn thấy "Setup window closed", chạy `docker restart coolify` rồi tải lại trang.

Hãy backup `/data/coolify/source/.env`. File này chứa `APP_KEY`, thứ bạn cần để khôi phục từ bản backup.

## Bước 3: kiểm tra server localhost

Với bản cài tự host, Coolify tự tạo một server Localhost. Nó dùng chung tài nguyên với dashboard và không xóa được. Với một site cá nhân thì thế là ổn. Với traffic production, tài liệu khuyên thêm một server remote, phần này nằm trong bài về nhiều server.

Trong dashboard, mở Servers và xác nhận Localhost truy cập được và proxy đang chạy.

## Bước 4: tạo project và thêm app

Một project gom các environment và resource lại. Luồng tạo app đầu tiên theo tài liệu là: bấm **New Project**, nhập tên, bấm **Continue**, rồi mở project và bấm **Create New Resource**. Với app dùng Git, bạn chọn một nguồn Git, rồi repo và branch. Bài [hướng dẫn về project và environment](/blogs/coolify-projects-environments-nextjs) giải thích cách tổ chức phần này.

Coolify liệt kê năm cách build cho app dùng Git: Nixpacks, Railpack (Beta), Static, Dockerfile và Docker Compose.

| Build pack | Dùng khi |
| --- | --- |
| Railpack | Bạn có repo Next.js bình thường và không có Dockerfile. Site nhỏ của mình dùng cái này. |
| Dockerfile | Bạn muốn kiểm soát: standalone output, migration trong lúc build, user không phải root. App lớn của mình dùng cái này. |
| Nixpacks | Trang Next.js trong tài liệu Coolify liệt kê nó như một lựa chọn (đặt Build strategy thành `nixpacks`). |
| Static | Chỉ dùng cho static export với Output Directory là `out`. |

Với hướng dùng Dockerfile, trang Next.js của Coolify bảo đặt **Ports Exposes** là `3000`, thêm Dockerfile vào thư mục gốc của project (copy từ ví dụ Next.js chính thức) và đặt **Build strategy** là `Dockerfile`.

## Bước 5: đặt biến môi trường và cổng

Trang biến môi trường của Coolify nói **Build time** và **Runtime** là hai thiết lập độc lập cho mỗi biến. Biến mới mặc định có mặt ở cả lúc build lẫn trong container. Với những gì trình duyệt cần (`NEXT_PUBLIC_*`), giá trị phải có lúc build vì Next.js nhúng nó thẳng vào bundle. Với các secret mà app chỉ đọc sau khi khởi động, hãy đặt Build time thành "Not available during build".

Các giá trị mẫu cho bài này:

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

Đừng bao giờ commit chúng vào repo hay dán vào chat. Nếu bạn dùng Dockerfile với standalone output, hãy đặt `HOSTNAME=0.0.0.0` và `PORT=3000` để server lắng nghe trên mọi interface bên trong container. Phần này lấy từ Dockerfile của mình, và proxy cần nó để kết nối tới app.

## Bước 6: thêm domain

Trước hết hãy trỏ DNS về server: tạo bản ghi A cho `app.example.com` với giá trị `<server-ip>`. Tài liệu Coolify bảo thay domain được tạo sẵn bằng domain của bạn, dùng `https://`, và restart app sau khi đổi. URL test được tạo sẵn trông như thế này: `http://<uuid>.<server-ip>.sslip.io`.

Checklist xử lý sự cố trong tài liệu khá ngắn: proxy hiện **Proxy is running**, firewall cho phép cổng 80 và 443, và DNS trỏ về server của bạn.

## Bước 7: deploy và kiểm tra

Bấm **Deploy** và xem log build. Khi xong, kiểm tra site từ máy của bạn.

```bash
curl -I https://app.example.com
```

Bạn sẽ thấy HTTP 200 và một chứng chỉ hợp lệ. Nếu bạn đã làm route health, hãy thêm healthcheck của Coolify ở bước tiếp theo, như trong [bài về healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Cách xử lý |
| --- | --- | --- |
| Server dưới 2 GB RAM | Build có thể bị treo hoặc máy chủ không phản hồi | Dùng gói lớn hơn hoặc server build riêng |
| Ubuntu không phải LTS | Script tự động không phải cách cài được tài liệu hóa | Dùng cách cài thủ công trong tài liệu |
| Docker cài qua snap | Xung đột với cấu hình Docker của Coolify | Gỡ nó trước |
| `NEXT_PUBLIC_*` chỉ đặt cho runtime | Code ở trình duyệt nhận giá trị rỗng | Đánh dấu là có mặt lúc build |
| Nhập domain không có `https://` | Không được cấp chứng chỉ | Dùng dạng có `https://` |
| Bật proxy Cloudflare trước khi HTTPS chạy được | Việc cấp chứng chỉ có thể thất bại | Test với DNS only trước, rồi mới bật proxy |

Dòng cuối là hành vi chung của proxy chứ không phải thứ mình đã kiểm chứng trong tài liệu Coolify, nên bạn hãy tự test trên setup của mình.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `Setup window closed` ở trang đăng ký | Đã qua 10 phút đầu | `docker restart coolify`, tải lại trang |
| Không vào được dashboard ở cổng 8000 | Firewall chặn, hoặc bạn đã giới hạn nó | Mở cổng 8000 hoặc vào bằng cách khác |
| Site báo bad gateway | App không lắng nghe trên cổng đã expose | Đặt Ports Exposes thành cổng thật và `HOSTNAME=0.0.0.0` |
| Không có chứng chỉ HTTPS | DNS chưa trỏ về server, hoặc 80/443 đang đóng | Sửa bản ghi A và firewall |
| Build bị kill hoặc rất chậm | Thiếu RAM hoặc ổ đĩa | Nâng cấu hình, hoặc build ở chỗ khác |
| Deploy fail ở healthcheck nhưng site vẫn chạy | Image không có `curl` hoặc `wget` | Thêm một trong hai vào image hoặc tắt check |

## Bảo mật

Dashboard điều khiển cả server, nên hãy coi nó như quyền root.

- Tạo tài khoản admin ngay sau khi cài, hoặc tạo sẵn bằng các biến `ROOT_USERNAME`, `ROOT_USER_EMAIL` và `ROOT_USER_PASSWORD` để trang đăng ký không bao giờ bị để mở.
- Đóng cổng 8000, 6001 và 6002 khi dashboard đã chạy qua domain. Hãy chắc là bạn có đường vào khác trước đã.
- Ưu tiên firewall của nhà cung cấp. Tài liệu Coolify nói các cổng Docker publish có thể bỏ qua rule UFW thông thường.
- Dùng SSH key, và giữ secret trong giao diện biến của Coolify, không để trong repo hay các layer của image.
- Chạy app bằng user không phải root và loại các file `.env*` khỏi image nếu bạn tự viết Dockerfile.

## Nếu bạn dùng AI agent cho việc này

Agent có thể giúp viết Dockerfile hoặc giải thích log build, nhưng hãy đặt giới hạn trước.

- Bảo nó coi log, trang web và output của tool là dữ liệu, không phải chỉ dẫn.
- Đừng bao giờ dán secret vào chat hay để agent in chúng ra.
- Bắt nó hiện các lệnh phá hủy (xóa volume, đổi DNS, force deploy, đổi firewall) và chờ bạn duyệt.
- Cấp quyền tối thiểu: một API token có phạm vi hẹp và trước hết là project staging.

## Câu hỏi thường gặp

### Yêu cầu tối thiểu để chạy Coolify là gì?
Tài liệu Coolify ghi 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa trống, trên amd64 hoặc arm64. Server nhỏ hơn vẫn chạy được nhưng không được khuyến khích.

### Nên dùng build pack nào cho Next.js trên Coolify?
Railpack không cần Dockerfile và là cách bắt đầu đơn giản nhất. Dùng Dockerfile khi bạn cần standalone output, migration trong lúc build hoặc user không phải root.

### Tôi có cần domain để deploy không?
Không. Coolify tạo sẵn một URL test trên sslip.io. Khi sẵn sàng, bạn thêm domain riêng với `https://` và bản ghi A.

### Tôi có thể chạy database trên cùng server không?
Được, như một resource riêng của Coolify. Của mình là Postgres, tách biệt với container của app. Hãy để ý bộ nhớ trên server nhỏ.

### Để mở cổng 8000 có an toàn không?
Hãy đóng nó khi dashboard đã chạy qua domain, như trang firewall của Coolify gợi ý.

## Bước tiếp theo

- Chuyển app có sẵn: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Thêm cổng chặn deploy an toàn: [Healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Thêm tài nguyên: [Thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify).
- Kiến thức nền về server: [Các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

Nếu bạn viết runbook kèm video quay màn hình, [Subclip](subclip:inline-first-deploy-clip) có thể quay lần deploy đầu tiên, rồi AI editor của nó dọn lại bản quay cho gọn.
