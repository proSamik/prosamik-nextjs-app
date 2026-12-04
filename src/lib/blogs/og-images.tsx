import 'server-only';
import { getBlogPost, getLocalizedBlogPosts } from './content';
import { formatBlogDate } from './dates';
import { renderOgCard } from './og-card';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import type { Locale } from '@/lib/i18n/config';

// Social cards for the translated blog routes (English keeps its own files under app/blogs).

export function blogIndexCard(locale: Locale) {
    const t = getBlogStrings(locale);
    const count = getLocalizedBlogPosts(locale).length;
    return renderOgCard({ kicker: t.blogs, title: `${t.indexHeading[0]} ${t.indexHeading[1]}`, meta: [t.guidesCount(count), 'MCP, VM testing & Coolify'] });
}

export function blogPostCard(slug: string, locale: Locale) {
    const post = getBlogPost(slug, locale);
    if (!post) return new Response('Not found', { status: 404 });
    const t = getBlogStrings(post.contentLocale);
    return renderOgCard({ kicker: post.category, title: post.title, meta: [t.readTime(post.readTime), formatBlogDate(post.updatedAt, 'short', false, t.dateLocale)] });
}
