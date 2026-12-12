import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { projects } from '../../data/projects.ts';
import { DATA_TRANSLATIONS } from '../../data/i18n/index.ts';
import type { DataTranslation, ProjectTranslation } from '../../data/i18n/types.ts';
import { ENABLED_LOCALES, PREFIXED_LOCALES, type Locale } from './config.ts';
import { extractFaqs } from '../blogs/faq.ts';

// Translations must stay in step with the English source and with each other: every enabled language has
// every project, chapter and summary, with the same paragraph and line structure, and every translated post
// keeps the frontmatter, lengths and FAQ that structured data needs.

/** Japanese, Chinese and Korean say more per character, so their length floors are lower. */
const DENSE_SCRIPT: readonly Locale[] = ['ja', 'zh', 'ko'];
const reference = DATA_TRANSLATIONS.es!;

for (const locale of PREFIXED_LOCALES) {
    test(`${locale}: data translations exist and match the English structure`, () => {
        const data: DataTranslation | undefined = DATA_TRANSLATIONS[locale];
        if (!data) return assert.fail(`${locale}: register src/data/i18n/${locale}/ in src/data/i18n/index.ts`);
        assert.deepEqual(Object.keys(data.projects).sort(), projects.map((p) => p.slug).sort(), 'project slugs differ from src/data/projects.ts');
        for (const project of projects) {
            const t: ProjectTranslation = data.projects[project.slug];
            for (const key of ['problem', 'motivation', 'mistakes', 'learnings', 'achievements'] as const) {
                assert.equal(t[key].length, project[key].length, `${project.slug}.${key}: paragraph count differs`);
            }
            assert.equal(t.storyLinkLabels?.length ?? 0, project.storyLinks?.length ?? 0, `${project.slug}: storyLinkLabels count differs`);
            if (project.product) {
                const product = t.product;
                if (!product) return assert.fail(`${project.slug}: product translation missing`);
                assert.equal(product.buttonLabels.length, project.product.buttons.length, `${project.slug}.product.buttonLabels: count differs`);
                assert.equal(product.guideLabels.length, project.product.guides.length, `${project.slug}.product.guideLabels: count differs`);
                for (const key of ['screenshots', 'features', 'install', 'requirements'] as const) {
                    assert.equal(product[key].length, project.product[key].length, `${project.slug}.product.${key}: count differs`);
                }
                assert.equal(Boolean(product.diagram), Boolean(project.product.diagram), `${project.slug}.product.diagram: presence differs`);
            }
        }
        assert.deepEqual(Object.keys(data.timeline.periods).sort(), Object.keys(reference.timeline.periods).sort(), 'timeline periods differ');
        assert.deepEqual(Object.keys(data.timeline.events).sort(), Object.keys(reference.timeline.events).sort(), 'timeline events differ');
        for (const [slug, event] of Object.entries(reference.timeline.events)) {
            assert.equal(data.timeline.events[slug].description.split('\n').length, event.description.split('\n').length, `${slug}: line count differs`);
        }
        for (const label of ['Present', "July '24", "Dec '24"]) assert.ok(data.timeline.yearLabels[label], `yearLabels.${label} missing`);
        assert.deepEqual(Object.keys(data.milestoneSummaries).sort(), Object.keys(reference.milestoneSummaries).sort(), 'milestone summaries differ');
    });
}

test('every enabled language except English has data translations', () => {
    for (const locale of ENABLED_LOCALES) if (locale !== 'en') assert.ok(DATA_TRANSLATIONS[locale], locale);
});

const dir = path.join(process.cwd(), 'content', 'blogs');
const frontmatter = (file: string) => {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(readFileSync(file, 'utf8'));
    assert.ok(match, `${file}: frontmatter missing`);
    const data: Record<string, string> = {};
    for (const line of match[1].split(/\r?\n/)) {
        const i = line.indexOf(':');
        if (i > 0) data[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return { data, body: match[2] };
};

for (const locale of PREFIXED_LOCALES) {
    const [titleMin, descriptionMin] = DENSE_SCRIPT.includes(locale) ? [12, 40] : [30, 90];
    for (const slug of readdirSync(dir).filter((name) => existsSync(path.join(dir, name, `${locale}.md`)))) {
        test(`${slug} (${locale}): translated post is complete`, () => {
            const english = frontmatter(path.join(dir, slug, 'en.md')).data;
            const { data, body } = frontmatter(path.join(dir, slug, `${locale}.md`));
            assert.deepEqual(Object.keys(data), Object.keys(english), 'frontmatter keys or order differ from en.md');
            for (const key of ['publishedAt', 'updatedAt', 'order', 'related']) assert.equal(data[key], english[key], `${key} must match en.md`);
            assert.ok(data.seoTitle.length >= titleMin && data.seoTitle.length <= 65, `seoTitle is ${data.seoTitle.length} characters`);
            assert.ok(data.description.length >= descriptionMin && data.description.length <= 160, `description is ${data.description.length} characters`);
            assert.ok(extractFaqs(body).length >= 3, 'needs at least 3 FAQ entries under the translated FAQ heading');
        });
    }
}
