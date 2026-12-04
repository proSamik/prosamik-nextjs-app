'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';
import type { BlogLocaleManifest } from '@/lib/i18n/switcher';
import Navigation from '@/components/layout/Navigation';
import Footer from '@/components/layout/Footer';
import PostHogPublicPageView from '@/components/analytics/PostHogPublicPageView';

export default function MainLayout({ children, blogLocales }: { children: ReactNode; blogLocales: BlogLocaleManifest }) {
    const pathname = usePathname() || '';
    const { locale } = useSiteLocale();
    // <html lang> comes from the static root layout (English); keep it in step with translated pages.
    useEffect(() => { document.documentElement.lang = locale; }, [locale]);
    if (pathname === '/samik-admin' || pathname.startsWith('/samik-admin/') || pathname === '/oauth-consent' || pathname === '/sign-in') {
        return <><PostHogPublicPageView />{children}</>;
    }
    return (
        <div className="portfolio-site" id="top">
            <PostHogPublicPageView />
            <a className="site-skip" href="#main-content">Skip to content</a>
            <Navigation blogLocales={blogLocales} />
            <main id="main-content" className="site-content" tabIndex={-1} lang={locale}>{children}</main>
            <Footer />
        </div>
    );
}
