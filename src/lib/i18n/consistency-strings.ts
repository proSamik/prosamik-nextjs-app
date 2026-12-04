// UI copy for /consistency (summary cards, streak cards, contribution and upload calendars, share menu).
// The components are also used by the admin and the embed cards, which keep the English default.

import { DEFAULT_LOCALE, type Locale } from './config.ts';

export interface ConsistencyStrings {
    dateLocale: string;
    efforts: string;
    noActiveStreak: string;
    waitingForSync: string;
    present: string;
    totalContributions: string;
    totalUploads: string;
    currentStreak: string;
    longestStreak: string;
    viewDetails: (name: string) => string;
    index: { title: string; description: string; ogTitle: string; ogDescription: string; heading: string; platforms: string; personalChannel: string; subclipChannel: string; jsonLdName: string };
    platform: {
        title: (name: string) => string; github: string; youtube: string; subclip: string; notFound: string;
        timezone: string; lastSynced: string; githubJsonLd: string;
    };
    graph: {
        heading: string; completedDays: string; contributions: string; contribution: string; lastYear: string; inYear: (year: number) => string;
        mon: string; wed: string; fri: string; defaultTitle: string; calendarLastYear: (title: string) => string; calendarYear: (title: string, year: number) => string;
        noData: (date: string) => string; on: (status: string, date: string) => string; completed: string; incomplete: string; notUpdated: string; future: string; futureDate: string;
        less: string; more: string; range: string; last365: string; viewOnGitHub: string; empty: string;
    };
    youtube: {
        defaultTitle: string; shorts: string; longForm: string; calendar: string; dayUploads: (shorts: number, longForm: number, date: string) => string;
        noUploads: string; uploads: (count: string) => string; range: string; uploadsLabel: string; currentStreak: string;
        empty: string; noData: string; noVideos: string; heading: (shorts: number, longForm: number, period: string) => string;
    };
    popover: { details: string; close: string };
    share: { imageCopied: string; imageUrlCopied: string; label: (platform: string, card: string) => string; copyImage: string; copyImageUrl: string };
}

const en: ConsistencyStrings = {
    dateLocale: 'en-US',
    efforts: 'Efforts',
    noActiveStreak: 'No active streak',
    waitingForSync: 'Waiting for first sync',
    present: 'Present',
    totalContributions: 'Total Contributions',
    totalUploads: 'Total Uploads',
    currentStreak: 'Current Streak',
    longestStreak: 'Longest Streak',
    viewDetails: (name) => `View ${name} streak details`,
    index: {
        title: 'My Consistency Streaks',
        description: 'Samik’s GitHub contribution and YouTube publishing streaks, measured daily in UTC.',
        ogTitle: 'Samik Choudhury’s Consistency Streaks',
        ogDescription: 'Explore Samik’s GitHub contribution and YouTube publishing consistency.',
        heading: 'My Contributions :)',
        platforms: 'Consistency platforms',
        personalChannel: 'Personal Channel',
        subclipChannel: 'Subclip YouTube',
        jsonLdName: 'Samik Choudhury’s Consistency Streaks',
    },
    platform: {
        title: (name) => `My ${name} Consistency`,
        github: 'Samik’s GitHub contribution streak, contribution history, and yearly activity calendar.',
        youtube: 'Samik’s YouTube publishing streaks for Shorts and long-form videos, with yearly upload calendars.',
        subclip: 'Publishing streaks for the Subclip YouTube channel, with Shorts, long-form videos, and yearly upload calendars.',
        notFound: 'Consistency Platform Not Found',
        timezone: 'Timezone - UTC',
        lastSynced: 'Last synced',
        githubJsonLd: 'Samik’s GitHub Contribution Streak',
    },
    graph: {
        heading: 'Contribution graph', completedDays: 'completed days', contributions: 'contributions', contribution: 'contribution',
        lastYear: 'in the last 365 days', inYear: (year) => `in ${year}`, mon: 'Mon', wed: 'Wed', fri: 'Fri', defaultTitle: 'GitHub contribution',
        calendarLastYear: (title) => `${title} calendar for the last 365 days`, calendarYear: (title, year) => `${title} calendar for ${year}`,
        noData: (date) => `No contribution data yet for ${date}`, on: (status, date) => `${status} on ${date}`,
        completed: 'Completed', incomplete: 'Incomplete', notUpdated: 'Not updated', future: 'Future', futureDate: 'Future date',
        less: 'Less', more: 'More', range: 'Contribution range', last365: 'Last 365 days', viewOnGitHub: 'View activity on GitHub ↗',
        empty: 'Contribution data will appear after the first scheduled sync.',
    },
    youtube: {
        defaultTitle: 'My YouTube Consistency', shorts: 'Shorts', longForm: 'Long-form videos', calendar: 'YouTube publishing calendar',
        dayUploads: (shorts, longForm, date) => `${shorts} Shorts and ${longForm} long-form videos on ${date}`,
        noUploads: 'No uploads', uploads: (count) => `${count} uploads`, range: 'YouTube range', uploadsLabel: 'Uploads', currentStreak: 'Current streak',
        empty: 'YouTube data will appear after the first sync.', noData: 'No publishing data yet.', noVideos: 'No videos published.',
        heading: (shorts, longForm, period) => `${shorts} Shorts and ${longForm} long-form videos ${period}`,
    },
    popover: { details: 'Day details', close: 'Close day details' },
    share: { imageCopied: 'Image copied', imageUrlCopied: 'Image URL copied', label: (platform, card) => `Share ${platform} ${card} card`, copyImage: 'Copy image', copyImageUrl: 'Copy image URL' },
};

const es: ConsistencyStrings = {
    dateLocale: 'es-ES',
    efforts: 'Constancia',
    noActiveStreak: 'Sin racha activa',
    waitingForSync: 'Esperando la primera sincronización',
    present: 'Actualidad',
    totalContributions: 'Contribuciones totales',
    totalUploads: 'Vídeos publicados',
    currentStreak: 'Racha actual',
    longestStreak: 'Racha más larga',
    viewDetails: (name) => `Ver los detalles de la racha de ${name}`,
    index: {
        title: 'Mis rachas de constancia',
        description: 'Las rachas de contribuciones en GitHub y de publicaciones en YouTube de Samik, medidas a diario en UTC.',
        ogTitle: 'Las rachas de constancia de Samik Choudhury',
        ogDescription: 'Explora la constancia de Samik en sus contribuciones de GitHub y sus publicaciones en YouTube.',
        heading: 'Mis contribuciones :)',
        platforms: 'Plataformas de constancia',
        personalChannel: 'Canal personal',
        subclipChannel: 'YouTube de Subclip',
        jsonLdName: 'Las rachas de constancia de Samik Choudhury',
    },
    platform: {
        title: (name) => `Mi constancia en ${name}`,
        github: 'La racha de contribuciones de Samik en GitHub, su historial y el calendario de actividad anual.',
        youtube: 'Las rachas de publicación de Samik en YouTube, con Shorts, vídeos largos y calendarios de publicación anuales.',
        subclip: 'Las rachas de publicación del canal de YouTube de Subclip, con Shorts, vídeos largos y calendarios anuales.',
        notFound: 'Plataforma no encontrada',
        timezone: 'Zona horaria: UTC',
        lastSynced: 'Última sincronización',
        githubJsonLd: 'La racha de contribuciones de Samik en GitHub',
    },
    graph: {
        heading: 'Gráfico de contribuciones', completedDays: 'días completados', contributions: 'contribuciones', contribution: 'contribución',
        lastYear: 'en los últimos 365 días', inYear: (year) => `en ${year}`, mon: 'lun', wed: 'mié', fri: 'vie', defaultTitle: 'Contribuciones de GitHub',
        calendarLastYear: (title) => `Calendario de ${title} de los últimos 365 días`, calendarYear: (title, year) => `Calendario de ${title} de ${year}`,
        noData: (date) => `Aún no hay datos de contribuciones del ${date}`, on: (status, date) => `${status} el ${date}`,
        completed: 'Completado', incomplete: 'Incompleto', notUpdated: 'Sin actualizar', future: 'Futuro', futureDate: 'Fecha futura',
        less: 'Menos', more: 'Más', range: 'Periodo de contribuciones', last365: 'Últimos 365 días', viewOnGitHub: 'Ver la actividad en GitHub ↗',
        empty: 'Los datos de contribuciones aparecerán tras la primera sincronización programada.',
    },
    youtube: {
        defaultTitle: 'Mi constancia en YouTube', shorts: 'Shorts', longForm: 'Vídeos largos', calendar: 'Calendario de publicaciones en YouTube',
        dayUploads: (shorts, longForm, date) => `${shorts} Shorts y ${longForm} vídeos largos el ${date}`,
        noUploads: 'Sin publicaciones', uploads: (count) => `${count} publicaciones`, range: 'Periodo de YouTube', uploadsLabel: 'Publicaciones', currentStreak: 'Racha actual',
        empty: 'Los datos de YouTube aparecerán tras la primera sincronización.', noData: 'Aún no hay datos de publicaciones.', noVideos: 'No se publicaron vídeos.',
        heading: (shorts, longForm, period) => `${shorts} Shorts y ${longForm} vídeos largos ${period}`,
    },
    popover: { details: 'Detalles del día', close: 'Cerrar detalles del día' },
    share: { imageCopied: 'Imagen copiada', imageUrlCopied: 'URL de la imagen copiada', label: (platform, card) => `Compartir la tarjeta ${card} de ${platform}`, copyImage: 'Copiar imagen', copyImageUrl: 'Copiar URL de la imagen' },
};

const STRINGS: Partial<Record<Locale, ConsistencyStrings>> = { en, es };

export function getConsistencyStrings(locale: Locale = DEFAULT_LOCALE): ConsistencyStrings {
    return STRINGS[locale] ?? en;
}

/** "Dec 4, 2026" / "4 dic 2026" for a YYYY-MM-DD date in UTC; null when there is no date. */
export function formatConsistencyDay(date: string | null, locale: Locale = DEFAULT_LOCALE): string | null {
    if (!date) return null;
    return new Intl.DateTimeFormat(getConsistencyStrings(locale).dateLocale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(`${date}T00:00:00.000Z`));
}
