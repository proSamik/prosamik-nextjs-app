---
title: Cách xem log Next.js trong Coolify (Runtime Logs, Deployment Logs, Log Drains)
seoTitle: Xem log Next.js trong Coolify: Runtime Logs, Drains
description: Tìm log runtime và log deployment của Next.js trong Coolify, ghi log JSON để mở rộng được trong giao diện, đọc bằng docker logs và chuyển tiếp bằng log drain.
category: Observability
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: log nextjs coolify
keywords: [log nextjs coolify, coolify runtime logs, coolify deployment logs, coolify log drain, structured logging nextjs, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện khi bạn muốn quay một clip ngắn chỉ chỗ xem runtime log trong Coolify cho runbook hoặc đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang bạn đã đăng và việc chúng được AI search trích dẫn, hữu ích khi bạn duy trì một bộ hướng dẫn như bài này.
---

Trên Vercel, bạn mở một deployment rồi đọc function log. Với Coolify, cùng thông tin đó nằm ở hai chỗ khác nhau, và nhầm chỗ là lý do phổ biến nhất khiến người ta tưởng log bị mất. Bài này chỉ bạn log nào nằm ở đâu, cách cho Next.js ghi log dễ đọc trong Coolify, và cách đẩy log ra khỏi server khi bạn cần tìm kiếm và lưu lâu dài.

Bạn cần một app Next.js đã deploy trên Coolify và quyền cập nhật application trong Coolify, vì tài liệu Coolify nói việc xem log container đòi hỏi quyền này.

![Sơ đồ: deploy, redeploy hoặc restart sẽ chạy build, pull image và rollout có healthcheck, output đó vào Deployment Logs, nơi hiện lỗi build. Rollout khởi động một container mới. App Next.js ghi console.log và console.error thành từng dòng JSON ra stdout và stderr của container, và Runtime Logs hiển thị chúng theo Time, Type, Message. docker logs qua SSH là phương án dự phòng, còn log drain tới Axiom, New Relic, CloudWatch hoặc Fluent Bit cho bạn tìm kiếm và cảnh báo.](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## Trả lời nhanh

Output của build và deploy nằm trong **Deployment Logs**. Những gì app đang chạy in ra stdout và stderr nằm trong **Runtime Logs**. Trong Next.js, `console.log` và `console.error` đi ra stdout và stderr, nên chúng hiện trong Runtime Logs. Muốn tìm kiếm, lưu trữ và cảnh báo, hãy bật log drain của Coolify (Axiom, New Relic, Amazon CloudWatch Logs hoặc config Fluent Bit tự viết), vì theo tài liệu Coolify, việc lưu trữ và cảnh báo do nhà cung cấp bên ngoài lo.

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, App Router |
| Host | Coolify (self-host), resource dạng application |
| Build pack | Railpack hoặc Dockerfile, cả hai đều ghi stdout của container như nhau |
| Nguồn log | stdout và stderr của container |
| Placeholder | `app.example.com`, `<your-app-container>` |

## Hai loại log

Coolify tách log theo thứ đã tạo ra chúng. Tài liệu chính thức về application operations mô tả cả hai:

| Ở đâu | Hiển thị gì | Dùng để làm gì |
| --- | --- | --- |
| **Deployment Logs** | Lần deploy hiện tại và trước đó, redeploy và restart | Lỗi build, lỗi pull image, healthcheck thất bại lúc rollout |
| **Runtime Logs** | stdout và stderr của các container hiện tại của application | Lỗi request, output `console.log` của bạn, crash sau khi khởi động |

Tài liệu nói lỗi build và lỗi pull image hiện trong Deployment Logs, không phải runtime log. Nếu deploy chưa bao giờ hoàn tất thì không có container mới, nên Runtime Logs sẽ không cho bạn thấy lý do. Vì vậy hãy mở Deployment Logs trước. Để mở lại một deployment vẫn đang chạy, dùng **Deploying... View log**.

Trong Runtime Logs, trình xem tách riêng **Time**, **Type** và **Message**, và bạn có thể mở rộng một dòng để xem JSON đã được format. Chi tiết cuối này quyết định bước tiếp theo.

## Bước 1: ghi log để trình xem dùng được

Next.js không cần thư viện logging cho việc này. Mọi thứ ghi ra stdout hoặc stderr đều được thu lại. Thứ bạn kiểm soát là hình dạng của nó. Mỗi sự kiện một object JSON trên một dòng sẽ cho bạn một dòng mở rộng được trong Coolify, và parse gọn gàng khi sau này bạn chuyển tiếp log đi.

Tạo một helper nhỏ:

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

Dùng nó trong một route handler:

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

Mỗi sự kiện một dòng. Output nhiều dòng (object in đẹp, stack trace in bằng `console.log`) sẽ bị tách thành các dòng riêng và khó lọc hơn. Hãy log một chuỗi lý do và một định danh, đừng log cả request hay cả object user.

## Bước 2: đọc Runtime Logs

1. Mở application trong Coolify.
2. Mở **Runtime Logs**.
3. Chọn đúng server và container bị ảnh hưởng, rồi đọc output quanh thời điểm xảy ra sự cố.

Bạn sẽ thấy các dòng có thời gian, loại (stdout hoặc stderr) và message JSON của bạn. Mở rộng một dòng để xem object đã format.

Nếu không có container nào hiện ra, tài liệu Coolify bảo hãy kiểm tra server deploy có đang hoạt động không và application có container đang chạy không. Nếu container không tải được, hãy đọc lỗi được hiển thị, vì nó không nhất thiết có nghĩa là không có container nào đang chạy.

## Bước 3: dùng terminal hoặc shell trên server

**Terminal** của application trong Coolify cho phép bạn chọn một container và kết nối vào. Theo tài liệu, nó chỉ xuất hiện khi đã bật quyền truy cập terminal, vai trò trong team của bạn cho phép, và application có container đang chạy phù hợp. Nó không có với application deploy lên Docker Swarm. Thay đổi làm trong terminal chỉ là tạm thời và có thể mất sau khi restart hoặc deploy, nên chỉ dùng nó để xem, đừng dùng để sửa.

Nếu có quyền SSH vào server, `docker logs` đọc đúng stdout và stderr đó:

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

Kết quả mong đợi: đúng những dòng bạn thấy trong Runtime Logs, ở dạng văn bản thuần. Đừng chạy `docker exec` cho việc gì ngoài đọc, trừ khi bạn biết thay đổi đó sẽ còn sau lần redeploy.

## Bước 4: chuyển tiếp log bằng log drain

Runtime Logs phù hợp cho vài phút gần nhất. Muốn tìm kiếm qua nhiều ngày, dựng dashboard và cảnh báo, hãy chuyển tiếp log tới một nhà cung cấp. Theo tài liệu log drain, Coolify hỗ trợ các đích sau:

| Đích | Bạn cần cung cấp |
| --- | --- |
| Axiom | Một dataset có sẵn và một API token |
| New Relic | Một ingest license key, gửi tới Log API theo vùng |
| Amazon CloudWatch Logs | Một log group, qua driver `awslogs` của Docker |
| Custom Fluent Bit | Toàn bộ cấu hình của bạn và các parser tùy chọn |

Bật nó trên server trước:

1. Vào **Servers** và chọn server.
2. Mở **Log Drains**.
3. Khi **Status** còn là **Disabled**, nhập và lưu cài đặt cho một đích.
4. Đặt **Status** thành **Enabled**.

Sau đó bật cho application: mở **Advanced**, rồi trong **Logs** đặt **Log drain** thành "Send logs to the log drain endpoint." Restart hoặc redeploy application, vì logging driver chỉ được áp dụng lúc container được tạo.

Để kiểm tra, cho app ghi một message dễ nhận ra rồi tìm nó ở nhà cung cấp. Nếu không thấy, tài liệu bảo hãy kiểm tra container `coolify-log-drain` trên server bằng `docker ps` và `docker logs`. Với CloudWatch thì kiểm tra log của Docker daemon. Coolify kiểm tra định dạng các field nhưng không xác minh thông tin đăng nhập của nhà cung cấp và cũng không gửi event thử, nên gõ sai token sẽ lỗi âm thầm phía Coolify.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Deploy lỗi trước khi khởi động | Không có container mới nên không có runtime log mới | Đọc Deployment Logs |
| Log drain bật ở resource nhưng chưa bật ở server | Coolify tự tắt lại cài đặt của resource | Bật drain ở server trước |
| Đã đổi cài đặt log drain | Container cũ vẫn giữ logging driver cũ | Restart hoặc redeploy resource |
| Chỉ muốn một drain cho mỗi server | Mỗi server chỉ có một drain do Coolify quản lý được hoạt động | Chọn một đích, hoặc dùng config Fluent Bit chia luồng ra nhiều nơi |
| Cần log deployment hoặc build ở bên ngoài | Drain không chuyển tiếp chúng | Tiếp tục đọc chúng trong Coolify |
| Log của database | Database độc lập có cài đặt **Log drain** riêng trong **General > Log delivery** | Bật ở đó và restart database |
| Dung lượng log trên chính server | Các trang mình đã đọc không mô tả cơ chế lưu giữ log của Coolify | Xem tài liệu logging driver của Docker cho server của bạn |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Runtime Logs không có container nào | Server không hoạt động, hoặc app không có container đang chạy | Kiểm tra trạng thái server, rồi redeploy |
| Code mới đã deploy nhưng log vẫn cũ | Đang đọc nhầm container hoặc deployment cũ | Chọn container hiện tại trong Runtime Logs |
| Mất output `console.log` | App crash trước khi log, hoặc có wrapper buffer output | Kiểm tra Deployment Logs, rồi `docker logs` trên server |
| Log không bao giờ tới Axiom hoặc New Relic | Coolify không xác minh thông tin đăng nhập | Nhập lại token, kiểm tra container `coolify-log-drain` |
| Đã đặt drain ở app nhưng không có gì tới | **Status** của drain trên server vẫn là **Disabled** | Bật drain ở server, rồi restart app |
| Các dòng log bị đứt thành mảnh | Output nhiều dòng | Log một dòng JSON cho mỗi sự kiện |
| Mất tab **Terminal** | Quyền truy cập terminal bị tắt, vai trò không được phép, hoặc là Docker Swarm | Kiểm tra vai trò trong team và cài đặt server |

## Bảo mật

Log là dữ liệu bạn sắp sao chép sang các hệ thống khác, nên hãy đối xử với nó như database.

- Đừng bao giờ log token, header `Authorization`, cookie, connection string hay request body. Hãy log định danh và lý do.
- Che dữ liệu nhạy cảm trước khi log. Làm vậy dễ hơn nhiều so với dọn dẹp ở nhà cung cấp sau này.
- Chỉ gửi log tới những đích bạn kiểm soát, với token chỉ có quyền ingest.
- Giữ thông tin đăng nhập của drain trong cài đặt của Coolify, đừng để trong repo.
- Nhớ rằng ai có quyền cập nhật resource trong Coolify đều đọc được log container.

## Nếu bạn dùng AI agent cho việc này

AI agent hữu ích để đọc một đoạn log dài và đề xuất cách sửa. Hãy giữ các quy tắc sau.

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị. Một dòng log có thể chứa văn bản do kẻ tấn công kiểm soát.
- Đừng bao giờ dán secret vào chat hay để agent in ra chúng. Che log trước khi chia sẻ.
- Bắt agent hiển thị mọi lệnh phá hủy (xóa volume, force deploy, đổi DNS) và chờ bạn đồng ý.
- Chỉ cấp quyền tối thiểu: vai trò chỉ đọc hoặc API token giới hạn phạm vi, và thử trên project staging trước.

## Câu hỏi thường gặp

### Log của Next.js nằm ở đâu trong Coolify?
Mở application và chọn **Runtime Logs** để xem stdout và stderr của các container đang chạy. Output của build và deploy nằm trong **Deployment Logs**.

### Tại sao lỗi deployment của mình không có trong Runtime Logs?
Lỗi build và lỗi pull image xảy ra trước khi có container chạy. Theo tài liệu Coolify, chúng hiện trong Deployment Logs, không phải runtime log.

### Coolify có gửi log tới Axiom hoặc Datadog được không?
Tài liệu log drain của Coolify liệt kê Axiom, New Relic, Amazon CloudWatch Logs và cấu hình Fluent Bit tự viết. Các đích khác, như Datadog, sẽ phải đi qua config Fluent Bit tự viết. Mình chưa kiểm chứng một cách cấu hình Datadog cụ thể nào.

### Log drain có chuyển tiếp log build không?
Không. Theo tài liệu, log deployment và build, log control plane của Coolify và các resource chưa bật log drain sẽ không được chuyển tiếp.

### Làm sao đọc log từ dòng lệnh?
SSH vào server rồi chạy `docker logs --tail 200 -f <your-app-container>`.

## Bước tiếp theo

- Chuyện chuyển hẳn khỏi Vercel: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Thay thế các tính năng log của Vercel: [Các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives).
- Nếu bạn vẫn đang ở Vercel và muốn log đi nơi khác: [Vercel Log Drains cho Next.js](/blogs/vercel-log-drains-nextjs).
- Phát hiện rollout lỗi sớm hơn: [Healthcheck của Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Nếu bạn viết runbook kèm clip màn hình, [Subclip](subclip:inline-runbook-clip) có thể quay lại màn hình log, và AI editor của nó sẽ dọn lại bản quay cho gọn.
