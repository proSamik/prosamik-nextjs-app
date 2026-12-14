---
title: Cách xây route events an toàn trong Next.js (proxy first-party cho trace và analytics)
seoTitle: Xây route events an toàn trong Next.js
description: Viết route handler Next.js nhận event từ client, validate, giới hạn tốc độ rồi chuyển tiếp về backend. Có kèm cách dùng rewrite cho PostHog.
category: Observability
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs events route handler
keywords: [nextjs events route, nextjs analytics proxy, first-party analytics nextjs, giới hạn tốc độ route handler nextjs, posthog reverse proxy nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip quay và edit video demo màn hình, giúp bạn cho đồng đội xem event chạy từ trình duyệt qua route tới backend.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài hướng dẫn bạn đã đăng, bổ sung cho event cấp trang mà bạn thu thập.
---

Route events là một route handler Next.js chạy trên chính domain của bạn. Nó nhận event trace hoặc analytics từ trình duyệt hay từ server, kiểm tra rồi chuyển tiếp về backend. Nhờ vậy key ingest không nằm ở client, bạn có một chỗ duy nhất để validate và giới hạn tốc độ, và traffic trở thành first-party. Trong bài này mình xây một bản nhỏ mà an toàn, rồi chỉ cách làm theo tài liệu cho PostHog: dùng rewrite thay vì viết code.

Bạn cần một app Next.js (App Router) và một đích nhận event qua HTTP.

![Sơ đồ: trình duyệt gửi event bằng sendBeacon tới POST /api/events. Trong app/api/events/route.ts, event đi qua năm bước kiểm tra theo thứ tự: Origin khớp MY_PUBLIC_APP_URL (nếu không thì 403), chưa vượt rate limit (429), body dưới 2,000 byte (413), JSON hợp lệ (400), tên event và path được cho phép (422). Sau đó event đã làm sạch được chuyển từ phía server kèm Bearer MY_INGEST_TOKEN tới backend của bạn. Nếu chỉ cần proxy PostHog, hãy dùng rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Trả lời nhanh

Tạo `app/api/events/route.ts`. Route này chỉ nhận POST, giới hạn kích thước body, validate JSON theo danh sách cho phép gồm tên event và các field, áp dụng rate limit theo từng client, rồi chuyển event đã làm sạch về backend bằng secret phía server. Trả về `204` và không có body. Đừng bao giờ chuyển tiếp header thô, cookie hay text tự do. Nếu đích là PostHog và bạn chỉ cần proxy, hãy dùng `rewrites` trong `next.config` với `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16.x, route handler của App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Đích nhận | `MY_INGEST_URL` (giá trị mẫu, biến runtime) |
| Secret của đích | `MY_INGEST_TOKEN` (giá trị mẫu, biến runtime) |
| Host công khai | `app.example.com` |

## Bước 1: quyết định event được chứa gì

Endpoint mở thì ai gửi gì cũng nhận. Vì vậy hãy chốt hình dạng event trước rồi từ chối phần còn lại. Chỉ cho phép các tên event đã biết, giới hạn độ dài chuỗi và không nhận property tùy ý.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

Lưu ý timestamp do server đặt. Đừng tin đồng hồ của client cho bất cứ thứ gì quan trọng, và đừng copy query string hay định danh người dùng nếu bạn chưa quyết định là thực sự cần.

## Bước 2: thêm rate limit

Bộ đếm cửa sổ cố định theo từng key client là đủ để chặn lạm dụng đơn giản. Bản này giữ bộ đếm trong bộ nhớ.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

Bộ đếm trong bộ nhớ chỉ có hiệu lực theo từng process. Nếu bạn chạy nhiều instance, mỗi instance đếm riêng, và khi restart thì bộ đếm bị xóa. Muốn giới hạn dùng chung, hãy lưu bộ đếm trong database hoặc cache mà mọi instance cùng dùng. Nhớ dọn các key cũ định kỳ, nếu không map sẽ phình dần.

Cách lấy key rất quan trọng. Đừng tin giá trị `X-Forwarded-For` tùy ý từ client. Chỉ dùng header forwarded nếu chính proxy của bạn đặt nó và xóa giá trị do client gửi. Nếu không xác định được client một cách đáng tin, hãy áp dụng giới hạn toàn cục.

## Bước 3: viết route

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

Route này làm các việc sau: so khớp `Origin` với URL công khai bạn đã cấu hình (không so với host của chính request), giới hạn tốc độ, chặn body quá lớn, validate, và chuyển tiếp bằng secret chỉ tồn tại trên server, hết hạn sau ba giây. `MY_PUBLIC_APP_URL` nên là origin chính xác, ví dụ `https://app.example.com`. Dòng `x-real-ip` chỉ là chỗ giữ chỗ: hãy dùng header mà reverse proxy của bạn tự đặt và ghi đè, và xem lưu ý ở trên.

## Bước 4: gửi event từ trình duyệt

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` được thiết kế để gửi lượng dữ liệu nhỏ khi trang đang đóng. Phương án dự phòng dùng `fetch` với `keepalive`.

## Bước 5: báo lỗi server bằng `onRequestError`

Với lỗi phía server, Next.js có một hook được ghi trong tài liệu. Export `onRequestError` từ `instrumentation.ts` để gửi lỗi về nhà cung cấp observability của bạn. Theo tài liệu, công việc bất đồng bộ bên trong phải được `await`, và lỗi có thể không phải instance gốc, nên hãy dùng `digest` để nhận diện nó.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

Chú ý những thứ được bỏ ra: header của request và query string. Tài liệu truyền header vào hook này, mà header có thể chứa cookie và token, nên đừng chuyển tiếp chúng. Theo lịch sử phiên bản, `onRequestError` xuất hiện từ Next.js 15.0.0.

## Cách khác: proxy PostHog bằng rewrites

Nếu đích là PostHog và bạn chỉ cần proxy SDK của trình duyệt, PostHog có tài liệu về rewrites trong `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Theo tài liệu: thay `us` bằng `eu` nếu dùng EU Cloud, giữ các rewrite static và array trước rewrite bắt tất cả, và chọn tên path riêng cho app của bạn, vì các trình chặn quảng cáo bắt những tên quá lộ liễu như `/analytics` hay `/posthog`. Nếu bạn có `middleware.ts` hoặc `proxy.ts`, hãy đảm bảo matcher của nó không chặn path proxy. Trỏ `api_host` của SDK trình duyệt về path của bạn.

Dùng rewrite khi bạn chỉ cần proxy. Dùng route handler khi cần validate, rate limit, ẩn dữ liệu nhạy cảm hoặc gửi event đi nhiều nơi.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Trình chặn quảng cáo chặn path | Event không bao giờ tới nơi | Dùng tên path riêng cho app |
| Nhiều instance | Giới hạn trong bộ nhớ khác nhau theo instance | Dùng kho lưu chung cho bộ đếm |
| Đích bị down | Chuyển tiếp thất bại | Đặt timeout rồi bỏ event, hoặc đưa vào hàng đợi |
| Body lớn hoặc sai định dạng | Tốn bộ nhớ và CPU | Giới hạn số byte, trả về 413 hoặc 400 |
| POST cross-site | Site khác có thể gửi event | Kiểm tra `Origin`, giữ allowlist thật chặt |
| `sendBeacon` bị chặn | Không có beacon nào được gửi | Dự phòng bằng `fetch` với `keepalive` |
| Edge runtime | Code chỉ chạy được trên Node sẽ lỗi | Giữ route này ở `nodejs` |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `403` từ route | `Origin` không khớp `MY_PUBLIC_APP_URL` | Đặt origin chính xác, không có dấu gạch chéo ở cuối |
| `422` với event trông hợp lệ | Tên không có trong allowlist | Thêm tên vào `ALLOWED` |
| `429` với người dùng bình thường | Dùng chung key, ví dụ tất cả đứng sau một proxy | Sửa cách lấy key của client |
| `503` | Thiếu `MY_INGEST_URL` hoặc token | Đặt biến runtime rồi deploy lại |
| Redirect `308` ở các path PostHog được proxy | Redirect do dấu gạch chéo ở cuối | Đặt `skipTrailingSlashRedirect: true` |
| Path proxy trả về trang 404 của app | Matcher của middleware chặn path đó | Loại path ra khỏi matcher |
| Không có log lỗi nào | `onRequestError` không được `await` hoặc file đặt sai chỗ | Đặt `instrumentation.ts` ở thư mục gốc dự án hoặc trong `src` |

## Bảo mật

Route ingest công khai là một cánh cửa mở nếu bạn không đóng nó lại.

- Chỉ giữ token của đích ở phía server. Không bao giờ gửi nó xuống trình duyệt.
- Cho phép theo danh sách tên event và field. Từ chối mọi dạng lạ.
- Không nhận và không chuyển tiếp dữ liệu cá nhân. Không email, tên, địa chỉ IP hay text tự do trừ khi bạn có lý do.
- Giới hạn kích thước body, đặt timeout cho các lệnh gọi upstream và dùng rate limit.
- Kiểm tra `Origin` với URL công khai bạn đã cấu hình, và đừng tin `Host` hay header forwarded tùy ý.
- Đừng chuyển tiếp header của request từ `onRequestError`.

## Nếu bạn dùng AI agent cho việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Không bao giờ dán secret vào chat hay để agent in chúng ra.
- Bắt nó hiển thị các lệnh phá hủy (xóa tài nguyên, đổi DNS, force deploy) và chờ bạn duyệt.
- Cấp quyền tối thiểu: token ingest có phạm vi hẹp, và dùng project staging trước.

## Câu hỏi thường gặp

### Route events first-party là gì?
Là một route trên chính domain của bạn, nhận event rồi chuyển về backend analytics hoặc logging, để trình duyệt chỉ nói chuyện với origin của bạn.

### Nên dùng rewrite hay route handler?
Rewrite là đủ để proxy PostHog. Route handler cho phép bạn validate, ẩn dữ liệu nhạy cảm và rate limit.

### Rate limit trong bộ nhớ có chạy được trên production không?
Nó chỉ có hiệu lực theo từng process. Nếu có nhiều instance hoặc hay restart, hãy dùng kho lưu chung.

### Làm sao bắt lỗi server trong Next.js?
Export `onRequestError` từ `instrumentation.ts`, có từ Next.js 15.0.0. Hãy `await` mọi công việc bất đồng bộ bên trong.

### Trình chặn quảng cáo vẫn chặn được chứ?
Có thể, nếu tên path trông giống tracking. Tài liệu của PostHog khuyên dùng path riêng cho app.

## Bước tiếp theo

- [Log server của PostHog cho Next.js](/blogs/posthog-server-logs-nextjs)
- [Các lựa chọn thay thế Vercel Observability](/blogs/vercel-observability-alternatives)
- [Log Next.js trong Coolify](/blogs/nextjs-logs-in-coolify)
- Một route được bảo vệ khác: [Deploy MCP server trong Next.js trên Coolify](/blogs/deploy-mcp-server-nextjs-coolify)

Muốn xem một bài hướng dẫn hoạt động ra sao sau khi đăng? [Rankizz](rankizz:inline-guide-tracking) theo dõi thứ hạng và lượt trích dẫn trên AI search.
