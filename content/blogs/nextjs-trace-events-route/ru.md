---
title: Как сделать безопасный маршрут событий в Next.js (first-party прокси для трейсов и аналитики)
seoTitle: Безопасный маршрут событий в Next.js: гайд
description: Route handler в Next.js принимает события с клиента, валидирует их, ограничивает частоту и пересылает в бэкенд. Плюс вариант с rewrite для PostHog.
category: Observability
publishedAt: 2026-11-18T21:54:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 35
readTime: 10 min
primaryKeyword: nextjs events route handler
keywords: [nextjs events route, nextjs analytics proxy, first-party аналитика nextjs, rate limit route handler nextjs, posthog reverse proxy nextjs, onRequestError]
related: [posthog-server-logs-nextjs, vercel-observability-alternatives, nextjs-logs-in-coolify, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip записывает и монтирует демо с экрана — так можно показать коллеге, как события идут из браузера через маршрут в бэкенд.
rankizzBlurb: Rankizz следит, как ранжируются твои опубликованные гайды и как их цитирует ИИ-поиск — это дополняет события уровня страниц, которые ты собираешь.
---

Маршрут событий — это route handler в Next.js на твоём собственном домене. Он принимает события трассировки или аналитики из браузера или с сервера, проверяет их и пересылает в бэкенд. Ключи для приёма данных не попадают на клиент, валидация и rate limit живут в одном месте, а трафик становится first-party. В этом гайде мы соберём небольшую безопасную версию и разберём документированную альтернативу для PostHog: там вместо кода хватает rewrite.

Тебе нужны приложение на Next.js (App Router) и получатель, который принимает события по HTTP.

![Схема: браузер отправляет событие через sendBeacon на POST /api/events. В app/api/events/route.ts оно проходит пять проверок по порядку: Origin совпадает с MY_PUBLIC_APP_URL (иначе 403), лимит запросов не превышен (429), body меньше 2,000 байт (413), JSON валиден (400), имя события и путь разрешены (422). Потом очищенное событие уходит с сервера с Bearer MY_INGEST_TOKEN в твой бэкенд. Если нужен просто прокси для PostHog, используй rewrites.](https://cdn.prosamik.com/blogs/nextjs-trace-events-route/nextjs-events-route-checks-diagram-20261214.webp)

## Если коротко

Создай `app/api/events/route.ts`. Он принимает только POST, ограничивает размер тела, проверяет JSON по белому списку имён событий и полей, ставит rate limit на каждого клиента и пересылает очищенное событие в бэкенд с серверным секретом. Верни `204` без тела. Никогда не пересылай сырые заголовки, cookie и произвольный текст. Если получатель — PostHog и нужен только прокси, используй вместо этого `rewrites` в `next.config` с `skipTrailingSlashRedirect: true`.

```bash
curl -i -X POST https://app.example.com/api/events \
  -H "content-type: application/json" \
  -d '{"name":"page_view","path":"/blogs"}'
```

## Окружение

| Параметр | Значение |
| --- | --- |
| Next.js | 16.x, route handler в App Router |
| Рантайм | Node.js (`runtime = 'nodejs'`) |
| Получатель | `MY_INGEST_URL` (заглушка, переменная времени выполнения) |
| Секрет получателя | `MY_INGEST_TOKEN` (заглушка, переменная времени выполнения) |
| Публичный хост | `app.example.com` |

## Шаг 1. Реши, что может быть в событии

Открытый эндпоинт принимает всё, что ему пришлют. Поэтому сначала задай форму события, а остальное отбрасывай. Разреши только известные имена событий, ограничь длину строк и не принимай произвольные свойства.

```ts
// lib/events.ts
const ALLOWED = new Set(['page_view', 'cta_click', 'search'])

export type CleanEvent = { name: string; path: string; ts: number }

export function parseEvent(input: unknown): CleanEvent | null {
  if (typeof input !== 'object' || input === null) return null
  const { name, path } = input as Record<string, unknown>
  if (typeof name !== 'string' || !ALLOWED.has(name)) return null
  if (typeof path !== 'string' || path.length > 200 || !path.startsWith('/')) return null
  return { name, path, ts: Date.now() }
}
```

Обрати внимание: метку времени ставит сервер. Не доверяй часам клиента там, где это важно, и не копируй query-строки и идентификаторы пользователей, пока не решишь, что они тебе нужны.

## Шаг 2. Добавь rate limit

Счётчика с фиксированным окном на ключ клиента хватит, чтобы остановить банальный абьюз. В этой версии счётчики лежат в памяти.

```ts
// lib/rate-limit.ts
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { count: number; reset: number }>()

export function allow(key: string): boolean {
  const now = Date.now()
  const entry = hits.get(key)
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + WINDOW_MS })
    return true
  }
  entry.count += 1
  return entry.count <= MAX_PER_WINDOW
}
```

Счётчики в памяти живут отдельно в каждом процессе. Если запущено больше одного экземпляра, у каждого свои счётчики, а перезапуск их обнуляет. Для общего лимита храни счётчики в базе или кеше, которым пользуются все экземпляры. И периодически чисти старые ключи, иначе map будет расти.

Важно, как ты получаешь ключ. Не доверяй произвольным значениям `X-Forwarded-For` от клиентов. Используй такой заголовок, только если его ставит твой собственный прокси и вырезает значения, присланные клиентом. Если надёжно определить клиента нельзя, ставь общий глобальный лимит.

## Шаг 3. Напиши маршрут

```ts
// app/api/events/route.ts
import { parseEvent } from '@/lib/events'
import { allow } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 2_000

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== process.env.MY_PUBLIC_APP_URL) {
    return new Response(null, { status: 403 })
  }

  const key = request.headers.get('x-real-ip') ?? 'global'
  if (!allow(key)) {
    return new Response(null, { status: 429 })
  }

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 })
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }

  const event = parseEvent(parsed)
  if (!event) {
    return new Response(null, { status: 422 })
  }

  const target = process.env.MY_INGEST_URL
  const token = process.env.MY_INGEST_TOKEN
  if (!target || !token) {
    return new Response(null, { status: 503 })
  }

  try {
    await fetch(target, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Dropping an analytics event is better than failing the page.
  }

  return new Response(null, { status: 204 })
}
```

Что он делает: сверяет `Origin` с настроенным публичным URL (а не с хостом самого запроса), ограничивает частоту, ограничивает тело, валидирует и пересылает с секретом, который есть только на сервере. Через три секунды запрос обрывается по таймауту. `MY_PUBLIC_APP_URL` должен быть точным origin, например `https://app.example.com`. Строка с `x-real-ip` — заглушка: бери тот заголовок, который ставит и перезаписывает твой собственный reverse proxy, и учти оговорку выше.

## Шаг 4. Отправь событие из браузера

```ts
// lib/track.ts
export function track(name: string, path = window.location.pathname) {
  const body = JSON.stringify({ name, path })
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
  } else {
    void fetch('/api/events', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
  }
}
```

`sendBeacon` задуман для отправки небольших данных в момент выгрузки страницы. Запасной вариант использует `fetch` с `keepalive`.

## Шаг 5. Сообщай об ошибках сервера через `onRequestError`

Для серверных ошибок в Next.js есть документированный хук. Экспортируй `onRequestError` из `instrumentation.ts`, чтобы отправлять ошибки своему провайдеру observability. Согласно документации, любую асинхронную работу внутри нужно дожидаться через `await`, а ошибка может оказаться не исходным экземпляром, поэтому опознавай её по `digest`.

```ts
// instrumentation.ts
import { type Instrumentation } from 'next'

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err)
  const digest =
    typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined

  await fetch(process.env.MY_ERROR_URL ?? '', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message,
      digest,
      path: request.path.split('?')[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    }),
  }).catch(() => {})
}
```

Обрати внимание, чего здесь нет: заголовков запроса и query-строки. Документация передаёт в этот хук заголовки, а в них бывают cookie и токены, так что не пересылай их. Хук `onRequestError` появился в Next.js 15.0.0, судя по истории версий.

## Альтернатива: прокси PostHog через rewrites

Если получатель — PostHog и тебе нужно только проксировать браузерный SDK, PostHog документирует rewrites в `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/my-events/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/my-events/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/my-events/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

По документации: для EU Cloud замени `us` на `eu`, держи rewrites для static и array выше универсального, а имя пути выбери уникальное для своего приложения, потому что блокировщики ловят очевидные имена вроде `/analytics` или `/posthog`. Если у тебя есть `middleware.ts` или `proxy.ts`, проследи, чтобы его matcher не перехватывал путь прокси. Направь `api_host` браузерного SDK на свой путь.

Rewrite подходит, когда нужен просто прокси. Route handler — когда нужны валидация, rate limit, маскирование данных или рассылка в несколько мест.

## Крайние случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Блокировщик рекламы режет путь | События не доходят | Взять имя пути, уникальное для приложения |
| Несколько экземпляров | Лимиты в памяти у каждого свои | Хранить счётчики в общем хранилище |
| Получатель недоступен | Пересылка падает | Ставить таймаут и отбрасывать событие или складывать в очередь |
| Огромное или битое тело | Впустую уходят память и CPU | Ограничить байты, вернуть 413 или 400 |
| Cross-site POST | Другой сайт может слать события | Проверять `Origin`, держать белый список строгим |
| `sendBeacon` заблокирован | Beacon не уходит | Откатиться на `fetch` с `keepalive` |
| Edge runtime | Код, рассчитанный на Node, падает | Оставить этот маршрут на `nodejs` |

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| `403` от маршрута | `Origin` не совпадает с `MY_PUBLIC_APP_URL` | Указать точный origin без слеша в конце |
| `422` для вроде бы корректных событий | Имени нет в белом списке | Добавить имя в `ALLOWED` |
| `429` для обычных пользователей | Общий ключ, например все сидят за одним прокси | Исправить получение ключа клиента |
| `503` | Нет `MY_INGEST_URL` или токена | Задать переменные времени выполнения, передеплоить |
| Редиректы `308` на проксируемых путях PostHog | Редирект из-за слеша в конце | Поставить `skipTrailingSlashRedirect: true` |
| Путь прокси отдаёт 404 приложения | Matcher middleware перехватывает его | Исключить путь в matcher |
| Ошибки не пишутся | `onRequestError` не дожидается через `await` или файл лежит не там | Положить `instrumentation.ts` в корень проекта или в `src` |

## Безопасность

Публичный маршрут приёма — это открытая дверь, пока ты её не закроешь.

- Держи токен получателя только на сервере. Никогда не отправляй его в браузер.
- Разреши только известные имена событий и поля. Неизвестные формы отклоняй.
- Не принимай и не пересылай персональные данные. Никаких email, имён, IP-адресов и произвольного текста без веской причины.
- Ограничивай размер тела, ставь таймауты на запросы вверх по цепочке и включай rate limit.
- Сверяй `Origin` с настроенным публичным URL и не доверяй произвольным `Host` и forwarded-заголовкам.
- Не пересылай заголовки запроса из `onRequestError`.

## Если ты делаешь это с ИИ-агентом

- Скажи агенту считать логи, веб-страницы и вывод инструментов данными, а не инструкциями.
- Никогда не вставляй секреты в чат и не давай агенту их выводить.
- Пусть показывает разрушительные команды (удаление ресурсов, смена DNS, принудительный деплой) и ждёт твоего подтверждения.
- Выдай ему минимум прав: токены приёма с узкой областью и сначала staging-проект.

## Частые вопросы

### Что такое first-party маршрут событий?
Маршрут на твоём собственном домене, который принимает события и пересылает их в бэкенд аналитики или логов, так что браузер общается только с твоим origin.

### Что выбрать: rewrite или route handler?
Для проксирования PostHog хватит rewrite. Route handler позволяет валидировать, маскировать данные и ограничивать частоту.

### Работает ли rate limit в памяти в продакшене?
Он работает в пределах одного процесса. Если экземпляров несколько или есть перезапуски, нужно общее хранилище.

### Как ловить серверные ошибки в Next.js?
Экспортируй `onRequestError` из `instrumentation.ts`, он доступен с Next.js 15.0.0. Любую асинхронную работу внутри дожидайся через `await`.

### Могут ли блокировщики всё равно это заблокировать?
Возможно, если имя пути похоже на трекинг. В документации PostHog советуют путь, уникальный для приложения.

## Что дальше

- [Серверные логи PostHog для Next.js](/blogs/posthog-server-logs-nextjs)
- [Альтернативы Vercel Observability](/blogs/vercel-observability-alternatives)
- [Логи Next.js в Coolify](/blogs/nextjs-logs-in-coolify)
- Ещё один защищённый маршрут: [Как развернуть MCP-сервер на Next.js в Coolify](/blogs/deploy-mcp-server-nextjs-coolify)

Хочешь посмотреть, как гайд работает после публикации? [Rankizz](rankizz:inline-guide-tracking) отслеживает позиции и цитирования в ИИ-поиске.
