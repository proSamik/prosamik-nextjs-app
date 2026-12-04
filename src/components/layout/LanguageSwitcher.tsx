'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { LOCALE_NAMES, type Locale } from '@/lib/i18n/config';
import { getBlogStrings } from '@/lib/i18n/blog-strings';
import type { LanguageOption } from '@/lib/i18n/switcher';

/**
 * Language picker. `menu` is the desktop dropdown that sits after "Let's talk"; `inline` is the list shown
 * inside the open mobile menu. Options are plain links (crawlable, work without JS once rendered).
 */
export default function LanguageSwitcher({ options, locale, variant, onNavigate }: {
    options: LanguageOption[];
    locale: Locale;
    variant: 'menu' | 'inline';
    onNavigate?: () => void;
}) {
    const t = getBlogStrings(locale);
    const menuId = useId();
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
        const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
    }, [open]);

    const items = options.map((option) => {
        const name = LOCALE_NAMES[option.locale];
        return (
            <li key={option.locale}>
                <Link
                    href={option.href}
                    hrefLang={option.locale}
                    lang={option.locale}
                    aria-current={option.current ? 'true' : undefined}
                    className={`lang-option${option.current ? ' is-current' : ''}`}
                    onClick={() => { setOpen(false); onNavigate?.(); }}
                >
                    <span className="lang-option-names">
                        <span className="lang-option-native">{name.native}</span>
                        {name.english !== name.native && <span className="lang-option-english" lang="en">{name.english}</span>}
                    </span>
                    {option.current ? <Check size={16} aria-hidden="true" /> : <span className="lang-option-code" aria-hidden="true">{option.locale.toUpperCase()}</span>}
                </Link>
            </li>
        );
    });

    if (variant === 'inline') {
        return (
            <div className="lang-inline">
                <span className="lang-inline-label"><Languages size={16} aria-hidden="true" />{t.language}</span>
                <ul aria-label={t.changeLanguage}>{items}</ul>
            </div>
        );
    }

    return (
        <div className="lang-switch" ref={root}>
            <button
                ref={button}
                type="button"
                className="lang-switch-button"
                aria-haspopup="true"
                aria-expanded={open}
                aria-controls={menuId}
                aria-label={`${t.changeLanguage}: ${LOCALE_NAMES[locale].native}`}
                onClick={() => setOpen((value) => !value)}
            >
                <Languages size={17} aria-hidden="true" />
                <span>{locale.toUpperCase()}</span>
                <ChevronDown size={14} aria-hidden="true" className="lang-switch-chevron" />
            </button>
            <ul id={menuId} className="lang-menu" hidden={!open}>{items}</ul>
        </div>
    );
}
