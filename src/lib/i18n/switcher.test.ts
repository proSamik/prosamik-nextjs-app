import assert from 'node:assert/strict';
import test from 'node:test';
import { languageOptions } from './switcher.ts';

const manifest = { 'translated-post': ['en', 'es'] as const };

test('translated site pages offer every enabled language at the same path', () => {
    assert.deepEqual(languageOptions('/about', manifest), [
        { locale: 'en', href: '/about', current: true },
        { locale: 'es', href: '/es/about', current: false },
    ]);
    assert.deepEqual(languageOptions('/es', manifest)?.map((o) => [o.href, o.current]), [['/', false], ['/es', true]]);
    assert.deepEqual(languageOptions('/es/projects/subclip', manifest)?.map((o) => o.href), ['/projects/subclip', '/es/projects/subclip']);
});

test('a blog post offers only the languages it exists in, and none when it is English only', () => {
    assert.deepEqual(languageOptions('/es/blogs/translated-post', manifest)?.map((o) => [o.href, o.current]), [
        ['/blogs/translated-post', false],
        ['/es/blogs/translated-post', true],
    ]);
    assert.equal(languageOptions('/blogs/english-only', manifest), null);
});

test('later blog pages send other languages to their first page', () => {
    assert.deepEqual(languageOptions('/blogs/page/3', manifest)?.map((o) => o.href), ['/blogs/page/3', '/es/blogs']);
});

test('English-only pages get no switcher', () => {
    for (const path of ['/t/abc', '/random-thoughts', '/sign-in']) assert.equal(languageOptions(path, manifest), null, path);
});
