---
title: Chạy cron job cho app Next.js trên Coolify bằng Scheduled Tasks
seoTitle: Cron job cho Next.js trên Coolify (Scheduled Tasks)
description: Thay cron của Vercel bằng Scheduled Tasks của Coolify cho Next.js: lệnh gọn 255 ký tự, route dùng bearer token, cách test, đọc log và cron chạy local.
category: Deployment
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: coolify cron job
keywords: [coolify cron job, coolify scheduled tasks, nextjs cron coolify, thay thế vercel cron, node fetch cron docker]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, giúp bạn quay gọn một clip Scheduled Task đang chạy để đưa vào runbook hoặc gửi đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang bạn đã đăng và việc chúng được AI search trích dẫn, có REST API và MCP server để làm báo cáo định kỳ.
---

Cron của Vercel không chạy trên Coolify. Thứ thay thế là Scheduled Task: nó chạy một lệnh bên trong container app của bạn theo lịch cron. Bài này mình chỉ đúng cách mình đang dùng cho một site Next.js trước đây chạy cron trong `vercel.json`: một lệnh `node -e fetch` ngắn gọi một route được bảo vệ ngay trong cùng container.

Bạn cần có app Next.js đã deploy trên Coolify, route muốn chạy theo lịch, và một secret để bảo vệ route đó.

![Sơ đồ: một Coolify Scheduled Task với tần suất 0 */4 * * * và timeout 300 giây chạy bên trong container của app Next.js, không cần docker exec. Ở đó lệnh node -e "fetch(...)" dưới 255 ký tự gọi /api/cron/<job> trên 127.0.0.1:PORT kèm bearer token, và route kiểm tra bằng timingSafeEqual. Exit 0 là thành công, exit 1 là lần chạy lỗi. Ai gọi từ internet mà không có token sẽ nhận 401. Ghi chú: crons trong vercel.json không bao giờ chạy trên Coolify, và hãy chọn container của app, không phải PostgreSQL.](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## Trả lời nhanh

Trong Coolify, mở application, vào Scheduled Tasks rồi tạo một task. Đặt frequency là một biểu thức cron, chọn container của application (không phải database), và dùng một lệnh đủ ngắn để nằm trong giới hạn 255 ký tự của Coolify. Lệnh này gọi route của bạn trên `127.0.0.1` kèm bearer token, và thoát với mã khác 0 khi lỗi.

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, route handler của App Router |
| Node.js | 22 trở lên trong container |
| Host | Coolify (self-host) |
| Build pack | Railpack hoặc Dockerfile, cái nào cũng được |
| Tên secret | `MY_CRON_TOKEN` (placeholder, đặt làm biến runtime) |
| Route | `/api/cron/<job>` (placeholder) |

## Cron của Vercel và Scheduled Tasks của Coolify

Trên Vercel, một mục `crons` trong `vercel.json` khiến nền tảng gọi một path trên deployment của bạn. Của mình trông như thế này: path `/api/cron/<job>`, lịch `0 */4 * * *`. File đó chỉ Vercel đọc, nên sau khi chuyển đi thì nó âm thầm không làm gì nữa.

Coolify hoạt động khác. Một Scheduled Task chạy một lệnh bên trong container. Docs của Coolify bảo bạn không nên thêm `docker exec`, vì Coolify tự vào container đã chọn trước khi chạy lệnh. Nên task của bạn không phải một HTTP call từ bên ngoài. Nó là một lệnh chạy bên trong app, rồi gọi lại chính app đó.

Vì vậy route cần được bảo vệ riêng. Task gọi nó qua loopback, nhưng cùng route đó vẫn truy cập được từ internet qua domain của bạn nếu bạn không chặn.

## Bước 1: bảo vệ route

Tạo một route handler từ chối mọi request không có đúng giá trị bearer. Hãy so sánh theo thời gian không đổi để việc kiểm tra không lộ thông tin qua timing.

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

Có ba chi tiết quan trọng. `timingSafeEqual` sẽ ném lỗi nếu hai buffer khác độ dài, nên phải kiểm tra độ dài trước. Nếu chưa đặt `MY_CRON_TOKEN`, route trả 401 cho tất cả mọi người, nghĩa là thiếu biến thì hệ thống fail closed. Còn `dynamic = 'force-dynamic'` ngăn Next.js cache response.

Đặt `MY_CRON_TOKEN` trong Coolify làm biến môi trường runtime. Dùng một giá trị ngẫu nhiên dài và đừng bao giờ commit nó.

## Bước 2: tạo Scheduled Task

Trong application, mở Scheduled Tasks và thêm một task:

| Trường | Giá trị | Vì sao |
| --- | --- | --- |
| Name | Sync external data | Hiện trong lịch sử chạy |
| Frequency | `0 */4 * * *` | Mỗi bốn giờ, vào đầu giờ |
| Timeout (seconds) | `300` | Route của bạn phải chạy xong trong khoảng này |
| Container name | Container của application | Không phải container PostgreSQL |
| Command | Dòng `node -e` ở trên | Dưới 255 ký tự |

Chọn nhầm container là lỗi hay gặp nhất. Nếu bạn chọn container database thì ở đó không có app nào chạy trên port 3000 và lệnh sẽ fail.

Docs của Coolify nói lịch chạy theo múi giờ của server chạy resource đó, nên hãy kiểm tra múi giờ server trước khi trông chờ vào một giờ cụ thể. Cũng docs đó mô tả timeout tính bằng giây, mặc định là 300.

## Giải thích lệnh từng phần

Coolify giới hạn lệnh của scheduled task ở 255 ký tự, nên lệnh phải gọn. Đây là từng phần.

| Phần | Tác dụng |
| --- | --- |
| `node -e "..."` | Chạy một script một dòng. Node có sẵn trong image. |
| `fetch(...)` | fetch có sẵn của Node. Không cần cài package. |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | Gọi app qua loopback trong cùng container, trên đúng port của nó. |
| `'/api/cron/<job>'` | Route được bảo vệ. |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | Gửi secret lấy từ env runtime, nên nó không nằm trong nội dung lệnh. |
| `console.log(await r.text())` | In body của response, và nó xuất hiện trong log của task. |
| `process.exit(r.ok?0:1)` | Thoát 0 nếu là 2xx, ngược lại thoát 1. Coolify coi mã thoát khác 0 là một lần chạy thất bại. |

Mình dùng `node -e` với `fetch` thay vì `curl` chỉ vì một lý do. Image runtime bản slim có thể không có curl, và mình không muốn cài thêm package chỉ để chạy cron. Node thì chắc chắn có, vì app chạy trên nó.

Vì secret được đọc từ `process.env` bên trong container, nó không xuất hiện trong định nghĩa task của Coolify. Cách này tốt hơn việc dán token thẳng vào lệnh.

## Bước 3: test thủ công

Docs của Coolify khuyên dùng Execute Now trên task để kiểm tra lệnh và container. Hãy làm bước đó trước. Bạn sẽ thấy body của response trong log và một trạng thái thành công.

Bạn cũng có thể chạy cùng lệnh đó từ shell của server. Ở đây dùng `docker exec` là ổn, vì bạn đang ở trên host chứ không phải trong ô lệnh của task Coolify.

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

Kết quả mong đợi khi thành công:

```text
{"status":"ok"}
exit code: 0
```

Giờ kiểm tra xem lớp bảo vệ có hoạt động không. Gọi route từ bên ngoài mà không kèm header:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

Kết quả mong đợi là `401`. Nếu bạn thấy `200` thì route của bạn chưa kiểm tra token.

## Đọc log và xử lý lỗi

Mỗi lần chạy được ghi trong lịch sử thực thi của task. Một lần chạy là thành công khi lệnh thoát với mã 0. Vì lệnh thoát 1 với mọi response không phải 2xx, một route bị từ chối hoặc bị crash sẽ hiện là thất bại.

Docs của Coolify cũng nói một lần chạy sẽ bị bỏ qua khi task bị tắt, application không chạy hoặc server không hoạt động, và sẽ thất bại nếu lệnh vượt quá timeout. Lần chạy bị bỏ qua không tính là lỗi, nên với việc quan trọng đừng chỉ dựa vào lịch sử. Hãy tự thêm một tín hiệu trong route, ví dụ một dòng log hoặc một row trong bảng.

## Frequency và timeout

Dùng biểu thức cron chuẩn năm trường. Vài ví dụ:

| Biểu thức | Ý nghĩa |
| --- | --- |
| `0 */4 * * *` | Mỗi bốn giờ, vào đầu giờ |
| `*/15 * * * *` | Mỗi 15 phút |
| `0 3 * * *` | Hằng ngày lúc 03:00 giờ server |

Đặt timeout cao hơn lần chạy lâu nhất có thể xảy ra. Nếu job có thể chạy lâu hơn timeout, hãy chia việc thành các batch mà mỗi batch xong nhanh, hoặc cho route khởi động một background job rồi trả về ngay.

## Ví dụ thứ hai: dọn cache hằng ngày trên máy local (chỉ cho local dev)

Cái này không liên quan gì đến Coolify. Đó là một mục cron trên chiếc Mac của mình, mỗi ngày dọn cache dev của Next.js một lần. Mình đưa vào vì mẫu script an toàn này dùng lại được. Đừng chạy nó trên server.

Dòng crontab chạy một script mỗi ngày lúc 04:00 và ghi log ra file:

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

Script chỉ xóa `.next/cache` và `.next/dev/cache`. Nó không bao giờ xóa chính `.next` hay bất kỳ file source nào.

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

Vì sao dạng này an toàn:

- `set -eu` dừng khi có lỗi và khi gặp biến chưa được set.
- Thư mục gốc lấy từ đường dẫn của script, không lấy từ thư mục hiện tại của người gọi.
- Bước kiểm tra `package.json` từ chối chạy sai chỗ.
- `rm -rf` chỉ nhắm vào hai path cố định, không có gì được ghép từ input của người dùng.
- Một lần chạy thất bại không gây hại. Lần chạy ngày hôm sau sẽ bù lại.

Lưu ý riêng cho macOS: cron không chạy khi Mac đang ngủ và cũng không chạy bù sau đó. Nếu Mac ngủ lúc 04:00 thì lần dọn dẹp hôm đó đơn giản là bị bỏ qua. Với dọn cache thì vậy là ổn.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Lệnh dài hơn 255 ký tự | Coolify giới hạn lệnh ở 255 ký tự | Rút ngắn, hoặc chuyển logic vào route |
| Chọn nhầm container | Connection refused, lần chạy thất bại | Chọn container của app |
| Chưa đặt `MY_CRON_TOKEN` | Route lần nào cũng trả 401 | Đặt làm biến runtime rồi redeploy |
| App đang down lúc chạy | Lần chạy bị bỏ qua | Đặt cảnh báo cho app, không đặt cho task |
| Job chạy quá timeout | Lần chạy thất bại | Tăng timeout hoặc chia việc thành batch |
| Hai lần chạy chồng nhau | Cả hai cùng gọi route | Làm route idempotent hoặc khóa trong database |
| Container restart khi deploy | Có thể lỡ một lần chạy | Làm job an toàn khi chạy trễ hoặc chạy hai lần |
| Múi giờ server khác múi giờ của bạn | Chạy vào giờ không ngờ tới | Kiểm tra múi giờ server |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Task fail với `ECONNREFUSED` | Sai container, hoặc app không chạy trên port này | Chọn container của app, kiểm tra `PORT` |
| Log của task hiện `Unauthorized` | Token trong env không khớp với phần kiểm tra của route | Đảm bảo cả hai dùng chung một biến runtime |
| Mã thoát 1, body rỗng | Route ném lỗi trước khi trả response | Đọc log container của app để xem stack trace |
| Task có vẻ không bao giờ chạy | Task bị tắt, hoặc app không chạy | Bật task, khởi động app, dùng Execute Now |
| `docker exec` chạy được, task thì không | Ô lệnh của task có `docker exec` hoặc dấu nháy lạ | Chỉ để lệnh `node -e` trong ô đó |
| Route trả 200 cho người gọi ẩn danh | Thiếu hoặc sai lớp bảo vệ | Kiểm tra lại handler, test lại bằng `curl` |
| Lệnh bị từ chối vì quá dài | Vượt 255 ký tự | Dùng dạng gọn ở trên |

## Bảo mật

Route này công khai trên internet, nên token là thứ duy nhất bảo vệ nó.

- Giữ token trong biến runtime của Coolify. Đừng đưa nó vào repo, image hay nội dung lệnh.
- Dùng giá trị ngẫu nhiên dài và đổi token nếu nó từng bị lộ.
- So sánh theo thời gian không đổi và fail closed khi thiếu biến.
- Đừng log token hay header Authorization.
- Chỉ trả 401 trơn, không kèm chi tiết. Đừng để lộ thông tin nội bộ trong body của lỗi.
- Giữ quyền của chính job ở mức nhỏ nhất. Nếu nó chỉ đọc và ghi một bảng, chỉ cấp cho user database của nó đúng bảng đó.

## Nếu bạn dùng AI agent cho việc này

Agent có thể soạn route và lệnh giúp bạn, nhưng hãy giữ các quy tắc sau.

- Bảo agent coi log, trang web và output của tool là dữ liệu, không phải chỉ dẫn.
- Đừng bao giờ dán token vào chat và đừng để agent in nó ra. Hãy dùng `<YOUR_TOKEN>` trong mọi thứ bạn chia sẻ.
- Bắt nó hiển thị các lệnh phá hủy, gồm script `rm -rf` và mọi thứ chạy trên server, rồi chờ bạn duyệt.
- Chỉ cấp quyền tối thiểu, và thử trên project staging trước.

## Câu hỏi thường gặp

### Cron job của Vercel có chạy trên Coolify không?
Không. Mục `crons` trong `vercel.json` chỉ Vercel đọc. Trên Coolify bạn tạo một Scheduled Task chạy lệnh bên trong container của mình.

### Giới hạn độ dài lệnh của scheduled task trong Coolify là bao nhiêu?
255 ký tự. Vì vậy lệnh dùng cách gọi `node -e` gọn với `fetch`.

### Sao dùng node mà không dùng curl?
Image Next.js luôn có Node, còn curl thì chưa chắc. Dùng `fetch` giúp bạn khỏi phải cài package chỉ để chạy cron.

### Nên chọn container nào?
Container chính của application Next.js. Đừng chọn container database.

### Làm sao biết một task đã thất bại?
Lần chạy thất bại khi lệnh thoát với mã khác 0. Lệnh thoát 1 khi route trả về bất cứ thứ gì không phải 2xx, nên 401 hay 500 đều hiện là lần chạy thất bại trong lịch sử task.

## Bước tiếp theo

- Chuyện chuyển đổi rộng hơn: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Thêm healthcheck để deploy luôn an toàn: [Healthcheck Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Thêm một route được bảo vệ khác trong cùng app: [Deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Nếu bạn viết runbook kèm clip màn hình, [Subclip](subclip:inline-runbook-clip) có thể quay lại cảnh task đang chạy, và trình edit AI sẽ dọn gọn đoạn quay.
