---
title: Cách phục vụ ảnh và asset Next.js từ Cloudflare R2 trên domain riêng bằng Wrangler
seoTitle: Phục vụ ảnh Next.js từ Cloudflare R2 bằng Wrangler
description: Gắn bucket Cloudflare R2 vào domain riêng, upload file có version bằng wrangler, load qua next/image và tùy chọn phục vụ _next/static từ CDN.
category: Triển khai
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 custom domain nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 domain riêng, r2 cors, cdn cho nextjs]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip quay và edit video walkthrough sản phẩm, tiện khi bạn muốn có một clip ngắn về lần deploy hay bước kiểm tra CDN để chia sẻ với team.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt trích dẫn của bài viết trên AI search, để bạn biết một bài kỹ thuật như bài này có được ghi nhận hay không.
---

Bạn có thể phục vụ ảnh và asset tĩnh của Next.js từ một bucket Cloudflare R2 trên domain riêng, ví dụ `cdn.example.com`. Bạn cần một bucket public, một custom domain, `images.remotePatterns` trong `next.config` và `wrangler` để upload. Mình đang dùng cách này cho hai app Next.js chạy trên Coolify. App đầu là một site nhỏ, chỉ cần ảnh trên CDN. App thứ hai còn phục vụ cả file `_next/static` từ R2.

Bài này đi qua cả hai mức. Mức một là cách làm đơn giản mà đa số app cần. Mức hai là mẫu `assetPrefix`, tốn công hơn và dễ vấp hơn. Bạn cần có tài khoản Cloudflare với DNS của domain đặt ở Cloudflare, Node.js và một app Next.js có sẵn.

![Sơ đồ: Mức một, ảnh: wrangler r2 object put --remote upload tên file có version kèm header cache immutable lên R2 bucket my-bucket, phục vụ qua domain riêng cdn.example.com, được next/image cho phép trong remotePatterns. Thiếu --remote thì file nằm trong simulator local và URL công khai trả 404. Mức hai, _next/static với assetPrefix: Docker build ghi manifest gồm path, SHA-256 và MIME, upload lên releases/<release>/_next/static, kiểm tra bytes, MIME, CORS và cache HIT, rồi mới ship image với assetPrefix là prefix của release. Nếu kiểm tra lỗi thì deploy lỗi và bản cũ vẫn chạy tiếp. Không bao giờ xóa release cũ, nên rollback chỉ là deploy lại.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo bucket và gắn custom domain cho nó.
2. Upload file bằng `wrangler r2 object put ... --remote`, tên file có version và header cache immutable.
3. Cho phép host của CDN trong `images.remotePatterns`.
4. Kiểm tra URL public bằng `curl`.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Lỗi hay gặp nhất là quên `--remote`. Mình nói kỹ ở bước 3.

## Môi trường

| Hạng mục | Giá trị |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 trở lên |
| Wrangler | v4, chạy bằng `npx` |
| Storage | Cloudflare R2, bucket public trên custom domain |
| Hosting | Coolify (Railpack hoặc Dockerfile) |
| Giá trị mẫu | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Mức một: bucket public và custom domain

### 1. Đăng nhập và tạo bucket

Wrangler đăng nhập bằng OAuth trên trình duyệt, nên bạn không cần để API token nào trên laptop.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` phải in ra tài khoản của bạn, còn `bucket list` phải có `my-bucket`. Nếu danh sách trống, bạn đang đăng nhập nhầm tài khoản.

### 2. Gắn custom domain

Domain phải là một zone trong cùng tài khoản Cloudflare với bucket. Tài liệu của Cloudflare chỉ đường đi trong dashboard (bucket, Settings, Custom Domains, Add), và CLI làm được y hệt:

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` và `--zone-id` là bắt buộc. Theo tài liệu tham chiếu của wrangler, nếu bỏ `--min-tls` thì mặc định là 1.0, nên mình đặt 1.2 rõ ràng. Chờ đến khi trạng thái domain trong dashboard là Active. Nếu nó kẹt ở Initializing, dashboard có nút Retry connection.

Hãy dùng custom domain, đừng dùng URL `r2.dev`. Cloudflare nói `r2.dev` bị giới hạn tốc độ và chỉ dành cho lúc phát triển, còn rule WAF, caching và kiểm soát truy cập chỉ hoạt động trên custom domain.

### 3. Upload với `--remote`

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` rất quan trọng. Theo kinh nghiệm của mình với wrangler v4, nếu thiếu cờ này thì file được ghi vào simulator cục bộ. Lệnh trông như đã thành công, rồi URL public trả về 404 vì chưa có gì lên bucket thật. Tài liệu wrangler có nêu cả `--local` lẫn `--remote` nhưng không nói mặc định là gì, nên cứ luôn thêm `--remote` và nhớ 404 là triệu chứng của lỗi này.

Hai thói quen giúp cache không "nói dối" bạn:

- Đưa version vào tên file, ví dụ `-20261118a`.
- Gửi `Cache-Control` immutable với thời hạn một năm.

Muốn đổi ảnh thì upload dưới tên mới và tăng version trong code. Đừng bao giờ ghi đè một file mà trình duyệt và Cloudflare có thể đã cache cả năm.

### 4. Kiểm tra bằng curl

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Kết quả mong đợi có dạng:

```text
200 image/webp <size>B
```

Nếu thấy `404`, file đã vào simulator hoặc key bị sai. Nếu kiểu là `application/octet-stream`, bạn đã quên `--content-type`.

Custom domain có thể dùng cache của Cloudflare, nhưng Cloudflare lưu ý rằng mặc định chỉ một số loại file được cache. Để biết file của bạn ra sao, chạy `curl -sI` hai lần rồi đọc header `cf-cache-status`.

### 5. CORS cho request từ trình duyệt

Thẻ `<img>` thông thường không cần CORS. Font, `fetch()` và mọi thứ load bằng `crossorigin` thì cần. Với file tĩnh public, không kèm credential, một rule ẩn danh chỉ đọc là đủ.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Hãy tách cái này khỏi CORS của API trong app. Rule của bucket chỉ quyết định ai được đọc file public. Với upload trực tiếp từ trình duyệt, bạn sẽ dùng presigned URL và một rule cho phép cả `PUT`, nhưng đừng gộp nó với rule đọc public mà chưa cân nhắc kỹ.

### 6. Báo cho Next.js biết host

`next/image` từ chối các host ngoài mà bạn chưa khai báo.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Sau đó tạo URL qua một helper nhỏ để version chỉ nằm ở một chỗ.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Nếu bạn lấy host từ biến môi trường (`MY_CDN_URL`), nhớ rằng mọi thứ trình duyệt cần phải có sẵn lúc build. Xem [ghi chú chuyển từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify) của mình để biết Coolify tách biến lúc build và lúc chạy ra sao.

Đó là toàn bộ cách làm đơn giản. Đa số app có thể dừng ở đây.

## Mức hai: phục vụ `_next/static` từ CDN

Chỉ làm khi bạn có lý do, ví dụ muốn gỡ traffic tĩnh khỏi server của app. Next.js hỗ trợ việc này qua `assetPrefix`. Theo tài liệu, lúc đó Next.js dùng prefix cho JS và CSS mà nó tải từ `/_next/`, còn bạn host nội dung của `.next/static/` trên CDN dưới dạng `_next/static/`. Tài liệu cũng dặn đừng upload phần còn lại của `.next`.

Mình chạy cách này trên app lớn hơn trong hai app. Đây là các quy tắc mình rút ra.

### Đường dẫn có prefix theo release

Thay vì đặt file ở `_next/static/...`, mình upload mỗi bản build dưới một prefix riêng:

```text
releases/<release>/_next/static/chunks/<hash>.js
```

và đặt `assetPrefix` thành `https://cdn.example.com/releases/<release>`. Mỗi file được upload kèm MIME type và header cache immutable. Bước upload không bao giờ xóa release cũ.

Nhờ vậy rollback gần như miễn phí. Để rollback, bạn deploy lại image trước đó. HTML của nó trỏ về prefix release của chính nó, và các file đó vẫn còn nguyên.

### Manifest kèm SHA-256

Lúc build, hãy ghi ra một manifest liệt kê mọi file: đường dẫn, SHA-256, MIME type. Cả bước upload lẫn bước verify đều đọc file này.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Publish và verify ngay trong Docker build

Bước publish và verify chạy bên trong quá trình build, nên upload lỗi thì deploy lỗi và bản cũ vẫn tiếp tục chạy. Trong Dockerfile của mình, nó chạy ở bước build. Việc upload cần credential lúc build, vì vậy hãy truyền chúng dưới dạng giá trị chỉ dùng khi build và giữ chúng ngoài image cuối.

Bộ verify của mình tải các file public thật, so byte với manifest, kiểm tra MIME type và CORS ẩn danh, đồng thời yêu cầu cache của Cloudflare đã warm và trả HIT. Dưới đây là bản rút gọn của phần kiểm tra byte và MIME:

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Kết quả mong đợi khi thành công:

```text
OK: <n> file(s)
```

Với bước kiểm tra cache HIT, hãy gửi request thứ hai rồi đọc `cf-cache-status`. Request đầu có phải MISS hay không còn tùy vào rule cache của bạn, nên mình chỉ yêu cầu HIT sau một request warm-up.

### Những quy tắc dễ gây đau đầu

- **Đừng chuyển prefix trước khi upload xong asset tương ứng.** Nếu HTML ở production trỏ tới một prefix chưa tồn tại, mọi trang sẽ load mà không có JS và CSS. Hãy tạo prefix từ release, upload, verify, rồi mới ship image.
- **Đừng để thay đổi env lúc chạy làm app đã build trỏ sang chỗ khác.** Mình nhúng prefix CDN vào một file JSON nhỏ trong image và script khởi động đọc file đó, nên biến env bị đổi cũng không thể làm một bản build cũ trỏ sang release khác.
- **Content-Security-Policy phải cho phép đúng origin của CDN** với script, style, font và connection. Dùng nguyên origin `https://cdn.example.com`, đừng dùng wildcard.
- **Web worker không load được cross-origin.** Script đầu vào của worker phải ở lại origin của app. Trong webpack đó là `output.workerPublicPath = '/_next/'`.
- **`assetPrefix` không áp dụng cho `public/`.** Tài liệu Next.js nói vậy. Với file trong `public/`, bạn phải tự thêm prefix, ví dụ qua một helper như `cdnAsset`.

## Các trường hợp biên

| Tình huống | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Ghi đè ảnh bằng cùng tên | Trình duyệt và edge giữ bản cũ tới một năm | Upload dưới tên mới có version |
| Upload thiếu `--remote` | Chỉ vào simulator cục bộ, URL public trả 404 | Chạy lại với `--remote` |
| Deploy release mới trước khi upload xong | HTML trỏ tới file không tồn tại | Publish và verify trong lúc build, trước khi rollout |
| Rollback về image trước | Chạy được nếu prefix release cũ còn đó | Đừng bao giờ xóa release cũ trong bước upload |
| Script worker nằm trên origin CDN | Trình duyệt chặn worker cross-origin | Giữ worker trên origin của app |
| Origin CDN thiếu trong CSP | Script và font bị chặn | Thêm đúng origin vào các directive tương ứng |
| Asset trong `public/` | Vẫn được phục vụ từ origin của app | Tự thêm prefix vào các URL đó |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `curl` trả 404 sau khi `put` thành công | Upload đã vào simulator cục bộ | Thêm `--remote` rồi upload lại |
| Lỗi `next/image` về host chưa cấu hình | Host hoặc path chưa có trong `remotePatterns` | Thêm `protocol`, `hostname` và `pathname` |
| Custom domain kẹt ở Initializing | DNS hoặc trạng thái zone chưa sẵn sàng | Kiểm tra zone cùng tài khoản, rồi bấm Retry connection |
| Trình duyệt tải file về thay vì hiển thị, kiểu là `application/octet-stream` | Lúc upload thiếu `--content-type` | Upload lại với đúng kiểu |
| Font lỗi CORS | Bucket chưa có rule CORS | Chạy `wrangler r2 bucket cors set` với origin của app |
| Trang hiện không có style sau khi deploy | `assetPrefix` trỏ tới file chưa upload | Rollback image, upload và verify rồi deploy lại |
| `Refused to load the script` trong console | CSP không có origin của CDN | Thêm đúng origin vào `script-src`, `style-src`, `font-src` |
| Worker không khởi động | URL worker trỏ tới CDN | Đặt `workerPublicPath` về đường dẫn trên origin của app |

## Bảo mật

Giữ credential upload trên máy bạn hoặc trong phần secret của host. Đừng bao giờ để access key của R2 trong code client, trong biến `NEXT_PUBLIC_` hay trong image. Với bản build có publish asset, hãy đánh dấu key là chỉ dùng khi build trong Coolify, và nên dùng token giới hạn trong một bucket, chỉ có quyền ghi. Bucket public thì ai cũng xem được: đừng upload thứ gì mà bạn không muốn người lạ mở ra. Giữ các file `.env*` ngoài Docker context và ngoài `.next/standalone`. Nếu key lỡ lọt vào log hay chat, hãy rotate nó ngay.

## Nếu bạn dùng AI agent để làm việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng dán secret vào chat, và đừng để agent in chúng ra.
- Bắt nó hiển thị các lệnh phá hủy (xóa object hay bucket, đổi DNS, force deploy) và chờ bạn duyệt.
- Cấp quyền tối thiểu: một API token có phạm vi hẹp, và dùng bucket staging trước.

## Câu hỏi thường gặp

### Tôi có cần `assetPrefix` để dùng R2 cho ảnh không?

Không. Ảnh qua `next/image` chỉ cần `images.remotePatterns` và một bucket public trên custom domain. `assetPrefix` chỉ dành cho các file build trong `_next/static`.

### Vì sao URL public trả 404 sau `wrangler r2 object put`?

Theo kinh nghiệm của mình với wrangler v4, lệnh đã ghi vào simulator cục bộ vì thiếu `--remote`. Thêm `--remote` rồi upload lại.

### Tôi có nên dùng URL `r2.dev` không?

Chỉ dùng khi phát triển. Cloudflare nói nó bị giới hạn tốc độ và không có WAF, caching hay kiểm soát truy cập, nên ở production hãy dùng custom domain.

### `assetPrefix` có chuyển luôn file trong `public/` không?

Không. Theo tài liệu Next.js, `assetPrefix` không ảnh hưởng tới `public/`, nên bạn tự thêm prefix CDN.

### Làm sao rollback một release dùng prefix CDN?

Deploy lại image trước đó. Miễn là bạn không xóa các prefix release cũ, asset của nó vẫn còn trên CDN.

## Bước tiếp theo

Nếu bạn đang chuyển site khỏi Vercel, hãy bắt đầu với bài [mình chuyển Next.js từ Vercel sang Coolify như thế nào](/blogs/move-nextjs-from-vercel-to-coolify), rồi thiết lập [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) để một release lỗi không bao giờ nhận traffic. Nếu bạn còn muốn đăng một video demo ngắn về kết quả, [Subclip](subclip:inline-cdn-walkthrough) có thể quay walkthrough và cắt gọn bằng AI editor. Còn với endpoint dành cho agent trên cùng app, xem [cách deploy MCP server riêng trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
