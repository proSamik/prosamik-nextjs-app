---
title: Cách deploy MCP server riêng trong app Next.js lên Coolify
seoTitle: Deploy MCP server trong Next.js lên Coolify
description: Thêm endpoint MCP stateless, bảo vệ bằng OAuth vào route handler Next.js, deploy lên Coolify, test bằng curl rồi kết nối Claude Code hoặc Codex.
category: Triển khai
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: deploy mcp server
keywords: [mcp server nextjs, remote mcp server, streamable http mcp, mcp oauth, coolify mcp server, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip quay và edit video demo sản phẩm, tiện để làm một clip ngắn cho thấy agent gọi MCP tool mới của bạn.
rankizzBlurb: Rankizz là workspace SEO và AI search có REST API và MCP server riêng, nên là ví dụ thật về một sản phẩm mở tool cho agent.
---

Bạn có thể chạy một remote MCP server ngay trong app Next.js sẵn có: một route handler, stateless, chỉ nhận POST, và có OAuth đứng phía trước. Mình đang chạy cách này trên một site Next.js 16 nhỏ, host bằng Coolify. Bài này mình chỉ cách viết route, các bước kiểm tra xung quanh, cách deploy và cách test bằng `curl` trước khi bạn thêm nó vào Claude Code hoặc Codex.

Bạn cần một app Next.js, một database Postgres, một OAuth provider do bạn kiểm soát (mình dùng các plugin OAuth provider và MCP của Better Auth), và một server Coolify có domain. Mấy bài MCP trước của mình ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) đều chạy MCP server trên máy local. Bài này là kiểu còn lại: một endpoint HTTPS công khai.

![Sơ đồ: Claude Code hoặc Codex gửi POST với tools/list qua HTTPS tới proxy của Coolify (Traefik), proxy chuyển tiếp tới route handler stateless POST /api/mcp. Sau đó request đi qua ba bước kiểm tra theo thứ tự: Origin khớp MY_PUBLIC_APP_URL, nếu không thì 403 Forbidden; rate limit lưu theo cửa sổ trong Postgres, nếu vượt thì 429; và bearer token hợp lệ, nếu không thì 401 kèm WWW-Authenticate. Chỉ khi qua hết thì createMcpHandler mới chạy tool. Ghi chú bên cạnh: OAuth discovery ở /.well-known/* đi xuyên qua proxy và không bao giờ bị rewrite, 401 sẽ khởi động đăng nhập OAuth (/mcp trong Claude Code), còn healthcheck dùng GET /api/health trả 200, không phải /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Trả lời nhanh

1. Tạo `app/api/mcp/route.ts` với `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` và chỉ export `POST`.
2. Bắt buộc có bearer token. Thiếu thì trả `401` kèm `WWW-Authenticate`.
3. Kiểm tra `Origin` với URL công khai bạn đã cấu hình, đừng bao giờ so với `Host` hay `X-Forwarded-*`.
4. Phục vụ OAuth discovery dưới `/.well-known/` và đảm bảo proxy không đụng vào.
5. Deploy lên Coolify, secret để dạng biến runtime, rồi test:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Kết quả mong đợi: `HTTP/2 401` và một header `www-authenticate: Bearer ...`. Vậy là routing, proxy và auth đều đang sống.

## Môi trường

| Mục | Giá trị |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 trở lên |
| MCP SDK | TypeScript SDK chính thức (`@modelcontextprotocol/server`, nhánh v2) |
| Auth | OAuth với bearer token, discovery dưới `/.well-known/` |
| Database | Postgres, một resource riêng trên Coolify |
| Host | Coolify với Traefik, build pack Railpack hoặc Dockerfile |
| Placeholder | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. Route

Endpoint của mình là một route handler ở `POST /api/mcp`. Nó stateless nên không có session store nào phải chia sẻ giữa các instance. Chỉ mount `POST`, nên một request `GET` thường sẽ nhận 405 từ Next.js.

SDK giờ đã được tách thành nhiều package. Tại thời điểm viết bài, repo SDK liệt kê `@modelcontextprotocol/server` cho phía server, và tài liệu có một helper chuẩn web tên `createMcpHandler`, nhận một factory trả về `McpServer` mới cho mỗi request. Mình đã đối chiếu các tên này với tài liệu SDK. Mình chưa kiểm tra hết mọi option của helper đó, và tài liệu v2 của SDK có thể thay đổi, nên hãy xem [tài liệu serving của SDK](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html) cho đúng phiên bản bạn cài. Nếu bạn đang dùng package cũ `@modelcontextprotocol/sdk` thì cách setup transport sẽ khác.

Đây là bộ khung. Các lệnh gọi SDK giống như trong tài liệu. Phần code bao quanh là của mình, còn những chỗ đánh dấu TODO thì tùy thư viện auth của bạn.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

Dòng `handler(request)` là chỗ bạn nên tự xác nhận: tài liệu mình đọc cho thấy handler là default export cho các runtime chuẩn web, và route handler của Next.js cũng nhận `Request` rồi trả `Response`. Nhưng mình chưa chạy trọn vẹn đúng bộ khung này cho bài viết. Hãy test bằng các lệnh `curl` bên dưới.

Về các status code mình trả về, tất cả đều kèm `Cache-Control: private, no-store` và `Vary: Authorization, Origin`:

| Status | Khi nào |
| --- | --- |
| `401` | Thiếu token hoặc token không hợp lệ, kèm `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | Header `Origin` không được phép |
| `429` | Chạm giới hạn rate limit |
| `503` | Thiếu một cài đặt bắt buộc, body trả về chung chung |

Body báo lỗi nên để chung chung. Đừng bao giờ đưa stack trace, tên bảng hay tên biến môi trường vào đó.

## 2. Kiểm tra origin

Endpoint MCP chạy qua HTTP nên kiểm tra `Origin`, vì nếu không, một trang web trong trình duyệt của nạn nhân có thể gọi vào nó. Đằng sau proxy có một cái bẫy khá tinh vi. Bên trong container, `Host` và `X-Forwarded-*` mô tả chặng proxy, và client thường cũng đặt được chúng. Nếu bạn dựng origin cho phép từ các header này, kẻ tấn công có thể nới rộng thứ bạn chấp nhận.

Vì vậy mình so với đúng một URL công khai đã cấu hình. Nếu chưa cấu hình, mình quay về kiểm tra same-origin nghiêm ngặt.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Có hai quyết định bạn tự cân nhắc. Thứ nhất, request không có `Origin` vẫn qua, vì client CLI không gửi header này. Thứ bảo vệ chúng là bearer token. Thứ hai, code thật của mình có fallback same-origin tường minh khi chưa đặt URL công khai. Bản ở trên nghiêm hơn và đơn giản là từ chối. Chọn cái nào hợp với bạn, nhưng đừng bao giờ đọc origin cho phép từ header của request.

Chính URL đã cấu hình đó cũng phải là base URL mà thư viện auth của bạn dùng. Nếu hai cái khác nhau, token cấp cho issuer này sẽ không qua được bước kiểm tra với issuer kia.

## 3. Rate limit trong Postgres

Bộ đếm trong bộ nhớ sẽ hỏng ngay khi bạn chạy hai instance hoặc deploy lại. Mình lưu bộ đếm theo fixed window trong Postgres, để instance nào cũng thấy cùng một con số. Các window hết hạn được dọn tiện tay bằng `FOR UPDATE SKIP LOCKED`, nên việc dọn dẹp không bao giờ chặn một request. Traffic chưa xác thực bị giới hạn chặt hơn traffic đã xác thực, vì nó rẻ nhất để lạm dụng.

Bảng rất đơn giản: một key (token hoặc bucket IP), thời điểm bắt đầu window và một bộ đếm. Tăng trong một câu lệnh duy nhất, so với giới hạn, và trả `429` khi vượt. Với traffic ẩn danh, chạy bước kiểm tra này trước khi verify token, để một đống token rác không chạm được vào code auth của bạn.

## 4. OAuth discovery dưới `/.well-known`

Client MCP biết cách đăng nhập bằng cách lấy metadata từ `/.well-known/...` trên host của bạn. Trong app của mình, một route catch-all dưới `/.well-known/` chuyển tiếp sang auth handler, và handler đó kiểm tra đúng các path issuer và resource mà nó mong đợi.

Trên Coolify, proxy là Traefik. Không thứ gì đứng trước app được chặn hay viết lại `/.well-known/*`. Nếu bạn có rule redirect, một response tĩnh catch-all hoặc middleware khớp path quá rộng, hãy loại prefix này ra. Trong file `proxy`/middleware của Next.js, cũng đảm bảo matcher không bắt trúng nó.

Kiểm tra từ bên ngoài:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Bạn phải nhận được JSON, không phải HTML. Path chính xác mà server công bố tùy thuộc vào thư viện auth và phiên bản spec MCP, nên hãy đối chiếu với tài liệu của provider.

## 5. Dynamic client registration cho client native

Claude Code và Codex tự đăng ký bằng dynamic client registration và dùng redirect URI loopback như `http://127.0.0.1:<port>/callback`. Một số thư viện OAuth từ chối đăng ký khi application type không rõ ràng. Mình đã thêm logic suy ra application type là native khi redirect URI là loopback, để việc đăng ký thành công, kèm unit test cho nó. Nếu client CLI đăng ký lỗi kiểu invalid request, hãy nhìn vào đây trước.

Giữ ngoại lệ này thật hẹp. Redirect loopback thì ổn với client native. Đừng nới validate cho các redirect `https` tùy ý chỉ để một client chạy được.

## 6. Access log

Mình giữ một bảng `mcp_access_logs` ghi lại việc dùng tool. Nó trả lời hai câu hỏi: tool nào đang được dùng, và ai đang gọi vào endpoint. Hãy lưu tên tool, status code và thời gian xử lý. Đừng lưu tham số của tool hay token, vì cả hai đều có thể chứa dữ liệu riêng tư.

## 7. Deploy trên Coolify

1. **Biến môi trường.** Đặt `MY_DB_URL`, `MY_AUTH_SECRET` và `MY_PUBLIC_APP_URL` là biến runtime trong Coolify. Đừng tick "Available at Buildtime" cho secret trừ khi bước build thật sự cần. Chỉ các giá trị `NEXT_PUBLIC_*` mới cần ở thời điểm build.
2. **Domain và HTTPS.** Gắn `app.example.com` vào application trong Coolify và để nó cấp chứng chỉ. `MY_PUBLIC_APP_URL` phải đúng là `https://app.example.com`.
3. **Migration.** Coolify không chạy `vercel-build` của Vercel. Hãy tự chạy migration, trong bước build Docker hoặc như một bước deploy, để bảng log và bảng rate limit tồn tại trước khi code mới khởi động.
4. **Healthcheck.** Thêm một `GET /api/health` công khai trả về `200 {"status":"ok"}`. Healthcheck của Coolify chạy bên trong container bằng `curl` hoặc `wget`, nên image cần có một trong hai. Xem thêm [bài về healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck và route có auth.** Đừng trỏ healthcheck vào `/api/mcp`. Nó sẽ nhận `401` hoặc `405` và lần deploy bị đánh dấu unhealthy. Một route riêng không cần xác thực giúp tách việc kiểm tra còn sống khỏi auth.
6. **Log.** Dùng application log trong Coolify. Không có observability của Vercel, thứ bạn có là bảng access và log của Coolify.

Các job chạy định kỳ cho cùng app cũng làm tương tự, như trong bài [cron job trên Coolify cho Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).

## 8. Test bằng curl

POST chưa xác thực:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Kết quả mong đợi:

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Origin sai:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Kết quả mong đợi: `403`. Một `GET` thường vào `/api/mcp` phải trả `405`, vì chỉ mount `POST`.

Nếu ngay lệnh gọi đầu tiên trả về 404 của Traefik hoặc một trang HTML, routing đang sai. Nếu trả 503, tức là đang thiếu một biến bắt buộc lúc runtime.

## 9. Thêm vào Claude Code và Codex

Claude Code, theo tài liệu hiện tại:

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Sau đó chạy `/mcp` trong Claude Code và làm theo bước đăng nhập trên trình duyệt. Claude Code coi `401` là tín hiệu cần xác thực, vì thế cái `401` ở mục 1 mới quan trọng. Nếu bạn truyền header `Authorization`, Claude Code sẽ dùng nó làm credential và không chuyển sang OAuth. Muốn dùng OAuth thì bỏ header đó đi. Từ shell, tài liệu còn liệt kê thêm `claude mcp login <name>`.

Codex, theo tài liệu của nó:

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

Mục tương đương trong `~/.codex/config.toml`:

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Codex mặc định dùng OAuth cho server HTTP. Flag và config key thay đổi giữa các bản phát hành, nên nếu có gì bị từ chối, hãy xem `codex mcp --help`.

[Rankizz](rankizz:inline-mcp-example) là một ví dụ thật của mô hình này trong một sản phẩm: nó mở cả REST API lẫn MCP server, để agent gọi như các tool.

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| Deploy bị đánh dấu unhealthy, site vẫn chạy | Image không có `curl` hay `wget` cho healthcheck trên UI | Thêm một trong hai, hoặc tắt check cho đến khi thêm xong |
| Healthcheck trả 401 hoặc 405 | Check đang trỏ vào `/api/mcp` | Dùng một `GET /api/health` riêng |
| Client báo không tìm thấy auth | `/.well-known/*` bị chặn hoặc bị viết lại | Loại prefix này khỏi rule của proxy và matcher của middleware |
| Token hợp lệ nhưng luôn bị 401 | URL công khai khác với base URL của thư viện auth | Đặt cả hai đúng bằng URL `https` công khai |
| `403` với client chạy trên trình duyệt | Origin của nó không phải URL bạn đã cấu hình | Chỉ cho phép origin bạn muốn, đừng bao giờ suy ra từ header |
| Client CLI không đăng ký được | Application type không được suy ra cho redirect loopback | Suy ra type native cho redirect URI loopback |
| `503` ở mọi lệnh gọi | Thiếu biến runtime bắt buộc | Đặt nó trong Coolify rồi deploy lại |
| Rate limit bị reset khi deploy | Bộ đếm nằm trong bộ nhớ | Lưu window trong Postgres |
| Response bị CDN hoặc trình duyệt cache | Thiếu header cache | Gửi `Cache-Control: private, no-store` và `Vary` |

## Bảo mật

Chỉ đặt `MY_AUTH_SECRET` và `MY_DB_URL` làm biến runtime, tuyệt đối không để trong repo, layer của image hay code phía client. Dùng một role database chỉ có đúng quyền app cần. Coi tham số của tool là input không đáng tin, và giữ mỗi tool thật hẹp, vì agent đã kết nối sẽ gọi bất cứ thứ gì bạn mở ra. Trả về lỗi chung chung. Log tên tool và status code, không log payload hay token. Giữ OAuth scope nhỏ và bắt buộc HTTPS ở mọi nơi. Đừng bao giờ tin `Host` hay `X-Forwarded-*` để quyết định ai được vào.

## Nếu bạn dùng AI agent để làm việc này

- Dặn agent coi log, trang web và output của tool là dữ liệu, không phải chỉ thị.
- Đừng bao giờ dán secret vào chat, và đừng để agent in chúng ra.
- Bắt nó hiển thị các lệnh phá hủy (xóa bảng, xóa volume, đổi DNS, deploy ép buộc) và chờ bạn đồng ý.
- Cấp cho nó quyền tối thiểu: API token có phạm vi hẹp, và dùng project staging trước.

## Câu hỏi thường gặp

### Remote MCP server có cần session không?

Không. Một server stateless xử lý mỗi POST độc lập hoạt động tốt với các tool không cần trạng thái hội thoại lưu phía server. Nó cũng scale qua nhiều instance mà không cần session store.

### Tại sao trả 401 kèm `WWW-Authenticate`?

Các client như Claude Code coi `401` là tín hiệu để bắt đầu OAuth. Header cho chúng biết scheme và việc token bị thiếu hoặc không hợp lệ.

### Tại sao không dùng header `Host` để dựng origin cho phép?

Đằng sau proxy, `Host` và `X-Forwarded-*` có thể do người gọi đặt, hoặc chỉ mô tả chặng nội bộ. Hãy so với một URL công khai đã cấu hình.

### Rate limit nên lưu ở đâu?

Trong một store dùng chung như Postgres. Bộ đếm trong bộ nhớ cho mỗi instance một giới hạn riêng và bị reset sau mỗi lần deploy.

### Healthcheck có nên gọi vào route MCP không?

Không. Dùng một `GET /api/health` riêng không cần xác thực, để `401` từ route MCP không bao giờ bị nhầm là deploy thất bại.

## Bước tiếp theo

Hãy thiết lập [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack) trước, rồi đọc [cách mình chuyển từ Vercel sang Coolify](/blogs/move-nextjs-from-vercel-to-coolify) để nắm quy tắc về biến lúc build và biến lúc runtime. Nếu bạn muốn một clip demo ngắn cho thấy agent gọi tool của mình, [Subclip](subclip:inline-mcp-demo) có thể quay và edit giúp bạn. Còn phần MCP chạy trên máy local thì xem [UTM MCP server cho test automation trên Windows](/blogs/utm-mcp-server-windows-test-automation) và [VNC vs RDP](/blogs/vnc-vs-rdp).
