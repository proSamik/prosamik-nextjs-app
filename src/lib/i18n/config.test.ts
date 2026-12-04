import assert from 'node:assert/strict';
import test from 'node:test';
import { ENABLED_LOCALES, LOCALE_NAMES, OPEN_GRAPH_LOCALE, isTranslatedPath, languageAlternates, localizePath, splitLocalePath } from './config.ts';

test('default locale has no prefix; others do', () => {
    assert.equal(localizePath('/blogs/x'), '/blogs/x');
    assert.equal(localizePath('/blogs/x', 'es'), '/es/blogs/x');
    assert.equal(localizePath('/', 'es'), '/es');
});

test('splitLocalePath separates the locale from the page path', () => {
    assert.deepEqual(splitLocalePath('/es/blogs/x'), { locale: 'es', path: '/blogs/x', prefixed: true });
    assert.deepEqual(splitLocalePath('/es'), { locale: 'es', path: '/', prefixed: true });
    assert.deepEqual(splitLocalePath('/blogs/x'), { locale: 'en', path: '/blogs/x', prefixed: false });
    assert.equal(splitLocalePath('/about').prefixed, false);
});

test('hreflang only lists enabled locales that have the page, plus x-default', () => {
    assert.deepEqual(ENABLED_LOCALES, ['en', 'es', 'fr', 'de', 'pt', 'ru', 'ja', 'zh', 'ko', 'vi']);
    assert.deepEqual(languageAlternates('/blogs/x', ['en', 'es', 'it'], 'https://www.prosamik.com'), {
        en: 'https://www.prosamik.com/blogs/x',
        es: 'https://www.prosamik.com/es/blogs/x',
        'x-default': 'https://www.prosamik.com/blogs/x',
    });
    assert.deepEqual(languageAlternates('/blogs/x', ['en'], 'https://www.prosamik.com'), {
        en: 'https://www.prosamik.com/blogs/x',
        'x-default': 'https://www.prosamik.com/blogs/x',
    });
});

test('only home, about, work, journey, efforts and blogs are translated', () => {
    for (const path of ['/', '/about', '/consistency', '/consistency/github', '/projects', '/projects/subclip', '/milestone/2023-2024', '/milestone/2023-2024/x', '/blogs', '/blogs/page/2', '/blogs/x']) {
        assert.ok(isTranslatedPath(path), path);
    }
    for (const path of ['/consistency/other', '/t/abc', '/random-thoughts', '/sign-in', '/projects/a/b']) {
        assert.ok(!isTranslatedPath(path), path);
    }
});

test('every enabled locale has a name and an Open Graph locale', () => {
    for (const locale of ENABLED_LOCALES) {
        assert.ok(LOCALE_NAMES[locale].native);
        assert.ok(OPEN_GRAPH_LOCALE[locale]);
    }
});
