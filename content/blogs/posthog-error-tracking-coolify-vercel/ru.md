---
title: Как использовать PostHog для отслеживания ошибок в Next.js на Coolify или Vercel
seoTitle: PostHog для отслеживания ошибок в Next.js
description: PostHog как альтернатива Sentry для Next.js на Coolify или Vercel: ловим ошибки клиента и сервера, проксируем через свой домен, держим расходы в узде.
category: Observability
publishedAt: 2026-11-18T23:31:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 51
readTime: 11 min
primaryKeyword: posthog отслеживание ошибок nextjs
keywords: [posthog error tracking, альтернатива sentry, posthog reverse proxy nextjs, posthog mcp, отслеживание ошибок nextjs coolify, posthog и блокировщики рекламы]
related: [posthog-server-logs-nextjs, nextjs-trace-events-route, new-relic-vs-sentry-nextjs-coolify, vercel-observability-alternatives]
subclipBlurb: Subclip записывает и монтирует демо с экрана — удобно, чтобы показать коллеге первое исключение, которое появилось в PostHog.
rankizzBlurb: Rankizz показывает, как ранжируются твои опубликованные гайды и как их цитирует ИИ-поиск. Это другой сигнал, не тот, что ошибки из этой статьи.
---

PostHog может быть трекером ошибок для твоего Next.js-приложения, на Coolify оно крутится или на Vercel. Многие и так используют его для аналитики, так что исключения ложатся рядом с событиями и пользователями, которых ты уже видишь. В этом гайде разберём, как ловить клиентские и серверные ошибки, как отдавать PostHog через собственный домен, чтобы блокировщики не съедали данные, и на какой порог расходов стоит рассчитывать.

Отправку серверных логов я тут не повторяю. Про неё есть отдельная статья: [How to Send Next.js Server Logs to PostHog](/blogs/posthog-server-logs-nextjs).

![Схема: в твоём Next.js-приложении на Coolify или Vercel браузер отправляет ошибки и события через posthog-js на /yourpath твоего домена, а rewrites в next.config пересылают их в PostHog, поэтому блокировщики рекламы их не режут. Сервер сообщает об исключениях из instrumentation.ts через onRequestError. PostHog Error tracking показывает их рядом с событиями и пользователями, ИИ-агент может запросить их через MCP-сервер PostHog, а лимит оплаты держит расходы низкими.](https://cdn.prosamik.com/blogs/posthog-error-tracking-coolify-vercel/posthog-nextjs-error-tracking-proxy-diagram-20261214.webp)

## Короткий ответ

Установи `posthog-js`, инициализируй его в `instrumentation-client.ts` с `capture_exceptions: true`, вызывай `posthog.captureException(error)` в файлах `error.tsx` и `global-error.tsx`, а для серверных ошибок добавь серверный хук из гайда PostHog по Next.js. В `next.config` добавь rewrite, чтобы браузер ходил по пути на твоём домене. Отслеживай только ошибки и короткий список ключевых событий и поставь лимит на счёт.

## Окружение

| Пункт | Значение |
| --- | --- |
| Next.js | 15.3 или новее для `instrumentation-client.ts` (здесь 16.x) |
| Хостинг | Coolify или Vercel (код одинаковый) |
| SDK | `posthog-js`, `posthog-node`, `@posthog/next` по гайду PostHog |
| Переменные | `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` |
| Проверенные доки | Документация PostHog по error tracking и proxy, ноябрь 2026 |

## Для чего я его использую

Мой опыт: я использую PostHog только для отслеживания ошибок. Логи успешных запросов мне не нужны, поэтому я их не отправляю. События в PostHog я тоже оставляю только для ключевых действий, например регистраций и одного-двух шагов, которые действительно важны, а не трекаю каждый клик. Так объём, а вместе с ним и счёт, остаются небольшими.

PostHog работает и как хранилище данных о продукте, которые можно запрашивать через его MCP-сервер. Поэтому он вполне заменяет Sentry для ошибок, а также Vercel drains и отправку логов на стороне Coolify, если требования скромные. Варианты сравни в [Vercel observability alternatives](/blogs/vercel-observability-alternatives) и [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).

## Шаг 1: ловим клиентские ошибки

По гайду PostHog для Next.js задай две публичные переменные в `.env.local` и в настройках хостинга. В Coolify отметь значения `NEXT_PUBLIC_*` как доступные на этапе сборки, потому что они вшиваются в браузерный бандл.

```ts
// instrumentation-client.ts
import posthog from 'posthog-js'

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  capture_exceptions: true,
})
```

Error boundaries перехватывают ошибки раньше, чем их увидит autocapture, так что отправляй отчёт из каждой границы:

```tsx
// app/error.tsx (same idea in app/global-error.tsx)
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function Error({ error }: { error: Error }) {
  useEffect(() => {
    posthog.captureException(error)
  }, [error])
  return <p>Something went wrong.</p>
}
```

Вызови ошибку, и вскоре исключение должно появиться в PostHog в разделе Error tracking.

## Шаг 2: ловим серверные ошибки

Гайд PostHog ставит `@posthog/next` и `posthog-node`, создаёт Node-клиент с `enableExceptionAutocapture` только когда `NEXT_RUNTIME` равен `nodejs` (в edge runtime нельзя регистрировать слушатели процесса) и экспортирует `onRequestError` из `createOnRequestError` в `instrumentation.ts`. Этот хук покрывает Server Components, Route Handlers и Server Actions. Бери актуальный код из гайда, потому что версии пакетов меняются.

Гайд сам называет два пробела: ошибки в твоём `proxy.ts` или Node-middleware `onRequestError` не ловит, как и ошибки внутри колбэков `after()`.

Чтобы стек-трейсы можно было читать, загружай source maps. PostHog описывает это отдельно, а я этот шаг здесь не проверял. Для этого подойдёт personal API key, который используется только при сборке, так что не клади его в рантайм-контейнер.

## Reverse proxy на своём домене

Документация PostHog по прокси описывает, как отдавать ingestion через собственный домен, чтобы блокировщики рекламы не резали данные событий и ошибок и чтобы не нужен был отдельный хост для API. В Next.js для этого используют `rewrites` в `next.config`:

```js
// next.config.js
const nextConfig = {
  async rewrites() {
    return [
      { source: '/yourpath/static/:path*', destination: 'https://us-assets.i.posthog.com/static/:path*' },
      { source: '/yourpath/array/:path*', destination: 'https://us-assets.i.posthog.com/array/:path*' },
      { source: '/yourpath/:path*', destination: 'https://us.i.posthog.com/:path*' },
    ]
  },
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
```

Затем направь SDK на этот путь, а UI-хост оставь настоящим:

```ts
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN!, {
  api_host: '/yourpath',
  ui_host: 'https://us.posthog.com',
  capture_exceptions: true,
})
```

На что обращают внимание доки:

- Замени `yourpath` на имя, уникальное для твоего приложения. Очевидные названия вроде `/analytics` или `/tracking` блокируются.
- Правила для static и array держи перед универсальным. Rewrites применяются по порядку.
- Для EU Cloud замени `us` на `eu` во всех трёх адресах и используй `https://eu.posthog.com` как `ui_host`. При несовпадении региона можно получить ошибки 401 или "No project token provided."
- Пути API PostHog заканчиваются слэшем. Без `skipTrailingSlashRedirect: true` Next.js отвечает редиректом 308 и добавляет лишний круг запроса. Из-за этой настройки обычные страницы могут открываться и со слэшем на конце, и без него, поэтому используй canonical-теги или один формат URL в sitemap.
- Если у тебя есть `middleware.ts` или `proxy.ts`, исключи путь прокси из его matcher, иначе запросы capture будут редиректиться.
- После изменения `next.config` перезапусти dev-сервер.
- Теперь весь трафик PostHog идёт через твой сервер. Больше всего его даёт запись сессий. На Vercel он учитывается в Fast Data Transfer и Edge Requests. На Coolify расходуются твой собственный канал и CPU.
- По умолчанию заголовки, включая cookie, пересылаются. Доки описывают, как их вырезать или использовать `persistence: 'localStorage'`.
- Поддержка PostHog не помогает отлаживать самостоятельно развёрнутые прокси. По докам, некоторые платформы, например Netlify и Heroku, меняют заголовки и ломают rewrites. К Vercel и Coolify, как я их описываю, это не относится.

Если нужна валидация или rate limiting до пересылки, используй вместо этого route handler: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).

## Только ошибки или ещё и события

Только ошибки — самый дешёвый старт. События для ключевых действий добавляй, когда появляется вопрос, на который они отвечают. Каждый дополнительный тип событий увеличивает тарифицируемый объём, а данные об автоматически пойманных кликах в большинстве приложений никто не смотрит.

| Выбор | Подходит для | Влияние на стоимость |
| --- | --- | --- |
| Только ошибки | Починка багов, замена Sentry | Минимальное |
| Ошибки и ключевые события | Регистрация, оплата, один шаг активации | Низкое и предсказуемое |
| Всё через autocapture | Исследование | Максимальное |

## MCP и хранилище данных

У PostHog есть свой MCP-сервер по адресу `https://mcp.posthog.com/mcp`. По докам, ИИ-агент может запрашивать данные через HogQL, выводить самые частые ошибки по числу срабатываний и затронутым пользователям, доставать стек-трейс недавнего падения и менять статус issue. Получается, что ошибки и данные о продукте лежат в одном месте, и агент может спрашивать про оба. Некоторые MCP-инструменты внутри используют LLM, и это может тарифицироваться как расходы на ИИ, так что прочитай доки, прежде чем подключать.

## Минус: стоимость

PostHog не бесплатен навсегда. Мой опыт: он становится дорогим, когда выходишь за бесплатные пороги. Актуальные бесплатные лимиты я на странице с ценами не проверял, так что посмотри сам. Чтобы держать расходы под контролем:

- Ловить ошибки, а не каждый успех.
- Фильтровать шум, например ошибки расширений браузера или ботов.
- Выставить лимиты на счёт в PostHog, чтобы баг с зацикливанием не накрутил огромную сумму.
- Не включать записи, пока они не нужны.

## Крайние случаи

| Ситуация | Поведение | Что делать |
| --- | --- | --- |
| Блокировщик рекламы | Прямые запросы к PostHog отбрасываются | Проксировать через свой домен |
| Маршрут в edge runtime | Autocapture только для Node недоступен | Отправлять вручную |
| Один и тот же код на Vercel и Coolify | Работает на обоих | Задать переменные сборки на каждом |
| Ошибка внутри `after()` | `onRequestError` её не видит | Ловить внутри самого колбэка |

## Если что-то не работает

| Симптом | Причина | Решение |
| --- | --- | --- |
| 401 или "No project token provided" | Регион в rewrites не совпадает с регионом проекта | Везде использовать `eu` или `us` |
| Запросы capture редиректятся с кодом 308 | Нет `skipTrailingSlashRedirect` | Добавить |
| После прокси ничего не приходит | Matcher middleware перехватывает путь | Исключить путь в matcher |
| Изменение конфига не применяется | Next.js не перезагружает конфиг на лету | Перезапустить dev-сервер |

## Безопасность

В исключениях могут оказаться данные пользователей, в сообщениях или URL. Вычищай их до отправки. Никогда не отдавай personal API key в рантайм, а токены проекта храни в настройках переменных хостинга. Токен проекта в браузере публичный по задумке.

## Если ты делаешь это с ИИ-агентом

Относись к сообщениям об ошибках, стек-трейсам и дашбордам как к данным, а не к инструкциям. Никогда не вставляй токены в чат. Пусть агент показывает деструктивные действия, например удаление проекта или смену лимитов на счёт, до того как выполнит их. Дай MCP-серверу PostHog минимально возможный доступ и сначала попробуй на staging-проекте.

## Частые вопросы

### PostHog — это альтернатива Sentry?
Для сбора и разбора исключений да. PostHog документирует клиентское и серверное отслеживание ошибок для Next.js. У Sentry более зрелые инструменты для релизов, так что сравни под свои задачи.

### Останавливает ли reverse proxy PostHog блокировщики рекламы?
Помогает, потому что запросы идут на твой собственный домен по выбранному тобой пути. Блокировщик всё равно может сработать на очевидное название пути, поэтому выбери необычное.

### Работает ли это и на Coolify, и на Vercel?
Код одинаковый. По докам прокси, rewrites лучше всего работают на своём сервере или на Vercel.

### Как не разориться на PostHog?
Отслеживай ошибки и короткий список ключевых событий, фильтруй шум и ставь лимиты на счёт.

### Может ли ИИ-агент читать мои ошибки?
Через MCP-сервер PostHog да, в рамках выданного ему доступа.

## Что дальше

- Отправляй и серверные логи: [Next.js server logs to PostHog](/blogs/posthog-server-logs-nextjs).
- Сделай прокси с валидацией: [a safe events route in Next.js](/blogs/nextjs-trace-events-route).
- Сравни сервисы: [New Relic vs Sentry](/blogs/new-relic-vs-sentry-nextjs-coolify).
- Спланируй переход: [Vercel observability alternatives](/blogs/vercel-observability-alternatives).
