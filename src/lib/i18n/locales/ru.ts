// Russian UI copy. Every locale file has the same three exports; see locales/index.ts.

import type { SiteStrings } from '../site-strings.ts';
import type { BlogStrings } from '../blog-strings.ts';
import type { ConsistencyStrings } from '../consistency-strings.ts';

const pluralRules = new Intl.PluralRules('ru');

/** Russian plural form for n: one (1, 21), few (2-4, 22-24), many (5-20, 25-30); fractions take the "few" form. */
function plural(n: number, one: string, few: string, many: string): string {
    const form = pluralRules.select(n);
    if (form === 'one') return one;
    if (form === 'many') return many;
    return few;
}

export const site: SiteStrings = {
    nav: { work: 'Проекты', blogs: 'Блог', journey: 'Путь', letsTalk: 'Созвонимся', home: 'prosamik — на главную', main: 'Основное меню', open: 'Открыть меню', close: 'Закрыть меню' },
    footer: { heading: ['Будем', 'на связи.'], explore: 'Разделы', efforts: 'Регулярность', findMe: 'Где меня найти', backToTop: 'Наверх', footerNav: 'Меню в подвале', socialNav: 'Соцсети', peekAlt: 'Samik выглядывает из-под края страницы' },
    email: {
        button: 'Напиши мне', title: 'Показать адрес почты', solvedTitle: 'Держи', close: 'Закрыть', intro: 'Быстрая проверка, чтобы боты не заваливали мой ящик.', notRobot: 'Я не робот',
        selectAll: (name) => ['Выбери все картинки с', name], selectEvery: (name) => `Выбери все картинки с ${name}`, tooFast: 'Слишком быстро. Попробуй ещё раз.', notQuite: 'Не совсем. Вот новый набор.',
        newChallenge: 'Новое задание', verify: 'Проверить', copy: 'Копировать', copied: 'Скопировано', openMail: 'Открыть почту',
        tiles: { laptop: 'ноутбуком', phone: 'телефоном', camera: 'фотоаппаратом', 'coffee cup': 'чашкой кофе', headphones: 'наушниками', 'game controller': 'геймпадом', 'music note': 'нотой' },
    },
    newsletter: {
        title: 'Следующий гайд — сразу на почту', body: 'Self-hosting, MCP-серверы и ИИ-агенты: пишу только о том, чем пользуюсь сам. Без спама, отписка в один клик.',
        done: 'Готово, скоро напишу :)', name: 'Имя', namePlaceholder: 'Как тебя зовут', email: 'Почта', subscribe: 'Подписаться', subscribing: 'Подписываю…',
        error: 'Что-то пошло не так. Попробуй ещё раз.', network: 'Проблема с сетью. Попробуй ещё раз.',
    },
    home: {
        title: 'Привет, я Samik Choudhury 👋',
        description: 'Samik Choudhury — инди-хакер. Делаю и запускаю SaaS, десктопные и мобильные приложения, расширения для Chrome и MCP-серверы, среди них Subclip и Rankizz.',
        ogAlt: 'Samik Choudhury: делаю и запускаю SaaS, десктопные и мобильные приложения, расширения и MCP-серверы, среди них Subclip и Rankizz',
        hero: ['Делаю', 'и запускаю'], heroSr: 'SaaS, десктопные приложения, расширения, мобильные приложения и MCP-серверы',
        flip: { saas: 'SaaS', desktop: 'Десктоп', extensions: 'Расширения', mobile: 'Мобилки', mcp: 'MCP-серверы' },
        joinCommunity: 'Вступай в Zero to One', communityCaption: 'Сообщество для новичков на',
        workHeading: ['Кое-что', 'из сделанного.'], allProjects: 'Все проекты',
        featured: { rankizz: 'Поиск без тумана.', subclip: 'Инструменты для видеоавторов.', captions: 'Субтитры в одно касание.', videoEditor: 'Монтируй видео словами.', mirrorHowl: 'Твой iPhone на экране Mac.', pandaStream: 'Стриминговая студия на iPad.' }, captionsTitle: 'Subclip Captions',
        readStory: 'Читать историю', dragHint: 'Тяни или листай', selectedProjects: 'Избранные проекты', prevProject: 'Предыдущий проект', nextProject: 'Следующий проект',
        journeyHeading: ['Всё ещё', 'разбираюсь.'], journeyLede: ['Что пробовал. Что сработало.', 'А что нет.'], started: 'Поступил на инженера', independent: 'Ушёл в свободное плавание', now: 'Сейчас', next: 'Делаю следующее', readJourney: 'Весь мой путь',
        communityHeading: ['Начни', 'с одной идеи.'], communityLede: ['Zero to One — сообщество', 'для тех, кто только начинает.'], on: 'На', communityAlt: 'Белые ноль и единица, между ними листок с вопросами новичка',
        callHeading: ['Спроси меня', 'о чём угодно.'], callLede: ['SEO, разработка,', 'агенты или продажи.'], callNote: 'Созвон на 30 минут',
    },
    about: {
        title: 'Кто такой Samik Choudhury?',
        description: 'Привет, я Samik Choudhury. По диплому — инженер электроники и телекоммуникаций, а по сути превращаю любопытство в код и разбираюсь, как устроены софтверные продукты.',
        ogAlt: 'Samik | Путь и опыт', heading: ['Пока', 'в работе.'], lede: ['Решения, повороты', 'и чему я научился.'],
        bio: [
            'Я Samik Choudhury. Учился на инженера электроники и телекоммуникаций, но любопытство увело меня в софт. 17 декабря 2024 года я ушёл в свободное плавание.',
            'Я всё ещё ищу, как жить на то, что делаю. Люблю делать обучающий контент и делиться тем, что узнал. Ниже — главы этого пути.',
        ],
        chapterFallback: 'Глава пути', moments: (count) => `${count} ${plural(count, 'запись', 'записи', 'записей')}: события, уроки и проекты`, everydayEffort: 'Каждый день понемногу',
    },
    projects: {
        title: 'Проекты — Samik Choudhury',
        description: 'Продукты и эксперименты Samik: проблемы, мотивация, ошибки, уроки и достижения, которые стоят за каждым проектом.',
        heading: ['То, что', 'я делаю.'], lede: ['Приложения, расширения и эксперименты.', 'У каждого своя история.'],
        filters: { All: 'Все', Apps: 'Приложения', Extensions: 'Расширения' }, filterLabel: 'Фильтр проектов', count: (count) => `${count} ${plural(count, 'проект', 'проекта', 'проектов')}`,
        storySuffix: 'История проекта', notFound: 'Проект не найден', visit: (title) => `Открыть ${title}`, contents: 'Содержание истории', allProjects: '← Все проекты', nextProject: (title) => `Следующий проект: ${title} →`, moreProjects: 'Ещё проекты',
        sections: { problem: 'Проблема', motivation: 'Мотивация', mistakes: 'Ошибки', learnings: 'Уроки', achievements: 'Достижения' },
        headlines: { subclip: 'Освобождаю место для монтажа.', rankizz: 'Поиск без тумана.', 'track-bad-habits': 'Замечай закономерности.', 'mirror-howl': 'Твой телефон на твоём Mac.', 'panda-stream': 'Пусть стримит iPad.' },
        product: { features: 'Что умеет', screenshots: 'Скриншоты', how: 'Как это работает', install: 'Установка', requirements: 'Что понадобится', guides: 'Руководства', fullInstall: 'Все шаги установки в README', openDiagram: 'Открыть схему в полном размере', downloads: 'Загрузки' },
    },
    journey: {
        journey: 'Путь', yearTitle: (range) => `Вехи ${range}`, yearDescription: (start, end) => `Вехи Samik с ${start} по ${end}.`, changeOfDirection: 'Смена курса.',
        allPeriods: '← Все периоды', nextPeriod: 'Следующий период →', periodsNav: 'Периоды пути', milestoneTitle: (title) => `${title} — веха Samik Choudhury`,
        backToPeriod: '← Назад к периоду', nextChapter: 'Следующая глава →', chaptersNav: 'Другие главы', skills: 'Навыки и уроки', notFound: 'Веха не найдена', present: 'Сейчас',
    },
};

export const blog: BlogStrings = {
    dateLocale: 'ru-RU',
    home: 'Главная',
    blogs: 'Блог',
    blogName: 'Блог Samik Choudhury',
    indexHeading: ['Заметки', 'из экспериментов.'],
    indexLede: ['Гайды с настоящими командами', 'и ошибками, на которые я налетел.'],
    indexTitle: (page) => page <= 1 ? 'Гайды: MCP-серверы, тесты в VM и Coolify' : `Гайды: MCP, тесты в VM и Coolify, страница ${page}`,
    indexDescription: (page, pages) => page <= 1
        ? 'Практические гайды Samik про MCP-серверы, автотесты в VM, SSH и деплой Next.js на Coolify — с командами, которые реально работают.'
        : `Страница ${page} из ${pages}: практические гайды Samik про MCP-серверы, тесты в VM и деплой Next.js.`,
    pageOf: (page, pages) => `Страница ${page} из ${pages}`,
    guidesCount: (count) => `${count} ${plural(count, 'гайд', 'гайда', 'гайдов')}`,
    readTime: (readTime) => `${readTime.replace(/\bmin\b/, 'мин')} чтения`,
    updated: 'Обновлено',
    markdownForAgents: 'Markdown для агентов',
    onThisPage: 'На этой странице',
    keepReading: 'Читать дальше',
    relatedGuides: 'Похожие гайды',
    morePosts: 'Другие статьи',
    allBlogs: 'Весь блог',
    permalink: 'Постоянная ссылка',
    blogPages: 'Страницы блога',
    newer: 'Новее',
    older: 'Старее',
    previousPage: 'Предыдущая страница',
    nextPage: 'Следующая страница',
    pageLabel: (page) => `Страница ${page}`,
    searchPlaceholder: 'Поиск гайдов: UTM, SSH, Coolify, MCP…',
    searchLabel: 'Поиск гайдов',
    clearSearch: 'Очистить поиск',
    sortLabel: 'Сортировка гайдов',
    sortDefault: 'По умолчанию',
    sortPublished: 'По публикации',
    sortModified: 'По изменению',
    filterByTopic: 'Фильтр по теме',
    all: 'Все',
    found: (count) => `${plural(count, 'Найден', 'Найдено', 'Найдено')} ${count} ${plural(count, 'гайд', 'гайда', 'гайдов')}`,
    clearFilters: 'Сбросить фильтры',
    noMatchTitle: 'Ни один гайд не подошёл.',
    noMatchHint: 'Попробуй другое слово или выбери другую тему.',
    showAll: 'Показать все гайды',
    guides: 'Гайды',
    language: 'Язык',
    changeLanguage: 'Сменить язык',
    promoHeading: 'Инструменты, которыми я для этого пользуюсь',
    promoLabel: 'Инструменты из этого гайда',
    promoDisclosure: 'Subclip и Rankizz делаю я сам, поэтому ставлю на них ссылки только там, где они действительно к месту.',
    promoWhat: {
        subclip: 'запись экрана, прямые трансляции и ИИ-видеоредактор с MCP-сервером',
        rankizz: 'рабочее пространство для SEO и видимости в ИИ-поиске с REST API и MCP-сервером',
    },
    logo: (name) => `Логотип ${name}`,
};

export const consistency: ConsistencyStrings = {
    dateLocale: 'ru-RU',
    efforts: 'Регулярность',
    noActiveStreak: 'Нет активной серии',
    waitingForSync: 'Ждём первую синхронизацию',
    present: 'Сейчас',
    totalContributions: 'Всего контрибуций',
    totalUploads: 'Всего публикаций',
    currentStreak: 'Текущая серия',
    longestStreak: 'Самая длинная серия',
    viewDetails: (name) => `Подробнее о серии ${name}`,
    index: {
        title: 'Мои серии регулярности',
        description: 'Серии контрибуций Samik на GitHub и публикаций на YouTube, считаются каждый день по UTC.',
        ogTitle: 'Серии регулярности Samik Choudhury',
        ogDescription: 'Посмотри, насколько регулярно Samik делает контрибуции на GitHub и публикует видео на YouTube.',
        heading: 'Мои контрибуции :)',
        platforms: 'Платформы регулярности',
        personalChannel: 'Личный канал',
        subclipChannel: 'YouTube Subclip',
        jsonLdName: 'Серии регулярности Samik Choudhury',
    },
    platform: {
        title: (name) => `Моя регулярность: ${name}`,
        github: 'Серия контрибуций Samik на GitHub, история контрибуций и календарь активности по годам.',
        youtube: 'Серии публикаций Samik на YouTube для Shorts и длинных видео, с календарями публикаций по годам.',
        subclip: 'Серии публикаций YouTube-канала Subclip: Shorts, длинные видео и календари публикаций по годам.',
        notFound: 'Платформа не найдена',
        timezone: 'Часовой пояс — UTC',
        lastSynced: 'Последняя синхронизация',
        githubJsonLd: 'Серия контрибуций Samik на GitHub',
    },
    graph: {
        heading: 'График контрибуций', completedDays: 'выполненных дней', contributions: 'контрибуций', contribution: 'контрибуция',
        lastYear: 'за последние 365 дней', inYear: (year) => `в ${year} году`, mon: 'Пн', wed: 'Ср', fri: 'Пт', defaultTitle: 'Контрибуции на GitHub',
        calendarLastYear: (title) => `${title}: календарь за последние 365 дней`, calendarYear: (title, year) => `${title}: календарь за ${year} год`,
        noData: (date) => `Пока нет данных о контрибуциях за ${date}`, on: (status, date) => `${status}: ${date}`,
        completed: 'Выполнено', incomplete: 'Не выполнено', notUpdated: 'Не обновлено', future: 'В будущем', futureDate: 'Будущая дата',
        less: 'Меньше', more: 'Больше', range: 'Период контрибуций', last365: 'Последние 365 дней', viewOnGitHub: 'Смотреть активность на GitHub ↗',
        empty: 'Данные о контрибуциях появятся после первой плановой синхронизации.',
    },
    youtube: {
        defaultTitle: 'Моя регулярность на YouTube', shorts: 'Shorts', longForm: 'Длинные видео', calendar: 'Календарь публикаций на YouTube',
        dayUploads: (shorts, longForm, date) => `${date}: ${shorts} Shorts и ${longForm} ${plural(longForm, 'длинное видео', 'длинных видео', 'длинных видео')}`,
        noUploads: 'Нет публикаций', uploads: (count) => `${count} ${plural(Number(count.replace(/\D/g, '')) || 0, 'публикация', 'публикации', 'публикаций')}`, range: 'Период YouTube', uploadsLabel: 'Публикации', currentStreak: 'Текущая серия',
        empty: 'Данные YouTube появятся после первой синхронизации.', noData: 'Пока нет данных о публикациях.', noVideos: 'Видео не публиковались.',
        heading: (shorts, longForm, period) => `${shorts} Shorts и ${longForm} ${plural(longForm, 'длинное видео', 'длинных видео', 'длинных видео')} ${period}`,
    },
    popover: { details: 'Подробности дня', close: 'Закрыть подробности дня' },
    share: { imageCopied: 'Картинка скопирована', imageUrlCopied: 'URL картинки скопирован', label: (platform, card) => `Поделиться карточкой ${card} (${platform})`, copyImage: 'Копировать картинку', copyImageUrl: 'Копировать URL картинки' },
};
