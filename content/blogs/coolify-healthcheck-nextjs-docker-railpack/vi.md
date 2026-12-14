---
title: Cách thêm healthcheck cho app Next.js trên Coolify (Docker và Railpack)
seoTitle: Thêm healthcheck cho app Next.js trên Coolify
description: Thêm route /api/health và healthcheck Coolify cho Next.js chạy Docker hoặc Railpack. Sửa lỗi thiếu curl, bẫy HOSTNAME và deploy khởi động chậm.
category: Triển khai
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: coolify healthcheck
keywords: [coolify healthcheck, healthcheck nextjs docker, coolify railpack curl, dockerfile healthcheck node, coolify rolling update]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip quay video demo màn hình và trình edit AI sẽ cắt gọn, tiện để quay một clip ngắn về cài đặt healthcheck trên Coolify gửi cho team.
rankizzBlurb: Rankizz theo dõi xem các trang bạn deploy có được index và được AI search trích dẫn hay không, dữ liệu lấy qua REST API và MCP server.
---

Healthcheck cho Coolify biết khi nào container mới đã sẵn sàng nhận traffic. Với app Next.js, bạn cần hai thứ: một route `/api/health` nhỏ và vài thiết lập đúng trong Coolify. Lỗi hay gặp nhất là deployment fail healthcheck dù site vẫn chạy bình thường. Gần như lúc nào nguyên nhân cũng là image không có `curl` hoặc `wget`.

Bài này đi qua cả build bằng Dockerfile lẫn Railpack. Mình dựa trên hai app đang chạy trên Coolify của mình: một site nhỏ dùng Railpack và một app lớn hơn dùng Dockerfile.

![Sơ đồ: khi rolling update, container mới khởi động, chờ hết start period (thời gian ân hạn trước khi tính lỗi), rồi curl hoặc wget chạy bên trong container với GET localhost:3000/api/health. Nếu trả 200, container mới nhận traffic và container cũ bị gỡ. Nếu sau các lần retry vẫn không healthy, container mới bị gỡ và bản cũ tiếp tục phục vụ. Ghi chú đỏ: check lỗi mà site vẫn chạy nghĩa là image không có curl hay wget, sửa bằng RAILPACK_DEPLOY_APT_PACKAGES=curl; bị connection refused thì đặt HOSTNAME=0.0.0.0. Ghi chú xám: bật healthcheck trên dashboard thì HEALTHCHECK trong Dockerfile bị bỏ qua.](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## Trả lời nhanh

Thêm một route trả về `200 {"status":"ok"}`, rồi bật healthcheck trong Coolify với method GET, host `localhost`, port của app và path `/api/health`. Hãy chắc là image có `curl` hoặc `wget`, vì Coolify chạy check ngay bên trong container. Nếu không cài được cái nào, dùng `HEALTHCHECK` viết bằng Node trong Dockerfile và để tắt check trong dashboard Coolify.

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## Vì sao cần healthcheck

Container đang chạy không có nghĩa là app đang hoạt động. Trên một VPS đơn lẻ, process vẫn có thể sống trong khi app thì không: Node kẹt trong một task dài, connection pool tới database cạn, server bị out-of-memory killer giết một nửa rồi restart dở, ổ đĩa đầy, hoặc app đang lắng nghe nhầm interface. Docker vẫn báo "running". Healthcheck là một câu hỏi có/không nhỏ mà Docker, Coolify và mọi thứ đứng trước app có thể hỏi: "Bây giờ bạn có xử lý được request không?"

**Nó bảo vệ deploy khỏi downtime.** Không có check, container mới có thể nhận traffic khi còn đang boot, chạy migration hay warm up, và người dùng thấy lỗi 502. Có check, rolling update của Coolify sẽ đợi container mới báo healthy, và giữ container cũ chạy nếu nó không bao giờ healthy. Đây là lý do chính mình bật nó, và khớp với những gì tài liệu Coolify mô tả về rolling update.

**Nó làm lộ các vấn đề của VPS rẻ.** Server nhỏ ít RAM và chỉ có một ổ đĩa. Check fail thì container bị đánh dấu unhealthy, và dashboard hiện ra. Sau đó chuyện gì xảy ra còn tùy setup của bạn. Restart policy của Docker khởi động lại container đã thoát, chứ không phải container chỉ unhealthy, nên đừng nghĩ container unhealthy sẽ tự restart.

**Nó đi cùng uptime monitor, không thay thế chúng.** Check của Coolify chạy trong container và quyết định deploy. Uptime monitor (Uptime Kuma, Better Stack, UptimeRobot hoặc tương tự) chạy từ bên ngoài và kiểm tra cả đường đi: DNS, TLS, proxy và app của bạn. Chỉ góc nhìn từ ngoài mới cho bạn biết site không truy cập được và gửi alert. Hãy trỏ monitor vào cùng route `/api/health`, hoặc một trang public, và dùng cả hai.

**Nó là hợp đồng mà load balancer hay proxy dựa vào.** Nếu sau này bạn chạy nhiều hơn một replica hoặc đặt load balancer phía trước, nó cần một tín hiệu cho từng backend để ngừng gửi request tới instance hỏng. Load balancer của cloud sẽ thăm dò một path bạn chọn, và `/api/health` chính là path đó. Reverse proxy như Traefik có thể tính đến trạng thái health của Docker, mình chưa thử trên mọi phiên bản, nên hãy xem tài liệu của bản bạn dùng. Một container đơn lẻ cũng được lợi từ proxy đứng trước nó.

Một nguyên tắc thiết kế: giữ route thật nông. Trả `200` khi process xử lý được request, và đừng query database trong đó. Nếu check phụ thuộc database, một lần database chớp tắt có thể làm mọi instance cùng unhealthy, biến sự cố nhỏ thành sập toàn bộ. Những check sâu hơn hãy đặt ở một endpoint riêng mà chỉ monitor của bạn gọi.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, App Router |
| Node.js | 22 trở lên |
| Host | Coolify (self-hosted), proxy Traefik |
| Build pack | Dockerfile (standalone output) và Railpack (`next start`) |
| Base image | `node:<LTS_VERSION>-bookworm-slim` |
| Placeholder | `app.example.com`, `my-app` |

## Bước 1: thêm route health

Tạo một route handler trả lời ngay khi Next.js nhận request. Giữ nó nhẹ. Đừng query database ở đây, trừ khi bạn muốn database sập là app bị đưa ra khỏi vòng phục vụ.

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

Test ở local:

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

Kết quả mong đợi:

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## Bước 2: cấu hình Coolify

Mở application, vào phần Healthcheck và dùng khối ở phần trả lời nhanh. Đây là ý nghĩa của từng trường.

| Trường | Giá trị | Ghi chú |
| --- | --- | --- |
| Method | GET | Coolify cũng có POST |
| Scheme | http | Check chạy trong container nên không cần TLS |
| Host | localhost | Bên trong container |
| Port | 3000 | Khớp với `PORT`. Theo tài liệu Coolify, để trống port thì dùng port được expose đầu tiên |
| Path | `/api/health` | Route ở trên |
| Return code | 200 | Status mong đợi |
| Interval | 30 | Số giây giữa các lần check |
| Timeout | 5 | Số giây trước khi một lần check bị tính là fail |
| Retries | 3 | Số lần fail liên tiếp trước khi thành unhealthy |
| Start period | 30 | Khoảng ân hạn trước khi fail bắt đầu được tính |

Tài liệu Coolify nói mỗi giá trị thời gian phải từ một giây trở lên, và retries từ một trở lên. Họ không liệt kê giá trị mặc định dạng số, nên bạn tự đặt nhé.

## Check trong dashboard tương tác thế nào với HEALTHCHECK trong Dockerfile

Nếu bạn bật healthcheck trong dashboard Coolify, nó sẽ thay thế chỉ thị `HEALTHCHECK` trong image. Tài liệu Coolify nói check ở dashboard ghi đè check của image, và muốn dùng bản trong Dockerfile thì phải tắt check ở dashboard rồi deploy lại.

Điều này có hệ quả thực tế. `HEALTHCHECK` trong Dockerfile của mình không bao giờ chạy khi check ở dashboard đang bật. Vì vậy image phải đáp ứng được check ở dashboard, nghĩa là cần có curl hoặc wget.

## Vì sao check chạy bên trong container

Coolify không thăm dò app từ bên ngoài. Theo tài liệu, các check HTTP từ dashboard chạy trong container của application bằng `curl` hoặc `wget`. Cài curl lên host không giúp được gì. Image cuối cùng phải có một trong hai.

Triệu chứng khá đặc trưng. Deployment fail healthcheck, Coolify rollback hoặc báo unhealthy, nhưng khi bạn mở domain của container trước đó, hoặc chạy app bằng tay, nó vẫn chạy tốt. App không có lỗi. Chỉ là check không chạy được.

Để xác nhận, chạy lệnh này trên server:

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

Nếu thấy `neither installed` thì đó là vấn đề của bạn.

## Cách sửa 1: Dockerfile, cài curl ở runner stage

Image Node bản slim không kèm curl. Chỉ thêm nó ở runner stage để các stage build vẫn gọn.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

Flag `--no-install-recommends` và `rm -rf /var/lib/apt/lists/*` giúp layer nhỏ. Deploy lại là check ở dashboard chạy được.

## Cách sửa 2: Railpack, thêm system package

Với Railpack, cách được hỗ trợ mà mình tìm thấy là các biến apt package. [Tài liệu biến môi trường của Railpack](https://railpack.com/config/environment-variables) liệt kê `RAILPACK_DEPLOY_APT_PACKAGES`, dùng để thêm apt package vào image cuối, và `RAILPACK_BUILD_APT_PACKAGES`, dùng để thêm chúng trong lúc build.

Trong Coolify, thêm nó thành một biến của application:

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

Điều mình đã kiểm chứng: tên biến và mục đích của chúng, theo tài liệu Railpack. Điều mình chưa kiểm chứng: hành vi chính xác bên trong phần tích hợp Railpack của Coolify, ví dụ liệu Coolify có truyền biến của application cho Railpack như cấu hình build ở mọi phiên bản hay không. Tài liệu Railpack cũng lưu ý các biến cấu hình build được đọc theo cách xử lý môi trường riêng của nó. Sau khi deploy lại, hãy chạy lệnh `docker exec` ở trên để xác nhận curl đã có, đừng cứ thế giả định.

Thứ tự an toàn của mình: tắt healthcheck, thêm curl, deploy lại, xác nhận curl tồn tại, rồi mới bật healthcheck trở lại.

## Cách sửa 3: HEALTHCHECK bằng Node, không cần curl

Nếu không muốn cài gì thêm, dùng `fetch` có sẵn của Node. Đặt đoạn này vào Dockerfile và để tắt healthcheck trong dashboard Coolify, vì check ở dashboard sẽ thay thế nó.

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

Nó đọc `PORT` từ môi trường, gọi route health qua loopback, và thoát với mã 1 nếu nhận phản hồi không phải 2xx hoặc lỗi kết nối. Ở app lớn hơn của mình có cả hai: cài curl cho check ở dashboard, và `HEALTHCHECK` này làm phương án dự phòng ở cấp image.

## Bẫy HOSTNAME=0.0.0.0

`server.js` của standalone đọc các biến môi trường `HOSTNAME` và `PORT`. Tài liệu Next.js dùng `PORT=8080 HOSTNAME=0.0.0.0 node server.js` làm cách để đặt chúng.

Mình đặt `HOSTNAME=0.0.0.0` để server lắng nghe trên mọi interface trong container. Proxy của Coolify và healthcheck cần truy cập được nó. Cẩn thận nhé, vì các nền tảng container thường đặt `HOSTNAME` mặc định thành ID của container, và server bind vào cái tên đó có thể không trả lời trên `localhost`. Nếu healthcheck bị connection refused trong khi log báo server đã chạy, hãy kiểm tra chỗ này trước. Mình chưa tự tái hiện đúng lỗi đó, nên hãy coi nguyên nhân này là một manh mối, không phải điều chắc chắn.

## Start period cho boot chậm và migration

Đặt start period dài hơn lần boot chậm nhất của bạn. Nó là khoảng ân hạn trước khi fail bắt đầu được tính. Nếu app chạy migration hoặc warm cache lúc khởi động, 30 giây có thể không đủ, và deploy fail dù vài giây sau app đã sẵn sàng.

Trong Dockerfile của mình, check của image dùng start period 60 giây với 5 retries. Trong dashboard Coolify của site nhỏ, mình dùng 30 giây. Hãy tăng lên khi bạn thấy deploy chuyển sang unhealthy rồi tự hồi phục.

Một điểm nữa trong setup của mình: mình chạy migration lúc Docker build, không phải lúc container khởi động, nên container boot nhanh. Nhờ vậy start period giữ được ngắn. Cách làm này có trong [bài chuyển từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Hành vi của rolling update

Khi healthcheck pass, tài liệu Coolify nói nó đợi container mới healthy rồi mới gỡ container cũ. Nếu bản thay thế không bao giờ healthy, nó bị gỡ và bản healthy vẫn tiếp tục chạy. Không có healthcheck, Coolify không phân biệt được "đã khởi động" với "đã sẵn sàng", nên một bản release hỏng có thể thay thế bản đang chạy tốt.

Đó là lý do chính để thêm check. Một lần deploy fail mà bản cũ vẫn phục vụ là kết quả tốt.

Tài liệu Coolify cũng nói với Traefik, các container unhealthy bị loại khỏi routing, và nếu tất cả đều unhealthy thì request có thể nhận 404 hoặc "No available server."

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Deploy fail healthcheck, site vẫn chạy | Image không có curl hay wget | Cài curl (Dockerfile) hoặc `RAILPACK_DEPLOY_APT_PACKAGES=curl` |
| Healthcheck bị connection refused | Server bind sai interface | Đặt `HOSTNAME=0.0.0.0` |
| Check pass ở local, fail trong Coolify | Port trong cài đặt không khớp `PORT` | Đặt cùng một port ở cả hai nơi |
| Deploy chuyển unhealthy rồi tự hồi phục | Start period ngắn hơn thời gian boot | Tăng start period |
| `HEALTHCHECK` trong Dockerfile có vẻ bị bỏ qua | Healthcheck ở dashboard ghi đè nó | Tắt check ở dashboard để dùng check trong Dockerfile |
| Check trả về 404 | Sai path, hoặc route chưa được build | Xác nhận `/api/health` có trong bản build đã deploy |
| Check trả về 307 hoặc 308 | Middleware hoặc rule redirect chặn route | Loại `/api/health` khỏi redirect |
| Site trả về "No available server" | Tất cả container đều unhealthy | Sửa check rồi deploy lại |
| Healthcheck lúc pass lúc fail khi có tải | Timeout quá chặt | Tăng timeout và retries |

## Bảo mật

Route health là public, nên hãy giữ nó thật nhàm chán.

- Chỉ trả về status. Đừng kèm phiên bản, hostname, giá trị biến môi trường hay chi tiết database.
- Đừng đặt secret vào lệnh check hay URL.
- Nếu thêm một check readiness sâu hơn, hãy đặt nó sau một route riêng có bảo vệ và dùng runtime token. Xem mẫu bearer trong [bài về cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Giữ runtime secret ở dạng runtime variable. Healthcheck không bao giờ cần chúng.
- Chỉ cài curl và ca-certificates ở runner stage, và chạy app bằng user không phải root.

## Nếu bạn dùng AI agent cho việc này

Agent có thể viết route và các dòng Dockerfile. Hãy giữ các quy tắc sau.

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret vào chat, và đừng để agent in chúng ra.
- Bắt nó hiển thị các lệnh phá hủy (xóa volume, đổi DNS, force deploy) và chờ bạn duyệt.
- Cho nó quyền tối thiểu, ví dụ một API token có phạm vi hẹp, và thử trên project staging trước.

## Câu hỏi thường gặp

### Healthcheck của Coolify có chạy bên trong container của mình không?
Có. Các check HTTP từ dashboard chạy trong container của application bằng curl hoặc wget, nên image cuối cùng phải có một trong hai.

### Healthcheck của Coolify có ghi đè HEALTHCHECK trong Dockerfile không?
Có, khi healthcheck ở dashboard được bật. Muốn dùng bản trong Dockerfile, hãy tắt check ở dashboard rồi deploy lại.

### Làm sao thêm curl vào build Railpack?
Đặt `RAILPACK_DEPLOY_APT_PACKAGES=curl` cho application, deploy lại và xác nhận bằng `docker exec`. Tên biến lấy từ tài liệu Railpack, nhưng hãy kiểm tra xem nó có chạy trên phiên bản Coolify của bạn không.

### Có chạy healthcheck mà không cần curl được không?
Được. Dùng `HEALTHCHECK` trong Dockerfile gọi `fetch` của Node, và để tắt check ở dashboard.

### Nên đặt start period bao nhiêu?
Dài hơn lần boot chậm nhất của bạn. Mình dùng 30 giây trong dashboard cho site nhỏ và 60 giây trong Dockerfile cho app lớn hơn.

## Bước tiếp theo

- Chuyển cả app: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Thay cron của Vercel: [Cron job cho app Next.js trên Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Healthcheck cho endpoint MCP: [Deploy MCP server bằng Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Khi deploy đã ổn định, [Rankizz](rankizz:inline-indexing-tracking) có thể theo dõi xem các trang mới của bạn có được index và được AI search trích dẫn hay không, qua dashboard, REST API hoặc MCP server.
