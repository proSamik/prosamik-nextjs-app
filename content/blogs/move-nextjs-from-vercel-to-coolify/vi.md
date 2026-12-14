---
title: Chuyển app Next.js từ Vercel sang Coolify (Railpack và Dockerfile)
seoTitle: Chuyển Next.js từ Vercel sang Coolify
description: Chuyển app Next.js từ Vercel sang Coolify bằng Railpack hoặc Dockerfile. Gồm env var, cron, migration, healthcheck, standalone output và cách rollback.
category: Triển khai
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: chuyển từ vercel sang coolify
keywords: [vercel sang coolify, migrate nextjs từ vercel, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip quay màn hình và trình edit AI sẽ cắt gọn đoạn quay, tiện cho một video deploy ngắn hoặc demo trước và sau khi bạn migrate.
rankizzBlurb: Rankizz theo dõi xem site sau khi chuyển có còn được index và được AI search trích dẫn không, dữ liệu lấy qua REST API và MCP server.
---

Mình đang chạy hai app Next.js trên Coolify. Một là site cá nhân nhỏ, trước đây deploy trên Vercel, giờ build bằng Railpack mà không cần config gì. Cái còn lại là app lớn hơn, build từ Dockerfile. Trong bài này mình đi qua cả hai cách, để bạn chọn cách hợp với app của mình và tránh được những cái bẫy mình đã dính.

Bạn cần có một instance Coolify đã gắn server, một Git repo và một app Next.js build được ở máy local. Phần việc riêng cho host thì ít. Phần lớn công sức nằm ở chỗ thay thế những thứ Vercel âm thầm làm giúp bạn: cron, build hook, preview và việc chia scope cho env var.

![Sơ đồ: năm việc Vercel từng làm hộ bạn, mỗi việc có mũi tên tới thứ thay thế trên Coolify. crons trong vercel.json thành một Scheduled Task cho mỗi cron, script vercel-build thành migration trong Dockerfile build hoặc một bước trước deploy, phạm vi env var thành NEXT_PUBLIC_* lúc build và secret chỉ ở runtime, health và rollback tự động thành healthcheck GET /api/health và deploy lại commit trước, còn preview deploy cho mỗi PR thành một app thứ hai cho nhánh staging. Bên phải là chọn build pack: Railpack cho app Next.js đơn giản, không cần config, chạy next start, hoặc Dockerfile khi cần migration trong build, user không phải root, output standalone và thư viện native.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## Trả lời nhanh

Tạo một application mới trong Coolify từ Git repo của bạn rồi chọn build pack. Với app Next.js thông thường, chọn Railpack và deploy mà không cần thêm file nào. Nếu cần thư viện native, migration trong lúc build, user không phải root hoặc standalone output thì dùng Dockerfile. Cả hai cách đều như nhau: đặt biến `NEXT_PUBLIC_*` ở build-time, để secret chỉ có ở runtime, thêm healthcheck và tạo lại từng cron của Vercel thành một Scheduled Task trong Coolify.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Môi trường

| Mục | Giá trị dùng trong bài |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 trở lên, nằm trong khoảng `engines` của `package.json` |
| Host | Coolify (self-hosted) với proxy Traefik |
| Build pack | Railpack, Dockerfile (thêm Nixpacks để so sánh) |
| Database | PostgreSQL là một resource riêng trong Coolify |
| Placeholder | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

Tài liệu của Coolify ghi Railpack ở trạng thái Beta vào thời điểm mình viết, và liệt kê Nixpacks, Static, Dockerfile, Docker Compose là các build pack còn lại. Bạn nên xem trạng thái mới nhất trong [tài liệu Coolify](https://coolify.io/docs) trước khi chốt.

## Rời Vercel thì mất những gì

Vercel làm ngầm khá nhiều việc. Sang Coolify, mỗi việc đó đều cần một cách thay thế rõ ràng.

| Trên Vercel | Trên Coolify |
| --- | --- |
| `crons` trong `vercel.json` | Mỗi cron là một Scheduled Task của Coolify. Xem [bài về cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| Script `vercel-build` | Không chạy. Bạn tự làm migration, trong bước build của Dockerfile hoặc một bước pre-deploy. |
| Preview deployment cho mỗi PR | Không tự có. Hãy tạo một application Coolify thứ hai cho nhánh staging. |
| Observability và log drain | Log container trong Coolify, cộng thêm analytics và error tracking của bạn. |
| Chia scope cho env var | Bạn tự quyết: build-time cho `NEXT_PUBLIC_*`, runtime cho secret. |
| Cache tối ưu ảnh | Nằm trên ổ đĩa server của bạn. Nhớ tính volume cho nó. |
| Health check và rollback tự động | Thêm healthcheck. Rollback bằng cách redeploy commit hoặc image trước đó. |

Bạn cứ để `vercel.json` trong repo cũng được, nhưng mục `crons` sẽ không bao giờ chạy trên Coolify. Ở site nhỏ của mình, mình giữ `vercel.json` với `"git": {"deploymentEnabled": false}` để Vercel không build nữa. Đường dẫn cron cũ giờ có một Scheduled Task trên Coolify gọi đúng route đó.

## Cách 1: Railpack (không cần config)

Railpack là đường ngắn nhất. Site nhỏ của mình không có Dockerfile trong repo. `package.json` có `build: next build`, `start: next start` và trường `engines` là `node >=22 <26`.

1. Trong Coolify, tạo một application từ Git repository của bạn.
2. Đặt build pack là Railpack.
3. Thêm các env var (phần tiếp theo).
4. Đặt domain, ví dụ `https://app.example.com`, rồi deploy.

Kết quả mong đợi: log deployment hiện bước install, rồi `next build`, sau đó container khởi động và proxy chuyển domain của bạn tới nó.
Những điểm cần kiểm tra ở cách này:

- Phiên bản Node mà Railpack chọn phải khớp với `engines`. Nếu lệch, bạn sẽ gặp lỗi cú pháp hoặc lỗi dependency lúc build.
- Railpack đọc cấu hình từ các env var như `RAILPACK_BUILD_CMD` và `RAILPACK_INSTALL_CMD`. Mình đã đối chiếu các tên này trong [tài liệu Railpack](https://railpack.com/config/environment-variables), trang đó cũng liệt kê `RAILPACK_BUILD_APT_PACKAGES` và `RAILPACK_DEPLOY_APT_PACKAGES` cho các gói hệ thống.
- Nếu muốn healthcheck do Coolify chạy bằng curl, image cuối phải có curl. Bài về healthcheck có nói rõ: [healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Mình không dùng `output: 'standalone'` cho app này. `next start` chạy ổn và giữ setup đơn giản. Mình chỉ đặt `outputFileTracingRoot: process.cwd()` để tracing luôn bám vào thư mục dự án.

## Cách 2: Dockerfile (kiểm soát nhiều hơn)

App lớn của mình dùng Dockerfile và `output: 'standalone'`. Đây là bản đã lược bớt thông tin, tên chỉ là placeholder.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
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

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Hãy thay `<LTS_VERSION>` bằng major version của Node mà app của bạn hỗ trợ. Mỗi quyết định trong file đều có lý do.

**Multi-stage build.** Dependencies, build và runtime là các stage tách biệt. Stage runner chỉ chứa standalone output, nên image cuối không mang theo công cụ build, source code hay dev dependency.

**BuildKit cache mount.** Bước `npm ci` cache `/root/.npm`. Bước build cache thư mục webpack cache giữa các lần build trên server. `sharing=locked` khiến hai lần build chạy cùng lúc phải chờ nhau thay vì làm hỏng cache. Chỉ có code đã biên dịch được cache.

**Build arg và runtime env.** Coolify truyền các biến được đánh dấu "Available at Buildtime" dưới dạng build arg. Chúng chỉ tồn tại trong stage builder và không được giữ lại trong image cuối. Những giá trị mà browser bundle cần (`NEXT_PUBLIC_*`) bắt buộc phải nằm ở đó, vì Next.js nhúng chúng vào lúc build. Secret chỉ dành cho server thì nên chỉ có ở runtime: Coolify đưa chúng vào container đang chạy, và mình cố ý không khai báo chúng bằng `ARG`. Ngoại lệ là giá trị mà bước build thật sự cần. Với mình đó là URL database để chạy migration. Còn key chỉ dùng để upload source map lên nhà cung cấp analytics thì chỉ dành cho build và không bao giờ vào runtime container.

**Migration trong lúc build.** Coolify không chạy `vercel-build` của Vercel, nên mình chuyển migration vào bước build. Nếu migration lỗi thì deployment lỗi, và container cũ vẫn tiếp tục phục vụ. Cách này an toàn hơn là chạy code mới trên schema cũ. Đoạn `test -n "$MY_DB_URL"` giúp báo lỗi ngay khi thiếu biến.

**Xóa `.env*` khỏi standalone.** Mấy dòng `rm` cuối xóa mọi file `.env` trong `.next/standalone`, để secret không bao giờ bị đóng vào một layer của image. Mình cũng xóa `standalone/public` vì stage sau copy `public` một cách tường minh.

**User không phải root.** App chạy với uid 1001. Nếu một dependency bị chiếm quyền, nó cũng không có root trong container.

**HOSTNAME và PORT.** `server.js` của standalone đọc cả hai. Tài liệu Next.js ghi `PORT` và `HOSTNAME` là cách để chọn chúng, ví dụ `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Nếu thiếu `HOSTNAME=0.0.0.0`, proxy hoặc healthcheck có thể không tới được server.

**curl.** Healthcheck trên dashboard của Coolify chạy bên trong container bằng curl hoặc wget. Image slim không có cái nào, nên mình cài curl.

**HEALTHCHECK.** Healthcheck ở mức image dùng `fetch` có sẵn của Node, nên không cần curl. Theo tài liệu Coolify, healthcheck trên dashboard khi được bật sẽ thay thế `HEALTHCHECK` của image. Chi tiết nằm trong [bài về healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Scope của env var

Quy tắc rất đơn giản. Browser cần thì biến phải có lúc build. Chỉ server cần thì để runtime thôi.

| Loại biến | Ví dụ | Scope trong Coolify |
| --- | --- | --- |
| Công khai, được nhúng vào client bundle | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (và runtime) |
| Secret của server | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Chỉ runtime |
| Chính bước build cần | `MY_DB_URL` (cho migration) | Buildtime, và runtime nếu app dùng |
| Key upload chỉ dành cho build | key upload source map | Chỉ buildtime, không bao giờ runtime |

Đừng đánh dấu secret là build-time trừ khi bước build thật sự cần. Trên Railpack cũng áp dụng quy tắc này: đặt `NEXT_PUBLIC_*` làm biến build và secret làm biến runtime.

## Những cái bẫy của standalone output

`output: 'standalone'` tạo ra `.next/standalone` với một `server.js` tối giản. Tài liệu Next.js nói nó mặc định không copy `public` và `.next/static`, nên bạn phải tự copy chúng cạnh `server.js`. Dockerfile ở trên làm việc đó bằng ba dòng `COPY`.

Thêm ba cái bẫy nữa, đều lấy từ [tài liệu Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output):

- `outputFileTracingRoot` mở rộng gốc tracing khi file nằm ngoài thư mục dự án, như trong monorepo.
- Những file bạn đọc lúc runtime qua `process.cwd()` có thể không được trace. Hãy thêm chúng bằng `outputFileTracingIncludes`, nếu không image sẽ thiếu file.
- Binary native (ví dụ từ thư viện ML hoặc xử lý ảnh) có thể cần `outputFileTracingIncludes` và thư viện hệ thống trong stage runner. Khi rời Nixpacks, mình phải tự cài OpenMP runtime và libGL cho một dependency ML native.

## Railpack vs Dockerfile vs Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Setup | Không cần file | Bạn tự viết và bảo trì | `nixpacks.toml` là tùy chọn |
| Kiểm soát | Env var và file config | Toàn quyền | Vừa phải |
| Migration trong build | Lằng nhằng | Dễ | Làm được |
| Không root, xóa `.env` | Hạn chế | Có | Hạn chế |
| Thư viện native | Qua biến gói apt | Tự cài | Qua gói Nix |
| Phù hợp nhất với | App đơn giản, site cá nhân | App phức tạp hoặc nhạy cảm | Setup có sẵn |

Mình chuyển app lớn khỏi Nixpacks vì một lý do cụ thể. Nixpacks chỉ nhận major version của Node, nên mình có một `nixpacks.toml` ghim Node qua một archive nixpkgs cố định. Dockerfile ghim chính xác base image và gom mọi thứ vào một file dễ review. Cái giá là các thư viện native mà Nixpacks từng lo giờ phải cài tay.

## Rollback

Rollback trên Coolify nghĩa là redeploy commit hoặc image trước đó. Hãy tính sẵn cách làm trước khi chuyển hẳn.

- Giữ Vercel ở trạng thái deploy được trong tuần đầu, và hạ DNS TTL xuống thấp, để bạn còn đường quay lại.
- Trong Coolify, redeploy commit trước đó nếu một bản release bị lỗi.
- Khi có healthcheck, rolling update của Coolify chờ container mới khỏe rồi mới gỡ container cũ, và giữ lại container cũ nếu container mới lỗi. Thông tin này lấy từ tài liệu Coolify.
- Nếu bạn phục vụ asset của build qua CDN, hãy giữ lại các prefix release cũ. App lớn của mình upload asset vào một đường dẫn riêng cho từng release và không bao giờ xóa release cũ, nên redeploy một image cũ vẫn tìm được asset của nó. Cách setup này có trong [bài về CDN Cloudflare R2](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Đừng bao giờ trỏ URL CDN của production vào asset chưa được upload từ đúng bản build đó.

## Checklist chuyển hẳn

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Nếu lệnh đầu trả về bất kỳ thứ gì khác 200, hãy sửa xong rồi mới đụng tới DNS.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Browser hiện `undefined` cho một giá trị công khai | `NEXT_PUBLIC_*` chỉ được đặt ở runtime | Đánh dấu Available at Buildtime rồi redeploy |
| Build lỗi, `MY_DB_URL` trống | Bước migration cần nó lúc build | Đánh dấu Available at Buildtime, nhưng đừng để nó lọt vào client bundle |
| Deploy lỗi healthcheck, site vẫn chạy | Image không có curl hoặc wget | Cài curl (Dockerfile) hoặc dùng gói apt deploy của Railpack |
| 502 hoặc "No available server" | Server bind vào localhost trong container | Đặt `HOSTNAME=0.0.0.0` |
| Style và ảnh bị 404 trên standalone | Chưa copy `public` và `.next/static` | Thêm các dòng `COPY` cạnh `server.js` |
| Runtime đọc một file bị thiếu | File không được trace vào standalone | Thêm `outputFileTracingIncludes` |
| Cron không bao giờ chạy | Cron trong `vercel.json` không chạy trên Coolify | Tạo một Scheduled Task |
| Module native không load được | Image slim thiếu thư viện hệ thống | Cài nó trong stage runner |

## Bảo mật

Hãy coi lần migrate này là dịp siết chặt mọi thứ.

- Đưa mọi secret vào giao diện environment của Coolify. Đừng commit, đừng đóng vào layer của image, đừng dán vào chat.
- Giữ secret chỉ ở runtime. Biến build-time dùng được ở mọi bước build, nên chỉ dùng khi bước build thật sự cần.
- Xóa `.env*` khỏi standalone output, như Dockerfile ở trên.
- Chạy app bằng user không phải root.
- Chỉ cấp cho user database của app những quyền nó cần. Nếu được, hãy dùng một user riêng có quyền rộng hơn cho migration.
- Bảo vệ route cron bằng bearer token lấy từ một biến runtime. Xem [bài về cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Đổi mọi secret từng nằm trong dashboard Vercel mà bạn sắp rời đi.

## Nếu bạn dùng AI agent cho việc này

Agent giúp được nhiều với Dockerfile và config, nhưng hãy đặt luật chơi trước.

- Bảo agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng dán secret vào chat, và đừng để agent in chúng ra. Hãy dùng placeholder.
- Bắt nó hiển thị các lệnh phá hủy (xóa volume, đổi DNS, force deploy) và chờ bạn đồng ý.
- Cấp quyền tối thiểu: một API token có phạm vi hẹp và một project staging trước.

## Câu hỏi thường gặp

### Railpack hay Dockerfile tốt hơn cho Next.js trên Coolify?
Dùng Railpack khi app của bạn chỉ là một bản build Next.js thông thường và bạn muốn không phải config gì. Dùng Dockerfile khi bạn cần migration trong build, user không phải root, standalone output, cache mount hoặc thư viện native.

### Cron của Vercel có chạy trên Coolify không?
Không. Mục `crons` trong `vercel.json` chỉ Vercel đọc. Hãy tạo lại từng cron thành một Scheduled Task của Coolify gọi cùng route đó.

### Tôi có cần `output: 'standalone'` không?
Không. `next start` vẫn chạy được, và site nhỏ của mình dùng đúng cách đó. Standalone cho image nhỏ hơn và chạy bằng `node server.js` đơn giản, nhưng bạn phải tự copy `public` và `.next/static`.

### Tôi đặt biến NEXT_PUBLIC ở đâu?
Đặt chúng làm biến build-time. Next.js nhúng chúng vào client bundle trong lúc `next build`, nên giá trị chỉ có ở runtime sẽ không tới được browser.

### Rollback như thế nào?
Redeploy commit hoặc image trước đó trong Coolify. Nếu bạn dùng CDN cho asset của build, hãy giữ lại các prefix release cũ để image cũ vẫn tìm được asset của nó.

## Bước tiếp theo

- Tạo lại từng cron: [Cron job cho app Next.js trong Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Thêm healthcheck: [Healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Phục vụ asset qua CDN: [Next.js với Cloudflare R2 và wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Host một MCP endpoint trong cùng app: [Deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Nếu muốn cho team xem quá trình chuyển, [Subclip](subclip:inline-deploy-walkthrough) có thể quay một video màn hình ngắn và trình edit AI sẽ cắt gọn giúp bạn. Khi site đã chạy, [Rankizz](rankizz:inline-post-migration-tracking) có thể theo dõi xem các trang đã chuyển có còn được index và được AI search trích dẫn không.
