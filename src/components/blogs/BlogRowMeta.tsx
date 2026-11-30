// Third column of a /blogs row: topic badge, date, read time, stacked. No hooks, so it renders on the
// server (BlogsListing) and inside the client-side results (BlogsBrowser) alike.

const formatDate = (iso: string) => {
    const date = new Date(`${iso}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
};

export default function BlogRowMeta({ category, date, readTime }: { category: string; date: string; readTime: string }) {
    return (
        <span className="blog-row-meta">
            <span className="blog-row-badge">{category}</span>
            <time dateTime={date}>{formatDate(date)}</time>
            <span>{readTime} read</span>
        </span>
    );
}
