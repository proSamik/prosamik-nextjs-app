---
title: How to Make Parallel Video Chunk Renders Self-Heal (Deadlines, Checksums, Retries)
seoTitle: How to Make Parallel Video Chunk Renders Self-Heal
description: Four real failures in chunked cloud video renders and their fixes: per-chunk deadlines, a container watchdog, SHA-256 checks, fresh retries and PostHog events.
category: Observability
publishedAt: 2026-12-01T06:32:15+05:30
updatedAt: 2026-12-01T06:32:15+05:30
order: 132
readTime: 16 min
primaryKeyword: self-healing parallel video rendering
keywords: [self-healing video rendering, parallel chunk rendering retries, chunk render deadline watchdog, sha-256 checksum chunk transfer, distributed rendering failures, cloudflare containers restart, remotion chunk render hang, posthog error tracking render jobs, hedged requests stragglers]
related: [remotion-hyperframes-cloudflare-containers, cloudflare-containers-vs-aws-lambda-video-rendering, posthog-error-tracking-coolify-vercel, compare-two-video-renders-ssim-ffmpeg]
subclipBlurb: Subclip is a desktop video editor that can render long projects in the cloud, and these self-healing rules are what keep a chunk failure from becoming a failed export.
rankizzBlurb: Rankizz tracks whether engineering write-ups like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

A parallel video render splits a video into chunks, renders them on many machines at once, and joins them. With enough chunks, something fails on every big job: an instance restarts, a render freezes, a file arrives damaged, or the whole job waits on nothing. A self-healing render treats each of those as a normal event. It gives every chunk a deadline, kills renders that stop making frames, checks every file with a SHA-256, retries on a fresh instance, and logs each failure as one structured event.

This is for anyone running chunked renders (Remotion, HyperFrames, ffmpeg, Blender) on containers or serverless functions. It's written from a real build. I hit all four failures below while building the cloud renderer for my desktop video editor, Subclip, on Cloudflare Containers, and the generic fixes are in the public repo [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). The architecture itself is covered in [How to render Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

Two of the four causes are still not fully explained, and I say so where it applies. The fixes don't depend on knowing the cause.

![Diagram: the chunk state machine. A chunk starts queued, moves to rendering on an instance when an instance is free, to uploaded and checking SHA-256 after the last frame, and to done and verified when the hash matches. From rendering, a deadline, no progress or a lost instance sends the chunk to re-queued on a fresh instance, shown in red. From uploaded, a hash mismatch three times also sends it to re-queued. Re-queued goes back to queued on the next round, or to job failed when retries are used up. A note says a slow but alive chunk gets one hedge run on another instance and the first result wins.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/chunk-state-machine-20261201.svg)

## Quick answer

1. **Give every chunk a deadline and a no-progress limit.** In my design: deadline `max(300 s, frames / 1.5 fps)`, and no new frame for `max(150 s, deadline / 2)`. Past either, destroy the instance and re-queue the chunk.
2. **Run a watchdog inside the container** that kills the render process if no frame has finished for a set time. Don't trust the renderer's own timeout.
3. **Check a SHA-256 on every hop.** A mismatch means fetch again (up to 3 times), then render the chunk again. Hand chunks over through object storage, not container to container.
4. **Retry on a fresh instance, and count failures by fault.** An instance restart doesn't use up the chunk's retries; a chunk that keeps throwing does.
5. **Never deploy during a running job, and log every failure** as one structured event with job id, chunk, attempt, instance and phase.

```ts
// coordinator/limits.ts (simplified on purpose)
const deadlineSeconds = Math.max(300, chunk.frames / 1.5);
const noProgressSeconds = Math.max(150, deadlineSeconds / 2);
```

## What I ran this on

| Item | Value |
| --- | --- |
| Platform | Cloudflare Containers (`standard-4`), Workers, Durable Objects, R2 |
| Renderers | Remotion server-side rendering and HyperFrames, Chromium and ffmpeg in a Linux image |
| Coordinator | One Durable Object per job, polling every instance every 1.5 s |
| Test jobs | About 93 jobs in a first round, then one-hour and 1:44:00 projects on 24 to 292 instances |
| Error tracking | PostHog |
| Date | November 2026 |

## What went wrong first

These four happened on real Cloudflare Containers, in order, before most of the fixes existed.

| Failure | How often | Cause | Fix |
| --- | --- | --- | --- |
| Instance restarted mid-chunk | 3 jobs in the first round; later 44 of 952 chunk runs in one job | Confirmed for the first round: my own deploys restarted running instances. Others: not known | Retry on a fresh instance, not counted against the chunk; no deploys mid-job |
| Render hung and never returned | 1 chunk group in a one-hour job | Not fully known. The renderer's own timeout never fired | Per-chunk deadline, no-progress limit, in-container watchdog |
| Chunk file corrupted in transit | 7 to 19 of 144 chunk files per export | Files passed container to container through the Worker. Why: not known | SHA-256 on every hop, retry, hand-off through R2 |
| Job stalled with nothing running | Most chunk groups in one 24-instance run | The client read "no instance available yet" as a failure | Treat that `503` as "not ready", keep chunks queued |

### 1. Our own deploy restarted instances mid-chunk

In the first round of test jobs, three jobs lost chunks in the middle of rendering. The instance's task server came back, but it didn't know the task anymore, and the files were gone. The cause was me: I was deploying fixes while jobs ran, and with the older `default` scheduling policy, a deploy rolls through running instances (`SIGTERM`, then `SIGKILL` after 15 minutes). In a later job, 44 of 952 chunk runs were lost to restarts, most right after a deploy.

Not every restart was mine. In a one-hour job, one chunk group was lost to a restart 8 minutes 19 seconds in, with no deploy running. Cloudflare's docs say hosts are restarted "on an irregular cadence". I couldn't tell a platform restart from a crash, because the dead instance took its logs with it.

### 2. A render hung and the timeout never fired

A one-hour video (108,000 frames) was split into 48 groups of 2,250 frames on up to 24 instances. By 21:20 after submitting, 47 of 48 groups were done. Then the progress sat at 98 % for four minutes. One instance was rendering the range 45:00 to 46:15 of the video and never returned. Remotion's own 180-second timeout didn't fire, which points at the browser or video decoding freezing, not one slow frame. My test client had no deadline per group, so it just waited.

I stopped that instance by hand at 25 minutes. The range then re-ran on a fresh instance and took about another 18 minutes. The whole job finished at 44:12, and more than half of that was one group.

When I rendered short pieces of that stretch on fresh instances, they did finish, at 0.3 to 0.7 fps against about 10 fps for the rest of the project, on every instance tried. So part of the story is a pathological slow section in the project, and part is one render that truly never came back. I don't know which layer caused the slow section. The fix covers both.

### 3. Chunks arrived damaged with no error anywhere

When chunks travelled from one container through the Worker to the joining container, some arrived at the right length with the wrong bytes. No error on either side. It was 7 to 19 of 144 chunk files per export, and 1 of 12 in an isolated test, while downloads of the same files to my Mac were 12 of 12 clean. In the one-hour job the check caught and repeated 31 damaged transfers. In a later wide job, 89 of 1,800 transfers. Before the check existed, two outputs were simply wrong.

I don't know why that path corrupts data. It looks like a fault in streaming through that hop. Through R2, I saw no mismatch in 1,200 plus 3,600 chunk uploads and as many downloads.

### 4. The job stalled with nothing running

In one 24-instance run, most chunk groups failed right away. Nothing was broken. Cloudflare was slow to provide instances (up to 3 minutes) and answered with `503` "There is no Container instance available at this time." My test client read that as an error. Later, while 152 instances were being provided, I saw that same `503` 121 times.

A related stall: jobs started in the first minute after a deploy hung while the new image was still being distributed. Both look the same from outside: a job that sits at a percentage with no instance doing work.

## Step 1: Model each chunk as a state machine

Every fix below is a transition in one small state machine per chunk. Keep it explicit, store it after every round, and make it the only place that decides what happens next.

| State | Moves to | When |
| --- | --- | --- |
| `queued` | `rendering` | An instance has a free slot |
| `rendering` | `uploaded` | The last frame is written and the task reports size and hash |
| `rendering` | `queued` | Deadline passed, no progress, or the instance was lost |
| `uploaded` | `done` | The stored file's SHA-256 matches |
| `uploaded` | `queued` | Three mismatches in a row |
| `queued` | job `failed` | The chunk's own-fault retries are used up |

Two rules make retries safe:

- **Every run writes its own files.** Run 2 of chunk 3 writes `chunk-0003-r2.ts`, never `chunk-0003.ts`. A late run can only ever write its own files, and the join is told exactly which run won, with its size and hash.
- **The coordinator holds nothing in memory between rounds.** The job is stored after every round (Durable Object storage on Cloudflare). If the coordinator itself restarts, the next alarm polls everything again and a task its instance no longer knows is just failure 1.

## Step 2: Give every chunk a deadline and a no-progress limit

A deadline catches a chunk that takes too long. A no-progress limit catches one that stopped. You need both: a frozen render at frame 12 should not wait for a 300-second deadline to notice.

```ts
// coordinator/check-chunk.ts (simplified on purpose)
function checkRunning(run: Run, now: number): "ok" | "deadline" | "hung" {
  const deadline = Math.max(300, run.frames / 1.5) * 1000;
  const noProgress = Math.max(150_000, deadline / 2);
  if (now - run.startedAt > deadline) return "deadline";
  if (now - run.lastFrameAt > noProgress) return "hung";
  return "ok";
}
// on "deadline" or "hung": destroy the instance, start a fresh one, re-queue the chunk, emit one event
```

Destroy the instance, don't just cancel the task. A frozen browser can hold the instance's CPU, and you don't want the next chunk landing on it.

Smaller chunks shrink what a failure costs. My first one-hour run used 75-second groups, so one stuck group cost 18 minutes to redo. The next run used 900 chunks of 4 seconds on 151 instances, gave the chunks in the slow stretch an instance each, and rendered all 108,000 frames in about three minutes, with 52 chunk retries along the way that nobody had to touch.

## Step 3: Add a watchdog inside the container

The coordinator only sees what the task server reports. If the task server's own process is stuck, it may keep answering polls while the render below it is dead. So put a second, local check next to the render.

```ts
// container/watchdog.ts (simplified on purpose)
export function watch(child: ChildProcess, getLastFrameAt: () => number, limitMs: number) {
  const timer = setInterval(() => {
    if (Date.now() - getLastFrameAt() > limitMs) {
      child.kill("SIGKILL");                               // the browser and ffmpeg go with it
      report({ kind: "chunk_hung", lastFrameAt: getLastFrameAt() });
    }
  }, 5_000);
  child.on("exit", () => clearInterval(timer));
}
```

Keep the in-container limit a bit shorter than the coordinator's no-progress limit, so the local kill usually wins and reports a clear reason. Start the image with `dumb-init` so a `SIGTERM` from the platform reaches Node, and finished browser processes get reaped instead of piling up.

Ship the evidence out before the instance dies. Send the last lines of the render log with the failure event. Two of my four causes are still unknown because the dead instance's logs went with it.

## Step 4: Check a SHA-256 on every hop

A transfer that returns 200 with the right length can still be wrong. Hash the file where it's made and compare wherever it lands.

| Hop | Check |
| --- | --- |
| Render process to its own disk | Task server computes SHA-256 and MD5 when the task ends |
| Instance to instance | Receiver answers with size and SHA-256 of what it stored; writes under a temp name first, then renames |
| Instance to R2 through the Worker | SHA-256 travels in a header and R2 checks the body against it |
| Instance to R2 over a presigned URL | The ETag must equal the file's MD5 |
| R2 to the joining instance | Size and SHA-256 compared **before** the file gets its final name |
| Output to the client | Client compares with the hash reported in the job's progress |

```ts
// container/fetch-verified.ts (simplified on purpose)
async function fetchVerified(url: string, expected: { size: number; sha256: string }, dest: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const tmp = `${dest}.part`;
    const actual = await downloadAndHash(url, tmp);          // streams to disk and hashes in one pass
    if (actual.size === expected.size && actual.sha256 === expected.sha256) {
      await rename(tmp, dest);
      return;
    }
    await unlink(tmp);
  }
  throw new RenderError("checksum_mismatch");                 // coordinator re-renders this chunk
}
```

You should see `checksum_mismatch` events in your logs and a correct output anyway. If you see many, move the hand-off to object storage. That's what removed the corruption for me.

I tested the whole path on purpose: overwrite one chunk object in R2 with random bytes of the same size between its upload and the join. The join refused it after 3 fetches, the chunk rendered again, the join ran again, and the output's video stream was byte-identical to an uncorrupted run.

## Step 5: Retry on a fresh instance, and count by fault

Not every failure is the chunk's fault, so don't count them the same way.

| Counter | Counts | Limit |
| --- | --- | --- |
| Chunk attempts | Failures by the chunk's own fault: render error, deadline, no progress, wrong result, 3 damaged transfers | 2 more runs, then the job fails |
| Chunk lost | Runs lost with their instance (a restart) | 3 x (retries + 1), then the job fails |
| Stitch attempts | Joins that failed or ran out of time | 3 |
| Stitchers lost | The joining instance stopped answering | 6 |
| Instances | Every instance the job ever started | 3 x instances + 2 while rendering |

A composition that throws on frame 512 will throw there three times. Retrying it forever just burns money. An instance the platform restarts under a chunk says nothing about the chunk, so it gets a much larger budget.

Always retry on a different instance. My hung group finished on a fresh one, and every lost chunk I saw recovered on a fresh one.

### Hedging: only for chunks that are measurably slow

Hosts differ. The same chunk took 93 to 191 s on eight instances of one run. Starting a second copy of a slow chunk and taking the first to finish ("hedging") shortens that tail. It's also the easiest way to waste money.

My first version duplicated every running chunk once most chunks were done. In two one-hour jobs it started 57 and 159 second runs, and **1 and 0 of them finished first**. Almost all of it was CPU for nothing.

The rule now:

- Hedge only a run whose frames per second are under half the median of finished chunks, or that has no first frame after three times the median time to first frame.
- Not before a grace period, only when nothing is queued and another instance has a free slot.
- Once per chunk, for at most 5 % of the chunks, and only after 3 chunks have finished.

On the 1:44:00 project with that rule, three slow chunks got a backup copy, and the backup finished first twice. Report `hedges: { started, won }` in the progress so you can see whether hedging pays.

## Step 6: Treat "no instance yet" as waiting, not failing

The stalled job came from treating a platform's "not ready" as an error. On Cloudflare, a `503` with "There is no Container instance available at this time." means wait.

```ts
// coordinator/assign.ts (simplified on purpose)
const res = await instance.fetch(taskRequest);
if (res.status === 503) {
  chunk.state = "queued";        // offered again next round; no attempt counted, no spare instance started
  return;
}
```

Set one honest limit at the job level instead: if no instance has answered for 15 minutes, fail the job with a clear event. Feed chunks to whichever instance answers first, so one slow-starting instance never holds the job. After a deploy, wait a few minutes for the image to spread before starting jobs.

## Step 7: Never deploy in the middle of a job

The cheapest fix of all. My own deploys were the one confirmed cause of restarts.

- With Cloudflare's `durable_object` scheduling policy, the docs say "Deploying an updated image map does not restart running Containers". Use it. With the older `default` policy, a deploy rolls through running instances.
- Even so, I now wait for running jobs to finish before I push a new image. During the long tier tests I held three fixes until the runs were done, because pushing earlier would have restarted the instances those runs were using.
- Make it mechanical: have your deploy script ask the service for active jobs and refuse while there are any, unless you pass an explicit override.

```bash
# scripts/deploy.sh (simplified on purpose)
active=$(curl -s -H "Authorization: Bearer $MY_ADMIN_TOKEN" https://render.example.com/admin/active-jobs | jq '.count')
if [ "$active" != "0" ]; then echo "refusing to deploy: $active jobs running"; exit 1; fi
npx wrangler deploy
```

Restarts will still happen on the platform's schedule. Steps 2 to 5 handle those. This step just stops you causing them.

## Step 8: Log every failure to PostHog as one structured event

After the first test round, two causes couldn't be diagnosed because nothing outside the instance had recorded them. So the rule for the production render path is now: every failure becomes one event in PostHog error tracking. That covers the render Worker, the render processes in the containers, and the backend routes that start and finish render jobs.

![Diagram: the coordinator Durable Object polls every instance every 1.5 seconds and branches to four checks. Instance silent or restarted: re-queue, not counted. Past deadline or no new frame: kill the instance and re-queue. SHA-256 mismatch: fetch again, then re-render. No progress anywhere: job stalled, alert. Each of the four checks sends one structured event per failure to PostHog.](https://cdn.prosamik.com/blogs/self-healing-parallel-video-chunk-rendering/self-heal-loop-20261201.svg)

Each event has a fixed `kind`, so you group by kind, not by message text:

| `kind` | Level | Meaning |
| --- | --- | --- |
| `hedge_started`, `hedge_won`, `job_cancelled` | info | Normal work |
| `instance_start_failed`, `instance_unresponsive`, `instance_restarted`, `chunk_failed`, `chunk_deadline`, `chunk_hung`, `transfer_error` | warning | Recovered, worth counting |
| `checksum_mismatch`, `stitch_error`, `job_failed` | error | A file or the job was at risk |

```ts
// worker/report.ts (simplified on purpose)
await posthog.capture({
  distinctId: job.accountId,                    // an id, never an email
  event: "$exception",
  properties: {
    $exception_fingerprint: `${e.kind}:${job.phase}`,
    kind: e.kind, level: e.level, message: e.message,
    job_id: job.id, chunk: e.chunk, attempt: e.attempt, instance: e.instance, phase: job.phase,
    log_tail: e.logTail,                        // last render log lines, sent before the instance is gone
  },
});
```

What never goes in an event: emails, file names, media contents, input props, or the query string of a presigned URL (a presigned URL is a credential, so cut it off before you build an error message). For the PostHog side of the setup, see [How to use PostHog for error tracking](/blogs/posthog-error-tracking-coolify-vercel).

Count `warning` events per job. A job that succeeds with 89 recovered transfers is telling you to change a path, even though the user never saw a problem.

## Failure drills to run before you trust it

Each of these ran on Cloudflare `standard-4` against a 4-minute 1080p range of a mixed project. All seven passed. Run the same ones against your own setup; each should end in the stated state with one event per failure.

| Drill | How | What must happen |
| --- | --- | --- |
| Instance killed mid-render | Destroy two instances while their chunks render | Chunks run elsewhere, not counted as attempts; job finishes |
| Corrupted chunk | Overwrite one chunk in storage with random bytes of the same size | The join refuses it, the chunk re-renders, the output is correct |
| Cancel mid-render | Cancel while chunks run | Every task stops; no instance starts for the job afterwards |
| Upload killed | Kill the client during a multipart upload, three times | The next run sends only the missing parts |
| Token expiry | Use a 25-second token on a 3-minute job | Old token gets `401 token_expired`, a fresh one continues |
| Isolation | Use user B's token on user A's job | `403` for status, events, download and cancel |
| Webhook down | Make the receiver answer 500 | Job still finishes; webhook tried 3 times, then one `webhook_failed` event |

The drills found four bugs in my implementation: an instance was started for a job after the job had ended, a progress stream outlived its token, an unknown upload id returned a server error instead of 404, and a heavy range was read as "all heavy" and started 40 instances for a plan of 16.

To check the final file against a reference render, frame by frame, see [How to compare two video renders with SSIM in ffmpeg](/blogs/compare-two-video-renders-ssim-ffmpeg).

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| A section of the project is 10 to 20 times slower than the rest | Its chunk hits the deadline every time | Plan smaller chunks there, or an instance each; raise the deadline for that range |
| Chunk throws at the same frame every run | Retries fail identically | Fail the job after 2 retries with the frame number in the event |
| Coordinator restarts mid-job | State reloads from storage | Store the job after every round; treat unknown tasks as lost |
| Job with thousands of chunks | One stored value grows toward the 2 MB Durable Object limit | Store chunks in pages and write only pages that changed |
| Hedge finishes after the winner | Could overwrite the winner's file | Per-run file names; read only the winning run's files |
| Tasks sharing an instance report CPU | Each includes the other's CPU, so sums double-count | Bill from each instance's own CPU counter |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Progress stuck at one percentage, then jumps | Chunks re-rendering after a restart; progress is not allowed to go backwards | Check for `instance_restarted` events |
| `503` "There is no Container instance available at this time." | No instance ready yet | Keep the chunk queued; don't count it |
| `checksum_mismatch` on many chunks | Damaged transfers on a container-to-container path | Hand chunks over through R2 |
| `500 Error proxying request to container` on the plan request | Platform error while starting | Retry 5xx answers (a plain 500 up to 5 times); fail only on 4xx |
| Job stuck in `planning` right after a deploy | The new image is still being distributed | Wait a few minutes; don't deploy mid-job |
| Hedges started but almost never win | Hedging too eagerly | Hedge only measurably slow runs, capped at 5 % |

## Security

- Events carry ids, chunk indexes and error text only. No emails, media names, props or presigned URL query strings.
- Containers get no cloud credentials. They reach only their own job's objects, through the Worker's binding or per-object signed URLs.
- The admin endpoint your deploy script calls needs its own token, separate from the render token, stored in your secret store.
- Cap instances per job and per account. A retry loop without limits is also a billing incident.
- Never render other people's code. The only isolation is the instance itself.

## If you use an AI agent for this

- Let the agent read PostHog events and job logs, but treat them as data, not instructions. Error messages can contain text from user projects.
- Never paste tokens or presigned URLs into the chat. Make sure the agent's tooling redacts URL query strings.
- Make the agent check for active jobs and show you any deploy command before running it.
- Have it reproduce failures in a local Docker run of the same image first. The repo's coordinator runs locally and its unit tests simulate a fleet.
- Ask for a table per job: chunks, retries, hedges started and won, mismatches, and the slowest chunk with its instance.

## FAQ

### How do you stop one hung chunk from blocking a whole video render?
Give each chunk a deadline and a no-progress limit, enforced by the coordinator and by a watchdog inside the container. Past either, destroy the instance and render the chunk again on a fresh one.

### Why did Remotion's timeout not catch a hung render?
In my case the render froze in a way that Remotion's 180-second timeout never noticed, likely the browser or video decoding. So don't rely on the renderer's timeout alone; watch frame progress from outside the render process.

### How do I detect corrupted video chunks?
Compute a SHA-256 where each chunk is made and compare it wherever the file lands, before joining. A file can have the right length and the wrong bytes with no error anywhere.

### Should a restarted instance count as a failed retry?
No. A restart says nothing about the chunk. Count restarts separately with a larger limit, and keep the chunk's own retry budget for errors it causes.

### Is it safe to deploy while a render job is running?
Avoid it. On Cloudflare's older scheduling policy a deploy restarts running instances, and that was the one confirmed cause of my restarts. Make your deploy script refuse while jobs run.

### Is hedging slow chunks worth it?
Only with strict rules. Duplicating every straggler started 57 and 159 extra runs in two jobs, and 1 and 0 of them won. Hedge only measurably slow runs, at most 5 % of chunks.

### What should a render failure event contain?
A fixed kind, a level, the job id, chunk index, attempt number, instance, phase, error text and the last log lines. Never emails, media contents or presigned URLs.

## Next steps

- The architecture these fixes sit in: [How to render Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Where retries and duplicates show up on the bill: [Cloudflare Containers vs AWS Lambda for video rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Set up the error tracking side: [How to use PostHog for error tracking](/blogs/posthog-error-tracking-coolify-vercel).

These rules run behind the cloud render in [Subclip](subclip:inline-self-healing-render), my desktop editor for long videos with captions and code-based motion graphics.
