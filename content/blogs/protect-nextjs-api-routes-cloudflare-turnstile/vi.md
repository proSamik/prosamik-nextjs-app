---
title: Cách bảo vệ API route của tool miễn phí trong Next.js bằng Cloudflare Turnstile ẩn (không captcha)
seoTitle: Bảo vệ API route Next.js bằng Turnstile
description: Chặn script gọi API route Next.js tốn tiền bằng Cloudflare Turnstile chế độ ẩn: không captcha, người đã đăng nhập được bỏ qua, lỗi thì yêu cầu đăng nhập.
category: Triển khai
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api route
keywords: [cloudflare turnstile nextjs, turnstile invisible mode, chặn bot gọi api route, turnstile siteverify nextjs, nextjs public env docker build arg, turnstile lỗi 110200, turnstile lỗi 600010, chống lạm dụng api tool miễn phí, rate limit api route redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip có các tool tải video YouTube, TikTok và Instagram miễn phí trên website, và đây là cách bảo vệ API route của chúng.
rankizzBlurb: Rankizz theo dõi xem các trang tool miễn phí của bạn có lên top Google và được AI search trích dẫn hay không, có web app, REST API và MCP server.
---

Nếu website của bạn có một tool miễn phí thì API route của nó là công khai. Ai cũng mở được tab Network, copy request rồi gọi từ script. Khi route đó tốn tiền, ví dụ một API tải video trả phí, script sẽ ngốn hết quota của bạn và người dùng thật thì đụng giới hạn mỗi ngày.

Mình đã xử lý chuyện này cho các tool tải video miễn phí trên website của Subclip bằng Cloudflare Turnstile ở **chế độ ẩn (invisible)**. Trình duyệt tự lấy một token dùng một lần từ Cloudflare ở chế độ nền, gửi nó trong một header, và API route nhờ Cloudflare xác minh token trước khi làm bất cứ việc nào tốn tiền. Khách không thấy captcha nào. Người đã đăng nhập thì bỏ qua bước kiểm tra. Nếu người thật bị lỗi kiểm tra (do trình chặn quảng cáo, công cụ bảo mật riêng tư), mình yêu cầu họ đăng nhập thay vì bắt giải câu đố.

Bài này đi qua code phía client, lớp bảo vệ phía server, con bug khi deploy khiến mọi khách chưa đăng nhập bị từ chối suốt nửa tiếng, cách test và việc nó làm chậm thêm bao nhiêu.

![Sơ đồ: trình duyệt xin Cloudflare một token ở chế độ nền, rồi gửi POST /api/youtube-video kèm header x-turnstile-token. API route Next.js trước hết từ chối các request cross-site, rồi xác minh token qua Cloudflare siteverify. Token hợp lệ đi tiếp tới giới hạn theo IP trong Redis rồi tới nhà cung cấp trả phí. Token sai hoặc thiếu chỉ được chấp nhận nếu khách đã đăng nhập; nếu không, route trả 403 bot_check_failed và trang mở modal đăng nhập.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Trả lời nhanh

1. Tạo một widget Turnstile trong dashboard Cloudflare, đặt chế độ **Invisible** và thêm các hostname production của bạn.
2. Đặt site key vào `NEXT_PUBLIC_TURNSTILE_SITE_KEY` và secret vào `TURNSTILE_SECRET_KEY`. Nếu build bằng Docker, khai báo `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` trong Dockerfile.
3. Ở trình duyệt, render widget ngoài màn hình với `render=explicit`, chờ token rồi gửi nó dưới dạng header `x-turnstile-token` trong mỗi lần gọi API.
4. Ở API route, trước mọi lệnh gọi tốn tiền: từ chối request cross-site, POST token tới `https://challenges.cloudflare.com/turnstile/v0/siteverify` cùng secret của bạn, rồi kiểm tra `success` và `hostname`.
5. Nếu token thiếu hoặc không hợp lệ, cho người đã đăng nhập đi qua và trả `403 { code: "bot_check_failed" }` cho mọi người còn lại. Với code này, trang hiện modal đăng nhập.
6. Thêm link Turnstile Privacy Addendum vào chính sách quyền riêng tư. Cloudflare yêu cầu điều này với chế độ invisible.

## Mình chạy thử trên gì

| Mục | Giá trị |
| --- | --- |
| App | Website của Subclip: các tool tải video YouTube, TikTok, Instagram, Facebook và X miễn phí |
| Framework | Next.js 16.3, App Router, route handler |
| Auth | Better Auth (session bằng cookie, thêm bearer token cho app desktop) |
| Rate limit | Redis |
| Hosting | Coolify, build bằng Dockerfile |
| Turnstile | Gói miễn phí, chế độ invisible |
| Thời điểm | Tháng 12/2026 |

## Vì sao không dùng captcha, API key hay kiểm tra referrer

- **Captcha hiện ra** chặn được script nhưng thêm một bước vào tool lẽ ra chỉ cần một cú click. Tool miễn phí sống nhờ nhanh.
- **API key nằm trong trang** là công khai ngay khi trang tải xong. Script chỉ việc copy.
- **Kiểm tra `Origin` hoặc `Referer`** ngăn website khác gọi API của bạn từ trang của họ, vì trình duyệt tự đặt các header này. Script thì đặt thành gì cũng được. Nên làm, nhưng chưa đủ.
- **Giới hạn theo IP** có ích, nhưng scraper xoay vòng qua proxy dân cư. Trong [sự cố mình từng viết](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3.651 request đến từ 3.144 IP khác nhau.

Token Turnstile chỉ ra được từ một trình duyệt thật vượt qua các bước kiểm tra của Cloudflare. Mỗi token chỉ dùng được một lần và hết hạn sau năm phút, nên copy một token cũng chẳng giúp ích gì cho script.

## Bước 1: tạo widget và key

Trong dashboard Cloudflare, mở Turnstile và thêm một widget:

- **Hostname:** các domain production của bạn, ví dụ `example.com` và `www.example.com`. Chỉ thêm `localhost` nếu bạn muốn bước kiểm tra thật chạy được cả khi phát triển.
- **Chế độ widget:** Invisible.

Bạn sẽ nhận được hai key:

| Key | Nằm ở đâu | Dùng để làm gì |
| --- | --- | --- |
| Site key | Bundle ở trình duyệt, công khai | Nhận diện widget của bạn khi trình duyệt xin Cloudflare một token |
| Secret key | Chỉ ở server | Cho server hỏi Cloudflare xem một token có thật hay không |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Khi làm local mà widget không có `localhost`, Cloudflare có sẵn các test key. Site key `1x00000000000000000000BB` cùng secret `1x0000000000000000000000000000000AA` luôn pass ở chế độ invisible. Phản hồi báo hostname là `example.com`.

## Bước 2: lấy token ở trình duyệt

Tải script của Cloudflare một lần, render một widget ẩn ngoài màn hình và resolve bằng token. Dùng `left: -10000px` thay vì `display: none` để iframe thử thách vẫn chạy được.

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

Rồi một wrapper cho `fetch` để thêm header:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Hãy lấy token mới cho mỗi request. Token đã được xác minh rồi thì lần thứ hai sẽ fail.

Nếu bước kiểm tra không chạy được, request vẫn đi mà không có token và để server quyết định. Cách này giữ client đơn giản và dồn quyết định về một chỗ.

## Bước 3: xác minh ở server, trước mọi việc tốn tiền

Lớp bảo vệ chạy đầu tiên trong mỗi route handler cần bảo vệ. Nó trả về hoặc một response để gửi đi luôn, hoặc mức truy cập.

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`, `isSignedIn` và `enforceIpRateLimits` là các helper của riêng bạn. Của mình đọc `cf-connecting-ip` hoặc `x-forwarded-for`, gọi `getSession` của Better Auth với header của request, và đếm request trong Redis.

Route handler gọi lớp bảo vệ này trước:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Vài lựa chọn đáng giải thích:

- **Kiểm tra hostname.** Site key của bạn là công khai. Ai đó có thể gắn nó lên trang của họ và lấy được token hợp lệ ở đó. Cloudflare báo hostname nơi mỗi token được tạo, nên server từ chối token đến từ bất kỳ đâu khác.
- **Người đã đăng nhập bỏ qua bước kiểm tra.** Họ đã được biết rõ, và app desktop gọi cùng các route này bằng bearer token, không có trình duyệt. Việc tra session chỉ chạy khi token fail, nên lưu lượng chưa đăng nhập không phải trả giá cho nó.
- **Không có secret thì không kiểm tra.** Môi trường local và các bản preview deploy không có key vẫn chạy bình thường. Production bắt buộc phải có secret.
- **Ngân sách cho đường dự phòng đắt tiền.** Tool YouTube của mình chuyển sang nhà cung cấp trả phí khi đường chính thất bại. Khách chưa đăng nhập dùng chung một ngân sách theo ngày cho nó trong Redis (80 lượt mỗi ngày), nên ngay cả lưu lượng đã xác minh cũng không đốt hết cả gói.

## Bước 4: yêu cầu đăng nhập thay vì captcha

Một số người thật không qua được bước kiểm tra ẩn: trình chặn quảng cáo khắt khe, DNS riêng tư, trình duyệt cũ. Thường người ta sẽ dùng captcha. Nhưng vì người đã đăng nhập được bỏ qua kiểm tra, một modal đăng nhập hiệu quả hơn, và bạn còn có thêm một người dùng đã đăng ký.

Ở client, xem body của response 403 rồi bắn một event của trình duyệt:

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

Một component nhỏ gắn một lần trong layout sẽ lắng nghe event này và mở modal đăng nhập có sẵn. Sau khi đăng nhập, người dùng bấm lại nút và request đi qua bằng session.

## Bug khi deploy: site key không có trong bundle

Sau lần deploy đầu tiên, mọi lượt tải của khách chưa đăng nhập đều nhận 403. Server có secret. Nhưng bundle ở trình duyệt không có site key, nên client không bao giờ xin token, và server từ chối mọi request không có token.

Các biến `NEXT_PUBLIC_*` được ghi vào JavaScript ở thời điểm **build**. Với Docker build, một biến build chỉ đến được `next build` nếu Dockerfile khai báo nó:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

Trong Coolify, hãy tick thêm "Build Variable" cho biến đó. Secret vẫn là biến runtime và không bao giờ vào image.

Để kiểm tra một lần deploy, tìm key trong JavaScript đã build:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Nếu không tìm thấy gì, nghĩa là build không nhận được key.

![Sơ đồ: site key là biến lúc build. Coolify truyền nó như một build argument của Docker, ARG trong Dockerfile đưa nó cho next build, và nó được ghi vào JavaScript ở trình duyệt. Thiếu dòng ARG thì build không bao giờ thấy nó, trình duyệt không gửi token, và mọi request của khách chưa đăng nhập đều bị từ chối. Secret key là biến runtime mà chỉ API route đọc khi gọi siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Cách test

| Test | Kết quả mong đợi |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` không có token | `403 bot_check_failed` |
| Cùng request đó với header `Origin: https://other-site.com` | `403 cross_site` |
| Trình duyệt bình thường, chưa đăng nhập, ở trang tool | Tải được, không thấy gì hiện ra |
| Trình duyệt chặn script Turnstile | Modal đăng nhập hiện ra |
| Người dùng đã đăng nhập | Chạy được mà không cần token |
| Access log production sau khi deploy | Các response 200 từ người dùng thật trên Windows, Android và iPhone |

Hai mã lỗi nhiều khả năng bạn sẽ gặp:

- **110200, domain chưa được ủy quyền.** Hostname của trang không có trong widget. Hay gặp ở `localhost`. Thêm nó vào widget hoặc dùng test key.
- **600010, phát hiện tự động hóa.** Playwright, Puppeteer và các trình duyệt bị điều khiển khác thường fail. Đó chính là mục đích, nên hãy test luồng thành công trong trình duyệt bình thường và xem log production thay vì dùng test tự động.

## Nó có làm chậm không?

Chậm một chút, chủ yếu trước khi request được gửi. Đây là các số điển hình, mình chưa đo trên mọi thiết bị.

| Bước | Khi nào | Chi phí điển hình |
| --- | --- | --- |
| Tải script của Cloudflare | Request đầu tiên trên trang | 100 đến 300 ms |
| Kiểm tra nền tạo ra token | Mỗi request | Khoảng 0,3 đến 1,5 s, chậm hơn trên điện thoại yếu |
| Server gọi siteverify | Mỗi request chưa đăng nhập | Khoảng 50 đến 150 ms |

So với một lượt tải mất 5 đến 60 giây thì khó mà nhận ra. Trường hợp xấu là khách mà bước kiểm tra không bao giờ xong: trước đây client chờ hết timeout 15 giây rồi mới gửi request không kèm token. Mình thấy một ca như vậy trong log, một request kéo dài 12,6 giây rồi mới nhận được modal đăng nhập.

Mình đã thay đổi hai chỗ để giấu độ trễ này.

**1. Bắt đầu kiểm tra ngay khi dán link.** Khách dán link, nhìn nó, rồi mới bấm nút. Khoảng nghỉ đó thường dài hơn bước kiểm tra. Một listener trên document sẽ bắt đầu kiểm tra ngay khi một link video được hỗ trợ xuất hiện trong bất kỳ ô nhập nào, nên không trang tool nào cần code riêng:

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

Đổi tên hàm ở Bước 2 thành `createBotCheckToken` rồi đặt một cache nhỏ phía trước. Token được giữ dưới dạng promise, nên một cú click đến khi bước kiểm tra còn đang chạy sẽ chờ chính bước đó thay vì bắt đầu cái thứ hai:

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

Có ba chi tiết đáng chú ý:

- **Token chỉ dùng một lần,** nên cache bị xóa ngay khi một request lấy token đi.
- **Prefetch thất bại thì trả về nguyên như vậy.** Chạy lại cùng bước kiểm tra khi click chỉ làm thời gian chờ của khách bị chặn tăng gấp đôi.
- **Việc tải script của Cloudflare cũng chuyển sang lúc dán link,** nên mình không cần thêm thẻ `preconnect`. Nếu tool của bạn không có ô nhập nào để theo dõi, `<link rel="preconnect" href="https://challenges.cloudflare.com">` trên các trang tool là lựa chọn đơn giản hơn.

**2. Giảm timeout từ 15 xuống 8 giây.** Một lần kiểm tra bình thường xong trong chưa đầy 2 giây, kể cả trên điện thoại chậm. Nếu sau 8 giây vẫn chưa xong thì gần như sẽ không bao giờ xong, và khách thấy modal đăng nhập sẽ tốt hơn.

## Chính sách quyền riêng tư

Điều khoản của Cloudflare yêu cầu các site dùng chế độ invisible phải thông báo cho khách. Hãy thêm Turnstile vào danh sách dịch vụ bên thứ ba trong chính sách quyền riêng tư và dẫn link tới [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/) và [chính sách quyền riêng tư của Cloudflare](https://www.cloudflare.com/privacypolicy/).

## Những gì cách này không chặn được

- **Một người tự tay điều khiển trình duyệt thật.** Họ vượt qua bước kiểm tra. Giới hạn theo IP và ngân sách dự phòng sẽ chặn trần mức một người có thể dùng.
- **Lạm dụng từ người đã đăng nhập.** Người đã đăng nhập bỏ qua kiểm tra, nên hãy giữ giới hạn theo từng người dùng cho các việc tốn tiền.
- **Scrape trang.** Turnstile bảo vệ các API route. Trang nội dung cần cache để rẻ, và [chính cache đã sửa sự cố của mình](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Câu hỏi thường gặp

### Cloudflare Turnstile có miễn phí không?
Có, có gói miễn phí bao gồm chế độ invisible. Website của bạn không cần chạy qua proxy hay DNS của Cloudflare để dùng nó.

### Khách có thấy gì khi dùng Turnstile invisible không?
Không. Widget chạy ngoài màn hình và trả về một token. Khách chỉ nhận ra khi bước kiểm tra thất bại, và khi đó site của mình hiện modal đăng nhập thay vì một câu đố.

### Người khác có dùng lại site key của mình trên site của họ được không?
Họ render được widget, nhưng siteverify trả về hostname nơi mỗi token được tạo. Nếu server của bạn chỉ chấp nhận hostname của chính bạn thì các token đó bị từ chối.

### Vì sao mọi request đều bị 403 sau khi deploy Turnstile?
Nhiều khả năng site key không có trong bundle ở trình duyệt. Các biến `NEXT_PUBLIC_*` được đặt lúc build, nên Docker build cần một `ARG` cho key và bảng điều khiển hosting phải truyền nó dưới dạng biến build.

### Vì sao Turnstile fail trên localhost?
Widget chỉ cấp token cho những hostname bạn đã thêm. Hãy thêm `localhost` vào widget hoặc dùng test key của Cloudflare khi phát triển. Lỗi 110200 nghĩa là domain chưa được ủy quyền.

### Token Turnstile có hiệu lực bao lâu?
Năm phút, và chỉ xác minh được một lần. Hãy lấy token mới cho mỗi request cần bảo vệ.

## Bước tiếp theo

- Giữ trang nội dung rẻ khi có lưu lượng scraper: [Scraper đã làm sập app Next.js của mình trên Coolify như thế nào](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Vì sao nên bảo vệ tool miễn phí: [Vì sao nên làm tool miễn phí dù chúng không chuyển đổi](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Deploy an toàn cho cùng app đó: [Healthcheck cho Next.js trong Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Khi các tool miễn phí đã được bảo vệ, [Rankizz](rankizz:inline-guide-tracking) có thể theo dõi xem các trang của chúng có lên top Google và được AI search trích dẫn hay không.
