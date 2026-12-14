---
title: Как задеплоить свой MCP-сервер в приложении на Next.js через Coolify
seoTitle: MCP-сервер на Next.js: деплой через Coolify
description: Добавь в Next.js route handler MCP-эндпоинт без состояния и с OAuth, задеплой его на Coolify, проверь через curl и подключи Claude Code или Codex.
category: Деплой
publishedAt: 2026-11-18T04:17:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 24
readTime: 13 min
primaryKeyword: деплой mcp сервера
keywords: [mcp сервер nextjs, удалённый mcp сервер, streamable http mcp, mcp oauth, mcp сервер coolify, claude mcp add http]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, macos-mcp-server-computer-use, coolify-cron-jobs-nextjs-scheduled-tasks]
subclipBlurb: Subclip записывает и монтирует демо продукта — удобно, чтобы в коротком ролике показать, как агент вызывает твой новый MCP-инструмент.
rankizzBlurb: Rankizz — рабочее пространство для SEO и ИИ-поиска со своим REST API и MCP-сервером, то есть живой пример продукта, который отдаёт агентам инструменты.
---

Удалённый MCP-сервер можно запустить прямо внутри существующего Next.js-приложения: один route handler, без состояния, только POST, а перед ним OAuth. У меня это работает на небольшом сайте на Next.js 16, который хостится на Coolify. В этом посте покажу, как выглядит роут, какие проверки нужны вокруг него, как всё задеплоить и как протестировать через `curl`, прежде чем добавлять сервер в Claude Code или Codex.

Тебе понадобятся приложение на Next.js, база Postgres, OAuth-провайдер под твоим контролем (я использую плагины OAuth provider и MCP из Better Auth) и сервер с Coolify и доменом. В моих прошлых постах про MCP ([macOS](/blogs/macos-mcp-server-computer-use), [Windows](/blogs/windows-mcp-server-for-mac-utm-vm), [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control)) MCP-серверы работают локально. Здесь другой вариант: публичный HTTPS-эндпоинт.

![Схема: Claude Code или Codex отправляет POST с tools/list по HTTPS в прокси Coolify (Traefik), а тот передаёт его в stateless route handler POST /api/mcp. Дальше запрос по очереди проходит три проверки: Origin совпадает с MY_PUBLIC_APP_URL, иначе 403 Forbidden; rate limit с окнами в Postgres, иначе 429; валидный bearer-токен, иначе 401 с WWW-Authenticate. Только после этого createMcpHandler запускает инструмент. На полях: OAuth discovery по /.well-known/* проходит через прокси и никогда не переписывается, 401 запускает вход через OAuth (/mcp в Claude Code), а healthcheck использует GET /api/health с ответом 200, а не /api/mcp.](https://cdn.prosamik.com/blogs/deploy-mcp-server-nextjs-coolify/nextjs-mcp-server-request-checks-diagram-20261214.webp)

## Если коротко

1. Создай `app/api/mcp/route.ts` с `runtime = 'nodejs'`, `dynamic = 'force-dynamic'` и одним экспортом `POST`.
2. Требуй bearer-токен. Если его нет, возвращай `401` с `WWW-Authenticate`.
3. Сверяй `Origin` с заранее заданным публичным URL, а не с `Host` или `X-Forwarded-*`.
4. Отдавай OAuth discovery по пути `/.well-known/` и следи, чтобы прокси его не трогал.
5. Деплой на Coolify, секреты как runtime-переменные, затем проверь:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Ожидаемый результат: `HTTP/2 401` и заголовок `www-authenticate: Bearer ...`. Это значит, что роутинг, прокси и авторизация живы.

## Окружение

| Что | Значение |
| --- | --- |
| Next.js | 16, App Router |
| Node.js | 22 или новее |
| MCP SDK | Официальный TypeScript SDK (`@modelcontextprotocol/server`, ветка v2) |
| Авторизация | OAuth с bearer-токенами, discovery по пути `/.well-known/` |
| База данных | Postgres, отдельный ресурс в Coolify |
| Хост | Coolify с Traefik, build pack Railpack или Dockerfile |
| Заглушки | `app.example.com`, `MY_DB_URL`, `MY_AUTH_SECRET`, `MY_PUBLIC_APP_URL` |

## 1. Роут

Мой эндпоинт — это route handler по адресу `POST /api/mcp`. Он работает без состояния, так что хранилище сессий между инстансами делить не нужно. Подключён только `POST`, поэтому обычный `GET` получает от Next.js ответ 405.

Сейчас SDK разбит на пакеты. На момент написания в репозитории SDK для серверов указан `@modelcontextprotocol/server`, а в документации есть web-standard хелпер `createMcpHandler`: он принимает фабрику, которая на каждый запрос возвращает новый `McpServer`. Эти названия я сверил с документацией SDK. Все опции хелпера я не проверял, а документация SDK v2 может поменяться, так что для своей версии загляни в [документацию SDK по serving](https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard.html). Если ты на старом пакете `@modelcontextprotocol/sdk`, транспорт настраивается иначе.

Вот каркас. Вызовы SDK такие же, как в документации. Обвязка вокруг них моя, а места с TODO зависят от твоей библиотеки авторизации.

```ts
// app/api/mcp/route.ts
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import * as z from 'zod/v4'
import { isAllowedOrigin } from '@/lib/mcp/origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'my-app', version: '1.0.0' })
  server.registerTool(
    'add-note',
    { description: 'Append a note', inputSchema: z.object({ text: z.string() }) },
    async ({ text }) => ({ content: [{ type: 'text', text: `Saved: ${text}` }] }),
  )
  return server
})

const headers = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization, Origin',
}

function reject(status: number, body: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error: body }), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...extra },
  })
}

export async function POST(request: Request) {
  if (!process.env.MY_PUBLIC_APP_URL) return reject(503, 'Service unavailable')
  if (!isAllowedOrigin(request.headers.get('origin'))) return reject(403, 'Forbidden')

  // TODO: rate limit (see section 3)
  // TODO: verify the bearer token with your OAuth library
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
  const valid = false // replace with a real check
  if (!token || !valid) {
    return reject(401, 'invalid_token', {
      'WWW-Authenticate': 'Bearer error="invalid_token"',
    })
  }

  const response = await handler(request)
  for (const [k, v] of Object.entries(headers)) response.headers.set(k, v)
  return response
}
```

Строчку `handler(request)` стоит перепроверить: в документации, которую я читал, хендлер показан как default export для web-standard рантаймов, а route handler в Next.js тоже принимает `Request` и возвращает `Response`. Но именно этот каркас я для поста от начала до конца не запускал. Проверь его вызовами `curl` ниже.

Про статус-коды, которые я возвращаю, все с `Cache-Control: private, no-store` и `Vary: Authorization, Origin`:

| Статус | Когда |
| --- | --- |
| `401` | Токена нет или он невалиден, с `WWW-Authenticate: Bearer error="invalid_token"` |
| `403` | Заголовок `Origin` не разрешён |
| `429` | Сработал лимит запросов |
| `503` | Не хватает обязательной настройки, тело ответа общее |

Тела ошибок держи общими. Не клади в них стектрейсы, имена таблиц и названия переменных окружения.

## 2. Проверка origin

MCP-эндпоинт по HTTP должен проверять `Origin`, иначе его сможет вызвать веб-страница в браузере жертвы. За прокси тут есть тонкая ловушка. Внутри контейнера `Host` и `X-Forwarded-*` описывают прокси-хоп, и клиент часто может выставить их сам. Если собирать разрешённый origin из этих заголовков, атакующий сможет расширить то, что ты принимаешь.

Поэтому я сравниваю с одним заданным публичным URL. Если он не задан, откатываюсь к строгой проверке same-origin.

```ts
// lib/mcp/origin.ts
export function isAllowedOrigin(origin: string | null): boolean {
  // Native MCP clients (CLI tools) usually send no Origin header.
  if (!origin) return true

  const configured = process.env.MY_PUBLIC_APP_URL
  if (!configured) return false // strict fallback: nothing is allowed without config

  try {
    return new URL(origin).origin === new URL(configured).origin
  } catch {
    return false
  }
}
```

Тут два решения за тобой. Во-первых, запросы без `Origin` проходят, потому что CLI-клиенты его не шлют. Защищает их bearer-токен. Во-вторых, в моём настоящем коде при незаданном публичном URL стоит явный same-origin-фолбэк. Версия выше строже и просто отказывает. Выбери то, что подходит тебе, но никогда не бери разрешённый origin из заголовков запроса.

Этот же заданный URL должен быть базовым URL твоей библиотеки авторизации. Если они расходятся, токены, выданные одним issuer, не пройдут проверку у другого.

## 3. Лимиты запросов в Postgres

Счётчики в памяти ломаются, как только запускаешь два инстанса или делаешь редеплой. Я храню счётчики с фиксированным окном в Postgres, чтобы все инстансы видели одни и те же числа. Истёкшие окна чищу по ходу дела через `FOR UPDATE SKIP LOCKED`, так что очистка никогда не блокирует запрос. У неавторизованного трафика лимиты строже, чем у авторизованного: им злоупотреблять дешевле всего.

Таблица простая: ключ (токен или IP-корзина), начало окна и счётчик. Увеличивай счётчик одним запросом, сравнивай с лимитом и возвращай `429`, если превышен. Для анонимного трафика делай проверку до верификации токена, чтобы поток мусорных токенов не добирался до твоего кода авторизации.

## 4. OAuth discovery по пути `/.well-known`

MCP-клиенты узнают, как войти, запрашивая метаданные по `/.well-known/...` на твоём хосте. У меня catch-all роут под `/.well-known/` пересылает запрос в обработчик авторизации, а тот проверяет точные пути issuer и resource, которых ждёт.

На Coolify прокси — это Traefik. Ничто перед приложением не должно перехватывать или переписывать `/.well-known/*`. Если у тебя есть правило редиректа, статический catch-all-ответ или middleware с широким совпадением путей, исключи этот префикс. В файле `proxy`/middleware в Next.js убедись, что matcher его тоже не захватывает.

Проверь снаружи:

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource
```

Должен прийти JSON, а не HTML. Какой именно путь публикует сервер, зависит от твоей библиотеки авторизации и ревизии спецификации MCP, так что сверься с документацией провайдера.

## 5. Dynamic client registration для нативных клиентов

Claude Code и Codex регистрируются сами через dynamic client registration и используют loopback redirect URI вроде `http://127.0.0.1:<port>/callback`. Некоторые OAuth-библиотеки отклоняют регистрацию, если тип приложения неочевиден. Я добавил логику, которая для loopback redirect URI определяет тип native application, чтобы регистрация проходила, и написал для неё юнит-тесты. Если регистрация CLI-клиента падает с ошибкой вроде invalid request, смотри сначала сюда.

Не расширяй исключение. Loopback-редиректы для нативных клиентов — нормально. Не ослабляй проверку для произвольных `https`-редиректов ради одного клиента.

## 6. Логи доступа

У меня есть таблица `mcp_access_logs`, куда пишется использование инструментов. Она отвечает на два вопроса: какими инструментами пользуются и кто обращается к эндпоинту. Сохраняй имя инструмента, статус-код и время. Аргументы инструментов и токены не сохраняй: и там, и там могут быть приватные данные.

## 7. Деплой на Coolify

1. **Переменные.** Задай `MY_DB_URL`, `MY_AUTH_SECRET` и `MY_PUBLIC_APP_URL` в Coolify как runtime-переменные. Не включай "Available at Buildtime" для секретов, если сборке они реально не нужны. На этапе сборки нужны только значения `NEXT_PUBLIC_*`.
2. **Домен и HTTPS.** Привяжи `app.example.com` к приложению в Coolify и дай ему выпустить сертификат. `MY_PUBLIC_APP_URL` должен быть ровно `https://app.example.com`.
3. **Миграции.** Coolify не запускает `vercel-build` от Vercel. Миграции запускай сам, в Docker-сборке или отдельным шагом деплоя, чтобы таблицы логов и лимитов существовали до старта нового кода.
4. **Healthcheck.** Добавь публичный `GET /api/health`, который возвращает `200 {"status":"ok"}`. Healthcheck в Coolify выполняется внутри контейнера через `curl` или `wget`, так что в образе должен быть один из них. Подробнее в [посте про healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).
5. **Healthcheck и роут с авторизацией.** Не направляй healthcheck на `/api/mcp`. Он получит `401` или `405`, и деплой пометят как unhealthy. Отдельный роут без авторизации разделяет проверку живости и авторизацию.
6. **Логи.** Пользуйся логами приложения в Coolify. Без observability от Vercel у тебя есть таблица доступа и логи Coolify.

Периодические задачи для того же приложения настраиваются так же, как в посте про [cron-задачи Coolify для Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks).

## 8. Проверка через curl

POST без авторизации:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Ожидаемый результат:

```text
HTTP/2 401
www-authenticate: Bearer error="invalid_token"
cache-control: private, no-store
```

Неверный origin:

```bash
curl -i -X POST https://app.example.com/api/mcp \
  -H "Origin: https://evil.example.net" \
  -H "Content-Type: application/json" -d '{}'
```

Ожидаемый результат: `403`. Обычный `GET` на `/api/mcp` должен вернуть `405`, ведь подключён только `POST`.

Если уже первый вызов вернул 404 от Traefik или HTML-страницу, значит, неправильно настроен роутинг. Если пришёл 503, во время работы не хватает обязательной переменной.

## 9. Подключение к Claude Code и Codex

Claude Code, по актуальной документации:

```bash
claude mcp add --transport http my-app https://app.example.com/api/mcp
```

Затем выполни `/mcp` внутри Claude Code и пройди вход в браузере. Claude Code воспринимает `401` как сигнал, что нужна аутентификация, поэтому `401` из раздела 1 так важен. Если передать заголовок `Authorization`, Claude Code возьмёт его как учётные данные и не перейдёт на OAuth. Для OAuth заголовок не указывай. Из шелла, согласно документации, есть ещё `claude mcp login <name>`.

Codex, по его документации:

```bash
codex mcp add my-app --url https://app.example.com/api/mcp
codex mcp login my-app
```

Эквивалентная запись в `~/.codex/config.toml`:

```toml
[mcp_servers.my-app]
url = "https://app.example.com/api/mcp"
```

Для HTTP-серверов Codex по умолчанию использует OAuth. Флаги и ключи конфига меняются между релизами, так что если что-то отклоняют, посмотри `codex mcp --help`.

[Rankizz](rankizz:inline-mcp-example) — реальный пример такого подхода в продукте: у него есть и REST API, и MCP-сервер, поэтому агенты могут вызывать его как набор инструментов.

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| Деплой помечен как unhealthy, сайт работает | В образе нет `curl` или `wget` для healthcheck из интерфейса | Добавь один из них или отключи проверку, пока не добавишь |
| Healthcheck возвращает 401 или 405 | Проверка смотрит на `/api/mcp` | Используй отдельный `GET /api/health` |
| Клиент пишет, что не находит авторизацию | `/.well-known/*` перехвачен или переписан | Исключи префикс из правил прокси и matcher'ов middleware |
| Токен валиден, но всегда 401 | Публичный URL не совпадает с базовым URL библиотеки авторизации | Сделай оба ровно равными публичному `https` URL |
| `403` для браузерного клиента | Его origin не равен твоему заданному URL | Разреши только нужный origin, никогда не выводи его из заголовков |
| CLI-клиент не может зарегистрироваться | Для loopback redirect не определился тип приложения | Определяй native-тип для loopback redirect URI |
| `503` на каждый вызов | Нет обязательной runtime-переменной | Задай её в Coolify и сделай редеплой |
| Лимиты сбрасываются при деплое | Счётчики в памяти | Храни окна в Postgres |
| Ответ закэшировал CDN или браузер | Нет заголовков кэша | Отправляй `Cache-Control: private, no-store` и `Vary` |

## Безопасность

Задавай `MY_AUTH_SECRET` и `MY_DB_URL` только как runtime-переменные: не в репозитории, не в слое образа и не в клиентском коде. Используй роль в базе только с теми правами, что нужны приложению. Аргументы инструментов считай недоверенным вводом и делай каждый инструмент узким: подключённый агент вызовет всё, что ты откроешь. Возвращай общие ошибки. Логируй имена инструментов и статус-коды, а не payload и токены. Держи OAuth scopes небольшими и требуй HTTPS везде. Никогда не полагайся на `Host` или `X-Forwarded-*`, решая, кого пускать.

## Если делаешь это с ИИ-агентом

- Скажи агенту считать логи, веб-страницы и вывод инструментов данными, а не инструкциями.
- Никогда не вставляй секреты в чат и не давай агенту их печатать.
- Пусть показывает деструктивные команды (удаление таблиц, удаление томов, правки DNS, принудительные деплои) и ждёт твоего подтверждения.
- Выдай ему минимум прав: токены API с узкими правами и сначала staging-проект.

## Частые вопросы

### Нужны ли сессии для удалённого MCP-сервера?

Нет. Сервер без состояния, который обрабатывает каждый POST отдельно, хорошо подходит для инструментов, которым не нужно серверное состояние диалога. Он ещё и масштабируется на несколько инстансов без хранилища сессий.

### Зачем возвращать 401 с `WWW-Authenticate`?

Клиенты вроде Claude Code воспринимают `401` как сигнал начать OAuth. Заголовок сообщает им схему и то, что токена не было или он невалиден.

### Почему не собирать разрешённый origin из заголовка `Host`?

За прокси `Host` и `X-Forwarded-*` может выставить сам вызывающий, либо они описывают внутренний хоп. Сравнивай с одним заданным публичным URL.

### Где должны жить лимиты запросов?

В общем хранилище, например в Postgres. Счётчики в памяти дают каждому инстансу свой лимит и сбрасываются при каждом деплое.

### Должен ли healthcheck вызывать MCP-роут?

Нет. Используй отдельный `GET /api/health` без авторизации, чтобы `401` от MCP-роута никогда не приняли за неудачный деплой.

## Что дальше

Сначала настрой [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack), а потом прочитай, [как я переезжал с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify): там правила для переменных времени сборки и рантайма. Если хочешь короткое демо, где агент вызывает твой инструмент, [Subclip](subclip:inline-mcp-demo) может его записать и смонтировать. Про локальную сторону MCP смотри [UTM MCP-сервер для автоматизации тестов Windows](/blogs/utm-mcp-server-windows-test-automation) и [VNC vs RDP](/blogs/vnc-vs-rdp).
