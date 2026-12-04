import type { Metadata } from 'next';
import { ProjectsView, projectsMetadata } from '@/site/projects';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
    return projectsMetadata(await readLocale(params));
}

export default async function LocalizedProjects({ params }: { params: LocaleParams }) {
    return <ProjectsView locale={await readLocale(params)} />;
}
