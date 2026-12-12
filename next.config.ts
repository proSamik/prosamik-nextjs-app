import type { NextConfig } from "next";
import { withDualmark } from "@dualmark/nextjs";
import { retiredPageRedirects } from "./src/lib/blogs/retired-pages.ts";

const nextConfig: NextConfig = {
    outputFileTracingRoot: process.cwd(),
    // Dev only: let other devices on the LAN (phone, iPad) load the dev server and its HMR socket.
    allowedDevOrigins: ['192.168.0.103'],
    // Blog posts are read from content/blogs at build and request time; make sure they ship with the server bundle.
    outputFileTracingIncludes: {
        '/blogs/[slug]': ['./content/blogs/**/*'],
        '/md/[...path]': ['./content/blogs/**/*'],
        '/llms.txt': ['./content/blogs/**/*'],
        '/[locale]/blogs/[slug]': ['./content/blogs/**/*'],
        '/sitemap-blogs.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-es.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-fr.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-de.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-pt.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-ru.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-ja.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-zh.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-ko.xml': ['./content/blogs/**/*'],
        '/sitemap-blogs-vi.xml': ['./content/blogs/**/*'],
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'cdn.prosamik.com',
                pathname: '/portfolio/**',
            },
            {
                protocol: 'https',
                hostname: 'github.com',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'github-readme-stats.vercel.app',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'git-hub-streak-stats.vercel.app',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'raw.githubusercontent.com',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'avatars.githubusercontent.com',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'img.shields.io',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'komarev.com',
                pathname: '/**',
            }
        ],
        dangerouslyAllowSVG: true,
        contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    },
    experimental: {
        // Build workers: each one holds ~1 GB while prerendering ~4,800 pages and share images. Defaults to 2 so a
        // build on the shared VPS can't starve the live apps; the home build box sets NEXT_BUILD_CPUS (scripts/deploy.sh).
        cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
    },
    // Removed pages keep their links working: 308 to where their story lives now (src/lib/blogs/retired-pages.ts).
    // Next decodes destination query values and writes them back without encoding, so escape the `%` of an already
    // encoded tag (e.g. /zh/blogs?tag=%E8%99%9A...) once more; otherwise the Location header holds raw non-ASCII and 500s.
    redirects: async () => retiredPageRedirects().map((r) => ({ ...r, destination: r.destination.replace(/%/g, '%25') })),
    reactStrictMode: false,
    productionBrowserSourceMaps: true,
};

export default withDualmark(nextConfig, { siteUrl: 'https://www.prosamik.com' });
