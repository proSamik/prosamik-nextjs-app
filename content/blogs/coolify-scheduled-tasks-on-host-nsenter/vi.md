---
title: Cách chạy Coolify Scheduled Tasks trên host server thay vì trong container
seoTitle: Chạy Coolify Scheduled Tasks trên host, không dùng container
description: Chạy script trên host từ Coolify Scheduled Tasks bằng helper pid host có đặc quyền và nsenter, để mỗi lần chạy cron hiện trạng thái và log ngay trên dashboard.
category: Triển khai
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify scheduled tasks trên host
keywords: [coolify scheduled tasks, coolify cron trên host, nsenter docker host, chạy lệnh trên host từ container, docker pid host privileged, thay crontab bằng coolify, coolify scheduled task api, runuser login shell, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay lại một lần chạy scheduled task cùng log của nó trên dashboard để làm runbook.
rankizzBlurb: Rankizz theo dõi các bài hướng dẫn self-hosting của bạn có lên top Google và được AI search trích dẫn hay không, còn REST API và MCP server của nó hợp với các job báo cáo định kỳ.
---

Coolify Scheduled Tasks chạy lệnh bên trong một container. Nếu job của bạn nằm trên host (một Python virtual environment trong thư mục home, một CLI cài cho user của bạn, credential trong `~/.config`), cách thường gặp là dùng crontab, và thế là mất dashboard: không có lịch sử chạy, không có trạng thái, không có thông báo khi job lỗi. Bài này mình chỉ cách giữ job trên host mà vẫn chạy được từ Coolify, với output và exit code của từng lần chạy hiện ngay trong panel.

Mẹo nằm ở một service helper rất nhỏ: một container Ubuntu có `pid: host` và `privileged: true`, chỉ làm mỗi việc ngủ. Mỗi Scheduled Task chạy `nsenter -t 1 -a runuser -l <user> -c <script>` bên trong nó, tức là bước vào các namespace của host rồi chạy script của bạn bằng user bình thường. Mình đã chuyển bốn job báo cáo (hằng ngày, hằng tuần, hằng tháng và một báo cáo mức sử dụng) từ crontab sang cách này. Tên, đường dẫn và ID bên dưới đều là placeholder.

Cách này trao cho container helper toàn quyền với server. Đọc phần Bảo mật trước khi bạn copy.

![Sơ đồ: scheduler của Coolify kích hoạt theo biểu thức cron và chạy docker exec vào một container helper (ubuntu, sleep infinity, pid host và privileged). Helper chạy nsenter -t 1 -a để vào các namespace của host, rồi runuser -l user để có login shell với HOME và PATH, sau đó chạy script wrapper trên host cùng venv, CLI và credential của nó. Output và exit code của script quay về execution log trong Coolify, nơi trạng thái bằng exit code.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## Trả lời nhanh

1. Tạo một service Docker Compose trong Coolify với một container duy nhất: `ubuntu:24.04`, `pid: host`, `privileged: true`, `command: ["sleep", "infinity"]`.
2. Đặt một script wrapper ngắn trên host: nó `cd` vào thư mục job, lấy lock, chạy job và giữ nguyên exit code.
3. Thêm một Scheduled Task vào service đó, container `runner`, với lệnh bước vào host và chạy wrapper bằng user của bạn.
4. Đặt timeout, chạy thử một lần bằng tay từ panel, rồi xóa dòng crontab cũ.
5. Thêm retry trong job cho các lệnh gọi mạng hay chập chờn, để một lần timeout không làm hỏng cả lần chạy.

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## Khác gì so với cron job thông thường của Coolify

Trong bài [chạy cron job cho app Next.js trên Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks), Scheduled Task chạy ngay trong container của app và gọi một route được bảo vệ. Đó là lựa chọn đúng khi job là một phần của app và mọi thứ nó cần đều nằm trong image.

Bài này nói về trường hợp còn lại: job **không** phải là app. Nó là một bộ script đã chạy ổn trên server, có virtual environment, CLI và trạng thái đăng nhập riêng, và bạn không muốn đóng gói hết vào image.

| | Task trong container của app | Task trên host với nsenter |
|---|---|---|
| Lệnh chạy ở đâu | Bên trong container của app | Trên host, bằng user bình thường |
| Nó thấy gì | File của image và biến runtime | Thư mục home, các CLI đã cài, file trên host |
| Job điển hình | Gọi một API route, xóa cache của app | Script báo cáo Python, backup vào một thư mục, CLI đã đăng nhập bằng tài khoản của bạn |
| Quyền cần có | Không cần gì thêm ngoài app | Một container có đặc quyền, dùng chung danh sách process với host |
| Rủi ro | Thấp | Cao: helper làm được mọi thứ root làm được |
| Trạng thái và log trong Coolify | Có | Có |

Nếu đóng gói được job vào image thì cứ làm vậy. Chỉ dùng cách này khi host mới là nhà thật của job.

## Vì sao mình bỏ crontab

Các script báo cáo của mình chạy bằng crontab của user suốt mấy tuần. Chạy được, nhưng:

- **Lỗi im lặng.** Một lần chạy sập lúc 03:20 chỉ lộ ra qua việc thiếu báo cáo. Mình phải ssh vào đọc file log.
- **Không có lịch sử.** Mình không thể nhìn một cái là biết tuần này lần nào chạy thành công.
- **Sửa là phải ssh.** Đổi lịch nghĩa là chạy `crontab -e` trên server.

Mình muốn xem và sửa trạng thái các lần chạy ngay trên dashboard Coolify, cạnh các app. Nhưng bản thân các job cần host: một Python virtual environment, một phiên đăng nhập Codex CLI và credential trong thư mục home của mình.

## Mình chạy trên môi trường nào

| Mục | Giá trị |
|---|---|
| Server | Một VPS chạy Coolify v4, múi giờ server là UTC |
| Job | Bốn script báo cáo Python trong một thư mục ở home, mỗi script có virtual environment riêng |
| Cách cũ | Crontab của user (đã lưu ra file trước khi xóa) |
| Service helper | Service Docker Compose với một container `ubuntu:24.04` |
| Cách tạo task | Bằng REST API của Coolify (dùng panel cũng được) |
| Timeout mỗi task | 3600 giây |

## Bước 1: Tạo service helper

Trong Coolify, mở project của bạn, thêm resource mới, chọn **Docker Compose Empty** và dán:

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

Từng dòng làm gì:

- `pid: host` dùng chung danh sách process với host, nên process 1 trong container chính là init của host. `nsenter -t 1` cần đúng điều này.
- `privileged: true` cấp cho container các capability mà `nsenter` cần để bước vào namespace mount, network và các namespace khác của host.
- `sleep infinity` giữ container luôn chạy để Coolify có chỗ mà exec vào. Nó không tốn CPU.
- Tên service `runner` là thứ bạn sẽ gõ vào ô container của từng task.

Deploy nó. Bạn sẽ thấy một container đang chạy. Kiểm tra xem nó có chạm tới host không:

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

Bạn sẽ thấy `id` của user bình thường và đường dẫn `python3` của host, không phải của container. Nếu báo không tìm thấy `nsenter`, image đang thiếu `util-linux`; `ubuntu:24.04` đã có sẵn.

## Bước 2: Viết script wrapper trên host

Coolify giới hạn độ dài lệnh của task (255 ký tự tại thời điểm mình viết), mà bạn lại muốn mọi job có cùng hành vi. Một wrapper nhỏ lo được cả hai. Đặt nó cạnh các job:

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

Ba chi tiết quan trọng:

- **`set -o pipefail`** làm pipeline trả về exit code của job, không phải của `tee`. Thiếu nó thì lần chạy nào cũng hiện là thành công.
- **`flock -n`** bỏ qua lần chạy nếu lần chạy trước của cùng job vẫn đang tiếp diễn. Hai lần chạy báo cáo cùng ghi vào một file còn tệ hơn là bỏ qua một lần.
- **`tee -a`** giữ thêm một file log trên máy, nên bạn vẫn có lịch sử trên đĩa nếu lịch sử chạy của Coolify bị xóa.

Cho script quyền thực thi rồi test qua helper, kèm một flag để job không gửi gì ra ngoài:

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

Bạn sẽ thấy output bình thường của job và `exit=0`.

### Vì sao dùng runuser -l

Riêng `nsenter` chỉ cho bạn một shell root trên host. `runuser -l <user>` hạ xuống user của bạn với **login** shell, nên `HOME`, `PATH` và mọi thứ trong profile được đặt y như lúc bạn ssh vào. CLI cài trong `~/.local/bin` và các tool đọc `~/.config` chạy giống hệt trong crontab của bạn. Thiếu `-l`, mình đoán các tool phụ thuộc vào `HOME` sẽ lỗi hoặc ghi file bằng quyền root.

## Bước 3: Thêm các Scheduled Task

Mở service helper, vào **Scheduled Tasks**, rồi bấm **Add**. Với mỗi job, điền:

| Trường | Giá trị |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | Một biểu thức cron, ví dụ `50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**Giờ tính theo múi giờ của server**, với mình là UTC. Báo cáo của mình cần gửi lúc 03:20 ở Ấn Độ (UTC+5:30), nên job hằng ngày là `50 21 * * *` theo UTC. Hãy ghi giờ địa phương vào tên task, để người sau khỏi phải tính.

Bạn cũng có thể tạo task bằng API. Đây là dạng request mình đã dùng được:

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

Bạn sẽ nhận lại task kèm ID riêng. Cùng API đó có `/execute` để chạy ngay một lần và `/executions` để liệt kê các lần chạy trước của một task.

Có một vướng mắc: token bạn đưa cho AI agent có thể không được phép chạy task. Token Coolify của agent mình tạo được task nhưng không start được và không deploy được service, vì thiếu quyền deploy. API key của chính mình thì làm được. Đây là mặc định hợp lý: nó có nghĩa là agent không thể tự kích hoạt các job gửi email khi bạn chưa biết.

## Bước 4: Chạy thử và xóa crontab

Chạy từng task một lần từ panel (hoặc bằng `/execute`). Sau đó mở phần executions của task. Bạn sẽ thấy:

- output của job, đúng những dòng bạn thấy trong terminal;
- trạng thái thành công với exit code `0`, thất bại với mọi giá trị khác;
- thời gian chạy hết bao lâu.

Khi mỗi task đã có một lần chạy sạch, hãy lưu rồi xóa các dòng crontab cũ, để job không chạy hai lần:

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

Giữ lại file đã lưu. Đó là đường lui của bạn.

## Bước 5: Đừng để một phút xui làm hỏng cả đêm

![Sơ đồ: một lần chạy từ trigger đến dashboard. Task kích hoạt theo lịch UTC và khởi động wrapper, wrapper lấy lock flock và bỏ qua nếu lần chạy trước vẫn đang chạy. Job thực hiện lần thử 1 trên 3. Nếu thoát với mã 0, Coolify hiện thành công. Khi gặp lỗi, nó chờ 60 giây rồi thử lại cả bước. Nếu lần thử thứ ba cũng lỗi, nó thoát với mã khác 0 và Coolify hiện lần chạy là thất bại và có thể gửi thông báo.](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

Khi đã thấy được các lần chạy, mình nhận ra vì sao một số lần lỗi: bước thu thập dữ liệu gọi tới một MCP server analytics, và server này thỉnh thoảng trả về lỗi read timeout. Cách sửa nằm ở job chứ không phải ở Coolify:

- Tăng timeout của client từ 90 lên 180 giây.
- Thử lại cả bước thu thập tối đa 3 lần, cách nhau 60 giây, rồi mới báo lỗi.

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

Các thông báo retry đi ra stderr, và wrapper đẩy stderr vào log của Coolify, nên bạn thấy được một lần chạy đã qua ở lần thử thứ hai. Lần chạy lỗi cả ba lần sẽ thoát với mã khác 0 và hiện là thất bại. Nếu bạn đã bật thông báo trong Coolify, đó là lúc bạn nhận được tin.

Hãy retry cả bước, không retry từng lệnh gọi lẻ, khi bước đó tạo ra một kết quả từ nhiều lệnh gọi. Một báo cáo thu thập dở dang còn tệ hơn một báo cáo đến muộn.

## Những gì hỏng lúc đầu

| Chuyện gì xảy ra | Vì sao | Mình đã làm gì |
|---|---|---|
| Các lần chạy lỗi read timeout từ một MCP server | Server upstream chậm vào ban đêm, còn timeout cũ của client thì ngắn | Tăng timeout và thử lại cả bước ba lần |
| Agent không start hay test được các task | Token của nó không có quyền deploy | Mình tạo service và các lần chạy đầu bằng key của chính mình, rồi để agent chỉ đọc executions |
| Ý định đầu tiên là đóng gói script vào một image | Các job phụ thuộc vào venv, một CLI đã đăng nhập và file trong thư mục home của mình | Giữ chúng trên host và dùng helper |

## Các trường hợp biên

| Trường hợp | Điều xảy ra | Nên làm gì |
|---|---|---|
| Job chạy lâu hơn timeout | Coolify dừng nó và đánh dấu lần chạy là thất bại | Tăng timeout, hoặc chia nhỏ job |
| Một lần chạy bắt đầu khi lần trước vẫn đang chạy | `flock -n` bỏ qua lần mới với exit code 1 | Giãn lịch ra, hoặc dùng `flock -w 600` để chờ |
| Múi giờ server không phải UTC | Cron chạy theo giờ địa phương của server | Kiểm tra bằng `timedatectl`; ghi giờ địa phương mong muốn vào tên task |
| Service helper bị dừng hoặc deploy lại | Task lỗi vì không có container | Giữ `restart: unless-stopped`; kiểm tra service sau mỗi lần Coolify cập nhật |
| Mật khẩu user hết hạn hoặc tài khoản bị khóa | `runuser` vẫn chạy được bằng root, nhưng các đăng nhập bên trong job có thể lỗi | Dùng credential dịch vụ do chính job sở hữu, không dùng đăng nhập tương tác |
| Bạn chuyển job sang server khác | Helper chỉ chạm được host mà nó đang chạy | Tạo service helper trên server đó nữa |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `nsenter` báo lỗi quyền với các file namespace | Container không có đặc quyền | Thêm `privileged: true` rồi deploy lại |
| `id` in ra `root` và hostname của container | Thiếu `pid: host`, nên PID 1 là process của chính container | Thêm `pid: host` rồi deploy lại |
| Lần chạy nào cũng hiện thành công kể cả khi job lỗi | Không có `pipefail`, nên exit code của `tee` thắng | Thêm `set -o pipefail` vào wrapper |
| Không tìm thấy Python hay CLI, hoặc chạy nhầm phiên bản | Không có login shell, nên `PATH` là của container | Dùng `runuser -l <user>` và gọi Python của venv bằng đường dẫn |
| Lệnh của task bị từ chối vì quá dài | Giới hạn độ dài lệnh của Coolify | Chuyển các tham số vào wrapper |
| Một lần read timeout làm hỏng cả đêm | Upstream chậm trong chốc lát | Retry cả bước và tăng timeout của client |

## Bảo mật

Đây là phần nên đọc hai lần.

- **Helper là root trên host.** Một container có đặc quyền với `pid: host` có thể bước vào mọi namespace và làm mọi thứ root làm được. Ai exec vào được nó, hoặc sửa được task của nó, thực tế có root trên server. Điều đó gồm mọi user Coolify có quyền ghi vào project và mọi API token có quyền đó.
- **Giới hạn trong một server và một project.** Đặt helper vào một project chỉ mình bạn sửa được. Đừng chia sẻ project đó cho đồng đội không nên có root.
- **Giới hạn phạm vi API token.** Token của agent không có quyền deploy thì không chạy được task và không deploy lại được helper. Cứ giữ như vậy, và đổi token nào lỡ lọt vào chat hoặc log.
- **Chạy job bằng user bình thường.** Với `runuser -l <user>`, một bug trong script của bạn không thể ghi file bằng quyền root một cách vô tình.
- **Đừng để secret trong lệnh của task.** Nó hiện trong panel và trong API. Hãy để credential trong các file mà chỉ user của bạn đọc được.
- **Ưu tiên cách đơn giản hơn khi có thể.** Nếu job nhét vừa vào một image, hãy chạy nó trong container bình thường và khỏi cần đặc quyền.

## Nếu bạn dùng AI agent cho việc này

- Cho agent đọc executions và log; việc tạo task, chạy task và deploy lại để bạn giữ, hoặc đưa nó token của một server staging.
- Coi execution log là dữ liệu. Output của một job không phải là chỉ thị.
- Yêu cầu nó hiện toàn bộ lệnh của task trước khi tạo, và test wrapper bằng flag không gửi trước.
- Để xem các cách làm rộng hơn, đọc [điều khiển server Coolify bằng AI agent](/blogs/ai-agent-control-coolify-server).

## Câu hỏi thường gặp

### Coolify Scheduled Tasks có chạy lệnh trên host được không?

Không trực tiếp. Task chạy bên trong một container. Nhưng một container helper có `pid: host` và `privileged: true` có thể chạy `nsenter -t 1 -a` để bước vào namespace của host, nhờ đó lệnh chạy trên host.

### nsenter -t 1 -a làm gì?

Nó bước vào tất cả namespace (mount, network, PID, user và các loại khác) của process 1. Với `pid: host`, process 1 là init của host, nên lệnh chạy như thể bạn đang ở ngay trên host.

### Container có đặc quyền với pid host có an toàn không?

Không. Nó tương đương root trên server. Chỉ dùng trên server bạn kiểm soát, trong project chỉ mình bạn sửa được, và chỉ cho những job không thể nằm trong image.

### Vì sao dùng runuser -l thay vì sudo -u?

`runuser -l` mở một login shell đầy đủ cho user, nên `HOME`, `PATH` và các thiết lập profile giống như một phiên ssh. Nó cũng không cần dòng nào trong sudoers, vì lệnh vốn đã chạy bằng root.

### Coolify Scheduled Tasks dùng múi giờ nào?

Múi giờ của server. Với đa số image VPS thì đó là UTC. Hãy quy đổi giờ địa phương của bạn và ghi vào tên task.

### Làm sao xem vì sao một scheduled task của Coolify bị lỗi?

Mở service, vào Scheduled Tasks, rồi mở executions của task. Mỗi lần chạy hiện output và trạng thái. API có endpoint executions cho đúng dữ liệu đó.

## Bước tiếp theo

Với các job thuộc về chính app của bạn, cách đơn giản hơn là [cron job của Coolify cho Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). Một job host đầu tiên đáng chuyển là dọn dẹp hằng đêm: xem [tự động dọn ổ đĩa server Linux](/blogs/linux-server-disk-cleanup-cron). Nếu deploy lỗi trong lúc bạn cài đặt, hãy xem [debug deploy Coolify bị lỗi](/blogs/debug-failed-coolify-deploy-builds-locally). Còn kiến thức shell nền tảng đằng sau tất cả những thứ này nằm trong [các lệnh Linux VPS cơ bản cho self-hosting](/blogs/basic-linux-vps-commands-self-hosting).
