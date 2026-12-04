import type { Metadata } from 'next';
import { BlogsPageView, blogPageParams, blogsPageMetadata } from '@/site/blogs';

interface PageProps {
    params: Promise<{ page: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return blogPageParams('en');
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    return blogsPageMetadata((await params).page, 'en');
}

export default async function BlogsPaginatedPage({ params }: PageProps) {
    return <BlogsPageView value={(await params).page} locale="en" />;
}
