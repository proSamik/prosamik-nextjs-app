'use client';

import { usePathname } from 'next/navigation';
import { isTranslatedPath, splitLocalePath, type Locale } from './config';

/**
 * Locale of the current page, from its URL (/es/... is Spanish, everything else English), plus the
 * path without the locale prefix. English-only pages always report English so their links stay unprefixed.
 */
export function useSiteLocale(): { locale: Locale; path: string; translated: boolean } {
    const { locale, path } = splitLocalePath(usePathname() || '/');
    const translated = isTranslatedPath(path);
    return { locale: translated ? locale : 'en', path, translated };
}
