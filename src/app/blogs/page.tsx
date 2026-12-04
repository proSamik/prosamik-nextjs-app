import type { Metadata } from 'next';
import { BlogsIndexView, blogsIndexMetadata } from '@/site/blogs';

export function generateMetadata(): Metadata {
    return blogsIndexMetadata(1, 'en');
}

export default function BlogsPage() {
    return <BlogsIndexView page={1} locale="en" />;
}
