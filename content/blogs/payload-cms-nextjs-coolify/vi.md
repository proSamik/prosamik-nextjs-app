---
title: Deploy Payload CMS với Next.js trên Coolify (Docker, Postgres)
seoTitle: Deploy Payload CMS với Next.js trên Coolify
description: Deploy Payload CMS trong app Next.js trên Coolify: Dockerfile standalone, PAYLOAD_SECRET và DATABASE_URL, Postgres, nơi lưu file upload và healthcheck.
category: Self-hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: deploy payload cms coolify
keywords: [deploy payload cms coolify, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms self host]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện để làm một video ngắn hướng dẫn biên tập viên dùng trang admin của Payload.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt được trích dẫn trên AI search của các trang mà CMS của bạn xuất bản, để biên tập viên biết nội dung nào hiệu quả.
---

Payload là một CMS chạy ngay bên trong app Next.js của bạn, nên deploy Payload thực chất là deploy một app Next.js kèm database và chỗ để lưu file upload. Trên Coolify, việc này gồm một application, một resource Postgres và vài biến runtime. Bài này đi theo tài liệu deploy của Payload và chỉ ra Dockerfile build pack của Coolify nằm ở đâu trong quy trình.

Mình chưa tự deploy Payload cho bài này. Các thông tin về Payload lấy từ trang deploy chính thức của họ. Phần Coolify và Docker đến từ những lần mình deploy Next.js trên Coolify, mô tả ở dạng chung.

![Sơ đồ: Git repository đi qua Dockerfile build pack của Coolify (output: standalone) rồi chạy thành container Next.js + Payload trong Coolify project, với node server.js ở cổng 3000. app.example.com/admin tới được qua HTTPS nhờ Coolify proxy. Biến runtime PAYLOAD_SECRET và DATABASE_URL được đưa vào app, DATABASE_URL trỏ tới Postgres nội bộ, còn file upload đi vào storage plugin để không mất sau mỗi lần deploy.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Trả lời nhanh

Đặt `output: 'standalone'` trong `next.config`, build bằng Dockerfile nhiều stage chạy dưới user không phải root và khởi động `node server.js` với `HOSTNAME=0.0.0.0`, rồi truyền `PAYLOAD_SECRET` và `DATABASE_URL` cho container dưới dạng biến runtime. Thêm một resource Postgres trong Coolify, bật healthcheck, và cấu hình plugin lưu trữ cloud nếu filesystem không bền vững.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Payload | Chạy trong app Next.js (App Router) |
| Database | PostgreSQL (Payload cũng hỗ trợ database tương thích MongoDB) |
| Host | Coolify, Dockerfile build pack |
| Biến bắt buộc | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` theo tài liệu) |
| Port | 3000 bên trong container |
| Kiểm chứng từ | Tài liệu deploy production của Payload |

## Bước 1: cấu hình Next.js cho standalone

Tài liệu Payload bảo đặt `output: 'standalone'` trong config Next.js và dùng Dockerfile nhiều stage. Output standalone tạo ra một server nhỏ gọn trong `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Template của Payload bọc config bằng `withPayload`. Cứ giữ wrapper mà template của bạn đang dùng và thêm tùy chọn output vào bên trong. Mình không kiểm chứng được chữ ký chính xác của wrapper cho phiên bản Payload của bạn, nên hãy làm theo template.

## Bước 2: viết Dockerfile

Tài liệu Payload mô tả khung như sau: cài dependency, build, rồi một stage runner gọn nhẹ copy `public`, `.next/standalone` và `.next/static`, chạy dưới user `nextjs` không phải root, expose cổng 3000 và khởi động bằng `HOSTNAME="0.0.0.0" node server.js`. Đây là mẫu đó với tên gọi chung.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

Hai bài học từ Dockerfile của chính mình cũng áp dụng ở đây. `HOSTNAME=0.0.0.0` giúp server standalone lắng nghe trên mọi interface trong container, thứ mà proxy và healthcheck của Coolify cần. Còn `curl` được cài vì healthcheck trong giao diện Coolify chạy bên trong container và ghi đè `HEALTHCHECK` trong Dockerfile khi bạn bật nó.

Nếu bước build của bạn có đụng đến database, tài liệu Payload cho biết họ có mô tả cách build mà không cần kết nối database. Hãy đọc phần đó cho đúng phiên bản của bạn. Nếu build được mà không cần database thì cứ làm vậy, để URL database không bao giờ nằm trong stage build.

## Bước 3: tạo Postgres trong Coolify

Tạo một resource database PostgreSQL trong cùng project và environment Coolify với app, để hai bên dùng chung một network. Copy URL kết nối nội bộ của nó vào biến runtime của app với tên `DATABASE_URL`. Template của Payload truyền `DATABASE_URL` cho database adapter. Về cách tổ chức project và environment, xem [project và environment trong Coolify](/blogs/coolify-projects-environments-nextjs).

Đừng trỏ `DATABASE_URL` vào cổng public của database nếu địa chỉ nội bộ dùng được. Như vậy traffic nội bộ không đi ra internet.

## Bước 4: tạo application trong Coolify

Tạo application mới từ Git repository của bạn, chọn Dockerfile build pack, đặt port 3000 và gắn domain. Sau đó thêm các biến.

| Biến | Phạm vi | Ghi chú |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Một giá trị dài và phức tạp, theo tài liệu Payload |
| `DATABASE_URL` | Runtime | URL Postgres nội bộ |
| `PAYLOAD_CONFIG_PATH` | Runtime | Tài liệu Payload có liệt kê; template của bạn có thể đã đặt sẵn |
| `NEXT_PUBLIC_*` | Build time | Chỉ những giá trị mà bundle trên trình duyệt cần |

Hãy để secret ở runtime trừ khi bước build thực sự cần. Trong Coolify, khi bạn đánh dấu một biến là dùng được lúc build, nó sẽ trở thành build argument. Toàn bộ quy tắc về phạm vi biến nằm trong bài [chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Bước 5: thêm healthcheck

Thêm một route như `GET /api/health` trả về `200 {"status":"ok"}`, rồi bật healthcheck của Coolify với path `/api/health` và port 3000. Toàn bộ cài đặt có trong bài [healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Bước 6: xử lý file upload

Tài liệu Payload cảnh báo rằng filesystem tạm thời có thể làm mất file upload khi server khởi động lại. Filesystem của container Docker bị thay mới ở mỗi lần deploy, nên media ghi vào ổ đĩa local sẽ mất trừ khi bạn mount một volume bền vững. Tài liệu liệt kê các plugin lưu trữ chính thức cho Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing và Vercel Blob Storage.

Chọn một cái. Nếu dùng storage tương thích S3, hãy để access key trong biến runtime thôi, đừng bao giờ để trong code client hay trong image. Với cách setup R2 và CDN, xem [Next.js với Cloudflare R2 và CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Mình chưa kiểm chứng cấu hình plugin R2 riêng cho Payload, nên hãy xem tài liệu của chính plugin đó.

## Bước 7: deploy và tạo user đầu tiên

Deploy, theo dõi build log, rồi mở `https://app.example.com/admin`. Với database mới, Payload sẽ yêu cầu bạn tạo user admin đầu tiên. Hãy làm ngay, trước khi site được nhiều người biết đến.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Upload lưu trên ổ đĩa local | Mất khi redeploy | Mount volume hoặc dùng plugin lưu trữ |
| Build cần database | URL database phải có lúc build | Nên chọn cách build không cần database; nếu không thì truyền qua build arg và chấp nhận rủi ro |
| `PAYLOAD_SECRET` bị đổi | Các token auth hiện có không còn hợp lệ | Giữ ổn định, chỉ xoay khi có chủ đích |
| Migration | Thay đổi schema phải được áp dụng trước khi code mới chạy | Chạy lệnh migrate trong lúc build hoặc ở một bước release |
| Bật đăng ký công khai | Người lạ có thể tự đăng ký | Tài liệu bảo hãy test access control và nới lỏng một cách thận trọng |
| Healthcheck lỗi nhưng site vẫn chạy | Image không có curl hoặc wget | Cài curl trong stage runner |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Deploy chuyển sang Unhealthy | Path healthcheck sai hoặc thiếu curl | Kiểm tra route và thêm curl |
| Container chạy nhưng proxy trả 502 | Server chỉ bind vào localhost trong container | Đặt `HOSTNAME=0.0.0.0` |
| Admin báo lỗi kết nối database | `DATABASE_URL` sai hoặc database không cùng network | Dùng URL nội bộ từ cùng environment |
| Ảnh biến mất sau khi deploy | Filesystem local là tạm thời | Thêm volume hoặc plugin lưu trữ |
| Static asset bị 404 | `public` hoặc `.next/static` chưa được copy vào runner | Copy cả hai cạnh `server.js` |
| Build lỗi vì không có database | Bước build có truy vấn Payload | Dùng cách build không cần database trong tài liệu |

## Bảo mật

- Đặt `PAYLOAD_SECRET` dài và phức tạp, như tài liệu Payload yêu cầu cho production.
- Tài liệu khuyên dùng SSL và bật secure cookie cho các collection có auth.
- Test mọi quy tắc access control. Mặc định các thao tác yêu cầu user đã đăng nhập; chỉ nới lỏng khi thật cẩn thận.
- Chạy dưới user không phải root và đừng bao giờ copy file `.env` vào image.
- Giữ database trong network nội bộ và nhớ backup, xem [backup Postgres trong Coolify](/blogs/postgres-backups-coolify).

## Nếu bạn dùng AI agent cho việc này

Agent có thể viết Dockerfile và config, nhưng có giới hạn.

- Dặn nó coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Không bao giờ dán secret vào chat hay để agent in chúng ra.
- Bắt nó hiển thị các lệnh nguy hiểm (xóa volume, drop database, đổi DNS, force deploy) và chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu, và deploy lên project staging trước.

## Câu hỏi thường gặp

### Payload có chạy được trên Coolify không?
Có, vì Payload chạy trong app Next.js, và Coolify deploy được app Next.js bằng Dockerfile hoặc Railpack. Ở trên mình dùng cách Dockerfile.

### Payload dùng database nào?
Postgres hoặc database tương thích MongoDB, theo tài liệu. Các template truyền `DATABASE_URL` cho adapter.

### Biến nào là bắt buộc?
Tài liệu bảo đặt `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` và `DATABASE_URL` (nếu cần) trên nền tảng của bạn.

### File upload nên lưu ở đâu?
Đừng lưu trên filesystem của container. Hãy dùng volume bền vững hoặc plugin lưu trữ (S3, Google Cloud Storage, Azure, Uploadthing hoặc Vercel Blob).

### Mình có cần output standalone không?
Hướng dẫn Docker của Payload dùng nó để có image runner gọn nhẹ. Nếu không, bạn phải đưa toàn bộ `node_modules` vào image.

## Bước tiếp theo

- [Healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Backup Postgres trong Coolify](/blogs/postgres-backups-coolify)
