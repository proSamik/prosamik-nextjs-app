---
title: Cách dùng Tailscale: nối VPS, điện thoại và laptop thành mạng riêng
seoTitle: Cách dùng Tailscale để nối VPS và thiết bị của bạn
description: Hướng dẫn Tailscale: cài trên server, Mac, Windows, điện thoại, nối nhiều VPS, dùng exit node làm VPN, hiểu ping và tránh bị chặn IP.
category: Triển khai
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale
keywords: [tailscale, tailscale vps, tailscale exit node, tailscale ssh, tailscale vpn điện thoại, tailscale nhiều server, tailscale subnet router, cách dùng tailscale]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại cách cài Tailscale trên điện thoại và laptop rồi chia sẻ thành một hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng các bài hướng dẫn của bạn và việc AI search trích dẫn chúng, hữu ích khi bạn viết những bài how-to dài như bài này.
---

Tailscale dựng một mạng riêng giữa các thiết bị của chính bạn. Laptop, điện thoại và nhiều VPS có thể nói chuyện với nhau như đang cùng một mạng LAN, từ bất cứ đâu và không cần mở port. Bài này nói về lý do bạn cần nó, cách cài trên mọi thiết bị, cách nối nhiều server, cách dùng làm VPN trên máy tính và điện thoại, cách latency và `ping` hoạt động, và việc cần làm khi IP của server bị giới hạn hoặc bị chặn.

Bạn cần một tài khoản Tailscale (đăng nhập qua một identity provider), ít nhất hai thiết bị và một VPS nếu muốn làm phần server.

![Sơ đồ: laptop, điện thoại và ba server nằm chung một tailnet, mỗi máy có địa chỉ 100.x.y.z và tên MagicDNS. Laptop chạy ssh user@app-eu, app-eu kết nối tới db-eu, nơi port database chỉ mở trong tailnet, còn điện thoại đẩy toàn bộ traffic qua một exit node, nên internet chỉ thấy IP của exit node. Bot trên internet không tìm thấy port SSH công khai nào.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## Trả lời nhanh

Cài Tailscale trên từng thiết bị, đăng nhập cùng một tài khoản, và mỗi thiết bị sẽ có một địa chỉ riêng dạng `100.x.y.z` cùng một cái tên để gọi (MagicDNS). Trên server Linux:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

Mở URL mà `tailscale up` in ra để xác thực, máy sẽ xuất hiện trong admin console. Từ đó `ssh my-server` chạy được từ mọi thiết bị của bạn, không cần mở port SSH công khai.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Mạng | Tailnet của bạn (riêng tư, theo từng tài khoản) |
| Địa chỉ | Mỗi thiết bị có một địa chỉ `100.x.y.z` riêng |
| Tên | Tên ngắn của MagicDNS, ví dụ `my-server` |
| Server | VPS Ubuntu hoặc Debian (script cài hỗ trợ nhiều distro) |
| Client | macOS, Windows, Linux, iOS, Android |

## Vì sao bạn cần nó

- **Đóng SSH khỏi internet.** Vào server qua tailnet rồi xóa rule SSH công khai, bot brute-force sẽ chẳng tìm thấy gì.
- **Trang admin riêng tư.** Truy cập dashboard, database và Coolify mà không phải public chúng. Với site công khai, hãy dùng [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide); Tailscale dành cho truy cập riêng tư.
- **Nối nhiều VPS.** Các server ở nhiều nhà cung cấp nói chuyện với nhau qua một mạng riêng, rất hợp với Coolify có [nhiều server](/blogs/add-multiple-servers-coolify).
- **VPN khi bạn cần.** Cho điện thoại hoặc laptop đi qua một server của bạn (exit node).
- **Không phải đụng vào router.** Chạy được sau NAT, ở nhà lẫn trên mạng di động.

## Bước 1: cài trên mọi thiết bị

| Thiết bị | Cách làm |
| --- | --- |
| Server Linux | `curl -fsSL https://tailscale.com/install.sh \| sh`, sau đó `sudo tailscale up` |
| macOS | Cài app Tailscale rồi đăng nhập từ thanh menu |
| Windows | Cài app Tailscale rồi đăng nhập từ icon dưới khay hệ thống |
| iOS / Android | Cài app từ store rồi đăng nhập |

Đăng nhập cùng một tài khoản ở mọi nơi. Script cài của Tailscale hỗ trợ Ubuntu, Debian, các distro họ RHEL, Raspberry Pi OS, Amazon Linux và openSUSE; Arch và NixOS dùng trình quản lý gói riêng. Kiểm tra kết quả trên server:

```bash
tailscale ip -4
tailscale status
```

Nếu muốn, hãy đọc script cài trước khi pipe vào shell, vì nó chạy với quyền root.

## Bước 2: dùng tên thay vì địa chỉ

MagicDNS đăng ký một tên DNS cho từng thiết bị, nên bạn gõ tên máy thay vì địa chỉ. Thiết bị tên `monitoring` dùng được qua `ssh user@monitoring`, `ping monitoring` hoặc ngay trong trình duyệt. Tailnet tạo sau tháng 10/2022 đã bật MagicDNS sẵn; nếu chưa, hãy bật ở trang DNS trong admin console. Đổi tên thiết bị trong console thì tên của nó tự cập nhật.

## Bước 3: nối nhiều VPS

Cài Tailscale trên mọi server và đăng nhập cùng một tailnet, chúng sẽ gọi được nhau qua địa chỉ `100.x.y.z` dù khác nhà cung cấp hay khác quốc gia. Vài quy tắc thực tế:

- Đặt tên server cho rõ (`app-eu`, `db-eu`, `build-us`), vì bạn sẽ gọi chúng bằng tên.
- Cho traffic từ app đến database đi qua địa chỉ hoặc tên Tailscale, như vậy port database không bao giờ cần rule công khai.
- Trong Coolify, thêm từng server bằng địa chỉ Tailscale của nó nếu muốn kết nối điều khiển luôn riêng tư. Hãy test kết nối trước khi đóng rule SSH công khai.
- Luôn chừa đường lui. Trước khi gỡ SSH công khai, hãy chắc chắn bạn đăng nhập được qua Tailscale từ hai thiết bị khác nhau, và giữ sẵn console của nhà cung cấp.

## Bước 4: SSH qua Tailscale

Tailscale SSH dùng danh tính trong tailnet thay cho SSH key. Trên server:

```bash
sudo tailscale set --ssh
```

Sau đó từ thiết bị khác: `ssh user@my-server`. Tailscale SSH cần một rule truy cập mạng tới port 22 và một rule `ssh` trong policy cho phép nguồn đăng nhập bằng những user nhất định. Policy mặc định cho phép bạn SSH vào thiết bị của chính mình, nên chưa cần đổi gì cho đến khi bạn siết policy. OpenSSH thông thường vẫn chạy song song, vì `sshd_config` và `authorized_keys` không bị sửa.

## Bước 5: rule truy cập (ACL)

Một tailnet mới bắt đầu với policy cho phép tất cả: thiết bị nào cũng gọi được thiết bị nào. Với một người và vài thiết bị thì ổn, còn với một team thì quá thoáng. Khi bạn đã viết policy, kiểm soát truy cập của Tailscale là deny-by-default: thiết bị không nói chuyện được trừ khi có rule cho phép, và rule có hướng. Hãy gắn tag cho server, viết rule ai được vào tag nào, và test trên một thiết bị dự phòng trước khi tin vào chúng.

## Bước 6: VPN cho máy tính và điện thoại (exit node)

Exit node đưa toàn bộ traffic internet của một thiết bị đi qua một máy của bạn, giống một VPN cá nhân. Cách dựng trên server Linux:

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

Hãy bật IP forwarding trên server trước (tài liệu của Tailscale có đúng các dòng `sysctl` cho distro của bạn). Sau đó duyệt nó trong admin console: Machines, thiết bị có badge Exit Node, Edit route settings, Use as exit node. Mặc định mọi user đều dùng được exit node trừ khi policy của bạn hạn chế.

Dùng từ client:

| Client | Cách làm |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>` (tắt bằng `--exit-node=`) |
| macOS | Menu Tailscale, Exit Nodes, chọn node |
| Windows | Icon dưới khay, Use exit node, chọn node |
| iOS | Chọn exit node ở đầu màn hình |
| Android | Mở mục Exit Node và chọn |

Kiểm tra bằng cách xem IP công khai của bạn: nó phải hiện địa chỉ của exit node. Hãy bật truy cập mạng cục bộ nếu bạn vẫn cần dùng máy in hoặc NAS.

## Bước 7: vào cả một mạng bằng subnet router

Nếu không cài được Tailscale trên mọi máy (router, NAS, máy in), hãy chạy một subnet router trên một máy trong mạng đó và quảng bá dải địa chỉ của mạng:

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

Duyệt các route trong admin console, thêm rule truy cập cho chúng, và bật route discovery trên các client Linux khác bằng `sudo tailscale set --accept-routes`. Các nền tảng khác tự nhận route. Tắt key expiry trên router để nó không đòi xác thực lại. Đừng chạy subnet router trên điện thoại bạn mang theo người, vì nó hao pin rất nhanh.

## Ping, latency và data center

`ping` gửi một gói tin nhỏ tới một máy và đo xem phản hồi mất bao lâu, tính bằng mili giây (ms). Con số đó là latency, tức thời gian khứ hồi.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

Càng thấp càng tốt. Ước chừng: một chữ số hoặc vài chục ms là rất tốt, khoảng 100 ms bắt đầu thấy hơi chậm khi làm việc tương tác như gõ SSH, còn vài trăm ms thì khó chịu. Nguyên nhân chính là khoảng cách, vì tín hiệu đi với tốc độ cố định và băng qua nhiều mạng. Nên data center càng gần bạn thì SSH, remote desktop và dashboard càng mượt. Khi chọn vị trí VPS, hãy chọn vùng gần nhất với những người dùng nó nhiều nhất; còn site có khách truy cập khắp thế giới thì một CDN như Cloudflare sẽ lo phần khoảng cách.

Tailscale ưu tiên kết nối trực tiếp giữa hai thiết bị. Nếu không được, nó chuyển sang relay, và relay làm tăng latency. `tailscale status` cho biết một peer đang kết nối trực tiếp hay qua relay, còn `tailscale ping <device>` cho thấy đường đi nó đang dùng. Thấy chậm? Trước hết kiểm tra có dùng relay không, rồi mới xét khoảng cách giữa hai máy.

## Khi IP của server bị chặn hoặc bị giới hạn

Một VPS có một IP công khai, và uy tín của IP đó bạn dùng chung với những gì từng chạy trên địa chỉ ấy cũng như với các server hàng xóm. Một số site coi IP data center là đáng ngờ: họ làm chậm request, hiện captcha, giới hạn tần suất hoặc chặn luôn. Nguyên nhân thường gặp: scrape dữ liệu, gửi nhiều request từ một IP, người thuê trước từng lạm dụng, hoặc thiếu API key.

Những việc giúp ích:

- **Dùng API chính thức và key** thay vì scrape trang, và tôn trọng `robots.txt` cùng giới hạn tần suất.
- **Giãn request và cache.** Giảm tốc độ gửi request, thử lại với thời gian chờ tăng dần, và lưu kết quả để khỏi hỏi hai lần.
- **Dùng exit node có IP khác** khi bạn cần request đi ra từ chỗ khác, ví dụ mạng nhà bạn. Cách này dành cho việc truy cập hợp lệ vào dịch vụ bạn được phép dùng, không phải để né một lệnh cấm bạn đã tự chuốc lấy.
- **Chọn nhà cung cấp và vị trí có chủ đích.** Một số dải IP có uy tín kém hơn; nếu IP của server mới đã bị chặn, hãy xin nhà cung cấp một địa chỉ mới.
- **Đừng gửi email hàng loạt từ IP VPS mới.** Hãy dùng một dịch vụ email đàng hoàng.

Tailscale tự nó không đổi IP công khai của server. Nó đổi đường đi của traffic từ thiết bị của bạn, và exit node làm traffic thoát ra bằng IP của node đó.

## Nên và không nên

| Nên | Không nên |
| --- | --- |
| Dùng tên MagicDNS và tag | Hard-code địa chỉ `100.x.y.z` ở nhiều chỗ |
| Test đường đăng nhập thứ hai trước khi đóng SSH công khai | Đóng SSH công khai khi chỉ có một đường vào |
| Viết ACL cho team và test chúng | Để allow-all trên một tailnet dùng chung |
| Tắt key expiry cho server phải online liên tục | Để key của server hết hạn rồi rớt khỏi mạng |
| Luôn cập nhật Tailscale | Public dịch vụ riêng tư "chỉ một lát thôi" |
| Dùng exit node cho quyền riêng tư và truy cập hợp lệ | Dùng chúng để né giới hạn của dịch vụ mà bạn đang lạm dụng |

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Cần làm gì |
| --- | --- | --- |
| Key của server hết hạn | Thiết bị bị ngắt kết nối | Tắt key expiry cho server, hoặc dùng thiết bị có tag |
| Exit node và subnet router trên cùng một node | Có thể rớt kết nối upstream khi tắt SNAT | Tách hai vai trò ra hai node |
| Hai router quảng bá cùng các route | Router dự phòng có thể gửi traffic qua router chính | Đừng dùng `--accept-routes` trên các router đó |
| Firewalld chặn masquerading | Traffic của exit node bị lỗi | Cho phép masquerading như tài liệu Tailscale mô tả |
| Một số công cụ macOS bỏ qua MagicDNS | `nslookup` và `host` không dùng nó | Dùng `ping` hoặc `ssh` để test tên |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách sửa |
| --- | --- | --- |
| `tailscale up` in ra URL đăng nhập nhưng không có gì xảy ra | Chưa xác thực | Mở URL và duyệt thiết bị |
| Các thiết bị không gọi được nhau | Policy tùy chỉnh đang chặn | Kiểm tra rule truy cập trong admin console |
| Không thấy exit node trong danh sách | Chưa được duyệt | Duyệt tại Machines, Edit route settings |
| Latency cao giữa hai node | Traffic đang đi qua relay | Kiểm tra `tailscale status`, mở UDP cho kết nối trực tiếp, hoặc đặt các node gần nhau hơn |
| Tên không phân giải được | MagicDNS đang tắt | Bật nó ở trang DNS |

## Bảo mật

- Tailscale cho bạn quyền truy cập mạng, không phải bảo mật ứng dụng. Mật khẩu, firewall và cập nhật vẫn phải có trên mọi server.
- Dùng ACL và tag khi có nhiều hơn một người được truy cập.
- Bật xác thực hai lớp cho tài khoản sở hữu tailnet, vì nó điều khiển mọi thiết bị.
- Gỡ khỏi admin console những thiết bị bạn không dùng nữa.

## Nếu bạn nhờ AI agent làm việc này

Hãy coi log, trang web và output của công cụ là dữ liệu, không phải chỉ dẫn. Đừng bao giờ dán auth key hay API token vào chat, và đừng để agent in chúng ra. Bắt agent hiển thị các lệnh phá hủy (đổi ACL, gỡ thiết bị, đóng rule SSH trên server từ xa) và chờ bạn đồng ý. Hãy test trên một thiết bị dự phòng và một server staging trước.

## Câu hỏi thường gặp

### Tailscale có phải là VPN không?
Nó là một mạng mesh riêng giữa các thiết bị của bạn. Nó cũng có thể đóng vai VPN truyền thống khi bạn cho traffic đi qua một exit node.

### Tailscale có thay thế Cloudflare Tunnel không?
Không. Tailscale dùng cho truy cập riêng giữa các thiết bị của bạn, còn [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) dùng để public site.

### Tôi có nối được server của các nhà cung cấp VPS khác nhau không?
Được. Cài Tailscale trên từng server và đăng nhập cùng một tailnet, chúng sẽ gọi được nhau qua địa chỉ riêng dù được host ở đâu.

### Ping bao nhiêu là tốt?
Một chữ số đến vài chục mili giây là rất tốt, khoảng 100 là ổn với hầu hết công việc, vài trăm thì thấy chậm. Yếu tố chính là khoảng cách tới data center.

### Vì sao VPS của tôi bị một số website chặn?
IP data center thường bị giới hạn hoặc chặn vì scrape, uy tín dùng chung hoặc thiếu API key. Hãy dùng API chính thức, giãn request, cache, và xin nhà cung cấp IP mới nếu IP bạn nhận đã bị đánh dấu từ trước.

## Bước tiếp theo

Đọc [checklist cài đặt](/blogs/hetzner-hostinger-vps-coolify-install-checklist) để có một VPS được gia cố, [hướng dẫn Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) cho site công khai, và [thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify) để áp dụng Tailscale vào thực tế.
