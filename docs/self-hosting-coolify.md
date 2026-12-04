# Self-host on Coolify

This is how prosamik.com runs in production: one Coolify server, the app built with Railpack, Postgres in Coolify next to it, media on Cloudflare R2. Follow it to run your own copy.

For a longer walkthrough of each Coolify screen, see the blog guides:
[Host Next.js on a VPS with Coolify](https://www.prosamik.com/blogs/host-nextjs-on-vps-with-coolify),
[Move Next.js from Vercel to Coolify](https://www.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify) and
[How to Set Memory Limits for a Next.js App on a VPS](https://www.prosamik.com/blogs/nextjs-memory-limits-vps-coolify).

![Where memory goes at build time and at runtime](images/memory-build-vs-runtime.svg)

## What you need

| Item | Notes |
| --- | --- |
| A VPS with Coolify | 4 GB RAM is the minimum; 8 GB if the same server runs other apps. The build peaks at about 3 GB (see [Memory](#5-memory)) |
| A domain | Point an `A` record for `example.com` and `www.example.com` at the server |
| Postgres | A Coolify database resource on the same server is simplest |
| Optional: Cloudflare R2 | Only for random-thought media uploads and the admin's private media |
| Optional: Google OAuth client | Only for `/samik-admin` and the MCP endpoint |
| Optional: GitHub token and YouTube API key | Only for `/consistency` |

The public site (home, projects, journey, blogs in 10 languages) works with just the app and Postgres. Each optional service only switches on its own feature.

## 1. Create the database

1. In Coolify: **+ New → Database → PostgreSQL**, in the same project and server as the app.
2. Copy its **internal** connection URL (the one with the container host name, not a public port). You'll set it as `DATABASE_URL`.
3. Turn on scheduled backups (to S3 or R2) in the database's **Backups** tab.

## 2. Create the app

1. **+ New → Application → Public/Private repository**, pick this repo and the `main` branch.
2. **Build pack:** Railpack (Nixpacks or a Dockerfile also work; the commands below stay the same).
3. **Port:** `3000`. Build command `npm run build`, start command `npm run start` (Railpack detects both).
4. **Domains:** `https://example.com,https://www.example.com`, and set the www redirect you prefer.
5. **Healthcheck:** enabled, `GET http://localhost:3000/api/health`, expects `200`. Interval 30 s, timeout 5 s, 3 retries, start period 30 s.

## 3. Environment variables

Set these in the app's **Environment Variables** tab. Build-time means "Available at Buildtime" is ticked; everything else is runtime only. Never commit real values.

| Variable | Needed for | When |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL` | Canonical URLs, sitemaps, share images | Build and runtime |
| `DATABASE_URL` | Everything that reads Postgres | Runtime (and build, if pages read the database at build time) |
| `DATABASE_POOL_MAX` | Optional pool size | Runtime |
| `BETTER_AUTH_SECRET` (or `AUTH_SECRET`), `BETTER_AUTH_URL` | Sign-in sessions and OAuth | Runtime |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_ADMIN_EMAIL` | `/samik-admin` (only this email gets in) | Runtime |
| `MCP_RESOURCE_URL`, `MCP_TRUSTED_CLIENT_IP_HEADER` | The OAuth-protected `/api/mcp` endpoint | Runtime |
| `CRON_SECRET` | `/api/cron/*` sync routes | Runtime |
| `GITHUB_TOKEN`, `GITHUB_USERNAME`, `GITHUB_CONTRIBUTIONS_START_YEAR` | GitHub consistency graph | Runtime |
| `YOUTUBE_API_KEY`, `YOUTUBE_HANDLE` | YouTube consistency calendar | Runtime |
| `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, `SECURE_BUCKET` | Media uploads | Runtime |
| `PLUNK_API_URL`, `PLUNK_PUBLIC_API_KEY`, `PLUNK_SECRET_API_KEY`, `PLUNK_NEWSLETTER_EVENT` | Newsletter signup (self-hosted Plunk) | Runtime |
| `NEXT_PUBLIC_POSTHOG_HOST`, `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | Analytics | Build and runtime |
| `NODE_OPTIONS=--max-old-space-size=384` | Caps the server's heap (see [Memory](#5-memory)) | **Runtime only** |
| `ACCOUNTABILITY_REMINDER_DELIVERY_ENABLED` | Keep `false` until a delivery adapter is configured | Runtime |

For Google sign-in, add `https://example.com/api/auth/callback/google` as an authorised redirect URI in the Google Cloud console.

## 4. First deploy and database migrations

1. Click **Deploy**. The first build prerenders about 4,800 pages and share images, so expect several minutes.
2. Run the migrations once, then again whenever a new file lands in `scripts/migrations/`. Either open the app's **Terminal** in Coolify and run `npm run migrate:db`, or set it as the **pre-deployment command**. The runner takes a Postgres advisory lock, so a double run is safe. See `scripts/migrations/README.md`.
3. For media uploads, run `npm run r2:cors` once with the R2 variables set, so the browser can upload straight to the bucket.

## 5. Memory

The build and the running server need separate limits. Measured numbers and the reasoning are in the [memory limits guide](https://www.prosamik.com/blogs/nextjs-memory-limits-vps-coolify).

- **Build:** `next.config.ts` already sets `experimental.cpus: 2`, so `next build` runs 2 static generation workers and peaks at about 2.9 GB instead of about 6 GB.
- **Runtime heap:** `NODE_OPTIONS=--max-old-space-size=384`, runtime only. If the build can see it, `next build` fails with `JavaScript heap out of memory`.
- **Container:** in the app's **Resource Limits**, set maximum memory to about 800 MB to 1 GB (heap cap plus about 400 MB).
- Under load the server sits at about 530 to 580 MB with these settings.

## 6. Scheduled tasks

In the app's **Scheduled Tasks**, run against the app container (not Postgres):

| Name | Frequency | Command |
| --- | --- | --- |
| Sync GitHub and YouTube | `0 */4 * * *` | see `COOLIFY_CRON.md` (a one-line `node -e` call to `/api/cron/consistency` with the `CRON_SECRET` bearer token) |
| Clear build cache (optional) | `0 4 * * *` | `rm -rf /app/.next/cache` (adjust to the image's working directory) |

The sync also clears the cached `/consistency` data, so the pages show the new numbers right after it runs.

## 7. Check it

```bash
curl -sI https://example.com/api/health          # 200
curl -s https://example.com/sitemap.xml | head    # index of sitemap-pages[-xx].xml and sitemap-blogs[-xx].xml
curl -s https://example.com/blogs/<slug>.md | head  # markdown twin for agents
curl -sI https://example.com/es/blogs/<slug>/opengraph-image  # 200 image/png, prerendered
```

On the server, `docker stats` should show the app container well under its memory limit after a few minutes of traffic.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Build fails with `JavaScript heap out of memory` | `NODE_OPTIONS` is visible at build time: untick "Available at Buildtime" |
| Other apps or Postgres restart during deploys | The build is pushing the server out of memory: keep `experimental.cpus` low, or build in CI and deploy an image |
| `/consistency` shows empty cards | `CRON_SECRET`, GitHub or YouTube variables missing, or the sync task hasn't run yet: run it once by hand |
| `/samik-admin` loops back to sign-in | `BETTER_AUTH_URL` doesn't match the domain, or the signed-in Google account isn't `AUTH_ADMIN_EMAIL` |
| 503 "no available server" after a deploy | The healthcheck failed: check `/api/health` from the container and the app logs |
| `relation ... does not exist` in logs | Migrations haven't run: `npm run migrate:db` |
