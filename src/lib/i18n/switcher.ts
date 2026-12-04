// Which languages the nav switcher offers on a page, and where each one links. Pure, for tests.

import { DEFAULT_LOCALE, ENABLED_LOCALES, isTranslatedPath, localizePath, splitLocalePath, type Locale } from './config.ts';

export interface LanguageOption {
    locale: Locale;
    href: string;
    current: boolean;
}

/** slug -> languages that post exists in (only posts with more than English are listed). */
export type BlogLocaleManifest = Record<string, readonly Locale[]>;

/**
 * Options for `pathname`, or null when the switcher should be hidden: a single enabled language, an
 * English-only page (/consistency, /t, ...), or a blog post with no translation.
 */
export function languageOptions(pathname: string, manifest: BlogLocaleManifest): LanguageOption[] | null {
    if (ENABLED_LOCALES.length < 2) return null;
    const { locale, path } = splitLocalePath(pathname);
    if (!isTranslatedPath(path)) return null;

    const option = (target: Locale, targetPath: string): LanguageOption => ({ locale: target, href: localizePath(targetPath, target), current: target === locale });

    const post = /^\/blogs\/([a-z0-9-]+)$/.exec(path);
    if (post) {
        // A post is offered only in the languages it was written in.
        const available = manifest[post[1]] ?? [DEFAULT_LOCALE];
        if (available.length < 2) return null;
        return ENABLED_LOCALES.filter((target) => available.includes(target)).map((target) => option(target, path));
    }
    // Later blog pages differ per language (fewer translated posts), so other languages go to their first page.
    if (/^\/blogs\/page\/\d+$/.test(path)) {
        return ENABLED_LOCALES.map((target) => option(target, target === locale ? path : '/blogs'));
    }
    return ENABLED_LOCALES.map((target) => option(target, path));
}
