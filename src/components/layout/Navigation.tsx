'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { getCalApi } from '@calcom/embed-react';
import BookCall from '@/components/portfolio/BookCall';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';
import { localizePath } from '@/lib/i18n/config';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { languageOptions, type BlogLocaleManifest } from '@/lib/i18n/switcher';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';
import { portfolioLinks } from '@/utils/portfolio';

export default function Navigation({ blogLocales }: { blogLocales: BlogLocaleManifest }) {
    const pathname = usePathname();
    const { locale, path } = useSiteLocale();
    const t = getSiteStrings(locale).nav;
    const links = [{ href: '/projects', label: t.work }, { href: '/blogs', label: t.blogs }, { href: '/about', label: t.journey }];
    // Shown on translated pages only (home, about, work, journey, blogs); hidden on /consistency, /t, etc.
    const languages = languageOptions(pathname || '/', blogLocales);
    const [openPath, setOpenPath] = useState<string | null>(null);
    const open = openPath === pathname;
    const toggle = useRef<HTMLButtonElement>(null);
    const header = useRef<HTMLElement>(null);
    // Home only: the header floats transparently over the hero, and turns solid once the page scrolls.
    const isHome = path === '/';
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        if (!isHome) return;
        const update = () => setScrolled(window.scrollY > 24);
        update();
        window.addEventListener('scroll', update, { passive: true });
        return () => window.removeEventListener('scroll', update);
    }, [isHome]);
    useEffect(() => {
        void getCalApi({ namespace: '30min' }).then(cal => cal('ui', { hideEventTypeDetails: false, layout: 'month_view' }));
    }, []);
    useEffect(() => {
        if (!open) return;
        const dismiss = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpenPath(null); toggle.current?.focus(); } };
        const outside = (e: PointerEvent) => { if (!header.current?.contains(e.target as Node)) setOpenPath(null); };
        document.addEventListener('keydown', dismiss);
        document.addEventListener('pointerdown', outside);
        return () => { document.removeEventListener('keydown', dismiss); document.removeEventListener('pointerdown', outside); };
    }, [open]);
    return (
        <header className={`site-header${isHome ? ' is-home' : ''}${isHome && !scrolled ? ' is-transparent' : ''}`} ref={header}>
            <div className="site-header-inner">
                <Link className="site-wordmark" href={localizePath('/', locale)} aria-label={t.home} onClick={() => setOpenPath(null)}><Image src="/icon.png" alt="prosamik logo" width={38} height={38} /><span>prosamik</span></Link>
                <nav id="primary-navigation" className={`site-navigation ${open ? 'is-open' : ''}`} aria-label={t.main}>
                    {links.map(({ href, label }) => {
                        const active = href === '/about' ? path === href || path.startsWith('/milestone/') : path.startsWith(href);
                        return <Link key={href} href={localizePath(href, locale)} aria-current={active ? 'page' : undefined} onClick={() => setOpenPath(null)}>{label}</Link>;
                    })}
                    <a className="nav-community" href={portfolioLinks.community} target="_blank" rel="noopener noreferrer">Zero to One <ArrowUpRight size={15} /></a>
                    <BookCall className="nav-mobile-call" onClick={() => setOpenPath(null)}>{t.letsTalk} <ArrowUpRight size={16} /></BookCall>
                    {languages && <LanguageSwitcher options={languages} locale={locale} variant="inline" onNavigate={() => setOpenPath(null)} />}
                </nav>
                <div className="nav-actions">
                    <BookCall className="nav-call">{t.letsTalk} <ArrowUpRight size={16} /></BookCall>
                    {languages && <LanguageSwitcher options={languages} locale={locale} variant="menu" />}
                </div>
                <button ref={toggle} className="nav-toggle" type="button" aria-label={open ? t.close : t.open} aria-expanded={open} aria-controls="primary-navigation" onClick={() => setOpenPath(open ? null : pathname)}>{open ? <X size={25} /> : <Menu size={25} />}</button>
            </div>
        </header>
    );
}
