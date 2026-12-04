import type { Metadata } from 'next';
import { MilestoneYearView, milestoneYearMetadata, milestoneYearParams } from '@/site/milestones';

interface MilestoneYearPageProps {
    params: Promise<{ year: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return milestoneYearParams();
}

export async function generateMetadata({ params }: MilestoneYearPageProps): Promise<Metadata> {
    return milestoneYearMetadata((await params).year, 'en');
}

export default async function MilestoneYearPage({ params }: MilestoneYearPageProps) {
    return <MilestoneYearView year={(await params).year} locale="en" />;
}
