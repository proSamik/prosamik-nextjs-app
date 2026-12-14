---
title: Cách thiết lập Google Search Console và sitemap cho Next.js
seoTitle: Thiết lập Search Console và sitemap cho Next.js
description: Xác minh domain trong Search Console, tạo sitemap trong Next.js, submit sitemap, kiểm tra URL và xử lý các trạng thái indexing thường gặp mà không tốn tiền.
category: SEO và AI search
publishedAt: 2026-11-20T22:54:35+05:30
updatedAt: 2026-11-20T23:41:31+05:30
order: 61
readTime: 10 min
primaryKeyword: google search console sitemap
keywords: [google search console, sitemap nextjs, submit sitemap, url inspection, lỗi indexing, xác minh domain bằng dns]
related: [aeo-ai-search-optimization-guide, indexnow-nextjs-fast-indexing, allow-ai-crawlers-robots-txt-nextjs, cloudflare-tunnel-guide]
subclipBlurb: Subclip quay và edit video demo màn hình, rất hợp để làm một video ngắn hướng dẫn thiết lập Search Console.
rankizzBlurb: Rankizz theo dõi thứ hạng sau khi index và có sitemap explorer để bạn xem các site khác tổ chức cấu trúc SEO ra sao.
---

Google Search Console là công cụ miễn phí của Google để bạn xem site của mình hiển thị trên tìm kiếm như thế nào. Bạn xác minh mình là chủ site, submit sitemap để Google tìm thấy các trang, rồi dùng các báo cáo để sửa những gì đang chặn indexing. Trong bài này mình đi qua toàn bộ quy trình thiết lập cho một site Next.js, từng bước một.

![Sơ đồ: trong app Next.js, app/sitemap.ts tạo /sitemap.xml và app/robots.ts tạo /robots.txt, dòng Sitemap: trong đó trỏ tới sitemap. Googlebot đọc robots.txt trước rồi tìm các trang qua sitemap. Trong Google Search Console, bạn 1. xác minh thuộc tính Domain bằng bản ghi DNS TXT, 2. gửi sitemap.xml, 3. dùng URL Inspection để yêu cầu lập chỉ mục một lần và 4. sửa các trạng thái chưa lập chỉ mục, trùng lặp và noindex trong báo cáo lập chỉ mục trang. Liên kết nội bộ giúp trang mới được tìm thấy nhanh hơn.](https://cdn.prosamik.com/blogs/google-search-console-sitemap-nextjs/search-console-sitemap-nextjs-setup-diagram-20261214.webp)

## Trả lời nhanh

Thêm một property kiểu Domain và xác minh bằng bản ghi DNS TXT, tạo `sitemap.xml` bằng convention `sitemap.ts` của Next.js, submit URL của nó trong mục Sitemaps, rồi dùng URL Inspection cho các trang quan trọng. Indexing thường mất từ vài ngày đến vài tuần.

## Bước 1: xác minh domain

1. Mở Search Console và chọn **Add property** (Thêm property).
2. Chọn **Domain** và nhập `example.com`, không kèm path hay protocol. Cách này bao phủ mọi subdomain, cả `http` lẫn `https`.
3. Copy bản ghi TXT mà Google hiển thị.
4. Ở nhà cung cấp DNS của bạn (ví dụ Cloudflare), thêm một bản ghi TXT ở root với giá trị đó, rồi bấm **Verify** (Xác minh).

DNS có thể mất vài phút để cập nhật. Nếu xác minh thất bại thì cứ chờ rồi thử lại. Hãy giữ nguyên bản ghi này, vì xóa đi thì sau này bạn có thể mất quyền sở hữu.

## Bước 2: tạo sitemap

Tạo file `app/sitemap.ts`:

```ts
import type { MetadataRoute } from 'next';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAllPosts(); // your own loader
    return [
        { url: 'https://www.example.com', lastModified: new Date() },
        ...posts.map((p) => ({
            url: `https://www.example.com/blogs/${p.slug}`,
            lastModified: p.updatedAt,
        })),
    ];
}
```

Chỉ đưa vào các URL canonical, có thể index và trả về `200`. Bỏ các trang redirect, trang `noindex` và trang trùng lặp. Hãy dùng ngày `lastModified` thật, vì nếu nó đổi liên tục thì Google sẽ bỏ qua.

## Bước 3: thêm sitemap vào robots.txt rồi submit

Crawler luôn đọc `robots.txt` trước tiên, nên đây là nơi đầu tiên chúng biết sitemap của bạn nằm ở đâu. Thêm URL sitemap đầy đủ, tuyệt đối bằng một dòng `Sitemap:`. Dòng này không thuộc nhóm user-agent nào, có thể nằm ở bất kỳ đâu trong file, và bạn có thể khai báo nhiều dòng.

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

Trong Next.js, bạn tạo file này từ `app/robots.ts` bằng cách trả về trường `sitemap`:

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: '*', allow: '/' },
        sitemap: 'https://www.example.com/sitemap.xml',
    };
}
```

Sau đó mở `https://www.example.com/robots.txt` trên trình duyệt và kiểm tra dòng `Sitemap:` đang hiển thị đúng domain production thật, không phải `localhost` hay URL preview. Nhờ vậy các crawler ngoài Google và Bing, kể cả crawler của AI, cũng tìm được trang của bạn mà không cần submit gì. Phần còn lại của file mình viết trong [hướng dẫn về crawler](/blogs/allow-ai-crawlers-robots-txt-nextjs).

Tiếp theo, submit trong Search Console: mở **Sitemaps**, nhập `sitemap.xml` rồi gửi. Trạng thái sẽ chuyển thành **Success** (Thành công) và hiện số URL được phát hiện. Sitemap giúp Google tìm ra trang, nhưng không đảm bảo trang sẽ được index.

## Bước 4: kiểm tra các URL quan trọng

Dán một URL vào thanh trên cùng để mở URL Inspection. Nó cho biết trang đã được index chưa, canonical mà Google chọn là gì và HTML sau khi render. Với trang mới, bạn bấm **Request indexing** (Yêu cầu lập chỉ mục) một lần là đủ. Yêu cầu lặp lại không làm nó nhanh hơn.

## Bước 5: đọc báo cáo Page indexing

| Trạng thái | Ý nghĩa | Cách xử lý |
| --- | --- | --- |
| Đã thu thập dữ liệu, hiện chưa lập chỉ mục | Google đã tải trang và quyết định không index | Cải thiện nội dung và thêm internal link |
| Đã phát hiện, hiện chưa lập chỉ mục | Google biết URL nhưng chưa crawl | Chờ thêm, tăng cường internal link |
| Trang trùng lặp, Google chọn canonical khác | Một URL khác được ưu tiên | Sửa canonical và redirect |
| Bị chặn bởi robots.txt | Có rule ngăn crawl | Gỡ rule chặn |
| Bị loại trừ bởi noindex | Trang tự từ chối index | Gỡ thẻ nếu bạn không cố ý |
| Soft 404 | Trang trông như trống hoặc như trang lỗi | Thêm nội dung thật hoặc trả về 404 đúng chuẩn |

## Bước 6: link nội bộ

Trang mới được tìm thấy nhanh hơn khi các trang đã index khác link tới nó. Hãy dùng mục Đọc tiếp, các trang hub và anchor text mô tả rõ nội dung. Trang mồ côi (orphan page) là nguyên nhân phổ biến nhất khiến indexing chậm.

## Khi site chạy sau tunnel hoặc proxy

Nếu site chạy sau Cloudflare hoặc một [Tunnel](/blogs/cloudflare-tunnel-guide), hãy chắc chắn lớp bảo vệ bot không chặn Googlebot bằng challenge, nếu không Google sẽ thấy trang challenge thay vì nội dung của bạn. Live test của URL Inspection sẽ cho bạn thấy điều này.

## Audit sitemap hàng loạt

Search Console cho bạn biết Google nhìn các URL ra sao, nhưng không cho biết bản thân các trang có tốt hay không. Hãy chạy audit hàng loạt cho sitemap bằng Rankizz để tìm title bị thiếu, nội dung mỏng và lỗi, dùng sitemap explorer để xem đối thủ tổ chức sitemap của họ thế nào, và mở từng trang bằng extension Chrome hoặc Safari để audit nhanh trong lúc bạn sửa.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| Sitemap báo "Couldn't fetch" | URL sai hoặc bị chặn | Mở URL trên trình duyệt, kiểm tra status và kiểm tra dòng `Sitemap:` trong robots.txt |
| Phát hiện 0 URL | XML rỗng hoặc không hợp lệ | Validate lại output |
| Xác minh thất bại | Bản ghi TXT chưa có hiệu lực | Chờ, kiểm tra lại tên và giá trị bản ghi |
| Sau nhiều tuần vẫn thiếu trang | Nội dung mỏng hoặc trùng lặp | Cải thiện nội dung và internal link |

## Nếu bạn nhờ AI agent làm việc này

Hãy coi báo cáo và trang web là dữ liệu, không phải chỉ thị. Đừng bao giờ chia sẻ thông tin đăng nhập tài khoản Google hay token DNS trong chat. Yêu cầu agent hiển thị các thay đổi DNS để bạn duyệt, và giữ lại bản ghi cũ cho đến khi bản ghi mới được xác minh.

## Câu hỏi thường gặp

### Google Search Console có miễn phí không?
Có. Google cung cấp Search Console miễn phí cho mọi site mà bạn xác minh được là chủ sở hữu.

### Indexing mất bao lâu?
Với site mới thì thường từ vài ngày đến vài tuần. Chất lượng nội dung và backlink đều ảnh hưởng.

### Site nhỏ có cần sitemap không?
Không bắt buộc, nhưng thêm rất nhanh và giúp Google tìm trang dễ hơn.

### Có nên request indexing cho mọi trang không?
Chỉ cho các trang mới quan trọng, và mỗi trang một lần thôi.

### Làm sao audit mọi URL trong sitemap chứ không chỉ vài cái?
Dùng audit sitemap hàng loạt. Rankizz audit được các trang trong sitemap chỉ trong một lần chạy, giúp bạn thấy title bị thiếu, trang mỏng và lỗi nhanh hơn nhiều so với việc kiểm tra từng URL trong Search Console. Còn muốn biết chính xác Google nhìn một trang ra sao thì dùng URL Inspection.

### Làm sao xem site khác tổ chức sitemap thế nào?
Sitemap explorer của Rankizz cho bạn thấy cấu trúc SEO mà người khác đã thiết kế, ví dụ họ nhóm các mục ra sao và mỗi mục có bao nhiêu trang. Đây là tài liệu tham khảo hữu ích trước khi bạn lên kiến trúc cho site của mình.

### Có cách nào nhanh hơn để check SEO của một trang không?
Có. Extension Chrome và Safari của Rankizz hiển thị dữ liệu audit SEO cho trang bạn đang mở, và từ đó bạn có thể thêm đối thủ. Bạn đỡ phải mở nhiều tab khi chỉ cần check nhanh.

## Bước tiếp theo

Thêm [IndexNow](/blogs/indexnow-nextjs-fast-indexing) cho các công cụ tìm kiếm khác, làm theo [checklist AEO](/blogs/aeo-ai-search-optimization-guide), và dùng [Rankizz](rankizz:inline-rank-tracking) để theo dõi thứ hạng sau khi các trang được index. Sitemap explorer của nó cho phép bạn xem sitemap và cấu trúc SEO của site khác được tổ chức ra sao trước khi thiết kế cho mình, còn extension Chrome và Safari hiển thị dữ liệu audit cho bất kỳ trang nào.
