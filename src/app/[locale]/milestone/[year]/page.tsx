import type { Metadata } from 'next';
import { MilestoneYearView, milestoneYearMetadata, milestoneYearParams } from '@/site/milestones';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

type Params = LocaleParams<{ year: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
    return milestoneYearParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    return milestoneYearMetadata((await params).year, await readLocale(params));
}

export default async function LocalizedMilestoneYear({ params }: { params: Params }) {
    return <MilestoneYearView year={(await params).year} locale={await readLocale(params)} />;
}
