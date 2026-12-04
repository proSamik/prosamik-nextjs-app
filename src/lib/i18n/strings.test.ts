import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ENABLED_LOCALES, PREFIXED_LOCALES } from './config.ts';
import { getBlogStrings } from './blog-strings.ts';
import { getSiteStrings } from './site-strings.ts';
import { getConsistencyStrings } from './consistency-strings.ts';

// Each enabled language must ship its own copy (no silent English fallback), with search-result-friendly lengths.
test('every enabled locale has blog and site strings of its own', () => {
    for (const locale of PREFIXED_LOCALES) {
        assert.notEqual(getBlogStrings(locale), getBlogStrings('en'), `${locale}: blog strings missing`);
        assert.notEqual(getSiteStrings(locale), getSiteStrings('en'), `${locale}: site strings missing`);
        assert.notEqual(getConsistencyStrings(locale), getConsistencyStrings('en'), `${locale}: consistency strings missing`);
    }
});

test('blog index titles are 30-60 characters (12-60 for ja/zh/ko) and descriptions at most 160', () => {
    for (const locale of ENABLED_LOCALES) {
        const t = getBlogStrings(locale);
        for (const page of [1, 2, 12]) {
            const title = t.indexTitle(page);
            const description = t.indexDescription(page, 12);
            const min = ['ja', 'zh', 'ko'].includes(locale) ? 12 : 30;
            assert.ok(title.length >= min && title.length <= 60, `${locale} page ${page}: title is ${title.length} characters`);
            assert.ok(description.length <= 160, `${locale} page ${page}: description is ${description.length} characters`);
        }
    }
});

test('every non-English locale has its page and blog sitemap routes', () => {
    for (const locale of PREFIXED_LOCALES) {
        for (const kind of ['pages', 'blogs']) {
            const route = path.join(process.cwd(), 'src', 'app', `sitemap-${kind}-${locale}.xml`, 'route.ts');
            assert.ok(existsSync(route), `missing ${route}; copy sitemap-${kind}-es.xml/route.ts and change the locale`);
        }
    }
});
