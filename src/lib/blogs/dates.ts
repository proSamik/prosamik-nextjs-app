// Blog dates are ISO timestamps with an offset, e.g. 2026-12-01T02:12:39+05:30 (taken from the git commit
// that published or last changed the post). Older date-only values still parse, as midnight IST.
// Everything is shown in IST so a post committed at 01:30 IST never shows the previous day.

export const BLOG_TIME_ZONE = 'Asia/Kolkata';
export const BLOG_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/;

export function parseBlogDate(value: string): Date {
    return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+05:30` : value);
}

/** Milliseconds since epoch, or 0 when the value is not a date (so bad data sorts last, never throws). */
export function blogTime(value: string): number {
    const time = parseBlogDate(value).getTime();
    return Number.isNaN(time) ? 0 : time;
}

/** "Dec 1, 2026" (short) or "December 1, 2026" (long); withTime adds "2:12 AM IST". */
export function formatBlogDate(value: string, month: 'short' | 'long' = 'short', withTime = false, intlLocale = 'en-US'): string {
    const date = parseBlogDate(value);
    if (Number.isNaN(date.getTime())) return value;
    const day = date.toLocaleDateString(intlLocale, { year: 'numeric', month, day: 'numeric', timeZone: BLOG_TIME_ZONE });
    if (!withTime || /^\d{4}-\d{2}-\d{2}$/.test(value)) return day;
    const time = date.toLocaleTimeString(intlLocale, { hour: 'numeric', minute: '2-digit', timeZone: BLOG_TIME_ZONE });
    return `${day}, ${time} IST`;
}
