---
title: "Cách sửa lỗi JavaScript heap out of memory của Next.js trên Coolify (và giữ site sống)"
seoTitle: Cách sửa heap out of memory của Next.js trên Coolify
description: Memory leak khiến app Next.js trên Coolify trả 503 mà không tự restart. Mình đọc log crash, tìm hiểu vì sao Docker không restart và thêm cron watchdog.
category: Deployment
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node memory leak docker, coolify container unhealthy restart, docker restart container unhealthy, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip là trình chỉnh sửa video trên desktop, website chạy bằng Next.js và Coolify, và con leak này đã đánh trúng web app của nó.
rankizzBlurb: Rankizz theo dõi trang của bạn có lên top Google và được AI search trích dẫn hay không, nên vài phút 503 sẽ không bị lẫn trong traffic mà bạn không hay biết.
---

App Next.js của mình trên Coolify sập lúc 2 giờ sáng UTC, Traefik hiện trang 503 "Site not available". Hôm trước, cùng triệu chứng đó lại do nguyên nhân khác: một con scraper quét các trang chưa được cache ([câu chuyện đó ở đây](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). Lần này traffic hoàn toàn bình thường. Tiến trình Node đang bị leak bộ nhớ. Khi heap gần chạm giới hạn, garbage collection chạy liên tục, mỗi request mất 10 đến 30 giây và healthcheck bị timeout.

Tệ nhất là không có gì restart nó. Docker chỉ restart container khi tiến trình thoát, còn tiến trình đang kẹt trong garbage collection thì chưa thoát. Nó chỉ không trả lời được nữa.

Bài này nói về cách mình đọc crash trong log, vì sao container cứ hỏng mãi, cron watchdog đang giữ site sống ra sao, và cách mình đang tìm chính con leak.

![Sơ đồ: container khởi động ở khoảng 950 MB, bộ nhớ tăng khoảng 2 GB mỗi giờ, heap V8 tiến gần giới hạn 2,2 GB và garbage collection chạy liên tục ở mức 155% CPU, request mất 10 đến 30 giây. Nếu bộ nhớ nằm ngay dưới giới hạn, /api/health bị timeout 3 lần, Coolify đánh dấu container là unhealthy và Traefik trả trang 503 trong khi tiến trình vẫn còn sống, nên không có gì restart nó. Nếu vượt giới hạn, V8 thoát với "JavaScript heap out of memory" và Docker restart. Cách xử lý: cron watchdog mỗi 5 phút restart container khi nó unhealthy hoặc vượt 3 GB.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Trả lời nhanh

1. Tìm `heap out of memory` trong log container. Nếu có, tiến trình Node hết heap, chứ server không hết RAM.
2. Xem traffic trong access log của proxy. Nếu số request mỗi phút bình thường thì đó là leak, không phải bị dồn request.
3. Docker không restart container chỉ vì nó `unhealthy`. Thêm một cron job trên host để restart khi container unhealthy hoặc vượt ngưỡng bộ nhớ.
4. Làm cho cron job an toàn: bỏ qua khi đang deploy, đang rolling deploy và 10 phút đầu sau khi khởi động.
5. Tìm leak bằng heap snapshot: chạy Node với `--heapsnapshot-near-heap-limit=1` rồi so sánh các snapshot trong Chrome DevTools.

## Mình chạy trên cấu hình nào

| Mục | Giá trị |
| --- | --- |
| App | Website giới thiệu và web app của Subclip, một trình chỉnh sửa video trên desktop |
| Framework | Next.js 16.3, App Router, standalone output, build bằng Dockerfile |
| Runtime | Node.js 24, agent New Relic 14.3.4 nạp sẵn bằng `node -r` |
| Host | Coolify, proxy Traefik, một container cho app |
| Server | VPS 2 vCPU, 8 GB RAM |
| Healthcheck | `/api/health`, mỗi 30 giây, timeout 10 giây, thử lại 3 lần |
| Thời điểm | Tháng 12 năm 2026 |

## Sự cố trông như thế nào

Khách truy cập thấy trang 503 trơn khoảng sáu phút. Trên server:

- Container ở trạng thái `unhealthy`.
- Nó dùng 155% CPU (gần hết cả hai core) và 3,6 GB bộ nhớ.
- `/api/health`, một route chỉ trả về vài byte, mất hơn 10 giây.
- `docker inspect` cho thấy `RestartCount: 1` và `OOMKilled: false`.

Một lần restart nghĩa là đêm đó đã có thứ gì crash từ trước. `OOMKilled: false` nghĩa là không phải kernel Linux giết nó.

## "JavaScript heap out of memory" nghĩa là gì

Mọi object mà JavaScript của bạn tạo ra (chuỗi, mảng, JSON từ database, HTML đã render, các mục cache) đều nằm trong một vùng nhớ gọi là **heap**. Node chạy JavaScript trên V8, cùng engine với Chrome, và V8 quản lý heap này giúp bạn. Bạn không bao giờ tự giải phóng bộ nhớ. Thay vào đó, **garbage collector** (GC) định kỳ tìm các object không còn ai trỏ tới và giải phóng chúng.

V8 chia heap làm hai phần:

| Phần | Cái gì nằm ở đó | Cách dọn |
| --- | --- | --- |
| Young generation | Object mới, sống ngắn, như dữ liệu của một request | **Scavenge**: nhỏ, nhanh, chạy rất thường xuyên |
| Old generation | Object đã sống sót qua vài lần scavenge, như cache, module và các kết nối sống lâu | **Mark-Compact**: duyệt mọi object còn sống, chậm, làm JavaScript tạm dừng |

Phần lớn bộ nhớ được giải phóng bằng Scavenge rẻ tiền: request kết thúc, các object của nó không còn truy cập được và biến mất. Bộ nhớ chỉ thành vấn đề khi object liên tục bị **promote** lên old generation mà không bao giờ chết.

Old generation có giới hạn kích thước. Khi heap tiến gần giới hạn đó, V8 chạy Mark-Compact ngày càng dày để tạo chỗ trống. Mỗi lần chạy giải phóng được ít hơn, vì các object vẫn đang được dùng. Đây là giai đoạn chậm:

- **JavaScript đứng yên khi GC đang làm việc.** Node chạy code của bạn trên một thread, nên trong lúc GC chạy sẽ không có request nào được xử lý. Healthcheck cũng vậy.
- **CPU vượt 100%.** V8 làm một phần GC trên các thread phụ, nên một tiến trình Node có thể dùng hơn một core. Của mình hiện 155% trên server 2 core.
- **Request từng mất 50 ms giờ mất 10 đến 30 giây,** vì phải xếp hàng sau các lần GC dừng.

Cuối cùng một lần cấp phát đòi bộ nhớ, ngay cả Mark-Compact đầy đủ cũng không giải phóng đủ, và V8 dừng tiến trình với `FATAL ERROR: ... JavaScript heap out of memory`. Lỗi này không bắt được trong code. Tiến trình biến mất luôn.

Vậy "heap out of memory" không có nghĩa là server hết RAM. Nó có nghĩa là **heap JavaScript đã chạm giới hạn của V8**, và thường do một trong hai lý do:

| Nguyên nhân | Chuyện gì xảy ra | Trông như thế nào |
| --- | --- | --- |
| **Leak** | Có thứ giữ tham chiếu tới các object không còn cần: một cache chỉ lớn lên, event listener bị thêm vào ở mỗi request, timer hoặc closure giữ dữ liệu của request | Bộ nhớ tăng đều và crash xảy ra sau khoảng thời gian gần giống nhau ở mỗi lần chạy |
| **Spike** | Một request tải một lượng khổng lồ cùng lúc, như cả một bảng hoặc một file lớn đọc hết vào bộ nhớ | Bộ nhớ nhảy vọt đột ngột, thường ngay sau một request cụ thể |

Trường hợp của mình là loại đầu tiên.

## Đọc crash trong log

Log container đã có câu trả lời từ lần crash trước đó:

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

Cách đọc một dòng GC: `2015.0 (2042.0) -> 1978.2 (1998.5) MB` là heap đang dùng (và heap đã cấp phát) trước và sau lần thu gom đó. `mu` là **mutator utilization**: tỷ lệ thời gian JavaScript của bạn được chạy thay vì GC. `current mu = 0.269` nghĩa là ngay trước khi crash, GC chiếm khoảng 73% thời gian.

Có bốn điểm trong đó:

- **"Ineffective mark-compacts near heap limit"** nghĩa là garbage collector chạy một lần thu gom đầy đủ mà gần như không giải phóng được gì: 2015 MB xuống 1978 MB, với giới hạn khoảng 2,2 GB. Bộ nhớ vẫn đang được thứ gì đó tham chiếu, nên không giải phóng được. Leak trông chính là như vậy.
- **Ngay cả Scavenge cũng không theo kịp.** "allocation failure" ở đó nghĩa là một object mới không nhét vừa, nên V8 phải thu gom trước. Khi gần như mọi thứ vẫn đang dùng, chẳng giải phóng được bao nhiêu.
- **Crash xảy ra ở 2.800.390 ms, tức khoảng 47 phút sau khi tiến trình khởi động.** Đó là con số ở đầu mỗi dòng GC. Một tiến trình chết theo lịch như vậy là đang leak đều đặn, chứ không phải phản ứng với một request xấu.
- **Là V8 bỏ cuộc, không phải kernel.** V8 có giới hạn heap riêng và hủy tiến trình khi chạm nó. Vì thế `OOMKilled` là false: bản thân container không có giới hạn bộ nhớ và server vẫn còn RAM trống.

Bạn có thể kiểm tra giới hạn heap ngay trong container:

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

Trên server 8 GB của mình nó in ra `2240`, tức khoảng 2,2 GB. Node chọn mặc định theo bộ nhớ của máy, và bạn đổi được bằng `--max-old-space-size`. Tổng bộ nhớ của container (3,6 GB) cao hơn heap vì buffer, native code và bản thân code nằm ngoài heap.

## Loại trừ khả năng traffic tăng đột biến

Hôm trước một con scraper đã gây ra đúng cái 503 này, nên mình kiểm tra traffic trước. Access log dạng JSON của Traefik trên host có một dòng cho mỗi request. Số request mỗi phút của app trước khi sập:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

Nó vẫn ở mức 50 đến 100 request mỗi phút, như thường lệ. Cái thay đổi là thời gian mỗi request. Cộng `Duration` theo từng phút (đơn vị nanosecond) là thấy ngay bước nhảy:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

Cùng số request nhưng tổng thời gian gấp mười lần. App tự chậm đi. Với một đợt dồn request thì cả hai con số cùng tăng.

## Vì sao container không bao giờ restart

Chuyện này có thể kết thúc theo hai cách, và chỉ một cách tự khỏi:

| Chuyện gì xảy ra | Kết quả |
| --- | --- |
| Heap vượt giới hạn | V8 hủy, tiến trình thoát, Docker restart container. Một sự cố ngắn. |
| Heap nằm ngay dưới giới hạn | Garbage collection chạy liên tục. Tiến trình còn sống nên Docker không làm gì. Healthcheck fail, Traefik đưa container ra khỏi routing, và 503 kéo dài đến khi có người restart tay. |

Cái thứ hai là cái mình dính lúc 2 giờ sáng. Docker thuần không bao giờ restart container chỉ vì nó `unhealthy`. Healthcheck chỉ đổi trạng thái, còn Traefik dùng trạng thái đó để ngừng chuyển traffic tới container. Chỉ có một container thì chẳng còn gì để chuyển tới.

## Cron watchdog

Restart container sẽ giải phóng bộ nhớ. Không thể dọn từ bên ngoài, vì bộ nhớ thuộc về tiến trình Node.

Cách đơn giản là restart mỗi giờ. Mình không làm vậy: với một container, mỗi lần restart là khoảng 20 giây 503, kể cả khi bộ nhớ vẫn ổn. Thay vào đó, một script chạy mỗi 5 phút và chỉ restart khi có gì đó không ổn.

![Sơ đồ: mỗi 5 phút cron chạy watchdog. Nếu đang có deploy Coolify (có container coolify-helper) thì không làm gì. Nếu không có đúng một container app thì đó là rolling deploy, không làm gì. Nếu container chạy chưa tới 10 phút thì không làm gì. Nếu nó unhealthy hoặc dùng hơn 3 GB bộ nhớ, docker restart container và ghi lý do vào log, còn không thì không làm gì.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Lưu nó trên host thành `~/bin/app-watchdog.sh`:

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Sau đó cấp quyền thực thi và thêm vào crontab của một user có quyền chạy `docker`:

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Vì sao mỗi bước kiểm tra đều có mặt:

- **Dùng UUID app của Coolify, không dùng tên container đầy đủ.** Coolify thêm timestamp của lần deploy vào tên, nên tên đổi sau mỗi lần deploy. Tiền tố UUID thì không đổi.
- **Bỏ qua khi `coolify-helper` đang chạy.** Container đó tồn tại trong lúc build và deploy. Restart app giữa chừng deploy có thể làm Coolify rối không biết container nào là hiện tại.
- **Bỏ qua khi có hai container app.** Trong rolling deploy, container cũ và mới chạy song song, và container mới thường còn đang khởi động.
- **Bỏ qua 10 phút đầu.** Next.js dùng nhiều CPU và bộ nhớ hơn khi khởi động nóng, và healthcheck có start period.
- **`sed 's/B$//'` trước `numfmt`.** `docker stats` in ra `849.2MiB`, còn `numfmt` chỉ hiểu `849.2Mi`.
- **Ngưỡng 3 GB.** Giới hạn heap khoảng 2,2 GB và container dùng nhiều hơn heap khoảng 1 GB. Trên 3 GB là đã gần giai đoạn chậm. Hãy đặt theo những gì bạn thấy trên server của mình.

Nó đã kích hoạt thật ngay trong giờ đầu tiên:

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

App đã tăng từ khoảng 950 MB lên 3,1 GB trong một giờ. `docker restart` mất 11 giây, và site quay lại sau khoảng 20 giây nữa. Nếu không có watchdog thì sẽ là thêm một đợt 503 kéo dài đến khi có người để ý.

## Những cách khác để giữ site sống

| Lựa chọn | Nó làm gì | Vì sao mình không dừng ở đó |
| --- | --- | --- |
| Giảm `--max-old-space-size` | V8 crash sớm hơn và Docker restart | Giai đoạn chậm trước khi crash vẫn xảy ra, chỉ là sớm hơn |
| Giới hạn bộ nhớ container trong Coolify | Kernel giết container khi chạm giới hạn và Docker restart | Tương tự: chỉ kích hoạt sau giai đoạn chậm. Và giới hạn quá thấp sẽ giết app khi build các trang lớn |
| Hai replica | Có thể restart một container trong khi container kia phục vụ traffic | Coolify chạy một container mỗi app trên một server, ngoài rolling deploy |
| Restart mỗi giờ | Giải phóng bộ nhớ theo lịch | Khoảng 20 giây 503 mỗi giờ, kể cả khi bộ nhớ vẫn ổn |

Watchdog cộng giới hạn heap là đủ để giữ site sống. Nó không sửa được con leak.

## Đặt giới hạn bộ nhớ trước sự cố tiếp theo

Leak không phải cách duy nhất khiến app Next.js ngốn hết một server nhỏ. Build và render theo yêu cầu cũng làm vậy, và bạn có thể giới hạn cả hai từ trước:

1. **Giới hạn build worker** bằng `experimental: { cpus: 2 }` trong `next.config.ts`. Mỗi static generation worker có thể giữ khoảng 1 GB, và Coolify build ngay trên server mà app đang chạy.
2. **Giới hạn heap** bằng `NODE_OPTIONS=--max-old-space-size=<MB>` dưới dạng biến chỉ có lúc runtime. Trong Coolify, bỏ tick "Available at Buildtime", nếu không `next build` chạy với cùng cái heap nhỏ đó và thất bại.
3. **Đặt giới hạn bộ nhớ cho container** cao hơn mức heap khoảng 400 MB, để kernel restart app trước khi nó bóp nghẹt database.
4. **Prerender những gì có thể**, kể cả các route `opengraph-image`, và cache các lần đọc database bằng `unstable_cache`.

Mình đã đo từng cách này trên một lần build 4.800 trang, kèm số liệu trước và sau, trong [cách đặt giới hạn bộ nhớ cho app Next.js trên VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Tìm ra con leak

Restart mỗi giờ không phải cách sửa. Để tìm ra thứ giữ bộ nhớ, bạn cần heap snapshot: một file liệt kê mọi object trong heap và thứ đang giữ chúng sống.

**Lấy snapshot tự động.** Thêm dòng này vào environment variables của app trong Coolify rồi deploy lại:

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

Khi heap tiến gần giới hạn, Node ghi một file `.heapsnapshot` vào thư mục làm việc của tiến trình. `docker restart` giữ nguyên file trong container, nên sau đó bạn copy ra được. Deploy lại sẽ thay container, vì vậy hãy copy file ra trước khi deploy tiếp:

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

Tên file có ngày, giờ và process ID, ví dụ `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` là thư mục làm việc trong Dockerfile standalone thông thường của Next.js.

Ghi snapshot cần lượng bộ nhớ trống gần bằng chính heap và làm app dừng một lúc. Hãy đặt ngưỡng của watchdog đủ cao để snapshot được ghi xong trước khi restart.

**Hoặc tự chụp hai snapshot.** Thêm `--heapsnapshot-signal=SIGUSR2` vào `NODE_OPTIONS`, rồi gửi tín hiệu khi bộ nhớ ở khoảng 1,2 GB và lần nữa ở khoảng 2 GB. Trong image Next.js thông thường, Node chạy là tiến trình số 1 của container, nên Docker gửi tín hiệu thẳng được:

```bash
docker kill --signal=SIGUSR2 <container>
```

**So sánh chúng.** Mở Chrome DevTools, vào tab Memory và nạp cả hai file. Chọn chế độ xem "Comparison" và sắp xếp theo "Size Delta". Thứ gì tăng giữa hai snapshot chính là con leak. Bấm vào một object và đọc panel "Retainers": nó cho thấy chuỗi tham chiếu đang giữ object sống, thường kết thúc ở một biến cấp module.

### Nghi phạm số một của mình: agent APM

Log còn một manh mối nữa. Trong những phút trước khi crash, agent New Relic (phiên bản 14.3.4, nạp bằng `node -r`) ghi cùng một cảnh báo hàng trăm lần:

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

Đếm theo từng giờ kể từ khi container khởi động:

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

Có 1.112 dòng trong khoảng bốn giờ, và con số tăng giảm theo traffic. Next.js 16 tự tạo các span OpenTelemetry của nó, và agent của mình được cấu hình để đọc chúng (`opentelemetry: { enabled: true }` trong `newrelic.js`). Cảnh báo về việc thao tác trên một span đã kết thúc gợi ý rằng agent vẫn giữ dữ liệu của các request đã xong. Đó đúng là kiểu hay gây leak.

Chưa chứng minh được. Cách kiểm tra thì rẻ: đặt `NEW_RELIC_ENABLED=false` vài giờ và xem bộ nhớ có còn tăng khoảng 2 GB mỗi giờ không. Mình đã so sánh agent này với Sentry trong [New Relic vs Sentry cho Next.js trên Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify).

### Vì sao đến giờ mới lộ ra

Agent đã chạy nhiều tháng. Mình đoán: mình push lên nhánh main liên tục, mỗi lần push là app được deploy lại và khởi động container mới. Một container chưa bao giờ sống quá một giờ thì không bao giờ tới gần giới hạn heap. Đêm đó là lần đầu tiên có một khoảng dài không deploy, nên con leak có thời gian lấp đầy heap.

### Các nguyên nhân phổ biến khác

- **Cache dạng `Map` hoặc mảng ở cấp module không giới hạn kích thước.** Con leak kinh điển của Node: một cache chỉ biết lớn lên.
- **Route buffer nguyên cả file.** Một route download đọc video vào bộ nhớ bằng `arrayBuffer()` sẽ giữ nó đến khi request kết thúc. Đó là spike, không phải leak, nhưng một request không bao giờ kết thúc sẽ biến nó thành leak.

Mình sẽ cập nhật bài này khi phép thử và snapshot xác nhận nguyên nhân.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Kiểm tra |
| --- | --- | --- |
| Trang 503, container `unhealthy`, 0 lần restart, CPU cao | App bận quá không trả lời được: leak ở giai đoạn chậm, hoặc quá nhiều request chưa cache | `docker stats`, rồi xem traffic trong access log |
| `RestartCount` tăng, `OOMKilled: false` | V8 chạm giới hạn heap của chính nó và hủy tiến trình | `docker logs` tìm `heap out of memory` |
| `RestartCount` tăng, `OOMKilled: true` | Container chạm giới hạn bộ nhớ và kernel giết nó | Giới hạn tài nguyên của app trong Coolify |
| Watchdog không bao giờ restart gì | Sai `APP_PREFIX`, hoặc user của cron không chạy được `docker` | Chạy script bằng tay với `bash -x` |
| `numfmt: invalid suffix in input` | `docker stats` in `MiB`, còn `numfmt` mong đợi `Mi` | Cắt chữ `B` ở cuối trước khi đưa vào `numfmt` |
| Watchdog restart giữa lúc deploy | Bước kiểm tra deploy không khớp với setup của bạn | Chạy `docker ps` lúc đang deploy và tìm container helper |

## Câu hỏi thường gặp

### "Ineffective mark-compacts near heap limit" nghĩa là gì?
V8 chạy một lần garbage collection đầy đủ gần giới hạn heap và gần như không giải phóng được gì, nên nó hủy tiến trình. Có thứ gì đó trong code của bạn vẫn giữ tham chiếu tới vùng bộ nhớ đó: một con leak, hoặc một request tải quá nhiều dữ liệu.

### Docker có restart container unhealthy không?
Không. Với Docker thuần và Docker Compose, healthcheck fail chỉ đổi trạng thái thành `unhealthy`. Restart policy chỉ có tác dụng khi tiến trình thoát. Một proxy như Traefik dùng trạng thái đó để ngừng chuyển traffic tới container. Bạn cần thứ khác, như một cron job, để restart nó.

### Mình có nên tăng --max-old-space-size lên không?
Chỉ khi app thật sự cần thêm bộ nhớ cho công việc bình thường. Với leak, heap lớn hơn chỉ trì hoãn crash, và giai đoạn chậm trước đó dài hơn, vì mỗi lần garbage collection phải duyệt nhiều bộ nhớ hơn.

### Vì sao bộ nhớ của container lớn hơn giới hạn heap của Node?
Heap chỉ chứa các object JavaScript. Buffer, native module, code đã biên dịch và stack của thread nằm ngoài heap. Với một server Next.js, tổng thường cao hơn heap khoảng 1 GB.

### Restart container Coolify từ cron có an toàn không?
Có, nếu job bỏ qua lúc deploy và rolling deploy, và để yên các container mới. `docker restart` giữ nguyên cùng một container nên Coolify vẫn biết nó. Hãy chuẩn bị tinh thần cho vài giây 503 trong lúc app khởi động.

## Bước tiếp theo

- Giới hạn bộ nhớ lúc build và lúc chạy trước sự cố tiếp theo: [Cách đặt giới hạn bộ nhớ cho app Next.js trên VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Đảm bảo healthcheck của bạn nhẹ và được cấu hình đúng: [Healthcheck cho Next.js trong Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Đọc log của app từ Coolify: [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).
- Loại trừ nguyên nhân còn lại của cùng cái 503 này: [Scraper đã làm sập app Next.js của mình trên Coolify như thế nào](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

Khi site đã chạy lại, [Rankizz](rankizz:inline-guide-tracking) sẽ cho bạn biết thời gian sập có làm mất thứ hạng trên Google hay lượt trích dẫn trong AI search không.
