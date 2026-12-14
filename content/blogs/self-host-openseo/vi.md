---
title: Cách self-host OpenSEO bằng Docker (thay thế Semrush mã nguồn mở)
seoTitle: Self-host OpenSEO bằng Docker và DataForSEO
description: Self-host OpenSEO bằng Docker Compose: OpenSEO là gì, key DataForSEO, biến env bắt buộc, tạo admin đầu tiên, reverse proxy, backup và nâng cấp.
category: Self-hosting
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: self host openseo
keywords: [self host openseo, openseo docker, thay thế semrush mã nguồn mở, dataforseo api key, openseo mcp server]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay một bản hướng dẫn ngắn về cách cài OpenSEO cho các đồng đội sẽ tham gia sau.
rankizzBlurb: Rankizz là workspace cho SEO và AI search, có REST API và MCP server. Đây là lựa chọn dạng hosted nếu bạn không muốn tự vận hành SEO stack.
---

OpenSEO là một nền tảng SEO mã nguồn mở, dùng giấy phép MIT, bạn có thể tự chạy trên server của mình. Theo repository, nó có nghiên cứu từ khóa, theo dõi thứ hạng, backlink, site audit và theo dõi độ hiển thị trên AI search, kèm một MCP server để agent truy vấn dữ liệu. Phần mềm thì miễn phí. Dữ liệu thì không: nó đến từ DataForSEO, và bạn trả tiền riêng cho bên này.

Bài này đi theo cách dùng Docker Compose trong tài liệu self-hosting của chính dự án. Mình chưa tự cài thử, nên mọi thứ bên dưới đều lấy từ tài liệu chính thức của repository, và chỗ nào mình không kiểm chứng được thì mình sẽ nói rõ.

![Sơ đồ: trình duyệt hoặc MCP client đăng nhập qua reverse proxy có HTTPS và WebSockets, proxy chuyển tiếp tới Nginx ở 127.0.0.1:3001 trong Docker Compose. Nginx đưa request tới web và crawl-gateway, hai service này chờ init chạy xong migration, bên cạnh runtime và volume config chứa secret. web lấy dữ liệu SEO từ DataForSEO API bằng key của bạn. Tài khoản đầu tiên sẽ thành admin.](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## Trả lời nhanh

Clone repository, đặt `COMPOSE_FILE` trỏ tới `deploy/standalone/compose.yaml`, copy file env mẫu, điền `STORAGE_SECRET_KEY` và `DATAFORSEO_API_KEY`, rồi chạy `docker compose pull` và `docker compose up -d`. Chờ dòng `OpenSEO initialized and ready.` trong log của `init` rồi mở cổng 3001. Tài khoản đầu tiên bạn tạo sẽ là quản trị viên.

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Image | `ghcr.io/every-app/open-seo-standalone` (build sẵn) |
| Docker | Docker Engine hoặc Docker Desktop có Compose |
| RAM | Theo tài liệu, Docker cần ít nhất 4 GiB |
| Nguồn dữ liệu | API key của DataForSEO, hoặc token treg |
| URL local | `http://localhost:3001` |
| Đối chiếu từ | `README.md` và `docs/SELF_HOSTING_DOCKER.md` chính thức |

## OpenSEO là gì và self-hosting không bao gồm gì

OpenSEO là một lựa chọn tự host thay cho các công cụ như Semrush và Ahrefs. README nêu ba cách chạy: EveryApp (chạy trong tài khoản Cloudflare của chính bạn), Docker, và deploy thẳng lên Cloudflare. Bài này chỉ nói về Docker.

Self-hosting cho bạn ứng dụng và các tài khoản của riêng bạn. Nó không cho bạn bộ dữ liệu tìm kiếm. Tài liệu nói bạn tự mang key DataForSEO tới và trả tiền trực tiếp cho DataForSEO, đồng thời mô tả DataForSEO là bên không liên kết với OpenSEO. Ngừng trả tiền là dữ liệu cũng ngừng.

## Bước 1: lấy key dữ liệu

OpenSEO cần `DATAFORSEO_API_KEY`. Tài liệu bảo bạn đăng nhập DataForSEO và copy credential có nhãn "Base64" ở trang API Access. Đó là login DataForSEO và mật khẩu API của bạn được mã hóa chung, nên hãy coi nó như một mật khẩu.

Tài liệu có nhắc tài khoản mới được tặng một ít credit miễn phí và mức nạp tối thiểu là 50 $. Trên trang mình đọc thì đúng vậy. Giá có thể đổi, nên tính đến tháng 11/2026, bạn hãy xem lại trang giá của DataForSEO trước khi lên kế hoạch.

Có một lựa chọn khác: `TREG_API_TOKEN` từ một bên reseller thứ ba, giúp bạn khỏi phải đăng ký DataForSEO. Tài liệu nói cách này không được hỗ trợ khi self-host trên Cloudflare, nếu đặt cả hai thì `DATAFORSEO_API_KEY` được ưu tiên, và request sẽ lỗi khi hết số dư.

## Bước 2: clone và cấu hình

Chạy các lệnh clone và copy trong phần Trả lời nhanh. Sau đó sửa `deploy/standalone/.env`.

| Biến | Trạng thái | Ghi chú |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | Bắt buộc | Một giá trị ngẫu nhiên duy nhất. Tài liệu gợi ý `openssl rand -hex 32`. |
| `DATAFORSEO_API_KEY` | Bắt buộc (hoặc `TREG_API_TOKEN`) | Credential Base64 ở bước 1. |
| `BETTER_AUTH_URL` | Bắt buộc | Dùng local thì giữ `http://localhost:3001`. Sau này đổi sang URL HTTPS công khai của bạn. |
| `OPENROUTER_API_KEY` | Tùy chọn | Còn có `OPENROUTER_BASE_URL` và `OPENROUTER_MODEL`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Tùy chọn | Tài liệu liệt kê là tùy chọn. |
| `AUTH_MODE` | Tùy chọn | `local_noauth` tắt đăng nhập. Xem phần Bảo mật. |

Hãy tạo storage key sao cho nó không bị in ra log terminal dùng chung:

```bash
openssl rand -hex 32
```

Chỉ dán kết quả vào file `.env`. Đừng commit file đó.

## Bước 3: khởi động

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

Service `init` chạy migration database và thiết lập lần khởi động đầu. Bạn sẽ thấy `OpenSEO initialized and ready.` Sau đó mở `http://localhost:3001`. Nếu `init` thoát với lỗi, hãy đọc lỗi đó trước khi làm bất cứ việc gì khác, vì service `web` phụ thuộc vào việc `init` chạy xong.

## Bước 4: tạo tài khoản admin trước

Tài liệu nói người truy cập đầu tiên sẽ tạo quản trị viên, và việc đăng ký đóng lại khi tài khoản đó đã tồn tại. Họ còn dặn thêm: hãy tạo nó trước khi đưa hệ thống lên internet. Làm việc này trên localhost, hoặc trong mạng riêng, trước khi mở cổng ra ngoài.

Đồng đội tham gia qua link mời ở phần Team settings. Tài liệu nói không có gửi email, nên bạn phải tự gửi link.

## Bước 5: gắn domain

File Compose chỉ publish Nginx, và chỉ trên địa chỉ loopback của máy host ở cổng 3001. Muốn có HTTPS công khai, hãy đặt một reverse proxy phía trước `127.0.0.1:3001`. Tài liệu bảo chuyển tiếp WebSocket upgrade, vì có một tính năng cần tới.

Đặt `BETTER_AUTH_URL` thành URL công khai cuối cùng, ví dụ `https://app.example.com`, rồi áp dụng mà không cần build lại:

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

README nói Docker image chạy được trên các nền tảng dựa trên Compose như Coolify, Portainer và Dokploy. Mình chưa kiểm chứng các bước bấm trong Coolify cho dự án này. Nếu dùng Coolify, hãy chọn tùy chọn Docker Compose của nó, trỏ tới repository và file `deploy/standalone/compose.yaml`, đặt các biến dưới dạng environment variable trong Coolify, rồi gắn domain vào service web. Xem tài liệu Coolify để biết đúng tên các nhãn. Nếu bạn chưa quen Coolify, hãy bắt đầu với [host một app Next.js trên VPS bằng Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Bước 6: kết nối agent qua MCP

README nói các MCP client như Claude, ChatGPT, Codex và Cursor đăng nhập bằng chính các tài khoản bạn đã tạo. Mình chưa test kết nối MCP, và trang tài liệu mình đọc không ghi đường dẫn endpoint, nên bạn hãy tra trong repository trước khi nối client. Cách thêm một remote MCP server vào client, xem [cài đặt Codex MCP server](/blogs/codex-mcp-server-setup).

## Các trường hợp đặc biệt

| Trường hợp | Tài liệu nói gì | Bạn nên làm gì |
| --- | --- | --- |
| Site private hoặc intranet | Crawl chỉ tới được địa chỉ công khai ở cổng 80 và 443 | Site private không được hỗ trợ |
| Rollback image | Image cũ không hoàn tác migration | Hãy khôi phục bản backup tương ứng |
| `docker compose down -v` | Xóa dữ liệu và secret của hệ thống | Đừng chạy trừ khi bạn thật sự muốn xóa sạch |
| Chạy sau Tailscale hoặc mạng riêng | `AUTH_MODE=local_noauth` chạy không cần đăng nhập | Chỉ dùng khi mạng đã giới hạn truy cập sẵn |
| Nâng cấp từ image single-container cũ | Một service `migrate` chạy một lần để copy dữ liệu từ `open_seo_data` | Làm theo phần migration trong tài liệu Docker; session, API key và kết nối MCP sẽ không được mang sang |
| Đăng nhập Google | Tài liệu nói setup Docker này không có | Dùng email và mật khẩu |

## Backup và nâng cấp

Volume `config` giữ các secret được tạo ở lần khởi động đầu, và image không chứa secret nào. Hãy backup nó. Tài liệu còn mô tả volume storage là nơi giữ trạng thái của app. Cách nâng cấp được ghi lại là: backup, pull, dừng ba service, bật lại tất cả, kiểm tra `init`.

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

Backup trước đã. Migration chạy trong `init`, và tài liệu nói rõ quay lại bản cũ không hoàn tác được chúng.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Cổng 3001 không phản hồi | `init` chưa xong hoặc bị lỗi | `docker compose logs -f init` rồi chờ dòng ready |
| Request lấy dữ liệu lỗi sau một thời gian | Số dư DataForSEO hoặc treg đã hết | Nạp thêm. Với treg, tìm `treg.refused` trong log server |
| Đăng nhập bị lặp hoặc chuyển hướng sai sau khi thêm domain | `BETTER_AUTH_URL` vẫn trỏ về localhost | Đặt URL công khai rồi tạo lại `init web crawl-gateway` |
| Người khác đã đăng ký trước | Hệ thống bị lộ ra ngoài trước khi tạo admin | Xóa cẩn thận và cài lại, tạo admin trong mạng riêng |
| Bị khóa tài khoản | Quên mật khẩu | Chạy lệnh reset admin trong tài liệu, bên trong container `runtime` |
| Crawl site nội bộ bị lỗi | Crawler chỉ tới được cổng công khai 80 và 443 | Không hỗ trợ site private |

Lệnh reset mật khẩu trong tài liệu là `docker compose exec -T runtime node /opt/standalone/admin.mjs ...` kèm subcommand reset-password và email của user, ở đây viết là `<your-email>`. Reset sẽ đăng xuất user đó khỏi mọi nơi.

## Bảo mật

- Người truy cập đầu tiên trở thành admin. Hãy tạo tài khoản trước khi mở cổng ra ngoài.
- Chỉ để `DATAFORSEO_API_KEY` và `STORAGE_SECRET_KEY` trong file `.env` hoặc giao diện secret của host. Đừng bao giờ commit chúng.
- Coi `AUTH_MODE=local_noauth` là nguy hiểm trên mọi host công khai. Tài liệu nói chỉ dùng nó khi mạng đã giới hạn truy cập sẵn.
- Key DataForSEO của bạn tiêu tốn tiền. Key bị lộ là vấn đề thanh toán, nên hãy đổi key ngay nếu bị lộ.
- Backup volume `config` và cất bản backup ở nơi riêng tư.
- Đừng publish cổng Docker trực tiếp. Hãy dùng reverse proxy với HTTPS.

## Nếu bạn dùng AI agent để làm việc này

Agent có thể đọc tài liệu repository và chạy các lệnh, nhưng có giới hạn.

- Dặn nó coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán key DataForSEO hay storage secret vào chat, và đừng để agent in file `.env` ra.
- Bắt nó hiển thị các lệnh phá hủy (`down -v`, xóa volume, đổi DNS, force deploy) và chờ bạn duyệt.
- Cấp quyền tối thiểu, và thử cài trên một VM dùng một lần trước.

## Câu hỏi thường gặp

### OpenSEO có miễn phí khi self-host không?
Phần mềm dùng giấy phép MIT và miễn phí để chạy. Dữ liệu SEO đến từ DataForSEO (hoặc token treg), và bạn trả tiền trực tiếp cho họ.

### Có cần Cloudflare để self-host OpenSEO không?
Không. Docker là một cách được ghi trong tài liệu và chạy được trên một VPS bình thường. Cloudflare và EveryApp là các cách khác trong README.

### Có chạy OpenSEO trên Coolify được không?
README nói Docker image chạy được trên các nền tảng dựa trên Compose như Coolify. Mình chưa kiểm chứng các bước riêng của dự án trong Coolify, nên hãy làm theo tài liệu Docker Compose của Coolify và file compose của repository.

### Làm sao thêm đồng đội?
Tạo link mời ở phần Team settings. Tài liệu nói không có gửi email, nên bạn tự gửi từng link.

### Cần bao nhiêu RAM?
Theo tài liệu, Docker cần ít nhất 4 GiB bộ nhớ.

## Bước tiếp theo

- Dựng máy chủ trước: [Host một app Next.js trên VPS bằng Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Một endpoint được bảo vệ khác cho agent: [Deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
- Thêm về self-hosting: [Self-host Plunk với Amazon SES](/blogs/self-host-plunk-amazon-ses).

Nếu bạn muốn theo dõi một bài hướng dẫn như thế này xếp hạng ra sao hoặc được AI search trích dẫn thế nào, [Rankizz](rankizz:inline-guide-tracking) là workspace hosted để làm việc đó.
