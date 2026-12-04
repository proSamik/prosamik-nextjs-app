import type { Metadata } from 'next';
import { BlogPostView, blogPostMetadata, blogPostParams } from '@/site/blogs';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

type Params = LocaleParams<{ slug: string }>;

// Every slug is built: translated posts render, the others redirect to the English post.
export const dynamicParams = false;

export function generateStaticParams() {
    return blogPostParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    return blogPostMetadata((await params).slug, await readLocale(params));
}

export default async function LocalizedBlogPost({ params }: { params: Params }) {
    return <BlogPostView slug={(await params).slug} locale={await readLocale(params)} />;
}
