import type { Metadata } from 'next';
import { ConsistencyView, consistencyMetadata } from '@/site/consistency';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
    return consistencyMetadata(await readLocale(params));
}

export default async function LocalizedConsistency({ params }: { params: LocaleParams }) {
    return <ConsistencyView locale={await readLocale(params)} />;
}
