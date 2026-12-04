// Third column of a /blogs row: topic badge, date, read time, stacked. No hooks, so it renders on the
// server (BlogsListing) and inside the client-side results (BlogsBrowser) alike.

import { formatBlogDate } from '@/lib/blogs/dates';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import type { Locale } from '@/lib/i18n/config';

export default function BlogRowMeta({ category, date, readTime, locale = 'en' }: { category: string; date: string; readTime: string; locale?: Locale }) {
    const t = getBlogStrings(locale);
    return (
        <span className="blog-row-meta">
            <span className="blog-row-badge">{category}</span>
            <time dateTime={date}>{formatBlogDate(date, 'short', false, t.dateLocale)}</time>
            <span>{t.readTime(readTime)}</span>
        </span>
    );
}
