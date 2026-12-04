import { Caveat, Gaegu, Klee_One, Ma_Shan_Zheng, Shantell_Sans } from 'next/font/google';
import type { Locale } from '@/lib/i18n/config';

// Handwritten face for the hero, one per script, all exposed as --font-hand. Caveat covers Latin and
// Cyrillic; Vietnamese needs its own accents; CJK fonts are large, so they are not preloaded and Google
// serves only the unicode-range slices a page actually uses.
const caveat = Caveat({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['700'], variable: '--font-hand', display: 'swap' });
const kleeOne = Klee_One({ weight: '600', variable: '--font-hand', display: 'swap', preload: false });
const maShanZheng = Ma_Shan_Zheng({ weight: '400', variable: '--font-hand', display: 'swap', preload: false });
const gaegu = Gaegu({ weight: '700', variable: '--font-hand', display: 'swap', preload: false });
const shantell = Shantell_Sans({ subsets: ['vietnamese', 'latin'], weight: '700', variable: '--font-hand', display: 'swap', preload: false });

const BY_LOCALE: Partial<Record<Locale, string>> = {
    ja: kleeOne.variable,
    zh: maShanZheng.variable,
    ko: gaegu.variable,
    vi: shantell.variable,
};

/** Class that sets --font-hand to the right handwritten font for `locale`. */
export function handFontClass(locale: Locale): string {
    return BY_LOCALE[locale] ?? caveat.variable;
}
