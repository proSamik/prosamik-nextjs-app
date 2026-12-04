import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { pageHref, pageWindow } from '@/lib/blogs/pagination';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import type { Locale } from '@/lib/i18n/config';

// Server-rendered, crawlable pagination links. Renders nothing when everything fits on one page.
export default function Pagination({ current, total, locale = 'en' }: { current: number; total: number; locale?: Locale }) {
    if (total <= 1) return null;
    const t = getBlogStrings(locale);
    const href = (page: number) => pageHref(page, locale);
    return (
        <nav className="blog-pagination" aria-label={t.blogPages}>
            {current > 1
                ? <Link className="blog-page-step" href={href(current - 1)} rel="prev" aria-label={t.previousPage}><ArrowLeft size={16} aria-hidden="true" /><span>{t.newer}</span></Link>
                : <span className="blog-page-step is-disabled" aria-hidden="true"><ArrowLeft size={16} /><span>{t.newer}</span></span>}
            <ol>
                {pageWindow(current, total).map((item, index) =>
                    item === '…'
                        ? <li key={`gap-${index}`} className="blog-page-gap" aria-hidden="true">…</li>
                        : <li key={item}>
                            <Link href={href(item)} aria-current={item === current ? 'page' : undefined} aria-label={t.pageLabel(item)} className={item === current ? 'is-current' : undefined}>{item}</Link>
                        </li>)}
            </ol>
            {current < total
                ? <Link className="blog-page-step" href={href(current + 1)} rel="next" aria-label={t.nextPage}><span>{t.older}</span><ArrowRight size={16} aria-hidden="true" /></Link>
                : <span className="blog-page-step is-disabled" aria-hidden="true"><span>{t.older}</span><ArrowRight size={16} /></span>}
        </nav>
    );
}
