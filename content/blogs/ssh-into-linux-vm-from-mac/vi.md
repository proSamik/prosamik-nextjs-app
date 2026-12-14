---
title: Cách SSH vào Linux VM từ Mac: hướng dẫn từng bước
seoTitle: SSH vào Linux VM từ Mac: hướng dẫn từng bước
description: Cài OpenSSH trên Ubuntu, tìm IP của VM, đăng nhập từ macOS bằng key ed25519, siết bảo mật sshd và tạo tunnel tới MCP server chỉ chạy trên localhost.
category: Truy cập từ xa
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: ssh vào linux từ mac
keywords: [ssh vào linux vm từ mac, cài openssh server ubuntu, ssh-copy-id mac, ssh tunnel mcp, utm ubuntu ssh, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip là trình edit video bằng AI có thể kết nối MCP server, tiện khi bạn muốn biến bản quay màn hình terminal và desktop của một phiên Linux từ xa thành video hướng dẫn ngắn.
rankizzBlurb: Rankizz theo dõi thứ hạng từ khóa và các lần được trích dẫn trên AI search qua web app, REST API và MCP, để bạn biết bài hướng dẫn như thế này có được tìm thấy hay không.
---

Bài này đưa bạn từ một máy Ubuntu mới tinh tới lúc gõ `ssh linux-vm` từ Mac là vào được, dùng key, không cần mật khẩu, kèm một SSH tunnel tới MCP server chỉ lắng nghe trên localhost. Cách này áp dụng cho guest UTM, VM bất kỳ hoặc một máy Ubuntu riêng.

Các lệnh lấy từ tài liệu OpenSSH của Ubuntu và các công cụ OpenSSH tiêu chuẩn, mình kiểm tra ngày 2026-11-17. Mình chưa tự chạy trên một Linux VM. Mình đã SSH vào guest Windows 11 trên UTM của mình, bài đó nằm ở [SSH vào Windows VM từ Mac](/blogs/ssh-into-windows-vm-from-mac).

![Sơ đồ: trên Mac, MCP client hoặc curl gọi http://127.0.0.1:5200/mcp. ssh -N -L chuyển cổng 5200 của Mac qua SSH ở cổng 22 tới ssh.service trong VM Ubuntu, và ssh.service chỉ nhận key sau khi đặt PasswordAuthentication no trong một file drop-in. Tunnel kết thúc ở loopback của VM, 127.0.0.1:5200, nơi computer-use-linux lắng nghe với bearer token. Từ mạng chỉ vào được cổng 22.](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## Trả lời nhanh

1. Trên Ubuntu: `sudo apt install -y openssh-server && sudo systemctl enable --now ssh`
2. Tìm IP: `ip -br addr`
3. Trên Mac: `ssh-keygen -t ed25519` rồi `ssh-copy-id user@IP`
4. Đăng nhập bằng `ssh user@IP`
5. Tắt đăng nhập bằng mật khẩu bằng một file trong `/etc/ssh/sshd_config.d/`
6. Tunnel tới MCP server: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## Bước 1: Cài SSH server trên Ubuntu

Ubuntu Desktop không phải lúc nào cũng có sẵn SSH server. Hãy cài và cho nó tự chạy khi khởi động. Tên service trên Ubuntu là `ssh`, không phải `sshd`.

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

Bạn sẽ thấy `active (running)`. Nếu lúc đăng nhập sau đó báo `Connection refused` thì thường là do bước này.

## Bước 2: Tìm địa chỉ IP của VM

```bash
ip -br addr
```

Tìm dòng có trạng thái `UP` và địa chỉ dạng `192.168.x.x/24`. Trong UTM với Shared Network, guest thường nằm ở dải `192.168.x.x`; guest Windows của mình cũng dùng địa chỉ riêng `192.168.x.x`. Bạn cũng có thể chạy `utmctl ip-address "Ubuntu"` trên Mac, lệnh này có trong tài liệu UTM, nhưng mình chưa kiểm tra được định dạng kết quả. Theo trang mạng của UTM, Shared Network cho phép máy host và guest truy cập trực tiếp nhau. Mạng Host Only chặn truy cập internet, còn Bridged đưa VM vào mạng LAN của bạn.

## Bước 3: SSH vào từ Mac

macOS có sẵn `ssh`. Dùng tên người dùng bạn đã tạo trong Ubuntu.

```bash
ssh <user>@<vm-ip>
```

Lần kết nối đầu tiên sẽ hiện câu hỏi về fingerprint: `Are you sure you want to continue connecting (yes/no/[fingerprint])?`. Gõ `yes`. Sau đó nhập mật khẩu. Bạn sẽ vào tới dấu nhắc shell của Ubuntu.

## Bước 4: Chuyển sang xác thực bằng key

Key an toàn hơn mật khẩu và giúp các công cụ kết nối mà không bị hỏi. Tài liệu Ubuntu khuyên dùng ed25519.

Trên Mac:

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

Lệnh cuối sẽ cho bạn vào mà không hỏi mật khẩu tài khoản. Nếu bạn đã đặt passphrase cho key thì có thể nó sẽ hỏi passphrase. Nếu nó vẫn hỏi mật khẩu, hãy kiểm tra `~/.ssh/authorized_keys` trên VM không cho người khác ghi: `chmod go-w ~/.ssh/authorized_keys`.

## Bước 5: Thêm alias ngắn trong `~/.ssh/config`

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

Giờ bạn gõ `ssh linux-vm` là xong. Địa chỉ guest của UTM có thể đổi sau khi khởi động lại, nên nếu kết nối bị timeout thì hãy cập nhật `HostName`.

## Bước 6: Copy file bằng scp và rsync

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` chỉ gửi các file đã thay đổi, nên hợp hơn với dữ liệu test phải đẩy lên nhiều lần. Cả hai đều dùng chung SSH key.

## Bước 7: Chỉ mở firewall khi thật sự cần

Trên Ubuntu, `ufw` thường đang tắt. Kiểm tra bằng:

```bash
sudo ufw status
```

Nếu nó là `active`, hãy cho phép SSH trước khi làm gì khác, không thì bạn có thể tự khóa mình ở ngoài:

```bash
sudo ufw allow OpenSSH
```

Với SSH tunnel, bạn không cần mở cổng MCP nào cả.

## Bước 8: Tắt đăng nhập bằng mật khẩu sau khi key chạy ổn

Chỉ làm bước này sau khi bạn đã xác nhận đăng nhập bằng key ở một terminal thứ hai. Tài liệu Ubuntu dùng một file drop-in. File này được ưu tiên hơn `sshd_config` vì Ubuntu include `sshd_config.d/*.conf` ở đầu file và OpenSSH lấy giá trị đầu tiên nó đọc được.

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

`sshd -t` không in gì nếu cấu hình hợp lệ. Hãy giữ phiên hiện tại mở cho tới khi đăng nhập mới chạy được. Bạn có thể thêm `PermitRootLogin no` và một dòng `AllowUsers <user>`.

## Bước 9: Tunnel tới MCP server trên localhost

MCP server điều khiển desktop nên lắng nghe ở `127.0.0.1` bên trong VM. Port forward cục bộ cho phép Mac truy cập nó mà không mở gì trên mạng. Ví dụ, khi `computer-use-linux` đang chạy với `--listen 127.0.0.1:5200` ([cách cài ở đây](/blogs/linux-mcp-server-ubuntu-desktop-control)), hãy chạy lệnh này trên Mac:

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` nghĩa là không chạy lệnh từ xa, còn `-L` chuyển tiếp cổng 5200 của Mac sang cổng 5200 trên loopback của VM. Cứ để nó chạy. Ở một terminal khác trên Mac:

```bash
curl -i http://127.0.0.1:5200/mcp
```

Theo upstream, request không có bearer token sẽ trả về `401`, tức là tunnel đã chạm tới server. Sau đó hãy trỏ MCP client của bạn tới `http://127.0.0.1:5200/mcp` kèm bearer header. Muốn gọn hơn, bạn thêm `LocalForward 5200 127.0.0.1:5200` vào mục host `linux-vm`, rồi chạy `ssh -N linux-vm`.

Về lý thuyết, bạn cũng có thể dùng `ssh user@host computer-use-linux mcp` để chạy kiểu stdio. Mình chưa kiểm chứng được cách này có chạy với server điều khiển desktop không, vì server cần các biến `DISPLAY` và D-Bus của phiên desktop.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | Thiếu `openssh-server` hoặc nó đã dừng | `sudo apt install openssh-server`, `sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | Sai IP, VM đang tắt hoặc `ufw` chặn | Kiểm tra lại `ip -br addr`; `sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | Chưa cài `openssh-server` | `sudo apt install openssh-server` (unit trên Ubuntu tên là `ssh`) |
| `Permission denied (publickey)` | Chưa cài key hoặc sai quyền | `ssh-copy-id`; `chmod 700 ~/.ssh`; `chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM được dựng lại hoặc IP bị dùng lại | `ssh-keygen -R <vm-ip>`, rồi kết nối lại |
| `bind [127.0.0.1]:5200: Address already in use` | Cổng cục bộ đã bị chiếm | Chọn cổng cục bộ khác, ví dụ `-L 5201:127.0.0.1:5200` |
| Tunnel chạy nhưng `curl` bị treo | MCP server chưa chạy | Khởi động nó trong phiên desktop |
| Bị khóa ngoài sau khi siết bảo mật | Đã tắt mật khẩu mà chưa có key dùng được | Dùng console của VM trong UTM để sửa file drop-in |

## Bảo mật

SSH cho toàn quyền shell, nên hãy siết nó lại. Một MCP điều khiển desktop phía sau còn có thể click, gõ phím và đọc file.

- Dùng một user dùng một lần và một snapshot hoặc bản clone để có thể quay lại.
- Đừng để SSH key thật, thông tin đăng nhập cloud hay phiên trình duyệt trong VM.
- Tắt đăng nhập bằng mật khẩu khi key đã chạy. Đặt passphrase cho key.
- Không bao giờ forward cổng 22 hay cổng MCP qua router hoặc ra internet.
- Bind MCP server vào `127.0.0.1` và chỉ truy cập qua `-L`.
- Đừng dùng `-L 0.0.0.0:...` hoặc `-g`, vì chúng đưa cổng được forward ra cho cả mạng của bạn.

## Câu hỏi thường gặp

### Làm sao để SSH vào Linux VM từ Mac?
Cài `openssh-server` trong VM, tìm IP bằng `ip -br addr`, rồi chạy `ssh user@IP` trong Terminal của macOS. Dùng `ssh-copy-id` để chuyển sang đăng nhập bằng key.

### Service SSH trên Ubuntu tên là gì?
Tên là `ssh` (`ssh.service`), nên hãy dùng `sudo systemctl enable --now ssh`, giống như tài liệu của chính Ubuntu.

### Tại sao VM UTM của mình có địa chỉ 192.168.x.x?
Chế độ Shared Network của UTM đặt guest vào một mạng mà host định tuyến trực tiếp, và dải này khá điển hình cho nó. Tài liệu UTM mô tả chế độ này nhưng không nêu rõ dải địa chỉ.

### Từ Mac có truy cập được MCP server trên localhost không?
Được, bằng `ssh -N -L 5200:127.0.0.1:5200 user@IP`. Lúc đó client trên Mac dùng `http://127.0.0.1:5200/mcp`.

### Có nên để đăng nhập bằng mật khẩu?
Hãy tắt nó khi đăng nhập bằng key đã chạy. Thử một phiên mới trước khi khởi động lại `ssh`.

## Bước tiếp theo

Hãy cài server theo [hướng dẫn Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control) hoặc làm theo [hướng dẫn UTM](/blogs/utm-mcp-server-linux-test-automation). Nếu muốn tự xem desktop, dùng [RDP từ Mac sang Linux](/blogs/rdp-from-mac-to-linux).

Nếu bạn cũng viết những bài hướng dẫn như thế này, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi thứ hạng của chúng và việc chúng được AI search trích dẫn.
