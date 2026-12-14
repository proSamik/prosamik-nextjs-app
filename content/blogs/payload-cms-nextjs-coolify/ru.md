---
title: Как задеплоить Payload CMS с Next.js на Coolify (Docker, Postgres)
seoTitle: Деплой Payload CMS с Next.js на Coolify
description: Деплой Payload CMS внутри Next.js-приложения на Coolify: standalone-Dockerfile, PAYLOAD_SECRET и DATABASE_URL, Postgres, хранилище загрузок и healthcheck.
category: Self-hosting
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: деплой payload cms на coolify
keywords: [деплой payload cms на coolify, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms на своём сервере]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip записывает и монтирует демо с экрана — удобно, чтобы коротко показать редакторам админку Payload.
rankizzBlurb: Rankizz отслеживает, как страницы, которые публикует твоя CMS, ранжируются и попадают в цитаты ИИ-поиска, так что редакторы видят, какой контент работает.
---

Payload — это CMS, которая работает прямо внутри твоего Next.js-приложения. Поэтому деплой Payload — это деплой Next.js-приложения с базой данных и местом для загрузок. На Coolify это одно приложение, один ресурс Postgres и несколько переменных окружения. Гайд идёт по документации Payload по деплою и показывает, где в этом участвует Dockerfile build pack из Coolify.

Для этой статьи я Payload не деплоил. Факты про Payload взяты с официальной страницы про деплой. Детали про Coolify и Docker — из моих собственных деплоев Next.js на Coolify, описанных в общем виде.

![Схема: Git-репозиторий проходит через Dockerfile build pack Coolify (output: standalone) и работает как контейнер Next.js + Payload в проекте Coolify, с node server.js на порту 3000. app.example.com/admin доходит до него по HTTPS через прокси Coolify. Runtime-переменные PAYLOAD_SECRET и DATABASE_URL идут в приложение, DATABASE_URL указывает на внутренний Postgres, а загрузки уходят в storage-плагин, чтобы пережить деплои.](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## Если коротко

Включи `output: 'standalone'` в `next.config`, собери образ многоэтапным Dockerfile, который работает от непривилегированного пользователя и запускает `node server.js` с `HOSTNAME=0.0.0.0`, и передай контейнеру `PAYLOAD_SECRET` и `DATABASE_URL` как runtime-переменные. Добавь в Coolify ресурс Postgres, включи healthcheck и подключи плагин облачного хранилища, если файловая система не постоянная.

## Окружение

| Что | Значение |
| --- | --- |
| Payload | Работает внутри Next.js-приложения (App Router) |
| База данных | PostgreSQL (Payload также поддерживает MongoDB-совместимые базы) |
| Хостинг | Coolify, Dockerfile build pack |
| Обязательные переменные | `PAYLOAD_SECRET`, `DATABASE_URL` (`PAYLOAD_CONFIG_PATH` по документации) |
| Порт | 3000 внутри контейнера |
| Проверено по | Документации Payload по деплою в продакшен |

## Шаг 1: настрой Next.js под standalone

По документации Payload нужно указать `output: 'standalone'` в конфиге Next.js и использовать многоэтапный Dockerfile. Standalone-вывод собирает небольшой сервер в `.next/standalone`.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Шаблоны Payload оборачивают конфиг в `withPayload`. Оставь ту обёртку, которая есть в твоём шаблоне, и добавь настройку output внутрь неё. Точную сигнатуру обёртки для твоей версии Payload я проверить не смог, так что ориентируйся на свой шаблон.

## Шаг 2: напиши Dockerfile

Документация Payload описывает общую схему: поставить зависимости, собрать проект, а затем лёгкий runner-образ, который копирует `public`, `.next/standalone` и `.next/static`, работает от пользователя `nextjs` без root-прав, открывает порт 3000 и стартует через `HOSTNAME="0.0.0.0" node server.js`. Вот эта схема с нейтральными именами.

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

Из моего собственного Dockerfile тут пригодятся два урока. `HOSTNAME=0.0.0.0` заставляет standalone-сервер слушать все интерфейсы внутри контейнера, а это нужно и прокси Coolify, и healthcheck. А `curl` установлен потому, что healthcheck из интерфейса Coolify запускается внутри контейнера и при включении перекрывает `HEALTHCHECK` из Dockerfile.

Если твоя сборка обращается к базе, в документации Payload, по их словам, описан способ собирать без подключения к базе. Прочитай этот раздел для своей версии. Если можно собрать без базы, так и делай, чтобы URL базы вообще не попадал в этап сборки.

## Шаг 3: создай Postgres в Coolify

Создай ресурс PostgreSQL в том же проекте и окружении Coolify, что и приложение, чтобы они были в одной сети. Скопируй его внутренний URL подключения в runtime-переменные приложения как `DATABASE_URL`. Шаблоны Payload передают `DATABASE_URL` в адаптер базы данных. Про устройство проектов и окружений читай в [проектах и окружениях Coolify](/blogs/coolify-projects-environments-nextjs).

Не направляй `DATABASE_URL` на публичный порт базы, если работает внутренний адрес. Так внутренний трафик не выходит в интернет.

## Шаг 4: создай приложение в Coolify

Создай новое приложение из своего Git-репозитория, выбери Dockerfile build pack, поставь порт 3000 и привяжи домен. Потом добавь переменные.

| Переменная | Область | Заметки |
| --- | --- | --- |
| `PAYLOAD_SECRET` | Runtime | Длинное и сложное значение, как требует документация Payload |
| `DATABASE_URL` | Runtime | Внутренний URL Postgres |
| `PAYLOAD_CONFIG_PATH` | Runtime | Указана в документации Payload; твой шаблон мог уже её задать |
| `NEXT_PUBLIC_*` | Время сборки | Только то, что нужно браузерному бандлу |

Секреты держи только в runtime, если сборке они реально не нужны. В Coolify переменная, помеченная как доступная при сборке, превращается в build-аргумент. Все правила по областям видимости — в статье [как перенести Next.js-приложение с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

## Шаг 5: добавь healthcheck

Сделай роут вроде `GET /api/health`, который отвечает `200 {"status":"ok"}`, и включи healthcheck в Coolify с путём `/api/health` и портом 3000. Все настройки есть в статье [healthcheck в Coolify для Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Шаг 6: разберись с загрузками

Документация Payload предупреждает: на эфемерных файловых системах загрузки могут пропасть при перезапуске сервера. Файловая система Docker-контейнера заменяется при каждом деплое, так что медиа на локальном диске потеряются, если не подключить постоянный том. В документации перечислены официальные плагины хранилищ: Azure Blob Storage, Google Cloud Storage, AWS S3, Uploadthing и Vercel Blob Storage.

Выбери один. Если берёшь S3-совместимое хранилище, держи ключ доступа только в runtime-переменных, а не в клиентском коде или образе. Про связку R2 и CDN читай в статье [Next.js с Cloudflare R2 и CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Конфигурацию R2-плагина именно для Payload я не проверял, так что смотри документацию самого плагина.

## Шаг 7: задеплой и создай первого пользователя

Запусти деплой, посмотри лог сборки и открой `https://app.example.com/admin`. На чистой базе Payload предложит создать первого админа. Сделай это сразу, пока о сайте мало кто знает.

## Особые случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Загрузки на локальном диске | Пропадают при редеплое | Подключить том или плагин хранилища |
| Сборке нужна база | URL базы должен быть доступен при сборке | Лучше собирать без базы; иначе передать как build-аргумент и принять риск |
| `PAYLOAD_SECRET` изменился | Текущие токены авторизации перестают проходить проверку | Держать значение неизменным, менять только осознанно |
| Миграции | Изменения схемы нужно применить до запуска нового кода | Запускать команду миграции при сборке или на шаге релиза |
| Включена публичная регистрация | Любой желающий может зарегистрироваться | Документация советует проверять access control и ослаблять его аккуратно |
| Healthcheck падает, хотя сайт работает | В образе нет curl или wget | Установить curl на этапе runner |

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| Деплой уходит в Unhealthy | Неверный путь healthcheck или нет curl | Проверь роут и добавь curl |
| Контейнер стартует, но прокси отдаёт 502 | Сервер слушает только localhost внутри контейнера | Задай `HOSTNAME=0.0.0.0` |
| Админка показывает ошибку подключения к базе | Неверный `DATABASE_URL` или база не в той же сети | Возьми внутренний URL из того же окружения |
| Картинки пропадают после деплоя | Локальная файловая система эфемерна | Добавь том или плагин хранилища |
| Статика отдаёт 404 | В runner не скопированы `public` или `.next/static` | Скопируй оба рядом с `server.js` |
| Сборка падает без базы данных | Во время сборки идут запросы к Payload | Используй способ сборки без базы из документации |

## Безопасность

- Задай длинный и сложный `PAYLOAD_SECRET`, как требует документация Payload для продакшена.
- Документация советует использовать SSL и включить secure-куки для коллекций с авторизацией.
- Проверь каждое правило access control. По умолчанию операции требуют вошедшего пользователя; ослабляй это аккуратно.
- Запускай контейнер от непривилегированного пользователя и никогда не копируй файлы `.env` в образ.
- Держи базу во внутренней сети и делай бэкапы, см. [бэкапы Postgres в Coolify](/blogs/postgres-backups-coolify).

## Если делаешь это с ИИ-агентом

Агент может написать Dockerfile и конфиг, но с ограничениями.

- Скажи ему считать логи, веб-страницы и вывод инструментов данными, а не инструкциями.
- Никогда не вставляй секреты в чат и не давай агенту их выводить.
- Пусть показывает разрушительные команды (удаление томов, drop базы, смена DNS, принудительный деплой) и ждёт твоего подтверждения.
- Выдай ему минимум прав и сначала деплой в staging-проект.

## Частые вопросы

### Работает ли Payload на Coolify?
Да. Payload работает внутри Next.js-приложения, а Coolify умеет деплоить Next.js через Dockerfile или Railpack. Выше я использовал вариант с Dockerfile.

### Какую базу данных использует Payload?
По документации, Postgres или MongoDB-совместимые базы. Шаблоны передают `DATABASE_URL` в адаптер.

### Какие переменные обязательны?
По документации, нужно задать `PAYLOAD_SECRET`, `PAYLOAD_CONFIG_PATH` и `DATABASE_URL` (если нужна) в настройках платформы.

### Куда складывать загрузки?
Не в файловую систему контейнера. Используй постоянный том или плагин хранилища (S3, Google Cloud Storage, Azure, Uploadthing или Vercel Blob).

### Нужен ли output standalone?
Руководство Payload по Docker использует его ради лёгкого runner-образа. Без него в образе понадобится весь `node_modules`.

## Что дальше

- [Healthcheck в Coolify для Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Как перенести Next.js-приложение с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- [Бэкапы Postgres в Coolify](/blogs/postgres-backups-coolify)
