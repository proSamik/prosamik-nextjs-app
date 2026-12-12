// Search and tag (category) filtering for /blogs. Pure functions so they are easy to test; the UI that uses
// them is BlogsBrowser. Filtering runs across ALL posts, not just the current page.

import { blogTime } from './dates.ts';

export interface BlogListItem {
    slug: string;
    href: string;
    title: string;
    description: string;
    category: string;
    readTime: string;
    keywords: string[];
    /** ISO dates (YYYY-MM-DD) from the post's frontmatter. */
    publishedAt: string;
    updatedAt: string;
}

/** List order: 'default' is the curated order from content.ts; the others are newest first. */
export type SortOption = 'default' | 'published' | 'modified';
export const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
    { value: 'default', label: 'Default' },
    { value: 'published', label: 'Published' },
    { value: 'modified', label: 'Modified' },
];
const isSortOption = (value: string | null): value is SortOption => SORT_OPTIONS.some((option) => option.value === value);

export interface TagOption {
    name: string;
    slug: string;
    count: number;
}

/** URL slug for a category. Letters of every script survive (`虚拟机测试自动化`, `vm-테스트-자동화`) so translated
 *  categories get their own tag too; Latin accents are dropped (`automatizacion-de-pruebas-con-vm`). */
export const tagSlug = (category: string) => category
    .toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

const normalize = (value: string) =>
    value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.+# ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** One tag badge per category, with how many posts it holds, in the order the categories first appear. */
export function buildTags(items: readonly BlogListItem[]): TagOption[] {
    const tags = new Map<string, TagOption>();
    for (const item of items) {
        const slug = tagSlug(item.category);
        const existing = tags.get(slug);
        if (existing) existing.count += 1;
        else tags.set(slug, { name: item.category, slug, count: 1 });
    }
    return [...tags.values()];
}

/** Every word of the query must appear somewhere in the title, description, category or keywords. */
export function filterPosts(items: readonly BlogListItem[], query: string, tag: string | null): BlogListItem[] {
    const words = normalize(query).split(' ').filter(Boolean);
    return items.filter((item) => {
        if (tag && tagSlug(item.category) !== tag) return false;
        if (words.length === 0) return true;
        const haystack = normalize([item.title, item.description, item.category, ...item.keywords].join(' '));
        return words.every((word) => haystack.includes(word));
    });
}

/** Sorts a copy of the list. 'default' keeps the given order; the date sorts put the newest first.
 *  Same-day ties go later-in-list first, since the curated order appends new posts at the end. */
export function sortPosts(items: readonly BlogListItem[], sort: SortOption): BlogListItem[] {
    if (sort === 'default') return [...items];
    const key = sort === 'published' ? 'publishedAt' : 'updatedAt';
    return items
        .map((post, index) => ({ post, index }))
        .sort((a, b) => blogTime(b.post[key]) - blogTime(a.post[key]) || b.index - a.index)
        .map(({ post }) => post);
}

/** Reads ?q=, ?tag= and ?sort= from a query string; an unknown tag or sort is ignored. */
export function parseFilterParams(search: string, tags: readonly TagOption[]): { query: string; tag: string | null; sort: SortOption } {
    const params = new URLSearchParams(search);
    const tag = params.get('tag');
    const sort = params.get('sort');
    return {
        query: (params.get('q') ?? '').slice(0, 120),
        tag: tag && tags.some((t) => t.slug === tag) ? tag : null,
        sort: isSortOption(sort) ? sort : 'default',
    };
}

/** Builds the query string for the URL bar ('' when no filter is active and the sort is the default). */
export function buildFilterSearch(query: string, tag: string | null, sort: SortOption = 'default'): string {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (tag) params.set('tag', tag);
    if (sort !== 'default') params.set('sort', sort);
    const text = params.toString();
    return text ? `?${text}` : '';
}
