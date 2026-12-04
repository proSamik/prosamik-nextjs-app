import type { Locale } from './config';

export type LocaleParams<T = object> = Promise<T & { locale: string }>;

/** The `[locale]` param, already validated by app/[locale]/layout.tsx. */
export async function readLocale(params: LocaleParams): Promise<Locale> {
    return (await params).locale as Locale;
}
