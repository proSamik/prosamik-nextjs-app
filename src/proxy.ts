import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { createDualmarkMiddleware } from '@dualmark/nextjs';
import { siteMetadata } from '@/utils/siteMetadata';

// Every blog post and project story has a markdown twin for agents:
//   /blogs/<slug>.md, `Accept: text/markdown`, or a known AI crawler user agent -> /md/blogs/<slug>
// Humans keep getting HTML, with a `Link: rel=alternate` header pointing at the twin.
// Translated pages (/es/...) are real routes under app/[locale], so they need no rewriting here.
const dualmark = createDualmarkMiddleware({ siteUrl: siteMetadata.siteUrl });

export async function proxy(request: NextRequest) {
    const response = await dualmark(request);
    // Dualmark returns nothing for plain HTML requests; let those through untouched.
    return response ?? NextResponse.next();
}

export const config = {
    // Only paths that have a markdown twin. Everything else (API, OAuth, admin) is untouched.
    matcher: ['/blogs', '/blogs.md', '/blogs/:path*', '/projects', '/projects.md', '/projects/:path*'],
};
