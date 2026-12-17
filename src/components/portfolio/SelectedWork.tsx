'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { portfolioAsset } from '@/utils/portfolio';
import { localizePath } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';

// The two main products, each in its own row with the App Store shelf between them. Subclip shows its landing page in a
// browser frame (captured at 1440x1080); Rankizz shows the Chrome extension. Save a new image under a new date to refresh one.
const subclip = { id: 'subclip', title: 'Subclip', domain: 'subclip.app', src: portfolioAsset('home/subclip-landing-20261217.webp'), alt: 'Subclip landing page: Give your Agent a Real AI Video Editor, with the desktop editor below' } as const;
const rankizz = { id: 'rankizz', title: 'Rankizz', domain: null, src: portfolioAsset('home/rankizz-extension-20261217b.webp'), alt: 'Rankizz Chrome extension: a domain overview with top keywords, and an AI brand lookup with cited pages' } as const;

// App Store covers. Each keeps its own shape (iPhone or iPad); the shelf columns in portfolio.css match these
// ratios, so all covers end up the same height on wide screens.
const apps = [
    { id: 'videoEditor', slug: 'subclip', title: 'AI Video Editor', image: 'ai-video-editor-20261217.webp', width: 646, height: 1400, alt: 'AI Video Editor on iPhone: edit videos with AI, just say what you want' },
    { id: 'captions', slug: 'subclip', title: null, image: 'viral-captions-20261217.webp', width: 646, height: 1400, alt: 'Viral Captions by Subclip on iPhone: add viral captions in one tap' },
    { id: 'mirrorHowl', slug: 'mirror-howl', title: 'Mirror Howl', image: 'mirror-howl-20261217.webp', width: 646, height: 1400, alt: 'Mirror Howl: your iPhone on your Mac’s screen' },
    { id: 'pandaStream', slug: 'panda-stream', title: 'Panda Stream', image: 'panda-stream-20261217.webp', width: 1868, height: 1400, alt: 'Panda Stream: your iPad is the streaming studio' },
] as const;

export default function SelectedWork() {
    const { locale } = useSiteLocale();
    const t = getSiteStrings(locale).home;
    const shelf = useRef<HTMLDivElement>(null);
    const move = (direction: number) => shelf.current?.scrollBy({ left: direction * shelf.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    const feature = (product: typeof subclip | typeof rankizz) => <Link href={localizePath(`/projects/${product.id}`, locale)} className={`work-card work-feature work-feature-${product.id}`}>
        <div className="work-shot">
            {product.domain && <div className="work-browser-bar" aria-hidden="true"><i /><i /><i /><span>{product.domain}</span></div>}
            <Image src={product.src} alt={product.alt} width={1600} height={1200} sizes="(max-width: 700px) calc(100vw - 44px), (max-width: 1440px) 62vw, 840px" />
        </div>
        <div className="work-feature-copy"><h3>{product.title}<ArrowUpRight size={24} /></h3><p>{t.featured[product.id]}</p></div>
    </Link>;
    return <section className="selected-work page-width" id="work" aria-labelledby="selected-work-heading">
        <div className="section-heading"><h2 id="selected-work-heading">{t.workHeading[0]}<br />{t.workHeading[1]}</h2><Link className="text-link" href={localizePath('/projects', locale)}>{t.allProjects} <ArrowUpRight size={19} /></Link></div>
        {feature(subclip)}
        <div className="work-shelf" ref={shelf} role="group" aria-label={t.selectedProjects} tabIndex={0}>
            {apps.map(app => <Link key={app.id} href={localizePath(`/projects/${app.slug}`, locale)} className={`work-card work-app${app.width > app.height ? ' is-wide' : ''}`}>
                <div className="work-shot"><Image src={portfolioAsset(`home/${app.image}`)} alt={app.alt} width={app.width} height={app.height} sizes={app.width > app.height ? '(max-width: 999px) 560px, 620px' : '220px'} /></div>
                <h3>{app.title ?? t.captionsTitle}<ArrowUpRight size={18} /></h3><p>{t.featured[app.id]}</p>
            </Link>)}
        </div>
        <div className="gallery-controls"><span>{t.dragHint}</span><button type="button" aria-label={t.prevProject} onClick={() => move(-1)}><ArrowLeft size={19} /></button><button type="button" aria-label={t.nextProject} onClick={() => move(1)}><ArrowRight size={19} /></button></div>
        {feature(rankizz)}
    </section>;
}
