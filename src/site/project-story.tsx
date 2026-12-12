import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { ProjectVisual } from '@/components/portfolio/Visuals';
import { ProductButtons, ProjectProductBlock } from '@/components/portfolio/ProjectProduct';
import { getProject, getProjects, type LocalizedProject } from '@/lib/i18n/site-data';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { siteMetadata } from '@/utils/siteMetadata';

export function projectStoryParams() {
    return getProjects().map((project) => ({ slug: project.slug }));
}

export function projectStoryMetadata(slug: string, locale: Locale): Metadata {
    const project = getProject(slug, locale);
    const t = getSiteStrings(locale).projects;
    if (!project) return { title: t.notFound };
    const title = `${project.title} | ${t.storySuffix}`;
    return {
        title,
        description: project.description,
        keywords: [project.title, project.type, 'Samik projects', 'product development'],
        alternates: localeAlternates(`/projects/${project.slug}`, locale),
        openGraph: { type: 'article', locale: openGraphLocale(locale), url: localizePath(`/projects/${project.slug}`, locale), title, description: project.description },
        twitter: { card: 'summary_large_image', title, description: project.description },
    };
}

function escapeRegularExpression(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Mentions of other projects (and the story's own links) inside a paragraph become links.
function ProjectStoryText({ text, project, projects, locale }: { text: string; project: LocalizedProject; projects: LocalizedProject[]; locale: Locale }) {
    const linkableProjects = projects.filter((candidate) => candidate.slug !== project.slug);
    const linkableText = [...linkableProjects.map((candidate) => candidate.title), ...(project.storyLinks || []).map((link) => link.label)];
    const titlePattern = linkableText.map(escapeRegularExpression).sort((first, second) => second.length - first.length).join('|');
    if (!titlePattern) return text;
    const titleMatcher = new RegExp(`(${titlePattern})`, 'gi');

    return text.split(titleMatcher).map((part, index) => {
        const externalLink = project.storyLinks?.find((link) => link.label.toLowerCase() === part.toLowerCase());
        if (externalLink) {
            // Internal guides (/blogs/...) link to the English post; the /<locale> twin may not exist.
            const internal = externalLink.url.startsWith('/');
            return internal
                ? <Link key={`${externalLink.url}-${index}`} href={externalLink.url} className="story-inline-link">{part}</Link>
                : <a key={`${externalLink.url}-${index}`} href={externalLink.url} target="_blank" rel="noopener noreferrer" className="story-inline-link">{part}</a>;
        }
        const linkedProject = linkableProjects.find((candidate) => candidate.title.toLowerCase() === part.toLowerCase());
        if (!linkedProject) return part;
        return <Link key={`${linkedProject.slug}-${index}`} href={localizePath(`/projects/${linkedProject.slug}`, locale)} className="story-inline-link">{part}</Link>;
    });
}

export function ProjectStoryView({ slug, locale }: { slug: string; locale: Locale }) {
    const project = getProject(slug, locale);
    if (!project) notFound();
    const t = getSiteStrings(locale).projects;
    const projects = getProjects(locale);

    const projectJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: project.title,
        description: project.description,
        applicationCategory: project.type,
        url: project.projectUrl,
        inLanguage: locale,
        author: { '@type': 'Person', name: siteMetadata.creator, url: siteMetadata.siteUrl },
        ...(project.product && {
            operatingSystem: project.product.operatingSystem,
            downloadUrl: project.product.downloadUrl,
            image: project.product.icon.src.startsWith('http') ? project.product.icon.src : `${siteMetadata.siteUrl}${project.product.icon.src}`,
        }),
    };

    // Section ids stay English in every language, so anchors such as #the-problem keep working.
    const sections = [
        { id: 'the-problem', title: t.sections.problem, paragraphs: project.problem },
        { id: 'the-motivation', title: t.sections.motivation, paragraphs: project.motivation },
        { id: 'mistakes', title: t.sections.mistakes, paragraphs: project.mistakes },
        { id: 'learning', title: t.sections.learnings, paragraphs: project.learnings },
        { id: 'achievements', title: t.sections.achievements, paragraphs: project.achievements },
    ];
    const next = projects[(projects.findIndex(p => p.slug === project.slug) + 1) % projects.length];
    return (
        <article className="portfolio-page page-width">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(projectJsonLd) }} />
            <Breadcrumbs items={[{ label: getSiteStrings(locale).nav.work, href: localizePath('/projects', locale) }, { label: project.title }]} />
            <header className="story-hero">
                <div><h1>{t.headlines[project.slug] || project.title}</h1><p className="story-type">{project.title} · {project.type}</p><p className="story-description">{project.description}</p>{project.product
                    ? <><ProductButtons product={project.product} label={t.product.downloads} /><a className="text-link product-website" href={project.projectUrl} target="_blank" rel="noopener noreferrer">{t.visit(project.title)} <ArrowUpRight size={16} /></a></>
                    : <a className="button button-primary" href={project.projectUrl} target="_blank" rel="noopener noreferrer">{t.visit(project.title)} <ArrowUpRight size={18} /></a>}</div>
                <ProjectVisual slug={project.slug} icon={project.product?.icon} eager />
            </header>
            {project.product && <ProjectProductBlock product={project.product} t={t.product} />}
            <div className="story-layout">
                <nav className="story-toc" aria-label={t.contents}>{sections.map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}</nav>
                <div className="story-body">{sections.map(section => (
                    <section key={section.id} id={section.id}>
                        <h2>{section.title}</h2>
                        {section.paragraphs.map((paragraph, index) => <p key={index} className="leading-7 text-gray-700"><ProjectStoryText text={paragraph} project={project} projects={projects} locale={locale} /></p>)}
                    </section>
                ))}</div>
            </div>
            <nav className="story-next" aria-label={t.moreProjects}><Link href={localizePath('/projects', locale)}>{t.allProjects}</Link><Link href={localizePath(`/projects/${next.slug}`, locale)}>{t.nextProject(next.title)}</Link></nav>
        </article>
    );
}
