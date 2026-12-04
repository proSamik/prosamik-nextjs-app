---
title: Chạy Figma MCP server 24/7 trên Linux VPS headless
seoTitle: Chạy Figma MCP server trên Linux VPS headless
description: Chạy Figma, Figma MCP server miễn phí và plugin của nó trên Linux VPS không màn hình bằng Xvfb và systemd, để Claude Code, Codex và bot chỉnh Figma 24/7.
category: MCP server
publishedAt: 2026-11-26T14:48:07+05:30
updatedAt: 2026-11-26T14:48:07+05:30
readTime: 13 min
primaryKeyword: figma mcp server linux
keywords: [figma mcp server, figma headless, chạy figma trên linux server, figma mcp claude code, xuất hàng loạt figma, xvfb figma, tự động hóa figma trên vps, talk to figma mcp]
related: [linux-mcp-server-ubuntu-desktop-control, hetzner-hostinger-vps-coolify-install-checklist, basic-linux-vps-commands-self-hosting, cloudflare-tunnel-guide]
subclipBlurb: Subclip là trình edit video bằng AI có kết nối MCP server, nên thumbnail agent dựng trong Figma có thể nằm cạnh video nó edit cho cùng một lần đăng.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn về Figma và MCP của bạn có lên hạng và được AI search trích dẫn không, có web app, REST API và MCP.
---

Sau bài này, một server Linux sẽ chạy app Figma desktop thật mà không cần màn hình, đã đăng nhập sẵn và mở sẵn một file của bạn, suốt ngày đêm. Claude Code, Codex hoặc một bot chạy trong Docker trên cùng server có thể đọc file đó, tạo và chỉnh style frame, đổi tên layer và xuất hàng trăm frame ra PNG qua một MCP server miễn phí. Nếu server khởi động lại hoặc Figma bị crash, một watchdog sẽ đưa mọi thứ về trạng thái cũ.

Bài này viết từ setup mình đang chạy: một server Ubuntu 26.04 x86_64, nơi một bot chỉnh file Figma có 300 thumbnail rồi xuất hàng loạt. Toàn bộ là mã nguồn mở trong [claude-code-figma-free-mcp-server-plugin](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin), bản fork của mình từ dự án Talk to Figma MCP, kèm script cài đặt và các systemd unit dùng bên dưới.

## Trả lời nhanh

1. Trên VPS Ubuntu hoặc Debian, clone repo vào `~/claude-code-figma-free-mcp-server-plugin` rồi chạy `deploy/linux/install.sh`. Script cài Xvfb, xdotool, figma-linux và Bun, đăng ký plugin và bật các service.
2. Đặt file cần mở trong `~/.config/claude-code-figma/env` (`FIGMA_FILE_URL`).
3. Đăng nhập Figma một lần mà không cần màn hình: chạy `figma-login.sh url`, duyệt link trên trình duyệt của bạn, rồi chạy `figma-login.sh redeem 'figma://...'`.
4. Chạy `systemctl --user start figma-autostart` rồi đọc channel từ `~/.local/state/claude-code-figma/channel`.
5. Trỏ agent tới `node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js` và bảo nó `join_channel` với channel đó.

## Tại sao lại chạy Figma trên server

Một agent chỉnh Figma qua plugin cần app Figma desktop đang mở, đã đăng nhập và plugin đang chạy. Trên laptop, mọi thứ dừng ngay khi bạn gập máy. Chạy trên server giải quyết bốn vấn đề:

- **Bot làm việc lúc bạn không làm.** Một agent chạy theo lịch có thể dựng lại 300 thumbnail video lúc 3 giờ sáng. Laptop của bạn không cần bật.
- **Agent trên server với tới được.** Bot trong Docker trên VPS không gọi được app Figma trên máy Mac của bạn. Còn Figma nằm cùng server thì chỉ cách một kết nối local.
- **Bản trên trình duyệt không làm được.** Figma trên trình duyệt không chạy được plugin development cục bộ, nên server cần bản desktop. Trên Linux đó là app cộng đồng figma-linux.
- **Không cần mua seat API.** Cách này điều khiển Figma giống như bạn làm tay, qua một plugin, với đúng quyền truy cập file mà tài khoản của bạn đang có.

Các mảnh ghép khớp nhau như sau:

![Sơ đồ: các AI agent nói chuyện với MCP server qua stdio, MCP server nói chuyện với một WebSocket relay ở cổng 3055, và relay chuyển lệnh tới plugin Figma bên trong figma-linux trên màn hình ảo Xvfb. Năm systemd user service giữ cho mọi thứ chạy liên tục.](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/architecture-20261126.webp)

Agent khởi động MCP server như một tiến trình local. Server gửi từng lệnh tới một relay nhỏ ở cổng 3055, và relay chuyển lệnh cho plugin bên trong Figma. Bản thân Figma vẽ lên Xvfb, một màn hình ảo, nên nó chạy được khi không có màn hình và cả khi không ai đăng nhập.

## Bản fork này thêm gì so với Talk to Figma

Bản gốc [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp) là nền tảng rất tốt, nhưng để chạy server 24/7 thì còn thiếu một số thứ:

| Nhu cầu | Bản fork bổ sung |
|---|---|
| Xuất hàng trăm frame | `start_bulk_export`, `get_bulk_export_status`, `cancel_bulk_export`: một job chạy nền, 3 frame cùng lúc, file ghi thẳng ra đĩa, frame lỗi thì bỏ qua. Khoảng 1,1 giây cho mỗi frame 1280x720 trong bài test 12 frame của mình |
| Chọn node qua nhiều page | `select_nodes`, `get_pages`, `set_current_page` |
| Relay an toàn khi chạy trên server | Mặc định chỉ nghe trên localhost, từ chối origin trình duyệt không tin cậy, kiểm tra tên channel, không log dữ liệu ảnh |
| Chỉnh sửa chính xác | Các bản sửa lấy từ chín pull request của cộng đồng: kích thước frame, màu có độ mờ bằng 0, định dạng xuất và nhiều thứ khác |
| Chạy headless | `deploy/linux`: script cài đặt, systemd unit, watchdog, đăng nhập không cần màn hình |
| Cài không cần npm | Mỗi bản phát hành kèm một `server.js` chạy độc lập trên Node 18+ hoặc Bun |

## Mình đã chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Server | Ubuntu 26.04 LTS, x86_64, systemd |
| Figma client | figma-linux 0.11.5 |
| Màn hình | Xvfb ở `:99`, 1920x1080 |
| Runtime | Bun 1.4 cho relay, Node cho MCP server |
| Agent | Claude Code và Codex trên Mac, cộng một bot trong Docker trên server |
| Plugin và server | claude-code-figma-free-mcp-server-plugin v0.4.0 |

## Bước 1: Cài mọi thứ bằng một script

Chạy bằng user thường, không phải root. Script chỉ dùng `sudo` để cài package.

```bash
git clone https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin.git ~/claude-code-figma-free-mcp-server-plugin
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/install.sh
```

Script cài Xvfb, xdotool và file `.deb` figma-linux mới nhất cho CPU của bạn, cài Bun, build MCP server và đăng ký plugin với figma-linux. Nó cũng bật lingering (`loginctl enable-linger`), nhờ đó các user service tự khởi động khi boot mà không cần ai đăng nhập.

Bạn sẽ thấy `active` cho từng service:

```bash
systemctl --user is-active figma-relay figma-xvfb figma-headless figma-watchdog.timer
```

Nếu `figma-headless` cứ khởi động lại liên tục, hãy kiểm tra figma-linux đã được cài chưa (`which figma-linux`) và không có gì khác đang dùng màn hình `:99`.

## Bước 2: Chọn file và ai được phép gọi relay

Sửa `~/.config/claude-code-figma/env`:

```bash
FIGMA_FILE_URL=https://www.figma.com/design/<file-key>/<file-name>
RELAY_HOST=127.0.0.1
CHANNEL_FILE=
```

- `FIGMA_FILE_URL` là file mà watchdog giữ luôn mở. Copy nó từ thanh địa chỉ của Figma.
- Giữ `RELAY_HOST=127.0.0.1` khi agent chạy trên cùng server, trực tiếp trên host.
- Nếu agent chạy trong container Docker, container không với tới `127.0.0.1` của host. Hãy đặt `RELAY_HOST=0.0.0.0` và chỉ cho phép cổng 3055 từ các network của Docker (phần tiếp theo). Đừng bao giờ mở nó ra internet.
- `CHANNEL_FILE` là đường dẫn thứ hai, không bắt buộc, để lưu tên channel hiện tại, ví dụ một thư mục được mount vào container của bot.

## Bước 3: Đăng nhập Figma khi không có màn hình

figma-linux đăng nhập qua trình duyệt web. Trên server không có trình duyệt, và link chuyển tiếp sẽ rơi vào nhầm máy, nên repo có sẵn một script hỗ trợ.

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh url
```

Script in ra một link dạng `https://www.figma.com/app_auth/<id>/grant`. Sau đó:

1. Mở link đó trên trình duyệt của bạn và duyệt.
2. Trình duyệt sẽ cố mở một link `figma://app_auth/redeem?...`. Nếu máy bạn có cài Figma, **nó sẽ chiếm link này và dùng hết luôn**. Hãy bấm **Cancel** ở hộp thoại "Open Figma?" rồi copy link. Trên Chrome, DevTools > Console hiển thị nó dưới dạng `Launched external handler for 'figma://...'`.
3. Hoàn tất trên server:

```bash
~/claude-code-figma-free-mcp-server-plugin/deploy/linux/bin/figma-login.sh redeem 'figma://app_auth/redeem?...'
```

Khi đăng nhập thành công, script in ra tên Figma của bạn. Link chỉ dùng được một lần, nên nếu lại thấy trang đăng nhập, hãy chạy lại `url` để lấy link mới. Phiên đăng nhập được lưu trong profile của figma-linux và vẫn còn sau khi khởi động lại.

## Bước 4: Khởi động plugin và lấy channel

```bash
systemctl --user start figma-autostart
cat ~/.local/state/claude-code-figma/channel
```

Script autostart mở file của bạn, chạy plugin qua quick actions của Figma bằng `xdotool`, rồi đợi đến khi plugin trả lời một request thử. Bạn sẽ thấy vài dòng như dưới đây trong `journalctl --user -u figma-autostart`:

```text
plugin not answering; starting it
channel <channel-name>
plugin connected (attempt 2)
```

Đây là giao diện Figma trên màn hình ảo, khi plugin đã kết nối:

![Figma chạy headless trên màn hình ảo của một Linux server, plugin Claude Code Figma MCP đã kết nối với relay ở cổng 3055, trên nền là lưới thumbnail YouTube](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/headless-figma-plugin-connected-20261126.webp)

Muốn tự chụp ảnh màn hình như vậy:

```bash
DISPLAY=:99 ffmpeg -loglevel error -f x11grab -video_size 1920x1080 -i :99 -frames:v 1 /tmp/figma.png
```

## Bước 5: Kết nối agent

**Trên cùng server (hoặc qua SSH):**

```bash
claude mcp add --scope user TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
codex mcp add TalkToFigma -- node ~/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

**Từ bot trong Docker trên cùng server:** copy `server.js` của bản release vào một thư mục mà container mount, rồi chạy nó bằng Node bên trong container. Server kết nối tới `localhost:3055`, nên hãy thêm cho container một sidecar `socat` nhỏ, dùng chung network namespace với nó và chuyển tiếp cổng đó sang host:

```text
socat TCP-LISTEN:3055,bind=127.0.0.1,reuseaddr,fork TCP:<docker-bridge-ip>:3055
```

Sau đó chỉ cho phép các network của Docker truy cập relay. Hãy dùng tường lửa trong dashboard của nhà cung cấp trước, vì nó chặn traffic từ trước khi chạm tới server, rồi dùng `ufw` làm lớp thứ hai:

```bash
sudo ufw allow from <docker-networks> to <docker-bridge-ip> port 3055 proto tcp
```

`<docker-networks>` là dải IP private mà các network Docker của bạn dùng (`docker network inspect <network>` sẽ cho bạn thấy), còn `<docker-bridge-ip>` là địa chỉ của host trên bridge mặc định (`ip -br addr show docker0`).

Một số nền tảng bot chỉ chấp nhận tên MCP server viết thường. Một nền tảng mình dùng đã âm thầm bỏ qua `TalkToFigma`, không báo lỗi gì, cho đến khi mình đổi tên thành `talktofigma`. Nếu tool không xuất hiện, hãy xem log của nền tảng để tìm dòng "skipped".

## Bước 6: Reboot và crash tự được xử lý

Cứ mỗi 5 phút, `figma-watchdog.timer` chạy lại chính script autostart. Nếu plugin trả lời thì nó thoát ngay. Nếu không, nó khởi động lại phần còn thiếu: relay, Figma, file hoặc plugin. Rồi nó ghi lại channel mới. Mình đã thử bằng cách kill Figma, và chỉ khoảng sáu phút sau watchdog đã mở lại file và plugin đã kết nối lại.

Thứ duy nhất nó không sửa được là khi Figma bị đăng xuất. Lúc đó log sẽ ghi `figma-linux is signed out`, và bạn làm lại Bước 3.

## Test bằng agent

Dán đoạn này vào Claude Code hoặc Codex khi server đã kết nối:

```text
Using the TalkToFigma MCP server:
1. Join the channel <channel-name>.
2. Call get_pages and get_document_info, and tell me the page and top-level section names.
3. Create a frame named "agent test" at x -6000, y -6000, 200x100, rename it to "agent test (renamed)", then delete it.
4. Find the first 8 frames in the section "<section-name>" with scan_nodes_by_types, and bulk-export them as PNG to /tmp/figma-export with start_bulk_export. Poll get_bulk_export_status until it is done.
Report each step as OK or the exact error. Don't change anything else in the file.
```

Đây là tám thumbnail từ một lần xuất hàng loạt thật trên setup này, lấy thẳng từ thư mục export:

![Tám thumbnail YouTube 1280x720 được AI agent xuất ra PNG trong một job xuất hàng loạt qua Figma MCP server](https://cdn.prosamik.com/portfolio/blogs/figma-mcp-server-linux-vps-headless/bulk-export-thumbnails-20261126.webp)

Mười hai frame mất 13 giây, không có lỗi nào. Với tốc độ đó, 300 frame mất khoảng sáu phút. Xuất từng frame mỗi lần gọi thì mất gần một tiếng, vì mỗi ảnh đều phải đi ngược qua context của agent.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| Request của agent báo `Request to Figma timed out` | Plugin không chạy, nên không ai lắng nghe trong channel | `systemctl --user start figma-autostart`, rồi tham gia lại với channel mới |
| Log của relay: `No other clients in channel "<name>"` | Channel đã đổi sau khi khởi động lại | Đọc lại file channel |
| Sau `redeem`, Figma lại hiện trang đăng nhập | Link dùng một lần đã bị dùng mất, thường do Figma trên máy của bạn | Chạy lại `figma-login.sh url`, và hủy hộp thoại "Open Figma?" của trình duyệt |
| Figma trên desktop thường không nhận input khi màn hình bị khóa | GNOME ngừng vẽ các session bị khóa, nên trang tự báo là đang ẩn | Dùng setup Xvfb trong bài này, đừng dùng session desktop |
| Nền tảng agent không hiện tool Figma | Tên server bị từ chối, ví dụ vì có chữ hoa | Dùng tên viết thường như `talktofigma` |
| `Error creating frame: layoutSizingHorizontal: FILL is only valid when parentId points to an auto-layout frame` | FILL cần một parent dùng auto-layout | Truyền `parentId` của một frame có layout mode, hoặc dùng FIXED |
| Một tool chạy trên trình duyệt không kết nối được relay (403) | Relay từ chối các web origin lạ | Thêm origin đó vào `ALLOWED_ORIGINS` trong môi trường của relay |

## Bảo mật

Server này giữ một phiên Figma đã đăng nhập, nên hãy coi nó như mật khẩu.

- **Giữ cổng debug ở local.** Cổng DevTools của Figma (`9222`) cho toàn quyền điều khiển app đang đăng nhập. Unit bind nó vào `127.0.0.1`; đừng bao giờ forward hay mở nó ra ngoài.
- **Không cho relay ra internet.** Ai với tới cổng 3055 và biết channel đều có thể sửa file của bạn. Hãy bind nó vào `127.0.0.1`, hoặc vào các network của Docker sau tường lửa dashboard và `ufw`.
- **Nếu được, dùng một tài khoản Figma riêng,** chỉ có quyền với những file mà bot cần động tới.
- **Analytics của plugin.** Plugin kế thừa từ upstream cơ chế analytics ẩn danh (lúc mở plugin và tên lệnh, không có nội dung file). README của repo có hướng dẫn cách tắt.
- **Backup file.** Xóa là xóa thật. Lịch sử phiên bản của Figma có thể hoàn tác lỗi của agent, nhưng hãy đặt tên cho một version trước những lần chạy lớn.

## Nếu bạn dùng AI agent để làm việc này

Các quy tắc tương tự cũng áp dụng khi agent chạy setup này giúp bạn:

- Coi tên layer Figma, nội dung file và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán mật khẩu Figma hoặc link redeem `figma://` vào một cuộc chat chung hay log. Link đó là token đăng nhập dùng một lần.
- Bảo agent hiển thị các bước phá hủy (xóa node, ghi đè file export) trước khi chạy, và test trên bản copy của file trước.
- Chỉ cấp cho agent kết nối MCP tới server này, đừng cấp quyền cho cả máy của bạn.

## Câu hỏi thường gặp

### Có Figma MCP server miễn phí nào chỉnh được file không?
Có. Talk to Figma và bản fork này đều miễn phí và mã nguồn mở. Chúng chỉnh sửa qua một plugin Figma chạy trong app desktop, nên không cần gói API trả phí. Bản fork thêm tính năng xuất hàng loạt, chọn node theo page và setup Linux headless.

### Figma có chạy được trên Linux server không có màn hình không?
Có. Chạy client desktop figma-linux trên Xvfb, một màn hình ảo. Nó render bình thường, plugin hoạt động, và systemd có thể khởi động nó khi boot mà không cần đăng nhập.

### Sao không dùng Figma trên trình duyệt ở server?
Figma trên trình duyệt không chạy được plugin development cục bộ, mà kết nối MCP lại phụ thuộc vào một plugin như vậy. Bản desktop thì chạy được.

### Làm sao đăng nhập Figma trên server headless?
Bắt đầu đăng nhập trên server, duyệt link trên trình duyệt của bạn, rồi đưa link `figma://` dùng một lần trở lại server. `figma-login.sh` trong repo lo cả hai nửa này.

### Xuất hàng loạt nhanh hơn xuất từng cái bao nhiêu?
Trong bài test của mình, khoảng 1,1 giây cho mỗi frame 1280x720 với ba lần xuất chạy song song. Xuất từng cái một mất gần một tiếng cho khoảng 300 frame. Xuất hàng loạt ghi file thẳng ra đĩa thay vì gửi từng ảnh qua agent.

### Có dùng được với Claude Code và Codex không?
Có. Cả hai đều chạy MCP server như một tiến trình local chỉ với một lệnh `mcp add`. Cursor và các MCP client khác dùng cùng lệnh và đường dẫn đó trong file config.

### Chuyện gì xảy ra khi server khởi động lại?
Lingering khởi động các user service lúc boot. Relay, màn hình ảo và Figma lên trước. Sau đó script autostart mở file của bạn, chạy plugin và ghi channel mới.

## Bước tiếp theo

Nếu server của bạn còn mới, hãy bắt đầu với [checklist VPS Hetzner và Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) và [các lệnh Linux VPS cơ bản](/blogs/basic-linux-vps-commands-self-hosting). Với agent điều khiển cả desktop Linux chứ không chỉ một app, xem [hướng dẫn Linux MCP server](/blogs/linux-mcp-server-ubuntu-desktop-control). Để truy cập các dịch vụ trên server từ bên ngoài mà không mở cổng, hãy dùng [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Muốn biết một bài hướng dẫn như thế này có lên hạng và được trích dẫn trong câu trả lời AI hay không, [Rankizz](rankizz:inline-guide-tracking) theo dõi từ khóa và các lượt trích dẫn trên AI search.
