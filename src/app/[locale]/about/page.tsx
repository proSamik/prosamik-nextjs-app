import type { Metadata } from 'next';
import { AboutView, aboutMetadata } from '@/site/about';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
    return aboutMetadata(await readLocale(params));
}

export default async function LocalizedAbout({ params }: { params: LocaleParams }) {
    return <AboutView locale={await readLocale(params)} />;
}
