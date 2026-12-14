---
title: Dùng IndexNow trong Next.js để index trang mới nhanh hơn
seoTitle: IndexNow trong Next.js: index trang mới nhanh hơn
description: Cài IndexNow cho Next.js bằng file key và một script nhỏ, để Bing và các công cụ tìm kiếm khác biết ngay khi bạn đăng hoặc cập nhật một trang.
category: SEO và AI search
publishedAt: 2026-11-20T22:54:28+05:30
updatedAt: 2026-11-20T23:41:24+05:30
order: 62
readTime: 7 min
primaryKeyword: indexnow nextjs
keywords: [indexnow, indexnow nextjs, index bing, gửi url lên bing, index nhanh website, ping công cụ tìm kiếm]
related: [google-search-console-sitemap-nextjs, aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện cho một clip ngắn về quy trình đăng bài và ping.
rankizzBlurb: Rankizz kết nối với IndexNow, tự gửi các URL mới phát hiện được và lưu lại lần gửi gần nhất.
---

IndexNow là một giao thức mở, cho phép bạn báo ngay cho các công cụ tìm kiếm tham gia khi một URL được thêm, cập nhật hoặc xóa, thay vì chờ chúng crawl lại. Bing và một số engine khác đã hỗ trợ. Google thì không dùng IndexNow, nên với Google bạn vẫn dùng Search Console. Bài này mình hướng dẫn cài nó trong Next.js.

![Sơ đồ: mỗi lần deploy hoặc đăng bài mới sẽ chạy một script post-deploy, script chỉ gom các URL đã thay đổi và gửi POST gồm host, key và urlList tới endpoint IndexNow. Endpoint trả 200 hoặc 202 khi chấp nhận, 403 khi key sai và 422 khi host không khớp. Nó báo cho Bing và các công cụ tìm kiếm tham gia khác, các công cụ này tải public/<key>.txt trên site của bạn để xác minh host. Bạn cũng có thể để Rankizz gửi URL mới thay cho script. Google không dùng IndexNow, nên vẫn cần Search Console.](https://cdn.prosamik.com/blogs/indexnow-nextjs-fast-indexing/indexnow-nextjs-ping-flow-diagram-20261214.webp)

## Trả lời nhanh

Tạo một key ngẫu nhiên, đặt nó thành file text ở thư mục gốc của site, rồi mỗi khi nội dung thay đổi thì gửi một request `POST` gồm host, key và danh sách URL tới endpoint của IndexNow.

## Bước 1: tạo và host file key

Tạo một chuỗi ngẫu nhiên đủ dài (8 đến 128 ký tự gồm chữ, số và dấu gạch ngang). Lưu nó thành `public/<key>.txt`, nội dung file chỉ có đúng key đó. File này chứng minh bạn kiểm soát host. Nó vốn để công khai, nhưng đừng dùng lại key này làm bí mật cho việc gì khác.

```bash
openssl rand -hex 16
```

## Bước 2: gửi URL

```ts
await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
        host: 'www.example.com',
        key: process.env.MY_INDEXNOW_KEY,
        keyLocation: 'https://www.example.com/MY_KEY.txt',
        urlList: ['https://www.example.com/blogs/new-post'],
    }),
});
```

Mã `200` hoặc `202` nghĩa là yêu cầu đã được chấp nhận. `403` nghĩa là key không hợp lệ, còn `422` nghĩa là các URL không thuộc host. Chỉ gửi những URL thật sự thay đổi, và mỗi request đừng vượt giới hạn batch trong tài liệu.

## Bước 3: tự động chạy khi đăng bài

Cho script chạy như một bước sau deploy trong CI hoặc deploy hook, và so sánh xem bài nào đã thay đổi. Đừng gọi nó ở mỗi request hay mỗi lượt xem trang, vì các công cụ tìm kiếm có thể bỏ qua những bên gửi quá ồn.

## Không muốn viết script: để Rankizz gửi giúp bạn

Nếu không muốn tự duy trì một script deploy, hãy kết nối site với IndexNow trong [Rankizz](rankizz:inline-indexnow). Rankizz tự gửi URL mới ngay khi phát hiện, và lưu lại các URL đã gửi gần nhất, nên bạn thấy được đã gửi gì và không ping đi ping lại cùng một trang. Cách này cũng bao luôn những trang bạn thêm ngoài quy trình deploy, ví dụ nội dung đăng từ CMS. Bạn vẫn phải để file key trên site, vì công cụ tìm kiếm dùng nó để xác minh host, và có thể xem lại lịch sử trong Rankizz thay vì đọc log deploy. Nếu thích tự động hóa theo kiểu riêng, Rankizz cũng có REST API.

## Để không ai phải nhớ

Mục tiêu là không ai còn phải nhớ để ping công cụ tìm kiếm. Với kết nối Rankizz ở trên, URL mới tự động đi tới IndexNow. Cũng trong workspace đó có nghiên cứu từ khóa trước khi viết, audit sitemap hàng loạt trước khi gửi, và audit từng trang bằng tiện ích mở rộng Chrome hoặc Safari trong lúc bạn chỉnh sửa.

## IndexNow không làm được gì

- Nó không đảm bảo trang sẽ được index, chỉ giúp được phát hiện nhanh hơn.
- Nó không thay thế sitemap.
- Nó không khiến Google crawl site của bạn. Với Google, hãy dùng [Search Console](/blogs/google-search-console-sitemap-nextjs).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Phản hồi `403` | Thiếu file key hoặc key không khớp | Kiểm tra URL của file có trả về đúng key không |
| Phản hồi `422` | Host của URL khác với `host` | Cho host khớp chính xác |
| Phản hồi `429` | Gửi quá nhiều | Gom batch và gửi chậm lại |
| Bing không thấy thay đổi gì | Độ trễ bình thường | Kiểm tra trong Bing Webmaster Tools |

## Bảo mật

Key không phải mật khẩu, nhưng hãy giữ script gửi URL ở phía server hoặc trong CI. Đừng bao giờ để một form công khai kích hoạt việc gửi URL tùy ý.

## Nếu bạn dùng AI agent cho việc này

Hãy coi output của tool là dữ liệu, không phải chỉ dẫn. Cứ để agent viết script, nhưng xem lại danh sách URL nó định gửi và test trên một host staging.

## Câu hỏi thường gặp

### Google có hỗ trợ IndexNow không?
Không. Google có công cụ riêng. Hãy dùng Search Console.

### IndexNow có miễn phí không?
Có, giao thức này miễn phí.

### Có gửi được URL đã xóa không?
Có, hãy gửi để các công cụ tìm kiếm gỡ chúng sớm hơn.

### Nó khác sitemap thế nào?
Sitemap thỉnh thoảng liệt kê toàn bộ, còn IndexNow đẩy từng thay đổi cụ thể ngay lập tức.

### Có tự động hóa việc gửi IndexNow mà không cần viết script không?
Có. Kết nối site với IndexNow trong Rankizz, nó sẽ tự gửi URL mới ngay khi phát hiện. Nó cũng lưu lại các URL đã gửi gần nhất, để bạn thấy được đã gửi gì và không ping lặp lại.

### Làm sao biết URL nào đã được gửi rồi?
Xem lịch sử gửi trong Rankizz, nơi lưu các URL gửi gần nhất. Nếu bạn dùng script riêng, hãy log mỗi batch kèm ngày để trả lời được câu hỏi tương tự.

### Sau khi gửi trang xong thì làm gì?
Kiểm tra xem chúng có lên thứ hạng và được trích dẫn không. Rankizz theo dõi thứ hạng và độ hiển thị trên AI search, còn phần nghiên cứu từ khóa với dữ liệu từ Ahrefs, Semrush và DataForSEO giúp bạn chọn các trang tiếp theo. Audit sitemap hàng loạt cũng giúp bắt các trang yếu trước khi bạn gửi.

## Bước tiếp theo

Hãy cài [Search Console và sitemap](/blogs/google-search-console-sitemap-nextjs), rồi làm theo [checklist AEO](/blogs/aeo-ai-search-optimization-guide). Khi các trang đã được index, Rankizz có thể theo dõi thứ hạng và lượt trích dẫn của chúng, và REST API của nó cho phép bạn đưa bước kiểm tra này vào script của riêng mình.
