'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, ArrowUp } from 'lucide-react';
import { portfolioAsset, portfolioSocials } from '@/utils/portfolio';
import EmailLink from './EmailLink';
import NewsletterSignup from '@/components/NewsletterSignup';
import { localizePath } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';

export default function Footer() {
    const { locale } = useSiteLocale();
    const site = getSiteStrings(locale);
    const t = site.footer;
    return (
        <footer className="portfolio-footer page-width">
            <div className="footer-top">
                <div className="footer-contact"><h2>{t.heading[0]}<br />{t.heading[1]}</h2><EmailLink /></div>
                <nav aria-label={t.footerNav}><span>{t.explore}</span><Link href={localizePath('/projects', locale)}>{site.nav.work}</Link><Link href={localizePath('/blogs', locale)}>{site.nav.blogs}</Link><Link href={localizePath('/about', locale)}>{site.nav.journey}</Link><Link href={localizePath('/consistency', locale)}>{t.efforts}</Link></nav>
                <nav aria-label={t.socialNav}><span>{t.findMe}</span>{portfolioSocials.map(s => <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">{s.label}<ArrowUpRight size={14} /></a>)}</nav>
            </div>
            <div className="footer-newsletter"><NewsletterSignup source="footer" variant="card" /></div>
            <div className="footer-bottom"><a href="#top">{t.backToTop} <ArrowUp size={14} /></a></div>
            <Image className="footer-peek" src={portfolioAsset('site/footer-peek-20261118.jpg')} alt={t.peekAlt} width={1280} height={480} loading="eager" sizes="(max-width: 700px) 80vw, 520px" />
        </footer>
    );
}
