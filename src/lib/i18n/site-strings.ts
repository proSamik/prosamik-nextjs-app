// UI copy for the translated public pages: navigation, footer, home, about, projects, project stories and
// the journey (milestones). Pure module, safe for server and client components. Missing locales fall back
// to English. Long-form content (project stories, timeline) lives in src/data/i18n/<locale>/.

import { DEFAULT_LOCALE, type Locale } from './config.ts';
import { TRANSLATIONS } from './locales/index.ts';

export interface SiteStrings {
    nav: { work: string; blogs: string; journey: string; letsTalk: string; home: string; main: string; open: string; close: string };
    footer: { heading: [string, string]; explore: string; efforts: string; findMe: string; backToTop: string; footerNav: string; socialNav: string; peekAlt: string };
    email: {
        button: string; title: string; solvedTitle: string; close: string; intro: string; notRobot: string;
        selectAll: (name: string) => [string, string]; selectEvery: (name: string) => string; tooFast: string; notQuite: string;
        newChallenge: string; verify: string; copy: string; copied: string; openMail: string; tiles: Record<string, string>;
    };
    newsletter: { title: string; body: string; done: string; name: string; namePlaceholder: string; email: string; subscribe: string; subscribing: string; error: string; network: string };
    home: {
        title: string; description: string; ogAlt: string;
        hero: [string, string]; heroSr: string; flip: { saas: string; desktop: string; extensions: string; mobile: string; mcp: string };
        joinCommunity: string; communityCaption: string;
        workHeading: [string, string]; allProjects: string; featured: Record<'rankizz' | 'subclip' | 'captions' | 'videoEditor' | 'mirrorHowl' | 'pandaStream', string>; captionsTitle: string;
        readStory: string; dragHint: string; selectedProjects: string; prevProject: string; nextProject: string;
        journeyHeading: [string, string]; journeyLede: [string, string]; started: string; independent: string; now: string; next: string; readJourney: string;
        communityHeading: [string, string]; communityLede: [string, string]; on: string; communityAlt: string;
        callHeading: [string, string]; callLede: [string, string]; callNote: string;
    };
    about: { title: string; description: string; ogAlt: string; heading: [string, string]; lede: [string, string]; bio: [string, string]; chapterFallback: string; moments: (count: number) => string; everydayEffort: string };
    projects: {
        title: string; description: string; heading: [string, string]; lede: [string, string];
        filters: Record<'All' | 'Apps' | 'Extensions', string>; filterLabel: string; count: (count: number) => string;
        storySuffix: string; notFound: string; visit: (title: string) => string; contents: string; allProjects: string; nextProject: (title: string) => string; moreProjects: string;
        sections: Record<'problem' | 'motivation' | 'mistakes' | 'learnings' | 'achievements', string>;
        headlines: Record<string, string>;
        /** Headings and labels of the optional product block on a project story. */
        product: Record<'features' | 'screenshots' | 'how' | 'install' | 'requirements' | 'guides' | 'fullInstall' | 'openDiagram' | 'downloads', string>;
    };
    journey: {
        journey: string; yearTitle: (range: string) => string; yearDescription: (start: string, end: string) => string; changeOfDirection: string;
        allPeriods: string; nextPeriod: string; periodsNav: string; milestoneTitle: (title: string) => string; backToPeriod: string; nextChapter: string;
        chaptersNav: string; skills: string; notFound: string; present: string;
    };
}

const en: SiteStrings = {
    nav: { work: 'Work', blogs: 'Blogs', journey: 'Journey', letsTalk: "Let's talk", home: 'prosamik home', main: 'Main navigation', open: 'Open navigation', close: 'Close navigation' },
    footer: { heading: ['Keep', 'in touch.'], explore: 'Explore', efforts: 'Efforts', findMe: 'Find me', backToTop: 'Back to top', footerNav: 'Footer navigation', socialNav: 'Social profiles', peekAlt: 'Samik peeking up from the bottom of the page' },
    email: {
        button: 'Email me', title: 'View email address', solvedTitle: 'Here you go', close: 'Close', intro: "Quick check so bots don't fill my inbox.", notRobot: "I'm not a robot",
        selectAll: (name) => ['Select all images with a', name], selectEvery: (name) => `Select every ${name}`, tooFast: 'That was a little too fast. Try again.', notQuite: 'Not quite. Here is a new set.',
        newChallenge: 'New challenge', verify: 'Verify', copy: 'Copy', copied: 'Copied', openMail: 'Open mail app', tiles: {},
    },
    newsletter: {
        title: 'Get the next guide by email', body: 'Self-hosting, MCP servers and AI agents, written from what I run. No spam, unsubscribe in one click.',
        done: "Done, we'll be in touch :)", name: 'Name', namePlaceholder: 'Your name', email: 'Email', subscribe: 'Subscribe', subscribing: 'Subscribing…',
        error: 'Something went wrong. Please try again.', network: 'Network error. Please try again.',
    },
    home: {
        title: "Hi, I'm Samik Choudhury 👋",
        description: 'Samik Choudhury is an indie hacker who builds and launches SaaS, desktop apps, mobile apps, Chrome extensions and MCP servers, including Subclip and Rankizz.',
        ogAlt: 'Samik Choudhury: I build and launch SaaS, desktop apps, mobile apps, extensions and MCP servers, including Subclip and Rankizz',
        hero: ['I build', '& launch'], heroSr: 'SaaS, desktop apps, extensions, mobile apps, and MCP servers',
        flip: { saas: 'SaaS', desktop: 'Desktop Apps', extensions: 'Extensions', mobile: 'Mobile Apps', mcp: 'MCP Servers' },
        joinCommunity: 'Join Zero to One', communityCaption: 'Beginner community on',
        workHeading: ['A few things', 'I’ve made.'], allProjects: 'All projects',
        featured: { rankizz: 'Search, made clearer.', subclip: 'Video tools for creators.', captions: 'Captions, in one tap.', videoEditor: 'Edit videos by asking.', mirrorHowl: 'Your iPhone, on your Mac.', pandaStream: 'A streaming studio on iPad.' }, captionsTitle: 'Subclip Captions',
        readStory: 'Read the story', dragHint: 'Drag or swipe to explore', selectedProjects: 'Selected projects', prevProject: 'Previous project', nextProject: 'Next project',
        journeyHeading: ['Still figuring', 'it out.'], journeyLede: ['What I tried. What worked.', 'What didn’t.'], started: 'Started engineering', independent: 'Went independent', now: 'Now', next: 'Making the next thing', readJourney: 'Read my journey',
        communityHeading: ['Start with', 'one idea.'], communityLede: ['Zero to One. A community', 'for first-time beginners.'], on: 'On', communityAlt: 'A white zero and one with a sheet of beginner questions between them',
        callHeading: ['Ask me', 'anything.'], callLede: ['SEO, how to build,', 'agents, or how to sell.'], callNote: 'Schedule a 30 min call',
    },
    about: {
        title: 'Who is Samik Choudhury?',
        description: "Hey, I'm Samik Choudhury and by degree, I'm an Electronics and Telecommunication Engineer but I'm all about turning curiosity into code and understanding software products.",
        ogAlt: 'Samik | Journey and Experience', heading: ['A work', 'in progress.'], lede: ['The choices, detours,', 'and things I learned.'],
        bio: [
            'I’m Samik Choudhury. I studied Electronics and Telecommunication Engineering, but curiosity led me to software. I started my independent journey on 17 December 2024.',
            'I’m still figuring out how to make a living from the things I build. I enjoy making educational content and sharing what I’ve learned. These are the chapters along the way.',
        ],
        chapterFallback: 'A chapter in the journey', moments: (count) => `${count} moments, lessons, and projects`, everydayEffort: 'The everyday effort',
    },
    projects: {
        title: 'Projects — Samik Choudhury',
        description: 'Products and experiments built by Samik, including the problems, motivation, mistakes, learnings, and achievements behind each project.',
        heading: ['The things', 'I’m making.'], lede: ['Apps, extensions, and experiments.', 'Every one has a story.'],
        filters: { All: 'All', Apps: 'Apps', Extensions: 'Extensions' }, filterLabel: 'Filter projects', count: (count) => `${count} projects`,
        storySuffix: 'Project Story', notFound: 'Project Not Found', visit: (title) => `Visit ${title}`, contents: 'Story contents', allProjects: '← All projects', nextProject: (title) => `Next project: ${title} →`, moreProjects: 'More projects',
        sections: { problem: 'The problem', motivation: 'The motivation', mistakes: 'Mistakes', learnings: 'Learning', achievements: 'Achievements' },
        headlines: { subclip: 'Making room for the edit.', rankizz: 'Search, made clearer.', 'track-bad-habits': 'Notice the patterns.', 'mirror-howl': 'Your phone, on your Mac.', 'panda-stream': 'Let the iPad do the streaming.' },
        product: { features: 'What it does', screenshots: 'Screenshots', how: 'How it works', install: 'Install', requirements: 'What you need', guides: 'Guides', fullInstall: 'Full install steps in the README', openDiagram: 'Open the full-size diagram', downloads: 'Downloads' },
    },
    journey: {
        journey: 'Journey', yearTitle: (range) => `${range} Milestones`, yearDescription: (start, end) => `Samik's milestones from ${start} to ${end}.`, changeOfDirection: 'A change of direction.',
        allPeriods: '← All periods', nextPeriod: 'Next period →', periodsNav: 'Journey periods', milestoneTitle: (title) => `${title} — Samik Choudhury's Milestone`,
        backToPeriod: '← Back to this period', nextChapter: 'Next chapter →', chaptersNav: 'More chapters', skills: 'Skills and lessons', notFound: 'Milestone Not Found', present: 'Present',
    },
};


const STRINGS: Partial<Record<Locale, SiteStrings>> = { en, ...Object.fromEntries(Object.entries(TRANSLATIONS).map(([locale, t]) => [locale, t.site])) };

export function getSiteStrings(locale: Locale = DEFAULT_LOCALE): SiteStrings {
    return STRINGS[locale] ?? en;
}
