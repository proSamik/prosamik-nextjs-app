import { blogPostCard } from '@/lib/blogs/og-images';
import { getBlogSlugs } from '@/lib/blogs/content';
import type { Locale } from '@/lib/i18n/config';

export const alt = 'prosamik blog post cover';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
    return getBlogSlugs().map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
    const { locale, slug } = await params;
    return blogPostCard(slug, locale as Locale);
}
