// Pages that were taken off the site, and the page that now tells their story. next.config.ts serves these as
// permanent (308) redirects, so old links and search results land on the right place in the reader's language.

import { ENABLED_LOCALES, localizePath, type Locale } from '../i18n/config.ts';
import { tagSlug } from './filter.ts';

/** "VM test automation" in every language, spelled exactly like the `category` of the translated posts. */
export const VM_TEST_AUTOMATION_CATEGORY: Partial<Record<Locale, string>> = {
    en: 'VM test automation',
    es: 'Automatización de pruebas con VM',
    fr: 'Automatisation de tests en VM',
    de: 'VM-Testautomatisierung',
    pt: 'Automação de testes com VM',
    ru: 'Автоматизация тестов в ВМ',
    ja: 'VM テスト自動化',
    zh: '虚拟机测试自动化',
    ko: 'VM 테스트 자동화',
    vi: 'Tự động hóa test bằng VM',
};

/** The blog index filtered to one category (`/blogs?tag=<slug>`, prefixed per language). */
export const categoryHref = (category: string, locale: Locale) =>
    `${localizePath('/blogs', locale)}?tag=${encodeURIComponent(tagSlug(category))}`;

export interface PermanentRedirect {
    source: string;
    destination: string;
    permanent: true;
}

/** VM MCP Test Lab was a project page; its story and guides now live in the VM test automation category. */
export function retiredPageRedirects(): PermanentRedirect[] {
    const redirects: PermanentRedirect[] = [];
    for (const locale of ENABLED_LOCALES) {
        const category = VM_TEST_AUTOMATION_CATEGORY[locale] ?? VM_TEST_AUTOMATION_CATEGORY.en!;
        redirects.push({ source: localizePath('/projects/vm-mcp-test-lab', locale), destination: categoryHref(category, locale), permanent: true });
    }
    // The agent Markdown twin (English only) and the internal route it is rewritten to.
    const english = categoryHref(VM_TEST_AUTOMATION_CATEGORY.en!, 'en');
    redirects.push({ source: '/projects/vm-mcp-test-lab.md', destination: english, permanent: true });
    redirects.push({ source: '/md/projects/vm-mcp-test-lab', destination: english, permanent: true });
    return redirects;
}
