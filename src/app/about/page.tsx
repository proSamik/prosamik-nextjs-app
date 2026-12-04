import { AboutView, aboutMetadata } from '@/site/about';

export const metadata = aboutMetadata('en');

export default function About() {
    return <AboutView locale="en" />;
}
