import Image from 'next/image';
import { portfolioAsset } from '@/utils/portfolio';

// One image per rotating hero word, shown inside a single rounded card. They share the word's 12s cycle (see hero-art.css), so
// the picture changes exactly when the word flips. Only the visible slide is clickable.
// Order must match the words in HomePage: Mobile Apps, SaaS, Extensions, Desktop Apps, MCP Servers (Rankizz and Subclip alternate).
const withUtm = (url: string, content: string) => {
    const target = new URL(url);
    target.searchParams.set('utm_source', 'prosamik.com');
    target.searchParams.set('utm_medium', 'home-hero');
    target.searchParams.set('utm_campaign', 'hero-flip');
    target.searchParams.set('utm_content', content);
    return target.toString();
};

// Images live in the R2 bucket behind cdn.prosamik.com (portfolio/home/ and portfolio/hero/). Upload a new file under a new
// version to change an image; the files are cached for a year.

const slides = [
    {
        id: 'mobile',
        src: portfolioAsset('home/hero-mobile-20261217.webp'),
        href: 'https://apps.apple.com/in/app/viral-captions-by-subclip/id6784246348',
        label: 'Viral Captions by Subclip on the App Store',
        alt: 'Three iPhone apps: Viral Captions, AI Video Editor and Mirror Howl',
    },
    {
        id: 'saas',
        src: portfolioAsset('home/hero-saas-20261217.webp'),
        href: withUtm('https://www.rankizz.com', 'saas'),
        label: 'Rankizz.com, SEO and AI visibility dashboard',
        alt: 'Rankizz.com web app: the keyword research dashboard with a backlink growth chart',
    },
    {
        id: 'extension',
        src: portfolioAsset('home/hero-extension-20261217.webp'),
        href: 'https://chromewebstore.google.com/detail/rankizz-seo-extension/gihmcajchokaobbcbpmdjoafbdlikcfe',
        label: 'Rankizz Chrome extension on the Chrome Web Store',
        alt: 'Rankizz SEO Chrome extension: page checks and a social share preview for subclip.app',
    },
    {
        id: 'desktop',
        src: portfolioAsset('home/hero-desktop-20261217.webp'),
        href: withUtm('https://www.subclip.app', 'desktop'),
        label: 'Subclip desktop app, AI video editor',
        alt: 'Subclip desktop app, an AI video editor, with a timeline open on a MacBook',
    },
    {
        id: 'mcp',
        src: portfolioAsset('home/hero-mcp-20261217.webp'),
        href: withUtm('https://www.rankizz.com/docs/mcp', 'mcp'),
        label: 'Rankizz MCP server, use SEO and AI-search data from your AI agent',
        alt: 'An AI agent in a terminal calling Rankizz MCP tools for App Store keywords, with the Rankizz dashboard behind',
    },
];

export default function HeroFlipArt() {
    return (
        <div className="hero-art">
            {slides.map((slide, index) => (
                <a key={slide.id} className={`hero-art-slide hero-art-${slide.id}`} href={slide.href} target="_blank" rel="noopener noreferrer" aria-label={slide.label}>
                    <Image src={slide.src} alt={slide.alt} width={1000} height={800} sizes="(max-width: 700px) 92vw, 46vw" unoptimized loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'low'} />
                </a>
            ))}
        </div>
    );
}
