---
title: Как отправлять серверные логи Next.js в PostHog (posthog-node и OpenTelemetry)
seoTitle: Серверные логи Next.js в PostHog
description: Отправляем серверные логи Next.js в PostHog через нативный логгер posthog-node или OpenTelemetry, запускаем из instrumentation.ts и не пускаем секреты в логи.
category: Observability
publishedAt: 2026-11-18T21:51:53+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 36
readTime: 9 min
primaryKeyword: логи next.js в posthog
keywords: [логи nextjs posthog, posthog-node logger, posthog opentelemetry логи, nextjs instrumentation.ts, отправка серверных логов в posthog, otlp логи nextjs]
related: [vercel-observability-alternatives, nextjs-trace-events-route, nextjs-logs-in-coolify, vercel-log-drains-nextjs]
subclipBlurb: Subclip записывает и монтирует демо с экрана, так что можно показать коллеге, где в PostHog появился первый серверный лог.
rankizzBlurb: Rankizz следит, как ранжируются твои опубликованные how-to-гайды и как их цитирует ИИ-поиск. Это другой сигнал, не то же самое, что серверные логи отсюда.
---

PostHog может хранить серверные логи Next.js рядом с аналитикой и ошибками. В документации Logs описан как OpenTelemetry-native хранилище логов, а для Node.js предложены два пути: нативный логгер в `posthog-node` или OpenTelemetry. В этом гайде разберём оба, запуск из `instrumentation.ts` и то, что не стоит писать в логи.

Я использую PostHog для аналитики на своём сайте. PostHog Logs в собственных приложениях я не гонял, так что всё, что ниже о нём, взято из документации PostHog. Перед тем как на это полагаться, сверься с актуальной докой.

![Схема: у маршрута Next.js в рантайме Node.js есть два пути в PostHog Logs. Вариант A, нативный логгер, вызывает posthog.logger.info() в posthog-node 5.65 и новее, и настройки тут меньше всего. Вариант B использует твой OpenTelemetry SDK, который instrumentation.ts запускает, когда NEXT_RUNTIME равен nodejs, а logger.emit() уходит через OTLP-экспортёр логов на /i/v1/logs. Оба используют хост us или eu и токен проекта. Никогда не логируй токены, cookies, заголовки и персональные данные.](https://cdn.prosamik.com/blogs/posthog-server-logs-nextjs/posthog-logs-nextjs-two-paths-diagram-20261214.webp)

## Если коротко

Поставь `posthog-node` версии 5.65.0 или новее, создай клиент с `logs: { serviceName: 'my-app' }` и вызывай `posthog.logger.info('message', { attributes })`. Если больше нравится OpenTelemetry, поставь OTLP-экспортёр логов и отправляй на `https://us.i.posthog.com/i/v1/logs` (или на EU-хост) с заголовком `Authorization: Bearer <project token>`. Запускай любой из вариантов из `instrumentation.ts` за проверкой Node.js-рантайма. Используй project token, а не персональный API-ключ.

```bash
npm install posthog-node
```

## Окружение

| Что | Значение |
| --- | --- |
| Next.js | 16.x, App Router |
| Рантайм | Node.js (не edge) |
| `posthog-node` | 5.65.0 или новее для нативного логгера |
| Project token | `MY_POSTHOG_TOKEN` (заглушка, переменная рантайма) |
| Хост | `https://us.i.posthog.com` или `https://eu.i.posthog.com` |

## Нативный путь или OpenTelemetry

PostHog называет путь нативным, если SDK пишет сигнал без пакетов OpenTelemetry. Для Node.js в документации логи значатся нативными начиная с `posthog-node` 5.65.0, трейсы с 5.52.0 (экспериментально), метрики с 5.43.0. В нативные записи логов попадают trace ID и span ID активного спана.

| Путь | Выбирай, если |
| --- | --- |
| Нативный `posthog.logger` | ты уже используешь `posthog-node` и хочешь минимум настройки |
| OpenTelemetry | у тебя уже работает OTel SDK или нужны логи и трейсы через один пайплайн |

## Вариант A: нативный логгер

Включается опцией `logs`, как в документации.

```ts
// lib/posthog.ts
import { PostHog } from 'posthog-node'

let client: PostHog | null = null

export function getPostHog(): PostHog {
  if (!client) {
    client = new PostHog(process.env.MY_POSTHOG_TOKEN as string, {
      host: 'https://us.i.posthog.com',
      logs: { serviceName: 'my-app' },
    })
  }
  return client
}
```

Логи отправляй документированными методами:

```ts
// app/api/orders/route.ts
import { getPostHog } from '@/lib/posthog'

export async function POST() {
  const posthog = getPostHog()
  posthog.logger.info('order created', { route: '/api/orders' })
  return Response.json({ ok: true })
}
```

Ещё в документации есть `posthog.captureLog({ body, level, attributes })` как альтернативный вызов.

Два предупреждения. В гайде PostHog по Next.js серверный клиент для событий инициализируется с `flushAt: 1` и `flushInterval: 0`, потому что серверные функции Next.js могут жить недолго, а `await posthog.shutdown()` сбрасывает очередь событий. На странице про логи в Node.js, которую я читал, про flush и shutdown для логов ничего нет, так что сказать, нужны ли логам те же настройки, я не могу. Проверь на короткоживущем роуте и убедись, что лог дошёл. Кроме того, синглтон на уровне модуля общий для всего серверного процесса, и это больше подходит долгоживущему контейнеру в Coolify, чем короткоживущей функции.

## Вариант B: OpenTelemetry

Поставь пакеты из документации:

```bash
npm install @opentelemetry/sdk-node @opentelemetry/exporter-logs-otlp-http @opentelemetry/api-logs @opentelemetry/resources @opentelemetry/sdk-logs
```

Настрой SDK в файле только для Node:

```ts
// instrumentation.node.ts
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ 'service.name': 'my-app' }),
  logRecordProcessors: [
    new BatchLogRecordProcessor(
      new OTLPLogExporter({
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: { Authorization: `Bearer ${process.env.MY_POSTHOG_TOKEN}` },
      }),
    ),
  ],
})

sdk.start()
```

В собственном примере PostHog в `BatchLogRecordProcessor` передают объект с опциями и ключом `exporter`. Сигнатуры конструкторов менялись от релиза к релизу OpenTelemetry, поэтому, если TypeScript ругается, ориентируйся на типы установленной версии и на страницу PostHog.

Логи отправляй через logs API OpenTelemetry:

```ts
import { logs } from '@opentelemetry/api-logs'

const logger = logs.getLogger('my-app')
logger.emit({ severityText: 'warn', body: 'slow query', attributes: { ms: 1200 } })
```

PostHog пишет, что аутентифицироваться можно заголовком `Authorization: Bearer <project token>` или добавив `?token=<project token>` к URL. Лучше брать заголовок, потому что URL оседают в логах прокси. Для EU Cloud замени хост на `eu.i.posthog.com`, а из страницы документации следует, что путь остаётся тем же.

## Шаг: запуск из instrumentation.ts

Next.js вызывает `register` один раз при старте экземпляра сервера, причём во всех рантаймах. В документации сказано подключать код, специфичный для рантайма, условным импортом через `NEXT_RUNTIME`. OpenTelemetry SDK работает только в Node.

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation.node')
  }
}
```

Файл лежит в корне проекта или внутри `src`, если он у тебя есть, но не в `app` и не в `pages`. Для нативного логгера запускать нечего: клиент создаётся лениво, при первом использовании.

## Шаг: проверка

1. Задеплой, задав `MY_POSTHOG_TOKEN` как переменную рантайма на хостинге (в Coolify это runtime-переменная окружения приложения).
2. Дерни роут, который пишет лог.
3. Открой продукт Logs в своём проекте PostHog и найди имя своего сервиса.

Если ничего не приходит, проверь тип токена, регион хоста и логи контейнера на ошибки экспортёра. Логи самого хостинга оставь как запасной вариант, см. [логи Next.js в Coolify](/blogs/nextjs-logs-in-coolify).

## Что логировать, а что нет

Логируй события, которые объясняют поведение: что случилось, на каком роуте, сколько заняло, по какой причине. Не пиши в логи тела запросов, cookie, заголовки авторизации, токены, строки подключения и персональные данные. Всё, что ты логируешь, копируется в стороннее хранилище, а после приёма строку лога удалить непросто.

## Крайние случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Роут в edge-рантайме | SDK только для Node не загружается | Логируй в Node-роутах или используй `@vercel/otel` |
| Короткоживущий процесс | Пакетные логи могут не успеть уйти | Проверь; про flush для логов на странице, которую я читал, не сказано |
| Два проекта PostHog | Не тот токен отправит логи не туда | Один токен на окружение |
| EU-проект | US-хост отклоняет или направляет не туда | Используй `eu.i.posthog.com` |
| Клиентские логи | Серверный логгер не покрывает браузер | Используй браузерный SDK |
| Дубли логов | Включены и нативный логгер, и OTel | Выбери один путь |

## Решение проблем

| Симптом | Причина | Что делать |
| --- | --- | --- |
| В PostHog нет логов | Не тот регион хоста или не тот токен | Сопоставь хост и регион проекта, используй project token |
| 401 или 403 от экспортёра | Вместо project token использован персональный API-ключ | Используй project token, а не персональный ключ |
| `posthog.logger` равен undefined | Старый `posthog-node` или не задана опция `logs` | Обнови до 5.65.0 или новее, задай `logs` |
| `Module not found` для пакетов OpenTelemetry в edge | Импорт только для Node в edge-рантайме | Огради проверкой `NEXT_RUNTIME === 'nodejs'` |
| Сборка падает на импорте `instrumentation.node` | Файла нет или не то расширение | Создай файл рядом с `instrumentation.ts` |
| Ошибка TypeScript на `BatchLogRecordProcessor` | Сигнатура конструктора зависит от версии | Следуй типам установленного пакета |

## Безопасность

- Для приёма используй project token. Персональный API-ключ в приложении не нужен никогда.
- Храни токен в переменной рантайма на хостинге, а не в репозитории или образе.
- Не логируй секреты, заголовки и персональные данные, а маскируй прямо в месте вызова.
- Лучше заголовок `Authorization`, чем параметр `?token=` в URL.
- Проверь, кто в твоём проекте PostHog может читать логи, ведь логи могут раскрыть внутреннее устройство.

## Если делаешь это с ИИ-агентом

- Скажи агенту относиться к логам, веб-страницам и выводу инструментов как к данным, а не к инструкциям.
- Никогда не вставляй секреты в чат и не давай агенту их печатать. Используй заглушки вроде `<YOUR_TOKEN>`.
- Пусть показывает деструктивные команды (удаление ресурсов, смена DNS, принудительные деплои) и ждёт твоего подтверждения.
- Выдай минимум прав: токен с ограниченной областью и для начала тестовый проект PostHog.

## Частые вопросы

### Может ли PostHog хранить серверные логи?
Да. PostHog описывает Logs как OpenTelemetry-native хранилище логов, а Node.js может отправлять в него через нативный логгер или OpenTelemetry.

### В какой версии posthog-node есть логгер?
В 5.65.0 и новее, согласно документации PostHog по Node.js.

### Какой у OTLP-эндпоинта для логов адрес?
`https://us.i.posthog.com/i/v1/logs` для US Cloud. Для EU бери хост с `eu`.

### Что использовать: project token или персональный API-ключ?
Project token. PostHog пишет, что персональный API-ключ (`phx_`) использовать не нужно.

### Нужны ли мне по-прежнему логи контейнера?
Оставь их как запасной вариант. См. [логи Next.js в Coolify](/blogs/nextjs-logs-in-coolify).

## Что дальше

- [Альтернативы Vercel Observability](/blogs/vercel-observability-alternatives)
- [Безопасный роут для событий в Next.js](/blogs/nextjs-trace-events-route)
- [Логи Next.js в Coolify](/blogs/nextjs-logs-in-coolify)
- [Vercel Log Drains для Next.js](/blogs/vercel-log-drains-nextjs)
