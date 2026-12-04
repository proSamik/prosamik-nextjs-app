// Blog localisation (modelled on Subclip's locale routing). Only /blogs is translated.
//
// To switch a language on:
//   1. add its code to ENABLED_LOCALES,
//   2. add content/blogs/<slug>/<locale>.md for each translated post,
//   3. add its strings to src/lib/i18n/blog-strings.ts (falls back to English until then).
// Routes (/<locale>/blogs/...), the nav language switcher, hreflang and the per-language
// sitemap (/sitemap-blogs-<locale>.xml) all read from this file. See docs/localization.md.

export const DEFAULT_LOCALE = 'en' as const;

// Codes reserved for future translations. They are recognised in URLs but not served until enabled.
export const RESERVED_LOCALES = ['es', 'fr', 'de', 'pt', 'ja', 'zh', 'ko', 'ru', 'hi', 'ar', 'it', 'nl', 'tr', 'id', 'vi'] as const;

export type Locale = typeof DEFAULT_LOCALE | (typeof RESERVED_LOCALES)[number];

// Locales that are live today. Only blog posts are translated; the rest of the site stays English.
// Subclip's languages plus Vietnamese. The order here is the order in the language switcher.
export const ENABLED_LOCALES: readonly Locale[] = [DEFAULT_LOCALE, 'es', 'fr', 'de', 'pt', 'ru', 'ja', 'zh', 'ko', 'vi'];

const ALL_LOCALES: readonly string[] = [DEFAULT_LOCALE, ...RESERVED_LOCALES];

export function isLocale(value: string | undefined | null): value is Locale {
    return !!value && ALL_LOCALES.includes(value);
}

export function isEnabledLocale(value: string | undefined | null): value is Locale {
    return isLocale(value) && ENABLED_LOCALES.includes(value);
}

/** Splits `/es/blogs/x` into `{ locale: 'es', path: '/blogs/x' }`. Unprefixed paths are the default locale. */
export function splitLocalePath(pathname: string): { locale: Locale; path: string; prefixed: boolean } {
    const [, first = '', ...rest] = pathname.split('/');
    if (isLocale(first) && first !== DEFAULT_LOCALE) {
        return { locale: first, path: '/' + rest.join('/'), prefixed: true };
    }
    return { locale: DEFAULT_LOCALE, path: pathname || '/', prefixed: false };
}

/** The default locale has no URL prefix; every other locale does. */
export function localizePath(path: string, locale: Locale = DEFAULT_LOCALE): string {
    const clean = path === '' ? '/' : path.startsWith('/') ? path : `/${path}`;
    if (locale === DEFAULT_LOCALE) return clean;
    return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

/** hreflang map for Next metadata `alternates.languages`; only includes locales that have the page. */
export function languageAlternates(path: string, available: readonly Locale[], siteUrl: string): Record<string, string> {
    const live = available.filter((locale) => ENABLED_LOCALES.includes(locale));
    const languages: Record<string, string> = {};
    for (const locale of live) languages[locale] = `${siteUrl}${localizePath(path, locale)}`;
    if (live.includes(DEFAULT_LOCALE)) languages['x-default'] = `${siteUrl}${localizePath(path, DEFAULT_LOCALE)}`;
    return languages;
}

export const OPEN_GRAPH_LOCALE: Record<Locale, string> = {
    en: 'en_US', es: 'es_ES', fr: 'fr_FR', de: 'de_DE', pt: 'pt_BR', ja: 'ja_JP', zh: 'zh_CN',
    ko: 'ko_KR', ru: 'ru_RU', hi: 'hi_IN', ar: 'ar_AE', it: 'it_IT', nl: 'nl_NL', tr: 'tr_TR', id: 'id_ID', vi: 'vi_VN',
};

/** Native name first (what a reader looks for), English name second. */
export const LOCALE_NAMES: Record<Locale, { native: string; english: string }> = {
    en: { native: 'English', english: 'English' },
    es: { native: 'Español', english: 'Spanish' },
    fr: { native: 'Français', english: 'French' },
    de: { native: 'Deutsch', english: 'German' },
    pt: { native: 'Português', english: 'Portuguese' },
    ja: { native: '日本語', english: 'Japanese' },
    zh: { native: '简体中文', english: 'Chinese' },
    ko: { native: '한국어', english: 'Korean' },
    ru: { native: 'Русский', english: 'Russian' },
    hi: { native: 'हिन्दी', english: 'Hindi' },
    ar: { native: 'العربية', english: 'Arabic' },
    it: { native: 'Italiano', english: 'Italian' },
    nl: { native: 'Nederlands', english: 'Dutch' },
    tr: { native: 'Türkçe', english: 'Turkish' },
    id: { native: 'Bahasa Indonesia', english: 'Indonesian' },
    vi: { native: 'Tiếng Việt', english: 'Vietnamese' },
};

/** Enabled locales other than English: the ones that get a /<locale> URL prefix. */
export const PREFIXED_LOCALES: readonly Locale[] = ENABLED_LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

// Pages that exist in every enabled language. Everything else (/t, /random-thoughts, admin, API)
// is English only, so it gets no language switcher and no /<locale> twin.
const TRANSLATED_PATHS = [/^\/$/, /^\/about$/, /^\/consistency(\/(github|youtube|subclip))?$/, /^\/projects(\/[^/]+)?$/, /^\/milestone\/[^/]+(\/[^/]+)?$/, /^\/blogs(\/page\/\d+|\/[^/]+)?$/];

export function isTranslatedPath(path: string): boolean {
    return TRANSLATED_PATHS.some((pattern) => pattern.test(path));
}
