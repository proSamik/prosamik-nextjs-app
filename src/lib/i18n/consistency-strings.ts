// UI copy for /consistency (summary cards, streak cards, contribution and upload calendars, share menu).
// The components are also used by the admin and the embed cards, which keep the English default.

import { DEFAULT_LOCALE, type Locale } from './config.ts';
import { TRANSLATIONS } from './locales/index.ts';

export interface ConsistencyStrings {
    dateLocale: string;
    efforts: string;
    noActiveStreak: string;
    waitingForSync: string;
    present: string;
    totalContributions: string;
    totalUploads: string;
    currentStreak: string;
    longestStreak: string;
    viewDetails: (name: string) => string;
    index: { title: string; description: string; ogTitle: string; ogDescription: string; heading: string; platforms: string; personalChannel: string; subclipChannel: string; jsonLdName: string };
    platform: {
        title: (name: string) => string; github: string; youtube: string; subclip: string; notFound: string;
        timezone: string; lastSynced: string; githubJsonLd: string;
    };
    graph: {
        heading: string; completedDays: string; contributions: string; contribution: string; lastYear: string; inYear: (year: number) => string;
        mon: string; wed: string; fri: string; defaultTitle: string; calendarLastYear: (title: string) => string; calendarYear: (title: string, year: number) => string;
        noData: (date: string) => string; on: (status: string, date: string) => string; completed: string; incomplete: string; notUpdated: string; future: string; futureDate: string;
        less: string; more: string; range: string; last365: string; viewOnGitHub: string; empty: string;
    };
    youtube: {
        defaultTitle: string; shorts: string; longForm: string; calendar: string; dayUploads: (shorts: number, longForm: number, date: string) => string;
        noUploads: string; uploads: (count: string) => string; range: string; uploadsLabel: string; currentStreak: string;
        empty: string; noData: string; noVideos: string; heading: (shorts: number, longForm: number, period: string) => string;
    };
    popover: { details: string; close: string };
    share: { imageCopied: string; imageUrlCopied: string; label: (platform: string, card: string) => string; copyImage: string; copyImageUrl: string };
}

const en: ConsistencyStrings = {
    dateLocale: 'en-US',
    efforts: 'Efforts',
    noActiveStreak: 'No active streak',
    waitingForSync: 'Waiting for first sync',
    present: 'Present',
    totalContributions: 'Total Contributions',
    totalUploads: 'Total Uploads',
    currentStreak: 'Current Streak',
    longestStreak: 'Longest Streak',
    viewDetails: (name) => `View ${name} streak details`,
    index: {
        title: 'My Consistency Streaks',
        description: 'Samik’s GitHub contribution and YouTube publishing streaks, measured daily in UTC.',
        ogTitle: 'Samik Choudhury’s Consistency Streaks',
        ogDescription: 'Explore Samik’s GitHub contribution and YouTube publishing consistency.',
        heading: 'My Contributions :)',
        platforms: 'Consistency platforms',
        personalChannel: 'Personal Channel',
        subclipChannel: 'Subclip YouTube',
        jsonLdName: 'Samik Choudhury’s Consistency Streaks',
    },
    platform: {
        title: (name) => `My ${name} Consistency`,
        github: 'Samik’s GitHub contribution streak, contribution history, and yearly activity calendar.',
        youtube: 'Samik’s YouTube publishing streaks for Shorts and long-form videos, with yearly upload calendars.',
        subclip: 'Publishing streaks for the Subclip YouTube channel, with Shorts, long-form videos, and yearly upload calendars.',
        notFound: 'Consistency Platform Not Found',
        timezone: 'Timezone - UTC',
        lastSynced: 'Last synced',
        githubJsonLd: 'Samik’s GitHub Contribution Streak',
    },
    graph: {
        heading: 'Contribution graph', completedDays: 'completed days', contributions: 'contributions', contribution: 'contribution',
        lastYear: 'in the last 365 days', inYear: (year) => `in ${year}`, mon: 'Mon', wed: 'Wed', fri: 'Fri', defaultTitle: 'GitHub contribution',
        calendarLastYear: (title) => `${title} calendar for the last 365 days`, calendarYear: (title, year) => `${title} calendar for ${year}`,
        noData: (date) => `No contribution data yet for ${date}`, on: (status, date) => `${status} on ${date}`,
        completed: 'Completed', incomplete: 'Incomplete', notUpdated: 'Not updated', future: 'Future', futureDate: 'Future date',
        less: 'Less', more: 'More', range: 'Contribution range', last365: 'Last 365 days', viewOnGitHub: 'View activity on GitHub ↗',
        empty: 'Contribution data will appear after the first scheduled sync.',
    },
    youtube: {
        defaultTitle: 'My YouTube Consistency', shorts: 'Shorts', longForm: 'Long-form videos', calendar: 'YouTube publishing calendar',
        dayUploads: (shorts, longForm, date) => `${shorts} Shorts and ${longForm} long-form videos on ${date}`,
        noUploads: 'No uploads', uploads: (count) => `${count} uploads`, range: 'YouTube range', uploadsLabel: 'Uploads', currentStreak: 'Current streak',
        empty: 'YouTube data will appear after the first sync.', noData: 'No publishing data yet.', noVideos: 'No videos published.',
        heading: (shorts, longForm, period) => `${shorts} Shorts and ${longForm} long-form videos ${period}`,
    },
    popover: { details: 'Day details', close: 'Close day details' },
    share: { imageCopied: 'Image copied', imageUrlCopied: 'Image URL copied', label: (platform, card) => `Share ${platform} ${card} card`, copyImage: 'Copy image', copyImageUrl: 'Copy image URL' },
};


const STRINGS: Partial<Record<Locale, ConsistencyStrings>> = { en, ...Object.fromEntries(Object.entries(TRANSLATIONS).map(([locale, t]) => [locale, t.consistency])) };

export function getConsistencyStrings(locale: Locale = DEFAULT_LOCALE): ConsistencyStrings {
    return STRINGS[locale] ?? en;
}

/** "Dec 4, 2026" / "4 dic 2026" for a YYYY-MM-DD date in UTC; null when there is no date. */
export function formatConsistencyDay(date: string | null, locale: Locale = DEFAULT_LOCALE): string | null {
    if (!date) return null;
    return new Intl.DateTimeFormat(getConsistencyStrings(locale).dateLocale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(`${date}T00:00:00.000Z`));
}
