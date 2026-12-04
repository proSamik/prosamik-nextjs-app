// Long-form translations per language (project stories, journey, chapter summaries).
// Adding a language: create src/data/i18n/<code>/{projects,timeline,milestoneSummaries}.ts and register it here.

import type { Locale } from '../../lib/i18n/config.ts';
import type { DataTranslation } from './types.ts';
import { projectsEs } from './es/projects.ts';
import { timelineEs } from './es/timeline.ts';
import { milestoneSummariesEs } from './es/milestoneSummaries.ts';
import { projectsFr } from './fr/projects.ts';
import { timelineFr } from './fr/timeline.ts';
import { milestoneSummariesFr } from './fr/milestoneSummaries.ts';
import { projectsZh } from './zh/projects.ts';
import { timelineZh } from './zh/timeline.ts';
import { milestoneSummariesZh } from './zh/milestoneSummaries.ts';
import { projectsPt } from './pt/projects.ts';
import { timelinePt } from './pt/timeline.ts';
import { milestoneSummariesPt } from './pt/milestoneSummaries.ts';
import { projectsRu } from './ru/projects.ts';
import { timelineRu } from './ru/timeline.ts';
import { milestoneSummariesRu } from './ru/milestoneSummaries.ts';
import { projectsJa } from './ja/projects.ts';
import { timelineJa } from './ja/timeline.ts';
import { milestoneSummariesJa } from './ja/milestoneSummaries.ts';
import { projectsDe } from './de/projects.ts';
import { timelineDe } from './de/timeline.ts';
import { milestoneSummariesDe } from './de/milestoneSummaries.ts';
import { projectsVi } from './vi/projects.ts';
import { timelineVi } from './vi/timeline.ts';
import { milestoneSummariesVi } from './vi/milestoneSummaries.ts';
import { projectsKo } from './ko/projects.ts';
import { timelineKo } from './ko/timeline.ts';
import { milestoneSummariesKo } from './ko/milestoneSummaries.ts';

export const DATA_TRANSLATIONS: Partial<Record<Locale, DataTranslation>> = {
    es: { projects: projectsEs, timeline: timelineEs, milestoneSummaries: milestoneSummariesEs },
    fr: { projects: projectsFr, timeline: timelineFr, milestoneSummaries: milestoneSummariesFr },
    zh: { projects: projectsZh, timeline: timelineZh, milestoneSummaries: milestoneSummariesZh },
    pt: { projects: projectsPt, timeline: timelinePt, milestoneSummaries: milestoneSummariesPt },
    ru: { projects: projectsRu, timeline: timelineRu, milestoneSummaries: milestoneSummariesRu },
    ja: { projects: projectsJa, timeline: timelineJa, milestoneSummaries: milestoneSummariesJa },
    de: { projects: projectsDe, timeline: timelineDe, milestoneSummaries: milestoneSummariesDe },
    vi: { projects: projectsVi, timeline: timelineVi, milestoneSummaries: milestoneSummariesVi },
    ko: { projects: projectsKo, timeline: timelineKo, milestoneSummaries: milestoneSummariesKo },
};
