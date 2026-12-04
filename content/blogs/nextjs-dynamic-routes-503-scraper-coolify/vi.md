---
title: Một con scraper làm sập app Next.js của mình trên Coolify (và cách fix chỉ một dòng)
seoTitle: Next.js dynamic route bị 503 khi scraper tấn công
description: Scraper dồn vào các dynamic route Next.js không cache, Coolify trả 503 bốn lần trong một ngày. Cách fix: generateStaticParams rỗng để dùng ISR on-demand.
category: Triển khai
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams mảng rỗng isr
keywords: [nextjs generatestaticparams mảng rỗng, nextjs on-demand isr, nextjs dynamic route không được cache, coolify 503 site not available, traefik access log scraper, nextjs cpu cao do scraper, unstable_cache no-store fetch, residential proxy scraper]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip là trình chỉnh sửa video trên desktop, website chạy bằng Next.js và Coolify, và sự cố này xảy ra đúng ở các trang FAQ của nó.
rankizzBlurb: Rankizz theo dõi trang của bạn có lên top Google và được AI search trích dẫn hay không, nên bạn biết ngay khi các trang đã cache bắt đầu kéo traffic.
---

Trong Next.js, một dynamic route như `/faq/[slug]` mà không export `generateStaticParams` sẽ được render lại ở mọi request. Không có gì được cache. Với traffic bình thường thì không sao, nhưng khi một scraper đi qua từng URL trong sitemap của bạn thì mọi thứ đổ sập. Trên server Coolify 2 vCPU của mình, chuyện này gây ra bốn lần sập trong một ngày: CPU chạm trần, healthcheck bị timeout, và Traefik trả trang 503 "Site not available" trong khi container không hề restart.

Cách fix là một export cho mỗi route:

```ts
export function generateStaticParams() {
  return [];
}
```

Mảng rỗng nghĩa là "bây giờ chưa build gì cả, nhưng cache từng trang sau lần truy cập đầu tiên". Mọi request sau đó được phục vụ từ cache cho đến khi hết thời gian `revalidate`. Một trang FAQ đã cache giảm từ 0,5 đến 1,2 giây CPU server mỗi request xuống còn khoảng 24 ms.

Bài này kể mình tìm ra nguyên nhân trong access log của Traefik như thế nào, vì sao route bị dynamic, cách fix, cách kiểm tra trong output của build, và những gì mình còn muốn đổi trên server.

![Sơ đồ: một scraper dùng residential proxy với 3.144 IP gửi khoảng 4 request mỗi giây qua Traefik đến route Next.js /faq/[slug]. Route này là dynamic và render ở mọi request, tốn 0,5 đến 1,2 giây CPU. Server 2 vCPU lên 100%, event loop bận, /api/health timeout ba lần, Coolify đánh dấu container là unhealthy, và Traefik trả trang 503 Site not available với 0 lần restart. Cách fix: cache trang, một lần truy cập cache mất khoảng 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## Trả lời nhanh

1. Nếu site trả 503 mà container không restart, hãy đọc access log của proxy và cộng thời gian request theo từng path. Bạn sẽ thấy route nào đang ngốn CPU.
2. Xem output của build. Route đánh dấu `ƒ (Dynamic)` được render ở mọi request, còn `●` nghĩa là đã được cache (SSG hoặc ISR).
3. Thêm `generateStaticParams() { return [] }` vào dynamic segment và đặt `export const revalidate = <số giây>` trên page hoặc layout.
4. Nếu trang gọi `fetch` với `cache: 'no-store'`, hoặc dùng database client, hãy bọc lời gọi đó trong `unstable_cache` với `revalidate` riêng. Không thì route vẫn là dynamic.
5. Build lại, kiểm tra route giờ hiện `●`, rồi request một trang hai lần. Response thứ hai phải có `x-nextjs-cache: HIT`.

## Mình đã chạy trên môi trường nào

| Mục | Giá trị |
| --- | --- |
| App | Website marketing và web app của Subclip, một trình chỉnh sửa video trên desktop |
| Framework | Next.js 16.3, App Router, build bằng Dockerfile, standalone output |
| Host | Coolify, proxy Traefik, một container |
| Server | VPS 2 vCPU, 8 GB RAM |
| Database | Postgres qua pgbouncer, ở nhà cung cấp khác, cách khoảng 130 ms |
| Các trang liên quan | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` và các trang con của nó, tất cả nằm dưới một segment locale |
| Thời gian | Tháng 12 năm 2026 |

## Sự cố trông như thế nào

Người dùng thấy trang "Site not available" trống trơn của Traefik với mã 503, bốn lần trong một ngày, mỗi lần 10 đến 30 phút. Giữa các lần đó, site vẫn chạy bình thường.

Coolify hiện container đang chạy với 0 lần restart. Vậy là không phải crash. Process của app sống suốt thời gian đó, chỉ là không trả lời được.

Mình đã chuyển healthcheck sang route `/api/health` nhẹ từ một sự cố trước (cách cài nằm trong [hướng dẫn healthcheck của Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Nhưng ngay cả route nhẹ cũng fail khi event loop của Node bị kẹt sau việc tốn CPU. Sau ba lần check fail liên tiếp, Coolify đánh dấu container là unhealthy, Traefik gỡ nó khỏi routing, và chỉ có một container thì không còn gì để route tới. Vậy nên 503 đến từ Traefik, không phải từ app.

Điều đó cho thấy vấn đề là tải, không phải bug. Câu hỏi là tải gì.

## Tìm nguyên nhân trong access log của Traefik

Traefik của Coolify ghi access log trên host. Trên server của mình nó nằm ở `/data/coolify/proxy/access.log`, được xoay vòng thành các file đánh số. Nếu của bạn không có ở đó, hãy xem cấu hình proxy trong Coolify để tìm đường dẫn. Mặc định nó có thể đang tắt.

Mỗi dòng là JSON gồm path, status, địa chỉ client, user agent và `Duration` tính bằng nanosecond. Câu hỏi hữu ích nhất là "path nào dùng nhiều thời gian request nhất":

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Thay `example.com` bằng domain của bạn. `split` giữ hai segment đầu của path, nên prefix locale và slug được gom chung. Hãy đổi nếu URL của bạn có dạng khác.

Trong log của mình, một nhóm nổi bật hẳn: các trang FAQ dùng khoảng 140.000 giây thời gian request, nhiều hơn tất cả path khác cộng lại. Sau đó mình xem ai đang gọi:

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

User agent chỉ có trong log nếu Traefik được cấu hình giữ request header. Nếu trường này trống, hãy gom theo `ClientHost` để xem các client phân tán đến mức nào.

| Mình thấy gì | Giá trị |
| --- | --- |
| Số request đến các trang FAQ trong khoảng thời gian đó | 3.651 |
| Số IP client khác nhau | 3.144 |
| User agent | Gần như tất cả cùng một chuỗi Chrome desktop trên macOS |
| Referrer | Không có |
| Tốc độ | Khoảng 4 request mỗi giây, đều đặn |
| Mạng | Chủ yếu là ISP dân dụng của Trung Quốc (China Telecom AS4134, China Unicom, China Mobile), cộng thêm vài ISP cáp của Mỹ |

Gần như mỗi request một IP, một user agent cố định, không có referrer và toàn ISP dân dụng: đây là mạng residential proxy. Bạn không chặn được theo IP, vì request tiếp theo đến từ một kết nối nhà khác. Từng request riêng lẻ trông như người thật.

Bốn request mỗi giây không nhiều. Nó chỉ gây đau vì mỗi request tốn quá nhiều.

## Vì sao các trang FAQ không được cache

Các trang FAQ không có `generateStaticParams`. Trong App Router, một dynamic segment thiếu nó sẽ được render lúc có request, và `revalidate` của trang không có tác dụng gì với nó. Layout phía trên có `export const revalidate = 900`, nên mình tưởng các trang này được cache 15 phút. Không phải vậy.

Output của build cho thấy điều đó. Sau `next build`, mỗi route có một ký hiệu:

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

`ƒ` trên một trang nội dung công khai là dấu hiệu cảnh báo. Mỗi lần render đó đọc nội dung FAQ, dựng trang với tất cả component rồi serialize: 0,5 đến 1,2 giây CPU. Hai vCPU với khoảng một giây mỗi request xử lý được tầm hai request mỗi giây. Scraper gửi bốn.

## Cách fix: generateStaticParams rỗng

```ts
// app/[locale]/faq/[slug]/page.tsx

// No slugs at build time: each page renders on its first visit, then is served
// from the cache (the layout's revalidate). Without this export the route renders
// on every request, and crawlers can saturate the server.
export function generateStaticParams() {
  return [];
}

export const revalidate = 900; // or set it once on a parent layout
```

![Sơ đồ: trước khi fix, mọi request đều render trang tốn 0,5 đến 1,2 giây CPU, nên khoảng 2 request mỗi giây là đầy 2 vCPU. Sau khi thêm generateStaticParams trả về mảng rỗng cùng revalidate, request đầu tiên cho một slug render một lần và lưu lại (MISS), các request sau được phục vụ từ HTML đã cache trong khoảng 24 ms (HIT), và được làm mới ngầm sau khi hết revalidate.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

Cách này làm gì:

- **Lúc build** không có gì được pre-render, nên build không chậm đi. Điều này quan trọng khi có chín locale và hàng trăm mục FAQ.
- **Ở request đầu tiên** cho một slug, Next.js render trang và lưu kết quả.
- **Ở các request sau** trang đã lưu được trả về. Sau `revalidate` giây, người truy cập kế tiếp vẫn nhận bản đã lưu trong khi Next.js render lại ngầm.
- **Slug mới** vẫn chạy mà không cần deploy lại, vì `dynamicParams` mặc định là `true`. Vẫn nhớ gọi `notFound()` cho những slug không tồn tại.

Mình đã thêm cùng export này vào bốn route nội dung còn thiếu: mục FAQ, chủ đề FAQ, bài blog và trang con của blog.

### Vì sao không build hết các trang lúc deploy

Bạn có thể trả về mọi slug từ `generateStaticParams`. Với chín locale và vài trăm mục, đó là hàng nghìn trang phải render ở mỗi lần deploy, mà build của mình vốn đã chạy trên chính cái server nhỏ này. Mảng rỗng chuyển chi phí sang lần truy cập đầu tiên của mỗi trang, một lần cho mỗi khoảng revalidate. Trang nào không ai vào thì không tốn gì.

Nếu bạn có vài trang rất phổ biến, hãy chỉ trả về những trang đó và để phần còn lại cho cache on-demand.

## Cách khác khiến route vẫn dynamic: fetch no-store

Hai trang nữa bị dynamic vì lý do khác. Trang download lấy bản release mới nhất từ một API bằng `cache: 'no-store'`, và có `export const dynamic = 'force-dynamic'` ở trên cùng. Trang deal đọc một ưu đãi từ database. Một trong hai cái đó là đủ làm cả route render ở mọi request.

Mình bỏ `force-dynamic` và bọc lời gọi lấy dữ liệu:

```ts
import { unstable_cache } from 'next/cache';

export const revalidate = 300;

const getCachedReleaseInfo = unstable_cache(
  () => getDesktopReleaseInfo(),   // does its own no-store fetch inside
  ['download-page-release-info'],
  { revalidate: 300 },
);

export default async function DownloadPage() {
  const release = await getCachedReleaseInfo();
  // ...
}
```

`unstable_cache` lưu kết quả của hàm trong năm phút, nên route có thể được cache và thông tin release không bao giờ cũ quá năm phút.

Vẫn còn một quy tắc: trang nào đọc `cookies()` hoặc `headers()` thì là dynamic, bất kể bạn export gì. Hãy để UI riêng theo từng người dùng trong các client component tự fetch sau khi tải, và giữ phần render ở server giống nhau cho mọi người truy cập.

## Kiểm tra cách fix

Trước hết là output của build. Sau khi đổi, các route đó hiện `●`:

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Rồi trên production, request một trang hai lần:

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

Response đầu tiên ghi `MISS`, response thứ hai ghi `HIT`. Trong log của Traefik, trang FAQ đã cache mất khoảng 24 ms, giảm từ 500 đến 1.200 ms.

Từ đó đến giờ không còn lỗi 503 nào do FAQ. Scraper vẫn ghé qua, nhưng giờ nó nhận HTML đã cache.

## Những gì mình còn muốn đổi

Cache đã fix được nguyên nhân. Đây là các điểm yếu mà sự cố này cho mình thấy, theo thứ tự mình sẽ làm.

| Điểm yếu | Mình thấy gì | Cần đổi |
| --- | --- | --- |
| Build chạy trên server production | Một lần deploy đẩy máy lên 96% CPU và 7,8 trên 8 GB RAM trong 40 phút | Thêm server build riêng trong Coolify, hoặc build trong CI rồi kéo image về |
| Không có giới hạn cho container | App và build tranh nhau cùng một CPU | Đặt giới hạn CPU và bộ nhớ cho app trong Coolify |
| Không có edge phía trước | Mọi request của scraper đều chạm tới server | Đặt proxy của Cloudflare phía trước kèm rate rule cho các path nội dung |
| Database cách 130 ms | Mỗi lần tra session tốn một vòng round trip | Cache session trong cookie (Better Auth `cookieCache`), sau này chuyển database lại gần hơn |
| Healthcheck trên một container | Một process bị kẹt là sập hoàn toàn | Chạy hai replica khi server còn dư tài nguyên |

Nếu bạn muốn debug một build chậm trên máy của mình trước, [hướng dẫn này](/blogs/debug-failed-coolify-deploy-builds-locally) nói về cách chạy build của Coolify ở local.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân có thể | Cách xử lý |
| --- | --- | --- |
| Route vẫn hiện `ƒ` sau khi thêm `generateStaticParams` | Trang đọc `cookies()`, `headers()` hoặc `searchParams` | Chuyển phần logic đó sang client component |
| Route vẫn `ƒ`, không dùng cookie | Đâu đó trong cây có fetch `no-store` hoặc `force-dynamic` | Bọc lời gọi dữ liệu trong `unstable_cache`, bỏ `force-dynamic` |
| Thiếu header `x-nextjs-cache` | Response được phục vụ bởi cache của proxy hoặc CDN, hoặc route là dynamic | Kiểm tra output của build trước |
| Trang hiện nội dung cũ | `revalidate` quá dài | Giảm xuống, hoặc gọi `revalidatePath` từ webhook của CMS |
| 503 với 0 lần restart | Healthcheck fail khi tải cao | Tìm route tốn nhiều tài nguyên trong access log |

## Câu hỏi thường gặp

### generateStaticParams trả về mảng rỗng thì có tác dụng gì?
Nó bảo Next.js không pre-render trang nào lúc build nhưng vẫn cache từng trang sau request đầu tiên. Kết hợp với `revalidate`, bạn có ISR on-demand cho mọi slug.

### Vì sao dynamic route Next.js của mình không được cache dù đã đặt revalidate?
Trong App Router, một dynamic segment không có `generateStaticParams` sẽ render ở mọi request, nên `revalidate` không có tác dụng. Hãy thêm export đó, kể cả với mảng rỗng, rồi kiểm tra route hiện `●` trong output của build.

### Vì sao Coolify hiện 503 "Site not available" khi container của mình đang chạy?
Traefik trả trang đó khi không có container khỏe mạnh nào được route tới. Nếu container không restart, nhiều khả năng healthcheck đang fail vì app quá bận không trả lời được, thường do các request tốn nhiều CPU.

### Làm sao tìm route dùng nhiều CPU nhất trên Coolify?
Đọc access log của Traefik trên host và cộng trường `Duration` theo từng path. Nhóm path có tổng thời gian request cao nhất là chỗ cần xem đầu tiên.

### Mình có thể chặn scraper dùng residential proxy theo IP không?
Thực tế là không. Mỗi request đến từ một kết nối nhà khác nhau. Cache làm các request trở nên rẻ, còn rate limit hoặc bot check ở edge là lớp tiếp theo.

## Bước tiếp theo

- Bảo vệ các API route tốn tiền, không chỉ các trang: [Bảo vệ API route Next.js bằng Cloudflare Turnstile ẩn](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Đọc log của app trong Coolify: [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify).
- Làm cho việc deploy an toàn hơn: [Healthcheck cho Next.js trong Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Khi các trang nội dung đã được cache và nhanh, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem chúng có lên top Google và được trích dẫn trong AI search hay không.
