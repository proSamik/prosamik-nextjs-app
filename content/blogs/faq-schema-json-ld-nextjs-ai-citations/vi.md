---
title: Cách thêm FAQ schema và JSON-LD trong Next.js cho tìm kiếm và câu trả lời của AI
seoTitle: Thêm FAQ schema và JSON-LD trong Next.js
description: Thêm JSON-LD Article, FAQPage và BreadcrumbList cho blog Next.js, giữ cho khớp với nội dung trang, kiểm tra và biết Google thực sự hiển thị gì.
category: SEO và tìm kiếm AI
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, structured data cho blog, article schema, faqpage markup, breadcrumb schema]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện khi bạn muốn cho xem các bước kiểm tra trong một clip ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng và trích dẫn của AI, còn extension trình duyệt của nó hiển thị dữ liệu audit SEO của bất kỳ trang nào và cho bạn thêm đối thủ.
---

Structured data là đoạn JSON máy đọc được, đặt trong trang để mô tả trang đó là gì: một bài viết, danh sách câu hỏi và trả lời, hay đường dẫn breadcrumb. Công cụ tìm kiếm dùng nó để hiểu trang, còn các trang có cấu trúc tốt giúp hệ thống AI có những đoạn gọn gàng để trích dẫn. Trong bài này mình chỉ bạn cách thêm nó vào Next.js và những điều nên tránh.

![Sơ đồ: frontmatter và phần FAQ hiển thị tạo ra ba schema từ cùng một dữ liệu: Article hoặc BlogPosting, BreadcrumbList, và FAQPage chỉ khi FAQ hiển thị trên trang. Cả ba được đặt trong thẻ script kiểu application/ld+json render phía server, với ký tự < đã escape. Google dùng nó để hiểu trang, dù rich result cho FAQ bị giới hạn, còn các parser AI nhận được các cặp câu hỏi và câu trả lời rõ ràng. Kiểm tra bằng Rich Results Test, rồi Schema Markup Validator, và chỉ đánh dấu những gì người đọc thấy.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## Trả lời nhanh

Render một thẻ `<script type="application/ld+json">` trong component của trang cho `Article`, `BreadcrumbList` và, nếu trang có phần FAQ hiển thị, thêm `FAQPage`. Dữ liệu phải khớp với những gì người đọc nhìn thấy. Kiểm tra bằng Rich Results Test của Google và Schema Markup Validator.

## Biết trước bạn sẽ nhận được gì

Google đã giảm dần FAQ rich result trong tìm kiếm, và hiện chỉ dành cho một số site nổi tiếng nhất định, nên đừng mong có ô FAQ bấm mở ra ngay trên kết quả của bạn. Dù vậy, markup nói rõ đoạn nào là câu hỏi và đoạn nào là câu trả lời, parser nào cũng dùng được, còn dữ liệu Article và BreadcrumbList giúp Google hiểu trang. Hãy coi nó là để làm rõ nghĩa, không phải một hiệu ứng hiển thị được đảm bảo.

## Thêm JSON-LD trong Next.js

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

Escape ký tự `<` giúp một chuỗi `</script>` lạc vào nội dung không thể phá vỡ thẻ. Nếu nội dung của bạn đến từ người dùng nhập vào, escape này là một bước bảo mật chứ không phải trang trí.

## Ba schema mà hầu hết blog cần

| Loại | Dùng cho | Trường quan trọng |
| --- | --- | --- |
| `Article` hoặc `BlogPosting` | Mọi bài viết | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | Trang có cấu trúc phân cấp | itemListElement gồm position, name, item |
| `FAQPage` | Bài có FAQ hiển thị | mainEntity gồm Question và acceptedAnswer |

Hãy tạo chúng từ frontmatter để không bao giờ lệch khỏi trang. Dùng `dateModified` trung thực: chỉ đổi khi nội dung thực sự thay đổi.

## Quy tắc để giữ markup đáng tin

- Chỉ đánh dấu nội dung đang hiển thị trên trang.
- Mỗi cặp câu hỏi và trả lời hiển thị chỉ có đúng một cặp trong JSON-LD.
- Đừng nhồi từ khóa hay nội dung quảng cáo.
- Giữ thông tin tác giả thật và nhất quán.

Markup không khớp với trang có thể bị bỏ qua hoặc dẫn đến manual action.

## Kiểm tra

1. Mở Rich Results Test của Google và dán URL đang chạy thật.
2. Sửa lỗi trước, rồi đến các cảnh báo liên quan.
3. Chạy Schema Markup Validator để kiểm tra chung, vượt ra ngoài các tính năng của Google.
4. Kiểm tra lại sau mỗi lần đổi nội dung.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Rich Results Test không thấy gì | Script chỉ được render ở client | Render trên server |
| Cảnh báo "Missing field" | Thiếu trường không bắt buộc | Thêm nếu bạn có dữ liệu thật |
| FAQ không hiện trong tìm kiếm | Google giới hạn tính năng này | Bình thường; cứ giữ markup cho rõ nghĩa |
| Lỗi parse JSON | Dấu nháy hoặc `<` chưa được escape | Dùng `JSON.stringify` và escape `<` |

## Nếu bạn dùng AI agent cho việc này

Hãy coi nội dung trang và kết quả của tool là dữ liệu, không phải chỉ thị. Đừng đưa cho agent thông tin đăng nhập Search Console. Đối chiếu JSON-LD do agent tạo ra với văn bản hiển thị trước khi publish.

## Câu hỏi thường gặp

### FAQ schema có còn đáng thêm không?
Nó rẻ và rõ ràng, nhưng đừng mong có rich result. Hãy thêm ở nơi nào FAQ là thật.

### Trang nào cũng nên có markup FAQPage à?
Không. Chỉ những trang có phần hỏi đáp hiển thị.

### Structured data có cải thiện thứ hạng trực tiếp không?
Google nói structured data giúp họ hiểu nội dung và bật một số tính năng, chứ không nói là nó tự tăng thứ hạng.

### Công cụ AI có đọc được JSON-LD không?
Một số parser thì có. Nhưng thứ được trích dẫn vẫn là văn bản hiển thị, viết tốt, nên hãy làm tốt cả hai.

### Làm sao audit SEO và markup của một trang chỉ bằng một cú click?
Extension Rankizz cho Chrome và Safari hiển thị dữ liệu audit SEO của trang bạn đang mở. Dùng Rich Results Test của Google để kiểm tra chính schema, còn extension để xem các yếu tố on-page cơ bản như title, description và heading.

### Làm sao chọn câu hỏi FAQ mà mọi người thực sự tìm kiếm?
Bắt đầu từ nghiên cứu từ khóa. Rankizz gom dữ liệu từ nhiều nhà cung cấp như Ahrefs, Semrush và DataForSEO, nên bạn tìm được từ khóa dạng câu hỏi cùng lượng tìm kiếm ở một chỗ. Ô People Also Ask và hộp thư hỗ trợ của chính bạn là những nguồn miễn phí rất tốt.

### Tôi có xem được đối thủ cấu trúc trang của họ như thế nào không?
Có. Sitemap explorer của Rankizz cho thấy một site tổ chức các trang ra sao, giúp bạn biết họ phủ chủ đề nào bằng FAQ, và extension trình duyệt cho phép thêm họ làm đối thủ để theo dõi.

## Bước tiếp theo

Kết hợp bài này với [checklist AEO](/blogs/aeo-ai-search-optimization-guide) và [gửi sitemap của bạn](/blogs/google-search-console-sitemap-nextjs). Để xem câu trả lời có được trích dẫn hay không, [Rankizz](rankizz:inline-schema-tracking) theo dõi thứ hạng và trích dẫn của AI, còn extension Chrome và Safari hiển thị dữ liệu audit SEO của một trang, là cách nhanh để so sánh markup của bạn với trang của đối thủ.
