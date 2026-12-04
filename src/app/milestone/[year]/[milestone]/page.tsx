import type { Metadata } from 'next';
import { MilestoneView, milestoneMetadata, milestoneParams } from '@/site/milestones';

interface MilestonePageProps {
    params: Promise<{ year: string; milestone: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return milestoneParams();
}

export async function generateMetadata({ params }: MilestonePageProps): Promise<Metadata> {
    const { year, milestone } = await params;
    return milestoneMetadata(year, milestone, 'en');
}

export default async function MilestonePage({ params }: MilestonePageProps) {
    const { year, milestone } = await params;
    return <MilestoneView year={year} slug={milestone} locale="en" />;
}
