---
title: Cách gửi server log của Next.js sang PostHog (posthog-node và OpenTelemetry)
seoTitle: Gửi server log Next.js sang PostHog
description: Gửi server log của Next.js sang PostHog bằng logger native của posthog-node hoặc OpenTelemetry, khởi chạy từ instrumentation.ts và giữ secret ra khỏi log.
category: Observability
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: posthog logs nextjs
keywords: [posthog logs nextjs, posthog-node logger, posthog opentelemetry logs, nextjs instrumentation.ts, gửi server log sang posthog, otlp logs nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện để bạn chỉ cho đồng đội thấy server log đầu tiên xuất hiện ở đâu trong PostHog.
rankizzBlurb: Rankizz theo dõi thứ hạng và việc AI search trích dẫn các bài hướng dẫn bạn đã đăng, một tín hiệu khác hẳn với server log bạn thu thập trong bài này.
---

PostHog có thể lưu server log của Next.js ngay cạnh analytics và lỗi. Trong tài liệu, PostHog mô tả Logs là kho log theo chuẩn OpenTelemetry, và đưa ra hai cách cho Node.js: logger native trong `posthog-node`, hoặc OpenTelemetry. Bài này mình chỉ cả hai cách, cách khởi chạy từ `instrumentation.ts`, và những thứ không nên cho vào log.

Mình dùng PostHog để làm analytics cho site của mình. Mình chưa chạy PostHog Logs trên app của chính mình, nên mọi thứ về nó bên dưới đều lấy từ tài liệu của PostHog. Bạn nhớ đối chiếu với tài liệu mới nhất trước khi dựa vào nhé.

![Sơ đồ: một route Next.js chạy runtime Node.js có hai đường tới PostHog Logs. Cách A, logger native, gọi posthog.logger.info() với posthog-node 5.65 trở lên và cần ít cấu hình nhất. Cách B dùng OpenTelemetry SDK của bạn, được instrumentation.ts khởi động khi NEXT_RUNTIME là nodejs, rồi logger.emit() đi qua OTLP log exporter tới /i/v1/logs. Cả hai đều dùng host us hoặc eu và project token. Đừng bao giờ log token, cookie, header hay dữ liệu cá nhân.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Trả lời nhanh

Cài `posthog-node` từ 5.65.0 trở lên, tạo client với `logs: { serviceName: 'my-app' }` rồi gọi `posthog.logger.info('message', { attributes })`. Nếu bạn thích OpenTelemetry hơn, cài OTLP log exporter và gửi tới `https://us.i.posthog.com/i/v1/logs` (hoặc host EU) kèm `Authorization: Bearer <project token>`. Cách nào cũng khởi chạy từ `instrumentation.ts`, sau một bước kiểm tra runtime Node.js. Dùng project token, đừng dùng personal API key.

```bash
npm install posthog-node
```

## Môi trường

| Hạng mục | Giá trị |
| --- | --- |
| Next.js | 16.x, App Router |
| Runtime | Node.js (không phải edge) |
| `posthog-node` | 5.65.0 trở lên để dùng logger native |
| Project token | `MY_POSTHOG_TOKEN` (giá trị mẫu, biến runtime) |
| Host | `https://us.i.posthog.com` hoặc `https://eu.i.posthog.com` |

## Native hay OpenTelemetry

PostHog gọi là native khi SDK tự ghi tín hiệu mà không cần gói OpenTelemetry nào. Với Node.js, tài liệu liệt kê log là native từ `posthog-node` 5.65.0 trở lên, trace từ 5.52.0 (thử nghiệm) và metric từ 5.43.0. Bản ghi log native có kèm trace ID và span ID của span đang chạy.

| Cách | Chọn khi |
| --- | --- |
| `posthog.logger` native | Bạn đã dùng `posthog-node` và muốn setup ít nhất |
| OpenTelemetry | Bạn đã chạy OTel SDK, hoặc muốn log và trace đi chung một pipeline |

## Cách A: logger native

Bật bằng tùy chọn `logs`, đúng như trong tài liệu.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Ghi log bằng các method có trong tài liệu:

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

Tài liệu còn có `posthog.captureLog({ body, level, attributes })` như một cách gọi khác.

Có hai lưu ý. Hướng dẫn Next.js của PostHog khởi tạo server client với `flushAt: 1` và `flushInterval: 0` cho event, vì các server function của Next.js có thể sống rất ngắn, rồi gọi `await posthog.shutdown()` để đẩy nốt các event đang chờ. Trang Node.js Logs mình đọc không nói gì về flush hay shutdown cho log, nên mình không biết log có cần cùng các thiết lập đó không. Bạn hãy test với một route chạy ngắn và kiểm tra log có tới nơi không. Ngoài ra, singleton ở cấp module dùng chung cho cả server process, nên hợp với container Coolify chạy lâu dài hơn là một function chạy ngắn.

## Cách B: OpenTelemetry

Cài các gói được liệt kê trong tài liệu:

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Cấu hình SDK trong một file chỉ dành cho Node:

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

Ví dụ của chính PostHog truyền vào `BatchLogRecordProcessor` một object tùy chọn có key `exporter`. Chữ ký constructor đã thay đổi qua các bản OpenTelemetry, nên nếu TypeScript báo lỗi, bạn cứ làm theo type của phiên bản đang cài và trang của PostHog.

Ghi log bằng logs API của OpenTelemetry:

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog cho biết bạn có thể xác thực bằng `Authorization: Bearer <project token>` hoặc thêm `?token=<project token>` vào URL. Nên dùng header, vì URL hay bị lưu lại trong log của proxy. Với EU Cloud, bạn đổi host sang `eu.i.posthog.com`, và theo trang tài liệu thì path vẫn giữ nguyên.

## Bước: khởi chạy từ instrumentation.ts

Next.js gọi `register` một lần khi một server instance khởi động, và nó chạy trên mọi runtime. Tài liệu bảo hãy import code riêng cho từng runtime theo điều kiện `NEXT_RUNTIME`. OpenTelemetry SDK chỉ chạy được trên Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

File này nằm ở thư mục gốc của project, hoặc trong `src` nếu bạn dùng `src`, chứ không nằm trong `app` hay `pages`. Với logger native thì không có gì phải khởi chạy: client được tạo lười, ngay lần dùng đầu tiên.

## Bước: kiểm tra

1. Deploy, với `MY_POSTHOG_TOKEN` được đặt làm biến runtime trên host của bạn (trong Coolify là biến môi trường runtime của application).
2. Gọi một route có ghi log.
3. Mở sản phẩm Logs trong project PostHog và tìm tên service của bạn.

Nếu không thấy gì, hãy kiểm tra loại token, region của host và log của container xem có lỗi exporter không. Giữ log của chính host làm phương án dự phòng, xem [log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).

## Nên log gì, không nên log gì

Hãy log những sự kiện giải thích được hành vi: chuyện gì đã xảy ra, ở route nào, mất bao lâu, vì lý do gì. Đừng log request body, cookie, header authorization, token, connection string hay dữ liệu cá nhân. Mọi thứ bạn log đều được sao chép sang kho lưu trữ của bên thứ ba, và một dòng log đã ingest rồi thì khó xóa lắm.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Route chạy trên edge runtime | SDK chỉ dành cho Node không được tải | Ghi log trong các route Node, hoặc dùng `@vercel/otel` |
| Process chạy ngắn | Log gom theo batch có thể chưa kịp flush | Test; hành vi flush của log không có trong trang mình đã đọc |
| Hai project PostHog | Token sai sẽ gửi log tới sai chỗ | Dùng một token cho mỗi môi trường |
| Project EU | Host US từ chối hoặc điều hướng sai | Dùng `eu.i.posthog.com` |
| Log phía client | Server logger không phủ tới trình duyệt | Dùng browser SDK |
| Log bị trùng | Bật cả logger native lẫn OTel | Chọn một cách |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Không có log nào trong PostHog | Sai region của host hoặc sai token | Cho host khớp với region của project, dùng project token |
| 401 hoặc 403 từ exporter | Dùng personal API key thay vì project token | Dùng project token, không dùng personal key |
| `posthog.logger` là undefined | `posthog-node` cũ hoặc thiếu tùy chọn `logs` | Nâng lên 5.65.0 trở lên, đặt `logs` |
| `Module not found` với các gói OpenTelemetry trên edge | Import chỉ dành cho Node bị chạy trên edge runtime | Chặn bằng `NEXT_RUNTIME === 'nodejs'` |
| Build lỗi khi import `instrumentation.node` | Thiếu file hoặc sai đuôi file | Tạo file ngay cạnh `instrumentation.ts` |
| Lỗi TypeScript ở `BatchLogRecordProcessor` | Chữ ký constructor khác nhau theo phiên bản | Làm theo type của gói bạn đã cài |

## Bảo mật

- Dùng project token để ingest. Đừng bao giờ đưa personal API key vào app.
- Giữ token trong biến runtime trên host, không để trong repo hay image.
- Đừng log secret, header hay dữ liệu cá nhân, và hãy che ngay tại chỗ gọi log.
- Nên dùng header `Authorization` hơn là tham số `?token=` trên URL.
- Xem lại ai được đọc log trong project PostHog của bạn, vì log có thể lộ chi tiết nội bộ.

## Nếu bạn nhờ AI agent làm việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret vào chat hay để agent in chúng ra. Hãy dùng placeholder như `<YOUR_TOKEN>`.
- Bắt nó hiện các lệnh phá hủy (xóa resource, đổi DNS, force deploy) và chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu: một token có phạm vi hẹp, và dùng project PostHog staging trước.

## Câu hỏi thường gặp

### PostHog có lưu được server log không?
Có. PostHog mô tả Logs là kho log theo chuẩn OpenTelemetry, và Node.js có thể gửi qua logger native hoặc OpenTelemetry.

### Phiên bản posthog-node nào có logger?
5.65.0 trở lên, theo tài liệu Node.js của PostHog.

### Endpoint OTLP logs là gì?
`https://us.i.posthog.com/i/v1/logs` cho US Cloud. Với EU thì dùng host `eu`.

### Mình dùng project token hay personal API key?
Project token. PostHog nói không dùng personal API key (`phx_`).

### Mình có còn cần log của container không?
Cứ giữ lại làm phương án dự phòng. Xem [log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).

## Bước tiếp theo

- [Các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives)
- [Một route events an toàn trong Next.js](/blogs/nextjs-trace-events-route)
- [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains cho Next.js](/blogs/vercel-log-drains-nextjs)
