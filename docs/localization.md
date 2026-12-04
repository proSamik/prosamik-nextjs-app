# Localization

Enabled languages: English (default, no URL prefix) and Spanish (`/es/...`).

## What is translated

| Translated (every enabled language) | English only |
| --- | --- |
| `/`, `/about`, `/projects`, `/projects/<slug>`, `/milestone/<year>`, `/milestone/<year>/<slug>`, `/consistency`, `/consistency/<platform>`, `/blogs`, `/blogs/page/<n>`, `/blogs/<slug>` (only posts with a translation) | `/t/**` and `/random-thoughts/**` (stored in the database), admin, API, embed cards, agent Markdown (`*.md`, `/llms.txt`) |

Slugs never change between languages: `/projects/subclip` and `/es/projects/subclip` are the same page.

## Where things live

- `src/lib/i18n/config.ts`: `ENABLED_LOCALES`, `LOCALE_NAMES`, `localizePath`, `languageAlternates` (hreflang), `isTranslatedPath`.
- `src/lib/i18n/site-strings.ts`: UI copy for nav, footer, home, about, projects, journey, newsletter, email reveal.
- `src/lib/i18n/blog-strings.ts`: UI copy for the blog (index, post, pagination, search, promos, switcher).
- `src/lib/i18n/consistency-strings.ts`: UI copy for `/consistency` (cards, calendars, share menu). The shared client components read the language from the URL, so admin and embeds stay English.
- `src/data/i18n/<locale>/`: long-form translations. `projects.ts` (project stories), `timeline.ts` (journey periods and chapters), `milestoneSummaries.ts`. Merged over the English source in `src/lib/i18n/site-data.ts`.
- `content/blogs/<slug>/<locale>.md`: translated posts. Same frontmatter keys and order as `en.md`; translate `title`, `seoTitle`, `description`, `category`, keywords and blurbs; keep dates, `order` and `related`. The FAQ heading for Spanish is `## Preguntas frecuentes`.

## Routes

- English pages are the unprefixed routes in `src/app/` (unchanged URLs).
- Other languages are real routes under `src/app/[locale]/`. Both call the same views in `src/site/`, passing the locale.
- `app/[locale]/layout.tsx` builds only `PREFIXED_LOCALES`; any other first segment is a 404 (`/en/...` too, so English has one URL).
- `/es/blogs/<slug>` without `es.md` redirects (307) to the English post. `/es/blogs` lists only Spanish posts.
- `<main lang>` and `document.documentElement.lang` follow the page's language.

## Language switcher

`src/components/layout/LanguageSwitcher.tsx`, placed after "Let's talk" in the header (inside the menu on mobile).
It shows only on translated pages, and on a blog post only when the post exists in more than one language. Logic is in `src/lib/i18n/switcher.ts`.

## Sitemaps (one per section and language, like Subclip)

`/sitemap.xml` is an index of:

- `/sitemap-pages.xml`, `/sitemap-pages-<locale>.xml`: home, about, projects, journey, consistency.
- `/sitemap-blogs.xml`, `/sitemap-blogs-<locale>.xml`: blog index, later pages and the posts written in that language.
- `/sitemap-thoughts.xml`: `/t/<slug>` notes from the database.

Every translated URL carries its full hreflang set (`en`, `es`, ..., `x-default`).

## Adding a language (example: French)

1. Add `'fr'` to `ENABLED_LOCALES` in `src/lib/i18n/config.ts`.
2. Add `fr` entries to `site-strings.ts`, `blog-strings.ts` and `consistency-strings.ts`.
3. Add `src/data/i18n/fr/{projects,timeline,milestoneSummaries}.ts` and register them in `src/lib/i18n/site-data.ts`.
4. Copy `src/app/sitemap-pages-es.xml` and `src/app/sitemap-blogs-es.xml` to `-fr` and change the locale; add `/sitemap-blogs-fr.xml` to `outputFileTracingIncludes` in `next.config.ts`.
5. Translate posts as `content/blogs/<slug>/fr.md`.

`npm run test:blogs` checks the strings exist, the SEO lengths, the sitemap routes, project translations and every translated post.
