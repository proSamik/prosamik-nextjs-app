// UI copy for the blog pages (index, post, pagination, search, language switcher), per locale.
// Pure module (no server-only imports): used by server components, client components and tests.
// A locale without an entry here falls back to English, so enabling a language never breaks a page.

import { DEFAULT_LOCALE, type Locale } from './config.ts';
import { TRANSLATIONS } from './locales/index.ts';
import { blogsDescription, blogsTitle } from '../blogs/seo.ts';

export interface BlogStrings {
    /** BCP 47 tag for Intl date formatting. */
    dateLocale: string;
    home: string;
    blogs: string;
    blogName: string;
    indexHeading: [string, string];
    indexLede: [string, string];
    indexTitle: (page: number) => string;
    indexDescription: (page: number, pages: number) => string;
    pageOf: (page: number, pages: number) => string;
    guidesCount: (count: number) => string;
    readTime: (readTime: string) => string;
    updated: string;
    markdownForAgents: string;
    onThisPage: string;
    keepReading: string;
    relatedGuides: string;
    morePosts: string;
    allBlogs: string;
    permalink: string;
    blogPages: string;
    newer: string;
    older: string;
    previousPage: string;
    nextPage: string;
    pageLabel: (page: number) => string;
    searchPlaceholder: string;
    searchLabel: string;
    clearSearch: string;
    sortLabel: string;
    sortDefault: string;
    sortPublished: string;
    sortModified: string;
    filterByTopic: string;
    all: string;
    found: (count: number) => string;
    clearFilters: string;
    noMatchTitle: string;
    noMatchHint: string;
    showAll: string;
    guides: string;
    language: string;
    changeLanguage: string;
    promoHeading: string;
    promoLabel: string;
    promoDisclosure: string;
    /** What each promoted product does; undefined keeps the English line from lib/blogs/promo.ts. */
    promoWhat?: Record<'subclip' | 'rankizz', string>;
    logo: (name: string) => string;
}

const en: BlogStrings = {
    dateLocale: 'en-US',
    home: 'Home',
    blogs: 'Blogs',
    blogName: 'Blogs by Samik Choudhury',
    indexHeading: ['Notes from', 'my experiments.'],
    indexLede: ['Guides with the real commands,', 'and the errors I hit on the way.'],
    // English SEO copy lives in lib/blogs/seo.ts, where its lengths are tested.
    indexTitle: blogsTitle,
    indexDescription: blogsDescription,
    pageOf: (page, pages) => `Page ${page} of ${pages}`,
    guidesCount: (count) => `${count} guides`,
    readTime: (readTime) => `${readTime} read`,
    updated: 'Updated',
    markdownForAgents: 'Markdown for agents',
    onThisPage: 'On this page',
    keepReading: 'Keep reading',
    relatedGuides: 'Related guides',
    morePosts: 'More posts',
    allBlogs: 'All blogs',
    permalink: 'Permalink',
    blogPages: 'Blog pages',
    newer: 'Newer',
    older: 'Older',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageLabel: (page) => `Page ${page}`,
    searchPlaceholder: 'Search guides: UTM, SSH, Coolify, MCP…',
    searchLabel: 'Search guides',
    clearSearch: 'Clear search',
    sortLabel: 'Sort guides',
    sortDefault: 'Default',
    sortPublished: 'Published',
    sortModified: 'Modified',
    filterByTopic: 'Filter by topic',
    all: 'All',
    found: (count) => `${count} ${count === 1 ? 'guide' : 'guides'} found`,
    clearFilters: 'Clear filters',
    noMatchTitle: 'No guides match.',
    noMatchHint: 'Try a different word, or pick another topic.',
    showAll: 'Show all guides',
    guides: 'Guides',
    language: 'Language',
    changeLanguage: 'Change language',
    promoHeading: 'Tools I use for this',
    promoLabel: 'Tools mentioned in this guide',
    promoDisclosure: 'I build Subclip and Rankizz, so I link them where they genuinely fit.',
    logo: (name) => `${name} logo`,
};


const STRINGS: Partial<Record<Locale, BlogStrings>> = { en, ...Object.fromEntries(Object.entries(TRANSLATIONS).map(([locale, t]) => [locale, t.blog])) };

export function getBlogStrings(locale: Locale = DEFAULT_LOCALE): BlogStrings {
    return STRINGS[locale] ?? en;
}
