'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { CaptionsPhone, ProjectVisual } from './Visuals';
import { localizePath } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';
export default function SelectedWork() {
    const { locale } = useSiteLocale();
    const t = getSiteStrings(locale).home;
    const featured = [
        { id: 'rankizz', slug: 'rankizz', title: 'Rankizz', description: t.featured.rankizz },
        { id: 'subclip', slug: 'subclip', title: 'Subclip', description: t.featured.subclip },
        { id: 'captions', slug: 'subclip', title: t.captionsTitle, description: t.featured.captions },
    ];
    const gallery = useRef<HTMLDivElement>(null);
    const move = (direction: number) => gallery.current?.scrollBy({ left: direction * gallery.current.clientWidth * 0.86, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    return <section className="selected-work page-width" id="work" aria-labelledby="selected-work-heading">
        <div className="section-heading"><h2 id="selected-work-heading">{t.workHeading[0]}<br />{t.workHeading[1]}</h2><Link className="text-link" href={localizePath('/projects', locale)}>{t.allProjects} <ArrowUpRight size={19} /></Link></div>
        <div className="work-gallery" ref={gallery} aria-label={t.selectedProjects} tabIndex={0}>
            {featured.map(item => <Link key={item.id} href={localizePath(`/projects/${item.slug}`, locale)} className={`work-exhibit exhibit-${item.id}`}>{item.id === 'captions' ? <div className="project-visual visual-captions"><CaptionsPhone /></div> : <ProjectVisual slug={item.slug} />}<h3>{item.title}<ArrowUpRight size={19} /></h3><p>{item.description}</p><span className="exhibit-link">{t.readStory} <ArrowUpRight size={16} /></span></Link>)}
        </div>
        <div className="gallery-controls"><span>{t.dragHint}</span><button type="button" aria-label={t.prevProject} onClick={() => move(-1)}><ArrowLeft size={19} /></button><button type="button" aria-label={t.nextProject} onClick={() => move(1)}><ArrowRight size={19} /></button></div>
    </section>;
}
