import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { Notebook } from '@/components/portfolio/Visuals';
import { getMilestone, getMilestoneSummary, getMilestoneYear, getMilestoneYears, getMilestones } from '@/lib/i18n/site-data';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { siteMetadata } from '@/utils/siteMetadata';

export const milestoneYearParams = () => getMilestoneYears().map(({ year }) => ({ year }));
export const milestoneParams = () => getMilestones().map(({ year, slug }) => ({ year, milestone: slug }));

export function milestoneYearMetadata(year: string, locale: Locale): Metadata {
    const t = getSiteStrings(locale).journey;
    const period = getMilestoneYear(year, locale);
    if (!period) return { title: t.notFound };
    const title = t.yearTitle(`${period.startLabel}–${period.endLabel}`);
    const description = period.yearRange.description || t.yearDescription(period.startLabel, period.endLabel);
    const path = `/milestone/${period.year}`;
    return {
        title,
        description,
        alternates: localeAlternates(path, locale),
        openGraph: { type: 'website', locale: openGraphLocale(locale), url: localizePath(path, locale), title, description },
        twitter: { card: 'summary_large_image', title, description },
    };
}

export function MilestoneYearView({ year, locale }: { year: string; locale: Locale }) {
    const t = getSiteStrings(locale).journey;
    const years = getMilestoneYears(locale);
    const period = years.find((item) => item.year === year);
    if (!period) notFound();

    const range = `${period.startLabel} — ${period.endLabel}`;
    const orderedEvents = [...period.events].reverse();
    const eventPath = (event: (typeof orderedEvents)[number]) =>
        localizePath(event.projectSlug ? `/projects/${event.projectSlug}` : `/milestone/${period.year}/${event.slug}`, locale);
    const itemListJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: t.yearTitle(`${period.startLabel}–${period.endLabel}`),
        description: period.yearRange.description,
        inLanguage: locale,
        url: `${siteMetadata.siteUrl}${localizePath(`/milestone/${period.year}`, locale)}`,
        mainEntity: {
            '@type': 'ItemList',
            itemListElement: orderedEvents.map((event, index) => ({ '@type': 'ListItem', position: index + 1, name: event.title, url: `${siteMetadata.siteUrl}${eventPath(event)}` })),
        },
    };

    const next = years[years.findIndex(item => item.year === period.year) - 1];
    return <article className="portfolio-page page-width">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />
        <Breadcrumbs items={[{ label: t.journey, href: localizePath('/about', locale) }, { label: range }]} />
        <header className="period-intro"><div><h1>{period.year === 'july-24-dec-24' ? t.changeOfDirection : range}</h1><span className="period-date">{range}</span><p>{period.yearRange.description}</p></div><Notebook eager /></header>
        <div className="period-list">{orderedEvents.map(event => <Link key={event.slug} className="period-entry" href={eventPath(event)}><div><h2>{event.title}</h2><p>{getMilestoneSummary(event, locale)}</p></div><ArrowUpRight size={25} /></Link>)}</div>
        <nav className="chapter-nav" aria-label={t.periodsNav}><Link href={localizePath('/about', locale)}>{t.allPeriods}</Link>{next && <Link href={localizePath(`/milestone/${next.year}`, locale)}>{t.nextPeriod}</Link>}</nav>
    </article>;
}

export function milestoneMetadata(year: string, slug: string, locale: Locale): Metadata {
    const t = getSiteStrings(locale).journey;
    const item = getMilestone(year, slug, locale);
    if (!item) return { title: t.notFound };
    const description = getMilestoneSummary(item.event, locale);
    const path = `/milestone/${item.year}/${item.slug}`;
    return {
        title: t.milestoneTitle(item.event.title),
        description,
        keywords: [...item.event.skills, ...(item.event.soft_skills || [])].map((skill) => skill.replace('#', '')),
        alternates: localeAlternates(path, locale),
        openGraph: { type: 'article', locale: openGraphLocale(locale), url: localizePath(path, locale), title: item.event.title, description },
        twitter: { card: 'summary_large_image', title: item.event.title, description },
    };
}

export function MilestoneView({ year, slug, locale }: { year: string; slug: string; locale: Locale }) {
    const t = getSiteStrings(locale).journey;
    const item = getMilestone(year, slug, locale);
    if (!item) notFound();

    const summary = getMilestoneSummary(item.event, locale);
    const range = `${item.period.startLabel} — ${item.period.endLabel}`;
    const descriptionLines = item.event.description
        .split('\n')
        .map((line) => ({ nested: line.startsWith('\t'), text: line.trim().replace(/^-\s*/, '') }))
        .filter(({ text }) => text.length > 0);

    const milestoneJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: item.event.title,
        description: summary,
        inLanguage: locale,
        url: `${siteMetadata.siteUrl}${localizePath(`/milestone/${item.year}/${item.slug}`, locale)}`,
        author: { '@type': 'Person', name: siteMetadata.creator, url: siteMetadata.siteUrl },
        keywords: [...item.event.skills, ...(item.event.soft_skills || [])].join(', '),
    };

    const related = getMilestones(locale).filter(other => other.year === item.year);
    const next = related[related.findIndex(other => other.slug === item.slug) + 1];
    return <article className="portfolio-page page-width">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(milestoneJsonLd) }} />
        <Breadcrumbs items={[{ label: t.journey, href: localizePath('/about', locale) }, { label: range, href: localizePath(`/milestone/${item.year}`, locale) }, { label: item.event.title }]} />
        <header className="chapter-hero"><div><span className="period-date">{range}</span><h1>{item.event.title}</h1><p>{summary}</p><div className="chapter-author"><Image src="/me-here.jpg" alt="Samik Choudhury" width={36} height={36} />Samik Choudhury</div></div><Notebook eager /></header>
        <div className="chapter-prose">{descriptionLines.map(({ nested, text }, index) => <p key={index} className={nested ? 'nested' : undefined}>{text}</p>)}<div className="skills-list" aria-label={t.skills}>{[...item.event.skills, ...(item.event.soft_skills || [])].map(skill => <span key={skill}>{skill.replace('#', '').replace(/([a-z])([A-Z])/g, '$1 $2')}</span>)}</div></div>
        <nav className="chapter-nav" aria-label={t.chaptersNav}><Link href={localizePath(`/milestone/${item.year}`, locale)}>{t.backToPeriod}</Link>{next && <Link href={localizePath(`/milestone/${next.year}/${next.slug}`, locale)}>{t.nextChapter}</Link>}</nav>
    </article>;
}
