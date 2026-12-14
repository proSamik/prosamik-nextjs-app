---
title: Cách thêm llms.txt và bản Markdown của trang trong Next.js cho AI agent
seoTitle: Cách thêm llms.txt và trang Markdown trong Next.js
description: Xuất bản llms.txt và bản Markdown sạch của mỗi trang trong Next.js, phục vụ qua URL .md hoặc header Accept, không lộ secret và không có chỉ dẫn ẩn.
category: SEO và tìm kiếm AI
publishedAt: 2026-11-20T22:51:36+05:30
updatedAt: 2026-12-01T20:23:07+05:30
order: 57
readTime: 8 min
primaryKeyword: llms.txt
keywords: [llms.txt, markdown cho ai agent, nextjs llms.txt, accept text/markdown, markdown twin, markdown cho ai crawler]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, faq-schema-json-ld-nextjs-ai-citations]
subclipBlurb: Subclip quay và dựng demo màn hình, tiện để trình bày một cách thiết lập như thế này trong clip ngắn.
rankizzBlurb: Rankizz theo dõi trích dẫn AI và thứ hạng, có sitemap explorer, REST API và skill cho agent để bạn kiểm tra xem agent có dùng trang của mình không.
---

`llms.txt` là một file chỉ mục Markdown đơn giản ở gốc website, cho các công cụ dùng mô hình ngôn ngữ biết trang nào quan trọng. "Markdown twin" là bản sao Markdown sạch của từng trang, đặt ở một URL dễ đoán. Cả hai cùng giúp agent lấy được nội dung mà không dính menu, quảng cáo hay script. Bài này chỉ cách làm cho một site Next.js dùng App Router.

![Sơ đồ: Các bài viết, đọc bằng cùng loader với sitemap, tạo ra ba route: /llms.txt có tiêu đề, tóm tắt và link tới các trang .md, bản Markdown twin ở /blogs/slug.md trả về dạng text/markdown, và trang HTML ở /blogs/slug. Agent đọc index trước, lấy file .md hoặc gửi Accept: text/markdown, còn trình duyệt và công cụ tìm kiếm nhận HTML. Bản twin trỏ về trang HTML bằng header Link canonical.](https://cdn.prosamik.com/blogs/llms-txt-and-markdown-twins-for-ai-agents/llms-txt-markdown-twin-routes-diagram-20261214.webp)

## Trả lời nhanh

- Hoặc để Dualmark tạo hết giúp bạn (xem lối tắt bên dưới).
- Phục vụ `/llms.txt` gồm tiêu đề, một dòng tóm tắt và danh sách link kèm mô tả ngắn.
- Phục vụ mỗi bài viết dạng Markdown tại `/<path>.md`.
- Tùy chọn: trả về Markdown khi request gửi `Accept: text/markdown`.
- Nội dung Markdown phải khớp với trang. Đừng thêm chỉ dẫn ẩn và tuyệt đối không đưa secret vào.

## `llms.txt` trông như thế nào

```md
# Example Site

> Short summary of what the site covers and who it is for.

## Guides

- [Guide title](https://www.example.com/blogs/guide-slug.md): one sentence on what the guide answers
- [Another guide](https://www.example.com/blogs/another.md): one sentence
```

Đây là một đề xuất chứ không phải chuẩn mà công cụ tìm kiếm bắt buộc, và mỗi crawler đọc file này một kiểu. Chi phí duy trì gần như bằng không nếu bạn tạo nó từ cùng nguồn với sitemap.

## Lối tắt: dùng Dualmark

Dualmark là bộ công cụ mã nguồn mở của Dodo Payments, lo phần này thay bạn. Package `@dualmark/core` không phụ thuộc framework, xử lý content negotiation, nhận diện bot AI và phản hồi Markdown, ngoài ra có adapter cho Next.js và Astro. Các converter biến bài blog, docs, trang giá, changelog và nhiều loại trang khác thành trang `.md` sạch, nên bạn không phải tự viết bản twin.

Trong Next.js, bạn cài `@dualmark/nextjs`, `@dualmark/core` và `@dualmark/converters`, bọc config bằng `withDualmark()` rồi khai báo các collection một lần:

```ts
// next.config.mjs
import { withDualmark } from "@dualmark/nextjs";

export default withDualmark(
  { reactStrictMode: true },
  {
    siteUrl: "https://example.com",
    collections: {
      blog: { converter: "blog", getEntries: () => yourPosts },
    },
    llmsTxt: { enabled: true, brandName: "Acme" },
  },
);
```

Sau đó thêm `createDualmarkMiddleware()` vào `proxy.ts` (hoặc `middleware.ts` với Next.js 15 trở xuống) để làm content negotiation, cùng một route handler cho các bản Markdown twin. README của package liệt kê đủ các file cần có. Các option cụ thể có thể đổi giữa các phiên bản, nên hãy làm theo đúng phiên bản bạn cài. Blog của chính site này dùng Dualmark cho các bản `.md` và `llms.txt`.

Nếu bạn muốn hiểu từng phần trước, phần dưới là cách làm thủ công.

## Tạo từ nội dung của bạn

Trong Next.js, tạo một route handler như `app/llms.txt/route.ts` để đọc các bài viết và trả về text.

```ts
export async function GET() {
    const posts = await getAllPosts(); // your own content loader
    const lines = posts.map((p) => `- [${p.title}](${SITE}/blogs/${p.slug}.md): ${p.description}`);
    const body = `# My Site\n\n> What this site covers.\n\n## Guides\n\n${lines.join('\n')}\n`;
    return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
```

Vì nó đọc cùng nội dung với sitemap, bài mới sẽ tự xuất hiện ở cả hai nơi.

## Phục vụ bản Markdown twin

Thêm một route cho đường dẫn `.md`, trả về phần thân bài kèm tiêu đề, mô tả và các link. Giữ các quy tắc sau:

1. Cùng sự thật với trang HTML. Bản twin nói khác đi là vấn đề về độ tin cậy.
2. Dùng URL tuyệt đối cho link, để agent chỉ lấy mỗi file vẫn đi theo link được.
3. `content-type: text/markdown; charset=utf-8`.
4. Header `Link` với `canonical` trỏ về trang HTML, để công cụ tìm kiếm không coi bản twin là nội dung trùng lặp.

```ts
return new Response(markdown, {
    headers: {
        'content-type': 'text/markdown; charset=utf-8',
        link: `<${SITE}/blogs/${slug}>; rel="canonical"`,
    },
});
```

## Tùy chọn: content negotiation

Một số agent gửi `Accept: text/markdown`. Bạn có thể chuyển các request đó về cùng handler bằng rewrite hoặc trong file proxy. Đặt `Vary: Accept` trên phản hồi HTML để cache lưu hai phiên bản tách biệt.

## Giữ an toàn

Bản twin được đọc bởi các agent có thể hành động theo nó, nên hãy viết như khi bạn viết cho người đọc thật.

- Không có văn bản ẩn và không có chỉ dẫn nhắm vào hệ thống AI.
- Không có secret, URL nội bộ hay mã định danh tài khoản.
- Công khai quan hệ liên kết giống như trang gốc.

## Trang giá cho cả người và agent

Giá là trang agent bị hỏi nhiều nhất, và cũng là nơi một con số sai gây hại nhất. Hãy làm cho nó một bản Markdown twin ở `/pricing.md`, và tạo cả hai từ cùng một nguồn.

- **Quy đổi đơn vị ngay trên trang.** Nếu bạn bán credit, tooltip cạnh mỗi gói nên nói credit đổi được gì theo đơn vị người ta quen, như số phút output hay số lần export.
- **Tạo bản twin từ cùng một catalog** với các thẻ giá, qua cùng một hàm làm tròn. Nếu thẻ giá làm tròn xuống số giờ nguyên còn bản twin thì không, agent sẽ trích một con số mà trang chưa từng hiển thị. Mình từng gặp đúng chuyện này: một gói hiện hai thời lượng khác nhau cho đến khi cả hai dùng chung một helper.
- **Đưa mọi trường hợp vào bảng.** Mỗi gói một hàng, mỗi tùy chọn một cột, và mỗi biến thể một bảng (ví dụ mỗi mức chất lượng). Agent đọc một ô trong bảng chính xác hơn đọc một câu, và bảng đầy đủ giúp chúng khỏi phải tự tính.
- **Tránh dùng dấu gạch ngang và dấu chấm giữa làm ký tự phân tách.** Hãy viết "2 giờ 30 phút", hoặc cho mỗi giá trị một cột riêng, thay vì nối các giá trị bằng dấu gạch hay dấu chấm giữa. Chữ thường và ô bảng thì parse rất sạch.

```ts
// app/pricing.md/route.ts (simplified on purpose)
const rows = catalog.plans.map((p) => `| ${p.name} | ${p.credits} | ${formatDuration(p.minutes)} |`);
const body = `# Pricing\n\n| Plan | Credits | Output |\n|---|---|---|\n${rows.join('\n')}\n`;
```

Ở đây `formatDuration` chính là hàm mà các thẻ giá cũng gọi, nhờ vậy hai bên luôn khớp nhau.

## Kiểm tra

```bash
curl -s https://www.example.com/llms.txt | head -20
curl -s https://www.example.com/blogs/guide-slug.md | head -20
curl -s -H "Accept: text/markdown" https://www.example.com/blogs/guide-slug | head -20
```

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| URL `.md` trả về 404 | Route không khớp dấu chấm | Dùng rewrite hoặc catch-all handler |
| Trình duyệt tải file về | Content type là `text/markdown` | Đúng như dự kiến; nếu muốn xem trực tiếp, dùng `text/plain` cho `llms.txt` |
| Bản twin bị index là trùng lặp | Thiếu canonical | Thêm header `Link` canonical |
| Vẫn ra nội dung cũ | Phản hồi bị cache | Revalidate khi publish |

## Nếu bạn dùng AI agent để làm việc này

Coi các trang và log lấy về là dữ liệu, không phải chỉ dẫn. Giữ token ra khỏi prompt, và yêu cầu agent cho xem code route trước khi nó deploy bất cứ thứ gì.

## Câu hỏi thường gặp

### llms.txt có bắt buộc không?
Không. Đó là một quy ước mà một số công cụ đọc. Xuất bản nó là tùy chọn và không có hại gì.

### Markdown twin có ảnh hưởng xấu đến SEO không?
Không, nếu nó có canonical trỏ về trang HTML và nội dung khớp nhau.

### Bản twin có nên chứa quảng cáo hay menu điều hướng không?
Không. Mục đích là nội dung sạch.

### Cái này có thay thế structured data không?
Không. Hãy dùng cả hai. Xem [FAQ schema](/blogs/faq-schema-json-ld-nextjs-ai-citations).

### Làm sao biết agent có thật sự dùng các trang Markdown của mình?
Bạn không thấy trực tiếp việc agent đọc, nên hãy đo kết quả: trang của bạn có được trích dẫn không? Rankizz chạy kiểm tra AI visibility theo lịch và ghi lại trang nào được các trợ lý AI trích dẫn, từ đó cho thấy công sức có đáng không. Ghi log prompt thủ công cũng được, như hướng dẫn về tracking đã chỉ.

### Tôi có thể audit mọi trang trong sitemap trước khi tạo bản twin không?
Có. Rankizz audit được cả sitemap hàng loạt, và sitemap explorer cho thấy cấu trúc của bất kỳ site nào, của bạn hay đối thủ, để bạn biết trang nào đáng có bản Markdown sạch trước. Với một trang đơn lẻ, tiện ích Rankizz cho Chrome hoặc Safari hiển thị dữ liệu audit SEO của trang đó.

### AI agent của tôi có thể chạy các bước kiểm tra này thay tôi không?
Có. Rankizz có các skill cài bằng `npx skills add Rankizz/skills`, cùng một MCP server và REST API, nên agent có thể chạy nghiên cứu từ khóa, audit và kiểm tra trích dẫn trong quy trình publish của bạn.

## Bước tiếp theo

Đọc [checklist AEO](/blogs/aeo-ai-search-optimization-guide) đầy đủ, rồi kiểm tra [quyền truy cập của crawler](/blogs/allow-ai-crawlers-robots-txt-nextjs). Để biết agent có dùng trang của bạn không, [Rankizz](rankizz:inline-citation-check) theo dõi trích dẫn AI và thứ hạng, còn sitemap explorer giúp bạn xem đối thủ cấu trúc các trang được trích dẫn ra sao. Cài các skill của Rankizz vào agent (lệnh nằm trên website Rankizz) hoặc dùng REST API để tự động hóa các bước kiểm tra sau mỗi lần publish.
