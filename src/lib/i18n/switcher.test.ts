import assert from 'node:assert/strict';
import test from 'node:test';
import { languageOptions } from './switcher.ts';
import { ENABLED_LOCALES } from './config.ts';

const manifest = { 'translated-post': ['en', 'es'] as const };

test('translated site pages offer every enabled language at the same path', () => {
    const about = languageOptions('/about', manifest);
    assert.equal(about?.length, ENABLED_LOCALES.length);
    assert.deepEqual(about?.slice(0, 2), [
        { locale: 'en', href: '/about', current: true },
        { locale: 'es', href: '/es/about', current: false },
    ]);
    assert.deepEqual(languageOptions('/vi', manifest)?.filter((o) => o.current).map((o) => o.href), ['/vi']);
    assert.deepEqual(languageOptions('/ja/projects/subclip', manifest)?.map((o) => o.href).slice(0, 2), ['/projects/subclip', '/es/projects/subclip']);
});

test('a blog post offers only the languages it exists in, and none when it is English only', () => {
    assert.deepEqual(languageOptions('/es/blogs/translated-post', manifest)?.map((o) => [o.href, o.current]), [
        ['/blogs/translated-post', false],
        ['/es/blogs/translated-post', true],
    ]);
    assert.equal(languageOptions('/blogs/english-only', manifest), null);
});

test('later blog pages send other languages to their first page', () => {
    assert.deepEqual(languageOptions('/blogs/page/3', manifest)?.map((o) => o.href).slice(0, 3), ['/blogs/page/3', '/es/blogs', '/fr/blogs']);
});

test('English-only pages get no switcher', () => {
    for (const path of ['/t/abc', '/random-thoughts', '/sign-in']) assert.equal(languageOptions(path, manifest), null, path);
});
