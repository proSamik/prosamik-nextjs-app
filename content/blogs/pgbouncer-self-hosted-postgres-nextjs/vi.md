---
title: Cách dùng PgBouncer với Postgres self-host và Next.js
seoTitle: Dùng PgBouncer với Postgres self-host và Next.js
description: Đặt PgBouncer trước Postgres self-host cho app Next.js: transaction pooling, config tối thiểu, chạy migration bằng URL trực tiếp và các giới hạn cần biết.
category: Cơ sở dữ liệu
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer postgres self-host, connection pooling postgres nextjs, pgbouncer transaction pooling, pgbouncer docker]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip quay và edit video demo màn hình, nên bạn có thể quay gọn một clip đổi pool size và số connection sau đó để đưa vào runbook.
rankizzBlurb: Rankizz theo dõi một bài hướng dẫn như thế này đang xếp hạng ra sao và được AI search trích dẫn thế nào, để bạn biết nội dung về database có tới tay người đọc không.
---

PgBouncer là một connection pooler nằm giữa app và Postgres. Nhiều connection từ app dùng chung một nhóm nhỏ connection thật tới Postgres, nên app Next.js chạy nhiều instance hay gặp đợt request tăng vọt cũng không làm cạn server. Bài này nói về lúc nào bạn cần PgBouncer, một config tối thiểu, cách trỏ app Next.js vào nó và những thứ không còn chạy được khi dùng transaction pooling.

Setup của mình là một site Next.js trên Coolify, Postgres là một resource riêng trong Coolify, và mình kết nối thẳng tới Postgres. Mọi thứ về PgBouncer bên dưới đều lấy từ tài liệu chính thức của PgBouncer, Prisma, node-postgres và Coolify, chứ không phải từ việc mình chạy PgBouncer ngoài production. Chỗ nào mình chưa kiểm chứng được thì mình nói rõ.

![Sơ đồ: Next.js instance 1 và 2, mỗi cái pool max 5, cùng worker hoặc cron có pool riêng, kết nối qua MY_DB_URL tới PgBouncer ở cổng 6432 với pool_mode = transaction, default_pool_size 20 và max_client_conn 200. PgBouncer chỉ mở vài kết nối server tới Postgres ở cổng 5432. Migration như Prisma Migrate đi thẳng qua MY_DIRECT_DB_URL, bỏ qua pooler. Ở chế độ transaction, SET, LISTEN, advisory lock và PREPARE sẽ hỏng.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## Trả lời nhanh

Chạy PgBouncer thành một container riêng cạnh Postgres, đặt `pool_mode = transaction`, và cho app dùng URL của PgBouncer (cổng 6432) cho các query lúc runtime. Giữ thêm một URL Postgres trực tiếp cho migration, vì công cụ migration giữ session state. Tránh các tính năng theo session trong code app: `SET`, `LISTEN`, session advisory lock và `PREPARE` ở mức SQL.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

Biến runtime `MY_DB_URL` trỏ vào PgBouncer. Một biến thứ hai như `MY_DIRECT_DB_URL` trỏ vào Postgres và chỉ dùng cho migration.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, App Router, route handler chạy Node.js |
| Postgres | Self-host, ví dụ một resource PostgreSQL trong Coolify |
| PgBouncer | Bản hiện hành nào cũng được; một container cạnh Postgres |
| Driver | `pg` (node-postgres), hoặc Prisma với driver adapter |
| Biến môi trường | `MY_DB_URL` (qua pool), `MY_DIRECT_DB_URL` (trực tiếp), cả hai là secret lúc runtime |

## Bạn có cần PgBouncer không?

Bạn cần nó khi số connection Postgres mà app mở ra tiến gần giới hạn của server. Với một instance Next.js dùng một pool `pg` thì thường là chưa cần.

node-postgres ghi trong tài liệu rằng `max` của `Pool` mặc định là 10 và `idleTimeoutMillis` là 10 giây. Vậy một instance giữ tối đa mười connection. Chuyện bắt đầu khi bạn nhân lên: nhiều instance app, bản preview hay staging, một worker, một cron job và một lần chạy migration. Mỗi cái có pool riêng. Cộng hết lại rồi so với `max_connections` của Postgres.

Hãy xem số liệu hiện tại trước khi thêm một thành phần mới:

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

Nếu số đếm còn xa giới hạn thì bỏ qua PgBouncer. Nếu bạn thấy nhiều connection `idle` từ nhiều app, pooler sẽ giải quyết được. Tài liệu self-hosting của Plunk mô tả đúng cách tách này: một `DATABASE_URL` qua pool, "typically through PgBouncer", cho runtime và một `DIRECT_DATABASE_URL` phải "must bypass any connection pooler" cho migration của Prisma.

## Bước 1: chọn pool mode

PgBouncer có ba pool mode và lựa chọn này quyết định app của bạn làm được gì. Theo tài liệu tham chiếu config của PgBouncer:

| Mode | Khi nào connection tới server được trả lại | Ghi chú |
| --- | --- | --- |
| `session` | Khi client ngắt kết nối | Mặc định. Ít bất ngờ nhất, tiết kiệm ít nhất. |
| `transaction` | Khi transaction kết thúc | Chia sẻ tốt nhất. Các tính năng theo session sẽ hỏng. |
| `statement` | Sau mỗi query | Không cho phép transaction nhiều statement. |

Với app Next.js chạy các query ngắn cho mỗi request thì `transaction` là lựa chọn thường gặp. `pool_mode` mặc định là `session`, nên bạn phải tự đặt.

## Bước 2: viết config

Tạo file `pgbouncer.ini`. Section `[databases]` ánh xạ tên mà client gọi tới một đích Postgres thật. Các key `host`, `port` và `dbname` đều có trong tài liệu; `port` mặc định là 5432 và `dbname` mặc định lấy theo tên phía client.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

Ý nghĩa của các setting chính, kèm giá trị mặc định theo tài liệu:

| Setting | Mặc định | Tác dụng |
| --- | --- | --- |
| `listen_port` | 6432 | Cổng client kết nối vào. |
| `default_pool_size` | 20 | Số connection tới server tối đa cho mỗi cặp user và database. |
| `max_client_conn` | 100 | Số connection client tối đa PgBouncer nhận. Khi tăng có thể phải nâng giới hạn file descriptor của hệ điều hành. |
| `auth_type` | md5 | Dùng `scram-sha-256` nếu role Postgres của bạn dùng SCRAM. |
| `max_prepared_statements` | 200 | Theo dõi prepared statement ở mức protocol trong transaction mode. `0` là tắt hỗ trợ. |

`max_client_conn` có thể lớn hơn `default_pool_size` rất nhiều. Đó chính là mục đích: hàng trăm connection client dùng chung hai mươi connection tới server. Hãy giữ `default_pool_size` thấp hơn `max_connections` của Postgres, và nhớ rằng giới hạn này tính theo từng cặp user và database.

`auth_file` liệt kê user, mỗi dòng một user, với tên và mật khẩu hoặc hash đặt trong dấu nháy kép:

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

Tùy `auth_type`, bạn có thể dùng mật khẩu thường hoặc hash MD5, nhưng nên lấy secret SCRAM từ Postgres vì khi đó trong file không có mật khẩu dạng văn bản thuần. Tài liệu PgBouncer còn mô tả `auth_query`, tra user ngay trong Postgres, và khuyên dùng một hàm `SECURITY DEFINER` thay vì truy cập thẳng `pg_authid`. Chọn cách nào thì cũng hãy mount file như một secret và đừng để nó trong repo.

## Bước 3: chạy cạnh Postgres

Chạy PgBouncer trong cùng Docker network với database để app gọi cả hai bằng tên container và không có gì lộ ra public. Trên Coolify, tài liệu PostgreSQL nói cổng 5432 mặc định là nội bộ và cổng public là tùy chọn. Trang PostgreSQL của Coolify không nhắc tới PgBouncer hay bất kỳ pooler nào, nên mình không thể nói Coolify có hỗ trợ sẵn. Mình cũng không khẳng định là có.

Cách chung mình sẽ làm: thêm PgBouncer thành một container riêng hoặc một resource dựa trên compose, trong cùng destination network với Postgres, mount `pgbouncer.ini` và file auth, rồi chỉ mở cổng 6432 trong nội bộ. Mình chưa kiểm chứng các bước cụ thể cho một image PgBouncer nào trên Coolify, nên hãy xem tài liệu của image đó để biết nó đọc config ở đâu.

Đừng publish cổng 6432 ra internet trừ khi có client bên ngoài thật sự cần.

## Bước 4: trỏ app Next.js vào nó

Với các query lúc runtime, hãy dùng host và cổng của PgBouncer. Với `pg`:

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

Có hai lựa chọn ở đây. `max: 5` giữ mỗi instance của app nhỏ vì PgBouncer lo việc chia sẻ; mặc định của node-postgres là 10. Còn `connectionTimeoutMillis` được đặt vì mặc định của nó là `0`, nghĩa là không timeout, nên pool bị đầy có thể làm một request treo mãi.

Hãy tạo pool một lần ở cấp module, không tạo trong request handler, và luôn trả lại các client bạn lấy bằng `pool.connect()`. node-postgres cảnh báo rằng client không được trả lại sẽ làm pool cạn.

Đặt `MY_DB_URL` làm biến runtime trong Coolify. Nó chứa mật khẩu, nên đừng đánh dấu là có sẵn lúc build trừ khi bước build của bạn thật sự query database.

## Bước 5: để migration chạy bằng URL trực tiếp

Công cụ migration dùng session state và thường cần một connection ổn định. Tài liệu Prisma nói Prisma Migrate "designed to use a single connection" và không hỗ trợ pooling qua PgBouncer, và chạy migration qua PgBouncer có thể lỗi `prepared statement "s0" already exists`. Cách của họ dùng hai biến: `DATABASE_URL` qua pool cho client và `DIRECT_URL` cho các lệnh CLI.

Bạn làm tương tự với tên chung chung:

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

Chạy lệnh migration (ví dụ `npm run db:migrate`) với `MY_DIRECT_DB_URL` và chạy app với `MY_DB_URL`. Nếu build bằng Dockerfile và migration chạy lúc build, bước build cần URL trực tiếp dưới dạng build argument. Hãy coi nó là secret, và xem ghi chú về biến lúc build trong [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Prisma cũng ghi `pgbouncer=true` trên URL cho các bản PgBouncer cũ, và khuyên không đặt nó với PgBouncer 1.21.0 trở lên. Hãy kiểm tra phiên bản của bạn trước khi thêm.

## Bước 6: kiểm tra

Kết nối vào admin console qua database dành riêng tên `pgbouncer`. Chỉ user trong `admin_users` hoặc `stats_users` mới vào được; theo tài liệu, stats user chỉ được dùng các lệnh `SHOW`.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

Bạn sẽ thấy một dòng cho database của mình với số connection client và server. Khi có tải, số client tăng còn connection tới server vẫn quanh `default_pool_size`. Sau đó, từ chính Postgres, `SELECT count(*) FROM pg_stat_activity;` phải vẫn nhỏ. Trang config của PgBouncer không ghi `SHOW POOLS` theo tên, nên hãy kiểm tra layout các cột trong tài liệu console cho đúng phiên bản của bạn.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| `SET` hoặc `RESET` trong code app | Không được hỗ trợ trong transaction pooling | Dùng `SET LOCAL` trong transaction, hoặc tránh dùng. |
| Listener `LISTEN` / `NOTIFY` | Không chạy qua transaction pool | Dùng connection trực tiếp cho listener. |
| Session advisory lock | Không được hỗ trợ | Dùng advisory lock ở mức transaction. |
| SQL `PREPARE` / `EXECUTE` | Được chuyển thẳng, không được theo dõi | Dùng prepared statement ở mức protocol (phần lớn driver làm vậy). |
| Bảng tạm với `PRESERVE ROWS` | Không được hỗ trợ | Tạo và dùng trong cùng một transaction. |
| `search_path` đặt bằng `SET` | Có thể rò sang client khác trước PostgreSQL 18 | Đặt trên role, hoặc dùng tên có kèm schema. |
| `server_reset_query` | Mặc định không chạy trong transaction mode | Đừng trông vào nó để dọn state. |

Danh sách tính năng không được hỗ trợ lấy từ trang features của PgBouncer. Hãy viết code sao cho mỗi transaction đều tự đứng được một mình.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `prepared statement "s0" already exists` | Migration hoặc một client đã chạy qua PgBouncer | Chạy migration bằng URL trực tiếp. |
| Client chờ rồi timeout | Pool cạn, hoặc đã chạm `max_client_conn` | Tăng `max_client_conn`, giảm `max` mỗi instance, trả lại client. |
| Lỗi xác thực với user hợp lệ | `auth_type` không khớp secret đã lưu, hoặc user không có trong `auth_file` | Cho `auth_type` khớp định dạng secret; export lại dòng đó. |
| `no more connections allowed (max_client_conn)` | Số client vượt `max_client_conn` | Tăng giới hạn, và nâng giới hạn file descriptor nếu cần. |
| Setting bị mất giữa các query | Session state trong transaction mode | Chuyển `SET` vào transaction hoặc vào role. |
| Startup parameter bị từ chối | Driver gửi một parameter mà PgBouncer không nhận | Thêm vào `ignore_startup_parameters` nếu bỏ qua nó là an toàn. |

## Bảo mật

- Giữ PgBouncer trong Docker network riêng tư. Chỉ mở cổng 6432 khi có client bên ngoài cần, và khi đó hãy giới hạn bằng firewall.
- Dùng SCRAM và giữ file auth ngoài Git và các layer của image. Mount nó như một secret.
- Dùng một role admin riêng cho console và đừng để nó trong biến của app.
- Chỉ cấp cho role của app những quyền nó cần.
- Nếu được, đừng để URL trực tiếp dùng cho migration trong container runtime, để app đang chạy không thể thay đổi schema.

## Nếu bạn nhờ AI agent làm việc này

Agent có thể viết nháp config và code pool, nhưng hãy theo các quy tắc sau.

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán connection string hay file auth vào chat, và đừng để agent in chúng ra. Dùng `<YOUR_DB_URL>` trong mọi thứ bạn chia sẻ.
- Bắt nó hiển thị các lệnh phá hủy, như drop database, xóa volume, sửa DNS hay force deploy, và chờ bạn duyệt.
- Cấp quyền tối thiểu: một role database bị giới hạn và dùng database staging trước.

## Câu hỏi thường gặp

### Next.js có cần PgBouncer không?
Chỉ khi các instance cộng lại mở nhiều connection hơn mức Postgres cho phép. Một instance với pool `pg` mặc định giữ tối đa mười connection, nên một site nhỏ hiếm khi cần.

### Nên dùng pool mode nào?
Dùng `transaction` cho các query ngắn kiểu request. Mode này chia sẻ connection tới server tốt nhất, nhưng `SET`, `LISTEN`, session advisory lock và `PREPARE` ở mức SQL không chạy được trong đó. Mặc định là `session`.

### Có chạy migration Prisma qua PgBouncer được không?
Không. Prisma ghi rõ Migrate dùng một connection duy nhất và không hỗ trợ PgBouncer. Hãy dùng URL trực tiếp cho lệnh CLI và URL qua pool cho client.

### Coolify có sẵn PgBouncer không?
Tài liệu PostgreSQL của nó không nhắc tới pooler, nên mình không xác nhận được là có hỗ trợ sẵn. Hãy chạy PgBouncer thành một container riêng trong cùng network.

### `default_pool_size` nên đặt bao nhiêu?
Mặc định là 20 cho mỗi cặp user và database. Giữ nó thấp hơn `max_connections` của Postgres và chừa chỗ cho connection admin và migration, rồi chỉnh theo những gì `SHOW POOLS` cho thấy.

## Bước tiếp theo

- Bảo vệ dữ liệu bạn đang pool: [Backup Postgres trong Coolify](/blogs/postgres-backups-coolify).
- Dựng nền tảng trước: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Giữ cho deploy an toàn: [Healthcheck của Coolify cho Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Nếu bạn muốn theo dõi một bài hướng dẫn như thế này xếp hạng ra sao và được AI search trích dẫn thế nào, [Rankizz](rankizz:inline-guide-tracking) là workspace dành cho việc đó.
