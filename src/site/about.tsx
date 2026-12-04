import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Notebook } from '@/components/portfolio/Visuals';
import { dataTimelineData } from '@/utils/dataTimelineData';
import { siteMetadata } from '@/utils/siteMetadata';
import { getMilestoneYears } from '@/lib/i18n/site-data';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { localizePath, type Locale } from '@/lib/i18n/config';

export function aboutMetadata(locale: Locale): Metadata {
    const t = getSiteStrings(locale).about;
    return {
        title: t.title,
        description: t.description,
        keywords: ['prosamik', 'Army Institute of Technology Pune', 'Google Developer Student Club', 'GDSC', 'AIT Pune'],
        alternates: localeAlternates('/about', locale),
        openGraph: {
            type: 'profile',
            locale: openGraphLocale(locale),
            url: localizePath('/about', locale),
            title: t.title,
            description: t.description,
            images: [{ url: siteMetadata.defaultImage, width: siteMetadata.ogImageWidth, height: siteMetadata.ogImageHeight, alt: t.ogAlt }],
        },
        twitter: {
            card: 'summary_large_image',
            site: `@${siteMetadata.twitterUsername}`,
            creator: `@${siteMetadata.twitterUsername}`,
            title: t.title,
            description: t.description,
            images: [{ url: siteMetadata.defaultImage, alt: t.ogAlt }],
        },
    };
}

function profileJsonLd(description: string) {
    return {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        mainEntity: {
            '@type': 'Person',
            name: 'Samik Choudhury',
            givenName: 'Samik',
            familyName: 'Choudhury',
            jobTitle: 'Product Developer',
            url: siteMetadata.siteUrl,
            image: siteMetadata.defaultImage,
            description,
            alumniOf: [{ '@type': 'CollegeOrUniversity', name: 'Army Institute of Technology, Pune', url: 'https://aitpune.edu.in', startDate: '2020', endDate: '2024' }],
            worksFor: [{ '@type': 'Organization', name: 'proSamik', url: siteMetadata.siteUrl, startDate: '2025' }],
            memberOf: [{ '@type': 'Organization', name: 'Google Developer Student Clubs', url: 'https://developers.google.com/community/gdsc' }],
            knowsAbout: dataTimelineData.flatMap((period) =>
                period.events.flatMap((event) => [
                    ...event.skills.map((skill) => ({ '@type': 'DefinedTerm', name: skill.replace('#', ''), termCode: 'TechnicalSkill' })),
                    ...(event.soft_skills?.map((skill) => ({ '@type': 'DefinedTerm', name: skill.replace('#', ''), termCode: 'SoftSkill' })) || []),
                ])
            ),
        },
    };
}

export function AboutView({ locale }: { locale: Locale }) {
    const t = getSiteStrings(locale).about;
    return <article className="portfolio-page page-width">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd(t.description)) }} />
        <header className="about-intro"><div><h1>{t.heading[0]}<br />{t.heading[1]}</h1><p>{t.lede[0]}<br />{t.lede[1]}</p></div><Notebook eager /></header>
        <div className="about-bio"><p>{t.bio[0]}</p><p>{t.bio[1]}</p></div>
        <div className="journey-periods">{getMilestoneYears(locale).map(period => <Link className="journey-period" key={period.year} href={localizePath(`/milestone/${period.year}`, locale)}><span className="journey-period-time">{period.startLabel} — {period.endLabel}</span><div><h2>{period.yearRange.description || t.chapterFallback}</h2><p>{t.moments(period.events.length)}</p></div><ArrowUpRight size={22} /></Link>)}</div>
        <div className="journal-links"><Link href={localizePath('/consistency', locale)}>{t.everydayEffort} <ArrowUpRight size={18} /></Link></div>
    </article>;
}
