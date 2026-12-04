import type { Metadata } from 'next';
import { BlogsIndexView, blogsIndexMetadata } from '@/site/blogs';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
    return blogsIndexMetadata(1, await readLocale(params));
}

export default async function LocalizedBlogs({ params }: { params: LocaleParams }) {
    return <BlogsIndexView page={1} locale={await readLocale(params)} />;
}
