import type { Metadata } from 'next';
import ProjectsGallery from '@/components/portfolio/ProjectsGallery';
import { getProjects } from '@/lib/i18n/site-data';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { siteMetadata } from '@/utils/siteMetadata';

export function projectsMetadata(locale: Locale): Metadata {
    const t = getSiteStrings(locale).projects;
    return {
        title: t.title,
        description: t.description,
        alternates: localeAlternates('/projects', locale),
        openGraph: { type: 'website', locale: openGraphLocale(locale), url: localizePath('/projects', locale), title: t.title, description: t.description },
    };
}

export function ProjectsView({ locale }: { locale: Locale }) {
    const t = getSiteStrings(locale).projects;
    const projects = getProjects(locale);
    const previews = projects.map(({ slug, title, type, englishType, description, product }) => ({ slug, title, type, englishType, description, icon: product?.icon }));
    const list = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: `${siteMetadata.siteUrl}${localizePath(`/projects/${p.slug}`, locale)}` })) };
    return <div className="portfolio-page page-width"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} /><header className="page-heading"><h1>{t.heading[0]}<br />{t.heading[1]}</h1><p>{t.lede[0]}<br />{t.lede[1]}</p></header><ProjectsGallery projects={previews} /></div>;
}
