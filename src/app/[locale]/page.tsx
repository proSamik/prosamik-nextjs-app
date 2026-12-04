import type { Metadata } from 'next';
import { HomeView, homeMetadata } from '@/site/home';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
    return homeMetadata(await readLocale(params));
}

export default async function LocalizedHome({ params }: { params: LocaleParams }) {
    return <HomeView locale={await readLocale(params)} />;
}
