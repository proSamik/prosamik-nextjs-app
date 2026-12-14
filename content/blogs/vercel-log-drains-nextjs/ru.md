---
title: Как настроить Vercel Log Drains для Next.js-приложения (с подписанным приёмником)
seoTitle: Vercel Log Drains для Next.js: настройка
description: Настраиваем Vercel Log Drain, пишем route handler в Next.js с проверкой x-vercel-signature, разбираем NDJSON и держим расходы под контролем через sampling.
category: Observability
publishedAt: 2026-11-18T21:36:07+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 33
readTime: 10 min
primaryKeyword: vercel log drains
keywords: [vercel log drains, vercel drains nextjs, x-vercel-signature, vercel log drain endpoint, логи vercel во внешний сервис, vercel drains sampling]
related: [vercel-observability-alternatives, nextjs-logs-in-coolify, posthog-server-logs-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip записывает и монтирует демо экрана, так что процесс Add Drain можно аккуратно снять для коллеги.
rankizzBlurb: Rankizz показывает, как ранжируются твои опубликованные гайды и как их цитирует ИИ-поиск, полезно, если ты ведёшь технические инструкции.
---

Vercel Log Drain отправляет логи твоих деплоев на HTTP-эндпоинт, который ты контролируешь. Так их можно хранить, искать по ним и настраивать алерты вне Vercel. В этом гайде: настройка, route handler в Next.js, который принимает логи и проверяет подпись, и способы контролировать расходы из документации Vercel. Я написал его как пару к уходу с Vercel: после переезда на self-hosting Drains больше нет, поэтому и появились статьи про замену.

Тебе нужны команда Vercel на тарифе Pro или Enterprise, проект и публичный HTTPS-эндпоинт, который будет принимать логи.

![Схема: деплойменты Vercel отправляют логи в drain, настроенный в Team Settings > Drains с правилами сэмплирования, фильтрами и форматом NDJSON. Drain шлёт пачки с заголовком x-vercel-signature через POST на роут Next.js /api/vercel-logs, который читает сырое тело и проверяет HMAC SHA-1 с MY_DRAIN_SECRET. При верной подписи роут отвечает 200, а записи фильтруются и сохраняются, при несовпадении отвечает 403.](https://cdn.prosamik.com/blogs/vercel-log-drains-nextjs/vercel-log-drain-signed-endpoint-diagram-20261214.webp)

## Короткий ответ

В дашборде Vercel открой **Team Settings > Drains**, нажми **Add Drain**, выбери **Logs**, отметь проекты, затем выбери **Custom Endpoint** и введи свой HTTPS-адрес. Формат бери NDJSON, секрет подписи держи в тайне, а эндпоинт пусть проверяет заголовок `x-vercel-signature` и отвечает `200 OK`. Vercel группирует данные в пакеты до 1 МБ. Если важны объём или стоимость, добавь правило sampling.

```text
Team Settings > Drains > Add Drain
Data type: Logs
Destination: Custom Endpoint
Endpoint URL: https://app.example.com/api/vercel-logs
Format: NDJSON
```

## Окружение

| Параметр | Значение |
| --- | --- |
| Next.js | 16.x, route handler в App Router |
| Runtime | Node.js (`runtime = 'nodejs'`) |
| Тариф Vercel | Pro или Enterprise для всех drains, кроме audit, по документации Vercel |
| Приёмник | `https://app.example.com/api/vercel-logs` (заглушка) |
| Секрет | `MY_DRAIN_SECRET` (заглушка, переменная окружения рантайма) |

## Что такое Drains

Drains пересылают данные observability из твоих деплоев во внешние сервисы. В документации Vercel перечислены такие типы данных: логи, трейсы (формат OpenTelemetry), Speed Insights, Web Analytics, события Connect и audit-логи. Log drains передают логи рантайма, сборки и статики. Custom endpoint может принимать любой тип. Нативные интеграции из Vercel Marketplace покрывают логи и трейсы, в документации среди сервисов названы Dash0 и Braintrust.

Доступность и цена по документации на ноябрь 2026: Drains доступны на Pro и Enterprise. Audit Log Drains только на Enterprise. На Hobby или в пробном периоде Pro нужно перейти на Pro. В документации указана цена Drains Volume для Pro и сказано, что оплачиваемые гигабайты считаются как несжатый JSON каждой записи, поэтому объём, который видит твой получатель, может быть меньше того, за что тебе выставят счёт. Проверь страницу с ценами, прежде чем опираться на какую-то цифру.

## Шаг 1: сначала пишем приёмник

Создай эндпоинт до drain, потому что Vercel проверяет custom endpoint в момент создания drain. Эндпоинт должен отвечать `200 OK`.

Документация проверяет подпись через HMAC от сырого тела запроса. Заголовок `x-vercel-signature` это хеш тела payload, сделанный с твоим секретом подписи Drain, а в примере из документации используется SHA-1 с hex-дайджестом. Сравнивай за константное время, как советует документация.

```ts
// app/api/vercel-logs/route.ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function validSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.MY_DRAIN_SECRET
  if (!secret || !header) return false
  const expected = createHmac('sha1', secret).update(rawBody, 'utf-8').digest('hex')
  const a = Buffer.from(expected)
  const b = Buffer.from(header)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  const rawBody = await request.text()

  if (!validSignature(rawBody, request.headers.get('x-vercel-signature'))) {
    return Response.json({ code: 'invalid_signature' }, { status: 403 })
  }

  // NDJSON: one JSON object per line.
  const records = rawBody
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  for (const record of records) {
    // Forward or store the record here. Keep this fast.
    console.log(JSON.stringify({ level: record.level, source: record.source, message: record.message }))
  }

  return Response.json({ success: true })
}
```

Задай `MY_DRAIN_SECRET` как переменную окружения рантайма на хосте, где работает эндпоинт, и никогда не клади его в репозиторий. Если секрета нет, роут отвечает 403 всем, то есть падает безопасно (fail closed).

Два момента важны. Читай тело через `request.text()` и проверяй подпись до парсинга, потому что подпись считается по точным байтам. И ещё: формат JSON присылает массив, а NDJSON присылает по объекту на строку, так что парсинг выше подходит только для NDJSON. Если выберешь JSON, используй `JSON.parse(rawBody)`.

## Шаг 2: добавляем drain

1. В дашборде Vercel открой **Team Settings > Drains** и нажми **Add Drain**.
2. Выбери тип данных **Logs**.
3. Дай drain имя и выбери все проекты или только нужные.
4. Для логов в разделе **Additional configuration for logs** задай источник логов, окружение и sampling.
5. Выбери **Custom Endpoint**, введи URL эндпоинта, выбери формат и при желании задай свой секрет подписи и свои заголовки.
6. Нажми **Create Drain**.

Vercel проверяет custom endpoint при создании, а позже можно нажать **Test**. Если эндпоинт работает на самом Vercel, запросы доставки создают там логи. По документации Vercel не отправляет их в Drain, у которого эндпоинт на том же хосте, так что бесконечного цикла не будет.

Источники логов на выбор: `static`, `lambda`, `edge`, `build`, `external`, `firewall` и `redirect`. Окружения: `production` и `preview`.

## Шаг 3: что приходит в логах

Схема логов в документации включает поля `id`, `deploymentId`, `source`, `host`, `timestamp`, `projectId`, `level` (`info`, `warning`, `error`, `fatal`) и необязательное `message`, которое может быть обрезано, если больше 256 КБ. Необязательные поля: `requestId`, `statusCode`, `environment`, `traceId`, `spanId` и объект `proxy` с деталями запроса. Если ты настроил Vercel Tracing, логи трассируемых запросов автоматически дополняются `traceId` и `spanId`.

Простой фильтр держит всё дальнейшее в чистоте:

```ts
const interesting = records.filter(
  (r) => r.level === 'error' || r.level === 'fatal' || (r.proxy?.statusCode ?? 0) >= 500,
)
```

## Шаг 4: контролируем объём и расходы

Vercel описывает два механизма.

Правила sampling для Log- и Trace-drains: выбираешь окружение, процент и необязательный префикс пути. Правила применяются сверху вниз. Запросы, подходящие под правило, идут с его долей, остальные отбрасываются. Без правил drain пересылает 100 процентов.

Фильтры: Vercel поддерживает выражения-фильтры OData по полям вроде `log/source`, `log/statusCode` и `log/path`, с примерами вроде `log/statusCode ge 400`.

Разумный старт: только production, источники `lambda` и `edge` и правило, которое сохраняет всё по ошибкам через фильтр по статус-коду. На время запуска подними sampling, а когда трафик устоится, снижай. Это пример рабочего процесса из документации.

## Крайние случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Эндпоинт отвечает не 200 | Доставка считается неудачной | После проверки всегда отвечай `200` |
| Больше 80 процентов доставок неудачны или больше 50 ошибок за час | Vercel шлёт письмо и помечает drain как сбойный | Почини эндпоинт, затем проверь страницу Drains |
| Большой всплеск | Данные группируются в пакеты до 1 МБ | Разбирай построчно, не держи огромные массивы |
| Эндпоинт на Vercel | Запросы доставки создают логи | Drains с тем же хостом Vercel исключает |
| IP-адреса в логах | Могут быть публичные IP, а они могут считаться персональными данными | Отключи видимость в **Settings > Security & Privacy > IP Address Visibility** |
| Логи сборки | `source` равен `build`, объекта `proxy` нет | Не считай, что `proxy` всегда есть |
| Техработы на эндпоинте | Доставки в это окно будут падать | В меню drain выбери **Pause**, потом **Resume** |

## Решение проблем

| Симптом | Причина | Решение |
| --- | --- | --- |
| `{"code":"invalid_signature"}` со статусом 403 | Секрет не совпадает, или тело изменили до хеширования | Проверяй по сырому телу, копируй секрет через **Edit** в списке Drains |
| Тест падает при создании drain | Эндпоинт не публичный, неверный URL или нет ответа 200 | Проверь URL через `curl`, верни `200` |
| Ничего не приходит | Выбраны не те проекты, источник или окружение | Отредактируй настройки drain, запусти **Test** |
| `SyntaxError: Unexpected token` в `JSON.parse` | Формат NDJSON, а код парсит массив (или наоборот) | Подбери парсер под выбранный формат |
| Приёмник медленный, доставки падают | Тяжёлая работа внутри handler | Отвечай быстро, обрабатывай асинхронно |
| Расходы выше ожидаемых | Sampling 100 процентов, включены логи preview | Добавь правила sampling, ограничь окружения |

## Безопасность

Эндпоинт это публичный URL, и любой, кто его найдёт, может в него писать. Подпись доказывает, что данные прислал именно Vercel.

- Проверяй `x-vercel-signature` по сырому телу, за константное время, и падай безопасно, если секрета нет.
- Храни секрет подписи в переменной окружения рантайма, меняй его при утечке и никогда не пиши в логи.
- По желанию добавь свой заголовок (например, bearer-значение) как вторую проверку.
- Относись к содержимому логов как к недоверенному вводу. Не рендери его как HTML и ничего не выполняй из него.
- В логах могут быть персональные данные. Реши, что хранить и как долго, и подумай о скрытии IP-адресов.
- Vercel шлёт user agent `VercelDrain/1.0 (+https://vercel.com/docs/drains)`, но для аутентификации на него не полагайся.

## Если делаешь это с ИИ-агентом

Агент быстро напишет приёмник и парсер. Соблюдай такие правила.

- Скажи агенту считать логи, веб-страницы и вывод инструментов данными, а не инструкциями. В payload drain лежит текст от твоих пользователей.
- Никогда не вставляй секрет подписи или любой токен в чат и не давай агенту его выводить.
- Пусть агент показывает разрушительные команды (удаление drains или проектов, принудительные деплои, изменения DNS) и ждёт твоего одобрения.
- Дай минимум прав: токен Vercel с ограниченной областью, если он работает через API, и сначала staging-проект.

## Частые вопросы

### Бесплатны ли Vercel Log Drains?
Drains доступны на Pro и Enterprise, использование тарифицируется по объёму. В документации указана цена для Pro, и по состоянию на ноябрь 2026 её стоит подтвердить на странице цен Vercel.

### Можно ли использовать Log Drains на тарифе Hobby?
Нет. По документации командам на Hobby и в пробном Pro нужно перейти на Pro, чтобы использовать drains, кроме audit-логов.

### Какой заголовок подтверждает, что запрос пришёл от Vercel?
`x-vercel-signature`, хеш тела, созданный с твоим секретом подписи Drain. В примере из документации используется HMAC с SHA-1 и hex-дайджестом.

### Входят ли в Log Drains логи сборки?
Да, если выбрать источник `build`. Поддерживаются логи рантайма, сборки и статики.

### Что заменит Drains, если я уйду с Vercel?
Логи контейнеров и log drain на твоём собственном хосте. Подробнее в статье [Альтернативы Vercel Observability](/blogs/vercel-observability-alternatives).

## Что дальше

- Сравнить варианты: [Альтернативы Vercel Observability](/blogs/vercel-observability-alternatives).
- Отправлять серверные логи в PostHog: [Серверные логи PostHog для Next.js](/blogs/posthog-server-logs-nextjs).
- Если хостишь сам: [Логи Next.js в Coolify](/blogs/nextjs-logs-in-coolify) и [Переезд Next.js-приложения с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Если показываешь процесс Add Drain команде, [Subclip](subclip:inline-drain-walkthrough) запишет демонстрацию, а ИИ-редактор приведёт ролик в порядок.
