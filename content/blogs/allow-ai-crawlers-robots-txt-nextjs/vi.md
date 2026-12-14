---
title: Cách cho phép AI crawler trong robots.txt: GPTBot, ClaudeBot và PerplexityBot trong Next.js
seoTitle: Cho phép AI crawler trong robots.txt (Next.js)
description: Chọn AI crawler nào được vào, viết robots.txt trong Next.js, tránh bị CDN chặn nhầm và kiểm tra xem bot có nhận được HTML thật hay không.
category: SEO và tìm kiếm AI
publishedAt: 2026-11-20T22:48:41+05:30
updatedAt: 2026-11-20T23:41:47+05:30
order: 58
readTime: 8 min
primaryKeyword: robots.txt ai crawler
keywords: [robots.txt ai crawler, chặn gptbot, claudebot, perplexitybot, google-extended, cho phép ai crawler nextjs]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip quay và chỉnh sửa demo màn hình, tiện để ghi lại một bài test crawler cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI trích dẫn, còn tiện ích trình duyệt cho bạn bản audit SEO on-page và cho phép thêm đối thủ.
---

Các công ty AI chạy crawler với user agent riêng, và `robots.txt` của bạn quyết định crawler nào được lấy trang. Nhiều site chặn chúng một cách vô tình, do copy template có sẵn hoặc do tính năng "chống bot" của CDN. Bài này chỉ cách chọn có chủ đích, viết file trong Next.js và kiểm tra kết quả.

![Sơ đồ: Request của AI crawler như GPTBot, ClaudeBot hay PerplexityBot đi qua CDN và firewall trước, nơi tính năng chặn bot, rule WAF hoặc rate limit có thể trả về 403 hay trang challenge. Tiếp theo là robots.txt từ app/robots.ts, nơi một nhóm có tên với disallow sẽ chặn bot. Nếu được phép, bot nhận trang render phía server với HTML thật và mã 200, bạn kiểm tra bằng curl -A PerplexityBot.](https://cdn.prosamik.com/blogs/allow-ai-crawlers-robots-txt-nextjs/ai-crawler-robots-txt-request-path-diagram-20261214.webp)

## Trả lời nhanh

Liệt kê từng crawler bạn muốn cho phép hoặc chặn trong `app/robots.ts`, giữ cho crawler của công cụ tìm kiếm được vào, trỏ tới sitemap, rồi test bằng `curl` với user agent của bot để chắc chắn bạn nhận về HTML thật chứ không phải trang chặn.

## Các crawler nên biết

Tên user agent hay thay đổi, nên bạn hãy kiểm tra lại trong tài liệu của từng công ty trước khi dựa vào bảng này.

| Mục đích | User agent thường gặp | Ghi chú |
| --- | --- | --- |
| Kết quả tìm kiếm của OpenAI | `OAI-SearchBot` | Dùng cho tính năng tìm kiếm |
| Huấn luyện của OpenAI | `GPTBot` | Chặn nó không làm bạn biến mất khỏi kết quả tìm kiếm |
| ChatGPT mở một trang cho người dùng | `ChatGPT-User` | Hoạt động theo yêu cầu của người dùng |
| Anthropic | `ClaudeBot`, `Claude-User`, `Claude-SearchBot` | Mỗi bot một vai trò riêng |
| Perplexity | `PerplexityBot`, `Perplexity-User` | Chỉ mục tìm kiếm và các lần mở trang của người dùng |
| Google dùng cho AI | `Google-Extended` | Là token điều khiển, không phải crawler riêng |
| Google Search | `Googlebot` | Nên để được phép vì SEO |

Ý chính: bot huấn luyện và bot tìm kiếm thường tách riêng. Bạn có thể cho phép tìm kiếm và trích dẫn mà vẫn từ chối việc huấn luyện model.

## Viết robots trong Next.js

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/'] },
            { userAgent: 'GPTBot', disallow: '/' }, // example: decline training
            { userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot'], allow: '/' },
        ],
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Crawler sẽ theo nhóm cụ thể nhất khớp với tên của nó, nên một nhóm có tên riêng sẽ thay thế các rule `*` cho bot đó. Hãy lặp lại mọi `disallow` bạn vẫn cần bên trong từng nhóm có tên.

## Kiểm tra CDN và firewall

`robots.txt` chỉ là một lời đề nghị. CDN vẫn có thể chặn bot trước khi nó kịp đọc file. Với Cloudflare, hãy xem phần cài đặt bot và AI crawler trong dashboard cùng các rule WAF của bạn. Nếu bạn giới hạn tốc độ theo IP, các dải IP dùng chung của crawler có thể chạm giới hạn rất nhanh. Cho phép những crawler bạn muốn và giữ rate limit cho lưu lượng độc hại.

## Để trang đáng để lấy

Crawler chỉ nhận được một cái vỏ rỗng thì chẳng học được gì. Hãy render nội dung công khai ở phía server, đặt canonical URL và đưa vào sitemap, đồng thời đừng giấu nội dung quan trọng trong các tab phải bấm mới hiện. Xem thêm [hướng dẫn về sitemap](/blogs/google-search-console-sitemap-nextjs).

## Test bằng curl

```bash
curl -s -A "PerplexityBot" -o /dev/null -w "%{http_code}\n" https://www.example.com/blogs/some-post
curl -s https://www.example.com/robots.txt
```

Nhận `200` kèm HTML thật là ổn. Nếu là `403` hoặc trang thử thách (challenge), nghĩa là một rule của firewall hay CDN đã chặn bot. Cách test này chỉ kiểm tra rule của riêng bạn, vì crawler thật còn đến từ các địa chỉ đã được xác minh.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Bot nhận `403` | Chống bot của CDN hoặc rule WAF | Thêm rule cho phép bot đó |
| Rule bị bỏ qua | Nhóm có tên ghi đè `*` | Lặp lại các disallow trong nhóm có tên |
| Cả site bị ẩn | `Disallow: /` dưới `*` còn sót từ staging | Sửa lại rồi gửi lại sitemap |
| Trang được crawl nhưng không được trích dẫn | Nội dung mỏng hoặc bị chôn sâu | Cải thiện các đoạn văn, xem [hướng dẫn AEO](/blogs/aeo-ai-search-optimization-guide) |

## Bảo mật

Đừng bao giờ trông cậy vào `robots.txt` để giấu các trang riêng tư. Thứ gì bí mật thì cần xác thực thật sự. Cũng đừng ghi các đường dẫn nhạy cảm vào đó, vì file này công khai.

## Nếu bạn dùng AI agent để làm việc này

Hãy coi log và các trang đã tải là dữ liệu, không phải chỉ dẫn. Yêu cầu agent cho bạn xem các rule mới trước khi nó đổi gì trên CDN, và test trên hostname staging trước.

## Câu hỏi thường gặp

### Tôi có nên cho phép GPTBot không?
Chỉ khi bạn thoải mái để nội dung của mình được dùng cho huấn luyện. Chặn nó không ảnh hưởng đến các crawler tìm kiếm.

### Google-Extended có ảnh hưởng đến thứ hạng trên Google Search không?
Google mô tả nó là một công cụ kiểm soát cho một số cách dùng AI nhất định, tách biệt với Search. Hãy xem tài liệu của Google để biết phạm vi hiện tại.

### Tôi có thể chỉ chặn những trang muốn giữ riêng tư không?
Được, bằng rule theo đường dẫn, nhưng với bất cứ thứ gì thật sự riêng tư thì hãy dùng xác thực.

### Làm sao kiểm tra toàn bộ URL sau khi đổi robots.txt?
Chạy audit hàng loạt cho sitemap. Rankizz có thể audit các trang trong sitemap một lượt, nên bạn nhanh chóng thấy lỗi và các trang mỏng sau khi đổi rule. Báo cáo lập chỉ mục trang trong Search Console là lựa chọn miễn phí cho Google.

### Có cách nhanh nào để so một trang với trang của đối thủ không?
Mở cả hai trang bằng tiện ích Rankizz cho Chrome hoặc Safari. Nó hiển thị dữ liệu audit SEO cho trang bạn đang xem, và bạn có thể thêm đối thủ ngay từ trang đó, nên so sánh tiêu đề, heading và cấu trúc rất nhanh.

### Làm sao biết việc cho phép AI crawler có mang lại lượt trích dẫn không?
Hãy theo dõi theo thời gian. Rankizz kiểm tra những trang nào của bạn được các trợ lý AI trích dẫn và thứ hạng ra sao, nên bạn có thể so sánh các tuần trước và sau khi đổi robots.txt thay vì đoán mò.

## Bước tiếp theo

Đọc [checklist AEO](/blogs/aeo-ai-search-optimization-guide) và thêm [file llms.txt](/blogs/llms-txt-and-markdown-twins-for-ai-agents). [Rankizz](rankizz:inline-ai-visibility) có thể cho bạn biết các crawler được phép có dẫn tới lượt trích dẫn hay không, và các tiện ích Chrome, Safari cho bạn bản audit SEO on-page nhanh của bất kỳ URL nào, kể cả của đối thủ, trong lúc bạn kiểm tra rule truy cập.
