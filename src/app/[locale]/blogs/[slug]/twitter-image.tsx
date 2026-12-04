import { blogPostCard } from '@/lib/blogs/og-images';
import { getBlogSlugs } from '@/lib/blogs/content';
import { PREFIXED_LOCALES, type Locale } from '@/lib/i18n/config';

export const alt = 'prosamik blog post cover';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Build every card ahead of time (both params here: image routes don't get the parent's locale),
// so the server never renders PNGs on demand, which is heavy on CPU and memory.
export function generateStaticParams() {
    const slugs = getBlogSlugs();
    return PREFIXED_LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
    const { locale, slug } = await params;
    return blogPostCard(slug, locale as Locale);
}
