import NewsletterSignup from '@/components/NewsletterSignup';
import Image from 'next/image';
import Link from 'next/link';
import { Caveat } from 'next/font/google';
import { SiModelcontextprotocol } from 'react-icons/si';
import { ArrowUpRight, Cloud, Monitor, Smartphone, Puzzle, Mic, Video, Phone } from 'lucide-react';
import DeviceStory from './DeviceStory';
import SelectedWork from './SelectedWork';
import Reveal from './Reveal';
import SkoolText from './SkoolText';
import BookCall from './BookCall';
import { Notebook } from './Visuals';
import { portfolioLinks, portfolioAsset } from '@/utils/portfolio';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';

// Handwritten face for the rotating hero word.
const hand = Caveat({ subsets: ['latin'], weight: ['700'], variable: '--font-hand', display: 'swap' });

export default function HomePage({ locale = 'en' }: { locale?: Locale }) {
    const t = getSiteStrings(locale).home;
    const cta = getSiteStrings(locale).nav.letsTalk;
    return <>
        <DeviceStory intro={<>
            <h1 className={`hero-title ${hand.variable}`}>{t.hero[0]}<br />{t.hero[1]}<br /><span className="sr-only">{t.heroSr} </span><span className="hero-flip" aria-hidden="true">
                <span className="flip-saas"><Cloud /><span className="hero-flip-text">{t.flip.saas}</span></span>
                <span className="flip-desktop"><Monitor /><span className="hero-flip-text">{t.flip.desktop}</span></span>
                <span className="flip-extension"><Puzzle /><span className="hero-flip-text">{t.flip.extensions}</span></span>
                <span className="flip-mobile"><Smartphone /><span className="hero-flip-text">{t.flip.mobile}</span></span>
                <span className="flip-mcp"><SiModelcontextprotocol /><span className="hero-flip-text">{t.flip.mcp}</span></span>
            </span></h1>
            <div className="hero-actions"><BookCall className="button button-primary">{cta} <ArrowUpRight size={18} /></BookCall><div><a className="button button-secondary" href={portfolioLinks.community} target="_blank" rel="noopener noreferrer">{t.joinCommunity} <ArrowUpRight size={18} /></a><span className="button-caption">{t.communityCaption} <SkoolText /></span></div></div>
        </>} />
        <Reveal><SelectedWork /></Reveal>
        <section className="journey-section page-width" aria-labelledby="journey-heading"><Reveal className="section-split"><div className="section-copy"><h2 id="journey-heading">{t.journeyHeading[0]}<br />{t.journeyHeading[1]}</h2><p className="section-description">{t.journeyLede[0]}<br />{t.journeyLede[1]}</p><div className="mini-timeline"><div><strong>2020</strong><span>{t.started}</span></div><div><strong>2024</strong><span>{t.independent}</span></div><div><strong>{t.now}</strong><span>{t.next}</span></div></div><Link href={localizePath('/about', locale)} className="text-link">{t.readJourney} <ArrowUpRight size={19} /></Link></div><Notebook /></Reveal></section>
        <section className="community-section page-width" id="community" aria-labelledby="community-heading"><Reveal className="section-split"><div className="section-copy"><h2 id="community-heading">{t.communityHeading[0]}<br />{t.communityHeading[1]}</h2><p className="section-description">{t.communityLede[0]}<br />{t.communityLede[1]}</p><a className="button button-primary" href={portfolioLinks.community} target="_blank" rel="noopener noreferrer">{t.joinCommunity} <ArrowUpRight size={18} /></a><span className="under-button">{t.on} <SkoolText /></span></div><Image className="community-art" src={portfolioAsset('community-v4.webp')} alt={t.communityAlt} width={1303} height={938} sizes="(max-width: 700px) 100vw, 60vw" /></Reveal></section>
        <section className="consultancy-section page-width" id="consultancy" aria-labelledby="consultancy-heading"><Reveal className="section-split"><div className="section-copy"><h2 id="consultancy-heading">{t.callHeading[0]}<br />{t.callHeading[1]}</h2><p className="section-description">{t.callLede[0]}<br />{t.callLede[1]}</p><BookCall className="button button-primary">{cta} <ArrowUpRight size={18} /></BookCall><p className="call-note">{t.callNote}</p></div><div className="call-portrait"><Image src={portfolioAsset('site/call-portrait-20261118.jpg')} alt="Samik Choudhury" width={684} height={720} sizes="(max-width: 700px) 90vw, 42vw" loading="eager" /><span className="call-name">Samik</span><div className="call-controls" aria-hidden="true"><span><Mic size={20} /></span><span><Video size={20} /></span><span className="call-end"><Phone size={20} /></span></div></div></Reveal></section>
        <section className="home-newsletter page-width" id="newsletter"><NewsletterSignup source="home" /></section>
    </>;
}
