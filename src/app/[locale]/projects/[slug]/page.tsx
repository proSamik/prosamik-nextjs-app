import type { Metadata } from 'next';
import { ProjectStoryView, projectStoryMetadata, projectStoryParams } from '@/site/project-story';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

type Params = LocaleParams<{ slug: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
    return projectStoryParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    return projectStoryMetadata((await params).slug, await readLocale(params));
}

export default async function LocalizedProject({ params }: { params: Params }) {
    return <ProjectStoryView slug={(await params).slug} locale={await readLocale(params)} />;
}
