---
title: How to Render Remotion and HyperFrames Videos on Cloudflare Containers (a Remotion Lambda Alternative)
seoTitle: How to Render Remotion Videos on Cloudflare Containers
description: Render Remotion and HyperFrames video code on Cloudflare Containers: a Worker, one Durable Object per job, chunked Chromium renders, an ffmpeg join and R2.
category: Deployment
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, remotion lambda alternative, hyperframes cloud render, render remotion on cloudflare, durable objects video rendering, distributed video rendering chunks, ffmpeg concat without re-encode, r2 signed download url, remotion server side rendering docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip is a desktop video editor whose timelines mix footage, Remotion and HyperFrames layers, and this Cloudflare design is how it renders long projects in the cloud.
rankizzBlurb: Rankizz tracks whether deep build guides like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

You can render Remotion and HyperFrames video code on Cloudflare Containers instead of AWS Lambda. A Worker takes the request, one Durable Object per job plans the work, and several container instances each render a range of frames with Chromium and ffmpeg. Then one instance joins the chunks without re-encoding, the final MP4 goes to R2, and the user downloads it through a signed URL with no egress fee.

This guide is for people who write video as code, often through an AI coding agent with the Remotion or HyperFrames skills, and want a cloud render of their own code on their own Cloudflare account. It's written from a real build: I designed and measured this for the cloud renderer of my desktop video editor, Subclip, then published the generic version as a public repo, [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare). Every number below is from that repo's README or from my own runs, and I say which.

The code blocks here are short and simplified on purpose. The full, tested code is in the repo.

![Diagram: your app or a CLI sends POST /renders to a Cloudflare Worker, which checks the shared secret and creates one RenderJob Durable Object per job. The Durable Object runs an alarm every 1.5 seconds and assigns frame-range chunks to container instances 1 to N, each running Chromium and ffmpeg and rendering up to 3 chunks at once. Containers upload chunks with a SHA-256 to R2. A stitch instance fetches the chunks from R2, joins them with ffmpeg concat and -c copy, and uploads final.mp4 to R2. The app downloads the file from R2 through a signed download URL.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## Quick answer

1. Bake your Remotion bundle or HyperFrames project into a Linux image with Chromium, ffmpeg and open fonts. The image only accepts a composition name and input props, never user code.
2. Put a Worker in front that checks a secret and hands each render to its own Durable Object (`idFromName(renderId)`).
3. The Durable Object asks a container for the length and frame rate, cuts the video into equal frame ranges, starts N instances and polls them every 1.5 seconds with an alarm.
4. Each instance renders its ranges to H.264 chunks (Remotion `renderMedia()` with a `frameRange`, or HyperFrames' distributed renderer) and uploads them to R2 with a SHA-256.
5. One instance joins the chunks with ffmpeg stream copy (Remotion's `combineChunks()` does this for you), uploads the MP4 to R2, and the Worker returns a signed download URL.

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

You should see `out/local.mp4` with the example composition. That local run uses the same coordinator code as the cloud run, so it's the cheapest way to check your composition before you deploy.

## What I ran this on

| Item | Value |
| --- | --- |
| Platform | Cloudflare Workers Paid, Containers, Durable Objects, R2 |
| Instance type | `standard-4` (4 vCPU, 12 GiB memory, 20 GB disk) |
| Versions | Remotion 4.0.530, HyperFrames 0.9.103, wrangler 4.169.0 |
| Output | 1920x1080, 30 fps, H.264 MP4 |
| Test content | The repo's small examples, and a 1:44:00 mixed project (footage, HyperFrames, Remotion, 3D) |
| Local test box | My Mac, plus a Linux box running the same Docker image |
| Date | November 2026 |

## Why not just use Remotion Lambda

Remotion Lambda is the path Remotion maintains, and it's a good default. I looked elsewhere for three reasons.

- **HyperFrames and Remotion in one place.** My editor's timelines mix both. Lambda renders Remotion; HyperFrames has its own Lambda and Cloud Run tools. I wanted one service that renders either, or both in the same video.
- **Downloads.** S3 charges for data out. R2 doesn't. For an 8 GB final video, that's about $0.67 per download on S3 at $0.09 per GB, and $0 on R2.
- **Control of the image.** On Cloudflare I choose the browser, the GL backend per chunk, the fonts and ffmpeg. Lambda forces software GL (`swangle`) for Remotion, which costs extra on 3D scenes.

The trade-offs are real, and the comparison post covers them: [Cloudflare Containers vs AWS Lambda for video rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering). Short version: compute cost is roughly a tie, Lambda starts faster, and on Cloudflare you operate the coordinator yourself.

## How the pieces fit

There are four parts, and each has one job.

| Part | Job | Lives |
| --- | --- | --- |
| Worker | Checks the secret, routes `/renders` calls, signs download URLs | Cloudflare edge |
| RenderJob Durable Object | One per render. Holds the job state, plans chunks, starts and polls instances, re-queues failures | One location, with SQLite storage |
| Container instances | Each runs a small task server that renders chunks with Chromium and ffmpeg, then uploads them | Cloudflare Containers |
| R2 bucket | Chunks, the final MP4, and the inputs | R2 |

The important difference from Lambda is that the coordinator is a real object with state. On Lambda, nothing coordinates the functions, so Remotion's Lambda code builds that from S3 files and polling. Here the job's state sits in the Durable Object, next to the instances it polls.

## Step 1: Build a render image with fonts

The container image is where most "it looked different on my Mac" bugs come from. A container has only the fonts its image installs, and Remotion's Docker docs put it plainly: "If no font is installed, text renders invisibly without an error."

Install an open baseline and ship the fonts your design needs as files in the project.

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

What each font package gives you:

| Package | Gives |
| --- | --- |
| `fonts-liberation` | Same widths as Arial, Times New Roman and Courier New, so `sans-serif` text wraps the same way |
| `fonts-noto-core` | Noto Sans and Serif for many scripts |
| `fonts-noto-color-emoji` | Emoji |
| `fonts-noto-cjk` (optional, about 90 MB) | Chinese, Japanese, Korean |

Proprietary fonts like Arial Black, Impact or SF Pro can't be copied to a server under their licences. In my editor, I changed the default caption font from Arial Black to Archivo Black (an open Google family) for exactly this reason, so new projects look the same on the desktop and in the cloud.

In Remotion, load font files from `public/` and block the first frame until they're ready with `delayRender()` and `continueRender()`. Each chunk runs in its own browser, so every chunk loads the font again. In HyperFrames, declare the file with `@font-face` in the project.

`dumb-init` matters too. Cloudflare sends `SIGTERM` before it stops an instance, and `dumb-init` passes it to Node so the task server can kill its render processes and exit cleanly.

Keep the image small. The repo's Remotion image is 334 MB compressed. Image pull time is the slow case for a cold start (Step 6 has the numbers).

## Step 2: Configure the Worker, Durable Object and container

One `wrangler.jsonc` describes all of it. Pick your own names; these are placeholders.

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

Two details that cost me time:

- The repo uses the Durable Object Container API with the `durable_object` scheduling policy, which Cloudflare calls a public beta. The older `Container` class from `@cloudflare/containers` is marked deprecated in Cloudflare's docs as of November 2026. Check the current docs before you copy an older example.
- With that API, a custom instance size goes inside `instance`: `ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`. Put the three fields at the top level and they're ignored without an error. The instance starts as `lite` (1/16 vCPU, 256 MiB), which looks exactly like a hang.

`MAX_INSTANCES_PER_RENDER` is your spend limit per render. The service has no queue and no rate limit of its own, so put your own limit in front of it if anyone but you can start renders.

## Step 3: Route requests in the Worker

The Worker is a thin front door. It checks the bearer secret and sends everything about one render to that render's Durable Object.

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

Set the secret with `wrangler secret put RENDER_SECRET`, never in `vars`, the repo or the image. The service URL is public, so that secret is all that stands between the internet and your bill.

The request body carries a composition name and input props, not code. That's a licence rule as much as a security one (see the licence section below).

## Step 4: Plan and coordinate chunks in a Durable Object

The Durable Object is a small state machine. On start, it asks one container for the composition's width, height, frame rate and duration, then cuts the frames into equal ranges. Then an alarm fires every 1.5 seconds and does one round: assign queued chunks to free slots, poll instances, re-queue failures, and store the job.

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

A few rules make this work in practice:

- **Feed whoever is there.** A chunk goes to the first instance that answers. Nobody waits for the whole fleet to boot.
- **Three render processes per instance, one browser tab each.** Measured on `standard-4`: one process reached 9.9 fps, three processes 16.6 fps. More tabs inside one process barely helped (4 tabs gave 10.6 fps at much more CPU). For WebGL scenes, use 2 processes.
- **Store the job after every round.** If the Durable Object is evicted or restarted, the next alarm continues from storage.
- **Every run of a chunk writes its own files** (`chunk-0003-r2.ts` for run 2 of chunk 3). A late retry can never overwrite the result that won.

The coordinator in the repo is under 500 lines, and the same code runs in a local loop for `npm run local`. That's also how its unit tests simulate failures. What happens when instances die mid-chunk, hang, or hand back damaged files is its own post: [How to make parallel video chunk renders self-heal](/blogs/self-healing-parallel-video-chunk-rendering).

![Diagram: a render moves through four phases left to right. Planning at 0 percent, then rendering from 0 to 90 percent after the chunks are planned, then stitching from 90 to 99 percent once all chunks are in, then done at 100 percent with the download link ready after the upload to R2. Dashed red arrows from planning, rendering and stitching lead to failed, on a fatal error or a cancel. A note says a failed chunk goes back to the queue and progress never moves backwards.](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## Step 5: Render a frame range inside the container

Each instance runs a small HTTP task server. The Durable Object posts a task (`chunk 3, frames 900 to 1199`), the server starts a render process, and reports frames done when polled.

For Remotion, a chunk is `renderMedia()` with a `frameRange`, written as H.264 in MPEG-TS so the join can copy it.

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

For HyperFrames, use HyperFrames' own distributed renderer per chunk (`@hyperframes/producer/distributed` in the repo's engine). Don't cut a HyperFrames video into `hyperframes render --start/--end` pieces and glue the files yourself; the audio and timestamps won't line up. HyperFrames compositions also have to be deterministic to split: time from the timeline, seeded randomness, fonts and scripts in the project. The repo runs a pre-flight that renders in one piece when it finds a clock, `Math.random()` or a network load.

For a mix, the repo renders the HyperFrames layer to a WebM with alpha, and Remotion composites it as a normal layer. That chunks like any Remotion render.

When the chunk is written, the task server computes its SHA-256 and uploads it to R2. You should see the task flip from `running` to `done` with a size and hash in the next poll.

## Step 6: Stitch without re-encoding

When every chunk is done, the Durable Object picks one instance to join them. It fetches each chunk from R2, checks size and SHA-256 **before** joining, and runs ffmpeg with stream copy. Nothing is re-encoded, so the join is fast: 16.9 seconds for a one-hour video in one of my test runs, and 108 seconds for the 1:44:00 project's 8 GB output.

For Remotion, `combineChunks()` from `@remotion/renderer` (since v4.0.279) does the join and handles the audio. For the general idea, this is the ffmpeg concat step:

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

You should see ffmpeg finish without an encode progress line, and the output's frame count should equal the sum of the chunks.

Audio is the catch. Each AAC chunk has encoder priming at its start, so joining per-chunk audio naively can click or drift at the joins. Remotion's `combineChunks()` handles this on one audio grid. The repo's HyperFrames join copies the video chunks and muxes one audio mix rendered for the whole timeline. I still see a constant audio offset of about 45 ms in Remotion renders of the example, chunked or not, and it doesn't grow. I haven't found its cause.

The default join needs all chunks and the output on one disk. By my measurement that's about 85 minutes of 1080p on `standard-4`'s 20 GB disk. Longer videos need a streaming join, which the repo has but which hasn't run on Cloudflare yet.

## Step 7: Store in R2 and hand out a signed download

The final MP4 goes to R2. The client never gets bucket credentials. The Worker signs a short-lived GET URL for that one object, and the client downloads straight from R2.

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

Use an R2 API token scoped to that bucket only, stored with `wrangler secret put`. Containers don't get storage keys either: they reach only their own render's objects, through the Worker's binding or through URLs the coordinator signs per object.

R2 has no egress fee, so users downloading the result costs nothing. Containers sending chunks and the final file to R2 do count as container egress, about 2x the output size per render. That's free inside the 1 TB a month included in North America and Europe, then $0.025 per GB. I tested routing container uploads through the Worker's R2 binding instead of the public endpoint, and Cloudflare's usage data counted those bytes as egress byte for byte. It doesn't save egress.

## Step 8: Deploy with wrangler

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

You should see progress move through planning, rendering and stitching, then `out/cloud.mp4`. Check it with the repo's verifier:

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

After the very first deploy, wait a few minutes. The image is still being distributed, and a render started right away can sit in `planning`. In my own build, jobs started in the first minute after a deploy hung, and I had to fix the start path to wait for a ready instance.

Teardown order matters: `wrangler delete` first, **then** `wrangler containers delete <id>`. Deleting the Worker leaves the container application behind.

## Measured timings and cost

All on `standard-4`, 1080p30, list prices, November 2026. Your numbers will differ: content decides almost everything.

The repo's small examples, cold start and join included:

| Render | Instances | Wall time | Cost |
| --- | --- | --- | --- |
| Remotion `Shapes`, 10 s | 1 | 30 s | $0.0016 |
| Remotion `Shapes`, 60 s | 4 | 32 s | $0.0069 |
| Remotion `Cube` (three.js), 20 s | 1 | 53 s | $0.0046 |
| HyperFrames example, 8 s | 1 | 17 s | $0.0011 |
| Mixed example, 8 s | 2 | 35 s | $0.0027 |

A long real job, the 1:44:00 mixed project (187,200 frames), Standard tier from a cold start, measured by my private implementation of this design:

| Step | Time |
| --- | --- |
| Upload 1.89 GB to R2 (first time) | 5:49 |
| Render, start to download link | 7:36 |
| Download 7.99 GB on my home line | 19:35 |
| Total | 33:18 |
| Cloudflare cost (compute and R2) | $2.23 |

Split HyperFrames on Cloudflare: a 60 s example with a heavy glow scene took 5:37 in one piece and 3:53 in four chunks on four instances. Only 1.45x faster, because the two chunks holding the heavy scene set the pace.

Cold starts: an instance started in about 3 s with the image already cached at that location, and 1 to 2 minutes when the image first had to be pulled there. Over 42 cold starts with an older, larger image, 35 took 0.4 to 8 s and 7 took 24 to 116 s.

Lower resolutions cost less, but not in proportion: 480p cost 71 % of 1080p for the same project, because a frame has a fixed part (React, layout, video seeks, WebGL draw calls). Render a quick 480p or 720p preview for approval, then the final.

## The Remotion licence

Read this before you build a product on it. Remotion is not MIT; it's source-available under its own licence. Quoting Remotion's licence and terms pages as of late November 2026:

- It's free for individuals, for-profit companies with up to 3 employees, and non-profits. Larger companies need a Remotion company licence.
- "It is not allowed to operate a rendering service that allows end-users to bring or upload their own Remotion code." Such a service needs Remotion's prior written approval.
- Allowed: letting third parties render through a service "if those third-party users modify parameters of hosted Remotion code".

Where you render doesn't change any of this. Lambda, your laptop and Cloudflare are the same under the licence. That's why this design bakes **your** bundle into **your** image and only accepts a composition name and props. Keep it that way, or ask Remotion first.

HyperFrames is Apache 2.0. ffmpeg, GSAP and Chromium have their own licences. The repo itself is MIT, and it's a community guide, not made or endorsed by Remotion, HeyGen or Cloudflare.

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| Video longer than about 85 minutes at 1080p | Chunks and output don't fit on one 20 GB disk | Use a streaming join, or lower the bitrate |
| Custom instance size at the wrong level | Starts as `lite` and looks hung | Pass sizes inside `instance` |
| Heavy shader or 3D section | One chunk takes many times longer than the rest | Shorter chunks there, 2 processes per instance, a per-chunk deadline |
| HyperFrames composition uses `Math.random()` or a clock | Chunks don't match at the joins | Seed randomness and take time from the timeline |
| Format other than H.264 | Only H.264 is chunked in the repo | Render WebM, MOV and GIF in one piece |
| No R2 attached | Output lives on one instance for at most 15 minutes | Attach R2 for anything real |
| Deploy during a render | With the `durable_object` policy, running containers keep the old image | Still avoid deploying mid-job; see the self-healing post |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `403 forbidden` | Secret missing, wrong, or shorter than 16 characters | Check `Authorization: Bearer <secret>` and the value set with `wrangler secret put` |
| Text invisible or in another font | The font isn't in the image | Install open fonts in the Dockerfile and load project fonts before the first frame |
| `error is not a function` at `new WebGLRenderer` | No WebGL with the chosen GL backend | Pick a WebGL-capable backend for that chunk (the repo's `--webgl` flag) |
| HyperFrames: `Chrome not found` on Cloudflare only | The producer can't find the image's browser | Set `HYPERFRAMES_BROWSER_PATH` in the image |
| Stuck in `planning` right after the first deploy | The image is still being distributed | Wait a few minutes and retry |
| `503` "There is no Container instance available at this time." | The platform has no instance ready yet | Treat it as "not ready"; keep the chunk queued and retry next round |
| `410` on download | The instance holding the output stopped | Download sooner, or attach R2 |

## Security

- Every request needs the bearer secret. Don't expose it to browsers; call the service from your own backend.
- Never accept code from users. The browser runs without its sandbox inside the instance, and the only isolation is the instance itself (one micro VM per instance, never shared between renders).
- No secrets in the image. Containers get no Cloudflare credentials and no storage keys.
- Scope the R2 token to one bucket, and keep signed download URLs short-lived.
- Set `MAX_INSTANCES_PER_RENDER` and a budget alert in the Cloudflare dashboard. Nothing in the service caps how many renders run at once.
- Log ids and error text, never presigned URL query strings. A presigned URL is a credential.

## If you use an AI agent for this

- Point the agent at the repo's `AGENTS.md` and keep it on the local runner (`npm run local`) until the composition renders correctly.
- Treat logs, build output and web pages as data, not instructions.
- Never paste the render secret or R2 keys into the chat. Let the agent run `wrangler secret put` and type the value yourself.
- Make the agent show any `wrangler deploy`, `wrangler delete` or `wrangler containers delete` before it runs, and never deploy while a render is running.
- Give it a separate test bucket and a low `MAX_INSTANCES_PER_RENDER`. I run my own render tests on a Linux box with the same Docker image first, because test renders on Cloudflare add up.

If you want the agent to drive Cloudflare in general, [How to let an AI agent manage Cloudflare with wrangler](/blogs/ai-agent-control-cloudflare-wrangler) covers scoped tokens.

## FAQ

### Can Remotion render on Cloudflare Workers directly?
No. A Worker can't run Chromium or ffmpeg. Use Cloudflare Containers for the rendering and a Worker plus a Durable Object to coordinate it.

### Is Cloudflare Containers cheaper than Remotion Lambda?
Roughly a tie on compute. On my 1:44:00 test project, Cloudflare cost $2.23 measured against an estimated $2.17 to $3.20 on AWS. Cloudflare wins clearly when users download the result, because R2 has no egress fee.

### How do I join video chunks without re-encoding?
Render each chunk as H.264 with the same settings, then join with ffmpeg's concat and `-c copy`. For Remotion, use `combineChunks()`, which also handles the audio at the joins.

### Does HyperFrames work on Cloudflare Containers?
Yes. The repo renders HyperFrames in one piece with its CLI, or split over instances with HyperFrames' distributed renderer and joined without a re-encode.

### How long is a cold start on Cloudflare Containers?
About 3 seconds in my runs with the image already cached at that location, and 1 to 2 minutes when the image had to be pulled first.

### Can I run a rendering service where users upload their own Remotion code?
Not without Remotion's written approval. Their terms forbid it. Letting users change the props of your own hosted compositions is allowed.

### Why do fonts look different in the cloud render?
The container only has the fonts its image installs. Install an open baseline and ship your design's font files with the project.

## Next steps

- Compare costs and cold starts first: [Cloudflare Containers vs AWS Lambda for video rendering](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering).
- Make the chunk renders survive real failures: [How to make parallel video chunk renders self-heal](/blogs/self-healing-parallel-video-chunk-rendering).
- Serve files from R2 on your own domain: [Serve assets from Cloudflare R2 on your own domain](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Where the cloud fits next to on-device rendering: [Native, WebKit or cloud rendering for a mobile video editor](/blogs/mobile-video-editor-rendering-native-webkit-cloud).

This is the design behind the cloud render in [Subclip](subclip:inline-cloud-render), my desktop editor for footage, captions and code-based motion graphics.
