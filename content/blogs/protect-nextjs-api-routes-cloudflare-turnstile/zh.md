---
title: 用隐形 Cloudflare Turnstile 保护 Next.js 免费工具的 API 路由（无需验证码）
seoTitle: 用 Turnstile 保护 Next.js API 路由，无需验证码
description: 用隐形模式的 Cloudflare Turnstile 防止脚本刷爆你的付费 Next.js API 路由：用户看不到验证码，已登录用户直接放行，验证失败则引导登录。
category: 部署
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api 路由
keywords: [cloudflare turnstile nextjs, turnstile 隐形模式, api 路由防机器人, turnstile siteverify nextjs, nextjs 公开环境变量 docker 构建参数, turnstile 错误 110200, turnstile 错误 600010, 免费工具 api 防刷, api 路由限流 redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip 官网提供免费的 YouTube、TikTok 和 Instagram 下载工具，它们的 API 路由就是这样保护的。
rankizzBlurb: Rankizz 可以追踪你的免费工具页面在 Google 的排名，以及有没有被 AI 搜索引用，提供网页应用、REST API 和 MCP 服务器。
---

网站上只要有免费工具，它的 API 路由就是公开的。任何人打开网络面板，复制请求，就能用脚本去调。如果这个路由要花钱（比如付费的下载 API），脚本会耗光你的额度，真正的用户反而撞上每日上限。

我在 Subclip 官网的免费视频下载工具上，用 Cloudflare Turnstile 的**隐形模式**解决了这个问题。浏览器在后台从 Cloudflare 拿到一个一次性令牌，放进请求头发出去；API 路由在做任何付费操作之前，先向 Cloudflare 校验这个令牌。访客看不到任何验证码，已登录用户直接跳过校验。如果真人因为广告拦截器或隐私工具而校验失败，我也不会让他们去解谜题，而是提示登录。

这篇文章会讲客户端代码、服务端守卫、那个让所有未登录访客被拒了半小时的部署 bug、怎么测试，以及它会增加多少延迟。

![示意图：浏览器在后台向 Cloudflare 申请令牌，然后带着 x-turnstile-token 请求头发出 POST /api/youtube-video。Next.js API 路由先拒绝跨站请求，再用 Cloudflare siteverify 校验令牌。令牌有效就继续走按 IP 的 Redis 限流，再调用付费服务商。令牌无效或缺失时，只有已登录的访客才能通过；否则路由返回 403 bot_check_failed，页面弹出登录窗口。](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## 先说结论

1. 在 Cloudflare 控制台创建一个 Turnstile 小组件，模式选 **Invisible**，并添加你的生产环境域名。
2. 站点密钥（site key）放进 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`，私钥（secret）放进 `TURNSTILE_SECRET_KEY`。如果用 Docker 构建，要在 Dockerfile 里声明 `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY`。
3. 浏览器端用 `render=explicit` 在屏幕外渲染小组件，等拿到令牌后，每次调用 API 都通过 `x-turnstile-token` 请求头发送。
4. API 路由里，在任何付费调用之前：先拒绝跨站请求，再把令牌连同私钥 POST 到 `https://challenges.cloudflare.com/turnstile/v0/siteverify`，检查 `success` 和 `hostname`。
5. 令牌缺失或无效时，已登录用户放行，其他人返回 `403 { code: "bot_check_failed" }`。页面收到这个 code 就弹出登录窗口。
6. 在隐私政策里加上 Turnstile 隐私补充条款的链接。隐形模式下，Cloudflare 要求这样做。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 应用 | Subclip 官网：免费的 YouTube、TikTok、Instagram、Facebook 和 X 视频下载工具 |
| 框架 | Next.js 16.3，App Router，route handlers |
| 认证 | Better Auth（Cookie 会话，桌面应用用 bearer 令牌） |
| 限流 | Redis |
| 托管 | Coolify，Dockerfile 构建 |
| Turnstile | 免费版，隐形模式 |
| 日期 | 2026 年 12 月 |

## 为什么不用验证码、API 密钥或 Referer 检查

- **可见的验证码**能挡住脚本，但会给本该一键完成的工具多加一步。免费工具靠的就是快。
- **放在页面里的 API 密钥**，页面一加载就公开了，脚本直接复制。
- **检查 `Origin` 或 `Referer`**能防止别的网站在它们的页面里调用你的 API，因为浏览器会带上这些请求头。但脚本想填什么都行。这个检查值得做，但光靠它不够。
- **按 IP 限流**有帮助，但爬虫会轮换住宅代理。在[我之前写过的那次宕机](/blogs/nextjs-dynamic-routes-503-scraper-coolify)里，3,651 个请求来自 3,144 个不同的 IP。

Turnstile 令牌只能从通过 Cloudflare 检测的真实浏览器里产生。每个令牌只能用一次，5 分钟后过期，所以复制一个令牌对脚本没有用。

## 第 1 步：创建小组件和密钥

在 Cloudflare 控制台打开 Turnstile，添加一个小组件：

- **域名：**填你的生产域名，例如 `example.com` 和 `www.example.com`。只有想在开发环境里跑真实校验时，才需要加 `localhost`。
- **小组件模式：**Invisible。

你会拿到两个密钥：

| 密钥 | 放在哪里 | 作用 |
| --- | --- | --- |
| 站点密钥 | 浏览器代码包，公开 | 浏览器向 Cloudflare 申请令牌时，用来标识你的小组件 |
| 私钥 | 仅服务端 | 让服务端向 Cloudflare 确认令牌是不是真的 |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

如果不想把 `localhost` 加到小组件里，本地开发可以用 Cloudflare 公布的测试密钥。站点密钥 `1x00000000000000000000BB` 搭配私钥 `1x0000000000000000000000000000000AA`，在隐形模式下总是通过。返回的域名是 `example.com`。

## 第 2 步：在浏览器里拿到令牌

只加载一次 Cloudflare 的脚本，在屏幕外渲染一个隐形小组件，拿到令牌后 resolve。要用 `left: -10000px`，不要用 `display: none`，否则验证用的 iframe 没法运行。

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

再写一个加请求头的 `fetch` 封装：

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

每次请求都要重新拿令牌。已经校验过的令牌，第二次会失败。

如果校验跑不起来，请求就不带令牌发出去，由服务端来决定。这样客户端保持简单，决策只集中在一个地方。

## 第 3 步：在服务端校验，先于任何付费操作

守卫在每个受保护的路由处理函数里最先执行。它要么返回一个直接发回去的响应，要么返回访问级别。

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

`getClientIP`、`isSignedIn` 和 `enforceIpRateLimits` 是你自己的工具函数。我的实现是：读取 `cf-connecting-ip` 或 `x-forwarded-for`，用请求头调用 Better Auth 的 `getSession`，再用 Redis 统计请求数。

路由处理函数最先调用守卫：

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

有几个选择值得解释一下：

- **域名检查。**站点密钥是公开的，别人可以把它放到自己的页面上，在那里拿到有效令牌。Cloudflare 会告诉你每个令牌是在哪个域名上生成的，所以服务端会拒绝其他域名的令牌。
- **已登录用户跳过校验。**他们的身份已经确定，而且桌面应用不经过浏览器，是带着 bearer 令牌调用同样的路由。只有令牌校验失败时才会去查会话，所以未登录的流量不用付这笔开销。
- **没配私钥就不校验。**本地环境和没配密钥的预览部署照样能用。生产环境必须配上私钥。
- **给昂贵的兜底方案设预算。**我的 YouTube 工具在主服务商失败时，会退回到一个付费服务商。未登录访客共用 Redis 里的每日兜底预算（每天 80 次），所以即使是通过校验的流量，也烧不光整个套餐。

## 第 4 步：用登录代替验证码

有些真人会通不过隐形校验：严格的广告拦截器、隐私 DNS、老旧的浏览器。常规做法是弹验证码。但既然已登录用户可以跳过校验，弹登录窗口更合适，还能顺便拉来一个注册用户。

在客户端检查 403 的响应体，然后触发一个浏览器事件：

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

在布局里挂一个小组件，监听这个事件，打开现有的登录窗口。登录后用户再点一次按钮，请求就靠会话通过了。

## 部署 bug：站点密钥没进代码包

第一次部署之后，所有未登录用户的下载都返回 403。服务端有私钥，但浏览器代码包里没有站点密钥，客户端根本没去申请令牌，而服务端会拒绝所有不带令牌的请求。

`NEXT_PUBLIC_*` 变量是在**构建**时写进 JavaScript 里的。在 Docker 构建中，构建变量只有在 Dockerfile 里声明了，才会传给 `next build`：

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

在 Coolify 里，还要给这个变量勾选 “Build Variable”。私钥保持为运行时变量，不要打进镜像。

要检查部署是否正确，在构建出来的 JavaScript 里搜这个密钥：

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

如果什么都没搜到，说明构建时没拿到密钥。

![示意图：站点密钥是构建变量。Coolify 把它作为 Docker 构建参数传入，Dockerfile 里的 ARG 把它交给 next build，最后写进浏览器端 JavaScript。没有 ARG 这一行，构建就拿不到它，浏览器不发送令牌，所有未登录请求都会被拒绝。私钥是运行时变量，只有 API 路由在调用 siteverify 时才会读取。](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## 怎么测试

| 测试 | 预期结果 |
| --- | --- |
| 不带令牌执行 `curl -X POST https://example.com/api/youtube-video` | `403 bot_check_failed` |
| 同一请求加上 `Origin: https://other-site.com` 请求头 | `403 cross_site` |
| 普通浏览器，未登录，打开工具页面 | 下载正常，页面上没有任何提示 |
| 屏蔽了 Turnstile 脚本的浏览器 | 弹出登录窗口 |
| 已登录用户 | 不带令牌也能用 |
| 部署后的生产访问日志 | 来自 Windows、Android 和 iPhone 真实用户的 200 |

你很可能会碰到两个错误码：

- **110200，domain not authorized。**页面的域名不在小组件的域名列表里，在 `localhost` 上很常见。把它加到小组件里，或者改用测试密钥。
- **600010，automation detected。**Playwright、Puppeteer 之类被程序驱动的浏览器通常会失败。这正是目的，所以正常流程要在普通浏览器里测试，并看生产日志，不要用自动化测试。

## 会增加延迟吗？

会有一点，主要在请求发出之前。下面是典型数值，我没有在所有设备上测过。

| 步骤 | 何时发生 | 典型耗时 |
| --- | --- | --- |
| 加载 Cloudflare 脚本 | 页面上的第一次请求 | 100 到 300 ms |
| 后台校验并生成令牌 | 每次请求 | 约 0.3 到 1.5 秒，性能弱的手机会更慢 |
| 服务端调用 siteverify | 每个未登录请求 | 约 50 到 150 ms |

和耗时 5 到 60 秒的下载相比，这几乎感觉不到。最糟的情况是校验永远跑不完的访客：以前客户端要等满 15 秒的超时，才会不带令牌发出请求。我在日志里看到过一次，一个请求用了 12.6 秒，然后弹出了登录窗口。

我做了两处改动来掩盖这段延迟。

**1. 粘贴链接时就开始校验。**访客会先粘贴链接，看一眼，再点按钮。这段间隔通常比校验本身还长。我在 document 上放了一个监听器：只要任何输入框里出现受支持的视频链接，就立刻开始校验，所以每个工具页面都不用单独写代码：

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

把第 2 步的函数改名为 `createBotCheckToken`，在它前面加一个小缓存。令牌以 Promise 的形式保存，所以校验还在进行时发生的点击，会等待这次校验，而不是再启动第二次：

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

这里有三个细节：

- **令牌只能用一次，**所以请求一取走令牌，缓存就清空。
- **预取失败的结果原样返回。**点击时再跑一遍同样的校验，只会让被拦截的访客多等一倍时间。
- **加载 Cloudflare 脚本也挪到了粘贴那一刻，**所以我不需要再单独加 `preconnect` 标签。如果你的工具没有可监听的输入框，在工具页面里加一个 `<link rel="preconnect" href="https://challenges.cloudflare.com">` 更简单。

**2. 把超时从 15 秒缩短到 8 秒。**正常的校验，即使在较慢的手机上也不到 2 秒。如果 8 秒还没完成，基本就不会完成了，这时让访客看到登录窗口更好。

## 隐私政策

Cloudflare 的条款要求使用隐形模式的网站告知访客。请把 Turnstile 加到隐私政策的第三方服务里，并附上 [Cloudflare Turnstile 隐私补充条款](https://www.cloudflare.com/turnstile-privacy-policy/)和 [Cloudflare 隐私政策](https://www.cloudflare.com/privacypolicy/)的链接。

## 它挡不住什么

- **真人手动操作真实浏览器。**他们能通过校验。按 IP 的限流和兜底预算，会限制一个人能用多少。
- **已登录用户的滥用。**已登录用户会跳过校验，所以昂贵的操作要加按用户的限流。
- **页面抓取。**Turnstile 保护的是 API 路由。内容页面要靠缓存来保持低成本，[这也是我解决那次宕机的办法](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。

## 常见问题

### Cloudflare Turnstile 免费吗？
免费，有覆盖隐形模式的免费版。你的网站不需要接入 Cloudflare 的代理或 DNS 也能用。

### 用了隐形 Turnstile，访客能看到什么吗？
看不到。小组件在屏幕外运行，返回一个令牌。只有校验失败时访客才会察觉，而我的网站会弹出登录窗口，不会让人解谜题。

### 别人能把我的站点密钥用到他们自己的网站上吗？
他们可以渲染小组件，但 siteverify 会返回每个令牌生成时所在的域名。只要你的服务端只接受自己的域名，这些令牌就会被拒绝。

### 部署 Turnstile 后，为什么每个请求都返回 403？
多半是站点密钥没进浏览器代码包。`NEXT_PUBLIC_*` 变量是在构建时确定的，所以 Docker 构建需要为这个密钥声明 `ARG`，托管面板里也要把它作为构建变量传入。

### 为什么 Turnstile 在 localhost 上失败？
小组件只会为你添加过的域名签发令牌。把 `localhost` 加到小组件里，或者开发时用 Cloudflare 的测试密钥。错误 110200 表示域名未获授权。

### Turnstile 令牌的有效期是多久？
5 分钟，而且只能校验一次。每个受保护的请求都要重新拿一个令牌。

## 下一步

- 在爬虫流量下保持内容页面低成本：[爬虫是怎么搞垮我在 Coolify 上的 Next.js 应用的](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。
- 为什么免费工具值得保护：[为什么即使不转化，也要做免费工具](/blogs/why-build-free-tools-even-if-they-dont-convert)。
- 同一个应用的安全部署：[Coolify 里 Next.js 的健康检查](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

等你的免费工具保护好之后，可以用 [Rankizz](rankizz:inline-guide-tracking) 追踪它们的页面在 Google 的排名，以及有没有被 AI 搜索引用。
