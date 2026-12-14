---
title: Cách thêm nhiều server vào Coolify (remote và build server)
seoTitle: Thêm server vào Coolify: remote và build server
description: Kết nối VPS thứ hai với Coolify qua SSH, validate, deploy app Next.js lên đó và thêm build server để việc build không còn làm chậm môi trường production.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: thêm server vào coolify
keywords: [thêm server vào coolify, coolify nhiều server, coolify build server, coolify remote server, coolify ssh key]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại quy trình thêm và validate server thành một clip hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng và việc được AI search trích dẫn của một bài hướng dẫn hạ tầng đã đăng, để bạn biết tài liệu của mình có được tìm thấy hay không.
---

Coolify quản lý các server khác qua SSH. Để thêm một remote server, bạn đưa cho Coolify một SSH key, cho phép key đó trên máy cần thêm rồi validate kết nối. Sau đó bạn có thể deploy bất kỳ resource nào lên server này, và nếu muốn thì dành riêng một server chỉ để build image. Bài này đi theo đúng quy trình trong tài liệu của Coolify.

Bạn cần một Coolify đang chạy và một server Linux thứ hai có thể truy cập qua SSH.

![Sơ đồ: dashboard Coolify trên server Localhost giữ một key ED25519 và kết nối qua SSH, với key nằm trong authorized_keys, tới một deployment server chạy app, database và proxy riêng, và tới một build server có role Builds only, không host gì cả. Build server push image lên container registry, có docker login trên cả hai server, còn deployment server pull về và chạy. Trỏ DNS của domain app vào deployment server. Validate connection kiểm tra SSH và host key, OS và công cụ, Docker và Compose, rồi khởi động proxy.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## Trả lời nhanh

Trong Coolify, tạo một key ED25519 ở mục Keys & Tokens, dán public key vào `~/.ssh/authorized_keys` trên server mới, sau đó vào Servers, New server rồi nhập địa chỉ IP, port, user và key. Bấm Validate connection. Bước validate sẽ kiểm tra SSH, hệ điều hành và các công cụ cần thiết, cài hoặc xác nhận Docker và Docker Compose, rồi khởi động proxy.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Coolify | Bản self-hosted, đã cài sẵn |
| Server mới | VPS Linux mới tinh, truy cập được qua SSH |
| User | `root` (cách được ghi trong tài liệu; dùng user không phải root thì cần cấu hình thêm) |
| Loại key | ED25519, tạo ngay trong Coolify, không đặt passphrase |

## Vì sao nên thêm server thứ hai

Server Localhost được tạo tự động khi bạn cài Coolify self-hosted. Theo tài liệu của Coolify, nó dùng chung tài nguyên với dashboard và không thể xóa, và với production thì nên dùng remote server. Server thứ hai cũng là chỗ để đẩy các tác vụ nặng sang. Tài liệu có nói rằng vừa build vừa chạy app trên cùng một máy có thể khiến máy bị treo khi tải cao.

Coolify mô tả ba vai trò.

| Vai trò | Làm gì |
| --- | --- |
| Localhost | Tạo tự động, dùng chung tài nguyên với dashboard |
| Deployment server | Server Linux bạn sở hữu hoặc thuê, dùng để chạy app, database và service |
| Build server | Tùy chọn. Chỉ build image, không thể chạy app, database hay service |

## Bước 1: tạo SSH key trong Coolify

Vào **Keys & Tokens > Private Keys**, chọn **New private key**, rồi **Generate ED25519**. Bấm biểu tượng Edit của key, đặt tên và lưu. Copy toàn bộ public key. Đừng đặt passphrase, vì Coolify cần dùng key này mà không có người nhập.

## Bước 2: cho phép key trên server mới

Đăng nhập vào server mới bằng root và tạo thư mục SSH với quyền chặt chẽ.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Mở `~/.ssh/authorized_keys`, dán public key vào một dòng mới và lưu. Sau đó đặt quyền cho file.

```bash
chmod 600 ~/.ssh/authorized_keys
```

Nếu SSH không chạy ở port 22, thêm `-p <port>` vào lệnh ssh. Hướng dẫn OpenSSH của Coolify cũng nói rằng nếu bạn tắt đăng nhập root bằng mật khẩu thì key phải nằm sẵn trong `/root/.ssh/authorized_keys`, file cấu hình cần có `PubkeyAuthentication yes` và `PermitRootLogin prohibit-password`, và bạn nên chạy `sshd -t` trước khi restart service. Cứ giữ phiên đăng nhập ban đầu cho đến khi một terminal thứ hai xác nhận đăng nhập bằng key hoạt động.

## Bước 3: thêm server trong dashboard

Chọn **Servers** ở thanh bên, rồi **New server**, rồi **IP address or domain**. Điền các trường sau:

| Trường | Giá trị |
| --- | --- |
| Name | Một cái tên dễ nhận ra |
| IP address or domain | Địa chỉ không kèm `http://` hay `https://` |
| Port | Thường là 22 |
| User | `root` trong bài này |
| Private key | Key bạn vừa tạo |
| Server role | Trong Advanced settings: Deployments and builds, Deployments only hoặc Builds only |

Bấm **Continue**.

## Bước 4: validate

Bấm **Validate connection**. Coolify thử kết nối SSH và lưu host key, kiểm tra hệ điều hành và công cụ, cài hoặc xác nhận Docker và Docker Compose, ghi lại thông tin server và khởi động proxy. Quá trình này có thể mất vài phút. Hãy chờ đến khi trang General hiện server là reachable và validated ("Server is reachable and validated").

Tài liệu cảnh báo rằng lúc validate có thể cài Docker và restart service Docker, nên các container đang chạy có thể bị gián đoạn trong chốc lát. Nếu được, hãy dùng server mới tinh.

## Bước 5: deploy lên server mới

Khi tạo một resource trong project, bạn chọn server mà nó sẽ deploy lên. Server đã validate sẽ xuất hiện như một destination. Hãy trỏ DNS của domain app về địa chỉ server mới, vì mỗi server chạy proxy riêng cho các app trên đó. Phần liên quan đến project, xem [project và environment trong Coolify](/blogs/coolify-projects-environments-nextjs).

## Bước 6 (tùy chọn): thêm build server

Build server build image của app trên một máy riêng. Coolify đẩy image build xong lên container registry, còn deployment server sẽ pull về và chạy. Hãy thêm khi việc build chiếm quá nhiều CPU, RAM hoặc ổ đĩa của deployment server.

Yêu cầu theo tài liệu:

- Một remote server mới tinh, không chạy app, database hay service nào.
- Đã cài Docker Engine, hoặc cho phép Coolify cài giúp.
- Một container registry mà Coolify có thể push lên, và một repository cho app (ví dụ `ghcr.io/example/my-app`).
- Cùng kiến trúc CPU với deployment server.

Chạy `docker login <registry-domain>` trên build server bằng user SSH. Lệnh này tạo ra `~/.docker/config.json`, file mà Coolify bắt buộc phải có. Nếu repository là private, hãy đăng nhập cả trên deployment server. Bạn cũng có thể đặt thông tin đăng nhập registry ở **Servers > [server] > Registries**.

Để tạo build server, thêm server như trên nhưng chọn **Advanced settings > Server role > Builds only**. Ở trang General của application, hai tùy chọn **Docker Image** và **Use a Build Server?** quyết định việc sử dụng. Server đã đánh dấu là build server thì không thể làm nơi deploy, và tùy chọn build server không dùng được với application chạy bằng Docker Compose.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Server đã chạy sẵn container | Validate có thể restart Docker | Dùng server mới hoặc chọn khung giờ bảo trì |
| Server định dùng chỉ để build đã có resource | Coolify vô hiệu hóa tùy chọn build | Chuyển hoặc xóa resource trước |
| Có nhiều build server | Coolify chọn server đang chạy ít build nhất và còn slot trống | Chỉnh Concurrent builds |
| Không có build server nào dùng được | Cơ chế fallback có thể dùng deployment server | Tắt fallback nếu build không được chạy ở đó |
| Khác kiến trúc CPU | Image từ build server sẽ không chạy được | Dùng cùng amd64 hoặc arm64 |
| Port SSH khác 22 | Validate bị timeout | Nhập đúng port đó trong form server |

## Xử lý lỗi

| Lỗi hoặc triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `Permission denied (publickey)` | Private key đã chọn không khớp public key nào trong `authorized_keys` | Dán lại public key, kiểm tra quyền file |
| Validate bị timeout | Sai IP hoặc port, hoặc firewall chặn SSH từ Coolify | Kiểm tra địa chỉ, port và firewall |
| Connection refused | OpenSSH không chạy hoặc chạy ở port khác | Khởi động nó, và chỉnh port cho khớp ở Servers > server của bạn > General |
| Server không hiện trong danh sách destination | Chưa validate, hoặc đang đặt là chỉ build | Validate, hoặc đổi vai trò |
| Pull image lỗi khi deploy | Registry private, deployment server chưa đăng nhập | Chạy `docker login` ở đó nữa |

## Bảo mật

- Dùng một key riêng cho Coolify và chỉ giữ private key trong Coolify.
- Giới hạn rule SSH chỉ cho IP của server Coolify. Với remote server gắn vào Coolify self-hosted, tài liệu liệt kê `22/tcp` từ server Coolify, còn `80/tcp` và `443/tcp` chỉ cần khi server nhận traffic web công khai.
- Dùng cả hai lớp firewall: firewall trong dashboard của nhà cung cấp (nó lọc traffic bên ngoài server nên tấn công bị chặn trước khi tới nơi) và `ufw`. Với các port Docker được publish, nên ưu tiên firewall của nhà cung cấp vì chúng có thể bỏ qua UFW. Với kết nối riêng giữa các server, xem [Tailscale](/blogs/tailscale-guide).
- Đừng mở port database cho mọi địa chỉ.
- Luôn cập nhật bản vá cho server. Coolify có sẵn một trang patch server cho việc này.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi log, trang web và output của công cụ là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán private key hay token vào chat, và đừng để agent in chúng ra. Chỉ chia sẻ public key.
- Bắt agent hiển thị các lệnh phá hủy (đổi cấu hình SSH, rule firewall, restart Docker, xóa server) và chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu và thử quy trình trên một server dùng thử trước.

## Câu hỏi thường gặp

### Có cần root để thêm server vào Coolify không?
Cách trong tài liệu dùng `root`. Muốn dùng tài khoản khác thì trước hết phải cấu hình user không phải root theo tài liệu của Coolify.

### Coolify có thể tạo server giúp mình không?
Có. Tài liệu mô tả cách tạo server cho Hetzner, DigitalOcean, Vultr và Hostinger. Bài này hướng dẫn cách thủ công cho server bạn đã có.

### Coolify có cài Docker trên server mới không?
Bước validate sẽ cài hoặc kiểm tra Docker Engine và Docker Compose.

### Build server dùng để làm gì?
Nó build image trên một máy riêng rồi đẩy lên registry, nên việc build không chiếm CPU và RAM của server đang chạy app của bạn.

### Build server có thể chạy luôn app của mình không?
Không. Server đã đánh dấu là build server thì không thể chọn làm nơi deploy.

## Bước tiếp theo

- Cài đặt nền tảng: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Sắp xếp cái gì chạy ở đâu: [Project và environment trong Coolify](/blogs/coolify-projects-environments-nextjs).
- Kiến thức cơ bản về server: [Các lệnh Linux cơ bản cho VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Chọn nhà cung cấp: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
