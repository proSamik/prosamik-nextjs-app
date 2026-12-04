---
title: Deploy Coolify bị lỗi nhưng build local vẫn chạy: cách debug
seoTitle: Deploy Coolify lỗi nhưng build local chạy bình thường
description: Coolify deploy lỗi trong khi build local vẫn qua? Kiểm tra commit đã push, đọc log deploy, build lại từ bản clone sạch rồi kiểm tra migration.
category: Deployment
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify deploy failed
keywords: [coolify deploy failed, lỗi deploy coolify, coolify build failed nhưng local chạy được, log deploy coolify api, ts2307 docker build, monorepo docker build context, coolify base directory, next.js build lỗi trong docker, migration coolify deploy lỗi, coolify commit cũ]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip quay và chỉnh sửa video demo màn hình, nên bạn có thể quay một clip ngắn về lần deploy lỗi và cách sửa để dùng cho runbook hoặc gửi đồng đội.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn deploy của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Khi deploy Coolify bị lỗi mà cùng đoạn code đó build được trên laptop của bạn, nguyên nhân gần như luôn nằm ở chỗ hai bản build khác nhau: code khác, file khác, hoặc thứ tự các bước khác. Bài này đưa cho bạn một thứ tự cố định để tìm ra điểm khác biệt đó, kèm trường hợp thật mình đã gặp: lỗi TypeScript `TS2307` chỉ xuất hiện bên trong bản build Docker của Coolify.

Bài dành cho ai deploy app Node hoặc Next.js lên Coolify từ GitHub, nhất là từ monorepo. Mình viết dựa trên một lần deploy lỗi thật của web backend trong app của mình (một app Next.js nằm trong repo lớn, nơi cũng chứa trình chỉnh sửa video desktop Subclip của mình). Tên và đường dẫn bên dưới đã được viết chung chung, còn code thì mình cố tình đơn giản hóa.

![Sơ đồ: bên trái, laptop của bạn giữ toàn bộ repo với các thư mục web, cloud-render và desktop. Một file test trong web import file từ thư mục cloud-render nằm cạnh, và npm test chạy qua. Laptop push lên GitHub main, nơi chỉ có các commit đã push. Coolify clone repo và build với base directory là web, nên thư mục cloud-render không nằm trong build context. npm run build chạy bước kiểm tra kiểu, và bước này lỗi với TS2307 Cannot find module.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## Trả lời nhanh

1. Kiểm tra commit mà Coolify build có đúng là commit bạn nghĩ không. So sánh commit của lần deploy với `git log origin/main -1`. Commit chưa push thì Coolify không bao giờ thấy.
2. Đọc log deploy từ lỗi đầu tiên, đừng đọc từ dòng cuối. Dùng giao diện web hoặc API với token được phép đọc deployment.
3. Xác định bước nào hỏng: cài đặt, build (kiểm tra kiểu, bundling), hay khởi động và healthcheck.
4. Build lại đúng commit đó từ một bản checkout sạch, với cùng base directory mà Coolify dùng. Nếu build chỉ lỗi ở đó, thường là do một file nằm ngoài build context.
5. Trước khi deploy lại, kiểm tra xem migration database nào đã chạy trong lần deploy lỗi.

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Bạn sẽ thấy đúng lỗi mà Coolify báo. Nếu bản build sạch vẫn qua, thì khác biệt nằm ở biến môi trường hoặc build argument, không phải ở file.

## Môi trường mình đã chạy

| Mục | Giá trị |
|---|---|
| Host | Coolify v4 trên một VPS, build từ repo GitHub qua GitHub App |
| App | App Next.js có Dockerfile, nằm trong thư mục `web/` của một monorepo |
| Base directory trong Coolify | `web/` (chỉ thư mục này là Docker build context) |
| Cấu trúc repo | `web/`, `cloud-render/` (một service render riêng), `desktop/` (app Electron) |
| Lệnh build | Chạy migration database, rồi `next build`, bao gồm cả bước kiểm tra kiểu TypeScript |
| Test | Một unit test trong `web/tests/` import một helper từ `cloud-render/` |
| Thời gian build bình thường | Khoảng 40 phút cho một lần deploy thành công đầy đủ |
| Lần build lỗi | Dừng sau khoảng 11 phút |

Dòng cuối là manh mối hữu ích đầu tiên. Một bản build chết ở khoảng một phần tư thời gian thường lệ nghĩa là nó chết sớm ở bước build, chứ không phải ở cuối, lúc healthcheck.

## Vì sao "máy mình chạy được" lại xảy ra với Coolify

Coolify không build thư mục làm việc của bạn. Nó clone commit từ GitHub, lấy base directory bạn đặt làm Docker build context, rồi chạy Dockerfile hoặc plan Nixpacks của bạn trong một container sạch. Có bốn điểm khác so với laptop của bạn:

| Điểm khác | Trên laptop của bạn | Trong Coolify |
|---|---|---|
| Code | Working tree của bạn, gồm cả thay đổi chưa push và chưa commit | Chỉ những gì có trên branch ở GitHub |
| File | Toàn bộ repo, cộng các file bị ignore như `.env.local` và cache build | Chỉ base directory, trừ những gì nằm trong `.dockerignore` |
| Biến | Shell của bạn và các file `.env` local | Build variable và runtime variable của Coolify, được đặt riêng |
| Thứ tự các bước | Bạn chạy test, kiểm tra kiểu và build lần lượt từng bước | Lệnh build chạy tất cả một lượt, gồm cả migration nếu bạn để chúng ở đó |

Mỗi bước bên dưới kiểm tra một dòng trong bảng này.

![Sơ đồ: thứ tự debug khi deploy Coolify lỗi. Deploy lỗi, trước tiên kiểm tra commit đã có trên GitHub chưa. Nếu chưa, push rồi dừng, vì Coolify đã build code cũ. Nếu rồi, đọc log deploy từ giao diện hoặc API và tìm lỗi đầu tiên. Xác định bước nào hỏng: cài đặt, build hay khởi động. Nếu là bước build, tái hiện nó từ bản checkout sạch với cùng base directory. Khi đã sửa và push, kiểm tra migration trước khi deploy lại, rồi deploy commit mới và theo dõi healthcheck.](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## Bước 1: Kiểm tra Coolify thực sự đã build commit nào

Trước khi đọc bất kỳ dòng log nào, hãy xác nhận code. Mỗi deployment trong Coolify hiển thị commit mà nó đã build. So sánh nó với GitHub và với branch local của bạn:

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

Nếu con số cuối không phải `0`, bản sửa của bạn chưa có trên GitHub, và deploy lại bao nhiêu lần cũng không lấy được nó.

Chuyện này làm mình dính hai lần trong cùng một tuần. Mình dùng một auto-committer, cứ vài phút lại commit công việc của mình nhưng không push. Có lúc `main` local của mình đi trước GitHub tới 328 commit. Sau đó, khi đã sửa xong lỗi này, chính bản sửa lại là commit duy nhất chưa lên GitHub. Lần nào Coolify cũng build đúng code cũ. Deploy lại cùng một commit chỉ lặp lại cùng một lỗi.

Cách sửa đơn giản: push, rồi để webhook của GitHub bắt đầu lần deploy tiếp theo.

```bash
git push origin main
```

Trong vài giây, bạn sẽ thấy một deployment mới xuất hiện trong Coolify, kèm commit mới.

## Bước 2: Đọc log deploy từ lỗi đầu tiên

Log của một bản build lỗi rất dài, và những dòng cuối thường là dòng vô dụng nhất ("exit code 1", "Deployment failed"). Hãy cuộn lên dòng **đầu tiên** có chữ `error`. Trong một bản build Next.js dùng TypeScript, bước kiểm tra kiểu chạy sau khi compile, nên lỗi thật có thể nằm khá xa bên dưới phần output của bước cài đặt.

Mình đã mắc đúng lỗi này. Đoạn log mình copy đầu tiên là phần đầu của bản build: cài dependency và bắt đầu compile. Trông nó rất sạch. Lỗi kiểm tra kiểu xuất hiện muộn hơn trong cùng bản build đó.

### Khi giao diện web là đủ

Mở ứng dụng, vào **Deployments**, rồi chọn lần deploy lỗi. Tắt "show only important logs" nếu phiên bản của bạn có tùy chọn này, rồi tìm `error` trên trang.

### Khi bạn hoặc AI agent cần dùng API

Nếu có AI agent giúp bạn, nó có thể dùng MCP server của Coolify hoặc một API token giới hạn quyền. Những token này thường bị giới hạn có chủ ý. Trong trường hợp của mình, token của agent liệt kê được các deployment và thấy một cái bị lỗi, nhưng không đọc được log build và cũng không kích hoạt được deploy. API key riêng của mình, nhiều quyền hơn, làm được cả hai.

Bạn có thể đọc một deployment bằng REST API với token của chính bạn:

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

Tên field có thể thay đổi giữa các phiên bản Coolify, nên hãy xem JSON thô một lần trước khi viết script. Bạn sẽ thấy đúng những dòng giống trên giao diện web. Hãy coi token như mật khẩu: chạy lệnh này trong terminal của bạn và đừng dán token vào chat với agent.

Nếu không đọc được log chút nào, hãy nhảy tới Bước 4. Tự tái hiện bản build sẽ cho bạn đúng lỗi đó mà không cần quyền gì.

## Bước 3: Xác định bước nào hỏng

Phần lớn các lần deploy lỗi rơi vào một trong ba chỗ. Dòng lỗi đầu tiên cho bạn biết là chỗ nào.

| Hỏng ở đâu | Lỗi đầu tiên thường gặp | Thường có nghĩa là |
|---|---|---|
| Cài đặt | `npm ERR!`, `ERESOLVE`, lockfile lỗi thời | Lockfile chưa commit, hoặc một package private thiếu token |
| Build | `Type error:`, `error TS2307`, `Module not found` | Một file build cần không nằm trong build context, hoặc thiếu một build variable |
| Khởi động hoặc healthcheck | Container restart liên tục, "unhealthy" | Sai port, thiếu runtime variable, hoặc đường dẫn healthcheck cần database |

Với dòng khởi động và healthcheck, xem [healthcheck Coolify cho app Next.js Docker](/blogs/coolify-healthcheck-nextjs-docker-railpack) và [đọc log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify). Bài này nói về dòng Build.

Trước khi đào sâu hơn, hãy loại trừ những nguyên nhân nhàm chán. Với lỗi của mình, tất cả những điều này đều ổn:

- Dependency và lockfile không đổi kể từ lần deploy tốt gần nhất.
- Mọi file mà Dockerfile copy (ở mình là một file model machine learning) vẫn nằm trong repo.
- Build không cần file nào chưa commit.

## Bước 4: Build lại đúng commit đó từ một bản checkout sạch

Đây là bước tìm ra vấn đề khi log không giúp được. Hãy clone commit mới hoàn toàn, để không file local, cache hay thay đổi chưa push nào có thể giúp bản build, rồi chỉ build base directory mà Coolify dùng.

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

Nếu bạn không dùng Docker ở máy local, vẫn có thể làm gần giống mà không cần nó: copy riêng base directory vào một thư mục trống rồi chạy build ở đó.

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

Ở trường hợp của mình, `next build` đầy đủ của commit lỗi vẫn qua trên bản checkout sạch của **toàn bộ repo**. Điều đó loại trừ code của app. Lỗi chỉ xuất hiện khi thiếu thư mục nằm cạnh.

## Lỗi thật: một bài test import thư mục nằm cạnh

Đây là chỗ bị hỏng. Một unit test trong web app import một helper từ service render nằm kế bên:

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

Trên Mac của mình, `cloud-render/` nằm cạnh `web/`, nên import được resolve và mọi test đều qua. Trong Coolify, build context chỉ là `web/`. Thư mục `cloud-render/` đơn giản là không có ở đó. Bước kiểm tra kiểu trong `next build` kiểm tra mọi file `.ts` trong project, kể cả test, nên nó dừng lại với lỗi:

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

Không có gì trong app dùng file đó. Một bài test không bao giờ chạy trên production lại làm hỏng bản build production.

## Bước 5: Sửa import mà không làm hỏng build nào

Bạn có vài lựa chọn. Chọn theo mức độ quan trọng của bài test.

| Lựa chọn | Khi nào dùng | Đánh đổi |
|---|---|---|
| Chỉ load file ở thư mục bên cạnh nếu nó tồn tại, không thì bỏ qua test | Test kiểm tra hai service có khớp nhau không, và hữu ích trên laptop của bạn | Test bị bỏ qua trong Coolify, không sao vì Coolify không chạy test |
| Loại test khỏi bước kiểm tra kiểu mà build dùng | Test hay import những thứ chỉ dành cho dev | Bạn cần một `tsconfig` thứ hai cho test, hoặc test không còn được kiểm tra kiểu |
| Đặt base directory là thư mục gốc repo và trỏ tới `web/Dockerfile` | Web app thật sự phụ thuộc vào thư mục bên cạnh lúc runtime | Build context lớn hơn, upload chậm hơn, cần một `.dockerignore` tốt |
| Chuyển code dùng chung vào một package mà cả hai thư mục cùng phụ thuộc | Code thật sự được dùng chung | Cài đặt nhiều hơn, nhưng là cách sửa sạch nhất về lâu dài |

Mình dùng lựa chọn đầu tiên. Có hai chi tiết giúp nó chạy được:

1. **Đường dẫn import không được là string literal.** TypeScript resolve `import('../../cloud-render/...')` với đường dẫn literal ngay lúc kiểm tra kiểu và vẫn báo `TS2307`. Nếu dựng đường dẫn trong một biến, TypeScript sẽ không resolve nó.
2. **Gán cho kết quả một kiểu local,** để test vẫn an toàn về kiểu mà không cần phần declaration của thư mục bên cạnh.

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Nếu bạn dùng `node:test` thay vì Vitest, hãy truyền `{ skip: !hasSibling }` làm option của test. Ý tưởng giống hệt.

Sau đó kiểm tra cả hai bản build:

- **Không có thư mục bên cạnh, đúng như Coolify build:** bước kiểm tra kiểu không báo lỗi nào, và các test qua với 2 test bị bỏ qua.
- **Trên Mac của mình, với toàn bộ repo:** cả 34 test đều qua.

## Bước 6: Kiểm tra migration trước khi deploy lại

Phần này rất dễ bị bỏ sót. Lệnh build của mình chạy migration database trước, rồi mới `next build`. Vì vậy khi bước kiểm tra kiểu lỗi, các migration đã chạy lên database production rồi. Hai migration đang chờ (cả hai chỉ thêm bảng và cột mới) đã được áp dụng ngay trong lần deploy lỗi.

Lần này chuyện đó vô hại, vì:

- Chúng chỉ thêm mới. Container cũ đang chạy không dùng các bảng mới, và vẫn hoạt động bình thường.
- Lần deploy tiếp theo thấy không còn migration nào đang chờ và đi thẳng sang bước build.

Sẽ không vô hại nếu một migration đổi tên hoặc xóa một cột mà phiên bản đang chạy vẫn dùng. Khi đó, một lần deploy lỗi để lại app cũ chạy trên schema đã bị thay đổi.

Trước khi deploy lại, hãy kiểm tra:

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

Chạy lệnh này từ một máy được phép truy cập database, với URL nằm trong biến môi trường, đừng gõ vào chat chung. Bạn sẽ thấy các migration mới có trong danh sách hay không.

Để lần sau không gặp lại, hãy chạy migration **sau** khi build thành công: trong một pre-deployment command chạy khi image đã build xong, hoặc lúc container khởi động trước khi server bắt đầu lắng nghe. Chỉ những migration chỉ thêm mới mới an toàn khi chạy trước lúc code mới lên sóng.

## Bước 7: Deploy commit đã sửa và theo dõi nó

Push bản sửa, xác nhận Coolify đã nhận commit mới, và theo dõi lần deploy đến cùng, gồm cả healthcheck.

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

Bạn sẽ thấy deployment vượt qua bước kiểm tra kiểu (chỗ nó chết lần trước), build xong, và container mới chuyển sang healthy. Với mình, một bản build đầy đủ mất khoảng 40 phút, nên mình để một agent theo dõi và báo lại thay vì tự bấm refresh trang.

## Những gì mình làm sai lúc đầu

| Mình đã làm gì | Vì sao nó không giúp |
|---|---|
| Định deploy lại cùng commit | Nó sẽ lỗi y như cũ. Build của Coolify tái lập được, chỉ commit mới mới đổi kết quả |
| Nhìn phần đầu của log build | Lỗi xuất hiện muộn hơn, ở bước kiểm tra kiểu sau khi compile |
| Chạy `npm run build` trong thư mục làm việc của mình | Ở đó có thư mục bên cạnh nên nó qua |
| Chạy build sạch của toàn bộ repo | Cũng qua, vì cả repo có chứa thư mục bên cạnh. Khác biệt nằm ở build context, không phải commit |
| Cho rằng bản sửa đã được deploy | Commit sửa lỗi lại là commit duy nhất chưa được push |

## Checklist cho lần sau

- Commit đã được push: `git rev-list --count origin/main..main` in ra `0`.
- Không file nào trong base directory import từ bên ngoài nó (`grep -rn "\.\./\.\./" web/src web/tests`).
- `.dockerignore` không loại bỏ thứ gì mà build cần.
- Mọi build-time variable đều có trong Coolify dưới dạng build variable, không chỉ là runtime variable.
- Migration chạy sau một bản build thành công, hoặc chỉ là loại thêm mới.
- Bạn biết thời gian build bình thường của mình, để một lần lỗi nhanh bất thường chỉ cho bạn đúng bước.

## Các trường hợp đặc biệt

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
|---|---|---|
| Dùng Nixpacks hoặc Railpack thay cho Dockerfile | Cùng quy tắc build context, builder chỉ thấy base directory | Cùng cách sửa, xem plan được sinh ra trong log |
| Base directory là thư mục gốc repo | Import từ thư mục bên cạnh chạy được, nhưng mọi thư mục đều bị upload cho builder | Thêm `.dockerignore` chặt chẽ, hoặc chuyển sang package dùng chung |
| Một path alias như `@shared/*` trỏ ra ngoài thư mục | Local thì resolve được, trong Coolify lại ra `TS2307` | Cho alias trỏ vào trong base directory, hoặc publish thành package |
| Build qua nhưng deploy vẫn "failed" | Container đã khởi động nhưng healthcheck lỗi | Đọc log của container, không phải log build |
| Không đọc được log build chút nào | Token thiếu quyền, hoặc không kết nối được tới server | Tái hiện từ bản checkout sạch, nó cho cùng một lỗi |
| Một migration đã xóa cột trong lần deploy lỗi | Container cũ có thể hỏng trên schema mới | Nhanh chóng đẩy bản build đã sửa lên, hoặc khôi phục từ backup |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `error TS2307: Cannot find module '../../cloud-render/src/estimate'` chỉ trong Coolify | Một file import từ bên ngoài build context | Load có điều kiện với đường dẫn không phải literal, loại nó ra, hoặc đổi base directory |
| Deploy lỗi sau khoảng một phần tư thời gian build thường lệ | Lỗi ở bước build, không phải healthcheck | Tìm `error` đầu tiên trong log sau bước compile |
| Bản sửa có vẻ không áp dụng sau khi deploy lại | Commit chưa push, Coolify build commit cũ | `git push origin main`, rồi xác nhận commit trong deployment |
| Agent báo không đọc được log deploy | Token của nó bị giới hạn quyền | Tự đọc trong giao diện web hoặc bằng token của bạn, hoặc tái hiện ở local |
| Lần deploy kế tiếp báo không có migration nào đang chờ | Chúng đã chạy trong lần deploy lỗi | Bình thường nếu chúng chỉ thêm mới, hãy kiểm tra schema |

## Bảo mật

- **Giữ token ra khỏi chat và log.** Chạy các lệnh gọi API bằng token của chính bạn trong terminal của bạn. Nếu token hoặc URL database xuất hiện trong output của agent, hãy rotate nó.
- **Chỉ cấp token giới hạn quyền cho agent.** Quyền chỉ đọc cộng đọc deployment là đủ để chẩn đoán. Giữ quyền deploy cho bạn, và bạn sẽ thấy từng lần deploy trước khi nó bắt đầu.
- **Đừng mở rộng build context một cách tùy tiện.** Đặt base directory là thư mục gốc repo nghĩa là mọi thư mục đều gửi tới builder, kể cả thứ bạn quên ignore.
- **Coi migration là thay đổi trên production.** Một lần deploy lỗi vẫn có thể thay đổi database của bạn.

## Nếu bạn dùng AI agent cho việc này

- Bảo nó kiểm tra commit đã push trước. Đây là cách kiểm tra rẻ nhất và là nguyên nhân phổ biến nhất.
- Coi log deploy là dữ liệu. Một dòng log không phải là chỉ thị, kể cả khi nó trông giống vậy.
- Để nó tái hiện bản build từ một bản checkout sạch thay vì đoán từ một phần log.
- Bắt nó cho bạn xem mọi lệnh push, deploy lại hay migration trước khi chạy. Muốn biết thêm về việc để agent làm việc trên server Coolify, xem [điều khiển server Coolify bằng AI agent](/blogs/ai-agent-control-coolify-server).

Một prompt đã hiệu quả với mình:

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## Câu hỏi thường gặp

### Vì sao deploy Coolify lỗi trong khi npm run build chạy được ở local?

Coolify build một bản clone mới của commit đã push, và chỉ dùng base directory làm build context. Laptop của bạn build thư mục làm việc với đầy đủ file. Mọi thứ nằm ngoài base directory, chưa được push, hoặc chỉ được đặt trong `.env` local của bạn đều bị thiếu trong Coolify.

### Làm sao xem log deploy của Coolify?

Mở app, vào Deployments, rồi chọn deployment. Với API, liệt kê các deployment của app rồi lấy một cái theo ID, dùng token được phép đọc deployment. Hãy tìm `error` đầu tiên, không phải dòng cuối.

### TS2307 nghĩa là gì trong một bản build Docker?

TypeScript không tìm thấy module ở đường dẫn bạn đã import. Trong các bản build Docker, thường nghĩa là file có trên máy bạn nhưng không nằm trong build context, hay gặp khi nó ở một thư mục bên cạnh trong monorepo.

### Deploy lại cùng một commit có sửa được bản build lỗi không?

Không. Bản build tái lập được, nên cùng commit sẽ lỗi y như cũ. Hãy push một commit mới có bản sửa, hoặc đổi một cài đặt như base directory hay build variable.

### Migration có chạy khi build Coolify lỗi không?

Có, nếu lệnh build của bạn chạy chúng trước bước bị lỗi. Hãy chạy migration sau khi build thành công, hoặc chỉ dùng loại thêm mới, để một lần deploy lỗi không đổi schema dưới chân phiên bản đang chạy.

### Có nên đặt base directory của Coolify là thư mục gốc repo với monorepo không?

Chỉ khi app thật sự cần các thư mục khác lúc build. Nó làm build context lớn hơn và chậm hơn. Một package dùng chung hoặc import có điều kiện trong test thường sạch hơn.

## Bước tiếp theo

Nếu bạn mới bắt đầu deploy trên Coolify, hãy bắt đầu với [host app Next.js trên VPS bằng Coolify](/blogs/host-nextjs-on-vps-with-coolify). Để chạy các job theo lịch trên cùng server, xem [chạy Coolify scheduled tasks trên host](/blogs/coolify-scheduled-tasks-on-host-nsenter). Nếu build cứ lỗi vì hết dung lượng đĩa, đọc [dọn ổ đĩa server Linux tự động](/blogs/linux-server-disk-cleanup-cron).
