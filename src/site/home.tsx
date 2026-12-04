import type { Metadata } from 'next';
import HomePage from '@/components/portfolio/HomePage';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { siteMetadata } from '@/utils/siteMetadata';

export function homeMetadata(locale: Locale): Metadata {
    const t = getSiteStrings(locale).home;
    return {
        title: t.title,
        description: t.description,
        alternates: localeAlternates('/', locale),
        openGraph: {
            type: 'website',
            siteName: siteMetadata.title,
            locale: openGraphLocale(locale),
            url: localizePath('/', locale),
            title: t.title,
            description: t.description,
            images: [{ url: siteMetadata.defaultImage, width: siteMetadata.ogImageWidth, height: siteMetadata.ogImageHeight, alt: t.ogAlt }],
        },
        twitter: {
            card: 'summary_large_image',
            site: `@${siteMetadata.twitterUsername}`,
            creator: `@${siteMetadata.twitterUsername}`,
            title: t.title,
            description: t.description,
            images: [{ url: siteMetadata.defaultImage, alt: t.ogAlt }],
        },
    };
}

export function HomeView({ locale }: { locale: Locale }) {
    return <HomePage locale={locale} />;
}
