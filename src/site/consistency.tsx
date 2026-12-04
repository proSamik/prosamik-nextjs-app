import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FaGithub, FaYoutube } from 'react-icons/fa';
import Breadcrumbs from '@/components/Breadcrumbs';
import ConsistencyGraph from '@/components/ConsistencyGraph';
import ConsistencyStreakCard from '@/components/ConsistencyStreakCard';
import ConsistencySummaryCard, { formatConsistencyDate, formatConsistencyRange, formatConsistencyStreak } from '@/components/ConsistencySummaryCard';
import ShareConsistencyCard from '@/components/ShareConsistencyCard';
import YouTubeConsistency from '@/components/YouTubeConsistency';
import { emptyGitHubConsistencyData, emptySubclipYouTubeConsistencyData, emptyYouTubeConsistencyData } from '@/lib/consistencyFallbacks';
import { getCachedGitHubConsistencyData, getCachedSubclipYouTubeConsistencyData, getCachedYouTubeConsistencyData } from '@/lib/consistencyEmbed';
import { getConsistencyStrings } from '@/lib/i18n/consistency-strings';
import { localizePath, type Locale } from '@/lib/i18n/config';
import { localeAlternates, openGraphLocale } from '@/lib/i18n/metadata';
import { youtubeChannels, type YouTubeChannelKey } from '@/lib/youtubeConsistency';
import { siteMetadata } from '@/utils/siteMetadata';

// /consistency and /consistency/<platform>, in any enabled language. Live data, rendered per request.

export function consistencyMetadata(locale: Locale): Metadata {
    const t = getConsistencyStrings(locale).index;
    return {
        title: t.title,
        description: t.description,
        alternates: localeAlternates('/consistency', locale),
        openGraph: { type: 'website', locale: openGraphLocale(locale), url: localizePath('/consistency', locale), title: t.ogTitle, description: t.ogDescription },
    };
}

export async function ConsistencyView({ locale }: { locale: Locale }) {
    const s = getConsistencyStrings(locale);
    const t = s.index;
    let githubData = emptyGitHubConsistencyData;
    let youtubeData = emptyYouTubeConsistencyData;
    let subclipData = emptySubclipYouTubeConsistencyData;
    const [githubResult, youtubeResult, subclipResult] = await Promise.allSettled([
        getCachedGitHubConsistencyData(),
        getCachedYouTubeConsistencyData(),
        getCachedSubclipYouTubeConsistencyData(),
    ]);

    if (githubResult.status === 'fulfilled') githubData = githubResult.value;
    else console.error('Unable to render GitHub consistency data:', githubResult.reason);

    if (youtubeResult.status === 'fulfilled') youtubeData = youtubeResult.value;
    else console.error('Unable to render YouTube consistency data:', youtubeResult.reason);

    if (subclipResult.status === 'fulfilled') subclipData = subclipResult.value;
    else console.error('Unable to render Subclip YouTube consistency data:', subclipResult.reason);

    const githubStats = githubData.stats;
    const youtubeStats = youtubeData.overall;
    const href = (path: string) => localizePath(path, locale);
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: t.jsonLdName,
        inLanguage: locale,
        url: `${siteMetadata.siteUrl}${href('/consistency')}`,
        hasPart: ['github', 'youtube', 'subclip'].map((platform) => `${siteMetadata.siteUrl}${href(`/consistency/${platform}`)}`),
    };

    return (
        <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

            <header className="mx-auto max-w-3xl text-center">
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.heading}</h1>
            </header>

            <section className="mt-10 space-y-8" aria-label={t.platforms}>
                <ConsistencySummaryCard
                    href={href('/consistency/github')}
                    name="GitHub"
                    description={`github.com/${githubData.username}`}
                    icon={<FaGithub className="h-6 w-6" />}
                    iconClassName="text-gray-900"
                    total={githubStats.totalContributions}
                    totalLabel={s.totalContributions}
                    totalRange={githubStats.firstContributionDate
                        ? `${formatConsistencyDate(githubStats.firstContributionDate, locale)} - ${s.present}`
                        : s.waitingForSync}
                    currentStreak={githubStats.currentStreak}
                    longestStreak={githubStats.longestStreak}
                    accent="orange"
                    locale={locale}
                />

                <ConsistencySummaryCard
                    href={href('/consistency/youtube')}
                    name={t.personalChannel}
                    description={`youtube.com/@${youtubeData.handle}`}
                    icon={<FaYoutube className="h-6 w-6" />}
                    iconClassName="text-red-600"
                    total={youtubeStats.totalUploads}
                    totalLabel={s.totalUploads}
                    totalRange={formatConsistencyRange(youtubeStats.firstUploadDate, youtubeStats.lastUploadDate, s.waitingForSync, locale)}
                    currentStreak={youtubeStats.currentStreak}
                    longestStreak={youtubeStats.longestStreak}
                    accent="red"
                    locale={locale}
                />

                <ConsistencySummaryCard
                    href={href('/consistency/subclip')}
                    name={t.subclipChannel}
                    description={`youtube.com/@${subclipData.handle}`}
                    icon={<FaYoutube className="h-6 w-6" />}
                    iconClassName="text-red-600"
                    total={subclipData.overall.totalUploads}
                    totalLabel={s.totalUploads}
                    totalRange={formatConsistencyRange(subclipData.overall.firstUploadDate, subclipData.overall.lastUploadDate, s.waitingForSync, locale)}
                    currentStreak={subclipData.overall.currentStreak}
                    longestStreak={subclipData.overall.longestStreak}
                    accent="red"
                    locale={locale}
                />
            </section>
        </main>
    );
}

const platforms = ['github', 'youtube', 'subclip'] as const;
type Platform = (typeof platforms)[number];
const isPlatform = (value: string): value is Platform => platforms.includes(value as Platform);
const platformName = (platform: Platform) => platform === 'github' ? 'GitHub' : youtubeChannels[platform].name;

export function consistencyPlatformMetadata(platform: string, locale: Locale): Metadata {
    const t = getConsistencyStrings(locale).platform;
    if (!isPlatform(platform)) return { title: t.notFound };
    const title = t.title(platformName(platform));
    const description = t[platform];
    const path = `/consistency/${platform}`;
    return {
        title,
        description,
        alternates: localeAlternates(path, locale),
        openGraph: { type: 'website', locale: openGraphLocale(locale), url: localizePath(path, locale), title, description },
    };
}

function lastSynced(syncedAt: string, locale: Locale) {
    const t = getConsistencyStrings(locale);
    return (
        <p className="mt-4 text-right text-xs text-gray-500">
            {t.platform.lastSynced} {new Date(syncedAt).toLocaleString(t.dateLocale, { timeZone: 'UTC' })} UTC
        </p>
    );
}

async function GitHubConsistency({ locale }: { locale: Locale }) {
    const s = getConsistencyStrings(locale);
    let data = emptyGitHubConsistencyData;
    try {
        data = await getCachedGitHubConsistencyData();
    } catch (error) {
        console.error('Unable to render GitHub consistency data:', error);
    }

    const { stats } = data;
    const today = new Date().toISOString().slice(0, 10);
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        name: s.platform.githubJsonLd,
        inLanguage: locale,
        url: `${siteMetadata.siteUrl}${localizePath('/consistency/github', locale)}`,
        mainEntity: { '@type': 'Person', name: siteMetadata.creator, url: siteMetadata.siteUrl, sameAs: `https://github.com/${data.username}` },
    };

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
            <header className="mx-auto mt-8 max-w-3xl text-center">
                <a
                    href={`https://github.com/${data.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
                >
                    <FaGithub className="h-4 w-4" />
                    github.com/{data.username}
                </a>
                <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">{s.platform.title('GitHub')}</h1>
                <p className="mt-4 text-sm font-medium text-gray-500">{s.platform.timezone}</p>
            </header>

            <div className="mx-auto my-10 max-w-4xl">
                <ConsistencyStreakCard
                    total={stats.totalContributions}
                    current={stats.currentStreak.length}
                    longest={stats.longestStreak.length}
                    totalLabel={s.totalContributions}
                    currentLabel={s.currentStreak}
                    longestLabel={s.longestStreak}
                    numberLocale={s.dateLocale}
                    totalRange={stats.firstContributionDate ? `${formatConsistencyDate(stats.firstContributionDate, locale)} - ${s.present}` : s.waitingForSync}
                    currentRange={stats.currentStreak.length > 0 ? formatConsistencyStreak(stats.currentStreak, locale) : formatConsistencyDate(today, locale) ?? undefined}
                    longestRange={formatConsistencyStreak(stats.longestStreak, locale)}
                    share={<ShareConsistencyCard platform="github" card="streak" />}
                />
            </div>

            <ConsistencyGraph days={data.days} profileUrl={`https://github.com/${data.username}`} shareable />
            {data.syncedAt && lastSynced(data.syncedAt, locale)}
        </>
    );
}

async function YouTubeChannelConsistency({ channel, locale }: { channel: YouTubeChannelKey; locale: Locale }) {
    let data = channel === 'subclip' ? emptySubclipYouTubeConsistencyData : emptyYouTubeConsistencyData;
    try {
        data = await (channel === 'subclip' ? getCachedSubclipYouTubeConsistencyData() : getCachedYouTubeConsistencyData(channel));
    } catch (error) {
        console.error(`Unable to render ${channel} YouTube consistency data:`, error);
    }

    return (
        <>
            <YouTubeConsistency data={data} standalone platform={channel} title={getConsistencyStrings(locale).platform.title(youtubeChannels[channel].name)} />
            {data.syncedAt && lastSynced(data.syncedAt, locale)}
        </>
    );
}

export function ConsistencyPlatformView({ platform, locale }: { platform: string; locale: Locale }) {
    if (!isPlatform(platform)) notFound();
    return (
        <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
            <Breadcrumbs items={[{ label: getConsistencyStrings(locale).efforts, href: localizePath('/consistency', locale) }, { label: platformName(platform) }]} />
            {platform === 'github' ? <GitHubConsistency locale={locale} /> : <YouTubeChannelConsistency channel={platform} locale={locale} />}
        </main>
    );
}
