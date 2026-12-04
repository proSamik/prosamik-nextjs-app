# Localization

Enabled languages (10): English (default, no URL prefix), Spanish `es`, French `fr`, German `de`, Portuguese (Brazil) `pt`, Russian `ru`, Japanese `ja`, Chinese (Simplified) `zh`, Korean `ko`, Vietnamese `vi`. That is Subclip's set plus Vietnamese.

## What is translated

| Translated (every enabled language) | English only |
| --- | --- |
| `/`, `/about`, `/projects`, `/projects/<slug>`, `/milestone/<year>`, `/milestone/<year>/<slug>`, `/consistency`, `/consistency/<platform>`, `/blogs`, `/blogs/page/<n>`, `/blogs/<slug>` (only posts with a translation) | `/t/**` and `/random-thoughts/**` (stored in the database), admin, API, embed cards, agent Markdown (`*.md`, `/llms.txt`) |

Slugs never change between languages: `/projects/subclip` and `/es/projects/subclip` are the same page.

## Where things live

- `src/lib/i18n/config.ts`: `ENABLED_LOCALES`, `LOCALE_NAMES`, `localizePath`, `languageAlternates` (hreflang), `isTranslatedPath`.
- `src/lib/i18n/locales/<code>.ts`: all UI copy for one language (`site`, `blog`, `consistency`), registered in `locales/index.ts`. English is the fallback, defined in the three `*-strings.ts` files below.
- `src/lib/i18n/site-strings.ts`: UI copy for nav, footer, home, about, projects, journey, newsletter, email reveal.
- `src/lib/i18n/blog-strings.ts`: UI copy for the blog (index, post, pagination, search, promos, switcher).
- `src/lib/i18n/consistency-strings.ts`: UI copy for `/consistency` (cards, calendars, share menu). The shared client components read the language from the URL, so admin and embeds stay English.
- `src/data/i18n/<locale>/`: long-form translations. `projects.ts` (project stories), `timeline.ts` (journey periods, chapters, year labels), `milestoneSummaries.ts`. Registered in `src/data/i18n/index.ts` and merged over the English source in `src/lib/i18n/site-data.ts`.
- `content/blogs/<slug>/<locale>.md`: translated posts. Same frontmatter keys and order as `en.md`; translate `title`, `seoTitle`, `description`, `category`, keywords and blurbs; keep dates, `order` and `related`. The FAQ heading is translated and must be one `src/lib/blogs/faq.ts` recognises: es `Preguntas frecuentes`, fr `Questions fréquentes`, de `Häufige Fragen`, pt `Perguntas frequentes`, ru `Частые вопросы`, ja `よくある質問`, zh `常见问题`, ko `자주 묻는 질문`, vi `Câu hỏi thường gặp`.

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

## Adding a language (example: Italian `it`)

1. Create `src/lib/i18n/locales/it.ts` (copy the shape of `es.ts`) and register it in `src/lib/i18n/locales/index.ts`.
2. Create `src/data/i18n/it/{projects,timeline,milestoneSummaries}.ts` and register them in `src/data/i18n/index.ts`.
3. Copy `src/app/sitemap-pages-es.xml` and `src/app/sitemap-blogs-es.xml` to `-it` and change the locale; add `/sitemap-blogs-it.xml` to `outputFileTracingIncludes` in `next.config.ts`.
4. Add the FAQ heading to `src/lib/blogs/faq.ts`, then translate posts as `content/blogs/<slug>/it.md`.
5. Add `'it'` to `ENABLED_LOCALES` in `src/lib/i18n/config.ts` (the code must be in `RESERVED_LOCALES`, with a `LOCALE_NAMES` and `OPEN_GRAPH_LOCALE` entry).

Notes:
- Write and review translations with `docs/translation-style.md` (transcreate, native voice, per-language conventions).
- The handwritten hero font is picked per script in `src/lib/fonts/hand.ts`: Caveat (Latin, Cyrillic), Klee One (ja), Ma Shan Zheng (zh), Gaegu (ko), Shantell Sans (vi). A new script needs an entry there.
- Long hero words shrink to fit: `flipFit` in `HomePage.tsx` estimates on the server, `HeroFit.tsx` measures in the browser.
- Share images fetch Noto fonts from Google Fonts at build time for non-Latin scripts.

`npm run test:blogs` checks every enabled language has its strings, data and sitemap routes, the SEO lengths, and every translated post.
