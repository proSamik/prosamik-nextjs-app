---
title: "How to Build Next.js Docker Images on a Mac with Colima (Without Docker Desktop)"
seoTitle: "How to Use Colima Docker on Mac to Build Next.js Images"
description: How I moved Next.js builds off my Coolify VPS to a Linux box, then to my Mac with Docker Desktop and Colima, with every mistake and the build times.
category: Deployment
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-05T04:30:00+05:30
order: 150
readTime: 15 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop alternative, colima vs docker desktop, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack vs docker desktop]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip is a desktop video editor whose website runs on Next.js and Coolify on the same VPS these builds used to slow down.
rankizzBlurb: Rankizz tracks whether your pages rank in Google and get cited by AI search, so a deploy that takes your site down shows up in your numbers.
---

I now build my Next.js Docker images on my Mac with **Colima Docker**, a free command-line Docker Desktop alternative, push them to the GitHub Container Registry (GHCR), and let Coolify only pull and run them. My VPS never runs `next build` anymore. Getting there took three steps: an old laptop running Linux at home, then Docker Desktop on the Mac, then Colima. This post is the whole story, with the numbers, the trade-offs, and every mistake I made on the way.

Why bother? Coolify builds your app on the same server it runs on. My server has 2 vCPUs and 8 GB of RAM and runs more than one app. A Next.js build there took about 3.3 GB of RAM and most of the CPU for over 20 minutes, and while it ran, another app on the same server ran out of memory and served 503s. The fix is simple to say: build somewhere else, and give the server a finished image.

![Diagram, before and after. Before: a git push makes Coolify run next build on the production VPS, which takes about 3.3 GB of RAM for over 20 minutes; another app on the same VPS starves and its health check fails with a 503. After: npm run deploy on the Mac builds a linux/amd64 image on the Mac with Colima or on a home Linux box, pushes it to a private GHCR registry with a commit tag and latest, and calls the Coolify API; the VPS pulls the image and swaps the container only when the new one is healthy, with no build on the VPS.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## Quick answer

1. Write a multi-stage Dockerfile for your Next.js app and build it with `docker build --platform linux/amd64`, because most VPSes are x86_64.
2. On an Apple Silicon Mac, install Colima and start it with Rosetta: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`. It runs the same Docker engine as Docker Desktop, with no app and no menu bar icon.
3. Push the image to a registry. GHCR is free and can be private; log the server in with a token that only has `read:packages`.
4. In Coolify, use the **Docker Image** build pack, turn off deploy on push, and trigger deploys with the API (`POST /api/v1/deploy`).
5. Cap Next.js build workers (`experimental.cpus`) to what your Docker VM's memory can hold, or the build dies with "cannot allocate memory".

## What I'm working with

- **Production:** one VPS with 2 vCPUs and 8 GB of RAM, x86_64, running Coolify with a few Next.js apps.
- **The app in this post:** this site, a Next.js app that pre-renders about 4,800 pages at build time (blog posts in 10 languages).
- **Build machine 1:** an old Intel MacBook Air at home running Ubuntu: x86_64, 4 cores, 7.3 GB of RAM.
- **Build machine 2:** my everyday Mac, Apple Silicon (arm64), 24 GB of RAM.

If your numbers are different, the steps are the same. The memory section in [my Next.js memory limits post](/blogs/nextjs-memory-limits-vps-coolify) explains why builds need so much more RAM than the running app.

## Step 1: build on a Linux box at home

The easiest machine to build on is one with the same CPU architecture as the server. The old laptop is x86_64 like my VPS, so an image built there runs on the server as is.

The deploy script on my Mac does this:

1. Sends the working tree to the box over SSH (`git ls-files` piped into `tar`), so `node_modules`, `.next` and `.env` files stay behind.
2. Sends the build-time env file separately and mounts it as a BuildKit secret, so it never ends up in an image layer.
3. Runs `docker build`, pushes two tags (the commit and `latest`), and calls the Coolify API.

The Dockerfile is a normal multi-stage Next.js Docker setup. The part that matters is the build stage:

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

And the build command:

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` feeds `experimental.cpus` in `next.config.ts`, which sets how many workers pre-render pages. Each one holds its own copy of the app in memory, so this is the number that decides whether a build fits:

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

Result: about **25 minutes** per build (17.5 of them pre-rendering pages with 3 workers), plus about 4 minutes to upload the image from home. Slow, but the VPS stayed calm, and that was the point.

The catch: the laptop has to be on and reachable. My script tries it on the local network first and then through a Cloudflare Tunnel, because the `.local` hostname only resolves over mDNS, which didn't cross between my wired and Wi-Fi networks. That pushed me to look at the faster machine on my desk.

## Step 2: the Mac problem, ARM vs x86

My Mac is Apple Silicon, which is arm64. My VPS is x86_64. Two separate problems come out of that:

1. **macOS can't run Linux containers at all.** Containers share the host's kernel, and macOS doesn't have a Linux kernel. Every Docker tool on a Mac runs a small Linux virtual machine and runs the containers inside it.
2. **That VM is arm64 too.** A plain `docker build` on the Mac produces an arm64 image. Run it on an x86 server and it fails with `exec format error`. You have to ask for the server's architecture with `docker build --platform linux/amd64`.

So the VM has to run x86_64 code. There are two ways:

- **QEMU emulation** translates every instruction in software. It works everywhere, but it's many times slower, and a big Next.js build can take hours or run out of memory.
- **Rosetta**, Apple's x86 translator, can run inside a Linux VM through Apple's Virtualization.framework. It's much faster. Both Docker Desktop and Colima can use it.

![Diagram of the layers on an Apple Silicon Mac: macOS on arm64 has no Linux kernel, so no native containers. Apple's Virtualization.framework runs an arm64 Linux VM with the Docker engine, from Colima (through Lima) or Docker Desktop. Rosetta inside the VM translates x86_64 instructions to ARM quickly, so docker build --platform linux/amd64 runs node, npm and next build as x86_64 code. The result is a linux/amd64 image that runs as is on an x86_64 VPS; an arm64 image would fail there with exec format error. Without Rosetta, QEMU emulation works but is many times slower.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205.svg)

## Step 3: Docker Desktop

Docker Desktop was the obvious first try: `brew install --cask docker-desktop`, start it, build. Rosetta is on by default on Apple Silicon.

It worked, but two things went wrong first:

1. **The build died at page 625 of 4,803** with `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF`. That message says nothing about memory, but that's what it was: the VM had only 3.8 GB (old settings from an earlier install), the Next.js workers filled it, and the Docker engine inside the VM was killed. After I raised the memory to 15 GB in Settings > Resources, the same build passed.
2. **I couldn't script its settings.** Docker Desktop keeps them in a file under `~/Library/Group Containers/`, which macOS protects. From a terminal, reading it fails with `Operation not permitted`. Memory, Rosetta and "start at login" are clicks in the app.

With 15 GB and 3 workers, pre-rendering took **9.6 minutes** and the whole build about **11 minutes**, more than twice as fast as the laptop, even though every instruction goes through Rosetta.

What I didn't like: the whale icon sits in the menu bar the whole time Docker Desktop runs, and it wants to start at login. I only need Docker for a few minutes per deploy. `docker desktop start` and `docker desktop stop` exist, so the script could start and stop it, but it's still a full desktop app for a background job.

## Step 4: Colima, the Docker Desktop alternative I kept

[Colima](https://github.com/abiosoft/colima) is a free, open-source command-line tool that runs a Linux VM with the Docker engine, built on [Lima](https://lima-vm.io/) (Linux virtual machines for macOS). There is no app, no window and no menu bar icon. You use the same `docker` command, the same Dockerfile and the same registry login, and the images come out identical, because the engine inside is the same one Docker Desktop and your Linux server run.

What you don't get: Docker Desktop's dashboard, extensions, Docker Scout and the Kubernetes switch. A build script needs none of them.

Setup:

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` uses Apple's Virtualization.framework, `--vz-rosetta` turns on Rosetta for x86 images, and the settings are just flags, so a script can set them. The first `colima start` creates the VM; later starts reuse it.

In my deploy script the Mac build starts the VM, builds and stops it again, even when the build fails:

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Colima build times

| Setup | Workers | Pre-rendering | Whole build |
| --- | --- | --- | --- |
| Colima, 12 GB | 3 | 13.4 min | about 14 min |
| Colima, 16 GB | 4 | 6.6 min | 8 min 22 s |
| Colima, 16 GB | 8 | 9.5 min | about 11 min |

More workers isn't faster: with 8, the workers, the main Next.js process and Rosetta all compete for the VM's 8 CPUs, and pre-rendering took 9.5 minutes instead of 6.6. Four is the sweet spot on this Mac.

With 16 GB and 4 workers, a full deploy (build, upload to GHCR, Coolify swap) takes about **12 minutes**. On the home laptop it took about 30, and on the VPS itself it took 20+ minutes while breaking the other app. During the build the VM uses 16 of my Mac's 24 GB; when it's stopped it uses nothing.

## Colima vs Docker Desktop vs a Linux box

| | Linux box at home | Docker Desktop | Colima |
| --- | --- | --- | --- |
| Builds x86 images | Natively | Through Rosetta | Through Rosetta |
| Whole build (this site) | ~25 min | ~11 min (15 GB) | ~8.5 min (16 GB) |
| GUI or menu bar icon | None | Yes, while running | None |
| Settings from a script | Yes | No (protected file) | Yes (flags) |
| Needs to be on and reachable | Yes | No | No |
| Uses your Mac's RAM | No | Yes, while running | Yes, while running |
| Price | Hardware you already have | Free for personal and small business use | Free, open source |

**OrbStack** is the other popular Docker Desktop alternative (and "orbstack vs docker desktop" is a common search). It's a polished, fast Mac app with Rosetta support, free for personal use. I didn't test it, because I wanted no GUI at all, and Colima gives me exactly that.

## How Coolify fits in

Coolify can run a prebuilt image instead of building from Git. Four things to set up, and each one cost me a failed attempt.

**1. A private image needs a registry login on the server.** My GHCR package is private, so Coolify's pull failed until the server was logged in. Use a GitHub token with only `read:packages`, and log in as the user that runs Docker for Coolify, which is root on a standard install:

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

My first try as a normal user failed with `error saving credentials: ... permission denied`, because that user's `~/.docker` folder belonged to root. The build machine needs a separate token with `write:packages` to push.

**2. The build pack can't be switched on an existing app.** I tried to change my app from Railpack to Docker Image through the Coolify API and got `The selected build pack is invalid`. Creating a new Docker Image app and moving the domains works, at the cost of a minute of downtime and copying every env var. I changed the setting in Coolify's own database instead, after saving a backup of the row. That works, but it's a direct edit of a production database: only do it if you're comfortable undoing it.

**3. Coolify's health check needs curl inside the container.** It runs `curl` (or `wget`) inside your container. The `node:*-slim` images have neither, so every deploy would be marked unhealthy and rolled back. Add one line to the runtime stage:

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. Deploy with the API, and turn off deploy on push.** Otherwise every `git push` starts a deploy. The deploy endpoint takes POST now; a GET returns `405` with `This endpoint has changed to a POST request.`:

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

The token only needs the **deploy** permission. I keep it in the project's gitignored `.env`, and `.env.example` documents the variable with a placeholder.

## The deploy script's order

`npm run deploy` picks where to build, and Coolify never builds:

![Diagram of what npm run deploy does: if Colima or Docker Desktop is on this Mac, build on the Mac (start the VM, build linux/amd64, retry once if it fails, push, stop the VM). If not, try the home Linux box on the LAN, then through a Cloudflare Tunnel, and build there (send the source, build, push, prune). If neither works, stop with an error and the site keeps the current image. Both builds end with a Coolify API deploy: the VPS pulls latest and swaps the container when it is healthy. Coolify never builds; a git push only backs up the code.](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` forces the Linux box, which I use while the Mac is busy recording. If everything fails, nothing is lost: the live site keeps the image it already has. To roll back, set Coolify's image tag to an older commit tag and redeploy.

## Mistakes I made, and the fixes

| What happened | Cause | Fix |
| --- | --- | --- |
| Another app on the VPS served 503s during every deploy | `next build` on the 8 GB server took about 3.3 GB and most of the CPU for 20+ minutes | Build elsewhere, pull an image |
| First build failed: "Google OAuth is not configured" | The build needs server-side env vars that only Coolify had | `.env.build` mounted as a BuildKit secret |
| The image was 3 GB in one layer, so every push uploaded 3 GB | Dependencies and the app in the same `COPY` | Separate production-deps stage, `COPY --exclude=node_modules --exclude=.next/cache`: two layers of 649 MB and 1.1 GB, 2.7 GB in total |
| `ssh` to the home box failed | The `.local` name only resolves over mDNS | Fall back to a Cloudflare Tunnel |
| Mac build died with `error reading from server: EOF` | Docker VM out of memory (3.8 GB) | More VM memory; cap workers |
| Couldn't change Docker Desktop settings from the terminal | macOS protects its settings file | Colima: settings are flags |
| A test build of a bigger app died at "Collecting page data using 7 workers" with `cannot allocate memory` | Next.js starts one worker per CPU minus one; 8 CPUs meant 7 copies of a large server bundle | Cap `experimental.cpus` (2 workers fit in 12 GB) |
| The first build after every Colima start failed: Google Fonts downloads ended with "issue establishing a connection" | Right after a start, the first x86 programs run slowly under Rosetta (empty translation cache), and the font download gives up; a second try always worked | Warm up before building: run a short x86 Node container that fetches from Google Fonts. The build still retries once as a backup |
| `colima delete` freed almost no disk | Colima keeps the data disk by default | `colima delete --data` |
| After uninstalling Docker Desktop, registry logins broke | `credsStore: desktop` points to a helper that ships with Docker Desktop | `brew install docker-credential-helper`, set `"credsStore": "osxkeychain"`, log in again |
| Deploy step returned 405 | Coolify's deploy endpoint is POST now | `curl -X POST` |

## Pros and cons of building on your Mac

**Pros**

- Fast: 8.5 minutes for a build that took 25 on the home laptop and 20+ on the VPS.
- The VPS only pulls and runs images, so a deploy can't starve the other apps.
- No GitHub Actions minutes, and no extra machine that has to be on.
- Every build has a commit tag, so rolling back is choosing an older tag.

**Cons**

- The Mac is busy for those minutes: fans, and 16 GB of RAM.
- Disk: the VM disk and build cache take space. My free disk went from 46 GB to 11 GB after testing a second, bigger app; `colima delete --data` gave it back.
- Uploading a 1 GB layer from a home connection takes a few minutes.
- You own the pipeline: when Coolify or GHCR changes something (like the POST endpoint), the script needs a fix.

## Testing a bigger app first

Before moving a second app to this setup, I built it once on Colima. Two lessons:

1. **Watch the worker count.** Next.js uses one worker per CPU minus one for page data and pre-rendering. The VPS has 2 CPUs, so it only ever used 1 worker. The Mac VM had 8, started 7, and ran out of memory. With 2 workers the build took 14 minutes; the VPS takes about 40.
2. **Check what your build does besides building.** That app runs database migrations and publishes static assets to a CDN during `docker build`. A test build with production settings would have changed production. I tested with the development `.env` and the CDN upload switched off, then ran the image locally and checked its health endpoint and pages.

## FAQ

### Is Colima the same as Docker?
Colima runs the same Docker engine (`dockerd`) inside a Linux VM, so the `docker` command, Dockerfiles, buildx and registry logins all work the same, and the images are identical. What it leaves out is the desktop app around the engine: the dashboard, extensions and the menu bar icon.

### Colima vs Docker Desktop: which one should I use?
If you want a GUI, extensions or one-click Kubernetes, use Docker Desktop. If you use Docker from the terminal or from scripts, Colima is lighter, has no icon, and its settings are command-line flags. In my builds Colima with 16 GB was the fastest of the setups I tried.

### How do I build a linux/amd64 image on an M1, M2 or M3 Mac?
Run Docker in a VM with Rosetta (Colima: `--vz-rosetta`; Docker Desktop: "Use Rosetta for x86_64/amd64 emulation") and build with `docker build --platform linux/amd64`. Without the platform flag you get an arm64 image that fails on an x86 server with `exec format error`.

### Why did my Docker build fail with "error reading from server: EOF"?
Usually the Docker VM ran out of memory and the engine was killed mid-build. Give the VM more memory or reduce the build's parallelism. For Next.js, lower `experimental.cpus`.

### Can Coolify pull a private image from GHCR?
Yes. Log the server's Docker in to `ghcr.io` with a token that has `read:packages`, as the user Coolify runs Docker as (root on a standard install), then use the Docker Image build pack with your image name and tag.

### Do I still need GitHub Actions?
No. The image is built on your own machine and pushed straight to the registry. A `git push` only backs up the code.

## Next steps

If your Next.js app keeps running out of memory on the VPS itself, read [how I set memory limits for Next.js on Coolify](/blogs/nextjs-memory-limits-vps-coolify) and [the heap out of memory watchdog](/blogs/nextjs-heap-out-of-memory-coolify-watchdog). If a Coolify deploy keeps failing its health check, [this post on Coolify health checks](/blogs/coolify-healthcheck-nextjs-docker-railpack) covers the common causes.
