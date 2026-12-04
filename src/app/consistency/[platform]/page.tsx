import type { Metadata } from 'next';
import { ConsistencyPlatformView, consistencyPlatformMetadata } from '@/site/consistency';

interface PlatformConsistencyPageProps {
    params: Promise<{ platform: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PlatformConsistencyPageProps): Promise<Metadata> {
    return consistencyPlatformMetadata((await params).platform, 'en');
}

export default async function PlatformConsistencyPage({ params }: PlatformConsistencyPageProps) {
    return <ConsistencyPlatformView platform={(await params).platform} locale="en" />;
}
