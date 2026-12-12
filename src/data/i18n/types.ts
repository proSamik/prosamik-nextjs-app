// Shapes for translated site data. English stays the source of truth in src/data/projects.ts and
// src/utils/dataTimelineData.ts; a locale file only overrides human-readable text. Slugs, URLs, skills
// and titles of products stay as they are, so URLs are identical in every language.

export interface ProjectTranslation {
    type: string;
    description: string;
    problem: string[];
    motivation: string[];
    mistakes: string[];
    learnings: string[];
    achievements: string[];
    /** Labels of `storyLinks`, in the same order as the English project. */
    storyLinkLabels?: string[];
    /** Text of the optional product block, in the same order as the English `product`. Images and URLs stay English. */
    product?: ProductTranslation;
}

export interface ProductTranslation {
    tagline: string;
    buttonLabels: string[];
    iconAlt: string;
    screenshots: Array<{ alt: string; caption: string }>;
    features: Array<{ title: string; text: string }>;
    diagram?: { alt: string; caption: string };
    install: string[];
    requirements: string[];
    guideLabels: string[];
}

export interface TimelineTranslation {
    /** Keyed by year slug (getYearSlug(start, end), e.g. "2025-present"): the period's description. */
    periods: Record<string, { description: string }>;
    /** Keyed by milestone slug (getMilestoneSlug(englishTitle)): the event's title and description. */
    events: Record<string, { title: string; description: string }>;
    /** Display text for the English period labels that need it, e.g. { Present: 'Actualidad', "July '24": "Julio '24" }. */
    yearLabels: Record<string, string>;
}

export interface DataTranslation {
    projects: Record<string, ProjectTranslation>;
    timeline: TimelineTranslation;
    /** One-sentence chapter summaries, keyed by the ENGLISH milestone title. */
    milestoneSummaries: Record<string, string>;
}
