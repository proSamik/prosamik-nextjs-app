---
title: Как защитить API-роуты бесплатных инструментов в Next.js с помощью невидимого Cloudflare Turnstile (без капчи)
seoTitle: Защита API-роутов Next.js с Turnstile
description: Не дай скриптам дёргать платные API-роуты Next.js: невидимый Cloudflare Turnstile без капчи, вошедшие пользователи его пропускают, остальным предлагаем войти.
category: Деплой
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api route
keywords: [cloudflare turnstile nextjs, невидимая капча turnstile, защита api от ботов, turnstile siteverify nextjs, nextjs public env docker build arg, turnstile ошибка 110200, turnstile ошибка 600010, защита бесплатного инструмента от ботов, rate limit api route redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: На сайте Subclip работают бесплатные инструменты для скачивания видео с YouTube, TikTok и Instagram. Вот как защищены их API-роуты.
rankizzBlurb: Rankizz показывает, ранжируются ли страницы твоих бесплатных инструментов в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP-сервер.
---

Если на твоём сайте есть бесплатный инструмент, его API-роут открыт всем. Любой может открыть вкладку Network, скопировать запрос и вызвать его из скрипта. Когда роут стоит денег, например платный API для скачивания, скрипты сжигают твою квоту, а настоящие пользователи упираются в дневной лимит.

Я закрыл эту дыру в бесплатных инструментах для скачивания видео на сайте Subclip с помощью Cloudflare Turnstile в **невидимом режиме**. Браузер в фоне получает от Cloudflare одноразовый токен, отправляет его в заголовке, а API-роут проверяет токен у Cloudflare, прежде чем делать что-либо платное. Посетители не видят никакой капчи. Вошедшие пользователи проверку пропускают. Если проверка не прошла у реального человека (блокировщики рекламы, инструменты приватности), мы просим его войти, а не решать головоломку.

В статье разберём клиентский код, серверную защиту, баг при деплое, из-за которого полчаса отказывало всем незалогиненным посетителям, как это тестировать и сколько задержки добавляется.

![Схема: браузер в фоне просит у Cloudflare токен, затем отправляет POST /api/youtube-video с заголовком x-turnstile-token. API-роут Next.js сначала отклоняет кросс-сайтовые запросы, затем проверяет токен через Cloudflare siteverify. Валидный токен идёт дальше к лимитам по IP в Redis и потом к платному провайдеру. Невалидный или отсутствующий токен допустим только для вошедшего пользователя, иначе роут отвечает 403 bot_check_failed, а страница открывает окно входа.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## Коротко

1. Создай виджет Turnstile в панели Cloudflare, выбери режим **Invisible** и добавь свои боевые хостнеймы.
2. Положи site key в `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, а секрет в `TURNSTILE_SECRET_KEY`. Если собираешь через Docker, объяви `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` в Dockerfile.
3. В браузере отрисуй виджет за пределами экрана через `render=explicit`, дождись токена и отправляй его заголовком `x-turnstile-token` с каждым вызовом API.
4. В API-роуте перед любым платным вызовом отклоняй кросс-сайтовые запросы, отправляй токен POST-запросом на `https://challenges.cloudflare.com/turnstile/v0/siteverify` вместе с секретом и проверяй `success` и `hostname`.
5. Если токена нет или он невалиден, пропускай вошедших пользователей, а всем остальным возвращай `403 { code: "bot_check_failed" }`. Для этого кода страница показывает окно входа.
6. Добавь в политику конфиденциальности ссылку на Turnstile Privacy Addendum. Cloudflare требует это для невидимого режима.

## На чём я это запускал

| Параметр | Значение |
| --- | --- |
| Приложение | Сайт Subclip: бесплатные инструменты для скачивания видео с YouTube, TikTok, Instagram, Facebook и X |
| Фреймворк | Next.js 16.3, App Router, route handlers |
| Авторизация | Better Auth (сессии на cookie, плюс bearer-токены для десктопного приложения) |
| Лимиты запросов | Redis |
| Хостинг | Coolify, сборка по Dockerfile |
| Turnstile | Бесплатный тариф, невидимый режим |
| Дата | Декабрь 2026 |

## Почему не капча, не API-ключ и не проверка referrer

- **Видимая капча** останавливает скрипты, но добавляет шаг в инструмент, где всё должно решаться одним кликом. Бесплатные инструменты живут за счёт скорости.
- **API-ключ на странице** становится публичным, как только страница загрузилась. Скрипт его просто скопирует.
- **Проверка `Origin` или `Referer`** не даёт другим сайтам вызывать твой API со своих страниц, потому что браузеры ставят эти заголовки сами. Скрипт подставит в них что угодно. Делать это стоит, но этого мало.
- **Лимиты по IP** помогают, но скраперы ходят через резидентные прокси. В [сбое, о котором я писал](/blogs/nextjs-dynamic-routes-503-scraper-coolify), 3 651 запрос пришёл с 3 144 разных IP.

Токен Turnstile можно получить только из настоящего браузера, который проходит проверки Cloudflare. Каждый токен срабатывает один раз и истекает через пять минут, так что скопированный токен скрипту не поможет.

## Шаг 1: создай виджет и ключи

В панели Cloudflare открой Turnstile и добавь виджет:

- **Хостнеймы:** твои боевые домены, например `example.com` и `www.example.com`. `localhost` добавляй, только если хочешь, чтобы настоящая проверка работала и в разработке.
- **Режим виджета:** Invisible.

Ты получишь два ключа:

| Ключ | Где хранится | Зачем нужен |
| --- | --- | --- |
| Site key | В клиентском бандле, публичный | Идентифицирует твой виджет, когда браузер просит у Cloudflare токен |
| Secret key | Только на сервере | Позволяет серверу спросить у Cloudflare, настоящий ли токен |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

Для локальной работы без `localhost` в виджете у Cloudflare есть тестовые ключи. Site key `1x00000000000000000000BB` с секретом `1x0000000000000000000000000000000AA` в невидимом режиме всегда проходит. В ответе приходит хостнейм `example.com`.

## Шаг 2: получи токен в браузере

Один раз загрузи скрипт Cloudflare, отрисуй невидимый виджет за пределами экрана и резолви промис токеном. Используй `left: -10000px`, а не `display: none`, чтобы iframe с проверкой мог работать.

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

Теперь обёртка над `fetch`, которая добавляет заголовок:

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

Бери новый токен на каждый запрос. Токен, который уже проверяли, второй раз не пройдёт.

Если проверка не может выполниться, запрос уходит без токена, и решает сервер. Так клиент остаётся простым, а решение принимается в одном месте.

## Шаг 3: проверяй на сервере, до любой платной работы

Защита запускается первой в каждом защищённом route handler. Она возвращает либо готовый ответ, либо уровень доступа.

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`, `isSignedIn` и `enforceIpRateLimits` это твои собственные хелперы. Мои читают `cf-connecting-ip` или `x-forwarded-for`, вызывают `getSession` из Better Auth с заголовками запроса и считают запросы в Redis.

Route handler сначала вызывает защиту:

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

Несколько решений, которые стоит пояснить:

- **Проверка хостнейма.** Твой site key публичный. Кто-то может поставить его на свою страницу и получать там валидные токены. Cloudflare сообщает хостнейм, на котором создан каждый токен, поэтому сервер отклоняет токены откуда угодно ещё.
- **Вошедшие пользователи пропускают проверку.** Они уже известны, а десктопное приложение вызывает те же роуты с bearer-токеном и без браузера. Поиск сессии выполняется, только когда токен не прошёл, так что незалогиненный трафик за него не платит.
- **Нет секрета, нет проверки.** Локальные окружения и превью-деплои без ключей продолжают работать. В проде секрет обязателен.
- **Бюджет на дорогой запасной вариант.** Мой инструмент для YouTube переключается на платного провайдера, когда основной не справился. Незалогиненные посетители делят дневной бюджет на это в Redis (80 в день), поэтому даже проверенный трафик не сожжёт весь тариф.

## Шаг 4: проси войти вместо капчи

Некоторые настоящие люди не проходят невидимую проверку: строгие блокировщики рекламы, приватный DNS, старые браузеры. Обычно в таком случае показывают капчу. Но раз вошедшие пользователи проверку пропускают, окно входа работает лучше, и в придачу ты получаешь зарегистрированного пользователя.

На клиенте смотрим на тело ответа 403 и запускаем событие браузера:

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

Небольшой компонент, подключённый один раз в layout, слушает это событие и открывает уже существующее окно входа. После входа пользователь нажимает кнопку ещё раз, и запрос проходит по сессии.

## Баг деплоя: site key не попал в бандл

После первого деплоя каждое скачивание у незалогиненных получало 403. На сервере секрет был. А в клиентском бандле не оказалось site key, поэтому клиент ни разу не запросил токен, и сервер отклонял каждый запрос без него.

Переменные `NEXT_PUBLIC_*` вписываются в JavaScript на этапе **сборки**. При сборке в Docker переменная доходит до `next build`, только если Dockerfile её объявляет:

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

В Coolify на этой переменной ещё нужно включить галочку «Build Variable». Секрет остаётся runtime-переменной и никогда не попадает в образ.

Чтобы проверить деплой, поищи ключ в собранном JavaScript:

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

Если ничего не нашлось, сборка ключ не получила.

![Схема: site key это переменная сборки. Coolify передаёт его как аргумент сборки Docker, ARG в Dockerfile отдаёт его в next build, и он записывается в браузерный JavaScript. Без строки ARG сборка его не видит, браузер не отправляет токен, и каждый запрос незалогиненного посетителя отклоняется. Secret key это runtime-переменная, которую читает только API-роут, когда вызывает siteverify.](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## Как это тестировать

| Тест | Ожидаемый результат |
| --- | --- |
| `curl -X POST https://example.com/api/youtube-video` без токена | `403 bot_check_failed` |
| Тот же запрос с заголовком `Origin: https://other-site.com` | `403 cross_site` |
| Обычный браузер, без входа, на странице инструмента | Скачивание работает, ничего не видно |
| Браузер с заблокированным скриптом Turnstile | Появляется окно входа |
| Вошедший пользователь | Работает без токена |
| Лог доступа в проде после деплоя | Ответы 200 для реальных пользователей на Windows, Android и iPhone |

Две ошибки, с которыми ты, скорее всего, столкнёшься:

- **110200, домен не авторизован.** Хостнейма страницы нет в виджете. Часто бывает на `localhost`. Добавь его в виджет или возьми тестовые ключи.
- **600010, обнаружена автоматизация.** Playwright, Puppeteer и другие управляемые браузеры обычно не проходят. В этом и смысл, поэтому проверяй счастливый сценарий в обычном браузере и смотри логи прода, а не гоняй автотест.

## Добавляет ли это задержку?

Немного, в основном до отправки запроса. Это типичные цифры, на каждом устройстве я их не замерял.

| Шаг | Когда | Типичная цена |
| --- | --- | --- |
| Загрузка скрипта Cloudflare | Первый запрос на странице | 100–300 мс |
| Фоновая проверка, которая создаёт токен | Каждый запрос | Около 0,3–1,5 с, на слабых телефонах дольше |
| Сервер вызывает siteverify | Каждый запрос без входа | Около 50–150 мс |

Рядом со скачиванием, которое идёт от 5 до 60 секунд, это почти незаметно. Плохой случай, когда проверка у посетителя вообще не завершается: раньше клиент ждал таймаут в 15 секунд, прежде чем отправить запрос без токена. Одного такого я увидел в логах: запрос на 12,6 секунды, после которого показали окно входа.

Я сделал два изменения, чтобы спрятать задержку.

**1. Запускать проверку в момент вставки ссылки.** Посетитель вставляет ссылку, смотрит на неё и только потом жмёт кнопку. Эта пауза обычно длиннее самой проверки. Один слушатель на документе запускает проверку, как только поддерживаемая ссылка на видео попадает в любое поле ввода, так что отдельный код на страницах инструментов не нужен:

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

Переименуй функцию из шага 2 в `createBotCheckToken` и поставь перед ней небольшой кэш. Токен хранится как промис, поэтому клик, пришедший, пока проверка ещё идёт, дожидается её, а не запускает вторую:

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

Здесь важны три детали:

- **Токены одноразовые,** поэтому кэш очищается в момент, когда запрос забирает токен.
- **Неудавшийся префетч возвращается как есть.** Повторный запуск той же проверки по клику только удвоил бы ожидание для заблокированного посетителя.
- **Загрузка скрипта Cloudflare тоже переехала на момент вставки,** поэтому отдельный тег `preconnect` мне не понадобился. Если в твоём инструменте нет поля ввода, за которым можно следить, проще добавить `<link rel="preconnect" href="https://challenges.cloudflare.com">` на страницы инструментов.

**2. Сократить таймаут с 15 до 8 секунд.** Обычная проверка заканчивается меньше чем за 2 секунды даже на слабых телефонах. Если за 8 она не завершилась, то почти наверняка уже не завершится, и посетителю лучше увидеть окно входа.

## Политика конфиденциальности

Условия Cloudflare требуют, чтобы сайты с невидимым режимом сообщали об этом посетителям. Добавь Turnstile в список сторонних сервисов в политике конфиденциальности и поставь ссылки на [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/) и [политику конфиденциальности Cloudflare](https://www.cloudflare.com/privacypolicy/).

## Что это не останавливает

- **Человека, который вручную управляет настоящим браузером.** Он проходит проверку. Лимиты по IP и бюджет на запасной вариант ограничивают, сколько может израсходовать один человек.
- **Злоупотребления со стороны вошедших пользователей.** Они пропускают проверку, поэтому держи лимиты на пользователя для дорогих операций.
- **Скрапинг страниц.** Turnstile защищает API-роуты. Страницам с контентом нужен кэш, чтобы оставаться дешёвыми, и [именно он починил мой сбой](/blogs/nextjs-dynamic-routes-503-scraper-coolify).

## Частые вопросы

### Cloudflare Turnstile бесплатный?
Да, есть бесплатный тариф, который покрывает невидимый режим. Чтобы пользоваться Turnstile, сайт не обязан сидеть за прокси или DNS Cloudflare.

### Видят ли посетители что-нибудь при невидимом Turnstile?
Нет. Виджет работает за пределами экрана и возвращает токен. Посетитель замечает его, только если проверка не прошла, и тогда мой сайт показывает окно входа вместо головоломки.

### Может ли кто-то использовать мой site key на своём сайте?
Виджет он отрисовать сможет, но siteverify возвращает хостнейм, на котором создан каждый токен. Если сервер принимает только твои хостнеймы, такие токены будут отклонены.

### Почему после деплоя Turnstile каждый запрос получает 403?
Скорее всего, site key не попал в клиентский бандл. Переменные `NEXT_PUBLIC_*` задаются на этапе сборки, поэтому для Docker-сборки нужен `ARG` для ключа, а в панели хостинга его нужно передавать как переменную сборки.

### Почему Turnstile не работает на localhost?
Виджет выдаёт токены только для хостнеймов, которые ты добавил. Добавь `localhost` в виджет или используй в разработке тестовые ключи Cloudflare. Ошибка 110200 означает, что домен не авторизован.

### Сколько действует токен Turnstile?
Пять минут, и проверить его можно только один раз. Для каждого защищённого запроса бери новый токен.

## Что дальше

- Как держать страницы с контентом дешёвыми под трафиком скраперов: [Как скрапер положил моё приложение на Next.js в Coolify](/blogs/nextjs-dynamic-routes-503-scraper-coolify).
- Почему бесплатные инструменты стоит защищать: [Зачем делать бесплатные инструменты, даже если они не конвертят](/blogs/why-build-free-tools-even-if-they-dont-convert).
- Безопасные деплои для того же приложения: [Healthcheck для Next.js в Coolify](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Когда бесплатные инструменты защищены, [Rankizz](rankizz:inline-guide-tracking) поможет отследить, ранжируются ли их страницы в Google и цитирует ли их ИИ-поиск.
