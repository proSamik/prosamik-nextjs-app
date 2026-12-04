import { PREFIXED_LOCALES } from '@/lib/i18n/config';
import { buildSitemapIndexXml, sitemapHeaders, sitemapPaths } from '@/lib/sitemap/xml';
import { siteMetadata } from '@/utils/siteMetadata';

// Sitemap index: one sitemap per section and language, like Subclip's.
export const revalidate = 3600;

export function GET() {
    const urls = sitemapPaths(PREFIXED_LOCALES).map((path) => `${siteMetadata.siteUrl}${path}`);
    return new Response(buildSitemapIndexXml(urls), { headers: sitemapHeaders });
}
