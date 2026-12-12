// Locale-aware views of the site's data (projects, journey timeline, milestone summaries).
// English is the source; a locale file in src/data/i18n/<locale>/ overrides only the readable text,
// so slugs and URLs never change between languages.

import { projects as englishProjects, type Project, type ProjectProduct } from '@/data/projects';
import { DATA_TRANSLATIONS } from '@/data/i18n';
import type { ProductTranslation } from '@/data/i18n/types';
import { milestoneYears as englishYears } from '@/utils/milestones';
import { getMilestoneSummary as englishSummary } from '@/utils/milestoneSummaries';
import { getMilestoneSlug } from '@/utils/slugs';
import type { TimelineEvent, YearRange } from '@/types/timeline';
import { DEFAULT_LOCALE, type Locale } from './config';

const PROJECTS = (locale: Locale) => DATA_TRANSLATIONS[locale]?.projects;
const TIMELINE = (locale: Locale) => DATA_TRANSLATIONS[locale]?.timeline;
const SUMMARIES = (locale: Locale) => DATA_TRANSLATIONS[locale]?.milestoneSummaries;

/** A project with translated text. `englishType` is kept for the Apps / Extensions filter. */
export type LocalizedProject = Project & { englishType: string };

function localizeProject(project: Project, locale: Locale): LocalizedProject {
    const t = PROJECTS(locale)?.[project.slug];
    if (!t) return { ...project, englishType: project.type };
    return {
        ...project,
        englishType: project.type,
        type: t.type,
        description: t.description,
        problem: t.problem,
        motivation: t.motivation,
        mistakes: t.mistakes,
        learnings: t.learnings,
        achievements: t.achievements,
        storyLinks: project.storyLinks?.map((link, index) => ({ ...link, label: t.storyLinkLabels?.[index] ?? link.label })),
        product: localizeProduct(project.product, t.product),
    };
}

/** Product block text in the locale; anything a translation leaves out stays English. */
function localizeProduct(product: ProjectProduct | undefined, t: ProductTranslation | undefined): ProjectProduct | undefined {
    if (!product || !t) return product;
    return {
        ...product,
        tagline: t.tagline,
        buttons: product.buttons.map((button, index) => ({ ...button, label: t.buttonLabels[index] ?? button.label })),
        icon: { ...product.icon, alt: t.iconAlt },
        screenshots: product.screenshots.map((shot, index) => ({ ...shot, ...t.screenshots[index] })),
        features: product.features.map((feature, index) => t.features[index] ?? feature),
        diagram: product.diagram && { ...product.diagram, ...t.diagram },
        install: product.install.map((step, index) => t.install[index] ?? step),
        requirements: product.requirements.map((line, index) => t.requirements[index] ?? line),
        guides: product.guides.map((guide, index) => ({ ...guide, label: t.guideLabels[index] ?? guide.label })),
    };
}

export function getProjects(locale: Locale = DEFAULT_LOCALE): LocalizedProject[] {
    return englishProjects.map((project) => localizeProject(project, locale));
}

export function getProject(slug: string, locale: Locale = DEFAULT_LOCALE): LocalizedProject | undefined {
    const project = englishProjects.find((item) => item.slug === slug);
    return project && localizeProject(project, locale);
}

/** A timeline event with translated text. `sourceTitle` is the English title, which slugs and summaries key on. */
export type LocalizedEvent = TimelineEvent & { sourceTitle: string; slug: string };

/** "Present" and month labels ("July '24") in the locale; plain years stay as they are. */
export function localizeYearLabel(label: string, locale: Locale): string {
    return TIMELINE(locale)?.yearLabels[label] ?? label;
}

function localizeEvent(event: TimelineEvent, locale: Locale): LocalizedEvent {
    const slug = getMilestoneSlug(event.title);
    const base = { ...event, sourceTitle: event.title, slug };
    if (event.projectSlug) {
        // Project events take their text from the translated project.
        const project = getProject(event.projectSlug, locale);
        return project ? { ...base, description: project.description } : base;
    }
    const t = TIMELINE(locale)?.events[slug];
    return t ? { ...base, title: t.title, description: t.description } : base;
}

export interface LocalizedPeriod {
    year: string;
    yearRange: YearRange;
    /** Display labels for start / end ("Julio '24", "Actualidad"). */
    startLabel: string;
    endLabel: string;
    events: LocalizedEvent[];
}

export function getMilestoneYears(locale: Locale = DEFAULT_LOCALE): LocalizedPeriod[] {
    return englishYears.map((period) => ({
        year: period.year,
        yearRange: {
            ...period.yearRange,
            description: TIMELINE(locale)?.periods[period.year]?.description ?? period.yearRange.description,
        },
        startLabel: localizeYearLabel(period.yearRange.start, locale),
        endLabel: localizeYearLabel(period.yearRange.end, locale),
        events: period.events.map((event) => localizeEvent(event, locale)),
    }));
}

export function getMilestoneYear(year: string, locale: Locale = DEFAULT_LOCALE): LocalizedPeriod | undefined {
    return getMilestoneYears(locale).find((period) => period.year === year);
}

/** Standalone milestone chapters (project events link to their project story instead). */
export function getMilestones(locale: Locale = DEFAULT_LOCALE) {
    return getMilestoneYears(locale).flatMap((period) =>
        period.events.filter((event) => !event.projectSlug).map((event) => ({ year: period.year, slug: event.slug, period, event })),
    );
}

export function getMilestone(year: string, slug: string, locale: Locale = DEFAULT_LOCALE) {
    return getMilestones(locale).find((item) => item.year === year && item.slug === slug);
}

export function getMilestoneSummary(event: LocalizedEvent, locale: Locale = DEFAULT_LOCALE): string {
    if (locale === DEFAULT_LOCALE) return englishSummary(event);
    return SUMMARIES(locale)?.[event.sourceTitle] ?? event.description.replace(/^[-\s]+/, '').split('\n')[0];
}
