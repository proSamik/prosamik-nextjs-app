---
title: Cách self-host Postiz trên Coolify (công cụ lên lịch đăng mạng xã hội)
seoTitle: Self-host Postiz trên Coolify: hướng dẫn từng bước
description: Self-host Postiz bằng Docker Compose hoặc Coolify: biến môi trường bắt buộc, cổng, Temporal, đóng đăng ký, lưu trữ, nâng cấp và checklist khi dùng AI agent.
category: Self-hosting
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: self host postiz
keywords: [self host postiz, postiz coolify, postiz docker compose, công cụ lên lịch đăng mạng xã hội self-host, biến môi trường postiz]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip edit video quay màn hình, tiện khi bạn muốn đăng một video demo ngắn về các bài viết mạng xã hội bạn lên lịch bằng Postiz.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt trích dẫn của các trang bạn đã đăng trên AI search, rất hợp với các bài mạng xã hội bạn lên lịch để quảng bá chúng.
---

Postiz là công cụ mã nguồn mở để lên lịch đăng bài lên mạng xã hội. Bạn có thể chạy nó trên server riêng, để hàng đợi bài đăng và các tài khoản đã kết nối nằm trên hạ tầng do bạn kiểm soát. Bài này đi qua cách cài bằng Docker Compose theo tài liệu chính thức và cách áp dụng nó vào Coolify.

Mình chưa tự deploy Postiz cho bài này. Mọi thông tin về Postiz đều lấy từ tài liệu chính thức, và chỗ nào tài liệu không nói rõ thì mình sẽ nói thẳng.

![Sơ đồ: trình duyệt truy cập Postiz trên Coolify, deploy bằng one-click service hoặc Docker Compose từ postiz-docker-compose. Postiz gồm frontend ở port 4007 và backend, nối với nhau qua BACKEND_INTERNAL_URL, và dùng PostgreSQL, Redis, Temporal với UI ở port 8080. File upload lưu trên volume cục bộ bền vững hoặc Cloudflare R2, và sau khi tạo tài khoản của mình, bạn đặt DISABLE_REGISTRATION=true.](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## Trả lời nhanh

Theo tài liệu của Postiz, bạn cài nó bằng repository `postiz-docker-compose`: clone về, đặt biến, chạy `docker compose up`, rồi mở frontend ở cổng 4007 và Temporal UI ở cổng 8080. Sáu biến được kiểm tra lúc khởi động: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_BACKEND_URL` và `BACKEND_INTERNAL_URL`. Sau khi tạo xong tài khoản của mình, hãy đặt `DISABLE_REGISTRATION=true`.

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Cách cài | repository `postiz-docker-compose` |
| Cấu hình đã test theo tài liệu | VM Ubuntu 24.04, RAM 2 GB, 2 vCPU |
| Cổng frontend | `4007` |
| Cổng Temporal UI | `8080` |
| Dịch vụ nền | PostgreSQL, Redis, Temporal (khai báo trong file compose của repository) |
| Kiểm chứng từ | docs.postiz.com, phần hướng dẫn cài đặt và tham chiếu cấu hình |

Tài liệu không liệt kê các dịch vụ bên trong file compose. Họ bảo bạn đọc file trong repository và lấy trực tiếp từ đó thay vì copy một bản cũ, vì dịch vụ và biến thay đổi giữa các bản phát hành.

## Bước 1: lấy project compose

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

Bạn sẽ thấy `docker-compose.yaml` và thư mục `dynamicconfig` mà dịch vụ Temporal mount vào. Hãy để thư mục này cạnh file compose.

Nếu bạn nâng cấp từ v2.11.2 lên v2.12.0 trở lên, tài liệu nói Temporal có thay đổi, nên hãy đọc hướng dẫn migration trước.

## Bước 2: đặt biến

Tài liệu cho phép ba nơi để cấu hình: file `docker-compose.yml`, file `postiz.env` mount tại `/config` chỉ cho container Postiz, hoặc file `.env` cạnh file compose (tài liệu không khuyến khích cách này). Bạn có thể kết hợp. Với server, để `postiz.env` ngoài git là gọn nhất.

| Biến | Bắt buộc | Ý nghĩa theo tài liệu |
| --- | --- | --- |
| `DATABASE_URL` | Có | Chuỗi kết nối PostgreSQL mà Prisma dùng |
| `REDIS_URL` | Có | Kết nối Redis cho hàng đợi, giới hạn tốc độ và các cache ngắn hạn |
| `JWT_SECRET` | Có | Một chuỗi ngẫu nhiên dài để ký JWT của phiên đăng nhập; đổi nó là mọi phiên bị vô hiệu |
| `FRONTEND_URL` | Có | Địa chỉ trình duyệt dùng để vào frontend; cũng là gốc cho OAuth redirect và link trong email |
| `NEXT_PUBLIC_BACKEND_URL` | Có | Địa chỉ trình duyệt dùng để gọi backend |
| `BACKEND_INTERNAL_URL` | Có | Địa chỉ server frontend dùng để gọi backend; trên một máy thường là `http://localhost:3000` |
| `MAIN_URL` | Không | Mặc định lấy theo `FRONTEND_URL` |
| `DISABLE_REGISTRATION` | Không | Khi là `true`, cho phép đăng ký một lần rồi tắt đăng ký (việc này cũng tắt luôn đăng nhập OIDC/OAuth) |
| `STORAGE_PROVIDER` | Không | `local` (mặc định) hoặc `cloudflare` |

Tạo JWT secret ngay trên máy bạn và chỉ dán nó vào file env:

```bash
openssl rand -base64 48
```

## Bước 3: khởi động và xem log

```bash
docker compose up
```

Đợi nó khởi động và đọc log xem có lỗi không trước khi cho chạy nền. Theo tài liệu, bạn mở frontend (cổng 4007) và Temporal UI (cổng 8080). Sau khi đổi bất kỳ biến nào, chạy `docker compose down` rồi `docker compose up` để các container được tạo lại.

Khi chạy ổn, `http://localhost:4007` sẽ hiện trang đăng ký. Hãy tạo tài khoản của bạn ngay.

## Bước 4: đóng đăng ký

Trang dịch vụ Postiz của Coolify có cảnh báo: bản deploy mới cho phép bất kỳ ai đăng ký. Hãy tạo tài khoản của bạn trước, rồi đặt `DISABLE_REGISTRATION=true` và tạo lại các container. Nhớ là theo tài liệu tham chiếu của Postiz, thiết lập này cũng tắt đăng nhập OIDC và OAuth, nên hãy quyết định trước khi bạn dựa vào chúng.

## Bước 5: deploy trên Coolify

Coolify liệt kê Postiz như một dịch vụ one-click, nhưng trang Coolify mình đọc không có các bước deploy và chỉ dẫn sang tài liệu Postiz để cài đặt. Vì vậy mình không thể đưa ra đường dẫn click cụ thể trên Coolify như một sự thật đã kiểm chứng. Có hai hướng.

- Dùng dịch vụ one-click của Coolify cho Postiz nếu phiên bản của bạn có, rồi đối chiếu từng biến với bảng ở trên.
- Dùng tùy chọn Docker Compose của Coolify với repository `postiz-docker-compose`, đặt biến trong giao diện environment của Coolify và gắn domain vào dịch vụ frontend ở cổng 4007.

Hãy xem tài liệu Coolify để biết tên trường chính xác trong phiên bản của bạn. Về server và nền tảng của project, xem [host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify) và [project và environment trong Coolify](/blogs/coolify-projects-environments-nextjs).

Đặt `FRONTEND_URL` và `NEXT_PUBLIC_BACKEND_URL` thành URL HTTPS công khai cuối cùng của bạn, ví dụ `https://app.example.com`. Nếu để localhost, trình duyệt sẽ không gọi được backend và OAuth redirect sẽ hỏng.

## Bước 6: upload và lưu trữ

`STORAGE_PROVIDER` mặc định là `local`, với `UPLOAD_DIRECTORY` là đường dẫn. File upload cục bộ cần một volume bền vững, nếu không media sẽ mất khi container được tạo lại. Giá trị được ghi trong tài liệu còn lại là `cloudflare`, dùng cấu hình Cloudflare R2 (tài khoản, key, tên bucket, URL bucket, region). Phần R2 xem ở [Next.js với Cloudflare R2 và CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler).

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Đổi biến mà không thấy gì thay đổi | Container vẫn giữ giá trị cũ | `docker compose down`, rồi `up` |
| Đổi `JWT_SECRET` | Mọi phiên đăng nhập bị vô hiệu | Mọi người đăng nhập lại |
| Đã đóng đăng ký, mất đăng nhập OAuth | Tài liệu nói `DISABLE_REGISTRATION` cũng tắt đăng nhập OIDC/OAuth | Chọn cách đăng nhập trước |
| Nâng cấp qua mốc v2.12.0 | Temporal thay đổi | Đọc hướng dẫn migration trước khi pull |
| Lưu trữ local không có volume | Mất file upload khi tạo lại container | Mount volume bền vững hoặc dùng R2 |
| Server 2 GB còn chạy app khác | Cấu hình đã test là 2 GB và 2 vCPU chỉ cho Postiz | Cho nó server riêng hoặc thêm RAM |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách xử lý |
| --- | --- | --- |
| Container thoát ngay lúc khởi động | Thiếu một biến bắt buộc; sáu biến cốt lõi được kiểm tra khi boot | Đặt đủ cả sáu biến rồi tạo lại |
| Frontend tải được nhưng gọi API lỗi | `NEXT_PUBLIC_BACKEND_URL` trỏ tới địa chỉ mà trình duyệt không truy cập được | Đặt thành URL công khai của backend |
| OAuth redirect không khớp khi kết nối một mạng xã hội | `FRONTEND_URL` không khớp với URL đã đăng ký ở nhà cung cấp | Dùng cùng một URL HTTPS công khai ở cả hai nơi |
| Không vào được Temporal UI | Cổng 8080 chưa được publish hoặc bị firewall chặn | Kiểm tra cổng trong compose; giữ nó ở chế độ riêng tư |
| Mọi người bị đăng xuất | `JWT_SECRET` đã đổi | Đây là hành vi bình thường; hãy giữ giá trị ổn định |
| Ai cũng đăng ký được | Chưa đặt `DISABLE_REGISTRATION` | Đặt thành `true` và tạo lại |

## Bảo mật

- Tạo tài khoản ngay sau lần khởi động đầu tiên, rồi tắt đăng ký.
- Chỉ giữ `JWT_SECRET`, URL database và Redis trong `postiz.env` hoặc giao diện secret của Coolify. Đừng commit và đừng dán vào chat.
- Đừng mở Temporal UI (cổng 8080) ra internet. Đó là giao diện quản trị.
- Các tài khoản mạng xã hội đã kết nối giữ OAuth token. Hãy backup database và cất backup ở nơi riêng tư; xem [backup Postgres trong Coolify](/blogs/postgres-backups-coolify).
- Giữ Redis và Postgres tránh xa các interface công khai.

## Nếu bạn dùng AI agent cho việc này

Agent có thể đọc file compose và áp dụng thay đổi. Hãy đặt ranh giới cho nó.

- Bảo nó coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret vào chat hay để agent in ra `postiz.env`.
- Bắt nó hiển thị các lệnh phá hủy (xóa volume, `down -v`, đổi DNS, force deploy) và chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu, và thử stack trên một server staging trước.

## Câu hỏi thường gặp

### Mình cần gì để self-host Postiz?
Docker có Compose và một server. Tài liệu nói nó đã được test trên VM Ubuntu 24.04 với RAM 2 GB và 2 vCPU.

### Postiz dùng những cổng nào?
Frontend chạy ở cổng 4007 và Temporal UI ở cổng 8080, trừ khi bạn đổi chúng trong các biến.

### Làm sao để người lạ không đăng ký được?
Tạo tài khoản của bạn trước, rồi đặt `DISABLE_REGISTRATION=true`. Biến này cho phép đăng ký đúng một lần rồi đóng đăng ký.

### Postiz có chạy trên Coolify không?
Coolify liệt kê nó như một dịch vụ. Mình không kiểm chứng được các bước deploy từ trang của Coolify, nên hãy dùng bảng biến của Postiz và tài liệu Docker Compose của Coolify.

### Ảnh upload được lưu ở đâu?
`STORAGE_PROVIDER` mặc định là `local`. Đặt thành `cloudflare` để dùng R2.

## Bước tiếp theo

- Chuẩn bị server: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Sắp xếp tài nguyên: [Project và environment trong Coolify](/blogs/coolify-projects-environments-nextjs).
- Bảo vệ dữ liệu: [Backup Postgres trong Coolify](/blogs/postgres-backups-coolify).
