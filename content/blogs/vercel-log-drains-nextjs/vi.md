---
title: Cách thiết lập Vercel Log Drains cho app Next.js (có receiver xác thực chữ ký)
seoTitle: Thiết lập Vercel Log Drains cho app Next.js
description: Cấu hình Vercel Log Drain, viết route handler Next.js xác thực x-vercel-signature, parse payload NDJSON và kiểm soát chi phí bằng sampling.
category: Observability
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel log drain endpoint, gửi log vercel ra ngoài, vercel drains sampling]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip quay và dựng video demo màn hình, nên bạn có thể ghi lại gọn gàng các bước Add Drain cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài hướng dẫn bạn đã đăng, hữu ích nếu bạn duy trì nhiều bài how-to kỹ thuật.
---

Vercel Log Drain gửi log của các deployment đến một HTTP endpoint do bạn kiểm soát, để bạn lưu trữ, tìm kiếm và đặt cảnh báo ngay ngoài Vercel. Bài này gồm phần cấu hình, một route handler Next.js nhận log và xác thực chữ ký, cùng các cách kiểm soát chi phí mà Vercel ghi trong tài liệu. Mình viết nó như phần đi kèm khi rời Vercel: tính năng Drains không còn sau khi chuyển sang self-hosting, nên mới có các bài thay thế.

Bạn cần một team Vercel gói Pro hoặc Enterprise, một project và một endpoint HTTPS công khai để nhận log.

![Sơ đồ: các deployment trên Vercel gửi log tới một drain tạo ở Team Settings > Drains, có sampling rule, filter và định dạng NDJSON. Drain POST từng batch kèm header x-vercel-signature tới route Next.js /api/vercel-logs, route này đọc raw body và kiểm tra HMAC SHA-1 bằng MY_DRAIN_SECRET. Chữ ký đúng thì trả 200 rồi lọc và lưu các bản ghi, sai thì trả 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Trả lời nhanh

Trong dashboard Vercel, vào **Team Settings > Drains**, bấm **Add Drain**, chọn **Logs**, chọn project, rồi chọn **Custom Endpoint** và nhập URL HTTPS của bạn. Dùng định dạng NDJSON, giữ kín signature secret, và để endpoint xác thực header `x-vercel-signature` rồi trả về `200 OK`. Vercel gom payload thành lô tối đa 1 MB. Nếu lo về lượng log hoặc chi phí, hãy thêm một rule sampling.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, route handler của App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Gói Vercel | Pro hoặc Enterprise cho các drain không phải audit, theo tài liệu Vercel |
| Receiver | `https://app.example.com/api/vercel-logs` (giá trị mẫu) |
| Secret | `MY_DRAIN_SECRET` (giá trị mẫu, biến runtime) |

## Drains là gì

Drains chuyển dữ liệu observability từ các deployment sang dịch vụ bên ngoài. Tài liệu Vercel liệt kê các loại dữ liệu: log, trace (định dạng OpenTelemetry), Speed Insights, Web Analytics, sự kiện Connect và audit log. Log drain mang log runtime, build và static. Custom endpoint nhận được mọi loại. Các tích hợp native trên Vercel Marketplace hỗ trợ log và trace, tài liệu có nhắc đến những dịch vụ như Dash0 và Braintrust.

Khả năng sử dụng và chi phí, theo tài liệu tính đến tháng 11/2026: Drains có ở gói Pro và Enterprise. Audit Log Drains chỉ có ở Enterprise. Với Hobby hoặc Pro trial, bạn cần nâng lên Pro. Tài liệu có nêu giá Drains Volume cho Pro, và nói rằng số gigabyte tính phí được đo bằng JSON chưa nén của từng bản ghi, nên số byte mà nơi nhận thấy có thể thấp hơn số bạn bị tính tiền. Hãy xem trang giá trước khi dựa vào bất kỳ con số nào.

## Bước 1: dựng receiver trước

Hãy tạo endpoint trước khi tạo drain, vì Vercel sẽ test custom endpoint ngay lúc bạn tạo drain. Endpoint của bạn phải trả về `200 OK`.

Tài liệu xác thực chữ ký bằng HMAC của raw body. Header `x-vercel-signature` là hash của payload body, tạo bằng signature secret của Drain, và ví dụ trong tài liệu dùng SHA-1 với hex digest. Hãy so sánh trong thời gian hằng số (constant time) như tài liệu khuyến nghị.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Đặt `MY_DRAIN_SECRET` làm biến runtime trên host chạy endpoint này, đừng bao giờ để trong repo. Nếu thiếu secret, route trả về 403 cho tất cả mọi người, tức là fail closed (lỗi theo hướng an toàn).

Có hai chi tiết quan trọng. Đọc body bằng `request.text()` và xác thực trước khi parse, vì chữ ký tính trên đúng các byte đó. Ngoài ra, định dạng JSON gửi một mảng còn NDJSON gửi mỗi dòng một object, nên đoạn parse ở trên chỉ hợp với NDJSON. Nếu chọn JSON, hãy dùng `JSON.parse(rawBody)`.

## Bước 2: thêm drain

1. Trong dashboard Vercel, vào **Team Settings > Drains** và bấm **Add Drain**.
2. Chọn loại dữ liệu **Logs**.
3. Đặt tên cho drain và chọn tất cả project hoặc vài project cụ thể.
4. Với log, thiết lập nguồn log, môi trường và sampling ở mục **Additional configuration for logs**.
5. Chọn **Custom Endpoint**, nhập URL endpoint, chọn định dạng, và có thể đặt signature secret riêng cùng các header tùy chỉnh.
6. Bấm **Create Drain**.

Vercel test custom endpoint lúc bạn tạo, và sau này bạn có thể bấm **Test**. Nếu endpoint chạy trên Vercel, các request gửi log sẽ tạo ra log ở đó, và tài liệu nói Vercel không gửi chúng vào Drain có endpoint cùng hostname, nhờ vậy không bị lặp vô hạn.

Các nguồn log bạn có thể chọn là `static`, `lambda`, `edge`, `build`, `external`, `firewall` và `redirect`. Các môi trường là `production` và `preview`.

## Bước 3: biết dữ liệu gửi đến có gì

Schema log trong tài liệu gồm các trường như `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) và `message` tùy chọn, có thể bị cắt nếu vượt quá 256 KB. Các trường tùy chọn gồm `requestId`, `statusCode`, `environment`, `traceId`, `spanId` và một object `proxy` chứa chi tiết request. Khi bạn thiết lập Vercel Tracing, log của các request được trace sẽ tự động có thêm `traceId` và `spanId`.

Một bộ lọc đơn giản giúp phần phía sau gọn gàng:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Bước 4: kiểm soát lượng log và chi phí

Vercel ghi nhận hai cách kiểm soát.

Rule sampling, cho Log và Trace drain: chọn môi trường, phần trăm và tiền tố path (tùy chọn). Các rule chạy từ trên xuống dưới. Request khớp một rule sẽ dùng tỷ lệ của rule đó, còn request khác bị bỏ. Nếu không có rule nào, drain chuyển tiếp 100 phần trăm.

Bộ lọc: Vercel hỗ trợ biểu thức lọc OData trên các trường như `log/source`, `log/statusCode` và `log/path`, với ví dụ như `log/statusCode ge 400`.

Cách bắt đầu hợp lý là chỉ production, nguồn `lambda` và `edge`, cùng một rule giữ lại toàn bộ lỗi bằng cách lọc theo status code. Hãy tăng sampling trong lúc ra mắt, rồi giảm xuống khi traffic đã ổn định, đó là quy trình mẫu trong tài liệu.

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Endpoint trả về mã khác 200 | Lần gửi bị tính là thất bại | Luôn trả `200` sau khi xác thực |
| Hơn 80 phần trăm lần gửi lỗi hoặc hơn 50 lỗi trong một giờ | Vercel gửi email và đánh dấu drain bị lỗi | Sửa endpoint, rồi kiểm tra trang Drains |
| Lượng log tăng đột biến | Payload được gom lô tới 1 MB | Parse từng dòng, đừng giữ mảng khổng lồ |
| Endpoint nằm trên Vercel | Request gửi log tạo ra log | Vercel loại trừ drain cùng hostname |
| Địa chỉ IP trong log | Có thể chứa IP công khai, có thể được coi là dữ liệu cá nhân | Tắt hiển thị ở **Settings > Security & Privacy > IP Address Visibility** |
| Build log | `source` là `build`, không có object `proxy` | Đừng mặc định `proxy` luôn tồn tại |
| Bảo trì endpoint | Các lần gửi sẽ lỗi trong khoảng đó | Dùng menu của drain, chọn **Pause**, sau đó **Resume** |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `{"code":"invalid_signature"}` với status 403 | Secret không khớp, hoặc body bị sửa trước khi hash | Xác thực trên raw body, copy secret từ **Edit** trong danh sách Drains |
| Test lỗi khi tạo drain | Endpoint không công khai, sai URL hoặc không trả 200 | Kiểm tra URL bằng `curl`, trả về `200` |
| Không có gì gửi đến | Chọn sai project, nguồn hoặc môi trường | Sửa cấu hình drain, chạy **Test** |
| `SyntaxError: Unexpected token` trong `JSON.parse` | Định dạng là NDJSON nhưng code parse như mảng (hoặc ngược lại) | Chỉnh parser khớp với định dạng đã chọn |
| Receiver chậm, các lần gửi lỗi | Xử lý nặng ngay trong handler | Phản hồi nhanh, xử lý bất đồng bộ |
| Chi phí cao hơn dự kiến | Sampling 100 phần trăm, gồm cả log preview | Thêm rule sampling, giới hạn môi trường |

## Bảo mật

Endpoint là một URL công khai, và ai tìm thấy cũng có thể gửi dữ liệu vào. Chữ ký là bằng chứng cho thấy dữ liệu do Vercel gửi.

- Xác thực `x-vercel-signature` trên raw body, trong thời gian hằng số, và fail closed nếu thiếu secret.
- Lưu signing secret trong biến runtime, đổi nó nếu bị lộ, và không bao giờ ghi nó vào log.
- Có thể thêm một header tùy chỉnh (ví dụ một giá trị bearer) làm lớp kiểm tra thứ hai.
- Coi nội dung log là đầu vào không đáng tin. Đừng render nó thành HTML và đừng thực thi bất cứ thứ gì từ nó.
- Log có thể chứa dữ liệu cá nhân. Hãy quyết định giữ gì và trong bao lâu, và cân nhắc ẩn địa chỉ IP.
- Vercel gửi user agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, nhưng đừng dựa vào nó để xác thực.

## Nếu bạn dùng AI agent cho việc này

Agent có thể viết receiver và parser rất nhanh. Hãy giữ các nguyên tắc sau.

- Bảo agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị. Payload của drain chứa văn bản từ người dùng của bạn.
- Không bao giờ dán signing secret hay bất kỳ token nào vào chat, và đừng để agent in chúng ra.
- Bắt agent hiển thị các lệnh phá hủy (xóa drain hoặc project, force deploy, đổi DNS) và chờ bạn duyệt.
- Cấp quyền tối thiểu: token Vercel có phạm vi hẹp nếu nó dùng API, và thử trên project staging trước.

## Câu hỏi thường gặp

### Vercel Log Drains có miễn phí không?
Drains có ở gói Pro và Enterprise, và việc sử dụng được tính phí theo lượng dữ liệu. Tài liệu có nêu giá cho Pro, và tính đến tháng 11/2026 bạn nên xác nhận lại trên trang giá của Vercel.

### Tôi có dùng Log Drains ở gói Hobby được không?
Không. Tài liệu nói team Hobby và Pro Trial cần nâng lên Pro để dùng các drain không phải audit log.

### Header nào chứng minh request đến từ Vercel?
`x-vercel-signature`, là hash của body tạo bằng signature secret của Drain. Ví dụ trong tài liệu dùng HMAC với SHA-1 và hex digest.

### Log Drains có gồm build log không?
Có, nếu bạn chọn nguồn `build`. Log runtime, build và static đều được hỗ trợ.

### Dùng gì thay Drains nếu tôi rời Vercel?
Log của container và một log drain trên host của chính bạn. Xem [các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives).

## Bước tiếp theo

- So sánh các lựa chọn: [các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives).
- Gửi server log sang PostHog: [PostHog server logs cho Next.js](/blogs/posthog-server-logs-nextjs).
- Nếu bạn self-host: [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify) và [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Nếu bạn chia sẻ các bước Add Drain với team, [Subclip](subclip:inline-drain-walkthrough) có thể quay lại phần hướng dẫn và trình chỉnh sửa AI của nó sẽ dọn gọn đoạn clip.
