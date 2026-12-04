---
title: How a Scraper Took Down My Next.js App on Coolify (and the One-Line Fix)
seoTitle: Why Next.js Dynamic Routes 503 Under Scraper Traffic
description: A scraper hit uncached Next.js dynamic routes and Coolify served 503s four times in a day. The fix: an empty generateStaticParams for on-demand ISR.
category: Deployment
publishedAt: 2026-12-04T07:05:00+05:30
updatedAt: 2026-12-04T07:05:00+05:30
order: 145
readTime: 11 min
primaryKeyword: nextjs generatestaticparams empty array isr
keywords: [nextjs generatestaticparams empty array, nextjs on-demand isr, nextjs dynamic route not cached, coolify 503 site not available, traefik access log scraper, nextjs high cpu scraper, unstable_cache no-store fetch, residential proxy scraper]
related: [protect-nextjs-api-routes-cloudflare-turnstile, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip is a desktop video editor whose website runs on Next.js and Coolify, and this outage happened on its FAQ pages.
rankizzBlurb: Rankizz tracks whether your pages rank in Google and get cited by AI search, so you notice when cached pages start pulling traffic.
---

In Next.js, a dynamic route like `/faq/[slug]` with no `generateStaticParams` export renders on every request. Nothing is cached. That is fine at normal traffic, and it falls over when a scraper walks every URL in your sitemap. On my 2 vCPU Coolify server it caused four outages in one day: the CPU maxed out, the healthcheck timed out, and Traefik served its "Site not available" 503 page while the container never restarted.

The fix was one export per route:

```ts
export function generateStaticParams() {
  return [];
}
```

An empty array means "build nothing now, but cache each page after its first visit". Every later request is served from the cache until the `revalidate` time runs out. A cached FAQ page went from 0.5 to 1.2 seconds of server CPU per request to about 24 ms.

This post covers how I found the cause in the Traefik access log, why the route was dynamic, the fix, how to check it in the build output, and what I still want to change on the server.

![Diagram: a residential proxy scraper with 3,144 IPs sends about 4 requests per second through Traefik to the Next.js /faq/[slug] route, which is dynamic and renders every request at 0.5 to 1.2 seconds of CPU. The 2 vCPU server hits 100% and the event loop is busy, so /api/health times out three times, Coolify marks the container unhealthy, and Traefik serves the 503 Site not available page with 0 restarts. Fix: cache the page, a cached hit takes about 24 ms.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/scraper-outage-chain-20261204.svg)

## Quick answer

1. If your site 503s with no container restarts, read the proxy access log and add up request time per path. Find which route eats the CPU.
2. Check the build output. A route marked `ƒ (Dynamic)` renders on every request; `●` means it is cached (SSG or ISR).
3. Add `generateStaticParams() { return [] }` to the dynamic segment and set `export const revalidate = <seconds>` on the page or its layout.
4. If the page calls `fetch` with `cache: 'no-store'`, or uses a database client, wrap that call in `unstable_cache` with its own `revalidate`. Otherwise the route stays dynamic.
5. Rebuild, confirm the route now shows `●`, and request a page twice. The second response should have `x-nextjs-cache: HIT`.

## What I ran this on

| Item | Value |
| --- | --- |
| App | The marketing site and web app of Subclip, a desktop video editor |
| Framework | Next.js 16.3, App Router, Dockerfile build, standalone output |
| Host | Coolify, Traefik proxy, one container |
| Server | 2 vCPU, 8 GB RAM VPS |
| Database | Postgres through pgbouncer, on a different provider about 130 ms away |
| Pages involved | `/faq/[slug]`, `/faq/topic/[topic]`, `/blogs/[slug]` and its sub-pages, all under a locale segment |
| Date | December 2026 |

## What the outage looked like

Users got Traefik's plain "Site not available" page with a 503, four times in one day, each for 10 to 30 minutes. In between, the site was fine.

Coolify showed the container as running with 0 restarts. That ruled out a crash. The app process was alive the whole time, it just could not answer.

I had already moved the healthcheck to a cheap `/api/health` route on an earlier incident (the setup is in [the Coolify healthcheck guide](/blogs/coolify-healthcheck-nextjs-docker-railpack)). Even a cheap route fails when the Node event loop is stuck behind CPU work. After three failed checks in a row Coolify marks the container unhealthy, Traefik takes it out of routing, and with only one container there is nothing left to route to. So the 503 comes from Traefik, not from the app.

That points at load, not a bug. The question was what load.

## Finding the cause in the Traefik access log

Coolify's Traefik writes an access log on the host. On my server it is at `/data/coolify/proxy/access.log`, rotated into numbered files. If yours is not there, look at the proxy's configuration in Coolify for the access log path. It may be off by default.

Each line is JSON with the path, status, client address, user agent and `Duration` in nanoseconds. The most useful single question is "which paths used the most request time":

```bash
ssh <your-server>
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | [(.RequestPath | split("/")[1:3] | join("/")), .Duration] | @tsv' \
  | awk -F'\t' '{t[$1]+=$2/1e9; n[$1]++} END {for (p in t) printf "%8.0f s %7d req  %s\n", t[p], n[p], p}' \
  | sort -rn | head -15
```

Replace `example.com` with your domain. The `split` keeps the first two path segments, so locale prefixes and slugs group together. Change it if your URLs have a different shape.

In my log one family stood out: the FAQ pages used about 140,000 seconds of request time, far more than every other path together. Then I looked at who was asking:

```bash
sudo cat /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestPath | test("/faq/")) | ."request_User-Agent"' \
  | sort | uniq -c | sort -rn | head
```

The user agent is only in the log if Traefik is set to keep request headers. If the field is empty, group by `ClientHost` instead to see how spread out the clients are.

| What I saw | Value |
| --- | --- |
| Requests to the FAQ pages in the window | 3,651 |
| Distinct client IPs | 3,144 |
| User agent | The same desktop Chrome on macOS string for almost all of them |
| Referrer | None |
| Rate | About 4 requests per second, steady |
| Networks | Mostly Chinese consumer ISPs (China Telecom AS4134, China Unicom, China Mobile), plus some US cable ISPs |

Almost one IP per request, one fixed user agent, no referrer and consumer ISPs: that is a residential proxy network. You can't block it by IP, because the next request comes from a different home connection. Each request on its own looks like a person.

Four requests per second is not a lot. It only hurt because of what each request cost.

## Why the FAQ pages were not cached

The FAQ pages had no `generateStaticParams`. In the App Router, a dynamic segment without it is rendered at request time, and the page's `revalidate` does nothing for it. The layout above it had `export const revalidate = 900`, so I assumed these pages were cached for 15 minutes. They weren't.

The build output says so if you look. After `next build`, each route has a symbol:

```text
Route (app)
├ ƒ /[siteLocale]/[sitePath]/faq/[slug]
├ ƒ /[siteLocale]/[sitePath]/faq/topic/[topic]
├ ● /[siteLocale]/[sitePath]/pricing
...
ƒ  (Dynamic)  server-rendered on demand
●  (SSG)      prerendered as static HTML (uses generateStaticParams)
```

`ƒ` on a public content page is the warning sign. Each of those renders read the FAQ content, built the page with all its components, and serialised it: 0.5 to 1.2 seconds of CPU. Two vCPUs at about one second per request handle roughly two requests per second. The scraper sent four.

## The fix: an empty generateStaticParams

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

![Diagram: before, every request renders the page at 0.5 to 1.2 seconds of CPU, so about 2 requests per second fill 2 vCPU. After adding generateStaticParams returning an empty array plus revalidate, the first request for a slug renders once and stores it (MISS), and later requests are served from the cached HTML in about 24 ms (HIT), refreshed in the background after revalidate.](https://cdn.prosamik.com/blogs/nextjs-dynamic-routes-503-scraper-coolify/dynamic-vs-on-demand-isr-20261204.svg)

What this does:

- **At build time** nothing is pre-rendered, so the build doesn't get slower. That matters with nine locales and hundreds of FAQ entries.
- **On the first request** for a slug, Next.js renders the page and stores the result.
- **On later requests** the stored page is served. After `revalidate` seconds, the next visitor still gets the stored copy while Next.js re-renders it in the background.
- **New slugs** still work without a redeploy, because `dynamicParams` defaults to `true`. Keep calling `notFound()` for slugs that don't exist.

I added the same export to the four content routes that lacked it: the FAQ entry, the FAQ topic, the blog post and the blog sub-page.

### Why not build every page at deploy time

You can return every slug from `generateStaticParams`. With nine locales and a few hundred entries that is thousands of pages rendered during every deploy, and my builds already run on the same small server. The empty array moves the cost to the first visit of each page, once per revalidate window. Pages nobody visits never cost anything.

If you have a handful of very popular pages, return just those and leave the rest to on-demand caching.

## The other way a route stays dynamic: no-store fetches

Two more pages were dynamic for a different reason. The download page fetched the latest release from an API with `cache: 'no-store'`, and had `export const dynamic = 'force-dynamic'` on top. The deal page read an offer from the database. Either one makes the whole route render per request.

I removed `force-dynamic` and wrapped the data call:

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

`unstable_cache` stores the function's result for five minutes, so the route can be cached and the release info is never more than five minutes old.

One rule still applies: a page that reads `cookies()` or `headers()` is dynamic no matter what you export. Keep user-specific UI in client components that fetch after load, and keep the server render the same for every visitor.

## Checking the fix

First the build output. After the change, the same routes showed `●`:

```text
├ ● /[siteLocale]/[sitePath]/faq/[slug]
├ ● /[siteLocale]/[sitePath]/faq/topic/[topic]
```

Then in production, request one page twice:

```bash
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
curl -s -o /dev/null -D - https://example.com/faq/some-question | grep -i -E 'x-nextjs-cache|cache-control'
```

The first response says `MISS`, the second says `HIT`. In the Traefik log the cached FAQ page took about 24 ms, down from 500 to 1,200 ms.

There have been no more FAQ-driven 503s since. The scraper still comes by, and now it gets cached HTML.

## What I still want to change

The cache fixed the cause. These are the weak points the outage showed me, in the order I would do them.

| Weak point | What I saw | Change |
| --- | --- | --- |
| Builds run on the production server | One deploy pushed the box to 96% CPU and 7.8 of 8 GB RAM for 40 minutes | Add a separate build server in Coolify, or build in CI and pull the image |
| No container limits | The app and the build compete for the same CPU | Set CPU and memory limits on the app in Coolify |
| No edge in front | Every scraper request reaches the server | Put Cloudflare's proxy in front with a rate rule on content paths |
| Database is 130 ms away | Each session lookup costs a round trip | Cache the session in a cookie (Better Auth `cookieCache`), and move the database closer later |
| Healthcheck on one container | One stuck process means a full outage | Run two replicas once the server has room |

If you want to debug a slow build on your own machine first, [this guide](/blogs/debug-failed-coolify-deploy-builds-locally) covers running Coolify's build locally.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Route still shows `ƒ` after adding `generateStaticParams` | The page reads `cookies()`, `headers()` or `searchParams` | Move that logic to a client component |
| Route still `ƒ`, no cookies used | A `no-store` fetch or `force-dynamic` somewhere in the tree | Wrap the data call in `unstable_cache`, remove `force-dynamic` |
| `x-nextjs-cache` header missing | The response was served by a proxy or CDN cache, or the route is dynamic | Check the build output first |
| Pages show old content | `revalidate` is long | Lower it, or call `revalidatePath` from your CMS webhook |
| 503 with 0 restarts | Healthcheck failing under load | Find the expensive route in the access log |

## FAQ

### What does generateStaticParams returning an empty array do?
It tells Next.js to pre-render no pages at build time but still cache each page after its first request. Combined with `revalidate`, that gives you on-demand ISR for every slug.

### Why is my Next.js dynamic route not cached even with revalidate set?
In the App Router, a dynamic segment without `generateStaticParams` renders on every request, so `revalidate` has no effect. Add the export, even with an empty array, and check that the route shows `●` in the build output.

### Why does Coolify show 503 "Site not available" when my container is running?
Traefik returns that page when no healthy container is routed. If the container has not restarted, the healthcheck is probably failing because the app is too busy to answer, often from CPU-heavy requests.

### How do I find which route uses the most CPU on Coolify?
Read Traefik's access log on the host and sum the `Duration` field per path. The path family with the highest total request time is where to look first.

### Can I block a residential proxy scraper by IP?
Not really. Each request comes from a different home connection. Caching makes the requests cheap, and an edge rate limit or bot check is the next layer.

## Next steps

- Protect the API routes that cost money, not only the pages: [Protect Next.js API routes with invisible Cloudflare Turnstile](/blogs/protect-nextjs-api-routes-cloudflare-turnstile).
- Read your app's logs in Coolify: [Next.js logs in Coolify](/blogs/nextjs-logs-in-coolify).
- Make deploys safe: [Healthchecks for Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Once your content pages are cached and fast, [Rankizz](rankizz:inline-guide-tracking) can track whether they rank in Google and get cited in AI search.
