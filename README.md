# prosamik.com

The source of [prosamik.com](https://www.prosamik.com): Samik's portfolio, project stories, journey timeline, public consistency tracker, and a blog of 130+ developer guides, all in 10 languages. It runs on a single self-hosted VPS with Coolify.

![How prosamik.com serves a request: a visitor, crawler or AI agent reaches Coolify and Traefik on one VPS, then Next.js. The proxy sends AI agents and .md URLs to a Markdown twin. Static pages (home, about, projects, journey, blogs in 10 languages, share images, sitemaps, llms.txt) are files on disk. /consistency is dynamic but cached and refreshed by a 4-hourly cron. /t notes, random thoughts, the admin and the MCP endpoint are dynamic and use Postgres, Cloudflare R2 and the GitHub and YouTube APIs.](docs/images/request-flow.svg)

## What's in it

| Area | Routes | How it works |
| --- | --- | --- |
| Portfolio | `/`, `/about`, `/projects`, `/projects/<slug>` | Data in `src/data/projects.ts`, views in `src/site/` |
| Journey | `/milestone/<year>`, `/milestone/<year>/<slug>` | Timeline in `src/utils/milestones.ts` |
| Blog | `/blogs`, `/blogs/page/<n>`, `/blogs/<slug>` | Markdown in `content/blogs/<slug>/<locale>.md` |
| Consistency | `/consistency`, `/consistency/<github\|youtube\|subclip>` | GitHub contributions and YouTube uploads, synced into Postgres by a cron |
| Notes | `/t/<slug>`, `/random-thoughts` | Short posts and media stored in Postgres and R2 |
| Embeds | `/embed/...`, `/api/embed/...` | Shareable consistency cards |
| Admin | `/samik-admin` | Private accountability dashboard behind Google sign-in |
| MCP | `/api/mcp` | OAuth-protected MCP server for the accountability data |
| For agents | `/blogs/<slug>.md`, `/llms.txt` | Markdown twins of every post and project story |

Every public page except `/t` and `/random-thoughts` (which live in the database) is available in English, Spanish, French, German, Portuguese (Brazil), Russian, Japanese, Chinese (Simplified), Korean and Vietnamese. English has no URL prefix; the others live at `/es/...`, `/fr/...` and so on.

## Stack

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind CSS 4
- **Postgres** (`postgres` and `pg`), with versioned SQL migrations in `scripts/migrations/`
- **Better Auth** for Google sign-in, OAuth and the MCP endpoint
- **Cloudflare R2** for media, served from a CDN domain
- **next/og** for social share images, **dualmark** for Markdown twins, **marked** for rendering posts
- **PostHog** for analytics, a self-hosted **Plunk** for the newsletter
- **Coolify** on one VPS for hosting, builds, the database, cron and healthchecks

## How the blog and translations work

![How a blog post becomes pages in 10 languages: content/blogs/<slug>/en.md plus es.md to vi.md, and the UI strings and translated project data, feed the shared views in src/site. app/ holds the English routes and app/[locale]/ the other 9. next build prerenders every language and slug, so each post gets a page per language, a share image per language, an entry in the per-language sitemap, and an English Markdown twin and llms.txt entry for agents.](docs/images/content-pipeline.svg)

- A post is one folder: `content/blogs/<slug>/en.md`, plus `es.md`, `fr.md` and so on for translations. There is no registry to edit: the index, sitemaps, `llms.txt`, JSON-LD, hreflang and Markdown twins all read the folder.
- English routes live in `src/app/`. The other languages are real routes under `src/app/[locale]/`. Both call the same views in `src/site/`, so a page is written once.
- UI copy per language is in `src/lib/i18n/locales/<code>.ts`. Long-form project and journey text is in `src/data/i18n/<code>/`.
- Every page and every share image is prerendered at build time (about 4,800 files), so the server mostly serves files from disk.
- `/sitemap.xml` is an index of one sitemap per section and language (`sitemap-pages-<lang>.xml`, `sitemap-blogs-<lang>.xml`, `sitemap-thoughts.xml`).

Read more:

- [content/blogs/AUTHORING.md](content/blogs/AUTHORING.md): writing a post (frontmatter, FAQ, links, privacy checks)
- [docs/localization.md](docs/localization.md): what's translated, routes, the language switcher, adding a language
- [docs/translation-style.md](docs/translation-style.md): how translations should read (transcreate, per-language rules)

## Run it locally

You need Node.js 20.9 or newer and a Postgres database (only for the database-backed pages).

```bash
git clone https://github.com/proSamik/prosamik-nextjs-app.git
cd prosamik-nextjs-app
npm install
cp .env.example .env   # then fill in only what you need
npm run dev
```

Open `http://localhost:3000`. The portfolio and blog work without any environment variables. Database-backed pages need `DATABASE_URL`, and `npm run migrate:db` once.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm run start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |
| `npm run test:blogs` | Blog, i18n, sitemap and SEO tests (every post in every language: lengths, structure, FAQ, privacy) |
| `npm run test:accountability` | Admin, MCP and media tests |
| `npm run migrate:db` | Apply database migrations (explicit, never part of the build) |
| `npm run r2:cors` | Set the R2 bucket's CORS rule for direct uploads |
| `npm run deploy` | Build the Docker image on the home build box, push it to GHCR, and deploy it on Coolify ([Deploy](#deploy)) |
| `npm run deploy:build` | Build the image on the build box only, to check that it builds. Nothing is pushed or deployed |
| `npm run deploy:push` | Build and push the image, without asking Coolify to deploy |

## Self-host on Coolify

The short version:

1. Create a Postgres database and an application in Coolify, port `3000`. Production uses the Docker Image build pack with the image from [Deploy](#deploy); the Railpack build pack from this repo also works, but builds on the server.
2. Set the environment variables (only `NEXT_PUBLIC_SITE_URL` and `DATABASE_URL` are needed for the public site). Set `NODE_OPTIONS=--max-old-space-size=384` as **runtime only**.
3. Add the healthcheck (`/api/health`) and a 4-hourly scheduled task for the GitHub and YouTube sync.
4. Deploy, then run `npm run migrate:db` once.

The full guide, with every variable, the memory settings, cron and troubleshooting, is in **[docs/self-hosting-coolify.md](docs/self-hosting-coolify.md)**.

## Deploy

Production runs a Docker image. The image is built on a home Linux box (x86_64, same as the VPS), pushed to the GitHub Container Registry, and Coolify only pulls and starts it. The VPS never runs `next build`, so a deploy can't starve the other apps on it, and no GitHub Actions minutes are used.

![How prosamik.com is built and deployed: npm run deploy on your Mac sends the source and .env.build over SSH (LAN or Cloudflare tunnel) to a home x86_64 Linux build box, which runs docker build with a layer cache and .env.build as a BuildKit secret. The box pushes the image to the GitHub Container Registry as ghcr.io/prosamik/prosamik-nextjs-app with a commit tag and latest. The Mac then calls the Coolify API to deploy, and the Coolify VPS pulls latest and restarts the Next.js container behind Traefik with runtime env from Coolify. After the build .env.build is deleted from the box and the image holds no secrets. Before, Railpack ran next build on the VPS itself, about 3.3 GB of RAM and most of the CPU for 20 minutes, which starved subclip.app on the same server.](docs/images/build-and-deploy-flow.svg)

### Deploy a change

```bash
npm run deploy
```

The Coolify API token is read from `COOLIFY_TOKEN` in `.env` (gitignored, see `.env.example`). Create one in Coolify under Keys & Tokens with deploy permission, and replace the line in `.env` when you rotate it.

The script (`scripts/deploy.sh`):

1. Picks where to build: `BUILD_HOST` if set, else this Mac (see [Build on the Mac](#build-on-the-mac)), else the `air` SSH host, else `air-tunnel` (the same box through Cloudflare). If none works it stops: Coolify never builds, and the site keeps running the current image.
2. Sends the working tree: tracked files plus new files that aren't gitignored. `node_modules`, `.next` and `.env*` stay on your machine.
3. Sends `.env.build` for the build only, then deletes it from the box when the script ends.
4. Builds the image with `docker build`. The box keeps the Docker layer cache, so a rebuild after a content change skips `npm ci`.
5. Pushes `ghcr.io/prosamik/prosamik-nextjs-app:<commit>` and `:latest`. Uncommitted changes get a `<commit>-dirty-<time>` tag.
6. Asks Coolify to deploy (`/api/v1/deploy`). Coolify pulls `:latest` and restarts the app.

### Build-time variables (`.env.build`)

`next build` reads the database, auth and API settings while it prerenders pages, so the build needs the same server-side variables as production. Keep them in `.env.build` at the repo root (gitignored by the `.env*` rule, keep it `chmod 600`). The script sends it to the build box, and the `Dockerfile` mounts it as a BuildKit secret named `buildenv`, seen as `.env.production` by `next build` only. It is never written into an image layer, so the pushed image holds no secrets. Runtime values still come from Coolify's environment variables.

The variables are the ones listed in [docs/self-hosting-coolify.md](docs/self-hosting-coolify.md), including the public PostHog values (`NEXT_PUBLIC_*` are inlined into the browser bundle at build time). To copy the current production values from the running container:

```bash
ssh <vps> "docker exec \$(docker ps --format '{{.Names}}' | grep ^<coolify-app-uuid> | head -1) env" \
  | grep -E '^(DATABASE_URL|BETTER_AUTH_|GOOGLE_CLIENT_|R2_|GITHUB_|YOUTUBE_|PLUNK_|CRON_SECRET|AUTH_ADMIN_EMAIL|NEXT_PUBLIC_)' > .env.build
chmod 600 .env.build
```

### Settings

Set these in your shell or in `.env.deploy` (also gitignored):

| Variable | Default | What it is |
| --- | --- | --- |
| `COOLIFY_TOKEN` | from `.env` | Coolify API token. Needed for `npm run deploy` only |
| `BUILD_HOST` | the Mac, then `air`, then `air-tunnel` | Where to build: `local` (this Mac) or an SSH host |
| `NEXT_BUILD_CPUS` | `3` | Prerender workers on the build box (about 1 GB each). The build on its own defaults to 2, the limit for a build on the shared VPS |
| `IMAGE` | `ghcr.io/prosamik/prosamik-nextjs-app` | Image name |
| `COOLIFY_URL` | `https://panel.prosamik.com` | Coolify panel |
| `COOLIFY_APP` | `x7z8lp59trw4m5yxq5dve9g7` | Coolify application UUID |

### One-time setup

On the build box (any x86_64 Linux machine you can SSH into):

```bash
sudo apt-get install -y docker.io docker-buildx
sudo usermod -aG docker "$USER"            # then log in again
docker login ghcr.io -u <github-user>      # token with write:packages
```

If `~/.docker` was created by `sudo docker ...`, give it back to your user: `sudo chown -R "$USER": ~/.docker`.

In Coolify, for the application:

1. **Build Pack:** Docker Image, image `ghcr.io/prosamik/prosamik-nextjs-app`, tag `latest`, port `3000`.
2. **Git:** turn off automatic deploys on push, so a push to `main` doesn't start a build on the VPS.
3. **GHCR package:** make it public in the package settings on GitHub, or add a GHCR login on the server, so Coolify can pull it. The package is private, so the server is logged in with a `read:packages` token (as root, because Coolify runs Docker as root): `sudo docker login ghcr.io -u <github-user> --password-stdin`.

### Build on the Mac

`npm run deploy` builds on this Mac first, with [Colima](https://github.com/abiosoft/colima): a command-line Linux VM that runs the normal Docker engine, with no app window and no menu bar icon. The Mac is ARM, so the VM builds `linux/amd64` through Rosetta. It is about twice as fast as the build box (about 11 minutes against 25).

- The script starts Colima for the build and stops it afterwards, also when the build fails. If it was already running, it is left running.
- The first run creates the VM (8 CPUs, 12 GB, 60 GB disk; change with `COLIMA_CPUS` and `COLIMA_MEMORY_GB`). Images and the build cache stay on that disk between builds; `colima delete --data` removes everything.
- Prerender workers follow the VM's memory: about 3 GB each, 1 to 3 workers. `NEXT_BUILD_CPUS` overrides it.
- Without Colima the script uses Docker Desktop if it is installed, and without either it goes to the build box.

One-time setup on the Mac:

```bash
brew install colima docker docker-buildx docker-credential-helper
# in ~/.docker/config.json: "credsStore": "osxkeychain"
pbpaste | docker login ghcr.io -u <github-user> --password-stdin   # token with write:packages
```

Use the build box instead with `BUILD_HOST=air npm run deploy` (or `air-tunnel`), for example while the Mac is busy recording.

### Test the image without deploying

```bash
npm run deploy:build                      # build on the box only
ssh air 'docker run --rm -p 3000:3000 --env-file builds/prosamik-nextjs-app.build.env ghcr.io/prosamik/prosamik-nextjs-app:latest'
```

The second line needs `.env.build` on the box, so copy it first with `scp .env.build air:builds/prosamik-nextjs-app.build.env` and delete it afterwards.

## Memory on a small VPS

![Where a Next.js app uses memory on a small VPS: at build time, next build runs a main process and N workers of about 1 GB each; 7 workers peaked at 5.9 GB and experimental.cpus 2 peaks at 2.9 GB. At runtime, the Node heap is capped with NODE_OPTIONS as a runtime-only variable, the container gets a memory limit, pages and share images are prerendered, and database reads are cached with unstable_cache and revalidateTag. Under load the server stays at 530 to 580 MB with 0 errors.](docs/images/memory-build-vs-runtime.svg)

The build and the server share one VPS with other apps, so both are capped: `experimental.cpus` in `next.config.ts` for the build (2 by default, `NEXT_BUILD_CPUS` on the build box), `NODE_OPTIONS` and a container limit for the server. The measurements behind these numbers are in [How to Set Memory Limits for a Next.js App on a VPS](https://www.prosamik.com/blogs/nextjs-memory-limits-vps-coolify).

## Repository map

```text
content/blogs/<slug>/<locale>.md   blog posts (en + 9 translations)
docs/                              localization, translation style, self-hosting, diagrams
scripts/                           migrations, R2 CORS, test scripts
src/app/                           English routes, API routes, sitemaps
src/app/[locale]/                  the same pages in 9 more languages
src/site/                          shared page views (home, about, projects, journey, blogs, consistency)
src/lib/blogs/                     post loading, SEO, FAQ, share images, Markdown twins
src/lib/i18n/                      locale config, UI strings, translated data, hreflang
src/lib/sitemap/                   sitemap XML builders
src/lib/accountability-*.ts        admin dashboard and MCP server
src/data/                          projects and translated project and journey text
src/proxy.ts                       Markdown twins for agents (Next.js 16 proxy, replaces middleware)
```

## Diagrams

The diagrams in this README are Excalidraw drawings in [`docs/images/`](docs/images/). Each `.svg` has a matching `.excalidraw` file: open it on [excalidraw.com](https://excalidraw.com) to edit, then export it as SVG with the same name.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `next build` runs out of memory | Keep `experimental.cpus` low, and make sure `NODE_OPTIONS` isn't set for the build |
| A translated post redirects to English | The `<locale>.md` file is missing, or its frontmatter fails `npm run test:blogs` |
| Database pages error locally | Set `DATABASE_URL` and run `npm run migrate:db` |
| Stale build output | `rm -rf .next` and rebuild |
| `npm run deploy` says no build host is reachable | `ssh air` needs the box on the same network (its `.local` name only resolves over mDNS); `air-tunnel` needs `cloudflared`. The Mac is tried first when Colima or Docker Desktop is installed. Or set `BUILD_HOST` |
| Mac build is killed or runs out of memory | `colima delete` then deploy with `COLIMA_MEMORY_GB=14`, or set `NEXT_BUILD_CPUS=1` |
| `BuildKit is enabled but the buildx component is missing` | Install `docker-buildx` on the build box |
| `open ~/.docker/buildx/.lock: permission denied` | `sudo chown -R "$USER": ~/.docker` on the build box |
| Build fails with `Google OAuth is not configured` or other missing variables | `.env.build` is missing or incomplete |
| Coolify can't pull the image | Make the GHCR package public, or log the server in to `ghcr.io` |

## License

GPL-3.0. See [LICENSE](LICENSE).
