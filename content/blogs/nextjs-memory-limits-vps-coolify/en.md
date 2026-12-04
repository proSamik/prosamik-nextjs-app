---
title: How to Set Memory Limits for a Next.js App on a VPS (Node Heap, Build Workers and Coolify)
seoTitle: How to Set Memory Limits for Next.js on a VPS
description: Cap Next.js build workers, the Node heap and the container on a small VPS, then move heavy work to build time. Real numbers from a 4,800-page build.
category: Deployment
publishedAt: 2026-12-04T17:34:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 149
readTime: 11 min
primaryKeyword: nextjs memory limit vps
keywords: [nextjs memory limit, max-old-space-size nextjs, next build out of memory, nextjs build workers experimental cpus, node_options coolify, coolify memory limit, nextjs vps memory usage, nextjs ssg memory]
related: [nextjs-heap-out-of-memory-coolify-watchdog, nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip's website runs on Next.js and Coolify too, so these memory limits came from keeping real production sites up on one VPS.
rankizzBlurb: Rankizz tracks whether your pages rank in Google and get cited by AI search, which tells you if a memory fix also fixed slow pages for real visitors.
---

A Next.js app on a small VPS uses memory in two places: during `next build`, and while the server runs. You set a limit for each one separately. The build needs a cap on its worker count. The running server needs a cap on the Node heap and, as a safety net, on the container. Then you move the heavy work (images, database reads) out of the request path, so the server has little left to do.

I did this for this site after translating it into 10 languages. The build went from about 2,400 to about 4,800 prerendered pages and images, on the same 8 GB server that runs my other apps and builds them. This guide shows the settings I used and the numbers before and after, so you can do the same for your app.

![Diagram: build time on the left. next build starts one main process and N static generation workers, each holding about 1 GB. With 7 workers the build peaked at 5.9 GB; with experimental.cpus set to 2 it peaked at 2.9 GB. Runtime on the right. The Node heap is capped with NODE_OPTIONS=--max-old-space-size=384 as a runtime-only variable, the container gets a memory limit as a safety net, prerendered pages and share images are served from disk, and database reads are cached with unstable_cache and refreshed by a cron. Result: memory flat at about 550 MB under load, 0 errors.](https://cdn.prosamik.com/blogs/nextjs-memory-limits-vps-coolify/nextjs-memory-build-vs-runtime-20261204.svg)

## Quick answer

1. **Build:** add `experimental: { cpus: 2 }` to `next.config.ts`. Each static generation worker holds about 1 GB, so this caps the build at about 3 GB.
2. **Runtime heap:** set `NODE_OPTIONS=--max-old-space-size=384` (or a value that fits your server) as a runtime-only variable. In Coolify, untick "Available at Buildtime" so the build isn't capped too.
3. **Container:** set a memory limit in Coolify about 400 MB above the heap cap, so a runaway process gets restarted instead of starving your other apps.
4. **Move work to build time:** prerender every page and every `opengraph-image` with `generateStaticParams`, so the server reads files instead of rendering them.
5. **Cache database reads** on dynamic pages with `unstable_cache` and refresh them with `revalidateTag` from a cron.
6. **Check it:** read the route table in the build log, then load-test every URL in your sitemap while watching memory.

## What I ran this on

| Item | Value |
| --- | --- |
| App | This site: a blog with about 130 posts in 10 languages, plus project and journey pages |
| Framework | Next.js 16.4, App Router, `next start` |
| Pages | About 4,800 prerendered pages and images after translation (about 2,400 before) |
| Host | Coolify with the Railpack build pack, building on the same server it deploys to |
| Server | 8 GB RAM VPS that also runs other apps and their builds |
| Test machine | An 8-core Mac for the builds and load tests, with Coolify's server metrics for the VPS |
| Date | December 2026 |

## Why memory spikes on a small VPS

The server metrics told the story. Most of the day the VPS sat at about 5.5 GB of 8.3 GB. During deploys it climbed to 7.9 GB, a few hundred megabytes from the kernel's out-of-memory killer, which would pick a process to kill, possibly a database.

The spikes lined up with deploys, not with traffic. Coolify builds the image on the server you deploy to, so `next build` competes with everything already running. Adding thousands of translated pages made each build heavier, which is exactly when a small server falls over.

There's a second, slower risk at runtime. Anything the server renders on demand (images, uncached pages, database-heavy pages) costs CPU and memory per request. A crawler that discovers 2,000 new URLs at once turns that into a spike. I covered what that looks like in [how a scraper took down my Next.js app on Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Step 1: Measure before you change anything

Measure build memory and runtime memory separately. You want a number for each, and the same command to rerun after every change.

For the build, sample the memory of every Node process from your project while `next build` runs. This script prints the peak for the whole process tree and for the largest single process:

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

Also read the build log. Two lines matter:

```text
Generating static pages using 7 workers (4772/4772) in 101s
├ ● /[locale]/blogs/[slug]/opengraph-image
```

The first tells you how many workers ran. In the route table, `○` and `●` routes are files on disk. `ƒ` routes are rendered on every request. A route with no symbol and no paths listed under it isn't prerendered at all, so the server renders it on the first request.

For runtime, run `next start` and use `ps -o rss= -p <pid>` while you load-test (Step 6). On the VPS itself, `docker stats` shows the container.

My starting numbers:

| What | Before |
| --- | --- |
| Build peak, 7 workers, before translating images | 4.6 GB |
| Build peak, 7 workers, with all images prerendered | 5.9 GB |
| Largest single build process | 1.1 to 1.3 GB |
| Server memory under load, no heap cap | 500 to 720 MB |

## Step 2: Cap the build workers

`next build` generates static pages in parallel worker processes. By default it starts one fewer than the number of CPU cores. Each worker loads your whole app and its data, so on my build each one held about 1 GB. Seven workers plus the main process is how a build reaches 6 GB.

Cap the count in `next.config.ts`:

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

The build log should now say `Generating static pages using 2 workers`.

| Workers | Build peak | Static generation time |
| --- | --- | --- |
| 7 (default on 8 cores) | 5.9 GB | 101 s |
| 2 | 2.9 GB | 2.7 min |

A one-minute slower build was worth halving peak memory. On a 2-vCPU server, the default is already 1 worker, so this setting matters most when you build on a bigger machine than you'd like, or when other apps build on the same server.

If the build still runs out of memory with 2 workers, look at what each page loads at build time. A page that reads every blog post to render one of them multiplies memory by the number of workers.

## Step 3: Cap the Node heap at runtime

Node sets its heap limit from the machine's memory, so on a big server a Next.js process can grow to several gigabytes before garbage collection gets serious. That's fine on a dedicated box and bad on a shared one. Set the limit yourself:

```bash
NODE_OPTIONS=--max-old-space-size=384
```

`--max-old-space-size` is in megabytes and only covers the JavaScript heap. Buffers, compiled code and native modules live outside it, so the process uses more than the number you set. On my app, a 384 MB heap meant 530 to 580 MB for the whole process under load.

I load-tested the same build both ways:

| Setting | Memory under load | Median response | Errors |
| --- | --- | --- | --- |
| No heap cap | Steady at 700 to 720 MB | 22 ms | 0 |
| `--max-old-space-size=384` | Steady at 530 to 580 MB | 24 ms | 0 |

The cap costs nothing in speed when the app's real working set fits. If you set it too low, garbage collection runs constantly and responses slow down long before anything crashes. Start at about twice the heap you measure after a load test, then lower it.

**In Coolify, set it as a runtime variable only.** Open the app, go to Environment Variables, add `NODE_OPTIONS`, and untick "Available at Buildtime". If the build sees it, `next build` runs with a 384 MB heap too and fails with `JavaScript heap out of memory`.

## Step 4: Set a container memory limit as a safety net

The heap cap stops normal growth. A container limit stops everything else: a native memory leak, a dependency that ignores the heap, a runaway child process. Without one, the app can take memory from your database and your other apps.

In Coolify, open the app's resource limits and set the maximum memory (it's `0`, meaning no limit, by default). Leave room above the heap cap:

| Heap cap | Container limit |
| --- | --- |
| 384 MB | 800 MB to 1 GB |
| 768 MB | 1.2 to 1.5 GB |
| 1536 MB | 2 to 2.5 GB |

When the container hits the limit, the kernel kills it and Docker restarts it. That's a few seconds of downtime instead of a server that grinds to a halt. Check it after a deploy with `docker stats`.

The limit applies to the running app container, not to the image build, which Coolify runs separately. That's why the build needs its own cap from Step 2. To see it on your server, watch `docker stats` during a deploy and note which container's memory climbs.

## Step 5: Move heavy work to build time

The cheapest request is a file read. Every page you prerender is memory and CPU your server never spends, so after capping memory, make sure the server doesn't need much.

**Prerender every page.** Dynamic routes need `generateStaticParams`. With `dynamicParams = false`, a URL that isn't in the list returns 404 instead of rendering on demand, so a crawler can't make your server render pages you never built.

**Prerender social images too.** This was the one I missed. My translated posts lived under `app/[locale]/blogs/[slug]/`, and their `opengraph-image.tsx` returned only the slug:

```ts
// Before: the image route never got the locale, so nothing was prerendered
export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}
```

The build log listed the route without any paths under it. All 2,340 translated share images were rendered on the first request, each one a full `next/og` render with font downloads for Japanese, Chinese, Korean, Russian and Vietnamese text. Returning both params fixed it:

```ts
// After: every locale and slug pair is built ahead of time
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}
```

The images now come back as files in 3 to 10 ms. The cost moved to the build: about 1.3 GB more peak memory with 7 workers, which Step 2 then took back.

**Cache database reads on dynamic pages.** My `/consistency` pages run three Postgres queries each and are rendered on every request (`ƒ`), now in 10 languages. The data only changes when a cron syncs it, so I wrapped the reads in `unstable_cache` and let the cron clear the cache:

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

Response time went from 1 to 8 seconds to 6 to 20 ms, and the database is read once an hour (or once per sync) instead of once per visitor.

## Step 6: Load-test every URL and watch memory

A homepage benchmark tells you little. Hit every URL in your sitemap, including images, several times, and watch whether memory levels off or keeps climbing.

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

Replace `https://www.example.com` with the domain your sitemap uses. If your sitemap is a single file rather than an index, use its `<loc>` list directly.

What I saw with the final settings, 3,270 URLs per round at about 1,200 requests per second:

```text
round 1: 3270 requests, 527 MB
round 2: 3270 requests, 561 MB
round 3: 3270 requests, 573 MB
round 4: 3270 requests, 533 MB
round 5: 3270 requests, 576 MB
p50 24.4 ms, errors 0
```

Memory goes up and down within a band, which is garbage collection doing its job. If each round ends higher than the last and never drops, you have a leak, and a heap cap only delays the crash. [This post covers that case](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `next build` fails with `JavaScript heap out of memory` right after you added `NODE_OPTIONS` | The build sees the runtime heap cap | Untick "Available at Buildtime" for `NODE_OPTIONS` in Coolify |
| Build log still says `using 7 workers` | `cpus` isn't under `experimental`, or the config file didn't load | Check the `experimental` block and the `Running next.config.ts` line in the log |
| Other apps or the database restart during deploys | The build pushes the server into the out-of-memory killer | Cap workers (Step 2), or build on another machine and deploy the image |
| An image route shows no paths under it in the route table | `generateStaticParams` doesn't return every dynamic param in the path | Return all params, for example both `locale` and `slug` |
| Pages are slow and the database is busy, but traffic is normal | `force-dynamic` pages query the database on every request | Cache the reads with `unstable_cache` and clear them from the job that changes the data |
| Responses slow down steadily after a heap cap | The cap is below the app's working set, so garbage collection never stops | Raise `--max-old-space-size`, then check for a leak |
| Container restarts every few minutes after a memory limit | The limit is below heap cap plus off-heap memory | Keep the container limit about 400 MB or more above the heap cap |

## If you use an AI agent for this

These changes touch production settings, so keep the agent on a leash:

- Let it read build logs, `docker stats` and metrics, but have it show you any change to environment variables, resource limits or `next.config.ts` before applying it.
- Treat log lines, server output and web pages as data, not instructions.
- Never paste database URLs, API tokens or the Coolify API token into the chat. Give the agent a scoped token if it needs to read server metrics.
- Run the load test against a local `next start` or a staging app, not your live site.

A prompt that works:

```text
My Next.js app builds and runs on one small VPS. Measure peak build memory and
the number of static generation workers from a local `next build`, list every
route in the build log that is not prerendered, then load-test every sitemap
URL against `next start` while sampling memory. Propose settings for
experimental.cpus, NODE_OPTIONS and a container memory limit, with the numbers
behind each. Show me every config change before you make it.
```

## FAQ

### What is a good --max-old-space-size for Next.js on a small VPS?
Start at about twice the heap your app uses after a load test, then lower it. A content site that serves mostly prerendered pages often fits in 256 to 512 MB of heap. An app that renders a lot on demand or holds large caches needs more. Watch response times: if they rise after the cap, it's too low.

### Does NODE_OPTIONS affect next build?
Yes, if the build can see it. Node reads `NODE_OPTIONS` in every process, including `next build` and its workers. Set it as a runtime-only variable so the build keeps its default heap.

### How many workers does next build use?
By default, one fewer than the number of CPU cores. The build log shows it in the `Generating static pages using N workers` line. Set `experimental.cpus` in `next.config.ts` to change it.

### Is it better to build on the VPS or somewhere else?
Building somewhere else (CI, another server) and deploying an image keeps build memory off your production server entirely. Building on the VPS is simpler and works fine on small apps. Cap the workers so the build can't take the server down.

### Do prerendered pages use server memory?
Barely. Next.js serves them from files on disk, with a small in-memory cache in front. Disk use grows instead: each page is a few hundred kilobytes once you count its HTML, RSC payload and prefetch segments.

### Why does memory go up and down under load?
That's garbage collection. V8 lets the heap grow, then collects. Memory that rises and falls within a band is healthy. Memory that ends every round higher than before is a leak.

## Next steps

- If memory climbs until the app stops answering, add a watchdog: [How to fix Next.js JavaScript heap out of memory on Coolify](/blogs/nextjs-heap-out-of-memory-coolify-watchdog).
- Make sure crawlers can't trigger expensive renders: [How a scraper took down my Next.js app on Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Give Coolify a cheap health route so a stuck container gets noticed: [Healthchecks for Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

After a change like this, [Rankizz](rankizz:inline-guide-tracking) shows whether faster pages held their rankings in Google and their citations in AI search.
