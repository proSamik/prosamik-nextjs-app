import { ConsistencyView, consistencyMetadata } from '@/site/consistency';

export const dynamic = 'force-dynamic';

export const metadata = consistencyMetadata('en');

export default function ConsistencyPage() {
    return <ConsistencyView locale="en" />;
}
