---
title: Hostinger hay Hetzner VPS: chọn gì để self-host Next.js với Coolify
seoTitle: Hostinger vs Hetzner VPS: chọn gì cho Coolify?
description: So sánh Hostinger và Hetzner VPS cho Coolify và Next.js: cách tính giá, vị trí server, backup, firewall và lý do VPS đầu tiên nên bắt đầu từ Hetzner.
category: Triển khai
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger vs hetzner vps
keywords: [hostinger vs hetzner vps, hetzner cloud vs hostinger, vps cho coolify, vps giá rẻ để self host, vps cho nextjs]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay một buổi xem dashboard của nhà cung cấp VPS để gửi cho team.
rankizzBlurb: Rankizz theo dõi thứ hạng của các trang so sánh và việc chúng được AI search trích dẫn, rất hợp với nội dung kiểu "X vs Y" như bài này.
---

Hostinger và Hetzner đều cho thuê VPS Linux chạy được Coolify, nên việc chọn cái nào phụ thuộc vào cách tính giá, vị trí server và những gì nhà cung cấp tặng kèm. Hetzner Cloud tính tiền theo tháng bằng euro, chưa gồm VAT, có CPU shared và dedicated. Hostinger bán gói KVM cố định, trả trước theo kỳ hạn, và giá gia hạn cao hơn. Đây là so sánh dựa trên trang công khai của hai bên, không phải benchmark.

Mình chưa benchmark bên nào cho bài này, nên ở đây không có nhận định nào về tốc độ. Giá và gói đổi liên tục, nên tính đến tháng 11/2026 bạn hãy xem lại trang giá của từng bên trước khi mua. Các con số bên dưới là những gì các trang hiển thị lúc mình mở.

![Sơ đồ: luồng quyết định cho VPS đầu tiên. VPS đầu tiên, hoặc bạn còn đang học Coolify? Có thì chọn Hetzner Cloud, trả theo tháng và dựng lại rẻ. Không thì hỏi bạn có cần Brazil, Ấn Độ, Indonesia hay Malaysia không, nếu có thì chọn Hostinger. Tiếp theo, server dài hạn mà bạn đã biết RAM, ổ đĩa và vị trí thì chọn gói KVM của Hostinger trả trước, còn không thì Hetzner Cloud theo tháng. Cả hai đều chạy được Coolify.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## Trả lời nhanh

Chọn Hetzner Cloud nếu bạn muốn trả theo tháng bằng euro, có vị trí ở Mỹ, Đức, Phần Lan và Singapore, và được chọn giữa CPU shared hay dedicated. Chọn Hostinger nếu bạn muốn một gói KVM cố định có nhiều RAM và NVMe so với số tiền bỏ ra, có backup hằng tuần miễn phí và Coolify trong phần chọn stack, và bạn không ngại trả trước cho kỳ hạn dài. Ở các gói tầm trung, cả hai đều đáp ứng mức tối thiểu của Coolify: 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa trống.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| So sánh gì | Hetzner Cloud và Hostinger VPS (KVM) |
| Workload | App Next.js cùng Postgres, chạy bằng Coolify |
| Nguồn | Trang công khai của từng nhà cung cấp, lấy vào tháng 11/2026 |
| Không bao gồm | Benchmark thực tế, chất lượng hỗ trợ, lịch sử uptime |

## Coolify cần gì

Tài liệu cài đặt của Coolify ghi 2 nhân CPU, 2 GB RAM và 10 GB ổ đĩa trống, chạy trên amd64 hoặc arm64, nên dùng Ubuntu LTS. Tài liệu cũng nói máy 1 nhân, 512 MB vẫn chạy được nhưng không khuyến nghị. Build Next.js ngốn khá nhiều bộ nhớ, nên gói 4 GB trở lên sẽ đủ chỗ cho app, database và build cùng lúc. Coolify cũng hỗ trợ thêm server sau này, như trong [hướng dẫn dùng nhiều server](/blogs/add-multiple-servers-coolify).

## Bảng quyết định

| Yếu tố | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| Cách tính tiền trên trang | Theo tháng, bằng euro, chưa gồm VAT | Giá quy ra tháng, trả trước theo kỳ hạn (trên trang là 24 tháng) |
| Gói đầu vào trên trang | Regular Performance từ 5,49 EUR/tháng; Cost-Optimized đang ghi là tạm không có | KVM 1 từ 6,49 USD/tháng với kỳ hạn 24 tháng |
| Gói tầm trung trên trang | n/a, xem trang giá | KVM 2: 2 vCPU, 8 GB RAM, 100 GB NVMe, 8 TB băng thông với giá 8,79 USD/tháng theo kỳ hạn |
| Gia hạn | Trang mình mở không nêu | Gia hạn với giá cao hơn (KVM 2 ghi 14,99 USD/tháng) |
| Loại CPU | Shared (Cost-Optimized, Regular Performance) và dedicated (General Purpose) | KVM, AMD EPYC |
| Vị trí | Đức, Phần Lan, Singapore, Mỹ | Trang tài liệu liệt kê Mỹ, Brazil, Anh, Đức, Pháp, Lithuania, Ấn Độ, Indonesia, Malaysia |
| Backup | Các trang mình mở không nêu | Có backup hằng tuần miễn phí |
| Firewall | Các trang mình mở chưa kiểm chứng; xem tài liệu của Hetzner | Có quản lý firewall |
| Coolify | Coolify có thể tạo server Hetzner | Coolify nằm trong các lựa chọn control panel; Coolify có thể tạo server Hostinger |
| IPv4 | Primary IPv4 giá 0,50 EUR/tháng chưa gồm VAT | Không nêu riêng |
| Bảo đảm | Trang mình mở không nêu | Quảng cáo hoàn tiền trong 30 ngày |

Mình không kiểm chứng được lượng traffic đi kèm và giá backup của Hetzner từ các trang đã mở, nên bỏ qua thay vì đoán. Hãy xem trang giá của Hetzner để biết các con số này.

## Điểm đáng chú ý của Hetzner

Tài liệu của Hetzner mô tả hai dòng: Shared Resources (Cost-Optimized và Regular Performance) và Dedicated Resources (General Purpose, phần cứng mới hơn). Với instance shared, nhiều server ảo chia nhau quyền truy cập CPU. Instance dedicated thì có tài nguyên CPU riêng. Trang cloud liệt kê các data center ở Falkenstein, Nuremberg, Helsinki, Hillsboro, Ashburn và Singapore.

Tài liệu còn nói cloud server không kèm địa chỉ IP công khai, và IPv4 Primary IP tốn thêm 0,50 EUR mỗi tháng chưa gồm VAT. Nhớ tính khoản này khi so giá niêm yết.

Với một site cá nhân nhỏ, mốc để so thường là shared Regular Performance. Dedicated vCPU chỉ bắt đầu có ý nghĩa khi app đông người dùng và CPU luôn bị dùng nhiều, mà gói này trên trang mình mở có giá khởi điểm cao hơn khá nhiều.

## Điểm đáng chú ý của Hostinger

Trang VPS của Hostinger liệt kê bốn gói KVM, từ 1 vCPU, 4 GB RAM, 50 GB NVMe lên đến 8 vCPU, 32 GB RAM, 400 GB NVMe. Gói nào cũng ghi AMD EPYC, ổ NVMe, mạng 1 Gbps, quản lý firewall, API công khai và tên miền miễn phí một năm. Gói trả trước, và trang hiển thị giá giảm cho kỳ đầu cùng giá gia hạn cao hơn với cùng độ dài kỳ hạn.

Trang cũng nói cài lại VPS ở data center khác sẽ xóa vĩnh viễn toàn bộ dữ liệu, gồm cả backup và snapshot, nên hãy chọn vị trí trước khi deploy. Trang còn quảng cáo hoàn tiền trong 30 ngày và cho hủy bất cứ lúc nào.

Việc trả trước làm cuộc so sánh khác đi. Kỳ hạn 24 tháng là một cam kết, và giá gia hạn là số tiền bạn trả sau đó. Hãy so giá gia hạn, đừng chỉ nhìn giá kỳ đầu.

## Người mới hoặc VPS đầu tiên? Bắt đầu với Hetzner

Lời khuyên của mình, dựa trên kinh nghiệm chứ không phải benchmark: nếu bạn mới làm quen hoặc đây là VPS đầu tiên, hãy bắt đầu với Hetzner. Dùng thử, xem server đang làm gì và rút kinh nghiệm từ chính lỗi của bạn ở đó. Trả theo tháng nghĩa là chọn sai (vị trí, cấu hình, một rule firewall hỏng) cũng tốn rất ít, bỏ đi dựng lại là xong. Đó là cách nhanh nhất để học Linux, Docker và Coolify. Kết hợp với các lệnh trong [lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting).

Khi Coolify đã chạy trên một VPS, thêm server khác rất dễ vì Coolify quản lý chúng qua SSH. Nghĩa là server đầu tiên không nhất thiết là server cuối cùng, như đã nói trong [thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify). Muốn cài từng bước trên bất kỳ nhà cung cấp nào, xem [checklist cài VPS Hetzner và Hostinger với Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

## Khi nào Hostinger hợp về lâu dài

Nếu sau một thời gian chạy VPS, bạn thấy mình cần một server dùng lâu dài thì Hostinger hợp lý. Gói dài hạn phù hợp khi bạn đã biết rõ nhu cầu RAM và ổ đĩa, vị trí, và app sẽ ở lại hết kỳ hạn. Trang mình mở liệt kê backup hằng tuần miễn phí, quản lý firewall và tên miền miễn phí một năm ở các gói. Cái giá phải trả là cam kết: bạn trả trước cho cả kỳ hạn và giá gia hạn cao hơn, nên hãy so giá gia hạn và tính trước đường lui. Dù chọn bên nào, bạn cũng nên tự backup database.

## Chọn Hetzner nếu

- Bạn muốn trả theo tháng và dễ dàng đổi cấu hình hoặc xóa server.
- Bạn muốn vị trí ở Mỹ, Đức, Phần Lan hay Singapore, hoặc cần tùy chọn CPU dedicated.
- Bạn định dùng vài server nhỏ, ví dụ một [server build và một server deploy](/blogs/add-multiple-servers-coolify).
- Bạn thoải mái tự cài backup và firewall.

## Chọn Hostinger nếu

- Bạn muốn nhiều RAM và NVMe hơn trên mỗi đô la ở một gói cố định và chấp nhận trả trước kỳ hạn dài.
- Bạn muốn backup hằng tuần miễn phí và firewall có sẵn do nhà cung cấp quản lý.
- Bạn muốn vị trí ở Brazil, Ấn Độ, Indonesia hay Malaysia, những nơi trang Hostinger có liệt kê.
- Bạn muốn phần chọn stack có sẵn Coolify khi thiết lập.

## Chọn bên nào cũng vậy

Sau khi mua, các bước giống nhau: cập nhật hệ thống, cài SSH key, khóa firewall chỉ còn các port mà Coolify liệt kê, rồi cài Coolify như trong [hướng dẫn host trên VPS](/blogs/host-nextjs-on-vps-with-coolify). Nên ghép server với một nhà đăng ký tên miền mà bạn dễ chuyển đi, xem [hướng dẫn chọn nhà đăng ký tên miền rẻ nhất](/blogs/cheapest-domain-registrar-for-developers).

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Server Hetzner không có IPv4 | Không có IPv4 công khai trừ khi bạn thêm Primary IP | Tính thêm chi phí IPv4 vào ngân sách |
| Gia hạn Hostinger | Giá tăng sau kỳ đầu | So giá gia hạn |
| Chọn sai vị trí trên Hostinger | Cài lại ở nơi khác sẽ xóa dữ liệu | Backup trước, hoặc chọn kỹ ngay từ đầu |
| CPU shared khi tải liên tục | Hiệu năng có thể dao động theo hàng xóm | Chuyển sang dedicated nếu build hoặc traffic nặng |
| ARM vs amd64 | Image phải khớp với kiến trúc CPU | Kiểm tra kiến trúc của gói, nhất là khi có server build riêng |
| Giá bằng các loại tiền khác nhau | Khó so sánh trực tiếp | Quy đổi và kiểm tra VAT |

## Bảo mật

- Bật firewall của nhà cung cấp và giới hạn SSH theo địa chỉ của bạn nếu được. Tài liệu Coolify ưu tiên firewall của nhà cung cấp vì các port Docker publish có thể vượt qua UFW thông thường.
- Chỉ mở 22, 80 và 443, cộng thêm 8000, 6001 và 6002 cho đến khi dashboard chạy được trên tên miền.
- Dùng SSH key, đừng dùng mật khẩu.
- Bảo vệ tài khoản nhà cung cấp bằng xác thực hai lớp.
- Tự backup database, dù nhà cung cấp có sẵn gì đi nữa.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi trang giá, log và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán API token hay SSH key vào khung chat, và đừng để agent in chúng ra.
- Bắt agent hiển thị các thao tác nguy hiểm (xóa server, cài lại OS, đổi firewall, đổi DNS) và chờ bạn duyệt.
- Cấp cho API token của nhà cung cấp quyền tối thiểu, và thử trên một server dùng một lần trước.

## Câu hỏi thường gặp

### Hostinger hay Hetzner tốt hơn cho Coolify?
Cả hai đều chạy được. Hãy chọn theo cách tính tiền và vị trí. Hetzner tính theo tháng bằng euro chưa gồm VAT, còn Hostinger bán gói cố định trả trước theo kỳ hạn.

### Cần VPS cỡ nào cho Next.js và Coolify?
Coolify cần tối thiểu 2 nhân, 2 GB RAM và 10 GB ổ đĩa trống. Gói 4 GB trở lên cho build và database thêm chỗ thở.

### Hostinger có hỗ trợ Coolify không?
Trang VPS của họ liệt kê Coolify là một lựa chọn control panel trong phần chọn stack, và tài liệu của Coolify cũng ghi Hostinger là nhà cung cấp có thể tạo server.

### Giá Hetzner đã gồm VAT chưa?
Trang cloud mình mở hiển thị giá bằng euro, chưa gồm VAT.

### Người mới nên chọn bên nào?
Hãy bắt đầu với Hetzner cho VPS đầu tiên, rồi chuyển sang Hostinger sau nếu bạn thấy cần gói dài hạn. Đây là lời khuyên của mình, không phải kết quả đo đạc.

### Sau này mình chuyển được không?
Được. Chuyển app bằng cách redeploy lên server mới và giữ lại backup database. Xem [thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify).

## Bước tiếp theo

- Cài đặt: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Cài trên bất kỳ nhà cung cấp nào: [checklist cài VPS Hetzner và Hostinger với Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- Kiến thức cơ bản về server: [lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting).
- Phần tên miền: [nhà đăng ký tên miền rẻ nhất cho developer](/blogs/cheapest-domain-registrar-for-developers).

Nếu bạn cũng đăng các trang so sánh như thế này, [Rankizz](rankizz:inline-comparison-tracking) sẽ theo dõi thứ hạng của trang và việc nó được AI search trích dẫn.
