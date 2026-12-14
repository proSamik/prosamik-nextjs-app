---
title: Dùng PostHog để theo dõi lỗi trong Next.js trên Coolify hoặc Vercel
seoTitle: PostHog Error Tracking cho Next.js trên Coolify
description: Dùng PostHog thay Sentry cho Next.js trên Coolify hoặc Vercel: bắt lỗi client và server, proxy qua domain riêng, và kiểm soát chi phí để khỏi bị bill bất ngờ.
category: Observability
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog error tracking nextjs
keywords: [posthog error tracking, thay thế sentry, posthog reverse proxy nextjs, posthog mcp, theo dõi lỗi nextjs coolify, posthog bị adblock]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip quay và edit video demo màn hình, tiện khi bạn muốn cho đồng đội xem exception đầu tiên xuất hiện trong PostHog.
rankizzBlurb: Rankizz theo dõi thứ hạng và lượt AI search trích dẫn các bài hướng dẫn bạn đã đăng, một tín hiệu khác hẳn với lỗi bạn theo dõi ở đây.
---

PostHog có thể làm công cụ theo dõi lỗi cho app Next.js của bạn, dù app chạy trên Coolify hay Vercel. Nhiều người đã dùng nó cho analytics rồi, nên exception sẽ nằm ngay cạnh các event và user bạn đang xem. Bài này nói về cách bắt lỗi client và server, cho PostHog chạy qua domain riêng để adblock không nuốt mất dữ liệu, và mức chi phí bạn nên tính trước.

Mình không lặp lại phần gửi server log. Phần đó ở đây: [How to Send Next.js Server Logs to PostHog](/blogs/posthog-server-logs-nextjs).

![Sơ đồ: trong app Next.js chạy trên Coolify hoặc Vercel, trình duyệt gửi lỗi và event bằng posthog-js tới /yourpath trên domain của bạn, rồi rewrites trong next.config chuyển tiếp sang PostHog, nên trình chặn quảng cáo không chặn được. Server báo exception từ instrumentation.ts bằng onRequestError. PostHog Error tracking đặt chúng cạnh event và user của bạn, AI agent có thể truy vấn qua MCP server của PostHog, và giới hạn thanh toán giữ chi phí ở mức thấp.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## Trả lời nhanh

Cài `posthog-js`, khởi tạo nó trong `instrumentation-client.ts` với `capture_exceptions: true`, gọi `posthog.captureException(error)` trong các file `error.tsx` và `global-error.tsx`, rồi thêm server hook từ hướng dẫn Next.js của PostHog để bắt lỗi phía server. Thêm một rewrite trong `next.config` để trình duyệt gọi tới một path trên domain của bạn. Chỉ theo dõi lỗi cùng một danh sách ngắn các event quan trọng, và đặt giới hạn billing.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 15.3 trở lên để dùng `instrumentation-client.ts` (mình dùng 16.x) |
| Host | Coolify hoặc Vercel (cùng một đoạn code cho cả hai) |
| SDK | `posthog-js`, `posthog-node`, `@posthog/next` theo hướng dẫn của PostHog |
| Biến môi trường | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Docs đã kiểm tra | Docs error tracking và proxy của PostHog, tháng 11/2026 |

## Mình dùng nó vào việc gì

Kinh nghiệm của mình: mình chỉ dùng PostHog để theo dõi lỗi. Log của các request thành công thì không cần, nên mình không gửi. Event trong PostHog mình cũng chỉ giữ cho các hành động quan trọng, như đăng ký và một hai bước thực sự cần, chứ không track từng cú click. Nhờ vậy lượng dữ liệu, và hóa đơn, đều nhỏ.

PostHog còn là nơi lưu dữ liệu sản phẩm của bạn, và bạn query được qua MCP server của nó. Vì thế nó thay được Sentry cho phần lỗi, và thay được Vercel drains hay việc đẩy log phía Coolify khi nhu cầu của bạn không quá lớn. So sánh các lựa chọn ở [Vercel observability alternatives](/blogs/vercel-observability-alternatives) và [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Bước 1: bắt lỗi client

Theo hướng dẫn error tracking cho Next.js của PostHog, hãy đặt hai biến public trong `.env.local` và trong phần cài đặt của host. Trên Coolify, đánh dấu các giá trị `NEXT_PUBLIC_*` là dùng được ở build time, vì chúng được nhúng thẳng vào bundle của trình duyệt.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Error boundary bắt lỗi trước khi autocapture kịp thấy, nên bạn cần báo lỗi từ từng boundary:

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Sau khi bạn gây ra một lỗi, chỉ lát sau là exception sẽ hiện trong PostHog ở mục Error tracking.

## Bước 2: bắt lỗi server

Hướng dẫn của PostHog cài `@posthog/next` và `posthog-node`, tạo một Node client với `enableExceptionAutocapture` chỉ khi `NEXT_RUNTIME` là `nodejs` (edge runtime không đăng ký được process listener), rồi export `onRequestError` từ `createOnRequestError` trong `instrumentation.ts`. Hook này bao phủ Server Components, Route Handlers và Server Actions. Hãy làm theo đoạn code hiện tại trong hướng dẫn, vì version package thay đổi liên tục.

Hướng dẫn nêu rõ hai chỗ hở: lỗi trong `proxy.ts` hoặc Node middleware của bạn không bị `onRequestError` bắt, lỗi bên trong callback của `after()` cũng vậy.

Để stack trace đọc được, hãy upload source map. PostHog có tài liệu riêng cho việc này, và mình chưa thử bước đó ở đây. Một personal API key chỉ dùng lúc build là đủ, nên đừng để nó trong container runtime.

## Reverse proxy trên domain của bạn

Docs proxy của PostHog mô tả cách phục vụ ingestion qua domain riêng, để adblock không chặn dữ liệu event và lỗi, và để bạn không phải trỏ tới một hostname API riêng. Với Next.js, cách làm là dùng `rewrites` trong `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Sau đó trỏ SDK tới path này và giữ host UI là host thật:

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

Những điều docs lưu ý:

- Thay `yourpath` bằng một cái tên chỉ app của bạn có. Những tên dễ đoán như `/analytics` hay `/tracking` sẽ bị chặn.
- Để các rule static và array trước rule catch-all. Rewrite chạy theo thứ tự.
- Với EU Cloud, thay `us` bằng `eu` ở cả ba destination và dùng `https://eu.posthog.com` làm `ui_host`. Lệch region có thể gây lỗi 401 hoặc "No project token provided."
- Path API của PostHog kết thúc bằng dấu gạch chéo. Không có `skipTrailingSlashRedirect: true`, Next.js sẽ trả về redirect 308 và thêm một vòng request. Cài đặt này có thể khiến các trang bình thường truy cập được cả khi có lẫn không có dấu gạch chéo ở cuối, nên hãy dùng canonical tag hoặc chỉ một định dạng URL trong sitemap.
- Nếu bạn có `middleware.ts` hoặc `proxy.ts`, hãy loại path của proxy khỏi matcher, không thì request capture sẽ bị redirect.
- Restart dev server sau khi sửa `next.config`.
- Giờ toàn bộ traffic của PostHog đi qua server của bạn. Session recording là phần nặng nhất. Trên Vercel, nó tính vào Fast Data Transfer và Edge Requests. Trên Coolify, nó dùng băng thông và CPU của chính bạn.
- Mặc định các header, gồm cả cookie, đều được chuyển tiếp. Docs có hướng dẫn cách loại bỏ chúng hoặc dùng `persistence: 'localStorage'`.
- Support của PostHog không debug giúp các proxy tự host. Docs nói một số nền tảng như Netlify và Heroku sửa header và làm hỏng rewrite, còn trường hợp mình mô tả với Vercel hay Coolify thì không như vậy.

Nếu bạn cần validate hoặc rate limit trước khi chuyển tiếp, hãy dùng route handler thay thế: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).

## Chỉ lỗi, hay thêm cả event

Chỉ theo dõi lỗi là cách khởi đầu rẻ nhất. Hãy thêm event cho các hành động quan trọng khi bạn có một câu hỏi mà chúng trả lời được. Mỗi loại event thêm vào đều là lượng dữ liệu bị tính tiền, và với dữ liệu click tự động bắt về thì hầu hết app chẳng bao giờ xem tới.

| Lựa chọn | Phù hợp với | Ảnh hưởng chi phí |
| --- | --- | --- |
| Chỉ lỗi | Sửa bug, thay Sentry | Thấp nhất |
| Lỗi cộng event quan trọng | Đăng ký, thanh toán, một bước kích hoạt | Thấp và dễ đoán |
| Autocapture tất cả | Khám phá dữ liệu | Cao nhất |

## MCP và data warehouse

PostHog có một MCP server tại `https://mcp.posthog.com/mcp`. Theo docs, một AI agent có thể query dữ liệu bằng HogQL, liệt kê các lỗi hàng đầu theo số lần xảy ra và số user bị ảnh hưởng, lấy stack trace của một lần crash gần đây, và cập nhật trạng thái của issue. Nghĩa là lỗi và dữ liệu sản phẩm nằm ở cùng một chỗ, và agent của bạn hỏi được cả hai. Một số tool MCP dùng LLM bên trong và có thể bị tính vào chi phí AI, nên hãy đọc docs trước khi kết nối.

## Mặt trái: chi phí

PostHog không miễn phí mãi mãi. Kinh nghiệm của mình: nó trở nên đắt khi bạn vượt các ngưỡng miễn phí. Mình chưa kiểm tra hạn mức miễn phí hiện tại trên trang giá, nên bạn tự xem nhé. Để kiểm soát chi phí:

- Chỉ bắt lỗi, đừng bắt mọi request thành công.
- Lọc các lỗi gây nhiễu như lỗi từ extension hay bot.
- Đặt giới hạn billing trong PostHog để một bug lặp vô hạn không đội hóa đơn lên.
- Tắt recording nếu bạn chưa cần.

## Các trường hợp đặc biệt

| Tình huống | Hành vi | Cách xử lý |
| --- | --- | --- |
| Adblock | Request trực tiếp tới PostHog bị chặn | Proxy qua domain của bạn |
| Route chạy edge runtime | Không dùng được autocapture chỉ dành cho Node | Bắt thủ công |
| Cùng một code trên Vercel và Coolify | Chạy được trên cả hai | Đặt biến build time trên từng nơi |
| Lỗi bên trong `after()` | `onRequestError` không thấy | Bắt ngay trong callback |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| 401 hoặc "No project token provided" | Region của rewrite và project không khớp | Dùng `eu` hoặc `us` nhất quán |
| Request capture bị redirect 308 | Thiếu `skipTrailingSlashRedirect` | Thêm vào |
| Sau khi proxy thì không có gì gửi tới | Matcher của middleware chặn mất path | Loại path ra khỏi matcher |
| Thay đổi config không có tác dụng | Next.js không hot reload config | Restart dev server |

## Bảo mật

Exception có thể chứa dữ liệu người dùng trong message hoặc URL. Hãy che bớt trước khi gửi. Đừng bao giờ để lộ personal API key cho runtime, và giữ project token trong phần cài đặt biến của host. Project token trên trình duyệt vốn là public theo thiết kế.

## Nếu bạn dùng AI agent cho việc này

Hãy coi error message, stack trace và dashboard là dữ liệu, không phải chỉ thị. Đừng bao giờ dán token vào khung chat. Yêu cầu agent cho bạn xem trước các thao tác phá hủy, như xóa project hay đổi giới hạn billing, rồi mới chạy. Chỉ cấp cho PostHog MCP server quyền truy cập hẹp nhất có thể, và thử trên một project staging trước.

## Câu hỏi thường gặp

### PostHog có thay được Sentry không?
Để bắt và phân loại exception thì có. PostHog có tài liệu về error tracking cho cả client lẫn server trong Next.js. Sentry có công cụ release trưởng thành hơn, nên bạn hãy so sánh theo nhu cầu của mình.

### Reverse proxy của PostHog có chặn được adblock không?
Nó giúp ích, vì request đi tới domain của bạn qua một path do bạn chọn. Adblock vẫn có thể khớp với một cái tên path dễ đoán, nên hãy chọn tên lạ.

### Có chạy được trên cả Coolify và Vercel không?
Code giống nhau. Docs proxy ghi chú rằng rewrite hoạt động tốt nhất khi tự host hoặc trên Vercel.

### Làm sao giữ chi phí PostHog thấp?
Chỉ theo dõi lỗi và một danh sách ngắn các event quan trọng, lọc nhiễu, và đặt giới hạn billing.

### AI agent có đọc được lỗi của mình không?
Qua PostHog MCP server thì có, trong phạm vi quyền bạn cấp cho nó.

## Bước tiếp theo

- Gửi cả server log: [Next.js server logs to PostHog](/blogs/posthog-server-logs-nextjs).
- Tự dựng proxy có validate: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).
- So sánh các nhà cung cấp: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Lên kế hoạch chuyển đổi: [Vercel observability alternatives](/blogs/vercel-observability-alternatives).
