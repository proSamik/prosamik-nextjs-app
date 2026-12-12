import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFilterSearch, buildTags, filterPosts, parseFilterParams, sortPosts, tagSlug, type BlogListItem } from './filter.ts';

const item = (slug: string, title: string, category: string, keywords: string[] = [], description = '', publishedAt = '2026-01-01', updatedAt = publishedAt): BlogListItem =>
    ({ slug, href: `/blogs/${slug}`, title, description, category, readTime: '10 min', keywords, publishedAt, updatedAt });

const items = [
    item('a', 'How to Use a UTM MCP Server for Windows', 'VM test automation', ['utm', 'windows mcp'], 'Test apps in a VM.', '2026-03-01', '2026-03-01'),
    item('b', 'SSH into a Linux VM from a Mac', 'Remote access', ['ssh', 'openssh'], '', '2026-01-10', '2026-06-01'),
    item('c', 'Cron Jobs for Next.js in Coolify', 'Deployment', ['coolify cron job'], 'Scheduled tasks.', '2026-05-01', '2026-05-02'),
    item('d', 'Healthcheck in Coolify', 'Deployment', ['coolify healthcheck'], '', '2026-02-01', '2026-02-01'),
];

test('tags: one per category with counts, in first-seen order', () => {
    assert.deepEqual(buildTags(items).map((t) => [t.slug, t.count]), [['vm-test-automation', 1], ['remote-access', 1], ['deployment', 2]]);
    assert.equal(tagSlug('MCP servers'), 'mcp-servers');
});

test('translated categories get their own, readable tag', () => {
    assert.equal(tagSlug('Automatización de pruebas con VM'), 'automatizacion-de-pruebas-con-vm');
    assert.equal(tagSlug('VM テスト自動化'), 'vm-テスト自動化');
    assert.equal(tagSlug('デプロイ'), 'デプロイ');
    assert.equal(tagSlug('VM 테스트 자동화'), 'vm-테스트-자동화');
    assert.equal(tagSlug('虚拟机测试自动化'), '虚拟机测试自动化');
    assert.equal(tagSlug('Автоматизация тестов в ВМ'), 'автоматизация-тестов-в-вм');
    assert.notEqual(tagSlug('部署'), tagSlug('远程访问'));
});

test('empty search and no tag returns everything', () => assert.equal(filterPosts(items, '  ', null).length, 4));

test('search is case-insensitive and matches title, description and keywords', () => {
    assert.deepEqual(filterPosts(items, 'UTM', null).map((i) => i.slug), ['a']);
    assert.deepEqual(filterPosts(items, 'scheduled', null).map((i) => i.slug), ['c']);
    assert.deepEqual(filterPosts(items, 'openssh', null).map((i) => i.slug), ['b']);
});

test('every word must match (AND), in any order', () => {
    assert.deepEqual(filterPosts(items, 'coolify cron', null).map((i) => i.slug), ['c']);
    assert.deepEqual(filterPosts(items, 'cron coolify', null).map((i) => i.slug), ['c']);
    assert.deepEqual(filterPosts(items, 'coolify docker', null), []);
});

test('tag and search combine', () => {
    assert.deepEqual(filterPosts(items, '', 'deployment').map((i) => i.slug), ['c', 'd']);
    assert.deepEqual(filterPosts(items, 'health', 'deployment').map((i) => i.slug), ['d']);
    assert.deepEqual(filterPosts(items, 'health', 'remote-access'), []);
});

test('URL params round-trip and unknown tags are ignored', () => {
    const tags = buildTags(items);
    assert.equal(buildFilterSearch('', null), '');
    assert.equal(buildFilterSearch(' ssh ', 'remote-access'), '?q=ssh&tag=remote-access');
    assert.equal(buildFilterSearch('ssh', null, 'modified'), '?q=ssh&sort=modified');
    assert.equal(buildFilterSearch('', null, 'default'), '');
    assert.deepEqual(parseFilterParams('?q=ssh&tag=remote-access', tags), { query: 'ssh', tag: 'remote-access', sort: 'default' });
    assert.deepEqual(parseFilterParams('?tag=nope&sort=nope', tags), { query: '', tag: null, sort: 'default' });
    assert.deepEqual(parseFilterParams('?sort=published', tags), { query: '', tag: null, sort: 'published' });
});

test('sort: default keeps order, date sorts are newest first and do not mutate', () => {
    assert.deepEqual(sortPosts(items, 'default').map((i) => i.slug), ['a', 'b', 'c', 'd']);
    assert.deepEqual(sortPosts(items, 'published').map((i) => i.slug), ['c', 'a', 'd', 'b']);
    assert.deepEqual(sortPosts(items, 'modified').map((i) => i.slug), ['b', 'c', 'a', 'd']);
    assert.deepEqual(items.map((i) => i.slug), ['a', 'b', 'c', 'd']);
});

test('sort: same-day posts put the later curated entry first', () => {
    const sameDay = [item('old', 'Old', 'X', [], '', '2026-12-01'), item('new', 'New', 'X', [], '', '2026-12-01')];
    assert.deepEqual(sortPosts(sameDay, 'published').map((i) => i.slug), ['new', 'old']);
});
