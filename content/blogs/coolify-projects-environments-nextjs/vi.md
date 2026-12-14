---
title: Cách tổ chức project và environment trong Coolify cho Next.js
seoTitle: Tổ chức project và environment trong Coolify
description: Project, environment và resource trong Coolify là gì, cách chia cho app Next.js có database, và shared variables nằm ở đâu trong bức tranh này.
category: Triển khai
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: coolify project environment
keywords: [coolify project, coolify environment, coolify shared variables, coolify staging production, coolify resource]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip quay và dựng video demo màn hình, nên bạn có thể ghi lại cách project và environment được bố trí để chỉ cho đồng đội.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt trích dẫn của bài hướng dẫn trên tìm kiếm AI, để bạn biết tài liệu deploy của mình có được tìm thấy không.
---

Trong Coolify, một server chứa các project, một project chứa các environment, và một environment chứa các resource như app Next.js và database của nó. Bố trí đúng ngay từ đầu giúp staging và production không đụng nhau, biến môi trường cũng dễ quản lý hơn. Bài này giải thích từng cấp và một cách bố trí chạy tốt cho app Next.js.

Nói trước một giới hạn: các trang docs của Coolify mà mình đọc được có phần khái niệm và shared variables, nhưng không có hết từng nút để clone hay di chuyển resource. Chỗ nào mình không kiểm chứng được chi tiết giao diện, mình sẽ nói rõ.

![Sơ đồ: một server chứa project my-app với hai environment. Production có resource web cho app Next.js ở app.example.com và resource postgres mà app kết nối qua MY_DB_URL lúc runtime. Staging có resource web riêng chạy từ nhánh staging ở staging.example.com và một database postgres tách biệt. Cả hai resource web đều tham chiếu một shared variable của project.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## Trả lời nhanh

Dùng một project cho mỗi sản phẩm, bên trong tạo các environment như production và staging. Đặt app Next.js và database Postgres trong cùng một environment, làm hai resource riêng. Với giá trị nhiều resource cùng cần, dùng shared variables theo cú pháp `{{project.NAME}}`, còn secret thì chỉ để ở runtime.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Coolify | Tự host, docs hiện tại |
| App | Next.js 16 dùng Railpack hoặc Dockerfile |
| Database | Postgres làm một resource riêng trong Coolify |
| Giá trị mẫu | `app.example.com`, `MY_DB_URL`, `my-app` |

## Bốn khái niệm

Trang Concepts của Coolify định nghĩa như sau.

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| Server | Một máy chạy ứng dụng hoặc service, máy vật lý hay thuê đều được |
| Project | Nhóm các environment và resource bạn đã deploy lên server; một server chạy được nhiều project |
| Environment | Một bộ thiết lập quyết định cách các resource vận hành, ví dụ development để test và production cho app chạy thật |
| Resource | Một ứng dụng hoặc service bạn thiết lập, như website, database hay API, mỗi cái có domain, backup và healthcheck riêng |

Quan hệ theo docs: một server chứa một hoặc nhiều project, mỗi project có environment và resource riêng, và mỗi resource được deploy dưới dạng một Docker container.

## Một cách bố trí chạy tốt cho một app Next.js

Với trang nhỏ của mình, cách chia tiện nhất là một project, một environment production và hai resource: app Next.js và database Postgres. App build bằng Railpack, còn database là một resource riêng, không nhét vào container của app.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

Staging nên có database riêng. Trỏ staging vào database production là cách phổ biến nhất để làm hỏng dữ liệu thật trong lúc test.

## Bước 1: tạo project

Trong dashboard, bấm **New Project**, nhập tên rồi bấm **Continue**. Sau đó mở project và bấm **Create New Resource**. Đây là quy trình trong hướng dẫn app đầu tiên của Coolify.

## Bước 2: thêm resource vào environment

Thêm app từ Git trước, chọn build pack và port cần mở. Rồi thêm database làm resource thứ hai trong cùng environment. Cách cấu hình phía app xem ở bài [host Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).

Mình không kiểm chứng được từ các trang đã đọc các bước chính xác để tạo thêm environment, clone một environment, hay chuyển resource giữa các environment. Hãy xem giao diện và docs Coolify hiện tại trước khi dựa vào chúng.

## Bước 3: nối app với database

Các resource trong cùng một environment có thể gọi nhau. Hãy đưa connection string cho app dưới dạng biến runtime, không phải biến build.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

Phần cài đặt biến của Coolify có hai công tắc độc lập là **Build time** và **Runtime**. Biến mới mặc định bật cả hai. Với URL database mà app chỉ đọc sau khi khởi động, hãy đặt Build time thành "Not available during build". Docs cũng nói build argument có thể vẫn lộ trong metadata của image, và Docker BuildKit secrets dùng được cho các giá trị nhạy cảm lúc build nếu build server hỗ trợ BuildKit.

## Bước 4: shared variables

Shared variables cho phép nhiều resource cùng tham chiếu một giá trị thay vì copy ra nhiều nơi. Coolify ghi nhận bốn phạm vi: team, project, environment và server. Biến cấp project dùng cú pháp `{{project.VARIABLE_NAME}}`, và trang environment lấy `{{environment.DATABASE_URL}}` làm ví dụ.

Vài điều rút ra từ docs, đáng nhớ:

- Tạo một shared variable không tự thêm nó vào resource nào. Bạn phải thêm tham chiếu ở nơi resource cần, rồi redeploy hoặc restart.
- Tham chiếu cấp server được phân giải theo server đang chạy resource đó.
- Xóa một shared variable không xóa các tham chiếu tới nó trong cấu hình resource.
- Tham chiếu tới shared variable đã khóa (locked) vẫn là tham chiếu và không làm lộ secret khi bạn bấm nút copy.

Ví dụ một tham chiếu trong biến của resource:

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## Đặt tên cho dễ đọc

Đặt tên project theo sản phẩm, environment theo giai đoạn, resource theo việc nó làm. Ví dụ `my-app` cho project, `production` và `staging` cho environment, `web` và `postgres` cho resource, thì dashboard và log deploy rất dễ quét mắt khi bạn có nhiều server. Tránh đưa ngày tháng hay tên người vào tên, vì chúng nhanh lỗi thời. Docs Coolify nói mỗi resource có domain, backup và healthcheck riêng, nên một cái tên resource rõ ràng cũng cho bạn biết mình đang sửa cài đặt nào.

## Bước 5: tách staging khỏi production

Cho mỗi environment domain, branch và database riêng. App staging chạy ở `staging.example.com` và deploy từ branch staging thì thay đổi lỗi sẽ không bao giờ chạm tới production. Thêm healthcheck vào từng environment để bắt deploy hỏng, như trong [bài về healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Hai app trong một project | Cùng một nhóm, nhưng container tách biệt | Ổn với một sản phẩm; sản phẩm không liên quan thì dùng project riêng |
| Secret bị đánh dấu build time | Có thể lộ trong metadata của image | Chỉ dùng runtime hoặc BuildKit secrets |
| Xóa shared variable | Tham chiếu vẫn nằm trong cấu hình resource | Tự xóa các tham chiếu |
| Đổi giá trị biến | Container đang chạy không nhận giá trị mới | Redeploy hoặc restart |
| Resource trên server chỉ để build | Không được phép | Build server không chứa được resource |
| Preview deployment | Không giống environment staging | Xử lý tách riêng |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| App không kết nối được database | Sai connection string, hoặc khác environment hay network | Dùng URL nội bộ lấy từ resource database |
| Giá trị `NEXT_PUBLIC_` trống trên trình duyệt | Biến không có sẵn lúc build | Bật Build time rồi build lại |
| Shared variable hiện ra như chữ thường | Sai phạm vi hoặc sai cú pháp | Kiểm tra `{{project.NAME}}` và xem biến có tồn tại ở phạm vi đó không |
| Staging làm đổi dữ liệu production | Dùng chung database | Cho staging database riêng |
| Thay đổi không có tác dụng | Container chưa được khởi động lại | Redeploy |

## Bảo mật

- Đừng đánh dấu secret là build time trừ khi bước build thật sự cần.
- Dùng shared variable đã khóa cho secret, để nút copy không làm lộ chúng.
- Giữ thông tin đăng nhập của production và staging khác nhau.
- Đừng commit file `.env`, và loại chúng ra khỏi image.
- Chỉ cấp cho user database những quyền app cần.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ dẫn.
- Đừng bao giờ dán secret vào chat hay để agent in ra giá trị biến.
- Bắt nó hiển thị các thao tác phá hủy (xóa resource, environment hay volume, force deploy) và chờ bạn duyệt.
- Cấp cho nó API token có phạm vi giới hạn và làm trong environment staging trước.

## Câu hỏi thường gặp

### Project và environment trong Coolify khác nhau thế nào?
Project là nhóm cấp cao nhất. Environment, như production hay development, nằm bên trong nó và quyết định cách các resource vận hành.

### Tôi có thể chạy nhiều project trên một server không?
Có. Docs của Coolify nói bạn chạy được nhiều project trên một server, ví dụ tách project cá nhân và project công việc.

### Resource là gì?
Một ứng dụng hoặc service bạn thiết lập, như website, database hay API. Mỗi cái được deploy dưới dạng Docker container.

### Shared variables hoạt động thế nào?
Bạn định nghĩa một giá trị ở phạm vi team, project, environment hoặc server, rồi tham chiếu nó, ví dụ `{{project.NAME}}`, trong từng resource cần dùng.

### Database có nên nằm cùng environment với app không?
Của mình là một resource riêng bên cạnh app. Hãy giữ mỗi environment một database.

## Bước tiếp theo

- Cài đặt và deploy trước: [Host app Next.js trên VPS với Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Trải ra nhiều máy: [Thêm nhiều server vào Coolify](/blogs/add-multiple-servers-coolify).
- Chuyển từ Vercel sang: [Chuyển app Next.js từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
