---
title: New Relic hay Sentry cho Next.js trên Coolify: chọn cái nào
seoTitle: New Relic hay Sentry: chọn gì cho Next.js trên Coolify
description: So sánh New Relic và Sentry cho app Next.js tự host trên Coolify: hỗ trợ log drain, giao diện, theo dõi lỗi, cách tính giá và khi nào nên chọn cái nào.
category: Observability
publishedAt: 2026-11-18T23:32:37+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 50
readTime: 9 min
primaryKeyword: new relic vs sentry
keywords: [new relic vs sentry, sentry nextjs coolify, new relic coolify log drain, theo dõi lỗi nextjs, thay thế sentry, giám sát nextjs tự host]
related: [nextjs-logs-in-coolify, vercel-observability-alternatives, posthog-server-logs-nextjs, nextjs-trace-events-route]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay nhanh một đoạn hướng dẫn dashboard đã chọn cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang so sánh bạn đã đăng và việc chúng được AI search trích dẫn, điều khá quan trọng với bài như thế này.
---

New Relic và Sentry giải quyết hai bài toán khác nhau. New Relic là nền tảng observability tổng quát, nhận log, metric và trace. Sentry xoay quanh lỗi của ứng dụng và stack trace đằng sau chúng. Với app Next.js trên Coolify, khác biệt thực tế nằm ở cách dữ liệu đi vào: Coolify có log drain tích hợp sẵn để đẩy log container sang New Relic, còn Sentry thì không có đích đến nào tích hợp sẵn.

Đây là bài hướng dẫn chọn dựa trên trải nghiệm của mình cùng tài liệu của các hãng và của Coolify. Mình không benchmark gì cả.

![Sơ đồ: app Next.js trên Coolify gửi log container qua log drain có sẵn của Coolify tới New Relic, không cần code trong app. Exception đi qua Sentry SDK trong code app tới Sentry, vì Coolify không có đích gửi cho Sentry. Bên dưới: chọn New Relic khi cần log của nhiều app và quan tâm chi phí mỗi GB, chọn Sentry khi cần hộp lỗi có ngữ cảnh release và stack trace, còn nếu bạn đang dùng PostHog thì xem nó trước.](https://cdn.prosamik.com/blogs/new-relic-vs-sentry-nextjs-coolify/new-relic-vs-sentry-coolify-decision-diagram-20261214.webp)

## Trả lời nhanh

Chọn New Relic nếu bạn muốn tìm kiếm log từ các container Coolify mà gần như không phải viết code, và chấp nhận giao diện khó dùng hơn. Chọn Sentry nếu câu hỏi chính của bạn là "exception nào đã làm user nào gặp lỗi, ở release nào", và bạn chịu thêm SDK và để mắt đến hóa đơn. Nếu chỉ cần theo dõi lỗi mà đã dùng PostHog, hãy xem [hướng dẫn error tracking với PostHog](/blogs/posthog-error-tracking-coolify-vercel) trước khi thêm công cụ thứ ba.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| App | Next.js 16, App Router |
| Host | Coolify trên VPS tự quản lý |
| Câu hỏi | Log và lỗi đi đâu, và tốn bao nhiêu tiền |
| Giá đã kiểm tra | Trang giá của từng hãng, tháng 11/2026 (giá hay đổi, bạn nên kiểm tra lại) |

## Bảng quyết định

| Nhu cầu | New Relic | Sentry |
| --- | --- | --- |
| Log container từ Coolify mà không cần code trong app | Có, log drain gốc của Coolify | Không có đích gốc trong Coolify |
| Exception kèm stack trace và theo dõi release | Làm được, cần agent hoặc OpenTelemetry | Tính năng cốt lõi, có SDK cho Next.js |
| Độ dễ hiểu của giao diện | Theo trải nghiệm của mình: lúc đầu khó hiểu | Theo trải nghiệm của mình: giao diện và developer experience tốt hơn |
| Metric, trace, hạ tầng | Nền tảng rộng | Tập trung vào lỗi và hiệu năng |
| Gói miễn phí (theo trang giá) | 100 GB ingest mỗi tháng, một user full platform | Gói Developer, một user, 5k lỗi |
| Cách tính chi phí | Tính theo lượng dữ liệu ingest và số user | Theo trải nghiệm của mình: có thể rất đắt khi lượng event tăng |

Các con số về gói miễn phí là những gì trang giá hiển thị khi mình xem vào tháng 11/2026. Hãy kiểm tra lại trước khi quyết định.

## Coolify hỗ trợ những gì

Tài liệu log drain của Coolify liệt kê bốn đích đến: Axiom, New Relic, Amazon CloudWatch Logs và cấu hình Fluent Bit tùy chỉnh. New Relic cần một ingest license key và dùng Log API theo vùng. Sentry và PostHog không có trong danh sách. Cấu hình Fluent Bit tùy chỉnh là cách duy nhất có tài liệu mà có thể đưa log tới dịch vụ khác, nhưng tài liệu không nói là nó chạy được với Sentry, nên mình chưa kiểm chứng đường này.

Cách thiết lập đầy đủ nằm trong [Cách xem log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify). Tóm tắt: bật drain trên server trước, sau đó bật tùy chọn log drain cho từng application, rồi deploy lại. Mỗi server chỉ có một drain do Coolify quản lý hoạt động, và build log không được chuyển tiếp.

## New Relic hợp với ai

Theo trải nghiệm của mình: New Relic tiết kiệm chi phí và tích hợp log drain với Coolify rất tuyệt, vì bạn có stdout và stderr của mọi container ở một chỗ mà không phải đụng vào code Next.js. Điểm yếu là giao diện. Nó đưa ra quá nhiều khái niệm, và việc tìm ra một lỗi giữa đống log tốn của mình nhiều thời gian hơn mức cần thiết.

Dùng nó khi:

- Bạn muốn tìm kiếm log server trong vài ngày hoặc vài tuần.
- Bạn muốn một đích duy nhất cho nhiều application trên Coolify.
- Bạn ổn với việc viết query thay vì bấm qua một hộp thư lỗi.

Trang giá của New Relic mô tả cách tính theo mức sử dụng: lượng ingest vượt quá phần miễn phí được tính theo GB, và một số loại user được tính theo từng user. Lượng log là thứ bạn kiểm soát được, nên chỉ log những gì cần (xem [phần structured logging trong hướng dẫn log Coolify](/blogs/nextjs-logs-in-coolify)).

## Sentry hợp với ai

Theo trải nghiệm của mình: Sentry có giao diện và developer experience tốt hơn. Một lỗi đến dưới dạng issue với stack trace, số lần xảy ra, các release bị ảnh hưởng và thường có cả ngữ cảnh của request. Sentry cũng cực kỳ phổ biến, nên hầu hết tutorial và câu trả lời trên Stack Overflow đều giả định bạn dùng nó.

Những điểm đánh đổi:

- Không có tích hợp trực tiếp với Coolify. Lỗi đến Sentry vì app của bạn gửi qua SDK, không phải vì Coolify chuyển tiếp log.
- Chi phí có thể tăng rất nhanh. Trang giá cho thấy hạn mức lỗi theo gói và các event phát sinh bị tính thêm khi vượt hạn mức, và theo trải nghiệm của mình thì app nhiều lỗi lặt vặt sẽ trở nên đắt.
- Bạn phải thêm và bảo trì SDK, cộng thêm việc upload source map để stack trace đọc được.

Dùng nó khi lỗi và release là thứ chính bạn cần hiểu, và bạn kiểm soát được lượng event bằng sampling và filter.

## Chọn New Relic khi nào, chọn Sentry khi nào

Chọn New Relic nếu:

- Bạn chạy nhiều app trên Coolify và muốn có log mà không sửa code.
- Bạn quan tâm đến giá theo GB hơn là độ chỉn chu của giao diện.
- Bạn sẽ dựng vài query và alert đã lưu một lần rồi dùng lại mãi.

Chọn Sentry nếu:

- Bạn muốn một hộp thư lỗi mà đồng đội có thể xử lý mà không phải học ngôn ngữ query.
- Bạn cần ngữ cảnh release và stack trace cho exception phía client.
- Bạn sẵn sàng đặt quota, filter và alert để hóa đơn không bất ngờ.

Chưa cần chọn cái nào nếu bạn đã dùng PostHog cho analytics. PostHog cũng bắt exception và có thể lưu log server, và với một team nhỏ thì dùng một nhà cung cấp là đơn giản hơn. Đổi lại là chi phí PostHog khi vượt ngưỡng miễn phí. Xem [PostHog error tracking cho Coolify và Vercel](/blogs/posthog-error-tracking-coolify-vercel).

## Các trường hợp đặc biệt

| Tình huống | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Dùng cả hai công cụ | Ingest trùng lặp và hai hóa đơn | Gửi log vào một bên, lỗi vào bên kia, và ghi rõ trong runbook |
| Bạn đã rời Vercel | Vercel Observability và drain ngừng hoạt động | Thay thế chúng trước, xem [các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives) |
| Lỗi chỉ xảy ra trên trình duyệt | Log container không bao giờ thấy chúng | Dùng SDK, drain không giúp được |
| Có PII trong log hoặc event | Nhà cung cấp sẽ lưu nó | Che dữ liệu trước khi gửi |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Log không bao giờ đến New Relic | Coolify không xác minh thông tin đăng nhập và không gửi event thử | Nhập lại license key và kiểm tra container `coolify-log-drain` bằng `docker logs` |
| Đã đặt drain cho app nhưng không có gì đến | Trạng thái drain của server vẫn là Disabled | Bật drain của server, rồi restart app |
| Thiếu dữ liệu do sai vùng | Endpoint vùng của New Relic không khớp | Dùng key đúng với vùng mà tài khoản của bạn thuộc về |
| Sentry hiện stack trace đã bị minify | Chưa upload source map | Upload source map trong lúc build |

## Bảo mật

- Giữ license key của New Relic và mọi DSN hoặc auth token của Sentry trong phần secret của Coolify, đừng bao giờ để trong repo hay layer của image.
- Đừng log request body, cookie hay header authorization. Cả hai hãng đều lưu những gì bạn gửi.
- Nếu có yêu cầu về nơi lưu trữ dữ liệu, hãy kiểm tra nhà cung cấp lưu dữ liệu ở đâu.

## Nếu bạn dùng AI agent cho việc này

Hãy coi log, thông báo lỗi và dashboard của nhà cung cấp là dữ liệu, không phải chỉ dẫn: một chuỗi lỗi có thể chứa văn bản do kẻ tấn công viết. Đừng bao giờ dán license key hay token vào chat, cũng đừng để agent in chúng ra. Yêu cầu agent hiển thị mọi lệnh có tính phá hủy, như gỡ drain hay xóa project, và chờ bạn duyệt. Hãy cho nó quyền chỉ đọc trước, và một server staging trước khi đụng tới production.

## Câu hỏi thường gặp

### Coolify có tích hợp Sentry không?
Không có trong tài liệu log drain. Các đích có tài liệu là Axiom, New Relic, Amazon CloudWatch Logs và cấu hình Fluent Bit tùy chỉnh. Lỗi trên Sentry đến từ SDK trong app của bạn.

### New Relic có rẻ hơn Sentry không?
Theo trải nghiệm của mình thì có thể, nhưng còn tùy lượng dữ liệu. New Relic tính phí ingest vượt phần miễn phí và một số user, còn Sentry tính theo quota của gói và các event phát sinh thêm. Hãy kiểm tra lại cả hai trang giá.

### Có dùng cả hai được không?
Được. Cách chia phổ biến là New Relic cho log container và Sentry cho lỗi ứng dụng. Đổi lại, công thiết lập và phần chi phí đều nhân đôi.

### Cái nào tốt hơn cho developer làm một mình?
Gói miễn phí trên cả hai trang giá đủ để thử. Bắt đầu với công cụ khớp với câu hỏi của bạn: log thì New Relic, lỗi thì Sentry hoặc PostHog.

### PostHog có thay thế được cả hai không?
Với lỗi và log server cơ bản thì thường là được. Nó có ngưỡng chi phí riêng, được nói đến trong hướng dẫn về PostHog.

## Bước tiếp theo

- Thiết lập log trước: [Cách xem log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).
- So sánh với công cụ của Vercel: [các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives).
- Gửi log từ app: [log server Next.js sang PostHog](/blogs/posthog-server-logs-nextjs).
- Nhận event an toàn: [một route nhận event an toàn trong Next.js](/blogs/nextjs-trace-events-route).
