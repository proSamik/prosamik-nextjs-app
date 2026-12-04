import type { Metadata } from 'next';
import { siteMetadata } from '@/utils/siteMetadata';
import { ENABLED_LOCALES, OPEN_GRAPH_LOCALE, languageAlternates, localizePath, type Locale } from './config';

/** canonical + hreflang for a page that exists in `available` locales (all enabled ones by default). */
export function localeAlternates(path: string, locale: Locale, available: readonly Locale[] = ENABLED_LOCALES): NonNullable<Metadata['alternates']> {
    return { canonical: localizePath(path, locale), languages: languageAlternates(path, available, siteMetadata.siteUrl) };
}

export function openGraphLocale(locale: Locale): string {
    return OPEN_GRAPH_LOCALE[locale];
}
