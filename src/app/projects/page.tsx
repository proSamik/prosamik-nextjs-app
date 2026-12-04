import { ProjectsView, projectsMetadata } from '@/site/projects';

export const metadata = projectsMetadata('en');

export default function ProjectsPage() {
    return <ProjectsView locale="en" />;
}
