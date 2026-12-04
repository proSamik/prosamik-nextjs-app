import { blogIndexCard } from '@/lib/blogs/og-images';
import { PREFIXED_LOCALES, type Locale } from '@/lib/i18n/config';

export const alt = 'Samik Choudhury blog';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Built once per language (the blog files are read at build time, not shipped to this route).
export function generateStaticParams() {
    return PREFIXED_LOCALES.map((locale) => ({ locale }));
}

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
    return blogIndexCard((await params).locale as Locale);
}
