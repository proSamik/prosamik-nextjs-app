import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import AgentInstructionsButton from '@/components/blogs/AgentInstructionsButton';
import BlogPostMotion from '@/components/blogs/BlogPostMotion';
import BlogsListing from '@/components/blogs/BlogsListing';
import CopyCodeButtons from '@/components/blogs/CopyCodeButtons';
import ImageLightbox from '@/components/blogs/ImageLightbox';
import PromoCards from '@/components/blogs/PromoCards';
import NewsletterSignup from '@/components/NewsletterSignup';
import { getBlogLocales, getBlogPost, getBlogSlugs, getLocalizedBlogPosts } from '@/lib/blogs/content';
import { formatBlogDate } from '@/lib/blogs/dates';
import { pageHref, parsePage, totalPages } from '@/lib/blogs/pagination';
import { getToc, postUrl, renderPostHtml, splitHtmlAtMiddle } from '@/lib/blogs/render';
import { buildBlogJsonLd } from '@/lib/blogs/schema';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import { DEFAULT_LOCALE, ENABLED_LOCALES, localizePath, type Locale } from '@/lib/i18n/config';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { siteMetadata } from '@/utils/siteMetadata';

const pageCount = (locale: Locale) => totalPages(getLocalizedBlogPosts(locale).length);

/** Pages 1..N for a locale. Page 1 is only there so /blogs/page/1 can redirect to /blogs. */
export function blogPageParams(locale: Locale) {
    return Array.from({ length: pageCount(locale) }, (_, i) => ({ page: String(i + 1) }));
}

export function blogsIndexMetadata(page: number, locale: Locale): Metadata {
    const t = getBlogStrings(locale);
    const pages = pageCount(locale);
    const english = locale === DEFAULT_LOCALE;
    const title = t.indexTitle(page);
    const description = t.indexDescription(page, pages);
    const url = pageHref(page, locale);
    const abs = (n: number) => `${siteMetadata.siteUrl}${pageHref(n, locale)}`;
    return {
        title: { absolute: title },
        description,
        alternates: {
            // Every language's index exists; later pages differ in length per language, so they only self-canonicalise.
            ...(page === 1 ? localeAlternates('/blogs', locale, ENABLED_LOCALES) : { canonical: url }),
            // The Markdown twin for agents is English only.
            ...(english ? { types: { 'text/markdown': `${url}.md` } } : {}),
        },
        openGraph: { type: 'website', siteName: siteMetadata.title, locale: openGraphLocale(locale), url, title, description },
        twitter: { card: 'summary_large_image', title, description },
        pagination: {
            ...(page > 1 ? { previous: abs(page - 1) } : {}),
            ...(page < pages ? { next: abs(page + 1) } : {}),
        },
    };
}

export function BlogsIndexView({ page, locale }: { page: number; locale: Locale }) {
    return <BlogsListing page={page} locale={locale} />;
}

/** /blogs/page/<n>: 404 past the last page, /blogs/page/1 goes to /blogs. */
export function BlogsPageView({ value, locale }: { value: string; locale: Locale }) {
    const page = parsePage(value);
    if (!page || page > pageCount(locale)) notFound();
    if (page === 1) permanentRedirect(pageHref(1, locale));
    return <BlogsListing page={page} locale={locale} />;
}

export function blogsPageMetadata(value: string, locale: Locale): Metadata {
    const page = parsePage(value);
    if (!page || page < 2 || page > pageCount(locale)) return { title: { absolute: getBlogStrings(locale).indexTitle(1) } };
    return blogsIndexMetadata(page, locale);
}

export const blogPostParams = () => getBlogSlugs().map((slug) => ({ slug }));

/** The post in `locale`, or null when the post has no translation in that language. */
function findPost(slug: string, locale: Locale) {
    const post = getBlogPost(slug, locale);
    return post && post.contentLocale === locale ? post : null;
}

export function blogPostMetadata(slug: string, locale: Locale): Metadata {
    const post = findPost(slug, locale);
    if (!post) return { title: 'Post not found' };
    const path = localizePath(`/blogs/${slug}`, locale);
    return {
        title: { absolute: post.seoTitle },
        description: post.description,
        keywords: [post.primaryKeyword, ...post.keywords],
        authors: [{ name: 'Samik Choudhury', url: siteMetadata.siteUrl }],
        alternates: {
            ...localeAlternates(`/blogs/${slug}`, locale, getBlogLocales(slug)),
            ...(locale === DEFAULT_LOCALE ? { types: { 'text/markdown': `${path}.md` } } : {}),
        },
        openGraph: {
            type: 'article',
            siteName: siteMetadata.title,
            url: path,
            title: post.title,
            description: post.description,
            locale: openGraphLocale(locale),
            publishedTime: post.publishedAt,
            modifiedTime: post.updatedAt,
            authors: ['Samik Choudhury'],
            section: post.category,
            tags: [post.primaryKeyword, ...post.keywords],
        },
        twitter: { card: 'summary_large_image', title: post.title, description: post.description },
    };
}

export function BlogPostView({ slug, locale }: { slug: string; locale: Locale }) {
    const post = findPost(slug, locale);
    if (!post) {
        // No translation yet: send readers to the English post rather than a 404.
        if (locale !== DEFAULT_LOCALE && getBlogPost(slug)) redirect(`/blogs/${slug}`);
        notFound();
    }
    const t = getBlogStrings(locale);
    const formatDate = (iso: string) => formatBlogDate(iso, 'long', false, t.dateLocale);
    const english = locale === DEFAULT_LOCALE;

    const [firstHalf, secondHalf] = splitHtmlAtMiddle(renderPostHtml(post));
    const toc = getToc(post.body);
    // Related posts in this language only; untranslated ones would bounce back to English.
    const related = post.related.flatMap((relatedSlug) => findPost(relatedSlug, locale) ?? []);
    const bodyId = 'blog-article-body';

    return (
        <article className="portfolio-page page-width blog-post" lang={locale}>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildBlogJsonLd(post)) }} />
            <BlogPostMotion articleId={bodyId} />
            <Breadcrumbs items={[{ label: t.blogs, href: pageHref(1, locale) }, { label: post.title }]} />
            <header className="blog-hero">
                <p className="blog-kicker">{post.category}</p>
                <h1>{post.title}</h1>
                <p className="blog-lede">{post.description}</p>
                <p className="blog-meta">
                    <span>Samik Choudhury</span>
                    <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
                    {post.updatedAt !== post.publishedAt && <span>{t.updated} <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time></span>}
                    <span>{t.readTime(post.readTime)}</span>
                    {english && <a href={`/blogs/${slug}.md`} rel="alternate" type="text/markdown">{t.markdownForAgents}</a>}
                </p>
                {english && <AgentInstructionsButton slug={post.slug} placement="top" />}
            </header>
            <div className="blog-layout">
                <nav className="blog-toc" aria-label={t.onThisPage}>
                    <span>{t.onThisPage}</span>
                    {toc.map((item) => <a key={item.id} href={`#${item.id}`}>{item.title}</a>)}
                </nav>
                <div className="blog-body-column">
                    <div id={bodyId} className="blog-body">
                        <div dangerouslySetInnerHTML={{ __html: firstHalf }} />
                        {secondHalf && <NewsletterSignup source={`blog/${post.slug}${english ? '' : `/${locale}`}`} variant="inline" />}
                        {secondHalf && <div dangerouslySetInnerHTML={{ __html: secondHalf }} />}
                    </div>
                    <CopyCodeButtons containerId={bodyId} />
                    <ImageLightbox containerId={bodyId} />
                    {english && <AgentInstructionsButton slug={post.slug} placement="bottom" />}
                    <PromoCards post={post} />
                    {related.length > 0 && (
                        <nav className="blog-related" aria-label={t.relatedGuides}>
                            <h2>{t.keepReading}</h2>
                            <ul>
                                {related.map((item) => (
                                    <li key={item.slug}>
                                        <Link href={localizePath(`/blogs/${item.slug}`, locale)}>{item.title}</Link>
                                        <span>{item.description}</span>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    )}
                    <nav className="story-next" aria-label={t.morePosts}><Link href={pageHref(1, locale)}>← {t.allBlogs}</Link><a href={postUrl(post)} rel="canonical">{t.permalink}</a></nav>
                </div>
            </div>
        </article>
    );
}
