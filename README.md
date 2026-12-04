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

## Self-host on Coolify

The short version:

1. Create a Postgres database and an application from this repo in Coolify (Railpack build pack, port `3000`).
2. Set the environment variables (only `NEXT_PUBLIC_SITE_URL` and `DATABASE_URL` are needed for the public site). Set `NODE_OPTIONS=--max-old-space-size=384` as **runtime only**.
3. Add the healthcheck (`/api/health`) and a 4-hourly scheduled task for the GitHub and YouTube sync.
4. Deploy, then run `npm run migrate:db` once.

The full guide, with every variable, the memory settings, cron and troubleshooting, is in **[docs/self-hosting-coolify.md](docs/self-hosting-coolify.md)**.

## Memory on a small VPS

![Where a Next.js app uses memory on a small VPS: at build time, next build runs a main process and N workers of about 1 GB each; 7 workers peaked at 5.9 GB and experimental.cpus 2 peaks at 2.9 GB. At runtime, the Node heap is capped with NODE_OPTIONS as a runtime-only variable, the container gets a memory limit, pages and share images are prerendered, and database reads are cached with unstable_cache and revalidateTag. Under load the server stays at 530 to 580 MB with 0 errors.](docs/images/memory-build-vs-runtime.svg)

The build and the server share one VPS with other apps, so both are capped: `experimental.cpus: 2` in `next.config.ts` for the build, `NODE_OPTIONS` and a container limit for the server. The measurements behind these numbers are in [How to Set Memory Limits for a Next.js App on a VPS](https://www.prosamik.com/blogs/nextjs-memory-limits-vps-coolify).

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

## License

GPL-3.0. See [LICENSE](LICENSE).
