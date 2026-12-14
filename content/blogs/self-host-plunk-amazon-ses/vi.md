---
title: Cách tự host Plunk với Amazon SES
seoTitle: Tự host Plunk với Amazon SES (cài bằng Docker)
description: Tự host Plunk bằng Docker Compose và Amazon SES: domain, biến môi trường, IAM, webhook SNS, thoát sandbox và kiểm tra DNS. Hướng dẫn từng bước.
category: Self-hosting
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: self host plunk
keywords: [self host plunk, plunk amazon ses, plunk docker compose, nền tảng email mã nguồn mở, thoát sandbox ses]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip quay và chỉnh sửa video demo màn hình, nên bạn chỉ cần quay các bước DNS và SES console một lần rồi gửi bản hướng dẫn gọn gàng cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang bạn đã đăng và việc chúng có được tìm kiếm AI trích dẫn hay không, rất hợp với một bài hướng dẫn self-hosting như thế này.
---

Plunk là nền tảng email mã nguồn mở cho email giao dịch, danh bạ, segment, chiến dịch và automation. Khi self-host, bạn tự chạy app và database của nó, còn Amazon SES lo phần gửi mail thật sự. Bài này đi qua cách cài theo tài liệu: Docker Compose, các biến môi trường, phần cấu hình SES, DNS và sandbox.

Mình có dùng công cụ của Plunk và có một server Coolify, nhưng mình sẽ không nói là đã chạy Plunk self-host ở môi trường production. Mọi thứ bên dưới lấy từ tài liệu self-hosting chính thức của Plunk và tài liệu AWS SES, mình đọc vào tháng 11/2026. Plunk vẫn đang được phát triển liên tục, nên tên file và giá trị mặc định bạn nên kiểm tra lại với tài liệu mới nhất.

![Sơ đồ: các subdomain app, api, docs và www trỏ về reverse proxy, proxy xử lý TLS rồi chuyển cổng 80 vào service plunk trong Docker Compose, cạnh Postgres 16, Redis 7, Minio và ntfy chỉ chạy nội bộ. Plunk gửi mail qua Amazon SES bằng IAM key, SES đẩy sự kiện qua các configuration set tới SNS topic, rồi SNS gọi lại /webhooks/sns. DNS của bạn giữ các bản ghi DKIM mà Plunk hiển thị để SES xác minh domain.](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## Trả lời nhanh

Tải `docker-compose.yml` từ nhánh `next` của repo Plunk, đặt các biến môi trường theo tài liệu, chạy `docker compose up -d` rồi gán cho mỗi service một subdomain (dashboard, API, docs, landing). Tạo một IAM user cho SES, một SNS topic với subscription HTTPS tới `/webhooks/sns` và hai configuration set. Thêm domain gửi mail trong dashboard Plunk và đăng các bản ghi DNS mà nó hiển thị. Gửi yêu cầu production access cho SES để thoát khỏi sandbox.

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Host | Một VPS có Docker và Docker Compose (Coolify dùng được, xem bên dưới) |
| Plunk | Self-host, Docker Compose từ nhánh `next` |
| Gửi mail | Amazon SES, một region |
| Domain | `app.example.com`, `api.example.com`, cùng các subdomain cho docs và landing |
| Secret | Đặt thành biến trên host, không bao giờ để trong Git |

## Bạn sẽ chạy những gì

Tài liệu Docker của Plunk mô tả các service sau: `plunk` (API, web app, landing, wiki và SMTP, cộng nginx), `postgres` (PostgreSQL 16), `redis` (hàng đợi Redis 7), `minio` (lưu trữ tương thích S3) và `ntfy` (thông báo).

Các cổng theo tài liệu: 80 cho nginx (HTTP), 465 cho SMTP với TLS ngầm định, 587 cho SMTP với STARTTLS, 8080 cho API (được nginx proxy và thường không mở ra ngoài), 9000 và 9001 cho API Minio và web console. Mặc định Postgres, Redis và Minio chỉ nằm trong mạng nội bộ của Docker. Đằng sau reverse proxy, bạn chỉ mở cổng 80, còn 465 và 587 chỉ khi dùng SMTP.

Yêu cầu theo tài liệu: Docker và Docker Compose, một tài khoản AWS SES và một domain bạn kiểm soát, với một subdomain cho mỗi service.

## Bước 1: lên kế hoạch domain

Mỗi service có một subdomain riêng. Tài liệu liệt kê như sau:

| Subdomain | Service |
| --- | --- |
| `app.example.com` | Dashboard |
| `api.example.com` | API |
| `docs.example.com` | Tài liệu |
| `www.example.com` | Landing page |
| `smtp.example.com` | SMTP relay (tùy chọn) |

Trỏ các bản ghi DNS của chúng về server của bạn, rồi kết thúc TLS ở reverse proxy. Nếu bạn không cần landing page hay wiki, vẫn phải điền giá trị cho chúng vì các biến domain là bắt buộc.

## Bước 2: đặt biến môi trường

Tài liệu Plunk liệt kê các biến bắt buộc. Những biến bạn tự đặt:

| Biến | Mục đích |
| --- | --- |
| `JWT_SECRET` | Ký JWT token. Tài liệu gợi ý dùng `openssl rand -base64 32`. |
| `DB_PASSWORD` | Mật khẩu PostgreSQL cho bản Compose. |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | Các subdomain ở trên. |
| `USE_HTTPS` | Đặt `true` khi đứng sau proxy kết thúc TLS. Mặc định là `false`. |
| `AWS_SES_REGION` | Region bạn cấu hình SES. |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | Key của IAM user có quyền gửi qua SES. |

`DATABASE_URL`, `DIRECT_DATABASE_URL` và `REDIS_URL` cũng được liệt kê là bắt buộc, nhưng `DATABASE_URL` và `DIRECT_DATABASE_URL` được tự cấu hình trong Docker. Tài liệu nói `DATABASE_URL` thường đi qua PgBouncer khi chạy, còn `DIRECT_DATABASE_URL` dành cho migration của Prisma và "must bypass any connection pooler". Vì sao migration cần kết nối trực tiếp, bạn xem ở [PgBouncer với Postgres tự host](/blogs/pgbouncer-self-hosted-postgres-nextjs).

Các biến tùy chọn: `NODE_ENV=production`, `PORT` (cổng API, mặc định 8080), `SES_CONFIGURATION_SET`, `SES_CONFIGURATION_SET_NO_TRACKING` và `MAIL_FROM_SUBDOMAIN` (mặc định `plunk`).

Tạo secret rồi giữ các giá trị trong secret store của host hoặc một file `.env` không commit:

```bash
openssl rand -base64 32
```

Đặt `NODE_ENV=production` và `USE_HTTPS=true` khi đã có TLS phía trước.

## Bước 3: khởi động stack

Tải file Compose từ nhánh `next` của repo `useplunk/plunk`, để các biến của bạn cạnh nó rồi chạy:

```bash
docker compose up -d
docker compose ps
```

Tất cả service phải ở trạng thái running. API có endpoint `/health` trả về `200` khi tiến trình đã chạy, nên bạn dùng nó để kiểm tra:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

Kết quả mong đợi: `200`. Tài liệu còn ghi chú rằng bạn có thể chạy riêng một service bằng cách đặt `SERVICE` thành `api`, `worker`, `web` hoặc `all` (mặc định).

### Chạy trên Coolify

Tài liệu Plunk nhắc tới Traefik cho Dokploy và Coolify trong phần SMTP TLS: mount `acme.json` của Traefik ở chế độ chỉ đọc vào `/certs/acme.json` và đặt `SMTP_DOMAIN`, Plunk sẽ tự lấy chứng chỉ khớp. Nếu không mount chứng chỉ nào, SMTP chạy không có TLS. Tài liệu không có hướng dẫn từng bước cho Coolify nên mình không thể xác nhận các thao tác chính xác. Nếu bạn deploy Compose trên Coolify, hãy gán domain cho service `plunk` ở cổng 80 và giữ Postgres, Redis, Minio ở nội bộ.

## Bước 4: cấu hình SES

Theo tài liệu thiết lập email của Plunk, phía AWS gồm các phần sau.

**IAM user.** Tạo một user (tài liệu đặt tên là `plunk-ses`) với custom policy cho phép các action SES mà tài liệu liệt kê, gồm `ses:SendRawEmail` và `ses:VerifyDomainDkim`. Hãy copy đúng policy từ trang tài liệu thay vì tự viết theo trí nhớ. Tạo access key rồi điền vào hai biến `AWS_SES_*`.

**SNS topic.** Tạo một topic loại Standard (tài liệu đặt tên là `plunk-ses-events`) và thêm subscription HTTPS tới `https://api.example.com/webhooks/sns`. Plunk tự xác nhận subscription, nếu không thì tài liệu bảo kiểm tra log để tìm URL xác nhận. API của bạn phải truy cập được từ internet thì mới làm được việc này.

**Configuration set.** Tạo hai cái. Một cái gửi các event Sends, Deliveries, Opens, Clicks, Bounces và Complaints tới SNS topic. Cái còn lại gửi cùng các event nhưng không có Opens và Clicks, để các project có thể tắt tracking. Tài liệu đặt tên là `plunk-tracking` và `plunk-no-tracking`, trong khi trang biến môi trường ghi mặc định là `plunk-configuration-set` và `plunk-no-tracking-configuration-set`. Hai bên lệch tên, nên hãy tạo các set với đúng tên bạn sẽ điền vào `SES_CONFIGURATION_SET` và `SES_CONFIGURATION_SET_NO_TRACKING`, và đặt cả hai biến một cách tường minh.

Sau đó khởi động lại stack để các biến được nạp.

## Bước 5: thêm domain và DNS

Trong dashboard Plunk, thêm domain bạn gửi mail từ đó. Theo tài liệu, Plunk lo phần thiết lập DKIM và hiển thị các bản ghi DNS cần thêm. Đăng chúng ở nhà cung cấp DNS của bạn, rồi đợi đến khi dashboard báo domain đã verified.

Bạn có thể đặt thêm domain MAIL FROM tùy chỉnh để DMARC alignment tốt hơn. Tài liệu gợi ý một subdomain như `mail.example.com`, cùng các bản ghi MX và TXT mà SES hiển thị. Nhận mail đến cũng là tùy chọn: cần một SES receipt rule set gửi lên SNS và một bản ghi MX, và Plunk không tạo giúp bạn hai thứ này.

Kiểm tra bản ghi từ terminal:

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

Dùng đúng tên bản ghi trong dashboard. DNS có thể cần thời gian để lan truyền.

## Bước 6: thoát khỏi SES sandbox

Tài khoản SES mới bắt đầu trong sandbox, tính theo từng region. Trong sandbox bạn chỉ gửi được tới địa chỉ và domain đã verify (hoặc mailbox simulator), tối đa 200 tin trong 24 giờ và 1 tin mỗi giây. Khi chưa thoát, chiến dịch của bạn sẽ không tới được người nhận bình thường. Hãy yêu cầu production access trong SES console: mở **Account dashboard**, chọn **View Get set up page**, rồi **Request production access**. Chọn **Marketing** hoặc **Transactional**, nhập **Website URL**, thêm contact và xác nhận rằng bạn chỉ gửi cho người đã yêu cầu nhận email, đồng thời xử lý bounce và complaint. AWS cho biết sẽ phản hồi trong vòng 96 giờ và có thể hỏi thêm thông tin.

Verify domain trước được xem là best practice và giúp dễ được duyệt hơn. Bạn vẫn phải verify mọi identity dùng làm From hoặc Return-Path.

## Bước 7: gửi thử một email

Gửi một email giao dịch từ dashboard hoặc API tới địa chỉ do bạn kiểm soát. Kiểm tra xem mail có tới không, có qua DKIM không và các event giao mail có hiện trong Plunk qua webhook SNS không. Nếu không thấy event, hãy kiểm tra SNS subscription đầu tiên.

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Cách xử lý |
| --- | --- | --- |
| Tài khoản SES còn trong sandbox | Chỉ người nhận đã verify, 200/ngày, 1/giây | Yêu cầu production access. |
| Sandbox tính theo region | Production ở region này không áp dụng cho region khác | Dùng region trong `AWS_SES_REGION`. |
| Đứng sau proxy | URL có thể dùng sai giao thức | Đặt `USE_HTTPS=true`. |
| Tên configuration set khác tài liệu | Event hoặc tracking bị lỗi | Đặt cả hai biến `SES_CONFIGURATION_SET*` một cách tường minh. |
| SMTP không có chứng chỉ | Chạy không có TLS | Mount chứng chỉ cho `SMTP_DOMAIN`. |
| File chứng chỉ trong thư mục certbot | Container chạy bằng UID 1001 nên không đọc được thư mục chỉ root truy cập | Copy bằng deploy hook. |
| Migration đi qua pooler | Migration thất bại | Dùng `DIRECT_DATABASE_URL`. |

## Khắc phục sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Email bị từ chối, người nhận chưa verify | SES sandbox | Verify người nhận hoặc thoát sandbox. |
| SNS subscription cứ ở trạng thái pending | API không public, hoặc `/webhooks/sns` bị chặn | Cho API truy cập được từ ngoài, xem log để tìm URL xác nhận. |
| Không có dữ liệu open hay click | Sai configuration set, hoặc tracking bị tắt | Kiểm tra `SES_CONFIGURATION_SET` và event destination của set. |
| Domain mãi không verify | Thiếu bản ghi DNS hoặc chưa lan truyền | Đăng lại đúng các bản ghi và đợi. |
| Link trong dashboard dùng `http://` | `USE_HTTPS` là `false` sau proxy TLS | Đặt `USE_HTTPS=true` rồi khởi động lại. |
| Health check thất bại | Container API chưa chạy | Xem `docker compose logs` của service `plunk`. |

## Bảo mật

- Tạo `JWT_SECRET` và mật khẩu database mới. Không bao giờ commit chúng.
- Giới hạn IAM user ở các action SES mà tài liệu liệt kê. Đừng dùng key root hay admin.
- Giữ Postgres, Redis và Minio ở nội bộ. Không mở cổng của chúng ra ngoài.
- Chỉ mở Minio console (9001) khi thật sự cần, và phải có xác thực phía trước.
- Sao lưu database: [Backup Postgres trong Coolify](/blogs/postgres-backups-coolify) nói về cách làm.
- Gửi email luôn có rủi ro bị lạm dụng. Tôn trọng yêu cầu hủy đăng ký, theo dõi bounce và complaint, và bảo vệ đăng nhập dashboard.

## Nếu bạn dùng AI agent cho việc này

Agent có thể đọc tài liệu và soạn các biến môi trường cho Compose, nhưng hãy theo các quy tắc sau.

- Bảo agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán key AWS hay JWT secret vào chat, và đừng để agent in chúng ra. Trong mọi thứ bạn chia sẻ, hãy dùng `<YOUR_ACCESS_KEY_ID>`.
- Bắt nó hiển thị các lệnh phá hủy, gồm xóa volume, đổi DNS và force deploy, rồi đợi bạn duyệt.
- Cấp quyền tối thiểu: một IAM user bị giới hạn và trước hết là domain staging. Không bao giờ để nó tự gửi chiến dịch tới một danh sách thật.

## Câu hỏi thường gặp

### Plunk có cần Amazon SES không?
Tài liệu self-hosting liệt kê tài khoản AWS SES là một yêu cầu, và các biến SES là cấu hình bắt buộc.

### File Compose của Plunk chạy những service nào?
Theo tài liệu Docker, đó là `plunk` (API, web, landing, wiki, SMTP và nginx), PostgreSQL 16, Redis 7, Minio và ntfy.

### Sao mình chỉ gửi được cho một số địa chỉ?
Nhiều khả năng tài khoản SES của bạn đang ở sandbox, chỉ cho phép người nhận đã verify, 200 tin mỗi ngày và 1 tin mỗi giây. Hãy yêu cầu production access.

### Plunk cần mở công khai cổng nào?
Cổng 80 sau proxy của bạn, cộng 465 và 587 nếu dùng SMTP relay. Giữ Postgres, Redis và Minio ở chế độ riêng tư.

### Plunk có cần URL database trực tiếp không?
Có, cho migration. `DIRECT_DATABASE_URL` phải bỏ qua mọi connection pooler.

## Bước tiếp theo

- Đổi nền tảng chạy app: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Lên lịch các job kích hoạt email: [Cron job Coolify cho Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Bảo vệ database: [Backup Postgres trong Coolify](/blogs/postgres-backups-coolify).

Nếu bạn đăng một bài hướng dẫn self-hosting, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi thứ hạng của nó và việc tìm kiếm AI có trích dẫn nó hay không.
