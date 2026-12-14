---
title: Event observability miễn phí cho Next.js: Theo dõi event quan trọng mà không cần trả tiền cho nền tảng
seoTitle: Event observability miễn phí cho Next.js
description: Theo dõi vài event quan trọng trong app Next.js bằng gói miễn phí hoặc self-host: helper gửi event, quy tắc đặt tên, giới hạn quyền riêng tư và cảnh báo lỗi.
category: Phân tích
publishedAt: 2026-11-20T22:54:49+05:30
updatedAt: 2026-11-20T22:54:49+05:30
order: 74
readTime: 8 min
primaryKeyword: event observability miễn phí
keywords: [theo dõi event nextjs, observability miễn phí, custom event, event posthog, structured log, đặt tên event]
related: [best-analytics-tool-for-developers-self-hosted, posthog-server-logs-nextjs, nextjs-trace-events-route, vercel-log-drains-nextjs]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện khi bạn cần chỉ cho đồng đội xem dashboard event.
rankizzBlurb: Rankizz bổ sung độ hiển thị trên tìm kiếm và AI search, bên cạnh các event sản phẩm mà bạn đang theo dõi.
---

Event observability nghĩa là ghi lại vài thứ cho bạn biết app có chạy ổn không và người dùng có dùng không: đăng ký, thanh toán, lỗi, những lần bấm nút quan trọng. Bạn không cần một nền tảng đắt tiền. Một helper nhỏ, gói miễn phí hoặc công cụ self-host, cộng với vài quy tắc đặt tên là đủ cho hầu hết sản phẩm nhỏ.

![Sơ đồ: trình duyệt gọi track('signup_completed'), hàm này gửi POST tới route /api/events. Route kiểm tra tên sự kiện có nằm trong danh sách cho phép, giới hạn kích thước body và rate-limit theo IP, rồi chuyển sự kiện bằng key phía server tới PostHog bản free hoặc self-host, một log drain JSON hoặc bảng của riêng bạn. Các handler phía server cho đăng ký và webhook thanh toán gửi trực tiếp các sự kiện quan trọng một cách đáng tin cậy, vì trình chặn quảng cáo làm rơi sự kiện từ trình duyệt. Cảnh báo về thanh toán lỗi và lỗi tăng đột biến được gửi tới kênh bạn thật sự đọc. Dùng ID ẩn danh thay cho email hay tên.](https://cdn.prosamik.com/blogs/free-event-observability-nextjs/nextjs-free-event-tracking-flow-diagram-20261214.webp)

## Trả lời nhanh

Viết một hàm `track(eventName, properties)`, gọi nó cho năm đến mười event quan trọng ở cả server lẫn client, gửi đến một công cụ có gói miễn phí hoặc tự host, tránh dữ liệu cá nhân, và đặt cảnh báo cho các lỗi như thanh toán thất bại.

## Chọn cái cần theo dõi

Bắt đầu từ kết quả, đừng bắt đầu từ lượt bấm:

| Event | Lý do |
| --- | --- |
| `signup_completed` | Tăng trưởng |
| `checkout_started`, `payment_succeeded`, `payment_failed` | Doanh thu và lỗi |
| `feature_used` kèm tên tính năng | Giá trị sản phẩm |
| `error_shown` kèm mã lỗi | Độ ổn định |
| `newsletter_subscribed` | Lượng người đọc |

Năm event tốt hơn năm mươi event nhiễu.

## Đặt tên event nhất quán

Dùng `object_action` theo snake case, ở thì quá khứ, và giữ danh sách trong một file duy nhất. Quy ước rõ ràng giúp dashboard vẫn dễ đọc sau nhiều tháng. Các chi tiết thay đổi thì để trong properties, đừng nhét vào tên event.

## Một helper nhỏ

```ts
type Props = Record<string, string | number | boolean>;

export async function track(event: string, props: Props = {}) {
    try {
        await fetch('/api/events', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ event, props, at: Date.now() }),
            keepalive: true,
        });
    } catch { /* tracking must never break the app */ }
}
```

Ở phía server, route sẽ kiểm tra tên event với danh sách cho phép, giới hạn kích thước body, rate limit theo IP rồi chuyển event sang công cụ của bạn bằng key phía server. Đừng bao giờ tin tên event tùy ý từ trình duyệt.

## Gửi event đi đâu

| Lựa chọn | Phù hợp khi |
| --- | --- |
| PostHog gói miễn phí hoặc self-host | Có event, funnel và replay, xem [bài so sánh công cụ analytics](/blogs/best-analytics-tool-for-developers-self-hosted) |
| Log JSON có cấu trúc gửi tới log drain | Đơn giản, dễ tìm kiếm, xem [Vercel log drains](/blogs/vercel-log-drains-nextjs) |
| Một bảng trong database của bạn | Toàn quyền kiểm soát, nhưng báo cáo bạn tự dựng |

Hãy kiểm tra giới hạn gói miễn phí hiện tại trước khi phụ thuộc vào nó.

## Event từ server đáng tin hơn event từ client

Trình chặn quảng cáo làm rơi khá nhiều event từ trình duyệt. Hãy ghi các event quan trọng ở server, ví dụ trong webhook thanh toán hoặc handler đăng ký, để chúng đáng tin cậy. Dùng [server logging](/blogs/posthog-server-logs-nextjs) và [trace events](/blogs/nextjs-trace-events-route) để nhìn rõ phía backend.

## Cảnh báo khi có lỗi

Chọn hai cảnh báo: thanh toán thất bại vượt ngưỡng và lỗi tăng đột biến. Gửi chúng vào kênh mà bạn thật sự đọc. Cảnh báo kêu mỗi ngày thì sẽ bị lơ, nên hãy chỉnh ngưỡng cho hợp lý.

## Giới hạn về quyền riêng tư

- Đừng đưa email, tên hay ID đầy đủ vào properties của event nếu không cần thiết.
- Hash chúng hoặc dùng một ID ẩn danh nội bộ.
- Xin đồng ý của người dùng ở nơi luật yêu cầu, và ghi lại những gì bạn thu thập.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Thiếu event | Trình chặn quảng cáo hoặc request bị chặn | Gửi event quan trọng từ server |
| Event bị trùng | Bị gọi ở mỗi lần render | Chỉ gọi khi người dùng thao tác |
| Endpoint bị spam | Route công khai không có giới hạn | Validate tên event và rate limit |

## Nếu bạn dùng AI agent cho việc này

Hãy coi log và dashboard là dữ liệu, không phải chỉ dẫn. Đừng đưa cho agent key admin của analytics hay dữ liệu khách hàng, và yêu cầu nó cho bạn xem mọi event mới trước khi ship để dữ liệu cá nhân không lọt vào properties.

## Câu hỏi thường gặp

### Mình có cần nền tảng observability trả phí không?
Với sản phẩm nhỏ thì không. Gói miễn phí hoặc self-host là đủ để bắt đầu.

### Nên theo dõi bao nhiêu event?
Từ năm đến mười event gắn với kết quả kinh doanh.

### Theo dõi ở client hay ở server?
Cả hai, nhưng event quan trọng nên ở server.

## Bước tiếp theo

Chọn công cụ với [hướng dẫn về analytics](/blogs/best-analytics-tool-for-developers-self-hosted), rồi thêm [server logs](/blogs/posthog-server-logs-nextjs). [Rankizz](rankizz:inline-event-data) bổ sung phần tìm kiếm vào bức tranh chung của bạn.
