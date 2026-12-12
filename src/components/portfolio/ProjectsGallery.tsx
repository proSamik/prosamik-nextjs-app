'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Project, ProjectImage } from '@/data/projects';
import { ProjectVisual } from './Visuals';
import { localizePath } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';
// `type` is shown (translated); `englishType` drives the Apps / Extensions filter in every language.
type PreviewProject = Pick<Project, 'slug' | 'title' | 'description' | 'type'> & { englishType: string; icon?: ProjectImage };
const filters = ['All', 'Apps', 'Extensions'] as const;
export default function ProjectsGallery({ projects }: { projects: PreviewProject[] }) {
    const { locale } = useSiteLocale();
    const t = getSiteStrings(locale).projects;
    const [filter, setFilter] = useState<(typeof filters)[number]>('All');
    const visible = projects.filter(p => filter === 'All' || (filter === 'Apps' ? /\bapps?\b/i.test(p.englishType) : p.englishType.includes('Extension')));
    return <>
        <div className="project-filters" role="group" aria-label={t.filterLabel}>{filters.map(name => <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>{t.filters[name]}</button>)}<span aria-live="polite">{t.count(visible.length)}</span></div>
        <div className="projects-grid">{visible.map((p, index) => <Link className="project-tile" key={p.slug} href={localizePath(`/projects/${p.slug}`, locale)}><ProjectVisual slug={p.slug} icon={p.icon} eager={index < 2} /><div className="project-caption"><span className="project-type">{p.type}</span><h2>{p.title}<ArrowUpRight size={22} /></h2><p>{p.description}</p><span className="text-link">{getSiteStrings(locale).home.readStory} <ArrowUpRight size={16} /></span></div></Link>)}</div>
    </>;
}
