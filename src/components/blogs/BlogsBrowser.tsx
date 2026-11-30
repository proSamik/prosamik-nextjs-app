'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Search, X } from 'lucide-react';
import {
    SORT_OPTIONS, buildFilterSearch, filterPosts, parseFilterParams, sortPosts, tagSlug,
    type BlogListItem, type SortOption, type TagOption,
} from '@/lib/blogs/filter';

const formatDate = (iso: string) => {
    const date = new Date(`${iso}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
};

// Search box, category badges and sort for /blogs. With no filter and the default sort, the server-rendered
// list (children, with its pagination) is shown, so crawlers and no-JS visitors get the full, paginated list.
// With a search, a badge or a date sort selected, matching posts from ALL pages are listed instead. The state
// lives in the URL (?q=...&tag=...&sort=...) so a view can be shared.
export default function BlogsBrowser({ items, tags, children }: { items: BlogListItem[]; tags: TagOption[]; children: ReactNode }) {
    const [query, setQuery] = useState('');
    const [tag, setTag] = useState<string | null>(null);
    const [sort, setSort] = useState<SortOption>('default');
    const ready = useRef(false);

    // Restore a shared view from the URL after hydration.
    useEffect(() => {
        const initial = parseFilterParams(window.location.search, tags);
        setQuery(initial.query);
        setTag(initial.tag);
        setSort(initial.sort);
        ready.current = true;
    }, [tags]);

    // Keep the URL in sync (replaceState: filtering should not fill the back-button history).
    useEffect(() => {
        if (!ready.current) return;
        window.history.replaceState(null, '', `${window.location.pathname}${buildFilterSearch(query, tag, sort)}`);
    }, [query, tag, sort]);

    const filtering = query.trim() !== '' || tag !== null;
    const sorted = sort !== 'default';
    const active = filtering || sorted;
    const results = useMemo(() => sortPosts(filterPosts(items, query, tag), sort), [items, query, tag, sort]);
    // Default order groups results by category; a date sort is one flat list so the dates read top to bottom.
    const grouped = useMemo(() => {
        if (sorted) return [[null, results]] as const;
        const groups = new Map<string, BlogListItem[]>();
        for (const result of results) groups.set(result.category, [...(groups.get(result.category) ?? []), result]);
        return [...groups.entries()];
    }, [results, sorted]);

    // Scroll positions change when the list swaps between the full view and results.
    useEffect(() => {
        let cancelled = false;
        void import('gsap/ScrollTrigger').then(({ ScrollTrigger }) => { if (!cancelled) requestAnimationFrame(() => ScrollTrigger.refresh()); });
        return () => { cancelled = true; };
    }, [active, results.length, sort]);

    const clear = () => { setQuery(''); setTag(null); };

    return (
        <>
            <div className="blog-toolbar" role="search">
                <div className="blog-search-row">
                    <label className="blog-search">
                        <Search size={18} aria-hidden="true" />
                        <input
                            type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" spellCheck={false}
                            placeholder="Search guides: UTM, SSH, Coolify, MCP…" aria-label="Search guides"
                        />
                        {query && <button type="button" className="blog-search-clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} aria-hidden="true" /></button>}
                    </label>
                    <label className="blog-sort">
                        <span className="blog-sort-label">Sort</span>
                        <select value={sort} onChange={(event) => setSort(event.target.value as SortOption)} aria-label="Sort guides">
                            {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                        <ChevronDown size={16} aria-hidden="true" />
                    </label>
                </div>
                <div className="blog-tags" role="group" aria-label="Filter by topic">
                    <button type="button" className="blog-tag" aria-pressed={tag === null} onClick={() => setTag(null)}>All</button>
                    {tags.map((option) => (
                        <button key={option.slug} type="button" className="blog-tag" aria-pressed={tag === option.slug} onClick={() => setTag(tag === option.slug ? null : option.slug)}>{option.name}</button>
                    ))}
                </div>
                <p className="blog-results-note" role="status" aria-live="polite">
                    {filtering ? `${results.length} ${results.length === 1 ? 'guide' : 'guides'} found` : ''}
                    {filtering && <button type="button" onClick={clear}>Clear filters</button>}
                </p>
            </div>

            {/* The full list stays mounted (just hidden) so its scroll animations and SEO markup are untouched. */}
            <div hidden={active}>{children}</div>

            {active && (
                results.length === 0 ? (
                    <div className="blog-empty">
                        <strong>No guides match.</strong>
                        <span>Try a different word, or pick another topic.</span>
                        <button type="button" onClick={clear}>Show all guides</button>
                    </div>
                ) : (
                    grouped.map(([category, posts]) => (
                        <section key={category ?? `sort-${sort}`} className="blog-group" aria-labelledby={category ? `found-${tagSlug(category)}` : undefined} aria-label={category ? undefined : 'Guides'}>
                            {category && <h2 id={`found-${tagSlug(category)}`}>{category}</h2>}
                            <ul>
                                {posts.map((post) => (
                                    <li key={post.slug}>
                                        <Link href={post.href}>
                                            <span className="blog-row-title">{post.title}<ArrowUpRight size={20} /></span>
                                            <span className="blog-row-desc">{post.description}</span>
                                            <span className="blog-row-meta">
                                                {sort === 'published' && `Published ${formatDate(post.publishedAt)} · `}
                                                {sort === 'modified' && `Updated ${formatDate(post.updatedAt)} · `}
                                                {sorted && `${post.category} · `}
                                                {post.readTime} read
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))
                )
            )}
        </>
    );
}
