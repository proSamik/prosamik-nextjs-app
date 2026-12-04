---
title: "Cách đặt giới hạn bộ nhớ cho app Next.js trên VPS (Node heap, build worker và Coolify)"
seoTitle: Cách đặt giới hạn bộ nhớ cho Next.js trên VPS
description: Giới hạn build worker, Node heap và container của Next.js trên VPS nhỏ, rồi chuyển việc nặng sang lúc build. Số liệu thật từ lần build 4.800 trang.
category: Triển khai
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [nextjs memory limit, max-old-space-size nextjs, next build out of memory, nextjs build workers experimental cpus, node_options coolify, coolify memory limit, nextjs vps memory usage, nextjs ssg memory]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Website của Subclip cũng chạy bằng Next.js và Coolify, nên các giới hạn bộ nhớ này đến từ việc giữ các site production thật chạy ổn trên một VPS.
rankizzBlurb: Rankizz theo dõi trang của bạn có lên top Google và được AI search trích dẫn hay không, nên bạn biết việc sửa bộ nhớ có sửa luôn các trang chậm với khách thật hay chưa.
---

App Next.js trên một VPS nhỏ dùng bộ nhớ ở hai chỗ: lúc `next build` và lúc server đang chạy. Mỗi chỗ cần một giới hạn riêng. Build cần giới hạn số worker. Server đang chạy cần giới hạn Node heap và, như một lớp bảo hiểm, giới hạn cả container. Sau đó bạn chuyển việc nặng (ảnh, đọc database) ra khỏi đường xử lý request, để server còn rất ít việc phải làm.

Mình làm vậy cho chính site này sau khi dịch nó sang 10 ngôn ngữ. Build tăng từ khoảng 2.400 lên khoảng 4.800 trang và ảnh prerender, trên cùng con server 8 GB đang chạy và build các app khác của mình. Bài này chỉ ra các thiết lập mình dùng cùng số liệu trước và sau, để bạn làm tương tự cho app của mình.

![Sơ đồ: lúc build ở bên trái. next build khởi động một tiến trình chính và N worker static generation, mỗi worker giữ khoảng 1 GB. Với 7 worker, build đạt đỉnh 5,9 GB; đặt experimental.cpus là 2 thì đỉnh còn 2,9 GB. Lúc chạy ở bên phải. Node heap bị giới hạn bằng NODE_OPTIONS=--max-old-space-size=384 dưới dạng biến chỉ có lúc runtime, container có giới hạn bộ nhớ làm lớp bảo hiểm, các trang prerender và ảnh chia sẻ được phục vụ từ đĩa, còn các lần đọc database được cache bằng unstable_cache và làm mới bằng cron. Kết quả: bộ nhớ đứng yên quanh 550 MB khi chịu tải, 0 lỗi.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Trả lời nhanh

1. **Build:** thêm `experimental: { cpus: 2 }` vào `next.config.ts`. Mỗi static generation worker giữ khoảng 1 GB, nên cách này giới hạn build ở khoảng 3 GB.
2. **Heap lúc runtime:** đặt `NODE_OPTIONS=--max-old-space-size=384` (hoặc giá trị hợp với server của bạn) dưới dạng biến chỉ có lúc runtime. Trong Coolify, bỏ tick "Available at Buildtime" để build không bị giới hạn theo.
3. **Container:** đặt giới hạn bộ nhớ trong Coolify cao hơn mức heap khoảng 400 MB, để tiến trình chạy lung tung bị restart thay vì bóp nghẹt các app khác của bạn.
4. **Chuyển việc sang lúc build:** prerender mọi trang và mọi `opengraph-image` bằng `generateStaticParams`, để server đọc file thay vì render.
5. **Cache các lần đọc database** ở trang dynamic bằng `unstable_cache` và làm mới bằng `revalidateTag` từ một cron.
6. **Kiểm tra:** đọc bảng route trong build log, rồi load test mọi URL trong sitemap trong lúc theo dõi bộ nhớ.

## Mình chạy trên cấu hình nào

| Hạng mục | Giá trị |
| --- | --- |
| App | Chính site này: blog khoảng 130 bài viết trong 10 ngôn ngữ, cùng các trang project và journey |
| Framework | Next.js 16.4, App Router, `next start` |
| Số trang | Khoảng 4.800 trang và ảnh prerender sau khi dịch (khoảng 2.400 trước đó) |
| Host | Coolify với build pack Railpack, build ngay trên server mà nó deploy lên |
| Server | VPS 8 GB RAM, còn chạy các app khác và build của chúng |
| Máy test | Một chiếc Mac 8 nhân để build và load test, dùng metrics server của Coolify cho VPS |
| Thời gian | Tháng 12/2026 |

## Vì sao bộ nhớ vọt lên trên VPS nhỏ

Metrics của server đã kể rõ câu chuyện. Phần lớn thời gian trong ngày VPS ở mức khoảng 5,5 GB trên 8,3 GB. Khi deploy, nó leo lên 7,9 GB, cách bộ giết tiến trình out-of-memory của kernel vài trăm megabyte, và bộ này sẽ chọn một tiến trình để giết, có thể là một database.

Các đợt vọt đó trùng với lúc deploy, không trùng với traffic. Coolify build image ngay trên server bạn deploy lên, nên `next build` tranh tài nguyên với mọi thứ đang chạy. Thêm hàng nghìn trang đã dịch làm mỗi lần build nặng hơn, đúng lúc một server nhỏ gục ngã.

Còn một rủi ro thứ hai, chậm hơn, lúc runtime. Bất cứ thứ gì server render theo yêu cầu (ảnh, trang chưa cache, trang nặng database) đều tốn CPU và bộ nhớ cho mỗi request. Một crawler phát hiện 2.000 URL mới cùng lúc sẽ biến chuyện đó thành một đợt vọt. Mình đã kể chuyện này trông thế nào trong [Scraper đã làm sập app Next.js của mình trên Coolify như thế nào](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Bước 1: Đo trước khi đổi bất cứ thứ gì

Hãy đo bộ nhớ lúc build và lúc runtime riêng rẽ. Bạn cần một con số cho mỗi bên, và cùng một lệnh để chạy lại sau mỗi thay đổi.

Với build, hãy lấy mẫu bộ nhớ của mọi tiến trình Node thuộc project trong lúc `next build` chạy. Script này in ra đỉnh của cả cây tiến trình và của tiến trình lớn nhất:

```bash
# peak.sh  (usage: npm run build & bash peak.sh $!)
peak=0; maxone=0
while kill -0 "$1" 2>/dev/null; do
  read total one < <(ps -A -o rss=,command= | grep "$PWD/node_modules" | grep -v grep \
    | awk '{s+=$1; if ($1>m) m=$1} END {print int(s/1024), int(m/1024)}')
  [ "${total:-0}" -gt "$peak" ] && peak=$total
  [ "${one:-0}" -gt "$maxone" ] && maxone=$one
  sleep 0.5
done
echo "build peak ${peak} MB, largest process ${maxone} MB"
```

Đọc luôn build log. Có hai dòng quan trọng:

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

Dòng đầu cho biết có bao nhiêu worker đã chạy. Trong bảng route, các route `○` và `●` là file trên đĩa. Route `ƒ` được render ở mỗi request. Route không có ký hiệu và không liệt kê đường dẫn nào bên dưới thì hoàn toàn không được prerender, nên server sẽ render nó ở request đầu tiên.

Với runtime, chạy `next start` rồi dùng `ps -o rss= -p <pid>` trong lúc load test (Bước 6). Ngay trên VPS, `docker stats` cho bạn thấy container.

Số liệu xuất phát của mình:

| Thứ đo | Trước |
| --- | --- |
| Đỉnh build, 7 worker, trước khi dịch ảnh | 4,6 GB |
| Đỉnh build, 7 worker, với toàn bộ ảnh được prerender | 5,9 GB |
| Tiến trình build đơn lớn nhất | 1,1 đến 1,3 GB |
| Bộ nhớ server khi chịu tải, chưa giới hạn heap | 500 đến 720 MB |

## Bước 2: Giới hạn số build worker

`next build` tạo các trang tĩnh song song trong các tiến trình worker. Mặc định nó khởi động ít hơn số nhân CPU một worker. Mỗi worker nạp toàn bộ app và dữ liệu của nó, nên ở build của mình mỗi worker giữ khoảng 1 GB. Bảy worker cộng tiến trình chính là cách một lần build chạm 6 GB.

Giới hạn số lượng trong `next.config.ts`:

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    experimental: {
        // Each static generation worker holds about 1 GB on this app,
        // and the build runs on the same VPS as the live apps.
        cpus: 2,
    },
};

export default nextConfig;
```

Giờ build log phải ghi `Generating static pages using 2 workers`.

| Số worker | Đỉnh build | Thời gian static generation |
| --- | --- | --- |
| 7 (mặc định trên 8 nhân) | 5,9 GB | 101 giây |
| 2 | 2,9 GB | 2,7 phút |

Build chậm hơn một phút để đổi lấy bộ nhớ đỉnh giảm một nửa là đáng. Trên server 2 vCPU, mặc định đã chỉ là 1 worker, nên thiết lập này quan trọng nhất khi bạn build trên máy to hơn mức bạn muốn, hoặc khi các app khác cũng build trên cùng server.

Nếu build vẫn hết bộ nhớ với 2 worker, hãy xem mỗi trang nạp gì lúc build. Một trang đọc toàn bộ bài blog chỉ để render một bài sẽ nhân bộ nhớ lên theo số worker.

## Bước 3: Giới hạn Node heap lúc runtime

Node đặt giới hạn heap dựa trên bộ nhớ của máy, nên trên server lớn, một tiến trình Next.js có thể phình lên vài gigabyte trước khi garbage collection thực sự làm việc. Chuyện đó ổn trên máy riêng và tệ trên máy dùng chung. Hãy tự đặt giới hạn:

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` tính bằng megabyte và chỉ bao phủ heap JavaScript. Buffer, code đã biên dịch và native module nằm ngoài heap, nên tiến trình dùng nhiều hơn con số bạn đặt. Với app của mình, heap 384 MB nghĩa là 530 đến 580 MB cho cả tiến trình khi chịu tải.

Mình load test cùng một bản build theo cả hai cách:

| Thiết lập | Bộ nhớ khi chịu tải | Thời gian phản hồi trung vị | Lỗi |
| --- | --- | --- | --- |
| Không giới hạn heap | Ổn định ở 700 đến 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | Ổn định ở 530 đến 580 MB | 24 ms | 0 |

Giới hạn này không tốn gì về tốc độ khi working set thật của app nằm vừa trong đó. Nếu đặt quá thấp, garbage collection chạy liên tục và phản hồi chậm đi từ rất lâu trước khi có gì crash. Hãy bắt đầu ở mức khoảng gấp đôi heap bạn đo được sau load test, rồi hạ dần.

**Trong Coolify, hãy đặt nó chỉ như biến runtime.** Mở app, vào Environment Variables, thêm `NODE_OPTIONS` và bỏ tick "Available at Buildtime". Nếu build nhìn thấy nó, `next build` cũng chạy với heap 384 MB và thất bại với `JavaScript heap out of memory`.

## Bước 4: Đặt giới hạn bộ nhớ container làm lớp bảo hiểm

Giới hạn heap chặn mức tăng bình thường. Giới hạn container chặn mọi thứ còn lại: leak bộ nhớ native, một dependency phớt lờ heap, một tiến trình con chạy lung tung. Không có nó, app có thể lấy bộ nhớ của database và các app khác của bạn.

Trong Coolify, mở phần resource limits của app và đặt bộ nhớ tối đa (mặc định là `0`, nghĩa là không giới hạn). Chừa khoảng trống phía trên mức heap:

| Giới hạn heap | Giới hạn container |
| --- | --- |
| 384 MB | 800 MB đến 1 GB |
| 768 MB | 1,2 đến 1,5 GB |
| 1536 MB | 2 đến 2,5 GB |

Khi container chạm giới hạn, kernel giết nó và Docker restart nó. Đó là vài giây downtime thay vì một server chậm đến đứng hình. Kiểm tra sau mỗi lần deploy bằng `docker stats`.

Giới hạn này áp dụng cho container app đang chạy, không áp dụng cho bước build image mà Coolify chạy riêng. Vì vậy build cần giới hạn riêng từ Bước 2. Để thấy điều này trên server của bạn, hãy theo dõi `docker stats` trong lúc deploy và để ý container nào có bộ nhớ leo lên.

## Bước 5: Chuyển việc nặng sang lúc build

Request rẻ nhất là một lần đọc file. Mỗi trang bạn prerender là bộ nhớ và CPU mà server không bao giờ phải tốn, nên sau khi giới hạn bộ nhớ, hãy đảm bảo server không cần làm nhiều.

**Prerender mọi trang.** Các route dynamic cần `generateStaticParams`. Với `dynamicParams = false`, một URL không nằm trong danh sách sẽ trả 404 thay vì render theo yêu cầu, nên crawler không thể bắt server render những trang bạn chưa từng build.

**Prerender cả ảnh social.** Đây là chỗ mình đã bỏ sót. Các bài viết đã dịch của mình nằm trong `app/[locale]/blogs/[slug]/`, và `opengraph-image.tsx` của chúng chỉ trả về slug:

```ts
// Before: the image route never got the locale, so nothing was prerendered
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

Build log liệt kê route này mà không có đường dẫn nào bên dưới. Toàn bộ 2.340 ảnh chia sẻ đã dịch được render ở request đầu tiên, mỗi ảnh là một lần render `next/og` đầy đủ kèm tải font cho chữ Nhật, Trung, Hàn, Nga và Việt. Trả về cả hai tham số là xong:

```ts
// After: every locale and slug pair is built ahead of time
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

Giờ ảnh trả về dưới dạng file trong 3 đến 10 ms. Chi phí chuyển sang lúc build: đỉnh bộ nhớ tăng thêm khoảng 1,3 GB với 7 worker, và Bước 2 đã lấy lại phần đó.

**Cache các lần đọc database ở trang dynamic.** Các trang `/consistency` của mình chạy ba truy vấn Postgres mỗi trang và được render ở mỗi request (`ƒ`), giờ trong 10 ngôn ngữ. Dữ liệu chỉ đổi khi một cron đồng bộ nó, nên mình bọc các lần đọc trong `unstable_cache` và để cron xóa cache:

```ts
import { unstable_cache } from 'next/cache';

export const getCachedStats = unstable_cache(getStatsFromDb, ['stats-v1'], {
    revalidate: 3600,
    tags: ['stats'],
});
```

```ts
// In the cron route, after the sync finishes
revalidateTag('stats', { expire: 0 });
```

Thời gian phản hồi giảm từ 1 đến 8 giây xuống 6 đến 20 ms, và database được đọc mỗi giờ một lần (hoặc mỗi lần sync một lần) thay vì mỗi lượt khách một lần.

## Bước 6: Load test mọi URL và theo dõi bộ nhớ

Benchmark trang chủ cho bạn biết rất ít. Hãy gọi mọi URL trong sitemap, kể cả ảnh, vài lần, và xem bộ nhớ có đi ngang hay cứ leo mãi.

```js
// load.mjs  (usage: node load.mjs <server-pid>)
import { execSync } from 'node:child_process';
const BASE = 'http://localhost:3000', pid = process.argv[2];
const locs = async (u) => [...(await (await fetch(u)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].replace('https://www.example.com', BASE));
const maps = await locs(BASE + '/sitemap.xml');
const urls = [...new Set((await Promise.all(maps.map(locs))).flat())];
const rss = () => +execSync(`ps -o rss= -p ${pid}`).toString().trim() / 1024;
const times = [], bad = [];
for (const round of [1, 2, 3, 4, 5]) {
    let i = 0;
    await Promise.all(Array.from({ length: 32 }, async () => {
        while (i < urls.length) {
            const u = urls[i++], start = performance.now();
            const res = await fetch(u); await res.arrayBuffer();
            times.push(performance.now() - start);
            if (res.status !== 200) bad.push(`${res.status} ${u}`);
        }
    }));
    console.log(`round ${round}: ${urls.length} requests, ${rss().toFixed(0)} MB`);
}
times.sort((a, b) => a - b);
console.log(`p50 ${times[times.length >> 1].toFixed(1)} ms, errors ${bad.length}`);
```

Thay `https://www.example.com` bằng domain mà sitemap của bạn dùng. Nếu sitemap là một file đơn chứ không phải index, hãy dùng thẳng danh sách `<loc>` của nó.

Kết quả mình thấy với thiết lập cuối cùng, 3.270 URL mỗi vòng ở khoảng 1.200 request mỗi giây:

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

Bộ nhớ lên xuống trong một dải, đó là garbage collection đang làm việc của nó. Nếu mỗi vòng kết thúc cao hơn vòng trước và không bao giờ giảm, bạn đang bị leak, và giới hạn heap chỉ làm crash đến muộn hơn. [Bài này nói về trường hợp đó](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `next build` thất bại với `JavaScript heap out of memory` ngay sau khi bạn thêm `NODE_OPTIONS` | Build nhìn thấy giới hạn heap của runtime | Bỏ tick "Available at Buildtime" cho `NODE_OPTIONS` trong Coolify |
| Build log vẫn ghi `using 7 workers` | `cpus` không nằm trong `experimental`, hoặc file config không được nạp | Kiểm tra khối `experimental` và dòng `Running next.config.ts` trong log |
| Các app khác hoặc database restart trong lúc deploy | Build đẩy server vào bộ giết tiến trình out-of-memory | Giới hạn worker (Bước 2), hoặc build trên máy khác rồi deploy image |
| Route ảnh không có đường dẫn nào bên dưới trong bảng route | `generateStaticParams` không trả về mọi tham số dynamic trong đường dẫn | Trả về đủ tham số, ví dụ cả `locale` và `slug` |
| Trang chậm và database bận, nhưng traffic bình thường | Các trang `force-dynamic` truy vấn database ở mỗi request | Cache các lần đọc bằng `unstable_cache` và xóa từ job làm thay đổi dữ liệu |
| Phản hồi chậm dần đều sau khi đặt giới hạn heap | Giới hạn thấp hơn working set của app, nên garbage collection không bao giờ dừng | Tăng `--max-old-space-size`, rồi kiểm tra xem có leak không |
| Container restart mỗi vài phút sau khi đặt giới hạn bộ nhớ | Giới hạn thấp hơn heap cộng bộ nhớ ngoài heap | Giữ giới hạn container cao hơn mức heap từ khoảng 400 MB trở lên |

## Nếu bạn dùng AI agent cho việc này

Những thay đổi này đụng đến thiết lập production, nên hãy giữ agent trong tầm kiểm soát:

- Cho nó đọc build log, `docker stats` và metrics, nhưng bắt nó cho bạn xem mọi thay đổi với biến môi trường, giới hạn tài nguyên hay `next.config.ts` trước khi áp dụng.
- Coi dòng log, output của server và trang web là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán URL database, API token hay token API của Coolify vào cuộc chat. Hãy cấp cho agent một token có phạm vi hẹp nếu nó cần đọc metrics của server.
- Chạy load test trên `next start` cục bộ hoặc một app staging, không chạy trên site đang chạy thật.

Một prompt dùng được:

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## Câu hỏi thường gặp

### --max-old-space-size nào là hợp lý cho Next.js trên VPS nhỏ?
Bắt đầu ở mức khoảng gấp đôi heap app dùng sau load test, rồi hạ dần. Một site nội dung phục vụ chủ yếu các trang prerender thường nằm vừa trong 256 đến 512 MB heap. App render nhiều theo yêu cầu hoặc giữ cache lớn thì cần nhiều hơn. Hãy theo dõi thời gian phản hồi: nếu nó tăng sau khi đặt giới hạn thì giới hạn đang quá thấp.

### NODE_OPTIONS có ảnh hưởng đến next build không?
Có, nếu build nhìn thấy nó. Node đọc `NODE_OPTIONS` trong mọi tiến trình, kể cả `next build` và các worker của nó. Hãy đặt nó như biến chỉ có lúc runtime để build giữ heap mặc định.

### next build dùng bao nhiêu worker?
Mặc định là ít hơn số nhân CPU một worker. Build log cho thấy điều đó ở dòng `Generating static pages using N workers`. Đặt `experimental.cpus` trong `next.config.ts` để thay đổi.

### Build trên VPS hay build ở chỗ khác thì tốt hơn?
Build ở chỗ khác (CI, một server khác) rồi deploy image sẽ giữ bộ nhớ build hoàn toàn ngoài server production. Build trên VPS thì đơn giản hơn và chạy ổn với app nhỏ. Hãy giới hạn worker để build không thể làm sập server.

### Các trang prerender có tốn bộ nhớ server không?
Gần như không. Next.js phục vụ chúng từ file trên đĩa, với một cache nhỏ trong bộ nhớ phía trước. Thứ tăng lên là dung lượng đĩa: mỗi trang vài trăm kilobyte khi tính cả HTML, RSC payload và các prefetch segment.

### Vì sao bộ nhớ lên xuống khi chịu tải?
Đó là garbage collection. V8 để heap phình ra rồi mới dọn. Bộ nhớ lên xuống trong một dải là khỏe mạnh. Bộ nhớ kết thúc mỗi vòng cao hơn vòng trước là leak.

## Bước tiếp theo

- Nếu bộ nhớ cứ leo cho đến khi app không trả lời nữa, hãy thêm watchdog: [Next.js JavaScript heap out of memory trên Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Đảm bảo crawler không thể kích hoạt các lần render tốn kém: [Scraper đã làm sập app Next.js của mình trên Coolify như thế nào](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Cho Coolify một route health rẻ để container bị kẹt được phát hiện: [Healthcheck cho Next.js trong Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Sau một thay đổi như thế này, [Rankizz](rankizz:inline-guide-tracking) cho bạn biết các trang nhanh hơn có giữ được thứ hạng trên Google và lượt trích dẫn trong AI search hay không.
