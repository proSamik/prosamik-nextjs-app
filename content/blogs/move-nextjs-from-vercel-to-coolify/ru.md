---
title: Как перенести Next.js-приложение с Vercel на Coolify (Railpack и Dockerfile)
seoTitle: Как перенести Next.js с Vercel на Coolify
description: Переносим Next.js-приложение с Vercel на Coolify через Railpack или Dockerfile: переменные окружения, cron, миграции, healthcheck, standalone и откат.
category: Деплой
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: перенос с vercel на coolify
keywords: [vercel на coolify, перенос nextjs с vercel, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip записывает экран, а ИИ-редактор монтирует дубль. Удобно для короткого обзора деплоя или демо «до и после» твоей миграции.
rankizzBlurb: Rankizz следит, остаётся ли перенесённый сайт в индексе и цитируется ли он в ИИ-поиске, а данные отдаёт через REST API и MCP-сервер.
---

У меня на Coolify работают два Next.js-приложения. Первое — небольшой личный сайт: раньше он деплоился на Vercel, а теперь собирается через Railpack без всякого конфига. Второе — приложение побольше, оно собирается из Dockerfile. В этом гайде покажу оба пути, чтобы ты выбрал тот, что подходит твоему приложению, и не наступил на грабли, на которые наступил я.

Тебе понадобятся инстанс Coolify с подключённым сервером, Git-репозиторий и Next.js-приложение, которое собирается локально. Работы, привязанной именно к хостингу, мало. Основные усилия уходят на замену того, что Vercel делал за тебя молча: cron, хуки сборки, превью и разделение переменных окружения.

![Схема: пять вещей, которые Vercel делал за тебя, и стрелка от каждой к замене в Coolify. crons в vercel.json становятся отдельным Scheduled Task на каждый cron, скрипт vercel-build становится миграциями в сборке Dockerfile или в шаге перед деплоем, область переменных окружения становится NEXT_PUBLIC_* на этапе сборки и секретами только в рантайме, автоматические проверки здоровья и откаты становятся healthcheck на GET /api/health и повторным деплоем прошлого коммита, а preview-деплой на каждый PR становится вторым приложением для staging-ветки. Справа выбор build pack: Railpack для простого Next.js-приложения без настройки с next start или Dockerfile для миграций в сборке, пользователя без root, standalone-вывода и нативных библиотек.](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## Если коротко

Создай в Coolify новое приложение из своего Git-репозитория и выбери build pack. Для обычного Next.js-приложения бери Railpack и деплой без дополнительных файлов. Если нужны нативные библиотеки, миграции в сборке, не-root пользователь или standalone-вывод, бери Dockerfile. В обоих случаях переменные `NEXT_PUBLIC_*` ставь как build-time, секреты держи только в runtime, добавь healthcheck и пересоздай каждый cron из Vercel как Scheduled Task в Coolify.

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## Окружение

| Что | Значение в этом гайде |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 или новее, в пределах `engines` из `package.json` |
| Хостинг | Coolify (self-hosted) с прокси Traefik |
| Build pack | Railpack, Dockerfile (Nixpacks для сравнения) |
| База данных | PostgreSQL отдельным ресурсом Coolify |
| Плейсхолдеры | `app.example.com`, `my-app`, `MY_DB_URL`, `MY_CRON_TOKEN` |

В документации Coolify на момент написания Railpack помечен как Beta, а Nixpacks, Static, Dockerfile и Docker Compose указаны как остальные build pack. Прежде чем на что-то решаться, посмотри актуальное состояние в [документации Coolify](https://coolify.io/docs).

## Что пропадает, когда уходишь с Vercel

Vercel многое делает неявно. В Coolify для каждой такой вещи нужна явная замена.

| На Vercel | На Coolify |
| --- | --- |
| `crons` в `vercel.json` | Один Scheduled Task в Coolify на каждый cron. См. [гайд по cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks). |
| Скрипт `vercel-build` | Не запускается. Миграции делай сам: в сборке Dockerfile или отдельным шагом перед деплоем. |
| Preview-деплои на каждый PR | Автоматически не будет. Создай второе приложение в Coolify под staging-ветку. |
| Observability и log drains | Логи контейнера в Coolify плюс своя аналитика и трекинг ошибок. |
| Разделение переменных окружения | Решаешь ты: build-time для `NEXT_PUBLIC_*`, runtime для секретов. |
| Кеш оптимизации картинок | Лежит на диске твоего сервера. Заложи под него volume. |
| Автоматические проверки здоровья и откаты | Добавь healthcheck. Откат — это передеплой предыдущего коммита или образа. |

Можешь оставить `vercel.json` в репозитории, но запись `crons` в Coolify никогда не сработает. На своём маленьком сайте я оставил `vercel.json` с `"git": {"deploymentEnabled": false}`, чтобы Vercel перестал собирать. Для старого cron-пути теперь есть Scheduled Task в Coolify, который дёргает тот же роут.

## Путь 1: Railpack (без конфига)

Railpack — самый короткий путь. В репозитории моего маленького сайта нет Dockerfile. В `package.json` есть `build: next build`, `start: next start` и поле `engines` со значением `node >=22 <26`.

1. В Coolify создай приложение из своего Git-репозитория.
2. Выбери build pack Railpack.
3. Добавь переменные окружения (следующий раздел).
4. Укажи домен, например `https://app.example.com`, и запусти деплой.

Что должно получиться: в логе деплоя сначала шаг установки, потом `next build`, затем стартует контейнер, и прокси направляет на него твой домен.
На что обратить внимание на этом пути:

- Версия Node, которую выберет Railpack, должна совпадать с `engines`. Несовпадение проявляется ошибками синтаксиса или зависимостей на этапе сборки.
- Railpack читает настройки из переменных окружения вроде `RAILPACK_BUILD_CMD` и `RAILPACK_INSTALL_CMD`. Эти имена я проверил в [документации Railpack](https://railpack.com/config/environment-variables), там же есть `RAILPACK_BUILD_APT_PACKAGES` и `RAILPACK_DEPLOY_APT_PACKAGES` для системных пакетов.
- Если нужен healthcheck, который Coolify запускает через curl, в финальном образе должен быть curl. Об этом написано в гайде по healthcheck: [healthcheck в Coolify для Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

В этом приложении я не использую `output: 'standalone'`. `next start` работает прекрасно и не усложняет настройку. Зато я задаю `outputFileTracingRoot: process.cwd()`, чтобы трассировка была привязана к папке проекта.

## Путь 2: Dockerfile (больше контроля)

Приложение побольше у меня собирается из Dockerfile с `output: 'standalone'`. Вот очищенная версия, названия заменены плейсхолдерами.

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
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

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

Замени `<LTS_VERSION>` на мажорную версию Node, которую поддерживает твоё приложение. У каждого решения в файле есть причина.

**Multi-stage сборка.** Зависимости, сборка и рантайм — отдельные стадии. В стадии runner лежит только standalone-вывод, поэтому в финальном образе нет ни инструментов сборки, ни исходников, ни dev-зависимостей.

**Кеш-маунты BuildKit.** Шаг `npm ci` кеширует `/root/.npm`. Шаг сборки кеширует каталог кеша webpack между сборками на сервере. `sharing=locked` заставляет две одновременные сборки ждать друг друга, а не портить кеш. Кешируется только скомпилированный код.

**Build args и runtime env.** Coolify передаёт переменные с пометкой «Available at Buildtime» как build args. Они существуют в стадии builder и не сохраняются в финальном образе. Значения, нужные браузерному бандлу (`NEXT_PUBLIC_*`), должны быть именно там, потому что Next.js вшивает их при сборке. Чисто серверные секреты должны быть только в runtime: Coolify подставляет их в запущенный контейнер, а как `ARG` я их намеренно не объявляю. Исключение — значение, которое сборке действительно нужно. У меня это URL базы для миграций. Ключ, который только заливает source maps в аналитический сервис, нужен лишь при сборке и никогда не попадает в runtime-контейнер.

**Миграции в сборке.** Coolify не запускает `vercel-build` из Vercel, поэтому я перенёс миграции в шаг сборки. Если миграция падает, падает и деплой, а старый контейнер продолжает отвечать. Это безопаснее, чем запускать новый код на старой схеме. Проверка `test -n "$MY_DB_URL"` сразу валит сборку, если переменной нет.

**Вычищаем `.env*` из standalone.** Последние строки `rm` удаляют все `.env`-файлы из `.next/standalone`, чтобы секреты не оказались в слое образа. `standalone/public` я тоже удаляю, потому что следующая стадия явно копирует `public`.

**Не-root пользователь.** Приложение работает под uid 1001. Если зависимость окажется скомпрометированной, root внутри контейнера она не получит.

**HOSTNAME и PORT.** Standalone-`server.js` читает обе. В документации Next.js `PORT` и `HOSTNAME` описаны как способ их задать, например `PORT=8080 HOSTNAME=0.0.0.0 node server.js`. Без `HOSTNAME=0.0.0.0` сервер может быть недоступен для прокси и healthcheck.

**curl.** Healthcheck из дашборда Coolify запускается внутри контейнера через curl или wget. В slim-образе нет ни того, ни другого, поэтому я ставлю curl.

**HEALTHCHECK.** Проверка на уровне образа использует встроенный в Node `fetch`, так что curl ей не нужен. По документации Coolify, включённый healthcheck из дашборда заменяет `HEALTHCHECK` образа. Подробности — в [гайде по healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Область видимости переменных окружения

Правило простое. Если переменная нужна браузеру, она должна быть доступна при сборке. Если нужна только серверу, держи её только в runtime.

| Тип переменной | Пример | Scope в Coolify |
| --- | --- | --- |
| Публичная, вшивается в клиентский бандл | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (и runtime) |
| Серверный секрет | `MY_AUTH_SECRET`, `MY_CRON_TOKEN` | Только runtime |
| Нужна самой сборке | `MY_DB_URL` (для миграций) | Buildtime, и runtime, если приложение её использует |
| Ключ загрузки только для сборки | ключ загрузки source maps | Только buildtime, никогда runtime |

Не помечай секрет как build-time, если сборка в нём реально не нуждается. В Railpack действует то же правило: `NEXT_PUBLIC_*` ставь как переменные сборки, а секреты как runtime-переменные.

## Подводные камни standalone-вывода

`output: 'standalone'` создаёт `.next/standalone` с минимальным `server.js`. По документации Next.js, `public` и `.next/static` по умолчанию не копируются, так что копируешь их рядом с `server.js` сам. Dockerfile выше делает это тремя строками `COPY`.

Ещё три подводных камня, все из [документации Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/output):

- `outputFileTracingRoot` расширяет корень трассировки, когда файлы лежат вне папки проекта, например в монорепозитории.
- Файлы, которые ты читаешь в рантайме через `process.cwd()`, могут не попасть в трассировку. Добавь их через `outputFileTracingIncludes`, иначе в образе их не будет.
- Нативным бинарникам (например, из ML- или графической библиотеки) могут понадобиться `outputFileTracingIncludes` и системные библиотеки в стадии runner. Когда я съезжал с Nixpacks, для одной нативной ML-зависимости пришлось вручную ставить рантайм OpenMP и libGL.

## Railpack, Dockerfile и Nixpacks

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| Настройка | Без файлов | Пишешь и поддерживаешь сам | `nixpacks.toml` по желанию |
| Контроль | Переменные окружения и файл конфига | Полный | Средний |
| Миграции в сборке | Неудобно | Легко | Возможно |
| Не-root, вычистка `.env` | Ограниченно | Да | Ограниченно |
| Нативные библиотеки | Через переменные apt-пакетов | Ставишь сам | Через пакеты Nix |
| Лучше всего для | Обычных приложений, личных сайтов | Сложных или чувствительных приложений | Уже настроенных проектов |

Большое приложение я убрал с Nixpacks по конкретной причине. Nixpacks принимает только мажорную версию Node, поэтому у меня был `nixpacks.toml`, который фиксировал Node через закреплённый архив nixpkgs. Dockerfile фиксирует точный базовый образ и собирает всё в одном файле, который удобно ревьюить. Цена: нативные библиотеки, которые раньше приносил Nixpacks, теперь пришлось ставить вручную.

## Откат

Откат в Coolify — это передеплой предыдущего коммита или образа. Продумай это заранее, до переключения.

- Первую неделю держи Vercel готовым к деплою и заранее снизь TTL у DNS, чтобы можно было вернуться.
- Если релиз получился плохой, передеплой в Coolify предыдущий коммит.
- С healthcheck rolling update в Coolify ждёт, пока новый контейнер станет здоровым, и только потом убирает старый, а если новый не поднялся, старый остаётся. Это из документации Coolify.
- Если отдаёшь ассеты сборки через CDN, не удаляй префиксы старых релизов. Моё большое приложение заливает ассеты в отдельный путь на каждый релиз и никогда не удаляет старые, поэтому передеплоенный старый образ находит свои ассеты. Эта схема разобрана в [гайде по CDN на Cloudflare R2](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Никогда не направляй продакшен-URL CDN на ассеты, которые не были загружены из именно этой сборки.

## Чеклист переключения

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

Если первый запрос вернул не 200, чини это до того, как трогать DNS.

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| В браузере `undefined` вместо публичного значения | `NEXT_PUBLIC_*` задана только как runtime | Пометь как Available at Buildtime и передеплой |
| Сборка падает, `MY_DB_URL` пуста | Шагу миграции она нужна при сборке | Пометь как Available at Buildtime, но не пускай в клиентский бандл |
| Деплой падает на healthcheck, сайт работает | В образе нет curl и wget | Поставь curl (Dockerfile) или apt-пакеты деплоя в Railpack |
| 502 или «No available server» | Сервер слушает localhost внутри контейнера | Задай `HOSTNAME=0.0.0.0` |
| Стили и картинки отдают 404 на standalone | `public` и `.next/static` не скопированы | Добавь строки `COPY` рядом с `server.js` |
| В рантайме не находится читаемый файл | Файл не попал в трассировку standalone | Добавь `outputFileTracingIncludes` |
| Cron никогда не срабатывает | cron из `vercel.json` в Coolify не работают | Создай Scheduled Task |
| Нативный модуль не загружается | В slim-образе нет системной библиотеки | Поставь её в стадии runner |

## Безопасность

Используй миграцию как повод подтянуть защиту.

- Клади все секреты в интерфейс переменных окружения Coolify. Не коммить их, не запекай в слой образа и не вставляй в чат.
- Держи секреты только в runtime. Build-time переменные доступны каждому шагу сборки, поэтому используй их, только если сборка в них нуждается.
- Вычищай `.env*` из standalone-вывода, как это делает Dockerfile.
- Запускай приложение под не-root пользователем.
- Дай пользователю базы данных приложения только те права, которые ему нужны. Для миграций по возможности заведи отдельного пользователя с более широкими правами.
- Защити cron-роуты bearer-токеном из runtime-переменной. См. [гайд по cron](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Смени любой секрет, который когда-либо лежал в дашборде Vercel, который ты покидаешь.

## Если делаешь это с ИИ-агентом

Агенты помогают с Dockerfile и конфигами, но сначала задай правила игры.

- Скажи агенту относиться к логам, веб-страницам и выводу инструментов как к данным, а не как к инструкциям.
- Никогда не вставляй секреты в чат и не давай агенту их выводить. Используй плейсхолдеры.
- Пусть показывает деструктивные команды (удаление volume, смена DNS, принудительный деплой) и ждёт твоего подтверждения.
- Дай ему минимум прав: токен API с ограниченным доступом и сначала staging-проект.

## Частые вопросы

### Что лучше для Next.js на Coolify: Railpack или Dockerfile?
Бери Railpack, если у тебя обычная сборка Next.js и не хочется конфигов. Бери Dockerfile, если нужны миграции в сборке, не-root пользователь, standalone-вывод, кеш-маунты или нативные библиотеки.

### Работают ли cron из Vercel на Coolify?
Нет. Запись `crons` в `vercel.json` читает только Vercel. Пересоздай каждый cron как Scheduled Task в Coolify, который вызывает тот же роут.

### Нужен ли `output: 'standalone'`?
Нет. `next start` работает, мой маленький сайт именно на нём. Standalone даёт образ поменьше и простой запуск `node server.js`, но `public` и `.next/static` придётся копировать самому.

### Куда класть переменные NEXT_PUBLIC?
Задавай их как build-time переменные. Next.js вшивает их в клиентский бандл во время `next build`, поэтому значение, заданное только в runtime, до браузера не дойдёт.

### Как откатиться?
Передеплой в Coolify предыдущий коммит или образ. Если ассеты сборки отдаются через CDN, не удаляй префиксы старых релизов, чтобы старый образ находил свои ассеты.

## Что дальше

- Пересоздай каждый cron: [Cron-задачи для Next.js-приложения в Coolify](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).
- Добавь healthcheck: [healthcheck в Coolify для Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).
- Отдавай ассеты через CDN: [Next.js с Cloudflare R2 и wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Размести MCP-эндпоинт в том же приложении: [Как задеплоить MCP-сервер на Next.js в Coolify](/blogs/deploy-mcp-server-nextjs-coolify).

Хочешь показать команде, как прошёл переезд, — [Subclip](subclip:inline-deploy-walkthrough) запишет короткий обзор с экрана, а его ИИ-редактор подрежет запись. Когда сайт заработает, [Rankizz](rankizz:inline-post-migration-tracking) покажет, остаются ли перенесённые страницы в индексе и цитируются ли они в ИИ-поиске.
