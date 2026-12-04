import { HomeView, homeMetadata } from '@/site/home';

export const metadata = homeMetadata('en');

export default function Home() {
    return <HomeView locale="en" />;
}
