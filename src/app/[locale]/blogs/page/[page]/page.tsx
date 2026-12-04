import type { Metadata } from 'next';
import { BlogsPageView, blogPageParams, blogsPageMetadata } from '@/site/blogs';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';
import type { Locale } from '@/lib/i18n/config';

type Params = LocaleParams<{ page: string }>;

export const dynamicParams = false;

export function generateStaticParams({ params }: { params: { locale: string } }) {
    return blogPageParams(params.locale as Locale);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    return blogsPageMetadata((await params).page, await readLocale(params));
}

export default async function LocalizedBlogsPage({ params }: { params: Params }) {
    return <BlogsPageView value={(await params).page} locale={await readLocale(params)} />;
}
