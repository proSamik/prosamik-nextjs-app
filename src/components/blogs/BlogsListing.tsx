import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import BlogRowMeta from '@/components/blogs/BlogRowMeta';
import BlogsBrowser from '@/components/blogs/BlogsBrowser';
import BlogsIndexMotion from '@/components/blogs/BlogsIndexMotion';
import Pagination from '@/components/blogs/Pagination';
import { getLocalizedBlogPosts } from '@/lib/blogs/content';
import { blogTime } from '@/lib/blogs/dates';
import { buildTags, type BlogListItem } from '@/lib/blogs/filter';
import { BLOGS_PER_PAGE, pageHref, paginate, totalPages } from '@/lib/blogs/pagination';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import { siteMetadata } from '@/utils/siteMetadata';

const slugify = (value: string) => value.toLowerCase().replace(/\W+/g, '-');

/** The /blogs index for one page of results. Page 1 is /blogs, later pages are /blogs/page/<n> (prefixed per locale). */
export default function BlogsListing({ page, locale = 'en' }: { page: number; locale?: Locale }) {
    const t = getBlogStrings(locale);
    const all = getLocalizedBlogPosts(locale);
    const pages = totalPages(all.length);
    const posts = paginate(all, page);
    const categories = Array.from(new Set(posts.map((post) => post.category)));
    const offset = (page - 1) * BLOGS_PER_PAGE;
    // Light copy of every post (all pages) for the client-side search and topic badges.
    const items: BlogListItem[] = all.map((post) => ({
        slug: post.slug, href: localizePath(`/blogs/${post.slug}`, post.locale), title: post.title, description: post.description,
        category: post.category, readTime: post.readTime, keywords: [post.primaryKeyword, ...post.keywords],
        publishedAt: post.publishedAt, updatedAt: post.updatedAt,
    }));
    const tags = buildTags(items);
    const newestUpdate = all.map((post) => post.updatedAt).sort((a, b) => blogTime(a) - blogTime(b)).at(-1);
    const list = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: page > 1 ? `${t.blogName}, ${t.pageLabel(page).toLowerCase()}` : t.blogName,
        inLanguage: locale,
        url: `${siteMetadata.siteUrl}${pageHref(page, locale)}`,
        dateModified: newestUpdate,
        isPartOf: { '@type': 'Blog', name: t.blogName, url: `${siteMetadata.siteUrl}${pageHref(1, locale)}` },
        mainEntity: {
            '@type': 'ItemList',
            itemListElement: posts.map((post, index) => ({
                '@type': 'ListItem',
                position: offset + index + 1,
                name: post.title,
                url: `${siteMetadata.siteUrl}${localizePath(`/blogs/${post.slug}`, post.locale)}`,
            })),
        },
    };
    return (
        <div className="portfolio-page page-width blog-index" data-blogs-root>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
            <header className="page-heading blog-index-head" data-blogs-head>
                <h1>{t.indexHeading[0]}<br />{t.indexHeading[1]}</h1>
                <p>{t.indexLede[0]}<br />{t.indexLede[1]}{pages > 1 && <span className="blog-page-note">{t.pageOf(page, pages)}</span>}</p>
            </header>
            <div className="blog-index-body" data-blogs-body>
                <BlogsBrowser items={items} tags={tags} locale={locale}>
                    {categories.map((category) => (
                        <section key={category} className="blog-group" aria-labelledby={`cat-${slugify(category)}`}>
                            <h2 id={`cat-${slugify(category)}`}>{category}</h2>
                            <ul>
                                {posts.filter((post) => post.category === category).map((post) => (
                                    <li key={post.slug}>
                                        <Link href={localizePath(`/blogs/${post.slug}`, post.locale)}>
                                            <span className="blog-row-title">{post.title}<ArrowUpRight size={20} /></span>
                                            <span className="blog-row-desc">{post.description}</span>
                                            <BlogRowMeta category={post.category} date={post.publishedAt} readTime={post.readTime} locale={locale} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                    <Pagination current={page} total={pages} locale={locale} />
                </BlogsBrowser>
            </div>
            <BlogsIndexMotion />
        </div>
    );
}
