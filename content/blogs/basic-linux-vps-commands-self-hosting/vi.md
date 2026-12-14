---
title: Dùng Linux VPS để self-host: lệnh cơ bản, htop và cron dọn Docker
seoTitle: Lệnh Linux VPS cơ bản: htop, dọn Docker, ufw
description: Các lệnh Linux VPS cho Coolify và Docker: SSH, cập nhật, htop, kiểm tra ổ đĩa, đọc log, tường lửa ufw và cron job dọn image Docker cùng build cache.
category: Triển khai
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: lệnh linux vps cơ bản
keywords: [lệnh linux vps cơ bản, htop, docker prune cron, xóa docker build cache, lệnh vps cho developer, self hosting linux, lệnh ssh, lệnh docker vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip quay và dựng video demo màn hình, nên bạn có thể ghi lại một phiên terminal thành clip hướng dẫn ngắn cho team.
rankizzBlurb: Rankizz theo dõi thứ hạng bài hướng dẫn của bạn và việc AI search có trích dẫn chúng không. Hữu ích khi bạn viết bài về server và muốn biết có ai tìm thấy không.
---

VPS là một server Linux mà bạn điều khiển qua SSH. Khoảng hai mươi lệnh là đủ cho gần như mọi việc khi self-host một app Next.js. Bài này liệt kê chúng theo đúng thứ tự bạn dùng: đăng nhập, cập nhật, kiểm tra tài nguyên, đọc log, xem Docker và đặt tường lửa. Bài cũng có `htop` để đọc danh sách tiến trình theo thời gian thực, cùng một cron job dọn image Docker cũ và build cache để ổ đĩa không bị đầy. Bài dành cho developer deploy bằng Coolify hoặc Docker thuần và chưa từng quản trị server.

Bài này nói về server Linux. Nếu laptop của bạn chạy macOS hoặc Windows, các lệnh trên máy local nằm ở [lệnh Terminal macOS cho developer](/blogs/macos-terminal-commands-for-developers) và [lệnh Windows PowerShell cho developer](/blogs/windows-powershell-commands-for-developers).

Mình dùng những lệnh này trên server chạy các app Next.js của mình qua Coolify. Phần tường lửa và Docker lấy từ tài liệu của Ubuntu, Docker và trang firewall của Coolify.

![Sơ đồ: các lệnh Linux VPS theo thứ tự bạn dùng. 1. Đăng nhập bằng ssh root@<server-ip>. 2. Cập nhật bằng apt update và apt upgrade -y. 3. Kiểm tra tài nguyên bằng df -h, free -h và htop. 4. Docker với docker ps, docker logs và docker system df. 5. Firewall với ufw allow 22 và ufw enable, cộng thêm firewall của nhà cung cấp, vì port đã publish sẽ lách qua ufw. 6. Một cron dọn dẹp hằng tuần với image và builder prune, until=168h và flock -n. Ô đỏ cảnh báo không bao giờ prune volume vì chúng có thể chứa dữ liệu database, còn ô xám ghi chú tính năng dọn dẹp có sẵn của Coolify: hằng ngày, ngưỡng ổ đĩa 80%, volume tắt mặc định.](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## Trả lời nhanh

Đăng nhập bằng `ssh root@<server-ip>`, chạy `apt update && apt upgrade -y`, kiểm tra dung lượng bằng `df -h` và bộ nhớ bằng `free -h`, theo dõi tiến trình bằng `htop`, liệt kê container bằng `docker ps`, đọc log bằng `docker logs`. Chỉ mở những cổng bạn cần bằng `ufw`, và nhớ rằng cổng Docker publish có thể vượt qua ufw. Hẹn giờ `docker image prune` và dọn build cache bằng cron, nhưng đừng bao giờ prune volume một cách mù quáng.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Hệ điều hành | Ubuntu LTS (lệnh họ Debian) |
| Truy cập | SSH bằng key |
| Công cụ | Docker Engine, do Coolify cài |
| Placeholder | `<server-ip>`, `<container-name>`, `my-app` |

Lệnh quản lý gói sẽ khác trên các bản phân phối khác. Coolify hỗ trợ hệ thống họ Debian, Red Hat, SUSE, Arch và Alpine, nhưng ví dụ ở đây dùng `apt`.

## 1. Đăng nhập bằng SSH

```bash
ssh root@<server-ip>
```

Nếu SSH nghe ở cổng khác, thêm `-p <port>`. Nên dùng đăng nhập bằng key. Tài liệu Coolify đặt `PubkeyAuthentication yes` và `PermitRootLogin prohibit-password` trong `/etc/ssh/sshd_config`, kiểm tra bằng `sshd -t`, và dặn giữ nguyên phiên cũ cho đến khi terminal thứ hai xác nhận đăng nhập mới chạy được.

Chép file lên server và chép về:

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. Cập nhật hệ thống

```bash
apt update
apt upgrade -y
```

`apt update` làm mới danh sách gói, còn `apt upgrade` cài các phiên bản mới hơn. Hãy reboot khi kernel được nâng cấp.

```bash
reboot
```

Phiên SSH sẽ bị ngắt khi reboot. Đợi một phút rồi đăng nhập lại.

## 3. Xem server đang làm gì

| Lệnh | Hiển thị gì |
| --- | --- |
| `uptime` | Tải và thời gian chạy |
| `df -h` | Dung lượng đĩa theo từng mount, dễ đọc |
| `free -h` | Bộ nhớ và swap |
| `top` | Tiến trình trực tiếp (nhấn `q` để thoát), hoặc dùng `htop` bên dưới |
| `du -sh /var/lib/docker` | Dung lượng dữ liệu Docker |

```bash
df -h
free -h
```

Bạn sẽ thấy dung lượng trống trên `/` và bộ nhớ khả dụng. Coolify yêu cầu tối thiểu 2 GB RAM và 10 GB đĩa trống. Nếu đĩa đầy, build và database sẽ lỗi theo những cách khó hiểu, nên khi có gì hỏng hãy kiểm tra `df -h` trước.

## 4. htop: xem cái gì đang ngốn CPU và RAM

`top` có sẵn ở mọi nơi, nhưng `htop` dễ đọc hơn. Nó là một gói riêng nên bạn cần cài trước.

```bash
apt install -y htop
htop
```

Phần trên màn hình có một thanh cho mỗi nhân CPU, một thanh bộ nhớ, một thanh swap, số task, load average và uptime. Bên dưới là bảng tiến trình. Đọc các cột như sau:

| Cột | Ý nghĩa |
| --- | --- |
| PID | ID tiến trình, con số bạn truyền cho `kill` |
| USER | User nào đang chạy nó |
| CPU% | Phần trăm của một nhân, nên tiến trình đa luồng bận có thể vượt 100 |
| MEM% | Phần trăm RAM vật lý |
| RES | Bộ nhớ thường trú mà tiến trình thực sự giữ |
| TIME+ | Tổng thời gian CPU đã dùng |
| Command | Dòng lệnh của tiến trình |

Các phím trong htop, theo thanh chú thích dưới màn hình và manual:

| Phím | Tác dụng |
| --- | --- |
| `F6` hoặc `<` `>` | Chọn cột sắp xếp, ví dụ MEM% hoặc CPU% |
| `F4` hoặc `\` | Lọc danh sách theo chữ |
| `F3` hoặc `/` | Tìm một tiến trình |
| `F5` hoặc `t` | Bật/tắt dạng cây, hiển thị tiến trình cha và con |
| `u` | Chỉ hiện tiến trình của một user |
| `F9` hoặc `k` | Gửi tín hiệu tới tiến trình đang chọn (mặc định là SIGTERM) |
| `F2` | Setup, để chỉnh cột và meter |
| `F10` hoặc `q` | Thoát |

Container Docker hiện trên host như các tiến trình bình thường, nên một tiến trình Node.js chạy loạn trong container sẽ lộ ra ở đây. Khi server chậm, hãy sắp xếp theo MEM% và nhìn thanh swap: swap dùng nhiều nghĩa là bạn hết RAM. Kill một tiến trình trong htop là kill nó trên host, nên hãy chắc nó không phải database của bạn trước khi nhấn `F9`.

Các lựa chọn khác: `top` (luôn có sẵn, nhấn `q` để thoát, `M` sắp xếp theo bộ nhớ, `P` theo CPU), `btop` (trình theo dõi có giao diện đồ họa, cài bằng `apt install btop` nếu bản Ubuntu của bạn có đóng gói) và `docker stats --no-stream` để xem số liệu từng container. Mình chưa benchmark các công cụ này với nhau.

## 5. File và quyền truy cập

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` và `chmod 600 ~/.ssh/authorized_keys` là các quyền mà hướng dẫn add server của Coolify dùng. Cẩn thận với `rm -rf`. Lệnh này xóa mà không hỏi và không có thùng rác, nên hãy kiểm tra lại đường dẫn trước khi nhấn enter.

## 6. Service và log

Hầu hết service hệ thống chạy dưới systemd.

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` cho biết service có đang chạy không. `journalctl -u <service>` đọc log của nó. Restart Docker sẽ khởi động lại container runtime, nên container có thể tạm thời không truy cập được. Tài liệu Coolify cũng nói điều tương tự ở phần validate server.

## 7. Lệnh Docker

Coolify chạy app của bạn dưới dạng container Docker, nên đây là những lệnh bạn sẽ dùng nhiều.

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| Lệnh | Công dụng |
| --- | --- |
| `docker ps` | Container đang chạy |
| `docker ps -a` | Gồm cả container đã dừng |
| `docker logs --tail 100 <name>` | 100 dòng log cuối |
| `docker logs -f <name>` | Theo dõi log trực tiếp |
| `docker stats --no-stream` | CPU và bộ nhớ của từng container |
| `docker exec -it <name> sh` | Mở shell bên trong container |

Tên container trong Coolify do hệ thống tự sinh, nên hãy copy từ `docker ps` thay vì đoán. Đừng dán tên container thật vào bài đăng hay đoạn chat công khai.

Nếu chính Coolify gặp trục trặc, `docker restart coolify` là lệnh mà tài liệu của nó đưa ra khi trang đăng ký hiện "Setup window closed".

## 8. Dọn dẹp ổ đĩa

Mỗi lần build đều để lại image. Hãy xem trước khi xóa.

```bash
docker system df
```

Coolify có tính năng Automated Docker cleanup trong tài liệu server của nó, nên hãy xem chỗ đó trước. Đừng tự chạy `docker system prune -a` trên server có những image bạn đang cần, vì nó xóa mọi image không được container đang chạy dùng.

## 9. Tường lửa với ufw

Trang firewall của Coolify liệt kê các cổng mà một server Coolify tự host cần: `22/tcp` (SSH), `80/tcp` và `443/tcp` (proxy), cùng `8000/tcp`, `6001/tcp`, `6002/tcp` để vào dashboard bằng IP. Ba cổng cuối có thể đóng khi dashboard đã chạy trên domain.

Tài liệu firewall của Ubuntu đưa ra các lệnh ufw này:

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

Hãy cho phép SSH trước khi bật tường lửa, nếu không bạn có thể tự khóa mình ở ngoài. Giữ phiên hiện tại mở trong khi thử từ phiên thứ hai.

Lưu ý quan trọng đến từ cả Docker và Coolify. Tài liệu Docker nói cổng container được publish xử lý ở bảng `nat`, nên lưu lượng bị chuyển hướng trước khi tới các chain mà ufw dùng, và rule ufw của bạn có thể bị bỏ qua. Vì vậy trang firewall của Coolify khuyên đừng chỉ dựa vào UFW thuần mà nên dùng firewall của nhà cung cấp, hoặc công cụ cộng đồng ufw-docker nếu không có. Dù chọn cách nào, hãy kiểm tra từ bên ngoài server bằng quét cổng hoặc một lệnh `curl` đơn giản.

Nên `ufw` là lớp bên trong, không phải lớp duy nhất. Hãy tạo thêm firewall trong dashboard của nhà cung cấp (Hetzner Cloud Firewall, hoặc firewall trong hPanel của Hostinger). Nó chạy bên ngoài server của bạn, nên các lần brute-force và quét cổng bị chặn trước khi chạm tới server, và server phía sau không bị đánh sập bởi lưu lượng đó. Giữ cả hai với cùng rule. Nếu muốn đóng hẳn các cổng web, hãy đặt một [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) phía trước server.

## 10. User và vệ sinh SSH

```bash
adduser deploy
usermod -aG sudo deploy
```

Dùng user không phải root là thông lệ tốt, nhưng cách add server được Coolify ghi trong tài liệu dùng `root`, còn tài khoản khác cần thiết lập non-root của nó trước. Hãy quyết định điều này trước khi thêm server vào Coolify.

## 11. Cron job dọn Docker và build cache cũ

Image cũ và build cache là lý do thường gặp nhất khiến server Coolify hết đĩa. Một cron job có thể prune chúng theo lịch. Trước tiên hãy xem số liệu, sau đó prune có bộ lọc, rồi mới đặt lịch.

### Kiểm tra trước khi prune

```bash
df -h /
docker system df
```

`docker system df` chia mức dùng của Docker thành image, container, volume cục bộ và build cache, đồng thời cho biết mỗi phần có thể thu hồi bao nhiêu. Nếu build cache hoặc image cũ là những dòng lớn, prune chúng về nguyên tắc là an toàn. Nếu volume cục bộ là dòng lớn nhất thì dừng lại: volume có thể chứa dữ liệu database của bạn.

### Lệnh prune có giới hạn tuổi

Tài liệu pruning của Docker mô tả các lệnh này. Mỗi lệnh đều hỏi xác nhận trừ khi bạn thêm `-f`.

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` giữ lại mọi thứ được tạo trong bảy ngày gần nhất, nhờ đó bảo vệ image bạn vừa deploy và bản rollback. `docker image prune` không có `-a` chỉ xóa dangling image, tức image không có tag và không được dùng. Với `-a`, nó xóa mọi image không được container nào đang tồn tại dùng và cũ hơn bộ lọc. Trang pruning của Docker có ghi `docker buildx prune` cho build cache. `docker builder prune` là lệnh cùng loại, nhưng mình chưa kiểm chứng các flag của nó trên trang đó, nên hãy chạy `docker builder prune --help` trên server của bạn trước. `docker system prune --filter "until=168h"` gộp container đã dừng, network không dùng, dangling image và build cache không dùng vào một lệnh. Mặc định nó không đụng tới volume.

### Vì sao không nên prune volume một cách mù quáng

Tài liệu Docker nói volume không bao giờ bị xóa tự động vì có thể làm mất dữ liệu. `docker system prune --volumes` và `docker volume prune` xóa các anonymous volume không container nào dùng, còn với `-a` thì xóa cả named volume. Volume của một container database đã dừng trông như "không dùng" trong lúc container đang dừng, nên prune sai thời điểm có thể xóa mất database. Tài liệu cleanup của Coolify cũng nói vậy: tùy chọn "Delete unused volumes" mặc định tắt và bạn nên backup volume trước. Đừng đưa volume vào cron job.

### Cú pháp crontab và `crontab -e`

Một dòng crontab có năm trường thời gian rồi đến lệnh: phút, giờ, ngày trong tháng, tháng, ngày trong tuần.

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

Dòng đó chạy lúc 03:30 mỗi Chủ nhật. Sửa crontab của chính bạn bằng `crontab -e`, xem bằng `crontab -l`. Hãy dùng một script để lệnh luôn ngắn và dễ test.

### Script dọn dẹp an toàn có lock và log

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

Sau đó thêm lịch bằng `crontab -e`, bọc trong `flock` để hai lần chạy không bao giờ chồng nhau nếu một lần chạy chậm:

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` thoát ngay thay vì chờ khi lock đang bị giữ. Hãy chạy script bằng tay một lần và đọc `/var/log/docker-cleanup.log` trước khi tin vào lịch. Cron dùng môi trường tối giản, nên hãy dùng đường dẫn tuyệt đối và kiểm tra `docker` có trong PATH của crontab nếu log hiện `docker: command not found`.

### Cleanup có sẵn của Coolify

Coolify có Docker cleanup tích hợp cho từng server. Tài liệu mô tả tần suất cleanup (mặc định `0 0 * * *`, mỗi ngày một lần lúc nửa đêm), trigger là "Run on every schedule" hoặc "Only above disk threshold", ngưỡng đĩa mặc định 80, và các công tắc Advanced cleanup: "Delete unused volumes" và "Delete unused networks" (cả hai mặc định tắt) và "Delete all old images" (mặc định Coolify giữ lại các image dùng để rollback). Ngoài ra còn có thao tác thủ công "Run cleanup". Nếu dùng Coolify, hãy bắt đầu với các cài đặt này và chỉ thêm cron job riêng cho phần chúng không bao phủ, ví dụ build cache trên server build riêng. Chạy cả hai vẫn an toàn miễn là không cái nào prune volume.

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Cách xử lý |
| --- | --- | --- |
| Đĩa đầy | Build và database lỗi | `df -h`, sau đó dọn image và log cũ |
| Hết bộ nhớ | Kernel kill tiến trình | `free -h`, thêm RAM hoặc swap, chuyển build sang nơi khác |
| Bật tường lửa trước khi cho phép SSH | Bạn mất quyền truy cập | Dùng console của nhà cung cấp để sửa rule |
| `reboot` giữa lúc deploy | Deploy lỗi | Đợi deploy xong |
| Rule ufw cho cổng container đã publish | Cổng vẫn có thể truy cập được | Dùng firewall của nhà cung cấp |
| `docker logs -f` chạy quá lâu | Terminal bị tràn log | Dùng `--tail` và Ctrl+C |
| Cron prune chạy đúng lúc deploy | Cache hoặc image có thể bị xóa giữa lúc build | Chạy vào giờ vắng với bộ lọc `until` |
| `docker system prune --volumes` trong cron | Có thể xóa volume dữ liệu | Không bao giờ đặt lịch |

## Xử lý sự cố

| Lỗi | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `Permission denied (publickey)` | Key chưa có trong `authorized_keys` hoặc sai key | Thêm lại public key, kiểm tra quyền 700 và 600 |
| `Connection refused` | OpenSSH không chạy hoặc khác cổng | Khởi động nó, dùng `-p <port>` |
| `Connection timed out` | Firewall chặn SSH hoặc sai địa chỉ | Kiểm tra firewall nhà cung cấp và IP |
| `No space left on device` | Đĩa đầy | `df -h`, `docker system df`, dọn dẹp |
| `Cannot connect to the Docker daemon` | Docker không chạy | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | Có tiến trình apt khác đang chạy | Đợi rồi thử lại |
| `docker: command not found` trong log cron | Cron có PATH tối giản | Dùng đường dẫn đầy đủ tới `docker` hoặc đặt PATH trong script |
| Cron job không bao giờ chạy | Lỗi cú pháp hoặc script không có quyền thực thi | `crontab -l`, `chmod +x`, kiểm tra `/var/log/docker-cleanup.log` |

## Bảo mật

- Dùng SSH key và tắt đăng nhập root bằng mật khẩu khi key đã chạy được.
- Chỉ mở những cổng bạn dùng, và đóng 8000, 6001, 6002 khi dashboard đã chạy trên domain.
- Dùng firewall của nhà cung cấp đặt phía trước Docker.
- Luôn cập nhật hệ thống.
- Chạy `df -h` và `docker system df` trước, và đừng bao giờ để job theo lịch prune volume.
- Không bao giờ dán private key hay token vào phiên terminal mà bạn đang quay hoặc chia sẻ.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng dán secret vào chat và đừng để agent in chúng ra. Kiểm tra output lệnh bạn chia sẻ không chứa token.
- Bắt nó hiển thị các lệnh phá hủy (`rm -rf`, mọi lệnh `prune`, sửa crontab, đổi tường lửa, reboot) và chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu: server không phải production trước, và nếu được thì dùng user bị giới hạn.

## Câu hỏi thường gặp

### Cần những lệnh Linux nào để vận hành một VPS?
`ssh`, `apt update && apt upgrade`, `df -h`, `free -h`, `systemctl`, `journalctl`, `docker ps`, `docker logs` và `ufw`. Chúng bao phủ đăng nhập, cập nhật, kiểm tra tình trạng, log và tường lửa.

### Làm sao biết vì sao container của tôi bị lỗi?
Chạy `docker ps -a` để tìm nó, sau đó `docker logs --tail 100 <container-name>`.

### ufw có đủ để bảo vệ container Docker không?
Không. Tài liệu Docker nói cổng đã publish có thể vượt qua rule ufw. Hãy dùng firewall của nhà cung cấp, như tài liệu Coolify khuyên.

### Coolify cần bao nhiêu đĩa và RAM?
Tài liệu ghi mức tối thiểu là 2 nhân CPU, 2 GB RAM và 10 GB đĩa trống.

### Làm sao xóa tự động image Docker cũ và build cache?
Đặt lịch `docker image prune -a --filter "until=168h" -f` và một lệnh dọn build cache bằng cron, bọc trong `flock -n`, rồi ghi log output. Kiểm tra `docker system df` trước và đừng bao giờ gồm volume. Coolify cũng có cài đặt cleanup riêng cho từng server.

### Chạy docker system prune có an toàn không?
Khi có bộ lọc `until` và không có `--volumes` thì nhìn chung là an toàn, vì nó xóa container đã dừng, network không dùng, dangling image và build cache không dùng. Tuy nhiên container đã dừng mà bạn muốn giữ cũng bị xóa, nên hãy đọc kỹ câu hỏi xác nhận.

### htop là gì và thoát nó thế nào?
`htop` là trình xem tiến trình tương tác. Nhấn `F10` hoặc `q` để thoát.

### Làm sao để không tự khóa mình khỏi SSH?
Cho phép SSH trước, giữ một phiên mở và thử đăng nhập lần hai trước khi đóng phiên đầu.

## Bước tiếp theo

- Áp dụng các lệnh vào thực tế: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Thêm một máy nữa: [Thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify).
- Lệnh cho máy local: [lệnh Terminal macOS](/blogs/macos-terminal-commands-for-developers) và [lệnh Windows PowerShell](/blogs/windows-powershell-commands-for-developers).
- Chọn nhà cung cấp: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).
