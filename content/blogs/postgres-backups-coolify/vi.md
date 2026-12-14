---
title: Cách backup Postgres trong Coolify và test restore
seoTitle: Backup Postgres trong Coolify và cách test restore
description: Cài lịch backup Postgres trong Coolify, đặt retention rồi restore file dump vào một database dùng một lần bằng pg_restore để chắc chắn backup dùng được.
category: Cơ sở dữ liệu
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: backup postgres coolify
keywords: [backup postgres coolify, sao lưu database coolify, pg_dump restore, test pg_restore, coolify backup theo lịch]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, nên buổi tập restore có thể thành một clip ngắn để đồng đội làm theo.
rankizzBlurb: Rankizz theo dõi thứ hạng các trang bạn đã đăng và việc AI search trích dẫn chúng, kèm API để làm báo cáo cho runbook backup bạn công bố.
---

Database Postgres trên Coolify chưa được coi là an toàn cho đến khi bạn đặt lịch backup, gửi một bản sao ra khỏi server và restore thử ít nhất một lần. Coolify có sẵn tính năng backup theo lịch cho PostgreSQL. Bài này mình chỉ bạn cách bật nó, nên đặt retention thế nào và cách chứng minh file dump restore được bằng `pg_restore`.

Setup của mình là một site Next.js chạy trên Coolify, còn Postgres là một resource riêng trong Coolify. Phần hành vi của Coolify bên dưới lấy từ tài liệu backup chính thức của Coolify, còn các lệnh restore lấy từ tài liệu PostgreSQL. Mình không đưa số liệu về dung lượng hay thời gian backup của mình, vì mình chưa có số đã kiểm chứng để chia sẻ.

![Sơ đồ: dùng + Add schedule để thêm lịch (cron, daily, hourly hoặc weekly) cho resource Postgres trong Coolify, resource này ghi bản dump định kỳ vào /data/coolify/backups trên cùng server, nơi bạn đặt retention. Bước upload đưa một bản sao ra ngoài server, lên S3, SFTP, FTPS hoặc WebDAV. pg_restore -O nạp bản đó vào restore_test, một database dùng xong bỏ, rồi bạn kiểm tra dữ liệu bằng \dt, count(*) và app staging.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## Trả lời nhanh

Mở resource Postgres trong Coolify, chọn **Backups**, chọn **+ Add**, nhập một cron expression hoặc tên tần suất như `daily`, rồi chọn **Add schedule**. Đặt retention, thêm một nơi lưu ngoài server, sau đó restore một bản sao vào database dùng một lần và kiểm tra các bảng của app. Backup mà bạn chưa từng restore thì chỉ là một cái file.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Nền tảng | Coolify (self-hosted), Postgres là một database resource |
| Công cụ backup | Backup theo lịch của Coolify |
| Công cụ restore | `pg_restore` và `psql` của PostgreSQL |
| Bản sao ngoài server | Storage tương thích S3 (xem bài đi kèm) |
| Tên dùng trong bài | `my-backup.dump`, `restore_test`, `my-app` (tên giữ chỗ) |

## Coolify backup những gì

Tính năng backup database của Coolify hỗ trợ PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse và SQLite. Redis, Dragonfly và KeyDB thì không. Backup chạy trên server chứa database và chỉ chạy khi database đang hoạt động.

Với resource Postgres, bạn có thể backup toàn bộ database hoặc chọn từng cái. File được ghi trên server tại `/data/coolify/backups`. Đường dẫn này nằm trên cùng máy với database, và đó là chỗ đầu tiên cần sửa: bản sao nằm trên cùng ổ đĩa thì không sống sót khi mất server.

## Bước 1: tạo lịch backup

Trong Coolify, mở project của bạn rồi mở resource PostgreSQL. Sau đó:

1. Chọn **Backups**.
2. Chọn **+ Add**.
3. Nhập tần suất. Bạn có thể gõ cron expression hoặc chọn tên có sẵn: `hourly`, `daily`, `weekly`, `monthly` hoặc `yearly`.
4. Chọn **Add schedule**.

Cron chuẩn năm trường chạy được. `0 3 * * *` nghĩa là mỗi ngày lúc 03:00 theo múi giờ của server, nên hãy kiểm tra múi giờ đó trước khi tin vào một khung giờ. Timeout mặc định của job trong tài liệu là 3600 giây.

Chọn tần suất dựa vào lượng dữ liệu bạn chấp nhận mất. Backup hằng ngày nghĩa là có thể mất tối đa một ngày. Nếu thế là quá nhiều, hãy đặt lịch dày hơn, hoặc thêm point-in-time recovery bằng WAL archiving, thứ mà backup theo lịch của Coolify không có (chúng là logical dump).

## Bước 2: đặt retention

Coolify có thể giới hạn backup cục bộ theo số lượng, theo tuổi và theo dung lượng, và `0` nghĩa là không giới hạn. Hãy đặt ít nhất giới hạn về số lượng hoặc tuổi, nếu không thư mục backup cứ phình ra cho đến khi đầy ổ đĩa. Ổ đĩa đầy sẽ làm hỏng chính database mà backup sinh ra để bảo vệ.

Điểm khởi đầu hợp lý là giữ vài ngày bản sao cục bộ và lịch sử dài hơn trên object storage. Con số cụ thể phụ thuộc vào dung lượng database và ổ đĩa của bạn, nên hãy tính từ dữ liệu thật của mình.

## Bước 3: thêm nơi lưu ngoài server

Coolify có thể upload lên storage S3, SFTP, FTPS hoặc WebDAV. Theo tài liệu, file cục bộ chỉ bị xóa sau khi mọi đích đã chọn đều upload thành công, nên upload lỗi sẽ không xóa mất bản sao duy nhất của bạn. Bài đi kèm hướng dẫn đầy đủ cách cài S3 và Cloudflare R2: [Backup Coolify lên S3 hoặc Cloudflare R2](/blogs/coolify-backups-s3-r2).

## Bước 4: chạy thử một lần và kiểm tra file

Sau khi thêm lịch, hãy kích hoạt một backup ngay thay vì chờ đồng hồ. Rồi kiểm tra kết quả trên server:

```bash
ls -lh /data/coolify/backups
```

Bạn sẽ thấy một file dump có dung lượng hợp lý và timestamp mới. File 0 byte hoặc quá nhỏ nghĩa là job lỗi hoặc database trống. Coolify báo cho team ở lần lỗi đầu tiên, sau đó tối đa mỗi ngày một lần, và không bao giờ tự tắt lịch, nên một lịch bị hỏng sẽ cứ lỗi mãi cho đến khi bạn sửa. Hãy bật một kênh thông báo trong Coolify để bạn thực sự nhìn thấy lỗi.

## Bước 5: restore vào database dùng một lần

Tài liệu Coolify nói rằng backup thành công chỉ cho thấy file đã được tạo, và khuyên restore một bản sao vào database dùng một lần rồi xác nhận app đọc được. Trong tài liệu mình đọc không thấy mô tả restore một cú nhấp trên giao diện, nên mình restore thủ công bằng công cụ PostgreSQL chuẩn.

Trước tiên, xác định định dạng của file dump. `pg_restore` đọc các archive do `pg_dump` tạo ở định dạng custom, directory hoặc tar. `pg_restore` không xử lý dump SQL thuần, với loại đó hãy dùng `psql -f`. Liệt kê mục lục của archive để biết bạn đang có loại nào:

```bash
pg_restore -l my-backup.dump | head
```

Nếu lệnh đó in ra mục lục, hãy restore vào một database mới và trống. Làm việc này trên một Postgres thử nghiệm, đừng làm trên resource production.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` restore thẳng vào database được nêu tên, còn `-O` (`--no-owner`) bỏ qua các câu lệnh gán owner để role nào cũng chạy được restore và sẽ là owner của các object. Vài tùy chọn hữu ích trong tài liệu `pg_restore`: `-e` dừng ở lỗi đầu tiên, `-j n` restore với `n` session song song cho định dạng custom và directory, và `-1` gói tất cả vào một transaction (không dùng chung được với `-j`).

Nếu lệnh báo lỗi ở một số object, hãy đọc thông báo chứ đừng bỏ qua. Nguyên nhân thường là thiếu extension hoặc role.

Sau đó kiểm tra dữ liệu:

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

So số dòng với production. Cuối cùng, trỏ một bản staging của app vào `restore_test` và mở thử vài trang. Xong thì xóa database thử nghiệm:

```bash
dropdb restore_test
```

## Tự tạo thêm một bản dump thủ công

Trước một thay đổi rủi ro như migration lớn, hãy tự dump từ container của database. Thay tên container bằng tên của bạn, dùng `docker ps` để tìm.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` ghi định dạng custom mà `pg_restore` xử lý được, có nén và cho phép restore chọn lọc. Hãy cất file ở nơi khác ngoài server database, và đừng commit nó lên Git vì nó chứa dữ liệu của bạn.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Database đang dừng | Backup theo lịch chỉ chạy khi nó đang hoạt động | Giữ nó chạy và theo dõi resource. |
| Ổ đĩa đầy vì backup | Retention đang là `0` (không giới hạn) | Đặt giới hạn theo số lượng hoặc tuổi. |
| Database bị xóa trong Coolify | File backup mặc định vẫn được giữ lại | Chỉ chọn tùy chọn xóa backup khi bạn thật sự muốn. |
| File backup có nhưng hỏng | Chỉ xác nhận được là file đã tạo | Test restore định kỳ. |
| Database của service (compose stack) | Thông tin đăng nhập lấy từ env của container, như `POSTGRES_PASSWORD` | Đảm bảo các biến đó tồn tại. |
| Redis trong cùng project | Không nằm trong backup của Coolify | Backup bằng cách khác hoặc coi nó là cache. |
| Dump từ Postgres mới hơn nơi restore | Restore có thể lỗi vì tính năng mới | Restore bằng cùng major version hoặc mới hơn. |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Không thấy file backup nào | Database không chạy, hoặc lịch chưa được lưu | Khởi động database, kiểm tra **Backups**, chạy thử một lần. |
| Job lỗi với database của service | Thiếu một biến cần thiết; tài liệu cảnh báo thiếu biến tên database của MySQL hoặc MariaDB có thể làm job dừng | Thêm biến mà tài liệu nêu cho engine của bạn. |
| `pg_restore: error: input file appears to be a text format dump` | File là dump SQL thuần | Restore bằng `psql -d restore_test -f file.sql`. |
| `pg_restore: error: ... already exists` | Restore vào database không trống | Restore vào database mới, hoặc dùng `--clean --if-exists`. |
| Restore lỗi `role ... does not exist` | Dump nhắc đến role không có ở đích | Dùng `-O`, hoặc tạo các role trước. |
| Upload lên storage thất bại | Sai credentials, bucket hoặc endpoint | Xem bài về S3 và kiểm tra lại storage. |
| Link download không dùng được nữa | Link download S3 hết hạn sau 15 phút | Tạo link mới. |

## Bảo mật

- Backup chứa toàn bộ database của bạn, kể cả dữ liệu cá nhân. Hãy coi chúng như secret.
- Dùng bucket private và một token chỉ có quyền trên bucket đó.
- Download từ Coolify cần role Admin hoặc Owner, nên giữ nhóm này nhỏ thôi.
- Đừng bao giờ để file dump trong Git, bucket công khai hay khung chat.
- Chỉ restore vào database thử nghiệm không truy cập được từ internet.
- Xoay key của storage nếu bị lộ.

## Nếu bạn dùng AI agent cho việc này

Một agent có thể soạn kế hoạch đặt lịch và buổi tập restore, với các quy tắc sau.

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán connection string hay key của storage vào chat, và đừng để agent in chúng ra. Hãy dùng `<YOUR_DB_URL>` trong mọi thứ bạn chia sẻ.
- Bắt nó hiển thị các lệnh phá hủy, gồm `dropdb`, `pg_restore --clean`, xóa volume hoặc bucket, rồi chờ bạn duyệt.
- Cấp quyền tối thiểu: một token giới hạn phạm vi và một database staging cho buổi tập restore.

## Câu hỏi thường gặp

### Coolify có tự động backup Postgres không?
Chỉ sau khi bạn thêm lịch. Mở database, chọn **Backups**, chọn **+ Add**, chọn tần suất rồi chọn **Add schedule**.

### Coolify lưu backup database ở đâu?
Trên server tại `/data/coolify/backups`, và tùy chọn thêm trên storage S3, SFTP, FTPS hoặc WebDAV. Hãy giữ một bản sao ngoài server.

### Làm sao restore backup Postgres của Coolify?
Lấy file dump, tạo một database trống rồi chạy `pg_restore -O -d <db> <file>` cho dump định dạng custom, hoặc `psql -f` cho SQL thuần. Hãy test trên database thử nghiệm trước.

### Nên backup bao lâu một lần?
Tùy lượng dữ liệu bạn chấp nhận mất. Với app nhỏ thì hằng ngày là phổ biến. Muốn mất ít hơn, hãy đặt lịch dày hơn hoặc dùng WAL archiving, thứ mà dump theo lịch của Coolify không làm.

### Job backup chạy thành công là đủ chưa?
Chưa. Nó chỉ chứng minh một file đã được tạo. Hãy restore và kiểm tra dữ liệu của bạn.

## Bước tiếp theo

- Gửi bản sao ra khỏi server: [Backup Coolify lên S3 hoặc Cloudflare R2](/blogs/coolify-backups-s3-r2).
- Pool kết nối tới cùng database: [PgBouncer với Postgres self-hosted và Next.js](/blogs/pgbouncer-self-hosted-postgres-nextjs).
- Phần setup nền tảng: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Nếu bạn ghi lại buổi tập restore thành runbook, [Subclip](subclip:inline-restore-drill) có thể quay phiên terminal và trình edit AI của nó sẽ cắt gọn bản quay.
