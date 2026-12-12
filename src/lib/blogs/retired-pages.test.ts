import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { projects } from '../../data/projects.ts';
import { ENABLED_LOCALES, localizePath } from '../i18n/config.ts';
import { tagSlug } from './filter.ts';
import { VM_TEST_AUTOMATION_CATEGORY, retiredPageRedirects } from './retired-pages.ts';

const dir = path.join(process.cwd(), 'content', 'blogs');
const category = (file: string) => /^category:\s*(.+)$/m.exec(readFileSync(file, 'utf8'))?.[1].trim();
const vmPosts = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(dir, entry.name, 'en.md')))
    .map((entry) => entry.name)
    .filter((slug) => category(path.join(dir, slug, 'en.md')) === VM_TEST_AUTOMATION_CATEGORY.en);

test('every VM test automation post uses its language\'s one category name, so the redirect tag lists them all', () => {
    assert.ok(vmPosts.length > 0);
    for (const locale of ENABLED_LOCALES) {
        for (const slug of vmPosts) {
            const file = path.join(dir, slug, `${locale}.md`);
            if (existsSync(file)) assert.equal(category(file), VM_TEST_AUTOMATION_CATEGORY[locale], `${slug}/${locale}.md category`);
        }
    }
});

test('the retired project page redirects permanently to the category in every language', () => {
    const redirects = retiredPageRedirects();
    for (const locale of ENABLED_LOCALES) {
        const redirect = redirects.find((r) => r.source === localizePath('/projects/vm-mcp-test-lab', locale));
        assert.ok(redirect, `${locale}: missing redirect`);
        assert.equal(redirect.permanent, true);
        const url = new URL(redirect.destination, 'https://example.com');
        assert.equal(url.pathname, localizePath('/blogs', locale));
        assert.equal(url.searchParams.get('tag'), tagSlug(VM_TEST_AUTOMATION_CATEGORY[locale]!));
    }
    assert.equal(redirects.find((r) => r.source === '/projects/vm-mcp-test-lab.md')?.destination, '/blogs?tag=vm-test-automation');
    assert.equal(redirects.find((r) => r.source === '/projects/vm-mcp-test-lab')?.destination, '/blogs?tag=vm-test-automation');
});

test('a redirect never shadows a live project', () => {
    const live = new Set(projects.map((p) => p.slug));
    for (const { source } of retiredPageRedirects()) {
        const slug = /\/projects\/([^/.]+)/.exec(source)?.[1];
        assert.ok(slug && !live.has(slug), `${source} points at a live project`);
    }
});
