---
title: How to Fix Next.js JavaScript Heap Out of Memory on Coolify (and Keep the Site Up)
seoTitle: How to Fix Next.js Heap Out of Memory on Coolify
description: A memory leak made my Next.js app on Coolify serve 503s with no restart. How I read the crash, why Docker never restarted it, and the watchdog cron I added.
category: Deployment
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node memory leak docker, coolify container unhealthy restart, docker restart unhealthy container, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip is a desktop video editor whose website runs on Next.js and Coolify, and this leak hit its web app.
rankizzBlurb: Rankizz tracks whether your pages rank in Google and get cited by AI search, so a few minutes of 503s don't go unnoticed in your traffic.
---

My Next.js app on Coolify went down at 2 a.m. UTC with Traefik's "Site not available" 503 page. The day before, the same symptom had a different cause: a scraper hitting uncached pages ([that story is here](/blogs/nextjs-dynamic-routes-503-scraper-coolify)). This time traffic was normal. The Node process was leaking memory. When the heap got close to its limit, garbage collection ran nonstop, every request took 10 to 30 seconds, and the healthcheck timed out.

The worst part: nothing restarted it. Docker only restarts a container when the process exits, and a process stuck in garbage collection hasn't exited. It just can't answer.

This post covers how I read the crash in the logs, why the container stayed broken, the watchdog cron that now keeps the site up, and how I'm finding the leak itself.

![Diagram: the container starts at about 950 MB, memory grows about 2 GB per hour, the V8 heap nears its 2.2 GB limit, and garbage collection runs nonstop at 155% CPU with 10 to 30 second requests. If memory stays just under the limit, /api/health times out 3 times, Coolify marks the container unhealthy and Traefik serves the 503 page while the process is still alive, so nothing restarts it. If it crosses the limit, V8 exits with "JavaScript heap out of memory" and Docker restarts it. The fix: a watchdog cron every 5 minutes restarts the container when it is unhealthy or above 3 GB.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## Quick answer

1. Search the container logs for `heap out of memory`. If it's there, the Node process ran out of heap, not the server.
2. Check traffic in the proxy access log. If requests per minute were normal, it's a leak, not a flood.
3. Docker doesn't restart a container for being `unhealthy`. Add a cron job on the host that restarts it when it's unhealthy or above a memory limit.
4. Keep the cron job safe: skip it during deploys, during rolling deploys, and for the first 10 minutes after a start.
5. Find the leak with a heap snapshot: start Node with `--heapsnapshot-near-heap-limit=1` and compare snapshots in Chrome DevTools.

## What I ran this on

| Item | Value |
| --- | --- |
| App | The marketing site and web app of Subclip, a desktop video editor |
| Framework | Next.js 16.3, App Router, standalone output, Dockerfile build |
| Runtime | Node.js 24, New Relic agent 14.3.4 preloaded with `node -r` |
| Host | Coolify, Traefik proxy, one app container |
| Server | 2 vCPU, 8 GB RAM VPS |
| Healthcheck | `/api/health`, every 30 s, 10 s timeout, 3 retries |
| Date | December 2026 |

## What the outage looked like

Visitors got the plain 503 page for about six minutes. On the server:

- The container was `unhealthy`.
- It used 155% CPU (most of both cores) and 3.6 GB of memory.
- `/api/health`, a route that returns a few bytes, took more than 10 seconds.
- `docker inspect` showed `RestartCount: 1` and `OOMKilled: false`.

One restart meant something had already crashed earlier that night. `OOMKilled: false` meant it wasn't the Linux kernel that killed it.

## What "JavaScript heap out of memory" means

Every object your JavaScript creates (strings, arrays, JSON from the database, rendered HTML, cache entries) lives in one area of memory called the **heap**. Node runs JavaScript on V8, the same engine as Chrome, and V8 manages that heap for you. You never free memory yourself. Instead, the **garbage collector** (GC) regularly finds objects that nothing points to anymore and frees them.

V8 splits the heap in two:

| Part | What lives there | How it is cleaned |
| --- | --- | --- |
| Young generation | New, short-lived objects, like the data for one request | **Scavenge**: small, fast, runs very often |
| Old generation | Objects that survived a few scavenges, like caches, modules and long-lived connections | **Mark-Compact**: walks every live object, slow, pauses JavaScript |

Most memory is freed by the cheap Scavenge: a request ends, its objects become unreachable, and they go away. Memory only becomes a problem when objects keep getting **promoted** to the old generation and never die.

The old generation has a size limit. As the heap gets close to it, V8 runs Mark-Compact more and more often to make room. Each run frees less, because the objects are still in use. This is the slow phase:

- **JavaScript stops while the GC works.** Node runs your code on one thread, so while GC runs, no request is handled. Not even a healthcheck.
- **CPU goes above 100%.** V8 does part of the GC on helper threads, so one Node process can use more than one core. Mine showed 155% on a 2-core server.
- **Requests that took 50 ms now take 10 to 30 seconds,** because they wait behind GC pauses.

Finally an allocation asks for memory, even a full Mark-Compact can't free enough, and V8 stops the process with `FATAL ERROR: ... JavaScript heap out of memory`. You can't catch this error in code. The process is gone.

So "heap out of memory" doesn't mean the server is out of RAM. It means **the JavaScript heap hit V8's limit**, and that usually happens for one of two reasons:

| Cause | What happens | How it looks |
| --- | --- | --- |
| **Leak** | Something keeps references to objects it no longer needs: a cache that only grows, event listeners added on every request, timers or closures that hold request data | Memory climbs steadily and the crash comes after a similar time every run |
| **Spike** | One request loads a huge amount at once, like a whole table or a large file read into memory | Memory jumps suddenly, often right after a specific request |

Mine was the first kind.

## Reading the crash in the logs

The container logs had the answer from the earlier crash:

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

How to read a GC line: `2015.0 (2042.0) -> 1978.2 (1998.5) MB` is the heap in use (and the heap reserved) before and after that collection. `mu` is **mutator utilization**: the share of time your JavaScript got to run instead of the GC. `current mu = 0.269` means the GC took about 73% of the time just before the crash.

Four things in there:

- **"Ineffective mark-compacts near heap limit"** means the garbage collector ran a full collection and freed almost nothing: 2015 MB went to 1978 MB, with a limit of about 2.2 GB. The memory is still referenced by something, so it can't be freed. That is what a leak looks like.
- **Even a Scavenge couldn't keep up.** "allocation failure" there means a new object didn't fit, so V8 had to collect first. With almost everything still in use, nothing much was freed.
- **The crash came 2,800,390 ms, about 47 minutes, after the process started.** That's the number at the start of each GC line. A process that dies on a schedule like that is leaking steadily, not reacting to one bad request.
- **It's V8 giving up, not the kernel.** V8 has its own heap limit and aborts the process when it hits it. That's why `OOMKilled` was false: the container itself had no memory limit and the server still had free RAM.

You can check your heap limit inside the container:

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

On my 8 GB server it printed `2240`, so about 2.2 GB. Node picks the default from the machine's memory, and you can change it with `--max-old-space-size`. The container's total memory (3.6 GB) was higher than the heap because buffers, native code and the code itself live outside the heap.

## Ruling out a traffic spike

The day before, a scraper had caused the same 503, so I checked traffic first. Traefik's JSON access log on the host has one line per request. Requests per minute for the app before the outage:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

It stayed between 50 and 100 requests a minute, the usual level. What changed was the time each request took. Sum `Duration` per minute (it's in nanoseconds) and the jump is easy to see:

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

Same number of requests, ten times the total time. The app got slow on its own. With a flood, both numbers go up together.

## Why the container never restarted

There are two ways this can end, and only one of them fixes itself:

| What happens | Result |
| --- | --- |
| Heap crosses the limit | V8 aborts, the process exits, Docker restarts the container. A short outage. |
| Heap stays just under the limit | Garbage collection runs nonstop. The process is alive, so Docker does nothing. The healthcheck fails, Traefik takes the container out of routing, and the 503 lasts until someone restarts it by hand. |

The second one is what I hit at 2 a.m. Plain Docker never restarts a container because it's `unhealthy`. The healthcheck only changes the status, and Traefik uses the status to stop routing traffic to it. With one container, nothing is left to route to.

## The watchdog cron

Restarting the container frees the memory. It can't be cleaned up from outside, because the memory belongs to the Node process.

The simple fix would be a restart every hour. I didn't do that: with one container, every restart means about 20 seconds of 503s, even when memory is fine. Instead, a script runs every 5 minutes and restarts only when something is wrong.

![Diagram: every 5 minutes cron runs the watchdog. If a Coolify deploy is running (a coolify-helper container exists), do nothing. If there isn't exactly one app container, it's a rolling deploy, so do nothing. If the container has been up less than 10 minutes, do nothing. If it is unhealthy or above 3 GB of memory, docker restart the container and log the reason; otherwise do nothing.](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

Save it on the host as `~/bin/app-watchdog.sh`:

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

Then make it executable and add it to the crontab of a user that can run `docker`:

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

Why each check is there:

- **The Coolify app UUID, not the full container name.** Coolify adds a deploy timestamp to the name, so the name changes on every deploy. The UUID prefix doesn't.
- **Skip while `coolify-helper` runs.** That container exists during builds and deploys. Restarting the app in the middle of a deploy can leave Coolify confused about which container is current.
- **Skip with two app containers.** During a rolling deploy the old and new containers run side by side, and the new one is often still starting.
- **Skip for the first 10 minutes.** Next.js uses more CPU and memory while it warms up, and the healthcheck has a start period.
- **`sed 's/B$//'` before `numfmt`.** `docker stats` prints `849.2MiB`, and `numfmt` only understands `849.2Mi`.
- **3 GB limit.** The heap limit is about 2.2 GB, and the container uses about 1 GB more than the heap. Above 3 GB, it's close to the slow phase. Set it from what you see on your server.

It fired for real within the first hour:

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

The app had grown from about 950 MB to 3.1 GB in an hour. `docker restart` took 11 seconds, and the site was back about 20 seconds later. Without the watchdog, it would have been another 503 lasting until someone noticed.

## Other ways to keep it up

| Option | What it does | Why I didn't stop there |
| --- | --- | --- |
| Lower `--max-old-space-size` | V8 crashes sooner and Docker restarts it | The slow phase before the crash still happens, just earlier |
| Container memory limit in Coolify | The kernel kills the container at the limit and Docker restarts it | Same: it only fires after the slow phase. And a limit that's too low kills the app during builds of large pages |
| Two replicas | One container can be restarted while the other serves traffic | Coolify runs one container per app on a single server, apart from rolling deploys |
| Restart every hour | Frees memory on a schedule | About 20 seconds of 503s every hour, even when memory is fine |

The watchdog plus a heap limit is enough to keep the site up. It doesn't fix the leak.

## Set memory limits before the next incident

A leak isn't the only way a Next.js app eats a small server. Builds and on-demand rendering do it too, and you can cap both ahead of time:

1. **Cap the build workers** with `experimental: { cpus: 2 }` in `next.config.ts`. Each static generation worker can hold about 1 GB, and Coolify builds on the same server the app runs on.
2. **Cap the heap** with `NODE_OPTIONS=--max-old-space-size=<MB>` as a runtime-only variable. In Coolify, untick "Available at Buildtime", or `next build` runs with the same small heap and fails.
3. **Set a container memory limit** about 400 MB above the heap cap, so the kernel restarts the app before it starves the database.
4. **Prerender what you can**, including `opengraph-image` routes, and cache database reads with `unstable_cache`.

I measured each of these on a 4,800-page build, with the numbers before and after, in [how to set memory limits for a Next.js app on a VPS](/blogs/nextjs-memory-limits-vps-coolify).

## Finding the leak

A restart every hour isn't a fix. To find what holds the memory, you need a heap snapshot: a file listing every object in the heap and what keeps it alive.

**Get a snapshot automatically.** Add this to the app's environment variables in Coolify and redeploy:

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

When the heap gets close to its limit, Node writes a `.heapsnapshot` file into the working directory of the process. A `docker restart` keeps the container's files, so you can copy it out afterwards. A redeploy replaces the container, so copy the file out before you deploy again:

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

The file name has the date, time and process ID in it, like `Heap.20261204.030412.1.0.001.heapsnapshot`. `/app` is the working directory in the usual Next.js standalone Dockerfile.

Writing the snapshot needs about as much free memory as the heap itself and pauses the app for a while. Set the watchdog limit high enough that the snapshot is written before the restart.

**Or take two snapshots by hand.** Add `--heapsnapshot-signal=SIGUSR2` to `NODE_OPTIONS`, then send the signal when memory is at about 1.2 GB and again at about 2 GB. In the usual Next.js image, Node runs as process 1 in the container, so Docker can send the signal directly:

```bash
docker kill --signal=SIGUSR2 <container>
```

**Compare them.** Open Chrome DevTools, go to the Memory tab, and load both files. Choose the "Comparison" view and sort by "Size Delta". What grew between the two snapshots is the leak. Click an object and read the "Retainers" panel: it shows the chain of references keeping it alive, usually ending in a module-level variable.

### My main suspect: the APM agent

The logs had one more clue. In the minutes before the crash, the New Relic agent (version 14.3.4, loaded with `node -r`) wrote the same warning hundreds of times:

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

Counting them per hour since the container started:

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

There were 1,112 in about four hours, and the count went up and down with traffic. Next.js 16 creates its own OpenTelemetry spans, and my agent is set up to read them (`opentelemetry: { enabled: true }` in `newrelic.js`). A warning about touching a span that has already ended suggests the agent still holds data for requests that are finished. That's the kind of thing that leaks.

It isn't proven yet. The test is cheap: set `NEW_RELIC_ENABLED=false` for a few hours and watch whether memory still climbs about 2 GB an hour. I compared the agent with Sentry in [New Relic vs Sentry for Next.js on Coolify](/blogs/new-relic-vs-sentry-nextjs-coolify).

### Why it showed up only now

The agent had been running for months. My guess: I push to the main branch often, and every push redeploys the app, which starts a fresh container. A container that never lives longer than an hour never gets near the heap limit. The night this happened was the first long stretch without a deploy, so the leak had time to fill the heap.

### Other common causes

- **Module-level `Map` or array caches with no size limit.** The classic Node leak: a cache that only ever grows.
- **Routes that buffer whole files.** A download route that reads a video into memory with `arrayBuffer()` holds it until the request ends. That's a spike, not a leak, but a request that never finishes turns it into one.

I'll update this post when the test and the snapshot confirm the cause.

## Troubleshooting

| Symptom | Likely cause | Check |
| --- | --- | --- |
| 503 page, container `unhealthy`, 0 restarts, high CPU | The app is too busy to answer: a leak in its slow phase, or too many uncached requests | `docker stats`, then traffic in the access log |
| `RestartCount` went up, `OOMKilled: false` | V8 hit its own heap limit and aborted | `docker logs` for `heap out of memory` |
| `RestartCount` went up, `OOMKilled: true` | The container hit its memory limit and the kernel killed it | Coolify's resource limits for the app |
| The watchdog never restarts anything | Wrong `APP_PREFIX`, or cron's user can't run `docker` | Run the script by hand with `bash -x` |
| `numfmt: invalid suffix in input` | `docker stats` prints `MiB`, `numfmt` expects `Mi` | Strip the trailing `B` before `numfmt` |
| The watchdog restarts during a deploy | The deploy check doesn't match your setup | `docker ps` during a deploy and look for the helper container |

## FAQ

### What does "Ineffective mark-compacts near heap limit" mean?
V8 ran a full garbage collection close to its heap limit and freed almost nothing, so it aborts the process. Something in your code still holds references to that memory: a leak, or a single request that loads far too much data.

### Does Docker restart an unhealthy container?
No. In plain Docker and Docker Compose, a failing healthcheck only changes the status to `unhealthy`. The restart policy acts only when the process exits. A proxy like Traefik uses the status to stop routing traffic to the container. You need something else, like a cron job, to restart it.

### Should I just increase --max-old-space-size?
Only if the app needs more memory for normal work. With a leak, a bigger heap just delays the crash, and the slow phase before it gets longer, because each garbage collection has more memory to go through.

### Why is the container's memory bigger than the Node heap limit?
The heap only holds JavaScript objects. Buffers, native modules, compiled code and thread stacks live outside it. For a Next.js server, the total is often around 1 GB more than the heap.

### Is it safe to restart a Coolify container from cron?
Yes, if the job skips deploys and rolling deploys and leaves new containers alone. `docker restart` keeps the same container, so Coolify still knows about it. Expect a few seconds of 503s while the app boots.

## Next steps

- Cap build and runtime memory before the next incident: [How to set memory limits for a Next.js app on a VPS](/blogs/nextjs-memory-limits-vps-coolify).
- Make sure your healthcheck is cheap and set up right: [Healthchecks for Next.js in Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Read your app's logs from Coolify: [Next.js logs in Coolify](/blogs/nextjs-logs-in-coolify).
- Rule out the other cause of the same 503: [How a scraper took down my Next.js app on Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

When the site is back up, [Rankizz](rankizz:inline-guide-tracking) shows whether the downtime cost you rankings in Google or citations in AI search.
