// UI copy for the translated public pages: navigation, footer, home, about, projects, project stories and
// the journey (milestones). Pure module, safe for server and client components. Missing locales fall back
// to English. Long-form content (project stories, timeline) lives in src/data/i18n/<locale>/.

import { DEFAULT_LOCALE, type Locale } from './config.ts';

export interface SiteStrings {
    nav: { work: string; blogs: string; journey: string; letsTalk: string; home: string; main: string; open: string; close: string };
    footer: { heading: [string, string]; explore: string; efforts: string; findMe: string; backToTop: string; footerNav: string; socialNav: string; peekAlt: string };
    email: {
        button: string; title: string; solvedTitle: string; close: string; intro: string; notRobot: string;
        selectAll: (name: string) => [string, string]; selectEvery: (name: string) => string; tooFast: string; notQuite: string;
        newChallenge: string; verify: string; copy: string; copied: string; openMail: string; tiles: Record<string, string>;
    };
    newsletter: { title: string; body: string; done: string; name: string; namePlaceholder: string; email: string; subscribe: string; subscribing: string; error: string; network: string };
    home: {
        title: string; description: string; ogAlt: string;
        hero: [string, string]; heroSr: string; flip: { saas: string; desktop: string; extensions: string; mobile: string; mcp: string };
        joinCommunity: string; communityCaption: string;
        workHeading: [string, string]; allProjects: string; featured: Record<'rankizz' | 'subclip' | 'captions', string>; captionsTitle: string;
        readStory: string; dragHint: string; selectedProjects: string; prevProject: string; nextProject: string;
        journeyHeading: [string, string]; journeyLede: [string, string]; started: string; independent: string; now: string; next: string; readJourney: string;
        communityHeading: [string, string]; communityLede: [string, string]; on: string; communityAlt: string;
        callHeading: [string, string]; callLede: [string, string]; callNote: string;
    };
    about: { title: string; description: string; ogAlt: string; heading: [string, string]; lede: [string, string]; bio: [string, string]; chapterFallback: string; moments: (count: number) => string; everydayEffort: string };
    projects: {
        title: string; description: string; heading: [string, string]; lede: [string, string];
        filters: Record<'All' | 'Apps' | 'Extensions', string>; filterLabel: string; count: (count: number) => string;
        storySuffix: string; notFound: string; visit: (title: string) => string; contents: string; allProjects: string; nextProject: (title: string) => string; moreProjects: string;
        sections: Record<'problem' | 'motivation' | 'mistakes' | 'learnings' | 'achievements', string>;
        headlines: Record<string, string>;
    };
    journey: {
        journey: string; yearTitle: (range: string) => string; yearDescription: (start: string, end: string) => string; changeOfDirection: string;
        allPeriods: string; nextPeriod: string; periodsNav: string; milestoneTitle: (title: string) => string; backToPeriod: string; nextChapter: string;
        chaptersNav: string; skills: string; notFound: string; present: string;
    };
}

const en: SiteStrings = {
    nav: { work: 'Work', blogs: 'Blogs', journey: 'Journey', letsTalk: "Let's talk", home: 'prosamik home', main: 'Main navigation', open: 'Open navigation', close: 'Close navigation' },
    footer: { heading: ['Keep', 'in touch.'], explore: 'Explore', efforts: 'Efforts', findMe: 'Find me', backToTop: 'Back to top', footerNav: 'Footer navigation', socialNav: 'Social profiles', peekAlt: 'Samik peeking up from the bottom of the page' },
    email: {
        button: 'Email me', title: 'View email address', solvedTitle: 'Here you go', close: 'Close', intro: "Quick check so bots don't fill my inbox.", notRobot: "I'm not a robot",
        selectAll: (name) => ['Select all images with a', name], selectEvery: (name) => `Select every ${name}`, tooFast: 'That was a little too fast. Try again.', notQuite: 'Not quite. Here is a new set.',
        newChallenge: 'New challenge', verify: 'Verify', copy: 'Copy', copied: 'Copied', openMail: 'Open mail app', tiles: {},
    },
    newsletter: {
        title: 'Get the next guide by email', body: 'Self-hosting, MCP servers and AI agents, written from what I run. No spam, unsubscribe in one click.',
        done: "Done, we'll be in touch :)", name: 'Name', namePlaceholder: 'Your name', email: 'Email', subscribe: 'Subscribe', subscribing: 'Subscribing…',
        error: 'Something went wrong. Please try again.', network: 'Network error. Please try again.',
    },
    home: {
        title: "Hi, I'm Samik Choudhury 👋",
        description: 'Samik Choudhury is an indie hacker who builds and launches SaaS, desktop apps, mobile apps, Chrome extensions and MCP servers, including Subclip and Rankizz.',
        ogAlt: 'Samik Choudhury: I build and launch SaaS, desktop apps, mobile apps, extensions and MCP servers, including Subclip and Rankizz',
        hero: ['I build', '& launch'], heroSr: 'SaaS, desktop apps, extensions, mobile apps, and MCP servers',
        flip: { saas: 'SaaS', desktop: 'Desktop Apps', extensions: 'Extensions', mobile: 'Mobile Apps', mcp: 'MCP Servers' },
        joinCommunity: 'Join Zero to One', communityCaption: 'Beginner community on',
        workHeading: ['A few things', 'I’ve made.'], allProjects: 'All projects',
        featured: { rankizz: 'Search, made clearer.', subclip: 'Video tools for creators.', captions: 'Captions, in one tap.' }, captionsTitle: 'Subclip Captions',
        readStory: 'Read the story', dragHint: 'Drag or swipe to explore', selectedProjects: 'Selected projects', prevProject: 'Previous project', nextProject: 'Next project',
        journeyHeading: ['Still figuring', 'it out.'], journeyLede: ['What I tried. What worked.', 'What didn’t.'], started: 'Started engineering', independent: 'Went independent', now: 'Now', next: 'Making the next thing', readJourney: 'Read my journey',
        communityHeading: ['Start with', 'one idea.'], communityLede: ['Zero to One. A community', 'for first-time beginners.'], on: 'On', communityAlt: 'A white zero and one with a sheet of beginner questions between them',
        callHeading: ['Ask me', 'anything.'], callLede: ['SEO, how to build,', 'agents, or how to sell.'], callNote: 'Schedule a 30 min call',
    },
    about: {
        title: 'Who is Samik Choudhury?',
        description: "Hey, I'm Samik Choudhury and by degree, I'm an Electronics and Telecommunication Engineer but I'm all about turning curiosity into code and understanding software products.",
        ogAlt: 'Samik | Journey and Experience', heading: ['A work', 'in progress.'], lede: ['The choices, detours,', 'and things I learned.'],
        bio: [
            'I’m Samik Choudhury. I studied Electronics and Telecommunication Engineering, but curiosity led me to software. I started my independent journey on 17 December 2024.',
            'I’m still figuring out how to make a living from the things I build. I enjoy making educational content and sharing what I’ve learned. These are the chapters along the way.',
        ],
        chapterFallback: 'A chapter in the journey', moments: (count) => `${count} moments, lessons, and projects`, everydayEffort: 'The everyday effort',
    },
    projects: {
        title: 'Projects — Samik Choudhury',
        description: 'Products and experiments built by Samik, including the problems, motivation, mistakes, learnings, and achievements behind each project.',
        heading: ['The things', 'I’m making.'], lede: ['Apps, extensions, and experiments.', 'Every one has a story.'],
        filters: { All: 'All', Apps: 'Apps', Extensions: 'Extensions' }, filterLabel: 'Filter projects', count: (count) => `${count} projects`,
        storySuffix: 'Project Story', notFound: 'Project Not Found', visit: (title) => `Visit ${title}`, contents: 'Story contents', allProjects: '← All projects', nextProject: (title) => `Next project: ${title} →`, moreProjects: 'More projects',
        sections: { problem: 'The problem', motivation: 'The motivation', mistakes: 'Mistakes', learnings: 'Learning', achievements: 'Achievements' },
        headlines: { subclip: 'Making room for the edit.', rankizz: 'Search, made clearer.', 'track-bad-habits': 'Notice the patterns.', 'vm-mcp-test-lab': 'Let the agent do the clicking.' },
    },
    journey: {
        journey: 'Journey', yearTitle: (range) => `${range} Milestones`, yearDescription: (start, end) => `Samik's milestones from ${start} to ${end}.`, changeOfDirection: 'A change of direction.',
        allPeriods: '← All periods', nextPeriod: 'Next period →', periodsNav: 'Journey periods', milestoneTitle: (title) => `${title} — Samik Choudhury's Milestone`,
        backToPeriod: '← Back to this period', nextChapter: 'Next chapter →', chaptersNav: 'More chapters', skills: 'Skills and lessons', notFound: 'Milestone Not Found', present: 'Present',
    },
};

const es: SiteStrings = {
    nav: { work: 'Proyectos', blogs: 'Blog', journey: 'Trayectoria', letsTalk: 'Hablemos', home: 'Inicio de prosamik', main: 'Navegación principal', open: 'Abrir navegación', close: 'Cerrar navegación' },
    footer: { heading: ['Sigamos', 'en contacto.'], explore: 'Explorar', efforts: 'Constancia', findMe: 'Encuéntrame', backToTop: 'Volver arriba', footerNav: 'Navegación del pie de página', socialNav: 'Redes sociales', peekAlt: 'Samik asomándose desde el final de la página' },
    email: {
        button: 'Escríbeme', title: 'Ver dirección de correo', solvedTitle: 'Aquí la tienes', close: 'Cerrar', intro: 'Una comprobación rápida para que los bots no llenen mi bandeja.', notRobot: 'No soy un robot',
        selectAll: (name) => ['Selecciona todas las imágenes con', name], selectEvery: (name) => `Selecciona cada ${name}`, tooFast: 'Ha sido demasiado rápido. Inténtalo de nuevo.', notQuite: 'No del todo. Aquí tienes otro conjunto.',
        newChallenge: 'Nuevo desafío', verify: 'Verificar', copy: 'Copiar', copied: 'Copiado', openMail: 'Abrir correo',
        tiles: { laptop: 'un portátil', phone: 'un teléfono', camera: 'una cámara', 'coffee cup': 'una taza de café', headphones: 'unos auriculares', 'game controller': 'un mando de juego', 'music note': 'una nota musical' },
    },
    newsletter: {
        title: 'Recibe la próxima guía por correo', body: 'Self-hosting, servidores MCP y agentes de IA, escrito a partir de lo que uso. Sin spam, date de baja con un clic.',
        done: 'Listo, te escribiremos pronto :)', name: 'Nombre', namePlaceholder: 'Tu nombre', email: 'Correo', subscribe: 'Suscribirme', subscribing: 'Suscribiendo…',
        error: 'Algo salió mal. Inténtalo de nuevo.', network: 'Error de red. Inténtalo de nuevo.',
    },
    home: {
        title: 'Hola, soy Samik Choudhury 👋',
        description: 'Samik Choudhury es un indie hacker que crea y lanza SaaS, apps de escritorio, apps móviles, extensiones de Chrome y servidores MCP, como Subclip y Rankizz.',
        ogAlt: 'Samik Choudhury: creo y lanzo SaaS, apps de escritorio, apps móviles, extensiones y servidores MCP, como Subclip y Rankizz',
        hero: ['Creo', 'y lanzo'], heroSr: 'SaaS, apps de escritorio, extensiones, apps móviles y servidores MCP',
        flip: { saas: 'SaaS', desktop: 'Apps de escritorio', extensions: 'Extensiones', mobile: 'Apps móviles', mcp: 'Servidores MCP' },
        joinCommunity: 'Únete a Zero to One', communityCaption: 'Comunidad para principiantes en',
        workHeading: ['Algunas cosas', 'que he hecho.'], allProjects: 'Todos los proyectos',
        featured: { rankizz: 'La búsqueda, más clara.', subclip: 'Herramientas de vídeo para creadores.', captions: 'Subtítulos con un toque.' }, captionsTitle: 'Subclip Captions',
        readStory: 'Leer la historia', dragHint: 'Arrastra o desliza para explorar', selectedProjects: 'Proyectos destacados', prevProject: 'Proyecto anterior', nextProject: 'Proyecto siguiente',
        journeyHeading: ['Todavía lo', 'estoy descubriendo.'], journeyLede: ['Lo que probé. Lo que funcionó.', 'Lo que no.'], started: 'Empecé ingeniería', independent: 'Me independicé', now: 'Hoy', next: 'Creando lo siguiente', readJourney: 'Lee mi trayectoria',
        communityHeading: ['Empieza con', 'una idea.'], communityLede: ['Zero to One. Una comunidad', 'para quienes empiezan.'], on: 'En', communityAlt: 'Un cero y un uno blancos con una hoja de preguntas de principiante entre ellos',
        callHeading: ['Pregúntame', 'lo que quieras.'], callLede: ['SEO, cómo construir,', 'agentes o cómo vender.'], callNote: 'Agenda una llamada de 30 min',
    },
    about: {
        title: '¿Quién es Samik Choudhury?',
        description: 'Hola, soy Samik Choudhury. Me titulé en Ingeniería Electrónica y de Telecomunicaciones, pero lo mío es convertir la curiosidad en código y entender los productos de software.',
        ogAlt: 'Samik | Trayectoria y experiencia', heading: ['Un trabajo', 'en curso.'], lede: ['Las decisiones, los desvíos', 'y lo que aprendí.'],
        bio: [
            'Soy Samik Choudhury. Estudié Ingeniería Electrónica y de Telecomunicaciones, pero la curiosidad me llevó al software. Empecé mi camino como independiente el 17 de diciembre de 2024.',
            'Todavía estoy descubriendo cómo vivir de lo que construyo. Me gusta crear contenido educativo y compartir lo que he aprendido. Estos son los capítulos del camino.',
        ],
        chapterFallback: 'Un capítulo del camino', moments: (count) => `${count} momentos, lecciones y proyectos`, everydayEffort: 'El esfuerzo de cada día',
    },
    projects: {
        title: 'Proyectos — Samik Choudhury',
        description: 'Productos y experimentos creados por Samik, con los problemas, la motivación, los errores, los aprendizajes y los logros detrás de cada proyecto.',
        heading: ['Las cosas', 'que estoy creando.'], lede: ['Apps, extensiones y experimentos.', 'Cada uno tiene su historia.'],
        filters: { All: 'Todos', Apps: 'Apps', Extensions: 'Extensiones' }, filterLabel: 'Filtrar proyectos', count: (count) => `${count} ${count === 1 ? 'proyecto' : 'proyectos'}`,
        storySuffix: 'Historia del proyecto', notFound: 'Proyecto no encontrado', visit: (title) => `Visitar ${title}`, contents: 'Contenido de la historia', allProjects: '← Todos los proyectos', nextProject: (title) => `Siguiente proyecto: ${title} →`, moreProjects: 'Más proyectos',
        sections: { problem: 'El problema', motivation: 'La motivación', mistakes: 'Errores', learnings: 'Aprendizajes', achievements: 'Logros' },
        headlines: { subclip: 'Haciendo sitio para la edición.', rankizz: 'La búsqueda, más clara.', 'track-bad-habits': 'Detecta los patrones.', 'vm-mcp-test-lab': 'Deja que el agente haga los clics.' },
    },
    journey: {
        journey: 'Trayectoria', yearTitle: (range) => `Hitos ${range}`, yearDescription: (start, end) => `Los hitos de Samik de ${start} a ${end}.`, changeOfDirection: 'Un cambio de rumbo.',
        allPeriods: '← Todas las etapas', nextPeriod: 'Siguiente etapa →', periodsNav: 'Etapas de la trayectoria', milestoneTitle: (title) => `${title} — Hito de Samik Choudhury`,
        backToPeriod: '← Volver a esta etapa', nextChapter: 'Siguiente capítulo →', chaptersNav: 'Más capítulos', skills: 'Habilidades y lecciones', notFound: 'Hito no encontrado', present: 'Actualidad',
    },
};

const STRINGS: Partial<Record<Locale, SiteStrings>> = { en, es };

export function getSiteStrings(locale: Locale = DEFAULT_LOCALE): SiteStrings {
    return STRINGS[locale] ?? en;
}
