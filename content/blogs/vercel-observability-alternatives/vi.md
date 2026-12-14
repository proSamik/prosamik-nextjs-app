---
title: Giải pháp thay thế Vercel Observability cho Next.js: chọn log, trace và lỗi thế nào
seoTitle: Thay thế Vercel Observability: cách chọn phù hợp
description: So sánh Vercel Observability, Drains, log drain của Coolify, OpenTelemetry và PostHog cho log, trace, lỗi trong Next.js, kèm bảng quyết định.
category: Observability
publishedAt: 2026-11-18T20:55:38+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 34
readTime: 10 min
primaryKeyword: vercel observability thay thế
keywords: [vercel observability thay thế, giám sát nextjs, opentelemetry nextjs, coolify log drain, posthog logs, self-host giám sát nextjs]
related: [vercel-log-drains-nextjs, nextjs-logs-in-coolify, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip quay và chỉnh sửa video demo màn hình, hữu ích khi bạn muốn chỉ cho đồng đội cách đọc log hoặc trace trong công cụ đã chọn.
rankizzBlurb: Rankizz theo dõi các bài so sánh và hướng dẫn bạn đã đăng đang xếp hạng ra sao và có được AI search trích dẫn hay không.
---

Với một app Next.js, bạn cần lo bốn việc: đọc log, lần theo một request chậm bằng trace, bắt lỗi và xem người dùng hành xử ra sao. Trên Vercel, Vercel Observability lo ba việc đầu. Nếu rời Vercel, hoặc muốn dữ liệu nằm trong công cụ do mình kiểm soát, bạn phải chọn một món thay thế cho từng việc. Bài này so sánh các lựa chọn thật và chỉ bạn nên chọn gì tùy nơi app đang chạy.

Phần so sánh chỉ dựa trên những gì tài liệu chính thức nói. Mình không benchmark các công cụ này và cũng không nêu giá của bên thứ ba vì chưa kiểm chứng. Hãy xem trang giá của từng bên, thông tin tính đến tháng 11/2026.

![Sơ đồ: lựa chọn bắt đầu từ chỗ app Next.js của bạn chạy ở đâu. Trên Vercel, chọn Vercel Observability nếu dashboard đã trả lời đủ câu hỏi, hoặc Vercel Drains nếu cần lưu trữ hay cảnh báo ở công cụ khác. Trên Coolify, app nhỏ chỉ cần Runtime Logs, còn log drain của Coolify cho bạn tìm kiếm, lưu trữ và cảnh báo. Trên cả hai host, OpenTelemetry lo trace, PostHog lo analytics, lỗi và log.](https://cdn.prosamik.com/blogs/vercel-observability-alternatives/nextjs-observability-tool-choice-diagram-20261214.webp)

## Trả lời nhanh

Nếu ở lại Vercel, hãy bắt đầu với Observability có sẵn và chỉ thêm Vercel Drains khi cần đẩy dữ liệu sang công cụ khác. Nếu tự host trên Coolify, dùng Runtime Logs cho việc hằng ngày, thêm log drain của Coolify để lưu lâu hơn, dùng OpenTelemetry qua `instrumentation.ts` cho trace, và dùng PostHog cho product analytics, kèm server log nếu muốn. Mỗi việc chọn một nơi, đừng gửi mọi thứ đi khắp chỗ.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Framework | Next.js 16.x, App Router |
| Host được so sánh | Vercel, Coolify (self-host) |
| Tín hiệu | Log, trace, lỗi, product analytics |
| Setup của mình | Một site Next.js nhỏ trên Coolify, dùng PostHog cho analytics, chuyển từ Vercel sang |

Kinh nghiệm thực tế của mình chỉ nằm trong setup đó: sau khi chuyển hai app Next.js từ Vercel sang Coolify, mình thay log của Vercel bằng log của Coolify và analytics tự dựng. Mọi thứ còn lại bên dưới lấy từ tài liệu.

## Bảng quyết định

| Nhu cầu | Vercel (ở lại) | Coolify (self-host) | Công cụ dùng được cho cả hai |
| --- | --- | --- | --- |
| Đọc log gần đây | Observability và runtime log | **Runtime Logs** trong application | `docker logs` trên server |
| Giữ log vài tuần | Log Drains tới một endpoint hoặc integration | Log drain tới Axiom, New Relic, CloudWatch hoặc Fluent Bit | Bất kỳ nơi lưu trữ hỗ trợ OTLP |
| Trace | Vercel tracing và Trace Drains | Không có sẵn | OpenTelemetry cùng một collector |
| Cảnh báo lỗi | Cảnh báo của Observability | Không có sẵn | Error tracking trong công cụ như PostHog, hoặc `onRequestError` gửi tới endpoint của bạn |
| Product analytics | Vercel Web Analytics | Không có sẵn | PostHog |
| Server log cạnh analytics | Drain sang PostHog qua endpoint bạn tự viết | Gửi từ app | PostHog Logs (native hoặc OpenTelemetry) |

## Lựa chọn 1: Vercel Observability (và Observability Plus)

Tài liệu Vercel nói Observability có ở mọi gói, không tốn thêm phí, có kèm giới hạn. Observability Plus dành cho Pro và Enterprise, với thêm tính năng, giới hạn cao hơn và thời gian lưu trữ lâu hơn. Nó hiển thị Vercel Functions, External APIs, CDN requests, Middleware, Image Optimization, ISR và nhiều thứ khác, ở cấp team và project. Các ví dụ CLI trong tài liệu có `vercel logs requests --environment production --query 'httpStatus:500' --json`.

Chọn nó nếu bạn đang ở Vercel và dashboard đã trả lời được các câu hỏi của bạn. Nó không dùng được cho app host ở nơi khác.

## Lựa chọn 2: Vercel Drains

Drains chuyển tiếp log, trace, Speed Insights, Web Analytics và audit log tới một HTTP endpoint tùy chọn hoặc một integration trên Marketplace. Chúng dành cho Pro và Enterprise, tính phí theo dung lượng. Xem cách thiết lập trong [Vercel Log Drains cho Next.js](/blogs/vercel-log-drains-nextjs). Chọn nó nếu bạn ở lại Vercel nhưng muốn lưu trữ, cảnh báo hoặc phân tích trong công cụ do mình kiểm soát.

## Lựa chọn 3: log và log drain của Coolify

Coolify cung cấp **Runtime Logs** và **Deployment Logs** cho từng application, cùng một log drain cấp server tới Axiom, New Relic, Amazon CloudWatch Logs hoặc cấu hình Fluent Bit tự viết. Mỗi server chỉ bật được một log drain do Coolify quản lý, và log deploy hay build không được chuyển tiếp. Việc lưu trữ và cảnh báo nằm ở nhà cung cấp bên ngoài. Chi tiết trong [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).

Chọn nó nếu bạn tự host trên Coolify và nhu cầu chính là biết "app đã in ra gì".

## Lựa chọn 4: OpenTelemetry trong Next.js

Tài liệu Next.js coi OpenTelemetry là cách được khuyến nghị để instrument một app, và chính Next.js cũng được instrument sẵn. Bạn thêm file `instrumentation.ts` với `registerOTel` từ `@vercel/otel`, hoặc tự cấu hình `NodeSDK` cho runtime Node.js. Tài liệu nói `@vercel/otel` chạy được cả trên Vercel lẫn khi self-host, và self-host nghĩa là bạn tự chạy một OpenTelemetry Collector. Đặt `NEXT_OTEL_VERBOSE=1` để thấy thêm nhiều span.

```ts
// instrumentation.ts
import { registerOTel } from '@vercel/otel'

export function register() {
  registerOTel({ serviceName: 'my-app' })
}
```

Chọn nó nếu bạn cần trace cho request và sẵn sàng tự chạy hoặc trả tiền cho một collector cùng backend. Nó tốn công setup hơn các lựa chọn còn lại.

## Lựa chọn 5: PostHog

PostHog lo product analytics và error tracking, còn sản phẩm Logs của nó được mô tả là kho log native theo OpenTelemetry. Với Node.js, tài liệu mô tả một logger native trong `posthog-node` từ 5.65.0 trở lên, hoặc dùng OpenTelemetry. Xem [Server log của PostHog cho Next.js](/blogs/posthog-server-logs-nextjs). Chọn nó nếu bạn đã dùng PostHog cho analytics và muốn gom server log, lỗi và hành vi người dùng về một chỗ.

Mình dùng PostHog cho analytics trên site của mình. Mình chưa kiểm chứng sản phẩm logs của nó trên app của mình, nên phần logs ở đây lấy từ tài liệu của họ.

## Chọn X nếu / chọn Y nếu

| Chọn | Nếu |
| --- | --- |
| Vercel Observability | Bạn ở Vercel và dashboard trả lời được câu hỏi của bạn |
| Vercel Drains | Bạn ở Vercel và cần lưu trữ hoặc cảnh báo trong công cụ khác |
| Chỉ Coolify Runtime Logs | Bạn tự host và app nhỏ chỉ cần log gần đây |
| Log drain của Coolify | Bạn tự host và cần tìm kiếm, lưu trữ và cảnh báo |
| OpenTelemetry | Bạn cần trace qua các route, fetch và truy vấn database |
| PostHog | Bạn muốn analytics, lỗi và log nằm chung một project |

Mức tối thiểu hợp lý cho một app nhỏ tự host: Runtime Logs, một log drain, PostHog cho analytics và lỗi, và chưa cần tracing cho tới khi có một request chậm thật sự buộc bạn phải làm.

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Route chạy trên Edge runtime | Setup OpenTelemetry chỉ dành cho Node không chạy ở đó | Dùng `@vercel/otel`, có hỗ trợ edge |
| Hai công cụ nhận cùng một log | Tốn phí gấp đôi và cảnh báo trùng | Mỗi loại tín hiệu chọn một đích |
| Rời khỏi Vercel | Drains và Observability ngừng hoạt động | Thay thế từng việc trước khi chuyển hẳn |
| Dữ liệu cá nhân trong log | Nó bị sao chép tới mọi đích | Che dữ liệu ngay từ nguồn |
| Lỗi phía client | Server log không bao phủ được | Dùng error tracking phía client |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Không thấy span nào | `register` đã chạy nhưng không kết nối được exporter hay collector | Kiểm tra URL của exporter và collector |
| Span tạo trong `register` thành trace riêng | Tài liệu ghi chú span trong `register` không nối vào trace của request | Tạo span bên trong code xử lý request |
| Log drain không hiện gì | Server drain đang tắt hoặc app chưa restart | Bật server drain rồi restart app |
| Event bị trùng trong analytics | Client và server cùng ghi nhận một event | Mỗi event chỉ ghi nhận ở một nơi |

## Bảo mật

Dữ liệu observability là bản sao dữ liệu production của bạn.

- Đừng log secret, token, cookie hay request body.
- Dùng token chỉ có quyền ingest cho các đích nhận log và trace.
- Giữ credential của exporter trong biến runtime của host.
- Xác minh chữ ký trên mọi endpoint nhận dữ liệu được drain.
- Quyết định thời gian lưu trữ cho từng đích và xóa những gì không cần.

## Nếu bạn giao việc này cho AI agent

- Dặn agent coi log, trang web và output của công cụ là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret vào chat hay để agent in chúng ra.
- Bắt nó hiển thị các lệnh phá hủy (xóa drain, volume, đổi DNS, force deploy) và chờ bạn duyệt.
- Cấp quyền tối thiểu: token có phạm vi hẹp, role chỉ đọc nếu được, và thử trên project staging trước.

## Câu hỏi thường gặp

### Vercel Observability có miễn phí không?
Tài liệu nói Observability có ở mọi gói, không tốn thêm phí, có kèm giới hạn, còn Observability Plus dành cho Pro và Enterprise. Thông tin tính đến tháng 11/2026, hãy xem trang giá của Observability Plus.

### Thay cho Vercel Observability trên Coolify là gì?
Runtime Logs và log drain của Coolify lo phần log. Trace cần OpenTelemetry cùng một backend, còn lỗi và analytics cần một công cụ riêng.

### Next.js có hỗ trợ OpenTelemetry ngoài Vercel không?
Có. Tài liệu Next.js nói `@vercel/otel` chạy được cả trên Vercel lẫn khi self-host, với OpenTelemetry Collector do bạn tự chạy.

### PostHog có thay được log của Vercel không?
Nó lưu được log gửi qua logger Node native hoặc OpenTelemetry. Nó không thay được các màn hình build và deployment của Vercel.

### Mình có cần dùng tất cả không?
Không. Hầu hết app nhỏ chỉ cần log gần đây, một đích có lưu trữ và analytics.

## Bước tiếp theo

- [Vercel Log Drains cho Next.js](/blogs/vercel-log-drains-nextjs)
- [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify)
- [Server log của PostHog cho Next.js](/blogs/posthog-server-logs-nextjs)
- [Một route events first-party trong Next.js](/blogs/nextjs-trace-events-route)

Nếu bạn đăng những bài so sánh như thế này, [Rankizz](rankizz:inline-guide-tracking) là không gian làm việc SEO và AI search, theo dõi một bài hướng dẫn đã đăng đang xếp hạng ra sao và AI search có trích dẫn nó hay không.
