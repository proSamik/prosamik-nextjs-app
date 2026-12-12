// App cards for the author's own apps inside blog posts.
//
// Authors write a fenced block whose language is `app-card` and whose body is a project slug:
//
//   ```app-card
//   mirror-howl
//   ```
//
// The page renders a compact card (icon, name, one-line description, GitHub, TestFlight, downloads and
// the project page); the Markdown twin for agents gets the same facts as plain links. Every value comes
// from the project's `product` block in src/data/projects.ts, so posts never repeat a URL.
import { projects, type Project } from '../../data/projects.ts';

export type AppCardLinkKind = 'github' | 'testflight' | 'mac' | 'android' | 'project';

export interface AppCardLink {
    kind: AppCardLinkKind;
    /** Visible label (and the link text in the Markdown twin). */
    label: string;
    url: string;
}

export interface AppCard {
    slug: string;
    name: string;
    description: string;
    icon: { src: string; alt: string };
    links: AppCardLink[];
}

/** Matches one `app-card` fence in Markdown source. Group 1 is the slug line. */
export const APP_CARD_FENCE = /^```app-card[ \t]*\r?\n([^\n]*?)[ \t]*\r?\n```[ \t]*$/gm;

const buttonUrl = (project: Project, kind: 'github' | 'testflight' | 'android') =>
    project.product?.buttons.find((button) => button.kind === kind)?.url;

/** The card for a project slug, or null when the project doesn't exist or has no product block. */
export function getAppCard(slug: string, projectPath: (slug: string) => string = (s) => `/projects/${s}`): AppCard | null {
    const project = projects.find((item) => item.slug === slug.trim());
    if (!project?.product) return null;
    const { product } = project;
    const links: Array<AppCardLink | null> = [
        withUrl('github', 'GitHub', buttonUrl(project, 'github')),
        withUrl('testflight', 'TestFlight', buttonUrl(project, 'testflight')),
        withUrl('mac', 'Download for Mac', product.downloadUrl),
        withUrl('android', 'Android APK', buttonUrl(project, 'android')),
        withUrl('project', 'Project page', projectPath(project.slug)),
    ];
    return {
        slug: project.slug,
        name: project.title,
        description: project.description,
        icon: { src: product.icon.src, alt: product.icon.alt },
        links: links.filter((link): link is AppCardLink => link !== null),
    };
}

function withUrl(kind: AppCardLinkKind, label: string, url: string | undefined): AppCardLink | null {
    return url ? { kind, label, url } : null;
}

/** Same as getAppCard, but a typo in a post fails the build instead of rendering nothing. */
export function requireAppCard(slug: string, projectPath?: (slug: string) => string): AppCard {
    const card = getAppCard(slug, projectPath);
    if (!card) throw new Error(`app-card: unknown project "${slug.trim()}" (expected a slug from src/data/projects.ts with a product block)`);
    return card;
}

const escapeHtml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const svg = (body: string, filled = true) =>
    `<svg viewBox="0 0 24 24" width="16" height="16" ${filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true" focusable="false">${body}</svg>`;

/** Same marks as the project page buttons: Simple Icons for GitHub and Android, the Apple logo for TestFlight, Lucide for the rest (a download arrow for the Mac download). */
const ICONS: Record<AppCardLinkKind, string> = {
    github: svg('<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>'),
    testflight: svg('<path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>'),
    mac: svg('<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>', false),
    android: svg('<path d="M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z"/>'),
    project: svg('<path d="M7 7h10v10"/><path d="M7 17 17 7"/>', false),
};

const ARIA_LABELS: Record<AppCardLinkKind, (name: string) => string> = {
    github: (name) => `${name} on GitHub (opens in a new tab)`,
    testflight: (name) => `Join the ${name} beta on TestFlight (opens in a new tab)`,
    mac: (name) => `Download ${name} for Mac, latest release (opens in a new tab)`,
    android: (name) => `Download the ${name} Android APK (opens in a new tab)`,
    project: (name) => `${name} project page`,
};

/** The card as HTML. Text is escaped; external links open in a new tab with rel="noopener noreferrer". */
export function renderAppCardHtml(card: AppCard): string {
    const name = escapeHtml(card.name);
    const projectUrl = card.links.find((link) => link.kind === 'project')?.url;
    const head = `<img class="blog-app-card-icon" src="${escapeHtml(card.icon.src)}" alt="${escapeHtml(card.icon.alt)}" width="48" height="48" loading="lazy" decoding="async"><span class="blog-app-card-name">${name}</span>`;
    const links = card.links
        .map((link) => {
            const external = /^https?:\/\//.test(link.url);
            const attrs = [
                `class="blog-app-card-link" data-kind="${link.kind}"`,
                `href="${escapeHtml(link.url)}"`,
                external ? 'target="_blank" rel="noopener noreferrer"' : '',
                `aria-label="${escapeHtml(ARIA_LABELS[link.kind](card.name))}"`,
                `title="${escapeHtml(link.label)}"`,
            ].filter(Boolean);
            return `<li><a ${attrs.join(' ')}>${ICONS[link.kind]}<span>${escapeHtml(link.label)}</span></a></li>`;
        })
        .join('');
    return [
        `<aside class="blog-app-card" aria-label="${name}, the app this section is about">`,
        projectUrl ? `<a class="blog-app-card-head" href="${escapeHtml(projectUrl)}">${head}</a>` : `<div class="blog-app-card-head">${head}</div>`,
        `<p class="blog-app-card-desc">${escapeHtml(card.description)}</p>`,
        `<ul class="blog-app-card-links" aria-label="${name} links">${links}</ul>`,
        '</aside>\n',
    ].join('');
}

/** The card for the Markdown twin: plain, readable links (absolute URLs), no code block. */
export function renderAppCardMarkdown(card: AppCard, siteUrl: string): string {
    const absolute = (url: string) => (url.startsWith('/') ? `${siteUrl}${url}` : url);
    const label = (link: AppCardLink) => (link.kind === 'mac' ? 'Download for Mac (latest release)' : link.label);
    const projectUrl = card.links.find((link) => link.kind === 'project')?.url;
    const title = projectUrl ? `[${card.name}](${absolute(projectUrl)})` : card.name;
    return [`**${title}**: ${card.description}`, '', ...card.links.map((link) => `- [${label(link)}](${absolute(link.url)})`)].join('\n');
}

/** Replaces every `app-card` fence in a post body with the twin's plain-link version. */
export function replaceAppCardFences(markdown: string, siteUrl: string, projectPath?: (slug: string) => string): string {
    return markdown.replace(APP_CARD_FENCE, (_match, slug: string) => renderAppCardMarkdown(requireAppCard(slug, projectPath), siteUrl));
}

/** Slugs used by `app-card` fences in a post body, in order. */
export function appCardSlugs(markdown: string): string[] {
    return [...markdown.matchAll(APP_CARD_FENCE)].map((match) => match[1].trim());
}
