import type { Metadata } from 'next';
import { BlogPostView, blogPostMetadata, blogPostParams } from '@/site/blogs';

interface BlogPostPageProps {
    params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
    return blogPostParams();
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
    return blogPostMetadata((await params).slug, 'en');
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
    return <BlogPostView slug={(await params).slug} locale="en" />;
}
