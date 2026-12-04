import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { projects } from '../../data/projects.ts';
import { projectsEs } from '../../data/i18n/es/projects.ts';
import { PREFIXED_LOCALES } from './config.ts';
import { extractFaqs } from '../blogs/faq.ts';

// Translations must stay in step with the English source: every project has a translation with the same
// number of paragraphs, and every translated post keeps the frontmatter, lengths and FAQ the English needs.

test('every project has a Spanish translation with matching paragraph counts', () => {
    for (const project of projects) {
        const t = projectsEs[project.slug];
        assert.ok(t, `${project.slug}: missing from data/i18n/es/projects.ts`);
        for (const key of ['problem', 'motivation', 'mistakes', 'learnings', 'achievements'] as const) {
            assert.equal(t[key].length, project[key].length, `${project.slug}.${key}: paragraph count differs`);
        }
        assert.equal(t.storyLinkLabels?.length ?? 0, project.storyLinks?.length ?? 0, `${project.slug}: storyLinkLabels count differs`);
    }
    assert.deepEqual(Object.keys(projectsEs).sort(), projects.map((p) => p.slug).sort(), 'translations for removed projects');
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
    for (const slug of readdirSync(dir).filter((name) => existsSync(path.join(dir, name, `${locale}.md`)))) {
        test(`${slug} (${locale}): translated post is complete`, () => {
            const english = frontmatter(path.join(dir, slug, 'en.md')).data;
            const { data, body } = frontmatter(path.join(dir, slug, `${locale}.md`));
            assert.deepEqual(Object.keys(data), Object.keys(english), 'frontmatter keys or order differ from en.md');
            for (const key of ['publishedAt', 'updatedAt', 'order', 'related']) assert.equal(data[key], english[key], `${key} must match en.md`);
            assert.ok(data.seoTitle.length >= 30 && data.seoTitle.length <= 60, `seoTitle is ${data.seoTitle.length} characters`);
            assert.ok(data.description.length >= 90 && data.description.length <= 160, `description is ${data.description.length} characters`);
            assert.ok(extractFaqs(body).length >= 3, 'needs at least 3 FAQ entries');
        });
    }
}
