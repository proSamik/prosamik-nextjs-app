// UI copy per language (English lives in the *-strings.ts files as the fallback).
// Adding a language: create locales/<code>.ts with the same exports as es.ts and register it here.

import type { Locale } from '../config.ts';
import type { SiteStrings } from '../site-strings.ts';
import type { BlogStrings } from '../blog-strings.ts';
import type { ConsistencyStrings } from '../consistency-strings.ts';
import * as es from './es.ts';
import * as fr from './fr.ts';
import * as zh from './zh.ts';
import * as pt from './pt.ts';
import * as ru from './ru.ts';
import * as ja from './ja.ts';
import * as de from './de.ts';
import * as vi from './vi.ts';
import * as ko from './ko.ts';

export interface LocaleStrings {
    site: SiteStrings;
    blog: BlogStrings;
    consistency: ConsistencyStrings;
}

export const TRANSLATIONS: Partial<Record<Locale, LocaleStrings>> = { es, fr, zh, pt, ru, ja, de, vi, ko };
