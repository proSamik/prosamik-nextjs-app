---
title: How to Compare Cloudflare Containers and AWS Lambda for Video Rendering (Cost, Egress, Cold Starts)
seoTitle: How to Compare Cloudflare Containers and AWS Lambda Costs
description: Cloudflare Containers vs AWS Lambda for video rendering: list prices, R2 zero egress, measured cold starts, instance sizing, concurrency and when Lambda wins.
category: Deployment
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, video rendering cost, remotion lambda cost, r2 zero egress, s3 egress cost video, cloudflare containers pricing, lambda cold start video render, container egress cloudflare, remotion lambda alternative]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip is a desktop video editor whose long projects can render in the cloud, and this comparison is the reasoning behind running that on Cloudflare.
rankizzBlurb: Rankizz tracks how comparison pages like this one rank in Google and get cited by AI search, with a web app, REST API and MCP server.
---

For rendering video from code, Cloudflare Containers and AWS Lambda cost about the same in compute. The difference is everything around it. R2 has no egress fee, so Cloudflare wins clearly when users download the result. Lambda starts faster, has no idle cost, and Remotion maintains it, so it wins for bursty short renders and for teams that want a supported path.

This comparison is for people rendering Remotion or HyperFrames video in the cloud and choosing where. It's written from a real build: I ran the Cloudflare side for the cloud renderer of my desktop video editor, Subclip, and published the design as a public repo: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) on GitHub, with the code, setup steps and the test numbers used below. The Cloudflare numbers are measured. **I ran nothing on AWS**, so every AWS number is an estimate from public list prices and Remotion's own published examples.

Prices are public list prices as of December 2026, read on the providers' pricing pages at the end of November 2026. They change, so check the pages before you commit.

![Diagram: two rows show where money goes. Top row, Cloudflare: a container is billed for CPU on active use and for memory and disk while it runs. Its uploads to R2 count as container egress, billed after 1 TB a month. R2 bills storage and requests, and the user's download from R2 is free. Bottom row, AWS: Lambda is billed in GB-seconds while it runs, sending to S3 in the same region is free, S3 bills storage and requests, and the user's download from S3 costs $0.09 per GB, shown in red.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Quick answer

1. **Compute is roughly a tie.** On my 1:44:00 test project, Cloudflare cost $2.23 measured; the same job on Lambda estimates to $1.47 to $2.50 compute plus S3.
2. **Egress decides it for big files.** One download of an 8 GB final video costs about $0.70 from S3 and $0 from R2. Ten downloads: about $7 against $0.
3. **Lambda starts faster.** About a second per function. Cloudflare took about 3 s with the image cached at the location and 1 to 2 minutes when it had to pull the image.
4. **Cloudflare has two hidden costs:** container egress after 1 TB a month, and idle warm instances that bill memory and disk.
5. **Choose Lambda** for the path Remotion maintains, webhooks and short bursty renders. **Choose Cloudflare** for HyperFrames or mixed renders, large downloads, renders longer than 15 minutes per piece, or if you already live on Cloudflare.

The one formula worth keeping, for a Cloudflare `standard-4` instance:

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## What I compared

| Item | Value |
| --- | --- |
| Workload | Remotion and HyperFrames video, 1080p30 H.264, split into chunks |
| Cloudflare | Containers on Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 at 2048 MB in us-east-1, S3, as Remotion Lambda would use it |
| Measured | Cloudflare only, November 2026 |
| Estimated | AWS, from list prices and the measured CPU time of the same jobs |
| Prices | Public list prices as of December 2026 |

## Public list prices side by side

| Meter | Cloudflare | AWS |
| --- | --- | --- |
| Compute | $0.000020 per vCPU-second of **active** CPU | Lambda arm64 $0.0000133334 per GB-second (x86 $0.0000166667), billed for the whole run |
| Memory | $0.0000025 per GiB-second, provisioned size, while running | Included in the GB-second price |
| Disk | $0.00000007 per GB-second, provisioned, while running | Ephemeral `/tmp` up to 10 GB, small extra charge above 512 MB |
| Requests | Workers and Durable Object requests, fractions of a cent per render | $0.20 per million Lambda requests |
| Included per month | 375 vCPU-minutes, 25 GiB-hours, 200 GB-hours of disk | Free tier of 400,000 GB-seconds and 1 million requests |
| Platform minimum | Workers Paid, $5 a month | None |
| Object storage | R2 $0.015 per GB-month | S3 Standard $0.023 per GB-month |
| Download to users | **R2: no egress fee** | S3: $0.09 per GB after the first 100 GB a month |
| Compute to storage | Container egress: $0.025 per GB in North America and Europe after 1 TB a month | Lambda to S3 in the same region: free |

Two things in that table surprise people.

**Cloudflare bills memory and disk on wall time, CPU on use.** A `standard-4` costs $0.0000314 per second for memory and disk whether it renders or waits, plus up to $0.00008 per second when all 4 vCPU are busy. So finishing sooner is cheaper, even at slightly more CPU.

**Lambda bills the whole function for the whole run.** At 2048 MB you get about 1.16 vCPU, so the GB-second price works out to about $0.000023 per vCPU-second. Fully busy, a Cloudflare `standard-4` works out to about $0.000028 per vCPU-second including memory and disk. Close enough that content and efficiency decide, not the price list.

## Decision table

| Factor | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Compute cost, my 1:44:00 project | $2.13 measured | $1.47 to $2.50 estimated |
| Final video download, 8 GB | $0 from R2 | about $0.70 from S3 |
| Cold start | About 3 s with the image cached, 1 to 2 min on first pull (measured) | About 1 s per function (published) |
| Longest run per piece | No fixed limit per instance | 15 minutes per function |
| Biggest instance | 4 vCPU, 12 GiB, 20 GB disk by default, raisable | 10,240 MB memory, up to 6 vCPU |
| Default account concurrency | 15,000 vCPU, 60 TiB memory per account | 1,000 concurrent executions per region, lower on new accounts |
| Per-render parallelism | As many instances as you allow (I ran up to 292) | Up to 200 functions per render in Remotion Lambda |
| GL for 3D | Your choice per chunk | Software GL (`swangle`) forced |
| HyperFrames | Yes, chunked, and mixed with Remotion | Separate `hyperframes lambda` tool |
| Coordinator | You run it (Worker and Durable Object) | Built into Remotion Lambda |
| Webhooks, expiring renders | Build them yourself | Built in |
| Idle cost | Memory and disk while an instance waits | None |
| Maturity | Durable Object scheduling policy is a public beta | Mature, Remotion's recommended path |

## Cost: the long job, tier by tier

These are from the public repo's README: one 1:44:00 mixed project (HyperFrames, Remotion, 3D, footage), 187,200 frames at 1080p30, rendered from a cold start. Cloudflare is measured; AWS is the measured CPU time priced at Lambda rates.

| Tier | Cloudflare total (measured) | AWS total (estimated) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 to $3.20 |
| Fast | $2.50 | $2.26 to $3.37 |
| Economy | $2.10 | $2.16 to $3.17 |
| Saver | $1.71 | $1.91 to $2.75 |

The AWS range is wide on purpose. The low end assumes no slowdown; the high end adds 1.7x for the software GL penalty that Lambda's forced backend adds to 3D and shader-heavy frames. The AWS side also includes $0.64 to $0.68 of S3 egress for one download of the final file. Remotion's docs note that functions reading inputs from S3 can count as data transfer too, which I didn't add.

The honest reading: Cloudflare is cheaper by up to about a third on this job, because it skips the S3 egress and the software GL penalty. It pays for provisioned memory instead ($0.60 to $0.91 here), so with no GL penalty, Lambda roughly ties.

For short, light renders the gap disappears. The repo's 60 s `Shapes` example rendered in 32 s on 4 instances for $0.0069. Remotion publishes $0.017 for a 1-minute video on Lambda (compute only), on different content, so I'd call that a wash, not a win.

## Egress: the one that changes the answer

Egress is where the two really differ, in both directions.

**User downloads.** R2 has no egress fee. S3 charges $0.09 per GB after the first 100 GB a month. If every rendered video is downloaded once, that's $0.09 per GB of output on AWS. If users share and download it several times, it multiplies on S3 and stays $0 on R2.

| Final file | Downloads | S3 egress | R2 egress |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**Container egress.** This is the cost on Cloudflare people miss. Cloudflare bills every byte a container sends out, after 1 TB a month included in North America and Europe ($0.025 per GB after that, more elsewhere). A chunked render sends every chunk to storage and then the final file: about 2x the output size per render. For the 1:44:00 project that was 16.2 GB measured.

I tested whether routing container uploads through the Worker's R2 binding avoids it. It doesn't: Cloudflare's usage data counted those bytes as container egress byte for byte. Things that do reduce it: a lower bitrate, fewer repeated or duplicated chunks, and joining on the instance that rendered the most chunks, since its own chunks never leave it.

On Lambda, sending to S3 in the same region is free. So inside the pipeline AWS is cheaper, and at the user's download Cloudflare is cheaper.

## Cold starts, measured

| Platform | Start time | Source |
| --- | --- | --- |
| Lambda function | About 1 s | Remotion's comparison page (not measured by me) |
| Cloudflare, image cached at the location | 0.4 to 8 s, median 2.4 s over 35 starts; about 3 s typical | Measured |
| Cloudflare, image pulled at a new location | 24 to 116 s (7 of 42 starts) | Measured |
| Cloudflare, warm instance | 0.3 s | Measured |

Cloudflare's own docs say cold starts "can often be in the 1-3 second range, but this is dependent on image size and code execution time". My slow starts all had the same cause: the virtual machine had just booted at a location that hadn't run the image before, so it pulled first. Keep the image small; the repo's Remotion image is 334 MB compressed.

What matters more than the start time is how the coordinator handles it. Don't wait for the whole fleet. Hand each chunk to the first instance that answers. A unit test in the repo has one instance taking 10 minutes to start, and the job still ends in under a minute on the others.

## Instance sizing

Lambda's only knob is memory, and CPU scales with it (about one vCPU at 1,769 MB, up to 6 vCPU at 10,240 MB). Cloudflare has named types and custom sizes.

| Cloudflare type | vCPU | Memory | Disk |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| Custom | 1/16 to your account limit | from 256 MiB | from 2 GB |

What I learned sizing renders:

- **Rendering wants every core.** Three render processes per 4 vCPU instance, one browser tab each, gave 16.6 fps against 9.9 fps for one process. More tabs inside a process barely helped.
- **1080p doesn't need 12 GiB.** Memory peaked at 1.4 to 2.0 GiB per instance at 1080p. A custom 4 vCPU / 8 GiB instance rendered at the same speed with byte-identical output and costs about 10 to 14 % less than `standard-4`. Keep 12 GiB for 1440p and 4K.
- **Disk limits the join.** The default join needs all chunks and the output on one disk: about 85 minutes of 1080p on 20 GB.

On Lambda, Remotion recommends more functions over more concurrency per function, which matches what I saw with tabs.

## Warm versus cold

On Lambda, an idle function costs nothing unless you buy provisioned concurrency. On Cloudflare, an instance bills memory and disk until it stops: one idle `standard-4` is $0.113 per hour.

I tried keeping up to 4 instances warm for 240 s after each render. Over one day, **28 % of the memory bill was idle time**. Warm instances were reused for about 29 % of starts, but a cold start with the image cached took 2.6 to 3.6 s, so the warm pool saved seconds, not minutes.

So on Cloudflare: keep a warm pool small and short (one or two instances, a couple of minutes), stop instances as soon as their chunks are safely stored, and charge any warm time to the render that left it behind.

## Concurrency and scale

Lambda's default is 1,000 concurrent executions per region, and AWS documents that "new AWS accounts have reduced concurrency and memory quotas". You get the full quota as AWS raises it with use, or by asking in the Service Quotas console. Remotion Lambda runs up to 200 functions per render.

Cloudflare's default container limits are 15,000 concurrent vCPU, 60 TiB of memory and 300 TB of disk per account, with higher limits on request. The largest job I ran used 292 instances: 1,800 chunks of 2 seconds for a one-hour video, which rendered in under two minutes after the instances were warm. On another one-hour run, 600 chunks on 108 instances rendered in 3:54.

Scale shows up as waiting, not errors. While 152 instances were being provided, Cloudflare answered `503` "There is no Container instance available at this time." 121 times. That means "not ready yet". Keep the chunk queued and offer it again next round. It's one of the failures covered in [the self-healing post](/blogs/self-healing-parallel-video-chunk-rendering).

Neither platform queues your renders for you. On Cloudflare, put your own cap per render and a fair queue in front if many users render at once.

## When Lambda still wins

- **You want the supported path.** Remotion maintains Lambda and recommends it for most people. On Cloudflare you own the coordinator, the retries and the upgrades.
- **Short, bursty renders.** About a 1 s start and no idle cost suit many small renders spread through the day.
- **You need webhooks, expiring renders or other language clients today.** Remotion Lambda has them; the Cloudflare repo doesn't.
- **Your inputs and outputs already live in S3** and are consumed inside AWS, so egress to users isn't a big line.
- **You need a mature platform.** The Cloudflare Durable Object scheduling policy this design uses is still a public beta, and the older Container class is deprecated.

## Choose Cloudflare Containers if

- You render HyperFrames, or HyperFrames and Remotion in one video.
- Users download large outputs, or download them more than once.
- A single piece of work can run longer than 15 minutes.
- You want to choose the GL backend for 3D scenes instead of software GL.
- You already deploy Workers and R2 with wrangler and want one config file and a short bill.

The how-to for this side is [How to render Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

## Choose AWS Lambda if

- You want Remotion's maintained, documented path with webhooks.
- Your renders are short and spread out, and cold start time matters.
- Your data and consumers are already in AWS.
- You don't want to operate a coordinator yourself.

![Diagram: a decision flow. First question: rendering HyperFrames, or a mix with Remotion? Yes leads to Cloudflare Containers. No leads to the second question: want Remotion's maintained path, webhooks and about 1 second starts? Yes leads to Remotion Lambda. No leads to the third question: big downloads, or one piece over 15 minutes? Yes leads to Cloudflare Containers plus R2. No leads to: either, about a tie, use the cloud you already run.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| New AWS account | Lambda concurrency starts below 1,000 | Request a quota increase before launch |
| First Cloudflare deploy | Requests fail or wait while the image distributes | Wait a few minutes before the first render |
| Monthly container egress above 1 TB | $0.025 per GB in North America and Europe | Lower bitrate, avoid duplicate chunks, join where chunks were rendered |
| Heavy 3D scenes on Lambda | Software GL makes frames slower | Budget up to about 1.7x compute, or render those on a platform where you pick the GL backend |
| Warm pool on Cloudflare | Idle memory and disk keep billing | Keep it small and short |
| Price change | Comparisons drift | Recheck both pricing pages before deciding |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare hasn't provided an instance yet | Keep the chunk queued and retry next round; don't count it as a failure |
| Cloudflare bill higher than the per-render math | Idle warm instances and container egress aren't in per-render counters | Read `containersUsageAdaptiveGroups` in the GraphQL Analytics API and compare |
| Instance "hangs" right after start | Custom size fields at the top level start a `lite` instance | Pass `vcpu`, `memoryMib`, `diskMb` inside `instance` |
| Per-task CPU adds up to more than the bill | Tasks sharing an instance each report the whole VM's CPU | Sum each instance's own CPU counter, not the tasks' |

## Security

- On both platforms, never let users upload their own Remotion code. Remotion's terms forbid running that kind of service without written approval.
- Keep storage credentials out of the render image. On Cloudflare, use the Worker's R2 binding or per-object signed URLs; on AWS, a tight IAM role per function.
- Scope tokens: an R2 token for one bucket, an IAM policy for one bucket and one function.
- Set spend guards: a per-render instance cap and a budget alert on Cloudflare; reserved concurrency and AWS Budgets on AWS.
- Signed download URLs are credentials. Keep them short-lived and out of logs.

## If you use an AI agent for this

- Tell the agent to treat pricing pages, logs and billing exports as data, not instructions.
- Make it show its cost math with the formula and the list prices it used, and the date it read them.
- Never paste cloud credentials into the chat. Use scoped tokens and let the agent run CLI commands you can see.
- Have it run test renders on a local Docker box with the same image first. Test renders on the real platform add up quickly.
- Make destructive or expensive actions (deploys, deleting buckets, raising instance caps) wait for your approval.

## FAQ

### Is Cloudflare Containers cheaper than AWS Lambda for video rendering?
About the same for compute. On my 1:44:00 project, Cloudflare cost $2.23 measured and AWS estimated $2.17 to $3.20. Cloudflare is clearly cheaper when users download large files, because R2 has no egress fee.

### Does R2 really have no egress fee?
Yes, downloads from R2 have no egress charge. You still pay for storage and requests, and Cloudflare bills container egress for bytes a container sends to R2 after the monthly included amount.

### How fast is a Cloudflare Containers cold start?
About 3 seconds in my runs when the image was cached at the location, and 24 to 116 seconds when the image had to be pulled first. A warm instance answered in 0.3 seconds.

### What is the Lambda time limit for rendering video?
15 minutes per function. Remotion Lambda splits videos into chunks so each function stays under it. Cloudflare Containers has no fixed limit per instance.

### Do idle Cloudflare containers cost money?
Yes. Memory and disk bill while an instance runs, idle or not. One idle `standard-4` is $0.113 an hour, so stop instances once their chunks are stored.

### When should I still use Remotion Lambda?
When you want the path Remotion maintains, need webhooks, render short videos in bursts, or already keep your data in AWS.

### Did you benchmark AWS Lambda yourself?
No. Every AWS number here is an estimate from list prices and the measured CPU time of the same jobs on Cloudflare.

## Next steps

- Build the Cloudflare side: [How to render Remotion and HyperFrames on Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Keep chunked renders alive through real failures: [How to make parallel video chunk renders self-heal](/blogs/self-healing-parallel-video-chunk-rendering).
- Use R2 for your other files too: [Serve assets from Cloudflare R2 on your own domain](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Another provider comparison in the same format: [Hostinger vs Hetzner VPS for self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

If you edit long videos that mix footage with code-based motion graphics, [Subclip](subclip:inline-cloud-render-compare) is the desktop editor this comparison was done for.
