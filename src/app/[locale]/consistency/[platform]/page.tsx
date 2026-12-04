import type { Metadata } from 'next';
import { ConsistencyPlatformView, consistencyPlatformMetadata } from '@/site/consistency';
import { readLocale, type LocaleParams } from '@/lib/i18n/route';

type Params = LocaleParams<{ platform: string }>;

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
    return consistencyPlatformMetadata((await params).platform, await readLocale(params));
}

export default async function LocalizedConsistencyPlatform({ params }: { params: Params }) {
    return <ConsistencyPlatformView platform={(await params).platform} locale={await readLocale(params)} />;
}
