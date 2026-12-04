import type { Metadata } from 'next';
import { ProjectStoryView, projectStoryMetadata, projectStoryParams } from '@/site/project-story';

interface ProjectPageProps {
    params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return projectStoryParams();
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
    return projectStoryMetadata((await params).slug, 'en');
}

export default async function ProjectPage({ params }: ProjectPageProps) {
    return <ProjectStoryView slug={(await params).slug} locale="en" />;
}
