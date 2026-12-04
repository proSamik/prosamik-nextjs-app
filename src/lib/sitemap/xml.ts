// XML for the sitemap index and the per-section, per-language sitemaps (same layout as Subclip's
// sitemap-route-shared.ts). Pure, so it is unit tested directly.

export interface SitemapEntry {
    url: string;
    lastModified?: string | Date;
    changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
    priority?: number;
    /** hreflang -> absolute URL, including the entry's own language and x-default. */
    alternates?: Record<string, string>;
}

export const SITEMAP_REVALIDATE_SECONDS = 3600;

export const sitemapHeaders = {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': `public, s-maxage=${SITEMAP_REVALIDATE_SECONDS}, stale-while-revalidate=86400`,
};

const escapeXml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function isoDate(value: string | Date | undefined): string | undefined {
    if (value === undefined) return undefined;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function buildSitemapXml(entries: readonly SitemapEntry[]): string {
    const rows = entries.map((entry) => {
        const lines = [`    <loc>${escapeXml(entry.url)}</loc>`];
        for (const [hreflang, href] of Object.entries(entry.alternates ?? {})) {
            lines.push(`    <xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}" />`);
        }
        const lastmod = isoDate(entry.lastModified);
        if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
        if (entry.changeFrequency) lines.push(`    <changefreq>${entry.changeFrequency}</changefreq>`);
        if (typeof entry.priority === 'number') lines.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
        return `  <url>\n${lines.join('\n')}\n  </url>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

export function buildSitemapIndexXml(urls: readonly string[]): string {
    const rows = urls.map((url) => `  <sitemap>\n    <loc>${escapeXml(url)}</loc>\n  </sitemap>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</sitemapindex>\n`;
}

/** Sitemap file paths, in index order: pages and blogs per language (English unsuffixed), then thoughts. */
export function sitemapPaths(prefixedLocales: readonly string[]): string[] {
    return [
        '/sitemap-pages.xml',
        ...prefixedLocales.map((locale) => `/sitemap-pages-${locale}.xml`),
        '/sitemap-blogs.xml',
        ...prefixedLocales.map((locale) => `/sitemap-blogs-${locale}.xml`),
        '/sitemap-thoughts.xml',
    ];
}
