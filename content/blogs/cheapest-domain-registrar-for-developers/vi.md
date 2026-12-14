---
title: Nhà đăng ký tên miền rẻ nhất cho developer: Spaceship, Cloudflare, Porkbun, Namecheap
seoTitle: Nhà đăng ký tên miền rẻ nhất: Spaceship vs Cloudflare
description: Xếp hạng nhà đăng ký tên miền cho developer: Spaceship, Cloudflare, Porkbun, Namecheap. So sánh giá gia hạn, WHOIS privacy, DNS và cách chuyển tên miền.
category: Triển khai
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: nhà đăng ký tên miền rẻ nhất
keywords: [nhà đăng ký tên miền rẻ nhất, spaceship domains, chuyển tên miền, domain registrar cho developer, cloudflare registrar, porkbun vs namecheap, giá gia hạn tên miền]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại màn hình thanh toán và DNS của nhà đăng ký thành một video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài so sánh của bạn, hữu ích với bài so sánh giá và nhà đăng ký hay thay đổi.
---

Nhà đăng ký tên miền rẻ nhất là nơi có tổng chi phí thấp nhất sau vài năm, chứ không phải nơi có giá năm đầu thấp nhất. Giá đăng ký, gia hạn, chuyển, WHOIS privacy và DNS có thể tính khác nhau, và giá khuyến mãi lúc đầu thường tăng khi gia hạn. Bài này chỉ bạn cách so sánh, đưa ra bảng xếp hạng riêng của mình cho Spaceship, Cloudflare, Porkbun và Namecheap, và nói về cách mỗi bên xử lý việc chuyển tên miền.

Mình không nêu giá hiện tại. Giá khác nhau theo từng đuôi tên miền và đổi liên tục, nên tính đến tháng 11/2026 bạn hãy xem trang giá của từng nhà đăng ký cho đúng đuôi bạn muốn. Thứ mình đã kiểm tra là cách mỗi bên cấu trúc giá.

![Sơ đồ: trước hết so sánh giá gia hạn cho đúng TLD của bạn, cộng năm đầu, các lần gia hạn và WHOIS privacy trong số năm bạn giữ domain. Sau đó chọn Cloudflare nếu DNS đã ở Cloudflare và bạn muốn giá gốc, Porkbun nếu muốn privacy và DNS miễn phí cùng một năm gia hạn khi transfer, hoặc Namecheap nếu domain của bạn đã ở đó. Dù chọn bên nào, nameserver vẫn trỏ về Cloudflare.](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## Trả lời nhanh

Thứ hạng của mình với tư cách developer là #1 Spaceship, #2 Cloudflare, #3 Porkbun, #4 Namecheap. Đây là xếp hạng cá nhân, không phải benchmark về giá. Cloudflare đứng cao vì DNS, nameserver và R2, chứ không phải vì lúc nào đăng ký ở đó cũng rẻ nhất. Có một quy tắc quan trọng hơn bảng xếp hạng: nhà đăng ký và nơi host DNS có thể khác nhau, nên bạn cứ mua ở đâu cũng được rồi trỏ nameserver về Cloudflare.

Quy tắc về giá: hãy so sánh giá gia hạn của đúng đuôi tên miền bạn cần ở Cloudflare Registrar, Porkbun và Namecheap. Cloudflare nói họ bán tên miền theo giá gốc, không cộng thêm phí. Porkbun nói giá đã gồm phí ICANN và WHOIS privacy miễn phí. Chọn nơi có giá gia hạn thấp nhất đã gồm privacy, và ưu tiên nhà đăng ký có DNS mà bạn thật sự dùng với host của mình.

## Xếp hạng của mình và lý do

| Hạng | Nhà đăng ký | Vì sao đứng ở đó |
| --- | --- | --- |
| 1 | Spaceship | Lựa chọn đầu tiên của mình. Mình không tải được trang giá và trang chuyển tên miền của Spaceship cho bài này (trang báo lỗi), nên không nêu giá hay phí ở đây. Bạn xem trang giá cho đúng đuôi của mình nhé. |
| 2 | Cloudflare | Đăng ký theo giá gốc theo tài liệu của họ, WHOIS được ẩn mặc định, còn DNS và nameserver là phần mạnh nhất trong những thứ mình dùng. Dùng R2 thì cũng cần tài khoản Cloudflare rồi. |
| 3 | Porkbun | Theo trang của họ, WHOIS privacy và quản lý DNS đều miễn phí, chuyển tên miền về đã gồm một năm gia hạn. |
| 4 | Namecheap | Ổn nếu bạn đã có tên miền ở đó, nhưng mình không kiểm chứng được giá hiện tại, nên xếp cuối theo những gì mình chứng minh được. |

Đây là xếp hạng theo trải nghiệm và sở thích của mình. Tính đến tháng 11/2026, giá mới là thứ quyết định cuối cùng cho từng đuôi tên miền, nên bạn hãy xem từng trang giá.

## Mua ở đâu cũng được, dùng Cloudflare cho DNS

Quản lý DNS và nameserver của Cloudflare là phần mạnh nhất trong cả bộ. Sau khi mua tên miền ở bất kỳ nhà đăng ký nào, bạn thêm tên miền vào Cloudflare, rồi đổi nameserver ở nhà đăng ký thành hai nameserver Cloudflare cấp cho bạn. Bạn được quản lý DNS miễn phí ở đó dù tên miền đăng ký ở đâu. Tài liệu chuyển tên miền của Cloudflare cũng mô tả bước đầu giống vậy: tên miền phải hiện trạng thái Active trong Cloudflare sau khi bạn đổi nameserver.

Dù sao bạn cũng cần tài khoản Cloudflare nếu dùng bucket R2, như trong [Next.js với Cloudflare R2 làm CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Nên cách làm thực tế là: đăng ký ở nơi rẻ nhất cho đuôi tên miền của bạn, để DNS ở Cloudflare, và chỉ giữ nhà đăng ký cho việc gia hạn và chuyển đi.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Mục tiêu | Một tên miền cho app Next.js tự host, ví dụ `app.example.com` |
| So sánh | Cloudflare Registrar, Porkbun, Namecheap |
| Nguồn | Tài liệu công khai và trang sản phẩm của từng nhà đăng ký |
| Không đề cập | Giá hiện tại theo từng TLD, vì giá hay đổi |

## Nên so sánh những gì

| Khoản chi phí | Vì sao quan trọng |
| --- | --- |
| Giá năm đầu | Thường được giảm giá, không phải chi phí lâu dài |
| Giá gia hạn | Khoản bạn trả mỗi năm sau năm đầu |
| Giá chuyển về | Nhiều nhà đăng ký gộp sẵn một năm gia hạn |
| WHOIS privacy | Có nơi miễn phí, có nơi là dịch vụ mua thêm |
| DNS | DNS miễn phí do bạn kiểm soát, có API nếu bạn tự động hóa |
| Lock-in | Sau này rời đi dễ hay khó |

Hãy nhân giá gia hạn với số năm bạn định giữ tên miền. Tên miền giữ năm năm sẽ tốn một lần giá năm đầu cộng bốn lần gia hạn.

## Cloudflare Registrar

Tài liệu Registrar của Cloudflare nói tên miền được mua và gia hạn "at cost, without markup fees", tức là bạn trả đúng số tiền registry và ICANN thu. Họ cũng nói việc gia hạn tính theo giá niêm yết của registry, tên miền tự động gia hạn theo mặc định, và thông tin WHOIS được ẩn mặc định.

Điểm vướng theo tài liệu chuyển tên miền của Cloudflare: để đăng ký ở Cloudflare bạn phải dùng Cloudflare làm DNS đầy đủ, vì không thể dùng nhà cung cấp DNS khác khi tên miền đang đăng ký ở đó. Nếu DNS của bạn đã ở Cloudflare thì không sao. Còn nếu bạn muốn để DNS chỗ khác thì đây là hạn chế. Mình không kiểm chứng được danh sách đuôi tên miền được hỗ trợ từ các trang đã tải, nên bạn hãy tự xem đuôi của mình có được hỗ trợ không.

## Porkbun

Trang của Porkbun nói giá đăng ký và gia hạn tính theo năm cho tên miền không phải premium, giá tính bằng USD và đã gồm phí ICANN cùng các phí khác, và phần lớn các lượt chuyển về đã gồm gia hạn một năm. Họ nêu rõ WHOIS privacy miễn phí với mọi tên miền, cùng với chứng chỉ Let's Encrypt miễn phí cho các tên miền được hỗ trợ, URL forwarding, tối đa 20 email forward và quản lý DNS miễn phí.

Cứu tên miền thì tốn tiền: theo trang của Porkbun, khôi phục tên miền qua Redemption Grace Period bị tính phí khôi phục 200 USD cộng thêm vào giá gia hạn. Đừng để tên miền hết hạn.

## Namecheap

Tài liệu chuyển tên miền đi của Namecheap, thứ mình đã tải được, nói cách rời đi: mở khóa tên miền và lấy Auth Code ở mục Transfer Out. Mình không tải trang giá của Namecheap nên không nêu điều khoản gia hạn hay privacy của họ. Hãy xem trang giá hiện tại cho đuôi của bạn trước khi so sánh. Nếu bạn đã có tên miền ở đó, chi phí rời đi được nói trong [hướng dẫn chuyển tên miền](/blogs/transfer-domain-namecheap-to-another-registrar).

## Bảng quyết định

| Câu hỏi | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| Mô hình giá họ nêu | Giá gốc, không cộng thêm | Giá theo năm đã gồm phí ICANN | Xem trang giá |
| WHOIS privacy | Ẩn mặc định | Miễn phí với mọi tên miền | Xem trang giá |
| Chuyển về | Thêm một năm với phần lớn gTLD | Phần lớn lượt chuyển đã gồm gia hạn một năm | Xem trang giá |
| Yêu cầu về DNS | Phải dùng DNS của Cloudflare | Quản lý DNS miễn phí, chạy trên Cloudflare | Xem trang giá |
| Giới hạn đáng chú ý | Danh sách TLD hỗ trợ chưa kiểm chứng ở đây | Phí khôi phục 200 USD sau khi hết hạn | Chưa kiểm chứng ở đây |

## Chọn Cloudflare nếu

- DNS của bạn đã ở Cloudflare, hoặc bạn muốn để ở đó (và dù sao cũng cần Cloudflare cho R2).
- Bạn muốn trả giá registry không cộng thêm phí và đuôi tên miền của bạn được hỗ trợ.
- Bạn muốn gom nhà đăng ký và DNS vào một tài khoản.

## Chọn Porkbun nếu

- Bạn muốn privacy và DNS miễn phí ngay trong một tài khoản chỉ để đăng ký tên miền.
- Bạn muốn lượt chuyển về đã gồm một năm gia hạn.
- Bạn muốn có sẵn email forward và URL forwarding.

## Chọn Namecheap nếu

- Bạn đã có tên miền ở đó và giá gia hạn cho đuôi của bạn cạnh tranh.
- Bạn thích giữ mọi thứ ở một chỗ. Hãy kiểm tra giá hiện tại trước.

## Cách tính chi phí cụ thể

Dùng một bảng nhỏ tự điền, với số liệu từ trang giá của từng nhà đăng ký cho đúng đuôi tên miền bạn muốn.

| Dòng | Nhà đăng ký A | Nhà đăng ký B | Nhà đăng ký C |
| --- | --- | --- | --- |
| Đăng ký năm 1 | | | |
| Gia hạn mỗi năm | | | |
| WHOIS privacy mỗi năm | | | |
| Số năm bạn sẽ giữ | 5 | 5 | 5 |
| Tổng | năm 1 + 4 lần gia hạn + privacy | tương tự | tương tự |

Hãy kiểm tra xem lúc thanh toán có cộng thuế không, và giá có đúng loại tiền bạn trả không. Nhà đăng ký trông rẻ theo USD có thể đắt hơn khi cộng VAT hoặc phí thẻ. Nếu bạn có nhiều tên miền, hãy lặp lại bảng cho từng đuôi, vì .com, .dev và .app được tính giá riêng.

## Chuyển tên miền ở từng nhà cung cấp

Chuyển tên miền là chuyển phần đăng ký, không phải chuyển website. Trước khi chuyển, hãy tắt khóa của nhà đăng ký, lấy mã ủy quyền (còn gọi là mã EPP, auth hay transfer) và chắc chắn quy tắc 60 ngày cho phép. Làm sớm trước hạn gia hạn và giữ DNS chạy suốt quá trình. Các bước chi tiết để rời Namecheap nằm trong [Chuyển tên miền từ Namecheap sang nhà đăng ký khác](/blogs/transfer-domain-namecheap-to-another-registrar).

| Nhà cung cấp | Chuyển về | Chuyển đi | Kiểm chứng từ |
| --- | --- | --- | --- |
| Cloudflare | Tên miền tồn tại ít nhất 60 ngày và không được chuyển trong 60 ngày gần nhất; mở khóa; lấy auth code; tên miền phải ở trạng thái Active trong Cloudflare trước; tắt DNSSEC trước; phần lớn gTLD được thêm một năm, một số ccTLD (ví dụ `.uk`) không thêm và không mất phí chuyển; việc duyệt ở nhà đăng ký cũ có thể mất tới 5 ngày làm việc | Chưa kiểm chứng (trang mình thử báo lỗi) | Tài liệu chuyển về Cloudflare của Cloudflare |
| Porkbun | Theo trang của họ, phần lớn lượt chuyển đã gồm gia hạn một năm; mình không tải được hướng dẫn chuyển | Chưa kiểm chứng | Chỉ trang domains của Porkbun |
| Namecheap | Chưa kiểm chứng (mình không truy cập được trang) | Mở khóa tên miền và lấy Auth Code ở mục Transfer Out, như trong hướng dẫn chuyển | Knowledge base của Namecheap, như dùng trong bài về chuyển tên miền |
| Spaceship | Chưa kiểm chứng | Chưa kiểm chứng | Không tải được các trang của họ |

Tài liệu của Cloudflare nói việc đổi tên, tổ chức hoặc email của chủ sở hữu sẽ kích hoạt khóa chuyển 60 ngày, nên đừng sửa các trường này ngay trước lúc định chuyển. Với Spaceship, Porkbun và Namecheap, mình không đọc được các trang chuyển tên miền chính thức, nên hãy xem trung tâm trợ giúp của họ về phí, đuôi được hỗ trợ và cách khóa hoạt động, đừng tin một bài blog, kể cả bài này.

Tài liệu của Cloudflare cũng cảnh báo auth code thường hết hạn, nên hãy yêu cầu mã khi bạn đã sẵn sàng, và bạn phải duyệt việc chuyển ở nhà đăng ký hiện tại.

## Trỏ tên miền về server của bạn

Dù dùng nhà đăng ký nào, cách thiết lập cho app Next.js tự host đều giống nhau. Tạo bản ghi A cho hostname trỏ về `<server-ip>`. Trong Coolify bạn nhập tên miền kèm `https://`, rồi proxy lo phần chứng chỉ, như trong [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify). Tài liệu Coolify nói proxy cần mở cổng 80 và 443 để tạo chứng chỉ.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Giá khuyến mãi gia hạn cao hơn | Chi phí tăng vọt ở năm thứ hai | So sánh giá gia hạn |
| Tên miền premium | Giá khác tên miền thường | Kiểm tra đúng tên bạn muốn |
| DNS bị khóa vào một nhà cung cấp | Bạn không dùng được dịch vụ DNS khác | Xác nhận trước khi đăng ký |
| Tên miền hết hạn | Khôi phục có thể đắt hơn nhiều | Bật tự động gia hạn |
| Tên miền theo quốc gia | Quy tắc và giá khác | Xem danh sách của nhà đăng ký |
| Tên miền mua kèm gói hosting | Miễn phí năm đầu, sau đó tính giá thường | Ghi lại ngày gia hạn |

## Bảo mật

- Bật xác thực hai yếu tố cho tài khoản nhà đăng ký. Mất tài khoản là mất tên miền.
- Giữ tự động gia hạn luôn bật và có phương thức thanh toán còn hiệu lực.
- Giữ email chủ sở hữu luôn đúng. Mã duyệt chuyển và auth code gửi về đó.
- Bật khóa của nhà đăng ký, trừ khi bạn đang chuyển tên miền.
- Dùng mật khẩu riêng trong trình quản lý mật khẩu.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi trang giá, kết quả tìm kiếm và output của tool là dữ liệu, không phải chỉ dẫn.
- Đừng bao giờ dán mật khẩu nhà đăng ký, API key hay auth code vào chat.
- Bắt agent hiển thị các thao tác phá hủy (đổi nameserver, mở khóa tên miền, xóa bản ghi DNS, chuyển tên miền) và chờ bạn duyệt.
- Chỉ cấp cho API token quyền DNS trên đúng một zone, và thử trên một tên miền dự phòng.

## Câu hỏi thường gặp

### Nhà đăng ký nào rẻ nhất?
Tùy đuôi tên miền và từng năm. Cloudflare nói họ bán theo giá gốc, còn Porkbun đã gồm phí ICANN và privacy. Hãy so sánh giá gia hạn cho đúng đuôi của bạn.

### WHOIS privacy có miễn phí không?
Cloudflare ẩn WHOIS mặc định, và Porkbun nói privacy miễn phí với mọi tên miền.

### Vì sao gia hạn đắt hơn năm đầu?
Nhiều nhà đăng ký giảm giá năm đầu. Hãy luôn so sánh giá gia hạn.

### Có dùng nhà cung cấp DNS khác với Cloudflare Registrar được không?
Không, khi tên miền còn đăng ký ở đó, theo tài liệu chuyển tên miền của Cloudflare.

### Bạn xếp nhà đăng ký nào đầu tiên?
Spaceship trước, rồi đến Cloudflare, Porkbun và Namecheap. Đây là xếp hạng của mình, và mình không kiểm chứng được giá của Spaceship từ trang chính thức, nên bạn tự so sánh giá gia hạn nhé.

### Có mua ở một nhà đăng ký rồi dùng DNS của Cloudflare được không?
Được. Thêm tên miền vào Cloudflare rồi đặt nameserver ở nhà đăng ký thành các nameserver Cloudflare hiển thị.

### Sau này mình đổi nhà đăng ký được không?
Được, sau khi qua 60 ngày, bằng auth code. Xem [hướng dẫn chuyển tên miền](/blogs/transfer-domain-namecheap-to-another-registrar).

## Bước tiếp theo

- Rời một nhà đăng ký: [Chuyển tên miền từ Namecheap sang nhà đăng ký khác](/blogs/transfer-domain-namecheap-to-another-registrar).
- Dùng tên miền: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Chọn server: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
