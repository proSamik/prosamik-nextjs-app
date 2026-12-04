import type { Metadata } from 'next';
import { MilestoneView, milestoneMetadata, milestoneParams } from '@/site/milestones';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

type Params = LocaleParams<{ year: string; milestone: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
    return milestoneParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    const { year, milestone } = await params;
    return milestoneMetadata(year, milestone, await readLocale(params));
}

export default async function LocalizedMilestone({ params }: { params: Params }) {
    const { year, milestone } = await params;
    return <MilestoneView year={year} slug={milestone} locale={await readLocale(params)} />;
}
