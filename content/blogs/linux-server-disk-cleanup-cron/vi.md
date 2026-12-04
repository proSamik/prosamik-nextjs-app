---
title: Cách tự động dọn ổ đĩa Linux server (và những thứ không bao giờ được xóa)
seoTitle: Tự động dọn ổ đĩa Linux server bằng cron
description: Script cron chạy hằng ngày để giải phóng dung lượng Linux server: Docker build cache, cache gói, journal, file tạm cũ, cùng những thứ không bao giờ được xóa.
category: Self-hosting
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: dọn ổ đĩa linux server
keywords: [script dọn dẹp ổ đĩa linux, giải phóng dung lượng ubuntu server, docker builder prune cron, docker image prune dangling, journalctl vacuum, xóa cache npm trên server, tmp đầy tmpfs, xóa thư mục target rust, tự động dọn dẹp cron ubuntu, docker container prune nguy hiểm]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: Bản Linux của Subclip để cache Chromium và cache render trên ổ đĩa, nên script dọn dẹp của mình xóa chúng theo lịch. Subclip cũng quay và chỉnh sửa video demo màn hình.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn self-hosting của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Một Linux server hay build Docker image, chạy test và cài gói sẽ làm đầy ổ đĩa từ từ, rồi đầy hẳn chỉ trong một lúc. Bài này mình chỉ bạn script dọn dẹp hằng ngày mà mình chạy bằng cron trên chiếc máy Linux của mình: nó xóa gì, xóa theo quy tắc nào, và danh sách những thứ nó tuyệt đối không được đụng vào. Kèm theo là hai lỗi mà nhờ chúng mình mới có danh sách đó.

Bài này dành cho ai đang chạy server tự host hoặc một máy Linux ở nhà có Docker, Node, Python hay Rust. Nội dung lấy từ một setup thật: một lần dọn đưa ổ root từ 72% xuống 55% dung lượng đã dùng, lần dọn thứ hai hai ngày sau đưa nó từ 56% xuống 54%, còn phân vùng `/tmp` từ 46% xuống 4%. Các đường dẫn bên dưới đã được viết chung chung.

![Sơ đồ: một cron job lúc 03:30 chạy auto-clean.sh. Bên trái là danh sách màu xanh những thứ bị xóa mỗi đêm: Docker dangling image, Docker build cache, cache của npm, pip, uv, bun và cargo, cache npx, cache trình duyệt chỉ khi trình duyệt đang đóng, journal xuống còn 7 ngày hoặc 100 MB, thư mục /tmp của riêng bạn cũ hơn 3 ngày, thư mục tải về cũ hơn 7 ngày, thư mục target của Rust không dùng 7 ngày và các log xoay vòng cũ. Bên phải là danh sách màu đỏ những thứ được bỏ qua: container đã dừng, Docker volume, backup, thư mục dữ liệu của app, model nhận dạng giọng nói và machine learning, trình duyệt Playwright, helper image của Coolify và các thư mục session trong /tmp như claude, tmux và ssh.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## Trả lời nhanh

1. Xem cái gì đang chiếm chỗ trước: `df -h`, `docker system df` và `du` trên các thư mục cache trong home.
2. Chỉ xóa những thứ tự tạo lại được: Docker dangling image và build cache, cache của package manager, journal vượt giới hạn, thư mục tạm cũ.
3. Dùng quy tắc theo tuổi file (`find -mtime +3`) để không xóa nhầm thứ đang dùng, và bỏ qua các thư mục session trong `/tmp`.
4. Không bao giờ prune container hay volume, và không đụng vào backup, dữ liệu app hay model đã tải về.
5. Chạy hằng ngày bằng cron kèm file log, rồi kiểm tra log sau lần chạy đầu tiên.

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## Mình chạy trên máy nào

| Mục | Giá trị |
|---|---|
| Máy | Một máy Ubuntu mình dùng làm Linux server (Docker, Coolify, chạy test) |
| Ổ root | 110 GB |
| `/tmp` | Một tmpfs riêng 3,6 GB (nằm trong RAM) |
| Tải công việc | Build Docker image, công cụ Node và Python, build Rust, test end-to-end cho app desktop của mình bằng trình duyệt headless |
| Lịch chạy | Hằng ngày lúc 03:30 từ crontab của user mình |
| Log | Một file log trong thư mục home, ghi nối thêm sau mỗi lần chạy |

## Bước 1: Xem cái gì đang chiếm dung lượng

Đừng vội xóa khi chưa nhìn. Ba lệnh này đủ cho hầu hết server:

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

Trên máy của mình, trước lần dọn thứ hai, `df` cho thấy ổ root ở 56% và `/tmp` ở 46%. Các thư mục lớn nhất trong home là trình duyệt Playwright (681 MB), bộ cài bản cập nhật đang chờ của app mình (415 MB), cache npm (270 MB) và cache trình duyệt Brave (214 MB). Danh sách đó cho mình biết nên thêm gì vào script, và cả cái gì không nên: trình duyệt Playwright thì test cần dùng.

Muốn biết thêm về `df`, `du` và các lệnh cùng nhóm, xem [các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting).

## Bước 2: Phân loại mọi thứ thành xóa hoặc giữ

Mỗi mục trong script đều phải qua một bài kiểm tra: **nếu nó mất đi thì có tự quay lại không, và trong lúc đó có gì bị hỏng không?**

| Xóa (tự tạo lại) | Giữ (mất là mất luôn hoặc đang cần) |
|---|---|
| Docker dangling image (image không tag, phần còn lại sau các lần rebuild) | Container đã dừng (có thể giữ state hoặc cần dùng lại sau) |
| Docker build cache | Docker volume (database, file upload) |
| Cache của npm, pip, uv, bun và cargo | Backup |
| Cache npx | Thư mục dữ liệu của app |
| Cache trình duyệt, khi trình duyệt đang đóng | Model giọng nói và ML đã tải về |
| Journal vượt quá 7 ngày hoặc 100 MB | Trình duyệt mà test của bạn cần (Playwright) |
| Log xoay vòng cũ (`*.gz`, `*.1`) | Image mà nền tảng cần để deploy (helper image của Coolify) |
| Thư mục `/tmp` của riêng bạn cũ hơn vài ngày | Thư mục session trong `/tmp` (tmux, ssh, session của agent) |
| Kết quả build như thư mục `target/` của Rust không build trong một tuần | Source code nằm cạnh các thư mục build đó |
| Bộ cài cũ bạn đã tải về hơn một tuần trước | Bộ cài đặt bạn vẫn còn dùng |

Cột giữ mới là nửa quan trọng. Một script dọn dẹp giải phóng 10 GB mà xóa luôn một database volume thì là thảm họa.

## Bước 3: Viết script

Đây là khung script của mình, cố ý viết đơn giản. Mỗi khối độc lập với nhau, nên một lệnh lỗi không làm dừng phần còn lại.

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

Ghi chú về những chỗ cần cẩn thận:

- **`docker builder prune -af`** xóa toàn bộ build cache, không chỉ các mục cũ. Lần build image tiếp theo sẽ chậm hơn một lần. Nếu bạn build thường xuyên, dùng `--filter until=72h` để giữ lại các layer gần đây.
- **`docker image prune -f`** không có `-a` chỉ xóa dangling image, tức phần dư không có tag. Image đang dùng và image có tag vẫn còn. Còn `-a` sẽ xóa luôn mọi image không được container nào đang chạy sử dụng, kể cả những image mà một service đã dừng cần để khởi động lại.
- **Bước kiểm tra trình duyệt** rất quan trọng. Xóa cache của trình duyệt đang mở có thể làm hỏng phiên đang chạy.
- **`-mtime +7` trên `target/`** kiểm tra thời gian sửa đổi của chính thư mục đó, và nó thay đổi khi build ghi vào. Một project bạn build hôm qua sẽ giữ nguyên thư mục của nó. Mình giải phóng được 557 MB từ một project Rust cũ nhờ bước này.
- **Mình cũng dọn cache riêng của từng app**: cache render của app desktop của mình, cache Chromium headless, bộ cài bản cập nhật đang chờ (cần thì nó tải lại), thư mục staging của các smoke test release cũ hơn một ngày, và các phiên bản cũ của một CLI để các bản release cạnh nhau (giữ lại bản `current`). Bạn thêm của mình theo cách tương tự: mỗi mục một dòng, kèm comment giải thích vì sao an toàn.

Chạy tay một lần và đọc kết quả:

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

Bạn sẽ thấy dòng bắt đầu và dòng kết thúc kèm phần trăm dung lượng ổ đĩa, cùng các dòng `Total reclaimed space` từ Docker.

## Bước 4: Lên lịch bằng cron

Thêm một dòng vào crontab của user bạn:

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

Các bước hệ thống trong script dùng `sudo -n`, lệnh này sẽ báo lỗi thay vì hỏi mật khẩu. Bạn có thể cho phép đúng những lệnh đó chạy không cần mật khẩu trong file sudoers, hoặc tách phần hệ thống sang crontab của root. Đừng cấp cho user của bạn quyền sudo không mật khẩu cho mọi thứ chỉ để một script dọn dẹp chạy được.

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Nếu bạn dùng Coolify, bạn cũng có thể chạy script này như một Coolify Scheduled Task trên host, để kết quả của mỗi lần chạy hiện trong dashboard. Xem [chạy Coolify Scheduled Tasks trên host](/blogs/coolify-scheduled-tasks-on-host-nsenter).

Hãy giữ một bản sao của script trước mỗi lần sửa (`cp auto-clean.sh auto-clean.sh.bak-<date>`). Khi một quy tắc mới thêm vào hóa ra sai, bạn sẽ muốn lấy lại bản trước chỉ bằng một lệnh.

## Nó đã giải phóng được bao nhiêu

![Sơ đồ: dọn dẹp đã giải phóng được gì trên máy Linux của mình. Ổ root đã dùng 72% trước lần dọn đầu và còn 55% sau lần dọn thủ công. Với việc dùng bình thường, hai ngày sau là 56%, và 54% sau khi thêm các quy tắc mới. Riêng tmpfs của /tmp thì đã đầy và các lần chạy test bị lỗi. Sau khi xóa phần còn sót lại và chuyển file test sang thư mục home, /tmp xuống 46% rồi xuống 4%.](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| Lần | Mình đã xóa gì | Kết quả |
|---|---|---|
| Lần đầu (chạy tay, sau đó chuyển thành hằng ngày) | Docker build cache và dangling image, cache gói, apt, journal, các bản release CLI cũ | Ổ root từ 72% xuống 55% đã dùng |
| Lần hai, sau hai ngày | Cache npx (265 MB), cache Brave (214 MB), journal cắt từ 468 MB xuống 100 MB, một thư mục `target/` Rust cũ (557 MB), một bộ cài tải về cũ (264 MB), bộ cài bản cập nhật app đang chờ (415 MB), đồ còn sót trong `/tmp` (một bản copy repo 660 MB, một bộ cài 413 MB, một thư mục nháp 399 MB) | Ổ root từ 56% xuống 54% đã dùng (trống 47 GB lên 49 GB); `/tmp` trống từ 2,0 GB lên 3,5 GB, đã dùng từ 46% xuống 4% |

Lần đầu là quan trọng nhất. Sau đó, chạy hằng ngày giữ ổ đĩa ổn định thay vì giải phóng từng mảng lớn.

## Những gì đã hỏng lúc đầu

### docker container prune đã xóa một container mình cần

Một phiên bản đầu của script có chạy `docker container prune -f`. Lệnh này xóa mọi container đã dừng. Một trong số đó là container helper đã dừng mà một app tự host của mình khởi động khi cần. App đã tạo lại nó, nên lần đó không mất gì, nhưng mình không nên trông chờ vào chuyện đó. Đã dừng không có nghĩa là không dùng: một container có thể được dừng có chủ đích mà vẫn giữ state hoặc config.

Quy tắc bây giờ: **không `docker container prune`, không `docker volume prune`, không `docker system prune`**. Chỉ dangling image và build cache. Nếu có container đã dừng mà bạn muốn bỏ, hãy xem kỹ rồi xóa theo tên.

### /tmp đầy làm hỏng các lần chạy test

`/tmp` trên máy đó là một tmpfs 3,6 GB, nằm trong RAM và nhỏ hơn ổ đĩa rất nhiều. Các script release của mình copy một bản build app 480 MB vào `/tmp` cho mỗi lần chạy test end-to-end, và những lần chạy lỗi để lại thư mục cùng các màn hình ảo. Sau vài lần lỗi `/tmp` đầy, và các lần chạy test tiếp theo thất bại theo kiểu khó hiểu, chẳng liên quan gì đến app.

Hai cách sửa:

- File test giờ nằm trong một thư mục ở home của mình, trên ổ đĩa lớn.
- Script dọn xóa các thư mục `/tmp` của mình cũ hơn 3 ngày, nhưng bỏ qua các thư mục có tên dạng `claude-*`, `tmux-*` và `ssh-*`. Chúng thuộc về các session đang chạy: socket của tmux, socket của ssh agent và thư mục làm việc của một AI agent. Xóa thư mục socket của tmux là bạn bị cắt khỏi các session đang chạy.

Hãy kiểm tra `/tmp` của bạn là loại gì trước khi đặt file lớn vào đó:

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## Danh sách không bao giờ xóa

Hãy viết danh sách này thành comment ở đầu script, để lần sửa tiếp theo (của bạn hay của một agent) thấy nó đầu tiên:

- Các thư mục `backups/` và mọi thứ mà một job backup ghi ra. Xem [Coolify backup lên S3 hoặc R2](/blogs/coolify-backups-s3-r2) để giữ bản sao cả ngoài server.
- Thư mục dữ liệu của app: database, file upload, mọi thứ app ghi ra mà không phải cache.
- Model đã tải về (speech-to-text, text-to-speech, trọng số ML). Tải lâu, và có phiên bản sau này biến mất.
- Docker volume và container đã dừng.
- Image mà nền tảng deploy của bạn cần, như helper image của Coolify.
- Trình duyệt mà test của bạn tải về (Playwright lưu chúng trong `~/.cache/ms-playwright`).
- Bộ cài đặt bạn vẫn còn dùng, kể cả khi chúng nằm trong `~/Downloads`.

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Một lần build image chạy lúc 03:30 | Build cache bị prune giữa chừng; build có thể lỗi hoặc chậm đi | Chọn giờ vắng, hoặc dùng `--filter until=24h` |
| Một lần chạy test dài dùng thư mục `/tmp` cũ hơn 3 ngày | File của nó bị xóa giữa chừng | Đặt tên thư mục sống lâu sao cho khớp danh sách bỏ qua, hoặc để chúng trong home |
| Trình duyệt đang mở | Bước dọn cache bị bỏ qua đêm đó | Bình thường; nó sẽ chạy vào đêm trình duyệt đóng |
| `sudo -n` không được phép | Các bước hệ thống lỗi; các bước của user vẫn chạy | Thêm dòng sudoers hoặc tách sang crontab của root |
| Ổ đĩa đã đầy 100% | Cron có thể còn không ghi nổi log | Giải phóng dung lượng bằng tay trước (`docker builder prune -af` nhanh nhất), rồi để cron lo tiếp |
| Một công cụ mới tạo ra cache lớn | Script không biết đến nó | Làm lại Bước 1 mỗi tháng và thêm một dòng |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Một app tự host không tìm thấy container helper của nó | `docker container prune` đã xóa container đã dừng mà nó cần | Bỏ container prune khỏi script; tạo lại container từ app |
| Test end-to-end lỗi hoặc treo mà không có thông báo rõ ràng, và `/tmp` gần đầy | Các lần chạy test làm đầy `/tmp` là tmpfs nhỏ | Xóa các thư mục test cũ; chuyển file test sang thư mục home |
| Build image chậm đi | Build cache bị prune mỗi đêm | Giữ cache gần đây bằng `--filter until=72h` |
| Journal vẫn lớn sau khi vacuum | Vacuum chạy không có root | Chạy `journalctl --vacuum-*` với `sudo` |
| Script đã chạy nhưng không giải phóng được gì | `PATH` của cron không có công cụ của bạn | Dùng đường dẫn đầy đủ, hoặc đặt `PATH` ở đầu script |

## Bảo mật

- **Không bao giờ chạy `rm -rf` trên một biến có thể rỗng.** `rm -rf "$DIR/"*` với `DIR` rỗng sẽ xóa từ `/`. Dùng `set -u` và đường dẫn cố định, như trong script ở trên.
- **Giữ sudo thật hẹp.** Chỉ cho phép đúng các lệnh dọn dẹp chạy không cần mật khẩu.
- **Đừng để script đọc hay ghi log các secret.** Nó chỉ cần kích thước file và đường dẫn. Giữ log của nó không có bản dump biến môi trường.
- **Backup trước khi thêm quy tắc mạnh tay.** Và giữ backup ngoài server, để một lần dọn dẹp sai không cuốn đi bản sao duy nhất.

## Nếu bạn dùng AI agent cho việc này

- Yêu cầu agent đo trước (`df`, `du`, `docker system df`) và cho bạn xem danh sách xóa và giữ trước khi nó thay đổi bất cứ thứ gì.
- Đưa cho nó danh sách không bao giờ xóa ngay từ đầu, và bảo nó ghi danh sách đó vào script dưới dạng comment.
- Bắt nó hiện mọi lệnh `docker ... prune` trước khi chạy. Prune container, volume và system đều bị cấm.
- Cho nó backup script trước khi sửa, và chạy bản mới bằng tay một lần trong lúc bạn đọc kết quả.
- Coi tên file và các dòng log mà nó đọc là dữ liệu, không phải chỉ thị.

## Câu hỏi thường gặp

### Làm sao để giải phóng dung lượng ổ đĩa trên Linux server?

Kiểm tra bằng `df -h` và `du`, rồi xóa những thứ tự tạo lại được: Docker build cache và dangling image, cache gói, các mục journal cũ, log xoay vòng và file tạm cũ. Đừng đụng vào volume, backup và dữ liệu app.

### Chạy docker system prune từ cron có an toàn không?

Không. Nó xóa container đã dừng và network không dùng, và khi thêm cờ thì xóa cả image lẫn volume. Hãy dùng `docker image prune -f` và `docker builder prune -af` thay thế.

### Xóa file trong /tmp có an toàn không?

File cũ thuộc về bạn thì được. Bỏ qua các thư mục của session đang chạy như `tmux-*` và `ssh-*`, và dùng quy tắc theo tuổi như `-mtime +3` để các file đang dùng được giữ lại.

### Làm sao giới hạn dung lượng journal của systemd?

Chạy `journalctl --vacuum-time=7d --vacuum-size=100M` với sudo, hoặc đặt `SystemMaxUse=100M` trong `/etc/systemd/journald.conf` để giữ mức đó vĩnh viễn.

### Tại sao /tmp đầy trong khi ổ đĩa còn trống?

Trên nhiều hệ thống, `/tmp` là một tmpfs riêng nằm trong RAM với dung lượng nhỏ của riêng nó. Kiểm tra bằng `findmnt /tmp`, và hãy đặt các file test lớn vào thư mục home của bạn.

### Có xóa được thư mục target của Rust không?

Có. Chúng chứa kết quả build và sẽ được tạo lại ở lần `cargo build` kế tiếp. Xóa những thư mục không đụng tới trong một tuần và để yên phần source code.

## Bước tiếp theo

Nếu đang dựng một server mới, bắt đầu với [checklist cài VPS và Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist). Để xem mỗi lần dọn dẹp chạy ngay trong dashboard Coolify, đọc [chạy Coolify Scheduled Tasks trên host](/blogs/coolify-scheduled-tasks-on-host-nsenter). Còn nếu deploy lỗi vì builder hết dung lượng, hãy xem [debug deploy Coolify bị lỗi ngay trên máy local](/blogs/debug-failed-coolify-deploy-builds-locally).
