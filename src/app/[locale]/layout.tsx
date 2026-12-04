import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { PREFIXED_LOCALES, isEnabledLocale } from '@/lib/i18n/config';

// Translated copies of the public pages at /<locale>/... (English stays unprefixed in the routes beside
// this folder). Only enabled locales are built; anything else in the first segment is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
    return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isEnabledLocale(locale) || locale === 'en') notFound();
    return children;
}

