// UI copy for the blog pages (index, post, pagination, search, language switcher), per locale.
// Pure module (no server-only imports): used by server components, client components and tests.
// A locale without an entry here falls back to English, so enabling a language never breaks a page.

import { DEFAULT_LOCALE, type Locale } from './config.ts';
import { blogsDescription, blogsTitle } from '../blogs/seo.ts';

export interface BlogStrings {
    /** BCP 47 tag for Intl date formatting. */
    dateLocale: string;
    home: string;
    blogs: string;
    blogName: string;
    indexHeading: [string, string];
    indexLede: [string, string];
    indexTitle: (page: number) => string;
    indexDescription: (page: number, pages: number) => string;
    pageOf: (page: number, pages: number) => string;
    guidesCount: (count: number) => string;
    readTime: (readTime: string) => string;
    updated: string;
    markdownForAgents: string;
    onThisPage: string;
    keepReading: string;
    relatedGuides: string;
    morePosts: string;
    allBlogs: string;
    permalink: string;
    blogPages: string;
    newer: string;
    older: string;
    previousPage: string;
    nextPage: string;
    pageLabel: (page: number) => string;
    searchPlaceholder: string;
    searchLabel: string;
    clearSearch: string;
    sortLabel: string;
    sortDefault: string;
    sortPublished: string;
    sortModified: string;
    filterByTopic: string;
    all: string;
    found: (count: number) => string;
    clearFilters: string;
    noMatchTitle: string;
    noMatchHint: string;
    showAll: string;
    guides: string;
    language: string;
    changeLanguage: string;
    promoHeading: string;
    promoLabel: string;
    promoDisclosure: string;
    /** What each promoted product does; undefined keeps the English line from lib/blogs/promo.ts. */
    promoWhat?: Record<'subclip' | 'rankizz', string>;
    logo: (name: string) => string;
}

const en: BlogStrings = {
    dateLocale: 'en-US',
    home: 'Home',
    blogs: 'Blogs',
    blogName: 'Blogs by Samik Choudhury',
    indexHeading: ['Notes from', 'my experiments.'],
    indexLede: ['Guides with the real commands,', 'and the errors I hit on the way.'],
    // English SEO copy lives in lib/blogs/seo.ts, where its lengths are tested.
    indexTitle: blogsTitle,
    indexDescription: blogsDescription,
    pageOf: (page, pages) => `Page ${page} of ${pages}`,
    guidesCount: (count) => `${count} guides`,
    readTime: (readTime) => `${readTime} read`,
    updated: 'Updated',
    markdownForAgents: 'Markdown for agents',
    onThisPage: 'On this page',
    keepReading: 'Keep reading',
    relatedGuides: 'Related guides',
    morePosts: 'More posts',
    allBlogs: 'All blogs',
    permalink: 'Permalink',
    blogPages: 'Blog pages',
    newer: 'Newer',
    older: 'Older',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageLabel: (page) => `Page ${page}`,
    searchPlaceholder: 'Search guides: UTM, SSH, Coolify, MCP…',
    searchLabel: 'Search guides',
    clearSearch: 'Clear search',
    sortLabel: 'Sort guides',
    sortDefault: 'Default',
    sortPublished: 'Published',
    sortModified: 'Modified',
    filterByTopic: 'Filter by topic',
    all: 'All',
    found: (count) => `${count} ${count === 1 ? 'guide' : 'guides'} found`,
    clearFilters: 'Clear filters',
    noMatchTitle: 'No guides match.',
    noMatchHint: 'Try a different word, or pick another topic.',
    showAll: 'Show all guides',
    guides: 'Guides',
    language: 'Language',
    changeLanguage: 'Change language',
    promoHeading: 'Tools I use for this',
    promoLabel: 'Tools mentioned in this guide',
    promoDisclosure: 'I build Subclip and Rankizz, so I link them where they genuinely fit.',
    logo: (name) => `${name} logo`,
};

const es: BlogStrings = {
    dateLocale: 'es-ES',
    home: 'Inicio',
    blogs: 'Blog',
    blogName: 'Blog de Samik Choudhury',
    indexHeading: ['Notas de', 'mis experimentos.'],
    indexLede: ['Guías con los comandos reales', 'y los errores que encontré por el camino.'],
    indexTitle: (page) => page <= 1 ? 'Guías de servidores MCP, pruebas en VM y Coolify' : `Guías de MCP, pruebas en VM y Coolify, página ${page}`,
    indexDescription: (page, pages) => page <= 1
        ? 'Guías prácticas de Samik: servidores MCP, automatización de pruebas en VM, SSH y despliegue de Next.js en Coolify, con los comandos reales.'
        : `Página ${page} de ${pages} de las guías prácticas de Samik sobre servidores MCP, pruebas en VM y despliegue de Next.js.`,
    pageOf: (page, pages) => `Página ${page} de ${pages}`,
    guidesCount: (count) => `${count} ${count === 1 ? 'guía' : 'guías'}`,
    readTime: (readTime) => `${readTime} de lectura`,
    updated: 'Actualizado',
    markdownForAgents: 'Markdown para agentes',
    onThisPage: 'En esta página',
    keepReading: 'Sigue leyendo',
    relatedGuides: 'Guías relacionadas',
    morePosts: 'Más artículos',
    allBlogs: 'Todo el blog',
    permalink: 'Enlace permanente',
    blogPages: 'Páginas del blog',
    newer: 'Más recientes',
    older: 'Anteriores',
    previousPage: 'Página anterior',
    nextPage: 'Página siguiente',
    pageLabel: (page) => `Página ${page}`,
    searchPlaceholder: 'Buscar guías: UTM, SSH, Coolify, MCP…',
    searchLabel: 'Buscar guías',
    clearSearch: 'Borrar búsqueda',
    sortLabel: 'Ordenar guías',
    sortDefault: 'Predeterminado',
    sortPublished: 'Publicación',
    sortModified: 'Modificación',
    filterByTopic: 'Filtrar por tema',
    all: 'Todas',
    found: (count) => `${count} ${count === 1 ? 'guía encontrada' : 'guías encontradas'}`,
    clearFilters: 'Quitar filtros',
    noMatchTitle: 'Ninguna guía coincide.',
    noMatchHint: 'Prueba otra palabra o elige otro tema.',
    showAll: 'Ver todas las guías',
    guides: 'Guías',
    language: 'Idioma',
    changeLanguage: 'Cambiar idioma',
    promoHeading: 'Herramientas que uso para esto',
    promoLabel: 'Herramientas mencionadas en esta guía',
    promoDisclosure: 'Creo Subclip y Rankizz, así que los enlazo donde de verdad encajan.',
    promoWhat: {
        subclip: 'grabador de pantalla, streaming en directo y editor de vídeo con IA con servidor MCP',
        rankizz: 'espacio de trabajo de SEO y visibilidad en búsquedas con IA, con API REST y servidor MCP',
    },
    logo: (name) => `Logo de ${name}`,
};

const STRINGS: Partial<Record<Locale, BlogStrings>> = { en, es };

export function getBlogStrings(locale: Locale = DEFAULT_LOCALE): BlogStrings {
    return STRINGS[locale] ?? en;
}
