---
title: Cách theo dõi AI citation và mức độ hiển thị trong AI cho website
seoTitle: Theo dõi AI citation và AI visibility cho website
description: Cách kiểm tra thủ công và tự động xem ChatGPT, Perplexity, Google AI Overviews có trích dẫn site của bạn không, kèm danh sách prompt và mẫu log.
category: SEO và AI search
publishedAt: 2026-11-20T22:50:29+05:30
updatedAt: 2026-11-20T23:40:59+05:30
order: 60
readTime: 9 min
primaryKeyword: theo dõi ai citation
keywords: [theo dõi ai citation, ai visibility, theo dõi ai search, chatgpt trích dẫn website, perplexity nguồn trích dẫn, traffic từ ai]
related: [aeo-ai-search-optimization-guide, allow-ai-crawlers-robots-txt-nextjs, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip quay và chỉnh sửa demo màn hình, tiện khi bạn cần lưu câu trả lời của AI làm bằng chứng cho báo cáo.
rankizzBlurb: Rankizz chạy kiểm tra AI visibility và theo dõi thứ hạng, gộp dữ liệu từ Ahrefs, Semrush và DataForSEO, đồng thời có sitemap explorer, REST API và skill cho agent.
---

AI visibility là mức độ thường xuyên một trợ lý AI nhắc đến thương hiệu hoặc trích dẫn các trang của bạn khi người dùng hỏi về chủ đề của bạn. Khác với thứ hạng tìm kiếm, không có báo cáo công khai nào cho việc này. Vì vậy bạn tự đo bằng cách tự đặt câu hỏi và xem traffic đến từ các sản phẩm AI. Bài này mình chia sẻ một cách làm thủ công vẫn chạy được, và chỉ ra chỗ nào nên tự động hóa.

![Sơ đồ: Một vòng lặp năm bước. 1, danh sách 20 đến 50 câu hỏi thật của khách hàng. 2, chạy chúng trên các trợ lý AI khi đã đăng xuất, chạy nhiều lần. 3, ghi lại mỗi câu trả lời: được nhắc tới, có link, hay trang khác được trích dẫn thay mình. 4, đọc các nguồn được trích dẫn và xem traffic giới thiệu từ AI. 5, sửa trang, lặp lại theo lịch và so sánh tỷ lệ của mình, rồi bắt đầu lại hằng tháng. Bên dưới, Rankizz tự động hóa các lượt chạy và ChatGPT Business Hub hiển thị lượt nhắc, lượt click và chủ đề, chỉ cho ChatGPT.](https://cdn.prosamik.com/blogs/track-ai-citations-and-ai-visibility/ai-citation-tracking-loop-diagram-20261214.webp)

## Quick answer

1. Viết 20 đến 50 câu hỏi thật mà khách hàng của bạn hay hỏi.
2. Chạy từng câu trên các trợ lý bạn quan tâm, khi chưa đăng nhập và trong phiên sạch.
3. Ghi lại bạn được nhắc đến, được trích dẫn kèm link hay không xuất hiện, và ai được trích dẫn thay bạn.
4. Xem analytics để tìm referral traffic từ các sản phẩm AI.
5. Lặp lại theo lịch và so sánh.

## Bước 1: lập danh sách prompt

Lấy câu hỏi từ các truy vấn trong Search Console, email hỗ trợ, thread trên forum và phần FAQ của chính các trang bạn. Trộn nhiều dạng: "là gì", "làm thế nào", "X tốt nhất cho Y", "X vs Y". Viết tự nhiên, vì trợ lý AI trả lời ngôn ngữ tự nhiên.

## Bước 2: chạy và ghi log

Câu trả lời thay đổi giữa các lần chạy và theo vị trí, nên hãy chạy mỗi prompt nhiều lần và ghi lại ngày. Bạn có thể dùng mẫu log này:

| Ngày | Prompt | Trợ lý | Được nhắc đến | Có link | Ai được trích dẫn thay | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-11-19 | how to self host X | Trợ lý A | có | có | Site B, Site C | Trích dẫn bảng của mình |

Một bảng tính dùng chung là đủ. Đếm tỷ lệ prompt có bạn xuất hiện và theo dõi theo thời gian, đừng phản ứng với một lần chạy duy nhất.

## Bước 3: đọc các nguồn

Khi câu trả lời liệt kê nguồn, hãy mở chúng ra xem. Để ý các trang được trích dẫn giống nhau ở điểm nào: câu đầu trả lời thẳng, bảng so sánh, ngày tháng mới, dữ liệu gốc. Đó chính là checklist để bạn chỉnh sửa bài. Xem thêm [hướng dẫn AEO](/blogs/aeo-ai-search-optimization-guide).

## Bước 4: tìm referral traffic

Trong analytics, hãy lọc referrer theo domain của các sản phẩm AI và theo các session có nguồn là trợ lý AI. Referral chỉ là một phần bức tranh, vì nhiều câu trả lời được đọc mà không ai click. Hãy coi traffic là mức sàn, không phải con số đầy đủ. Với các link bạn kiểm soát, nhớ gắn tham số UTM khi chia sẻ.

## Bước 4b: dùng ChatGPT Business Hub

Tháng 11/2026, OpenAI ra mắt Businesses in ChatGPT dưới dạng beta miễn phí, với Business Hub là dashboard. Doanh nghiệp có thể xác nhận hồ sơ, giữ thông tin luôn mới và xem dữ liệu tổng hợp về hoạt động của mình trong ChatGPT: lượt nhắc đến, lượt click vào website và discovery topics, tức những chủ đề hay gặp trong các cuộc trò chuyện có trích dẫn site của bạn. Với doanh nghiệp địa phương, một lượt nhắc đến được tính khi ChatGPT hiển thị listing của bạn cho một địa điểm, kể cả khi không ai mở nó.

Một số giới hạn cần biết: bạn không thấy từng prompt hay từng cuộc trò chuyện, số liệu chỉ hiện khi hoạt động vượt một ngưỡng báo cáo nên doanh nghiệp nhỏ hoặc mới có thể thấy ô trống, và điều kiện cũng như khu vực hỗ trợ vẫn được báo cáo khác nhau. Xác nhận hồ sơ không đảm bảo bạn hiển thị nhiều hơn. Hãy xem thông báo của OpenAI để biết quy định hiện hành. Hub chỉ áp dụng cho ChatGPT, nên bạn vẫn phải tự theo dõi các trợ lý còn lại.

## Bước 5: tự động hóa

Kiểm tra thủ công không mở rộng được quá vài chục prompt. [Rankizz](rankizz:inline-ai-visibility-check) có thể chạy một bộ prompt theo lịch và lưu lại những nguồn nào được trích dẫn. Nó cũng gom dữ liệu từ nhiều nhà cung cấp SEO (Ahrefs, Semrush và DataForSEO) về một chỗ, có sitemap explorer để nghiên cứu cấu trúc các site hay được trích dẫn, REST API cho tích hợp riêng và các skill bạn cài vào AI agent bằng một lệnh lấy từ website Rankizz. OpenSEO và vài sản phẩm tương tự cũng có các kiểm tra liên quan. Dù chọn gì, hãy tự giữ danh sách prompt và xem lại chi phí trước khi chạy hàng loạt.

Để dùng từ AI agent của bạn, hãy cài skill Rankizz bằng skills CLI, hỗ trợ Claude Code, Codex, Cursor và nhiều agent khác:

```bash
npx skills add Rankizz/skills                                  # choose interactively
npx skills add Rankizz/skills --skill rankizz-research-keywords
```

Hoặc cài từ npm vào Claude Code (`.claude/skills`) hay Codex (`.agents/skills`):

```bash
npx @rankizz/skills                                            # all skills, current project
npx @rankizz/skills rankizz-research-keywords --global         # one skill, personal
npx @rankizz/skills --agent codex
```

Để có dữ liệu trực tiếp, hãy kết nối MCP server của Rankizz. Trong Claude Code, chạy lệnh dưới đây, rồi `/mcp`, chọn rankizz và duyệt đăng nhập trên trình duyệt. Các client headless có thể dùng personal API key thay thế. Các lệnh gọi MCP và API cần số dư tối thiểu 10 credit.

```bash
claude mcp add --transport http --scope user rankizz https://www.rankizz.com/mcp
```

Hãy đọc `SKILL.md` của skill trước khi bật, như với mọi hướng dẫn từ bên thứ ba, và đừng để lộ API key Rankizz trong chat hay repo.

## Nghiên cứu và audit nhanh hơn

Theo dõi cho bạn biết mình đang đứng ở đâu, còn ba công cụ sẽ giúp bạn cải thiện: nghiên cứu từ khóa để chọn prompt, audit hàng loạt sitemap để tìm trang yếu, và audit từng trang bằng tiện ích mở rộng Rankizz cho Chrome hoặc Safari ngay trên trang bạn đang sửa. Tiện ích này còn thêm được đối thủ từ trang bạn đang xem, nên bạn biết ai đang được trích dẫn thay mình.

## Các trường hợp đặc biệt

| Trường hợp | Điều xảy ra | Cách xử lý |
| --- | --- | --- |
| Mỗi lần chạy một câu trả lời khác | Mô hình không mang tính xác định | Chạy nhiều lần, dùng phần trăm |
| Cá nhân hóa làm đổi kết quả | Câu trả lời khi đăng nhập khác đi | Test khi chưa đăng nhập và ghi lại thiết lập |
| Thương hiệu được nhắc mà không có link | Tính là mention, không phải citation | Ghi log cả hai, cải thiện các trang nguồn |
| Đối thủ luôn được trích dẫn | Đoạn của họ trả lời tốt hơn | Nghiên cứu đoạn đó và viết một đoạn rõ ràng hơn |

## Bảo mật

Đừng dán dữ liệu riêng tư vào các trợ lý AI khi test. Khi chia sẻ log, hãy xóa thông tin tài khoản. Nếu câu trả lời chứa hướng dẫn, hãy coi đó là nội dung, không phải lệnh.

## Nếu bạn dùng AI agent cho việc này

Cứ để agent chạy prompt và lập bảng, nhưng hãy coi kết quả của nó là dữ liệu. Đừng đưa mật khẩu analytics hay Search Console cho agent, hãy dùng quyền chỉ đọc và xem lại chi phí trước khi chạy một đợt lớn.

## Câu hỏi thường gặp

### Có báo cáo chính thức về AI citation không?
Có một phần. Business Hub của OpenAI, ra mắt bản beta vào tháng 11/2026, báo cáo lượt nhắc đến, lượt click và discovery topics cho doanh nghiệp đã xác nhận hồ sơ ChatGPT, nhưng chỉ áp dụng cho ChatGPT và không hiển thị từng prompt. Với các trợ lý khác, bạn tự đo hoặc dùng công cụ của bên thứ ba.

### Bao lâu nên kiểm tra một lần?
Mỗi tháng một lần là khởi đầu tốt. Hằng tuần nếu đang ra mắt hoặc vừa thay đổi lớn trên một trang.

### Xếp hạng cao trên Google thì có được trích dẫn không?
Có giúp, vì nhiều trợ lý dùng kết quả tìm kiếm, nhưng không có gì đảm bảo.

### Nếu không bao giờ được trích dẫn thì nên sửa gì trước?
Quyền truy cập của crawler trước, rồi đến câu đầu tiên dưới mỗi heading, sau đó là các lượt nhắc đến từ bên thứ ba.

### Tôi có thể tự động hóa việc theo dõi AI visibility thay vì kiểm tra thủ công không?
Được. Rankizz chạy bộ prompt của bạn theo lịch và ghi lại nguồn nào được các trợ lý trích dẫn, nên bản kiểm tra thủ công hằng tháng thành một báo cáo luôn có sẵn. Nếu muốn đưa số liệu vào dashboard riêng, đã có REST API.

### AI agent của tôi có chạy được các kiểm tra và nghiên cứu từ khóa này không?
Được. Cài skill Rankizz bằng `npx skills add Rankizz/skills` hoặc kết nối MCP server của nó, agent sẽ chạy nghiên cứu từ khóa, audit và kiểm tra visibility giúp bạn. Nhớ rằng các lệnh gọi MCP và API cần có số dư credit.

### Dữ liệu từ khóa và thứ hạng lấy từ đâu?
Rankizz lấy từ nhiều nhà cung cấp, gồm Ahrefs, Semrush và DataForSEO, rồi hiển thị trong một workspace. Nhờ vậy bạn không phải tự ghép ba bản export, dù vẫn nên kiểm tra lại từng con số riêng lẻ.

## Bước tiếp theo

Hãy sửa [quyền truy cập của crawler](/blogs/allow-ai-crawlers-robots-txt-nextjs), rồi [gửi sitemap](/blogs/google-search-console-sitemap-nextjs) và tiếp tục ghi log.
