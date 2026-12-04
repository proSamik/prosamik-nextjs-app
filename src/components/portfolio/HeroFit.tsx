'use client';

import { useEffect } from 'react';

/**
 * Keeps the handwritten hero inside its column in every language. Handwritten fonts differ a lot in width
 * (Caveat is narrow, the Vietnamese and CJK faces are wide), so after the fonts load this measures the real
 * width of the headline and of each rotating word and scales down only what overflows.
 */
export default function HeroFit() {
    useEffect(() => {
        const title = document.querySelector<HTMLElement>('.hero-title');
        if (!title) return;
        const fit = () => {
            title.style.fontSize = '';
            const words = [...title.querySelectorAll<HTMLElement>('.hero-flip>span')];
            for (const word of words) word.style.fontSize = '';
            // The English design already overhangs the title box by about 1%, so allow a little before scaling.
            const available = title.clientWidth * 1.04;
            const contentWidth = (node: Node) => {
                const range = document.createRange();
                range.selectNodeContents(node);
                return range.getBoundingClientRect().width;
            };
            // Headline lines first: if the longest line overflows, shrink the whole title.
            const lines = Math.max(0, ...[...title.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map(contentWidth));
            if (lines > available) title.style.fontSize = `${parseFloat(getComputedStyle(title).fontSize) * (available / lines)}px`;
            // Then each rotating word on its own (they share one grid cell, so measure the content, not the box).
            for (const word of words) {
                const width = contentWidth(word);
                if (width > available) word.style.fontSize = `${(available / width).toFixed(3)}em`;
            }
        };
        fit();
        void document.fonts.ready.then(fit);
        document.fonts.addEventListener('loadingdone', fit);
        window.addEventListener('resize', fit);
        return () => {
            document.fonts.removeEventListener('loadingdone', fit);
            window.removeEventListener('resize', fit);
        };
    }, []);
    return null;
}
