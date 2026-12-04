import { getBlogEntries } from '@/lib/sitemap/entries';
import { buildSitemapXml, sitemapHeaders } from '@/lib/sitemap/xml';

export const revalidate = 3600;

export function GET() {
    return new Response(buildSitemapXml(getBlogEntries('de')), { headers: sitemapHeaders });
}
