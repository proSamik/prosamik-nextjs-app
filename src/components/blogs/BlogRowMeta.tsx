// Third column of a /blogs row: topic badge, date, read time, stacked. No hooks, so it renders on the
// server (BlogsListing) and inside the client-side results (BlogsBrowser) alike.

import { formatBlogDate } from '@/lib/blogs/dates';

const formatDate = (iso: string) => formatBlogDate(iso, 'short', true);

export default function BlogRowMeta({ category, date, readTime }: { category: string; date: string; readTime: string }) {
    return (
        <span className="blog-row-meta">
            <span className="blog-row-badge">{category}</span>
            <time dateTime={date}>{formatDate(date)}</time>
            <span>{readTime} read</span>
        </span>
    );
}
