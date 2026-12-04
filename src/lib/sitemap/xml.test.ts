import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSitemapIndexXml, buildSitemapXml, sitemapPaths } from './xml.ts';

test('index lists pages and blogs per language, English unsuffixed, then thoughts', () => {
    assert.deepEqual(sitemapPaths(['es']), ['/sitemap-pages.xml', '/sitemap-pages-es.xml', '/sitemap-blogs.xml', '/sitemap-blogs-es.xml', '/sitemap-thoughts.xml']);
    const xml = buildSitemapIndexXml(['https://x.com/sitemap-pages.xml']);
    assert.match(xml, /<sitemapindex xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
    assert.match(xml, /<sitemap>\n {4}<loc>https:\/\/x.com\/sitemap-pages.xml<\/loc>\n {2}<\/sitemap>/);
});

test('url entries carry hreflang links, lastmod, changefreq and priority, escaped', () => {
    const xml = buildSitemapXml([{
        url: 'https://x.com/es/blogs/a?b=1&c=2',
        lastModified: '2026-12-01T02:12:39+05:30',
        changeFrequency: 'monthly',
        priority: 0.8,
        alternates: { en: 'https://x.com/blogs/a', es: 'https://x.com/es/blogs/a', 'x-default': 'https://x.com/blogs/a' },
    }]);
    assert.match(xml, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
    assert.match(xml, /<loc>https:\/\/x.com\/es\/blogs\/a\?b=1&amp;c=2<\/loc>/);
    assert.match(xml, /<xhtml:link rel="alternate" hreflang="es" href="https:\/\/x.com\/es\/blogs\/a" \/>/);
    assert.match(xml, /<xhtml:link rel="alternate" hreflang="x-default" href="https:\/\/x.com\/blogs\/a" \/>/);
    assert.match(xml, /<lastmod>2026-11-30T20:42:39.000Z<\/lastmod>/);
    assert.match(xml, /<changefreq>monthly<\/changefreq>\n {4}<priority>0.8<\/priority>/);
});

test('entries without optional fields stay minimal and bad dates are dropped', () => {
    const xml = buildSitemapXml([{ url: 'https://x.com/', lastModified: 'not a date' }]);
    assert.match(xml, /<url>\n {4}<loc>https:\/\/x.com\/<\/loc>\n {2}<\/url>/);
});
