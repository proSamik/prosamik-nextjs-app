---
title: How to Protect Free Tool API Routes in Next.js with Invisible Cloudflare Turnstile (No Captcha)
seoTitle: How to Protect Next.js API Routes with Turnstile
description: Stop scripts from calling your paid Next.js API routes with invisible Cloudflare Turnstile: no captcha, signed-in users skip it, and failures ask for sign-in.
category: Deployment
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api route
keywords: [cloudflare turnstile nextjs, turnstile invisible mode, protect api route from bots, turnstile siteverify nextjs, nextjs public env docker build arg, turnstile error 110200, turnstile error 600010, free tool api abuse, rate limit api route redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip runs free YouTube, TikTok and Instagram download tools on its website, and this is how their API routes are protected.
rankizzBlurb: Rankizz tracks whether your free tool pages rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

If your website has a free tool, its API route is public. Anyone can open the network tab, copy the request and call it from a script. When that route spends money, like a paid download API, scripts spend your quota and real users hit the daily limit.

I fixed this on the free video download tools on Subclip's website with Cloudflare Turnstile in **invisible mode**. The browser gets a single-use token from Cloudflare in the background, sends it in a header, and the API route checks it with Cloudflare before doing any paid work. Visitors see no captcha. Signed-in users skip the check. If the check fails for a real person (ad blockers, privacy tools), they're asked to sign in instead of solving a puzzle.

This guide covers the client code, the server guard, the deploy bug that refused every logged-out visitor for half an hour, how to test it, and how much delay it adds.

![Diagram: the browser asks Cloudflare for a token in the background, then sends POST /api/youtube-video with an x-turnstile-token header. The Next.js API route first rejects cross-site requests, then verifies the token with Cloudflare siteverify. A valid token goes on to the per-IP Redis limits and then the paid provider. An invalid or missing token is allowed only if the visitor is signed in; otherwise the route answers 403 bot_check_failed and the page opens the sign-in modal.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Quick answer

1. Create a Turnstile widget in the Cloudflare dashboard, set it to **Invisible**, and add your production hostnames.
2. Put the site key in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and the secret in `TURNSTILE_SECRET_KEY`. If you build with Docker, declare `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the Dockerfile.
3. In the browser, render the widget off-screen with `render=explicit`, wait for the token, and send it as an `x-turnstile-token` header with each API call.
4. In the API route, before any paid call: reject cross-site requests, POST the token to `https://challenges.cloudflare.com/turnstile/v0/siteverify` with your secret, and check `success` and `hostname`.
5. If the token is missing or invalid, let signed-in users through and return `403 { code: "bot_check_failed" }` to everyone else. The page shows a sign-in modal for that code.
6. Add the Turnstile privacy addendum link to your privacy policy. Cloudflare requires it for invisible mode.

## What I ran this on

| Item | Value |
| --- | --- |
| App | Subclip's website: free YouTube, TikTok, Instagram, Facebook and X video download tools |
| Framework | Next.js 16.3, App Router, route handlers |
| Auth | Better Auth (cookie sessions, plus bearer tokens for the desktop app) |
| Rate limits | Redis |
| Host | Coolify, Dockerfile build |
| Turnstile | Free plan, invisible mode |
| Date | December 2026 |

## Why not a captcha, an API key or a referrer check

- **A visible captcha** stops scripts but adds a step to a tool that should take one click. Free tools live on being fast.
- **An API key in the page** is public the moment the page loads. A script copies it.
- **Checking `Origin` or `Referer`** stops other websites from calling your API from their pages, because browsers set those headers. A script sets them to anything. It's worth doing, but it's not enough.
- **Per-IP rate limits** help, but scrapers rotate through residential proxies. In [the outage I wrote about](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3,651 requests came from 3,144 different IPs.

A Turnstile token can only come out of a real browser that passes Cloudflare's checks. Each one works once and expires after five minutes, so copying one doesn't help a script.

## Step 1: create the widget and the keys

In the Cloudflare dashboard, open Turnstile and add a widget:

- **Hostnames:** your production domains, for example `example.com` and `www.example.com`. Add `localhost` only if you want the real check to work in development.
- **Widget mode:** Invisible.

You get two keys:

| Key | Where it lives | What it does |
| --- | --- | --- |
| Site key | Browser bundle, public | Identifies your widget when the browser asks Cloudflare for a token |
| Secret key | Server only | Lets your server ask Cloudflare whether a token is real |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

For local work without `localhost` on the widget, Cloudflare publishes test keys. The site key `1x00000000000000000000BB` with the secret `1x0000000000000000000000000000000AA` always passes in invisible mode. The response reports the hostname `example.com`.

## Step 2: get a token in the browser

Load Cloudflare's script once, render an invisible widget off-screen, and resolve with the token. Use `left: -10000px` rather than `display: none`, so the challenge iframe can still run.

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

Then a `fetch` wrapper that adds the header:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Get a new token for every request. A token that was already verified fails the second time.

If the check can't run, the request goes out without a token and the server decides. That keeps the client simple and puts the decision in one place.

## Step 3: verify on the server, before any paid work

The guard runs first in each protected route handler. It returns either a response to send back or the access level.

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

`getClientIP`, `isSignedIn` and `enforceIpRateLimits` are your own helpers. Mine read `cf-connecting-ip` or `x-forwarded-for`, call Better Auth's `getSession` with the request headers, and count requests in Redis.

The route handler calls the guard first:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

A few choices worth explaining:

- **The hostname check.** Your site key is public. Someone can put it on their own page and get valid tokens there. Cloudflare reports the hostname each token was made on, so the server rejects tokens from anywhere else.
- **Signed-in users skip the check.** They're already known, and the desktop app calls the same routes with a bearer token and no browser. The session lookup only runs when the token fails, so logged-out traffic doesn't pay for it.
- **No secret means no check.** Local setups and preview deploys without keys keep working. Production must have the secret.
- **A budget for the expensive fallback.** My YouTube tool falls back to a paid provider when the main one fails. Logged-out visitors share a daily budget for it in Redis (80 a day), so even verified traffic can't burn the whole plan.

## Step 4: ask for sign-in instead of a captcha

Some real people fail the invisible check: strict ad blockers, privacy DNS, old browsers. A captcha would be the usual answer. Since signed-in users skip the check, a sign-in modal works better, and it brings in a signed-up user.

In the client, look at the 403 body and fire a browser event:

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

A small component mounted once in the layout listens for the event and opens the existing sign-in modal. After sign-in the user clicks the button again and the request passes on the session.

## The deploy bug: the site key missing from the bundle

After the first deploy, every logged-out download got a 403. The server had the secret. The browser bundle had no site key, so the client never asked for a token, and the server refused every request without one.

`NEXT_PUBLIC_*` variables are written into the JavaScript at **build** time. In a Docker build, a build variable only reaches `next build` if the Dockerfile declares it:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

In Coolify, also tick "Build Variable" on that variable. The secret stays a runtime variable and never goes into the image.

To check a deploy, search the built JavaScript for the key:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

If nothing is found, the build didn't get the key.

![Diagram: the site key is a build variable. Coolify passes it as a Docker build argument, the Dockerfile ARG hands it to next build, and it is written into the browser JavaScript. Without the ARG line the build never sees it, the browser sends no token, and every logged-out request is refused. The secret key is a runtime variable that only the API route reads when it calls siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Testing it

| Test | Expected |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` with no token | `403 bot_check_failed` |
| Same request with an `Origin: https://other-site.com` header | `403 cross_site` |
| Normal browser, logged out, on the tool page | Download works, nothing visible |
| Browser with the Turnstile script blocked | Sign-in modal appears |
| Signed-in user | Works with no token |
| Production access log after the deploy | 200s from real users on Windows, Android and iPhone |

Two error codes you will probably meet:

- **110200, domain not authorized.** The page's hostname isn't on the widget. Common on `localhost`. Add it to the widget or use the test keys.
- **600010, automation detected.** Playwright, Puppeteer and other driven browsers usually fail. That is the point, so test the happy path in a normal browser and check production logs rather than an automated test.

## Does it add delay?

A little, mostly before the request is sent. These are typical figures; I haven't measured them on every device.

| Step | When | Typical cost |
| --- | --- | --- |
| Load Cloudflare's script | First request on the page | 100 to 300 ms |
| Background check that makes the token | Every request | About 0.3 to 1.5 s, slower on weak phones |
| Server calls siteverify | Every logged-out request | About 50 to 150 ms |

Next to a download that takes 5 to 60 seconds, that's hard to notice. The bad case is a visitor whose check never finishes: the client used to wait out a 15-second timeout before sending the request without a token. I saw one of those in the logs, a 12.6-second request that then got the sign-in modal.

I made two changes to hide the delay.

**1. Start the check when the link is pasted.** Visitors paste a link, look at it, then press the button. That gap is usually longer than the check. One listener on the document starts the check as soon as a supported video link lands in any input, so no tool page needs its own code:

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

Rename the Step 2 function to `createBotCheckToken` and put a small cache in front of it. The token is kept as a promise, so a click that comes while the check is still running waits for that check instead of starting a second one:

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

Three details matter here:

- **Tokens are single-use,** so the cache is cleared the moment a request takes the token.
- **A failed prefetch is returned as it is.** Running the same check again on click would only double the wait for a blocked visitor.
- **Loading Cloudflare's script also moves to the paste,** so I didn't need a separate `preconnect` tag. If your tool has no input to watch, `<link rel="preconnect" href="https://challenges.cloudflare.com">` on the tool pages is the simpler option.

**2. Shorten the timeout from 15 to 8 seconds.** A normal check finishes in under 2 seconds, even on slower phones. If it hasn't finished after 8, it almost never will, and the visitor is better off seeing the sign-in modal.

## Privacy policy

Cloudflare's terms require sites using invisible mode to tell visitors. Add Turnstile to the third-party services in your privacy policy and link the [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/) and [Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/).

## What this does not stop

- **A person driving a real browser by hand.** They pass the check. The per-IP limits and the fallback budget cap what one person can use.
- **Signed-in abuse.** Signed-in users skip the check, so keep per-user limits on expensive work.
- **Page scraping.** Turnstile protects the API routes. Content pages need caching to stay cheap, which is [what fixed my outage](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## FAQ

### Is Cloudflare Turnstile free?
Yes, there is a free plan that covers invisible mode. Your site doesn't need to be on Cloudflare's proxy or DNS to use it.

### Do visitors see anything with invisible Turnstile?
No. The widget runs off-screen and returns a token. Visitors only notice if the check fails, and then my site shows a sign-in modal instead of a puzzle.

### Can someone reuse my site key on their own site?
They can render the widget, but siteverify returns the hostname each token was made on. If your server only accepts your own hostnames, those tokens are rejected.

### Why does every request fail with 403 after deploying Turnstile?
Most likely the site key isn't in the browser bundle. `NEXT_PUBLIC_*` variables are set at build time, so a Docker build needs an `ARG` for the key and the hosting panel needs to pass it as a build variable.

### Why does Turnstile fail on localhost?
The widget only issues tokens for the hostnames you added. Add `localhost` to the widget or use Cloudflare's test keys in development. Error 110200 means the domain isn't authorized.

### How long is a Turnstile token valid?
Five minutes, and it can be verified once. Get a new token for each protected request.

## Next steps

- Keep content pages cheap under scraper traffic: [How a scraper took down my Next.js app on Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Why free tools are worth protecting: [Why build free tools even if they don't convert](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Safe deploys for the same app: [Healthchecks for Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Once your free tools are protected, [Rankizz](rankizz:inline-guide-tracking) can track whether their pages rank in Google and get cited in AI search.
