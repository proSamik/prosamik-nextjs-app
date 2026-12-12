import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { APP_CARD_FENCE, appCardSlugs, getAppCard, renderAppCardHtml, renderAppCardMarkdown, replaceAppCardFences, requireAppCard } from './app-card.ts';
import { linkProviders } from './providers.ts';

const SITE = 'https://www.prosamik.com';

test('reads the card from the project product block', () => {
    const card = requireAppCard('mirror-howl');
    assert.equal(card.name, 'Mirror Howl');
    assert.match(card.icon.src, /^https:\/\/cdn\.prosamik\.com\/.+icon\.webp$/);
    assert.ok(card.icon.alt.length > 10);
    assert.deepEqual(card.links.map((link) => link.kind), ['github', 'testflight', 'mac', 'android', 'project']);
    assert.equal(card.links.find((link) => link.kind === 'github')?.url, 'https://github.com/proSamik/mirror-howl');
    assert.match(card.links.find((link) => link.kind === 'mac')?.url ?? '', /\/releases\/latest$/);
    assert.equal(card.links.at(-1)?.url, '/projects/mirror-howl');
});

test('panda-stream has no Android link, and the project path can be localized', () => {
    const card = requireAppCard(' panda-stream ', (slug) => `/es/projects/${slug}`);
    assert.deepEqual(card.links.map((link) => link.kind), ['github', 'testflight', 'mac', 'project']);
    assert.equal(card.links.at(-1)?.url, '/es/projects/panda-stream');
});

test('unknown slugs are rejected', () => {
    assert.equal(getAppCard('no-such-app'), null);
    assert.throws(() => requireAppCard('no-such-app'), /unknown project "no-such-app"/);
});

test('finds app-card fences and only those', () => {
    const body = 'Intro.\n\n```app-card\nmirror-howl\n```\n\n```bash\necho app-card\n```\n\n```app-card\npanda-stream  \n```\n';
    assert.deepEqual(appCardSlugs(body), ['mirror-howl', 'panda-stream']);
    assert.deepEqual(appCardSlugs('```app-cardx\nmirror-howl\n```'), []);
    assert.ok(APP_CARD_FENCE.global);
});

test('renders an accessible card with external links in new tabs', () => {
    const html = renderAppCardHtml(requireAppCard('mirror-howl'));
    assert.match(html, /^<aside class="blog-app-card" aria-label="Mirror Howl[^"]*">/);
    assert.match(html, /<img class="blog-app-card-icon" src="https:\/\/cdn\.prosamik\.com\/[^"]+" alt="Mirror Howl app icon[^"]*" width="48" height="48"/);
    assert.match(html, /<a class="blog-app-card-head" href="\/projects\/mirror-howl">/);
    const links = [...html.matchAll(/<a class="blog-app-card-link"[^>]*>/g)].map((match) => match[0]);
    assert.equal(links.length, 5);
    for (const link of links) {
        assert.match(link, /aria-label="[^"]+"/);
        if (/href="https?:/.test(link)) assert.match(link, /target="_blank" rel="noopener noreferrer"/);
        else assert.doesNotMatch(link, /target=/);
    }
    assert.match(html, /data-kind="github" href="https:\/\/github\.com\/proSamik\/mirror-howl"/);
    assert.match(html, /<svg[^>]*aria-hidden="true"/);
    assert.doesNotMatch(html, / · /);
});

test('the card is left alone by provider auto-linking', () => {
    const html = renderAppCardHtml(requireAppCard('panda-stream'));
    assert.equal(linkProviders(html, [{ name: 'Panda Stream', url: 'https://example.com' }]), html);
});

test('the Markdown twin gets plain links, not a code block', () => {
    const body = 'Before.\n\n```app-card\nmirror-howl\n```\n\nAfter.';
    const out = replaceAppCardFences(body, SITE);
    assert.doesNotMatch(out, /```/);
    assert.match(out, /\*\*\[Mirror Howl\]\(https:\/\/www\.prosamik\.com\/projects\/mirror-howl\)\*\*: Share and control/);
    assert.match(out, /^- \[GitHub\]\(https:\/\/github\.com\/proSamik\/mirror-howl\)$/m);
    assert.match(out, /^- \[TestFlight\]\(https:\/\/testflight\.apple\.com\/join\/[^)]+\)$/m);
    assert.match(out, /^- \[Download for Mac \(latest release\)\]\(https:\/\/github\.com\/proSamik\/mirror-howl\/releases\/latest\)$/m);
    assert.match(out, /^- \[Android APK\]\(https:\/\/github\.com\/[^)]+\.apk\)$/m);
    assert.match(out, /^- \[Project page\]\(https:\/\/www\.prosamik\.com\/projects\/mirror-howl\)$/m);
    assert.ok(out.startsWith('Before.\n\n**[Mirror Howl]') && out.endsWith('\n\nAfter.'));
    assert.equal(renderAppCardMarkdown(requireAppCard('panda-stream'), SITE).includes('Android'), false);
});

test('every app-card in a post names a real project, at most once per app', () => {
    const dir = path.join(process.cwd(), 'content/blogs');
    for (const slug of readdirSync(dir)) {
        const file = path.join(dir, slug, 'en.md');
        if (!existsSync(file)) continue;
        const used = appCardSlugs(readFileSync(file, 'utf8'));
        for (const app of used) assert.ok(getAppCard(app), `${slug}: unknown app-card "${app}"`);
        assert.equal(new Set(used).size, used.length, `${slug}: an app has more than one app-card`);
    }
});
