---
title: Cách chuyển domain từ Namecheap sang nhà đăng ký khác
seoTitle: Chuyển domain từ Namecheap sang nơi khác an toàn
description: Hướng dẫn từng bước chuyển domain ra khỏi Namecheap: điều kiện, mở khóa, Auth Code, chuẩn bị DNS và DNSSEC, 5 ngày chờ nhả domain và việc cần kiểm tra sau đó.
category: Triển khai
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: chuyển domain từ namecheap
keywords: [chuyển domain từ namecheap, namecheap auth code, transfer domain namecheap, chuyển domain sang cloudflare, checklist chuyển domain]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay từng màn hình chuyển domain thành clip hướng dẫn ngắn để xem lại sau.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài hướng dẫn bạn đã đăng, để bạn biết bài chuyển domain có được tìm thấy hay không.
---

Để chuyển domain ra khỏi Namecheap, bạn kiểm tra domain đã quá 60 ngày và chưa mới chuyển nhà đăng ký, mở khóa domain, lấy Auth Code ở mục Transfer Out, rồi bắt đầu chuyển ở nhà đăng ký mới và nhập mã. Sau đó Namecheap có 5 ngày để nhả domain theo chính sách chuyển domain của ICANN. Bài này thêm phần chuẩn bị để tránh downtime, lấy Cloudflare Registrar làm ví dụ đích đến.

Các bước và tên nút bên dưới lấy từ tài liệu của Namecheap và Cloudflare. Nhà đăng ký hay đổi giao diện, nên trước khi làm bạn hãy xem lại trang hiện tại.

![Sơ đồ: bảy bước theo thứ tự. Kiểm tra điều kiện (domain hơn 60 ngày, gần đây không transfer hay đổi thông tin registrant), ghi lại mọi bản ghi DNS, chuẩn bị DNS ở nơi chuyển đến, mở khóa domain và lấy Auth Code ở mục Transfer Out của Namecheap, nhập mã ở registrar mới, duyệt và chờ tối đa 5 ngày, rồi kiểm tra lại. Bản ghi DNS giữ nguyên suốt quá trình nên site vẫn chạy.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## Trả lời nhanh

Trong Namecheap, vào Domain List, bấm Manage, mở tab Sharing & Transfer, rồi ở mục Transfer Out thì mở khóa domain và lấy Auth Code. Mã được gửi tới email Registrant, email này có thể khác email tài khoản của bạn. Bắt đầu chuyển ở nhà đăng ký mới, dán mã vào và duyệt email nhả domain nếu có. Suốt quá trình này DNS phải luôn chạy bình thường.

## Môi trường

| Hạng mục | Giá trị |
| --- | --- |
| Nhà đăng ký nguồn | Namecheap |
| Đích đến | Nhà đăng ký khác; ví dụ dùng Cloudflare Registrar |
| Domain | `example.com` (giá trị mẫu) |
| Cần có | Truy cập được email Registrant, tài khoản nhà đăng ký, DNS record đã export |

## Bước 0: kiểm tra điều kiện

Theo bài của Namecheap, domain phải trên 60 ngày tuổi, không được chuyển giữa các nhà đăng ký trong 60 ngày gần nhất và phải được mở khóa (tắt Registrar Lock). Cloudflare bổ sung: tên, tổ chức hoặc email của registrant không được đổi trong 60 ngày qua, vì việc đó kích hoạt khóa chuyển domain 60 ngày. Ngoài ra đăng ký ở nhà đăng ký hiện tại phải còn hiệu lực, nên domain hết hạn thì gia hạn trước.

Namecheap cũng liệt kê các đuôi quốc gia có quy trình khác, trong đó có .UK, .IS, .ES, .CH, .LI, .DE, .FR và .TO, với các đuôi này bạn liên hệ Namecheap Support. Còn domain .CH, .ES, .FR, .LI, .PE và .SG phải gia hạn ít nhất 12 ngày trước khi hết hạn, nếu không sẽ vào giai đoạn redemption, mất phí khôi phục, và domain đang ở redemption thì không chuyển ra được. Domain đã hết hạn thì không mở khóa được trong tài khoản, cũng phải nhờ Namecheap Support.

## Bước 1: ghi lại DNS

Trước khi đổi bất cứ thứ gì, hãy export toàn bộ DNS record để không mất gì: A, AAAA, CNAME, MX, TXT (gồm cả SPF, DKIM và record xác minh) và CAA nếu có. Chụp màn hình hoặc copy vào một file. Nếu app của bạn chạy trên server tự host, hãy ghi lại A record trỏ về `<server-ip>` để tạo lại sau. Cách dùng record này mình có viết trong [hosting Next.js trên VPS bằng Coolify](/blogs/host-nextjs-on-vps-with-coolify).

## Bước 2: chuẩn bị DNS cho nơi đến

Bước này tùy bạn chuyển đi đâu. Nếu đích là Cloudflare Registrar, tài liệu của họ nói bạn cần:

1. Tắt DNSSEC ở nhà đăng ký hiện tại nếu đang bật, rồi đợi ít nhất 24 giờ mới đổi nameserver. Nếu không, bước xác thực DNS có thể thất bại khi nameserver đã trỏ sang Cloudflare.
2. Thêm domain vào Cloudflare và đổi nameserver ở Namecheap sang nameserver Cloudflare cấp.
3. Đợi zone hiện trạng thái Active. Thường mất vài phút nhưng có thể tới 24 giờ, và khi còn Pending thì bạn không đi tiếp được.

Cloudflare cũng nói bạn không thể dùng nhà cung cấp DNS khác khi domain đang đăng ký ở họ. Với nhà đăng ký đích khác, hãy xem tài liệu chuyển domain của họ để biết yêu cầu về DNS.

Hãy chắc là các record bạn lưu ở bước 1 đã có trong DNS zone mới trước khi đổi nameserver, để website và email vẫn chạy.

## Bước 3: mở khóa và lấy Auth Code

Theo tài liệu của Namecheap:

1. Đăng nhập tài khoản Namecheap.
2. Vào **Domain List** và bấm **Manage** cạnh domain.
3. Mở tab **Sharing & Transfer**.
4. Ở mục **Transfer Out**, mở khóa domain và lấy Auth Code. Mã được gửi tới email Registrant.
5. Bạn sẽ được hỏi lý do chuyển domain ra.

Như Cloudflare lưu ý, Auth Code có thể hết hạn, nên hãy lấy mã sát lúc dùng. Coi nó như mật khẩu: ai có mã và một domain đang mở khóa đều có thể bắt đầu chuyển domain.

Trung tâm trợ giúp của Namecheap còn mô tả cách làm hàng loạt: chọn các domain trong Domain List, rồi Actions > Transfer Out và chọn tùy chọn mở khóa kèm Auth Code.

## Bước 4: bắt đầu chuyển ở nhà đăng ký mới

Ở Cloudflare, các bước là: mở trang Transfer Domains trong dashboard, nhập auth code, xác nhận thanh toán, điền thông tin liên hệ, đồng ý điều khoản và chọn Confirm transfer. Các nhà đăng ký khác có form tương tự.

Lưu ý về chi phí theo tài liệu của Cloudflare: với đa số gTLD như .com, .net và .org, việc chuyển cộng thêm một năm vào ngày hết hạn hiện tại, đây là yêu cầu của ICANN. Một số đuôi quốc gia như .uk không tính phí chuyển và không cộng thêm năm. Nếu domain vừa hết hạn rồi được gia hạn, hãy đợi ít nhất 45 ngày sau ngày hết hạn gốc rồi mới chuyển, nếu không năm cộng thêm có thể không được tính.

## Bước 5: duyệt và chờ

Khi việc chuyển bắt đầu ở nhà đăng ký mới và mã đã được nhập, quá trình chuyển khởi động ở registry. Namecheap có 5 ngày để nhả domain, và có thể nhả sớm hơn qua thông báo transfer-out gửi tới email Registrant. Cloudflare nói đa số nhà đăng ký xử lý trong 5 ngày làm việc, nhưng một số đuôi như .mx có thể mất tới 10 ngày. Hãy để mắt tới hộp thư Registrant và duyệt email nếu có.

Trong thời gian này hãy giữ DNS và website chạy bình thường. Việc chuyển chỉ đổi nhà đăng ký, không đổi nơi domain trỏ tới, nên nếu DNS record giữ nguyên thì không có gì bị sập.

## Bước 6: kiểm tra sau khi chuyển

Xem nhà đăng ký mới đã hiện domain và ngày hết hạn chưa, rồi xác nhận website vẫn truy cập được.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

Bạn sẽ thấy `<server-ip>` ở A record, các nameserver như mong đợi và HTTP 200. Sau đó hãy bật auto-renew, khóa registrar và xác thực hai yếu tố ở nhà đăng ký mới.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Domain dưới 60 ngày tuổi | Yêu cầu chuyển bị từ chối | Đợi tới ngày thứ 61 |
| Mới đổi email Registrant | Bị khóa chuyển domain 60 ngày (theo Cloudflare) | Chờ hết hạn khóa |
| Đang bật DNSSEC | Xác thực DNS có thể thất bại sau khi đổi nameserver | Tắt đi và đợi 24 giờ |
| Domain đã hết hạn | Không mở khóa được trong tài khoản | Gia hạn, hoặc liên hệ Namecheap Support |
| Domain đang ở redemption | Không chuyển ra được | Khôi phục trước, có mất phí |
| Đuôi quốc gia | Quy trình khác | Liên hệ support, xem quy định của registry |
| Email Auth Code không tới | Mã gửi tới email Registrant | Kiểm tra địa chỉ đó, có thể khác email tài khoản |
| Privacy lock hoặc nhiều lớp khóa | Việc chuyển bị chặn | Tắt mọi loại khóa |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Trạng thái Awaiting auth code | Namecheap có bài riêng về trạng thái này, mình chưa đọc | Đọc bài "Awaiting auth code" của Namecheap và nhập mã ở nhà đăng ký mới |
| Nhà đăng ký mới báo domain đang bị khóa | Registrar Lock vẫn bật | Mở khóa trong Transfer Out |
| Auth code không hợp lệ | Mã hết hạn hoặc gõ sai | Lấy mã mới |
| Website sập sau khi chuyển | Chưa tạo lại DNS record | Thêm lại các record đã lưu ở bước 1 |
| Email ngừng hoạt động | DNS mới thiếu record MX hoặc TXT | Khôi phục chúng |
| Zone kẹt ở Pending trên Cloudflare | Chưa đổi nameserver ở Namecheap | Đổi nameserver rồi đợi tới 24 giờ |

## Bảo mật

- Auth code là một loại thông tin xác thực. Đừng dán nó vào chat, ticket hay ảnh chụp màn hình.
- Bật xác thực hai yếu tố ở cả hai tài khoản nhà đăng ký.
- Khóa lại domain sau khi chuyển và kiểm tra email Registrant có đúng không.
- Theo dõi hộp thư Registrant xem có thông báo transfer-out bất thường nào không.
- Chỉ xóa nameserver cũ và DNS zone cũ khi mọi thứ đã chạy ổn.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi trang web, email và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán Auth Code, mật khẩu nhà đăng ký hay API token vào chat, và đừng để agent in chúng ra.
- Bắt agent hiển thị các hành động nguy hiểm (mở khóa, đổi nameserver, xóa DNS record, xác nhận chuyển domain) và chờ bạn duyệt.
- Dùng token có phạm vi hẹp, và thử phần DNS trên một domain dự phòng trước.

## Câu hỏi thường gặp

### Chuyển domain ra khỏi Namecheap mất bao lâu?
Namecheap có 5 ngày để nhả domain kể từ khi việc chuyển bắt đầu và mã đã được nhập, và có thể nhả sớm hơn qua thông báo transfer-out.

### Tìm Auth Code ở đâu trong Namecheap?
Domain List, Manage, Sharing & Transfer, rồi tới mục Transfer Out. Mã được gửi qua email tới địa chỉ Registrant.

### Website có bị sập khi chuyển domain không?
Không, nếu DNS record giữ nguyên. Việc chuyển domain dời phần đăng ký, không dời các record.

### Có chuyển được domain vừa đăng ký không?
Không được trong 60 ngày đầu sau khi đăng ký, theo quy tắc của Namecheap.

### Chuyển domain có mất phí không?
Ở Cloudflare, đa số việc chuyển gTLD cộng thêm một năm với giá hiện tại. Hãy xem bảng giá của nhà đăng ký đích, và so sánh các lựa chọn trong [bài về nhà đăng ký domain rẻ nhất](/blogs/cheapest-domain-registrar-for-developers).

## Bước tiếp theo

- Chọn nơi đến: [Nhà đăng ký domain rẻ nhất cho developer](/blogs/cheapest-domain-registrar-for-developers).
- Trỏ domain về server của bạn: [Host app Next.js trên VPS bằng Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Rời cả Vercel: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Nếu bạn lưu runbook dưới dạng clip màn hình, [Subclip](subclip:inline-transfer-runbook) có thể quay các bước chuyển domain và AI editor sẽ dọn lại bản quay.
