import { getThoughtEntries } from '@/lib/sitemap/entries';
import { buildSitemapXml, sitemapHeaders } from '@/lib/sitemap/xml';

export const revalidate = 3600;

export async function GET() {
    return new Response(buildSitemapXml(await getThoughtEntries()), { headers: sitemapHeaders });
}
