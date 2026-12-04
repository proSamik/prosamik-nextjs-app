import 'server-only';
import { getBlogLocales, getLocalizedBlogPosts } from '@/lib/blogs/content';
import { blogTime } from '@/lib/blogs/dates';
import { pageHref, totalPages } from '@/lib/blogs/pagination';
import { ENABLED_LOCALES, languageAlternates, localizePath, type Locale } from '@/lib/i18n/config';
import { getMilestoneYears, getMilestones, getProjects } from '@/lib/i18n/site-data';
import { listRandomThoughtSitemapEntries } from '@/lib/random-thoughts';
import { siteMetadata } from '@/utils/siteMetadata';
import type { SitemapEntry } from './xml';

const abs = (path: string) => `${siteMetadata.siteUrl}${path}`;

/** A page that exists in every enabled language: its URL in `locale`, with the full hreflang set. */
function translatedEntry(path: string, locale: Locale, rest: Omit<SitemapEntry, 'url' | 'alternates'>): SitemapEntry {
    return { url: abs(localizePath(path, locale)), alternates: languageAlternates(path, ENABLED_LOCALES, siteMetadata.siteUrl), ...rest };
}

/** Home, about, projects, project stories, the journey and the consistency pages in `locale`. */
export function getPageEntries(locale: Locale): SitemapEntry[] {
    const entries: SitemapEntry[] = [
        translatedEntry('/', locale, { changeFrequency: 'weekly', priority: 1 }),
        translatedEntry('/about', locale, { changeFrequency: 'monthly', priority: 0.9 }),
        translatedEntry('/projects', locale, { changeFrequency: 'weekly', priority: 0.9 }),
        ...getProjects().map((project) => translatedEntry(`/projects/${project.slug}`, locale, { changeFrequency: 'monthly', priority: 0.8 })),
        ...getMilestoneYears().map((period) => translatedEntry(`/milestone/${period.year}`, locale, { changeFrequency: 'yearly', priority: 0.8 })),
        ...getMilestones().map((item) => translatedEntry(`/milestone/${item.year}/${item.slug}`, locale, { changeFrequency: 'yearly', priority: 0.7 })),
        translatedEntry('/consistency', locale, { changeFrequency: 'daily', priority: 0.9 }),
        translatedEntry('/consistency/github', locale, { changeFrequency: 'daily', priority: 0.9 }),
        translatedEntry('/consistency/youtube', locale, { changeFrequency: 'daily', priority: 0.9 }),
        translatedEntry('/consistency/subclip', locale, { changeFrequency: 'daily', priority: 0.8 }),
    ];
    return entries;
}

/** The blog index, its later pages and every post written in `locale` (untranslated posts are left out). */
export function getBlogEntries(locale: Locale): SitemapEntry[] {
    const posts = getLocalizedBlogPosts(locale);
    // The index changes whenever any post does, so its lastmod is the newest post's updatedAt.
    const newest = posts.map((post) => post.updatedAt).sort((a, b) => blogTime(a) - blogTime(b)).at(-1);
    return [
        translatedEntry('/blogs', locale, { lastModified: newest, changeFrequency: 'weekly', priority: 0.9 }),
        ...Array.from({ length: totalPages(posts.length) - 1 }, (_, i): SitemapEntry => ({
            url: abs(pageHref(i + 2, locale)), lastModified: newest, changeFrequency: 'weekly', priority: 0.6,
        })),
        ...posts.map((post): SitemapEntry => ({
            url: abs(localizePath(`/blogs/${post.slug}`, locale)),
            lastModified: post.updatedAt,
            changeFrequency: 'monthly',
            priority: 0.8,
            alternates: languageAlternates(`/blogs/${post.slug}`, getBlogLocales(post.slug), siteMetadata.siteUrl),
        })),
    ];
}

/** /t/<slug> notes (English, stored in the database). */
export async function getThoughtEntries(): Promise<SitemapEntry[]> {
    const thoughts = await listRandomThoughtSitemapEntries();
    return thoughts.map((thought) => ({ url: abs(`/t/${thought.slug}`), lastModified: thought.updatedAt, changeFrequency: 'monthly', priority: 0.7 }));
}
